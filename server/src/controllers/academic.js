import { Attendance, Result } from "../models/index.js";
import { env } from "../config/env.js";
import { HttpError, send } from "../middleware/http.js";
import { getCampusDate } from "../utils/dates.js";
import { calculateAttendancePercentage, calculateCGPA } from "../utils/academics.js";
import * as v from "../validators/input.js";
import { roster, scope, trusted } from "./scope.js";

export const academicQuery = v.object({ student: v.id.optional(), subject: v.id.optional(), semester: v.semester.optional(), ...v.range, ...v.page });

export async function academicFilter(user, query, kind) {
  const visibility = await scope(user);
  const filters = {};
  if (query.student) filters.student = query.student;
  if (query.subject) filters.subject = query.subject;
  if (kind === "results") {
    if (query.semester) filters.semester = query.semester;
    if (user.role === "student") filters.publishedAt = trusted({ $lte: new Date(), $ne: null });
  }
  if (kind === "attendance" && (query.from || query.to)) {
    if (query.from && query.to && query.from > query.to) throw new HttpError(400, "Invalid date range");
    filters.date = trusted({ ...(query.from && { $gte: query.from }), ...(query.to && { $lte: query.to }) });
  }
  return { $and: [visibility.records, filters] };
}

export async function mark(req, res) {
  const { subject, date, entries } = v.attendance.parse(req.body);
  if (date > getCampusDate(new Date(), env.TIMEZONE)) throw new HttpError(400, "Attendance date cannot be in the future");
  const assigned = await roster(req.user, subject, entries, false, { includeStudents: true });
  if (assigned.students.some((student) => student.admissionDate && student.admissionDate > date)) {
    throw new HttpError(400, "Attendance cannot predate a student's admission");
  }
  const operations = entries.map(({ student, status, remarks = "" }) => ({
    updateOne: {
      filter: { student, subject, date },
      update: { $set: { status, remarks, markedBy: req.user._id } },
      upsert: true
    }
  }));
  await Attendance.bulkWrite(operations);
  return send(res, { count: entries.length }, "Attendance saved");
}

export async function enter(req, res) {
  const { subject: subjectId, publish, entries } = v.results.parse(req.body);
  const subject = await roster(req.user, subjectId, entries, req.user.role === "admin");
  const documents = [];
  for (const entry of entries) {
    const key = { student: entry.student, subject: subject._id, semester: subject.semester };
    const result = await Result.findOne(key) ?? new Result(key);
    result.set({ internal: entry.internal, external: entry.external, enteredBy: req.user._id, publishedAt: publish ? new Date() : null });
    await result.validate();
    documents.push(result);
  }
  for (const result of documents) await result.save();
  return send(res, { count: documents.length }, "Results saved");
}

export function academicList(kind) {
  const model = kind === "attendance" ? Attendance : Result;
  return async (req, res) => {
    const query = academicQuery.parse(req.query);
    const filter = await academicFilter(req.user, query, kind);
    const source = model.find(filter).populate("subject", "name code credits")
      .populate({ path: "student", select: "enrollmentNo user", populate: { path: "user", select: "name" } });
    const sort = kind === "attendance" ? { date: -1, _id: 1 } : { semester: 1, _id: 1 };
    const [items, total] = await Promise.all([
      source.sort(sort).skip((query.page - 1) * query.limit).limit(query.limit),
      model.countDocuments(filter)
    ]);
    const data = { items, total, page: query.page, limit: query.limit };
    if (kind === "results" && (query.student || req.user.role === "student")) {
      const published = await academicFilter(req.user, { ...query, semester: undefined, subject: undefined }, kind);
      published.$and.push({ publishedAt: trusted({ $lte: new Date(), $ne: null }) });
      const all = await Result.find(published)
        .select("subject semester gradePoint").populate("subject", "credits");
      data.cgpa = calculateCGPA(all);
      data.semesters = [...new Set(all.map(row => row.semester))].sort((a, b) => a - b)
        .map(semester => ({ semester, sgpa: calculateCGPA(all.filter(row => row.semester === semester)) }));
    }
    return send(res, data);
  };
}

export async function attendanceSummary(req, res) {
  const query = academicQuery.parse(req.query);
  const filter = await academicFilter(req.user, query, "attendance");
  const [present, absent, late] = await Promise.all(
    ["present", "absent", "late"].map(status => Attendance.countDocuments({ ...filter, status }))
  );
  return send(res, { present, absent, late, total: present + absent + late, percentage: calculateAttendancePercentage({ present, absent, late }) });
}
