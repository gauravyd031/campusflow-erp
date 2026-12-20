export const ROLES = Object.freeze({
  ADMIN: "admin",
  FACULTY: "faculty",
  STUDENT: "student"
});

export const ROLE_VALUES = Object.freeze(Object.values(ROLES));

export const ADMISSION_STATUS = Object.freeze({
  PENDING: "pending",
  APPROVED: "approved",
  REJECTED: "rejected"
});

export const ADMISSION_STATUS_VALUES = Object.freeze(
  Object.values(ADMISSION_STATUS)
);

export const ATTENDANCE_STATUS = Object.freeze({
  PRESENT: "present",
  ABSENT: "absent",
  LATE: "late"
});

export const ATTENDANCE_STATUS_VALUES = Object.freeze(
  Object.values(ATTENDANCE_STATUS)
);

export const PAYMENT_STATUS = Object.freeze({
  PAID: "paid",
  PARTIAL: "partial",
  PENDING: "pending",
  OVERDUE: "overdue"
});

export const PAYMENT_STATUS_VALUES = Object.freeze(
  Object.values(PAYMENT_STATUS)
);

export const PAYMENT_METHODS = Object.freeze([
  "cash",
  "upi",
  "card",
  "bank_transfer",
  "cheque",
  "online"
]);

export const GENDERS = Object.freeze([
  "male",
  "female",
  "non_binary",
  "other",
  "prefer_not_to_say"
]);

export const RESULT_STATUS = Object.freeze({
  PASS: "pass",
  FAIL: "fail"
});

export const RESULT_STATUS_VALUES = Object.freeze(
  Object.values(RESULT_STATUS)
);

export const ACADEMIC = Object.freeze({
  MIN_SEMESTER: 1,
  MAX_SEMESTER: 16,
  MAX_INTERNAL: 30,
  MAX_EXTERNAL: 70,
  MAX_TOTAL: 100,
  PASS_MARKS: 40,
  MIN_CREDITS: 1,
  MAX_CREDITS: 20,
  MIN_ATTENDANCE_PERCENTAGE: 75
});

export const GRADE_SCALE = Object.freeze([
  Object.freeze({ minimum: 90, grade: "O", gradePoint: 10 }),
  Object.freeze({ minimum: 80, grade: "A+", gradePoint: 9 }),
  Object.freeze({ minimum: 70, grade: "A", gradePoint: 8 }),
  Object.freeze({ minimum: 60, grade: "B+", gradePoint: 7 }),
  Object.freeze({ minimum: 50, grade: "B", gradePoint: 6 }),
  Object.freeze({ minimum: 45, grade: "C", gradePoint: 5 }),
  Object.freeze({ minimum: 40, grade: "P", gradePoint: 4 }),
  Object.freeze({ minimum: 0, grade: "F", gradePoint: 0 })
]);

export const GRADE_VALUES = Object.freeze(
  GRADE_SCALE.map(({ grade }) => grade)
);

export const REPORT_TYPES = Object.freeze([
  "students",
  "attendance",
  "fees",
  "results"
]);

export const REPORT_FORMATS = Object.freeze(["csv", "pdf"]);

export const PAGINATION = Object.freeze({
  DEFAULT_PAGE: 1,
  DEFAULT_LIMIT: 20,
  MAX_LIMIT: 100
});

export const AUTH = Object.freeze({
  REFRESH_COOKIE_NAME: "campusflow_refresh",
  REFRESH_COOKIE_PATH: "/api/v1/auth",
  TOKEN_ISSUER: "campusflow-api",
  TOKEN_AUDIENCE: "campusflow-client",
  TOKEN_ALGORITHM: "HS256",
  PASSWORD_MIN_LENGTH: 10,
  PASSWORD_MAX_BYTES: 72
});

export const MONEY = Object.freeze({
  MINOR_UNITS: 100,
  MAX_AMOUNT: 100000000000
});
