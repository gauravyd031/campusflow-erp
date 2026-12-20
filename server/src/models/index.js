import User from "./User.js";
import RefreshSession from "./RefreshSession.js";
import Student from "./Student.js";
import Faculty from "./Faculty.js";
import Course from "./Course.js";
import Subject from "./Subject.js";
import Attendance from "./Attendance.js";
import FeeStructure from "./FeeStructure.js";
import FeePayment from "./FeePayment.js";
import Result from "./Result.js";

export {
  User,
  RefreshSession,
  Student,
  Faculty,
  Course,
  Subject,
  Attendance,
  FeeStructure,
  FeePayment,
  Result
};

export const models = Object.freeze([
  User,
  RefreshSession,
  Student,
  Faculty,
  Course,
  Subject,
  Attendance,
  FeeStructure,
  FeePayment,
  Result
]);
