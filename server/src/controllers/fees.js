import { randomUUID } from "node:crypto";
import { FeePayment, FeeStructure, Student } from "../models/index.js";
import { env } from "../config/env.js";
import { HttpError, send } from "../middleware/http.js";
import { getCampusDate } from "../utils/dates.js";
import { calculateFeeBalance, calculateFeeTotal } from "../utils/money.js";
import * as v from "../validators/input.js";
import { requireRecord, scope, trusted } from "./scope.js";

export async function dues(req, res) {
  const { student: id } = v.object({ student: v.id.optional() }).parse(req.query);
  if (!id && req.user.role === "admin") throw new HttpError(400, "Select a student");
  const student = await requireRecord(Student.findOne({
    $and: [(await scope(req.user)).students, id ? { _id: id } : {}, { admissionStatus: "approved" }]
  }));
  const [structures, payments] = await Promise.all([
    FeeStructure.find({ course: student.course, semester: trusted({ $lte: student.semester }), isActive: true }).sort("semester"),
    FeePayment.find({ student: student._id }).sort({ paidOn: -1 })
  ]);
  const today = getCampusDate(new Date(), env.TIMEZONE);
  const items = structures.map(structure => {
    const transactions = payments.filter(payment => payment.structure.equals(structure._id));
    const paid = transactions.reduce((sum, payment) => sum + payment.amountPaid, 0);
    const balance = calculateFeeBalance({ total: structure.totalAmount, paid, dueDate: structure.dueDate, today });
    return { structure, payments: transactions, ...balance };
  });
  return send(res, { student: student._id, currency: env.CURRENCY, items, payments });
}

export async function recordPayment(req, res) {
  const input = v.payment.parse(req.body);
  const student = await requireRecord(Student.findOne({ _id: input.student, admissionStatus: "approved" }));
  const structure = await requireRecord(FeeStructure.findOne({
    _id: input.structure, course: student.course, semester: trusted({ $lte: student.semester }), isActive: true
  }));
  const total = calculateFeeTotal(structure.components);
  const receiptNo = `CF-RCP-${randomUUID().toUpperCase()}`;
  const paidOn = new Date();
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const history = await FeePayment.find({ student: student._id, structure: structure._id }).select("amountPaid");
    const before = history.reduce((sum, item) => sum + item.amountPaid, 0);
    if (before + input.amountPaid > total) throw new HttpError(409, "Payment exceeds the outstanding balance");
    try {
      const payment = await FeePayment.create({
        ...input, receiptNo, paidOn, recordedBy: req.user._id, balanceBefore: before,
        status: before + input.amountPaid === total ? "paid" : "partial"
      });
      return send(res, payment, "Payment recorded", 201);
    } catch (error) {
      if (error.code !== 11000 || !error.keyPattern?.balanceBefore) throw error;
    }
  }
  throw new HttpError(409, "Balance changed. Retry the payment");
}

export async function deleteStructure(req, res) {
  const { id } = v.identifier.parse(req.params);
  const structure = await requireRecord(FeeStructure.findById(id));
  structure.isActive = false;
  await structure.save();
  return send(res, null, "Fee structure archived");
}
