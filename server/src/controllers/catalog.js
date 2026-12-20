import { z } from "zod";
import { Attendance, Course, Faculty, FeePayment, FeeStructure, Result, Student, Subject, User, RefreshSession } from "../models/index.js";
import { env } from "../config/env.js";
import { HttpError, send } from "../middleware/http.js";
import { getCampusDate } from "../utils/dates.js";
import * as v from "../validators/input.js";
import { list, requireRecord, scope, trusted } from "./scope.js";

const safeSearch = value => new RegExp(value.replace(/[.*+?^$${}()|[\]\\]/g, "\\$&"), "i");
const scopedStudent = async (req) => requireRecord(Student.findOne({
  $and: [(await scope(req.user)).students, { _id: v.identifier.parse(req.params).id }]
}));
const populateStudent = query => query.populate("user", "name email avatar isActive").populate("course", "name code department durationSems");

export async function students(req, res) {
  const { search, course, semester, status, sort, page, limit } = v.object({
    search: v.text(80).optional(), course: v.id.optional(), semester: v.semester.optional(),
    status: z.enum(["approved", "pending", "rejected"]).optional(),
    sort: z.enum(["newest", "oldest", "enrollment"]).default("newest"), ...v.page
  }).parse(req.query);
  const extra = {};
  if (course) extra.course = course;
  if (semester) extra.semester = semester;
  if (status) extra.admissionStatus = status;
  if (search) {
    const regex = safeSearch(search);
    const users = await User.find({ role: "student", $or: [{ name: regex }, { email: regex }] }).distinct("_id");
    extra.$or = [{ enrollmentNo: regex }, { user: list(users) }];
  }
  const filter = { $and: [(await scope(req.user)).students, extra] };
  const orders = { newest: { createdAt: -1 }, oldest: { createdAt: 1 }, enrollment: { enrollmentNo: 1 } };
  const query = Student.find(filter).sort({ ...orders[sort], _id: 1 }).skip((page - 1) * limit).limit(limit);
  if (req.user.role === "faculty") query.select("user course semester enrollmentNo admissionStatus");
  const [items, total] = await Promise.all([populateStudent(query), Student.countDocuments(filter)]);
  return send(res, { items, total, page, limit });
}

export async function studentDetail(req, res) {
  const student = await scopedStudent(req);
  await student.populate("user", "name email avatar isActive");
  await student.populate("course", "name code department durationSems");
  if (req.user.role === "faculty") {
    const { id, user, course, semester, enrollmentNo, admissionStatus } = student;
    return send(res, { id, user, course, semester, enrollmentNo, admissionStatus });
  }
  return send(res, student);
}

async function checkCourse(id, semester) {
  const course = await requireRecord(Course.findById(id));
  if (!course.isActive || semester > course.durationSems) throw new HttpError(400, "Invalid course or semester");
}

export async function createStudent(req, res) {
  const input = v.student.parse(req.body);
  await requireRecord(User.findOne({ _id: input.user, role: "student" }));
  await checkCourse(input.course, input.semester);
  const student = await Student.create(input);
  await User.updateOne({ _id: student.user }, { isActive: false });
  return send(res, student, "Admission created", 201);
}

export async function updateStudent(req, res) {
  const student = await scopedStudent(req);
  const input = v.student.omit({ user: true }).partial().parse(req.body);
  const courseChanged = input.course && input.course.toLowerCase() !== String(student.course);
  const semesterReversed = input.semester != null && input.semester < student.semester;
  if (courseChanged || semesterReversed) {
    const references = await Promise.all([Attendance, Result, FeePayment].map((model) => model.exists({ student: student._id })));
    if (references.some(Boolean)) throw new HttpError(409, "Cannot change course or move to an earlier semester while academic or financial records exist");
  }
  student.set(input);
  await checkCourse(student.course, student.semester);
  await student.save();
  return send(res, student);
}

export async function review(req, res) {
  const student = await scopedStudent(req);
  const { status, reason } = z.discriminatedUnion("status", [
    v.object({ status: z.literal("approved") }),
    v.object({ status: z.literal("rejected"), reason: v.text(500) })
  ]).parse(req.body);
  if (student.admissionStatus !== "pending") throw new HttpError(409, "Admission has already been reviewed");
  student.admissionStatus = status;
  student.admissionDate = status === "approved" ? getCampusDate(new Date(), env.TIMEZONE) : null;
  student.rejectionReason = reason ?? null;
  student.reviewedAt = new Date();
  student.reviewedBy = req.user._id;
  await student.save();
  await User.updateOne({ _id: student.user }, { $set: { isActive: status === "approved" }, $inc: { tokenVersion: 1 } });
  return send(res, student);
}

export async function deleteStudent(req, res) {
  const student = await scopedStudent(req);
  for (const model of [Attendance, Result, FeePayment]) {
    if (await model.exists({ student: student._id })) throw new HttpError(409, "Student has academic or financial records");
  }
  await User.updateOne({ _id: student.user }, { $set: { isActive: false }, $inc: { tokenVersion: 1 } });
  await RefreshSession.deleteMany({ user: student.user });
  await student.deleteOne();
  return send(res, null, "Student deleted");
}

export async function catalogList(req, res, model) {
  const visibility = await scope(req.user);
  const query = v.object({ ...v.page }).parse(req.query);
  let filter = {};
  if (model === Subject) filter = visibility.subjects;
  if (model === Faculty && req.user.role !== "admin") filter = { user: req.user._id };
  if (model === Course && req.user.role !== "admin") filter = { _id: list(await Subject.distinct("course", visibility.subjects)) };
  const [items, total] = await Promise.all([
    model.find(filter).sort({ _id: 1 }).skip((query.page - 1) * query.limit).limit(query.limit),
    model.countDocuments(filter)
  ]);
  return send(res, { ...query, items, total });
}

export function saveCatalog(model, schema) {
  return async (req, res) => {
    const existing = req.params.id ? await requireRecord(model.findById(v.identifier.parse(req.params).id)) : null;
    const input = (existing ? schema.partial() : schema).parse(req.body);
    const document = existing ?? new model();
    if (existing && model === Faculty && input.user && String(existing.user) !== input.user) throw new HttpError(409, "Faculty account cannot be reassigned");
    if (existing && [Subject, FeeStructure].includes(model) &&
      ((input.course && input.course !== String(existing.course)) || (input.semester && input.semester !== existing.semester))) {
      throw new HttpError(409, "Course and semester cannot be reassigned");
    }
    document.set(input);
    if ([Subject, FeeStructure].includes(model)) await checkCourse(document.course, document.semester);
    if (model === Faculty) await requireRecord(User.findOne({ _id: document.user, role: "faculty" }));
    if (model === Subject && document.faculty) await requireRecord(Faculty.findById(document.faculty));
    if (existing && model === FeeStructure && input.components && await FeePayment.exists({ structure: existing._id })) throw new HttpError(409, "Fee structure has recorded payments");
    if (existing && model === Course && input.durationSems &&
      await Subject.exists({ course: existing._id, semester: trusted({ $gt: input.durationSems }) })) {
      throw new HttpError(409, "Course contains subjects beyond that duration");
    }
    await document.save();
    if (model === Subject) {
      await Course.updateOne({ _id: document.course }, { $addToSet: { subjects: document._id } });
      await Faculty.updateMany({ _id: trusted({ $ne: document.faculty }), subjects: document._id }, { $pull: { subjects: document._id } });
      if (document.faculty) await Faculty.updateOne({ _id: document.faculty }, { $addToSet: { subjects: document._id } });
    }
    return send(res, document, existing ? "Saved" : "Created", existing ? 200 : 201);
  };
}

export async function updateUser(req, res) {
  const { id } = v.identifier.parse(req.params);
  const input = v.object({ name: v.text(100, 2).optional(), isActive: z.boolean().optional() }).parse(req.body);
  const user = await requireRecord(User.findById(id).select("+tokenVersion"));
  if (user._id.equals(req.user._id) && input.isActive === false) throw new HttpError(409, "Cannot deactivate your account");
  if (input.isActive && user.role === "student" && !await Student.exists({ user: user._id, admissionStatus: "approved" })) {
    throw new HttpError(409, "Student admission must be approved");
  }
  if (typeof input.isActive === "boolean" && input.isActive !== user.isActive) user.tokenVersion += 1;
  user.set(input);
  await user.save();
  if (!user.isActive) await RefreshSession.deleteMany({ user: user._id });
  return send(res, user.toPublicProfile(), "Account updated");
}

export async function catalogDetail(req, res, model) {
  const visibility = await scope(req.user);
  const { id } = v.identifier.parse(req.params);
  const selector = { _id: id };
  if (model === Subject) return send(res, await requireRecord(model.findOne({ $and: [selector, visibility.subjects] })));
  if (model === Faculty && req.user.role !== "admin") selector.user = req.user._id;
  if (model === Course && req.user.role !== "admin" &&
      !await Subject.exists({ $and: [visibility.subjects, { course: id }] })) throw new HttpError(404, "Record unavailable");
  return send(res, await requireRecord(model.findOne(selector)));
}
