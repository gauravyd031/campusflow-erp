import mongoose from "mongoose";
import {
  ATTENDANCE_STATUS_VALUES
} from "../config/constants.js";
import { normalizeCalendarDate } from "../utils/dates.js";
import {
  schemaOptions,
  reference
} from "./schemaOptions.js";

const attendanceSchema = new mongoose.Schema(
  {
    student: reference("Student"),

    subject: reference("Subject"),

    date: {
      type: Date,
      required: true,
      set: normalizeCalendarDate
    },

    status: {
      type: String,
      required: true,
      enum: ATTENDANCE_STATUS_VALUES
    },

    markedBy: reference("User"),

    remarks: {
      type: String,
      trim: true,
      maxlength: 300,
      default: ""
    }
  },
  schemaOptions
);

attendanceSchema.index(
  { student: 1, subject: 1, date: 1 },
  {
    unique: true,
    name: "attendance_student_subject_date_unique"
  }
);

attendanceSchema.index(
  { subject: 1, date: -1, status: 1 },
  { name: "attendance_subject_date_status" }
);

attendanceSchema.index(
  { student: 1, date: -1, status: 1 },
  { name: "attendance_student_date_status" }
);

attendanceSchema.index(
  { date: -1, status: 1 },
  { name: "attendance_date_status" }
);

attendanceSchema.index(
  { markedBy: 1, date: -1 },
  { name: "attendance_faculty_date" }
);

const Attendance =
  mongoose.models.Attendance ||
  mongoose.model("Attendance", attendanceSchema);

export default Attendance;
