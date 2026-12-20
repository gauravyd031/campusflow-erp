import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

import {
  User,
  Student,
  Course,
  Attendance,
  FeeStructure,
  FeePayment,
  Result
} from "../src/models/index.js";

function objectId() {
  return new mongoose.Types.ObjectId();
}

test("excludes sensitive user fields from JSON", async () => {
  const passwordHash = await bcrypt.hash(
    crypto.randomUUID(),
    12
  );

  const user = new User({
    name: "Test Administrator",
    email: "ADMIN@CAMPUSFLOW.TEST",
    passwordHash,
    role: "admin"
  });

  await user.validate();

  const output = user.toJSON();

  assert.equal(output.email, "admin@campusflow.test");
  assert.equal(output.passwordHash, undefined);
  assert.equal(output.tokenVersion, undefined);
});

test("rejects invalid roles", async () => {
  const user = new User({
    name: "Unknown Role",
    email: "unknown@campusflow.test",
    role: "superuser"
  });

  await assert.rejects(
    user.validate(),
    (error) => Boolean(error.errors.role)
  );
});

test("rejects duplicate course subject references", async () => {
  const subject = objectId();

  const course = new Course({
    name: "Computer Science",
    code: "CSE",
    department: "Computer Science",
    durationSems: 8,
    subjects: [subject, subject]
  });

  await assert.rejects(
    course.validate(),
    (error) => Boolean(error.errors.subjects)
  );
});

test("requires admission dates for approved students", async () => {
  const student = new Student({
    user: objectId(),
    enrollmentNo: "CF-2026-CSE-001",
    course: objectId(),
    semester: 1,
    dob: "2006-01-15",
    gender: "female",
    phone: "+91 90000 10001",
    address: {
      line1: "12 Campus Road",
      city: "Bengaluru",
      state: "Karnataka",
      postalCode: "560001"
    },
    guardian: {
      name: "Test Guardian",
      relationship: "Parent",
      phone: "+91 90000 10002"
    },
    admissionStatus: "approved"
  });

  await assert.rejects(
    student.validate(),
    (error) => Boolean(error.errors.admissionDate)
  );
});

test("normalizes attendance dates", async () => {
  const attendance = new Attendance({
    student: objectId(),
    subject: objectId(),
    markedBy: objectId(),
    status: "present",
    date: new Date("2026-05-20T14:35:00.000Z")
  });

  await attendance.validate();

  assert.equal(
    attendance.date.toISOString(),
    "2026-05-20T00:00:00.000Z"
  );
});

test("declares a unique attendance compound index", () => {
  const matchingIndex = Attendance.schema.indexes().find(
    ([keys, options]) =>
      keys.student === 1 &&
      keys.subject === 1 &&
      keys.date === 1 &&
      options.unique === true
  );

  assert.ok(matchingIndex);
});

test("rejects duplicate fee component labels", async () => {
  const structure = new FeeStructure({
    course: objectId(),
    semester: 1,
    dueDate: "2026-08-10",
    components: [
      { label: "Tuition", amount: 100000 },
      { label: "tuition", amount: 50000 }
    ]
  });

  await assert.rejects(
    structure.validate(),
    (error) => Boolean(error.errors.components)
  );
});

test("calculates fee structure totals", async () => {
  const structure = new FeeStructure({
    course: objectId(),
    semester: 1,
    dueDate: "2026-08-10",
    components: [
      { label: "Tuition", amount: 100000 },
      { label: "Library", amount: 50000 }
    ]
  });

  await structure.validate();

  assert.equal(structure.totalAmount, 150000);
});

test("rejects payments without transaction identifiers", async () => {
  const payment = new FeePayment({
    student: objectId(),
    structure: objectId(),
    recordedBy: objectId(),
    amountPaid: 100000,
    status: "paid",
    method: "upi",
    paidOn: new Date()
  });

  await assert.rejects(
    payment.validate(),
    (error) =>
      Boolean(error.errors.transactionId) &&
      Boolean(error.errors.receiptNo)
  );
});

test("automatically calculates result fields", async () => {
  const result = new Result({
    student: objectId(),
    subject: objectId(),
    semester: 1,
    internal: 27,
    external: 65,
    enteredBy: objectId()
  });

  await result.validate();

  assert.equal(result.total, 92);
  assert.equal(result.grade, "O");
  assert.equal(result.gradePoint, 10);
  assert.equal(result.status, "pass");
});

test("overwrites inconsistent derived result fields", async () => {
  const result = new Result({
    student: objectId(),
    subject: objectId(),
    semester: 1,
    internal: 12,
    external: 20,
    total: 100,
    grade: "O",
    gradePoint: 10,
    status: "pass",
    enteredBy: objectId()
  });

  await result.validate();

  assert.equal(result.total, 32);
  assert.equal(result.grade, "F");
  assert.equal(result.gradePoint, 0);
  assert.equal(result.status, "fail");
});
