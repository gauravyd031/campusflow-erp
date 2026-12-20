import test from "node:test";
import assert from "node:assert/strict";

import {
  calculateGrade,
  calculateCGPA,
  calculateAttendancePercentage
} from "../src/utils/academics.js";

test("calculates all grade boundaries", () => {
  const cases = [
    [30, 70, "O", 10, "pass"],
    [30, 60, "O", 10, "pass"],
    [25, 55, "A+", 9, "pass"],
    [20, 50, "A", 8, "pass"],
    [20, 40, "B+", 7, "pass"],
    [20, 30, "B", 6, "pass"],
    [15, 30, "C", 5, "pass"],
    [10, 30, "P", 4, "pass"],
    [10, 29.99, "F", 0, "fail"],
    [0, 0, "F", 0, "fail"]
  ];

  for (const [
    internal,
    external,
    grade,
    gradePoint,
    status
  ] of cases) {
    const result = calculateGrade(internal, external);

    assert.equal(result.grade, grade);
    assert.equal(result.gradePoint, gradePoint);
    assert.equal(result.status, status);
  }
});

test("rejects invalid assessment marks", () => {
  assert.throws(() => calculateGrade(31, 50), RangeError);
  assert.throws(() => calculateGrade(20, 71), RangeError);
  assert.throws(() => calculateGrade(-1, 50), RangeError);
  assert.throws(() => calculateGrade(20, -1), RangeError);
  assert.throws(() => calculateGrade(20.555, 40), RangeError);
  assert.throws(() => calculateGrade(Number.NaN, 40), RangeError);
});

test("calculates credit-weighted CGPA", () => {
  const results = [
    { gradePoint: 10, credits: 4 },
    { gradePoint: 8, credits: 3 },
    { gradePoint: 6, credits: 2 }
  ];

  assert.equal(calculateCGPA(results), 8.44);
});

test("retains failed subject credits in CGPA", () => {
  assert.equal(
    calculateCGPA([
      { gradePoint: 10, credits: 4 },
      { gradePoint: 0, credits: 4 }
    ]),
    5
  );
});

test("accepts populated subject credits", () => {
  assert.equal(
    calculateCGPA([
      {
        gradePoint: 9,
        subject: { credits: 4 }
      },
      {
        gradePoint: 7,
        subject: { credits: 4 }
      }
    ]),
    8
  );
});

test("returns zero CGPA for no results", () => {
  assert.equal(calculateCGPA([]), 0);
});

test("counts late attendance as attended", () => {
  assert.equal(
    calculateAttendancePercentage({
      present: 75,
      absent: 20,
      late: 5
    }),
    80
  );
});

test("rounds attendance percentage to two decimal places", () => {
  assert.equal(
    calculateAttendancePercentage({
      present: 2,
      absent: 1,
      late: 0
    }),
    66.67
  );
});

test("returns zero attendance for no classes", () => {
  assert.equal(calculateAttendancePercentage({}), 0);
});

test("rejects invalid attendance counts", () => {
  assert.throws(
    () =>
      calculateAttendancePercentage({
        present: -1,
        absent: 5
      }),
    RangeError
  );
});
