import PDFDocument from "pdfkit";
import csv from "json2csv";
import { z } from "zod";
import { Attendance, FeePayment, Result, Student } from "../models/index.js";
import { env } from "../config/env.js";
import { formatCalendarDate, getCampusDate, addMonths, addDays } from "../utils/dates.js";
import { calculateCGPA, calculateAttendancePercentage } from "../utils/academics.js";
import { HttpError, send } from "../middleware/http.js";
import { academicFilter } from "./academic.js";
import { requireRecord, scope, trusted } from "./scope.js";
import * as v from "../validators/input.js";

const money = value => `${env.CURRENCY} ${(value / 100).toFixed(2)}`;
const day = value => value ? formatCalendarDate(value) : "";
const safeCell = value => typeof value === "string" && /^[\s\u200b]*[=+\-@\t\r\n]/.test(value) ? "'" + value : value;
const population = { path: "student", select: "enrollmentNo user", populate: { path: "user", select: "name" } };

function exportRows(res, file, title, fields, rows, format, details = []) {
  res.set("Cache-Control", "no-store");
  res.attachment(`${file}.${format}`);
  if (format === "csv") {
    const safe = rows.map(row => Object.fromEntries(Object.entries(row).map(([key, value]) => [key, safeCell(value)])));
    return res.type("text/csv").send(new csv.Parser({ fields }).parse(safe));
  }
  const pdf = new PDFDocument({ size: "A4", margin: 48, bufferPages: true });
  pdf.on("error", error => res.destroy(error));
  pdf.pipe(res);
  pdf.fillColor("#4F46E5").font("Helvetica-Bold").fontSize(21).text(env.INSTITUTE_NAME);
  pdf.fillColor("#333333").font("Helvetica").fontSize(10).text(env.INSTITUTE_ADDRESS).text(env.INSTITUTE_EMAIL);
  pdf.moveDown().font("Helvetica-Bold").fontSize(16).text(title);
  pdf.font("Helvetica").fontSize(11);
  for (const detail of details) pdf.text(detail);
  pdf.moveDown();
  if (!rows.length) pdf.text("No records for the selected filters.");
  for (const row of rows) {
    const lines = fields.map(field => `${field}: ${row[field] ?? ""}`).join("\n");
    if (pdf.y + pdf.heightOfString(lines) + 12 > pdf.page.height - 65) pdf.addPage();
    pdf.text(lines).moveDown();
  }
  const range = pdf.bufferedPageRange();
  for (let page = range.start; page < range.start + range.count; page += 1) {
    pdf.switchToPage(page);
    pdf.fontSize(8).fillColor("#555555").text(`Page ${page + 1} of ${range.count}`, 48, pdf.page.height - 40, { lineBreak: false });
  }
  pdf.end();
}

const names = row => ({ Enrollment: row.student?.enrollmentNo ?? "", Student: row.student?.user?.name ?? "" });
const attendanceRow = row => ({ ...names(row), Subject: row.subject?.name, Date: day(row.date), Status: row.status });
const resultRow = row => ({
  ...names(row), Subject: row.subject?.name, Semester: row.semester, Credits: row.subject?.credits,
  Internal: row.internal, External: row.external, Total: row.total, Grade: row.grade, Status: row.status
});
const feeRow = row => ({ ...names(row), Receipt: row.receiptNo, Transaction: row.transactionId, Amount: money(row.amountPaid), Method: row.method, Date: day(row.paidOn) });
const kinds = {
  students: ["Enrollment", "Student", "Course", "Semester", "Status"],
  attendance: ["Enrollment", "Student", "Subject", "Date", "Status"],
  results: ["Enrollment", "Student", "Subject", "Semester", "Credits", "Internal", "External", "Total", "Grade", "Status"],
  fees: ["Enrollment", "Student", "Receipt", "Transaction", "Amount", "Method", "Date"]
};

async function paymentScope(user) {
  if (user.role === "faculty") throw new HttpError(403, "Access denied");
  return (await scope(user)).records;
}

export async function receipt(req, res) {
  const id = v.identifier.parse(req.params).id;
  const payment = await requireRecord(FeePayment.findOne({ $and: [await paymentScope(req.user), { _id: id, amountPaid: trusted({ $gt: 0 }) }] })
    .populate(population));
  return exportRows(res, payment.receiptNo, "Fee receipt", kinds.fees, [feeRow(payment)], "pdf");
}

export async function marksheet(req, res) {
  const query = v.object({ student: v.id.optional(), semester: v.semester.optional() }).parse(req.query);
  if (!query.student && req.user.role !== "student") throw new HttpError(400, "Select a student");
  const filter = await academicFilter(req.user, query, "results");
  filter.$and.push({ publishedAt: trusted({ $ne: null, $lte: new Date() }) });
  const results = await Result.find(filter)
    .populate(population).populate("subject", "name credits").sort({ semester: 1, subject: 1 }).limit(500);
  if (!results.length) throw new HttpError(404, "No published results");
  const label = req.user.role === "faculty" ? "GPA for assigned subjects" : query.semester ? "SGPA" : "CGPA";
  return exportRows(res, "campusflow-marksheet", "Academic marksheet", kinds.results, results.map(resultRow), "pdf", [`${label} ${calculateCGPA(results).toFixed(2)}`]);
}

export async function report(req, res) {
  const { type } = v.object({ type: z.enum(["students", "attendance", "results", "fees"]) }).parse(req.params);
  const { format, student, ...range } = v.object({
    format: z.enum(["csv", "pdf"]).default("csv"), student: v.id.optional(), ...v.range
  }).parse(req.query);
  if (range.from && range.to && range.from > range.to) throw new HttpError(400, "Invalid date range");
  const limit = format === "pdf" ? 501 : 10001;
  const cap = rows => {
    if (rows.length === limit) throw new HttpError(422, "Report exceeds the export limit. Narrow the filters or use CSV");
    return rows;
  };
  const visibility = await scope(req.user);
  let rows;
  if (type === "students") {
    const records = await Student.find({ $and: [visibility.students, student ? { _id: student } : {}] })
      .select("enrollmentNo user course semester admissionStatus").populate("user", "name").populate("course", "name").limit(limit);
    rows = cap(records).map(row => ({
      Enrollment: row.enrollmentNo, Student: row.user?.name, Course: row.course?.name,
      Semester: row.semester, Status: row.admissionStatus
    }));
  } else if (type === "fees") {
    const paidOn = { $ne: null };
    if (range.from) paidOn.$gte = range.from;
    if (range.to) paidOn.$lt = addDays(range.to, 1);
    const records = await FeePayment.find({ $and: [await paymentScope(req.user), student ? { student } : {}, { paidOn: trusted(paidOn) }] })
      .populate(population).sort({ paidOn: -1 }).limit(limit);
    rows = cap(records).map(feeRow);
  } else {
    const filter = await academicFilter(req.user, { student, ...range }, type);
    const model = type === "attendance" ? Attendance : Result;
    if (type === "results" && (range.from || range.to)) {
      filter.$and.push({
        publishedAt: trusted({
          $ne: null,
          ...(range.from && { $gte: range.from }),
          ...(range.to && { $lt: addDays(range.to, 1) })
        })
      });
    }
    const records = await model.find(filter).populate(population).populate("subject", "name credits").limit(limit);
    rows = cap(records).map(type === "attendance" ? attendanceRow : resultRow);
  }
  return exportRows(res, `campusflow-${type}`, `${type[0].toUpperCase()}${type.slice(1)} report`, kinds[type], rows, format);
}

function bucket(rows, key, add) {
  const groups = new Map();
  for (const row of rows) {
    const label = key(row);
    const group = groups.get(label) ?? { label, total: 0 };
    groups.set(label, group);
    add(group, row);
  }
  return [...groups.values()].sort((a, b) => a.label.localeCompare(b.label));
}

export function analytics(metric) {
  return async (req, res) => {
    const today = getCampusDate(new Date(), env.TIMEZONE);
    const { from = addMonths(today, -3), to = today } = v.object(v.range).parse(req.query);
    if (from > to) throw new HttpError(400, "Invalid date range");
    const end = addDays(to, 1);
    const visibility = await scope(req.user);
    const students = () => Student.find(visibility.students).select("admissionStatus createdAt admissionDate");
    const attendance = () => Attendance.find({
      ...(visibility.records), date: trusted({ $gte: from, $lt: end })
    }).select("date status");
    const fees = () => req.user.role === "faculty" ? [] : FeePayment.find({
      ...visibility.records, paidOn: trusted({ $gte: from, $lt: end })
    }).select("paidOn amountPaid");
    const results = () => Result.find({ ...visibility.records, publishedAt: trusted({ $gte: from, $lt: end }) })
      .select("grade");
    if (metric === "attendance-trend") {
      const rows = bucket(await attendance(), row => day(row.date), (group, row) => {
        group.total += 1;
        group[row.status] = (group[row.status] ?? 0) + 1;
      });
      return send(res, rows.map(row => ({ ...row, percentage: calculateAttendancePercentage(row) })));
    }
    if (metric === "fee-collection") return send(res, bucket(await fees(), row => day(row.paidOn).slice(0, 7), (group, row) => { group.total += row.amountPaid; }));
    if (metric === "grade-distribution") return send(res, bucket(await results(), row => row.grade, group => { group.total += 1; }));
    if (metric === "admissions") return send(res, bucket(
      (await students()).filter(row => row.createdAt >= from && row.createdAt < end),
      row => day(row.createdAt).slice(0, 7), group => { group.total += 1; }
    ));
    const [studentRows, attendanceRows, feeRows, resultRows] = await Promise.all([students(), attendance(), fees(), results()]);
    const counts = { present: 0, absent: 0, late: 0 };
    for (const row of attendanceRows) counts[row.status] += 1;
    return send(res, {
      studentCount: studentRows.length,
      pendingAdmissions: studentRows.filter(row => row.admissionStatus === "pending").length,
      attendancePercentage: calculateAttendancePercentage(counts),
      feeCollection: feeRows.reduce((sum, row) => sum + row.amountPaid, 0),
      publishedResults: resultRows.length,
      currency: env.CURRENCY
    });
  };
}
