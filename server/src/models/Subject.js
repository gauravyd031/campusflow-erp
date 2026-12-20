import mongoose from "mongoose";
import { ACADEMIC } from "../config/constants.js";
import {
  schemaOptions,
  reference,
  semesterField,
  codeField
} from "./schemaOptions.js";

const subjectSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 150
    },

    code: codeField(30),

    course: reference("Course"),

    semester: semesterField(),

    credits: {
      type: Number,
      required: true,
      min: ACADEMIC.MIN_CREDITS,
      max: ACADEMIC.MAX_CREDITS,
      validate: {
        validator: Number.isInteger,
        message: "Credits must be an integer"
      }
    },

    faculty: {
      ...reference("Faculty", false),
      default: null
    },

    isActive: {
      type: Boolean,
      required: true,
      default: true
    }
  },
  schemaOptions
);

subjectSchema.index(
  { course: 1, code: 1 },
  { unique: true, name: "subject_course_code_unique" }
);

subjectSchema.index(
  { course: 1, semester: 1, isActive: 1 },
  { name: "subject_course_semester_active" }
);

subjectSchema.index(
  { faculty: 1, semester: 1 },
  { name: "subject_faculty_semester" }
);

subjectSchema.index(
  { name: 1 },
  { name: "subject_name" }
);

const Subject =
  mongoose.models.Subject ||
  mongoose.model("Subject", subjectSchema);

export default Subject;
