import {
  ACADEMIC,
  GRADE_SCALE,
  RESULT_STATUS
} from "../config/constants.js";

export function roundToTwo(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function validateMarks(value, maximum, label) {
  if (
    !Number.isFinite(value) ||
    value < 0 ||
    value > maximum ||
    Math.abs(value * 100 - Math.round(value * 100)) > 1e-8
  ) {
    throw new RangeError(
      `${label} must be between 0 and ${maximum} with at most two decimal places`
    );
  }
}

export function calculateGrade(internal, external) {
  validateMarks(internal, ACADEMIC.MAX_INTERNAL, "Internal marks");
  validateMarks(external, ACADEMIC.MAX_EXTERNAL, "External marks");

  const total = roundToTwo(internal + external);

  const matchingGrade = GRADE_SCALE.find(
    ({ minimum }) => total >= minimum
  );

  return {
    total,
    grade: matchingGrade.grade,
    gradePoint: matchingGrade.gradePoint,
    status:
      total >= ACADEMIC.PASS_MARKS
        ? RESULT_STATUS.PASS
        : RESULT_STATUS.FAIL
  };
}

export function calculateCGPA(results) {
  if (!Array.isArray(results)) {
    throw new TypeError("Results must be an array");
  }

  let totalCredits = 0;
  let weightedGradePoints = 0;

  for (const result of results) {
    const credits = result.credits ?? result.subject?.credits;
    const gradePoint = result.gradePoint;

    if (!Number.isInteger(credits) || credits <= 0) {
      throw new RangeError("Each result requires positive subject credits");
    }

    if (
      !Number.isFinite(gradePoint) ||
      gradePoint < 0 ||
      gradePoint > 10
    ) {
      throw new RangeError("Invalid grade point");
    }

    totalCredits += credits;
    weightedGradePoints += credits * gradePoint;
  }

  return totalCredits === 0
    ? 0
    : roundToTwo(weightedGradePoints / totalCredits);
}

export function calculateAttendancePercentage({
  present = 0,
  absent = 0,
  late = 0
}) {
  const values = [present, absent, late];

  if (values.some((value) => !Number.isSafeInteger(value) || value < 0)) {
    throw new RangeError("Attendance counts must be non-negative integers");
  }

  const total = present + absent + late;

  return total === 0
    ? 0
    : roundToTwo(((present + late) / total) * 100);
}
