import mongoose from "mongoose";
import { ACADEMIC } from "../config/constants.js";
import {
  schemaOptions,
  reference,
  codeField,
  uniqueReferences
} from "./schemaOptions.js";

const courseSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 150
    },

    code: codeField(20),

    department: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120
    },

    durationSems: {
      type: Number,
      required: true,
      min: ACADEMIC.MIN_SEMESTER,
      max: ACADEMIC.MAX_SEMESTER,
      validate: {
        validator: Number.isInteger,
        message: "Course duration must be an integer"
      }
    },

    subjects: {
      type: [reference("Subject")],
      default: [],
      validate: {
        validator: uniqueReferences,
        message: "Duplicate course subjects are not permitted"
      }
    },

    description: {
      type: String,
      trim: true,
      maxlength: 1500,
      default: ""
    },

    isActive: {
      type: Boolean,
      default: true,
      required: true
    }
  },
  schemaOptions
);

courseSchema.index(
  { code: 1 },
  { unique: true, name: "course_code_unique" }
);

courseSchema.index(
  { department: 1, isActive: 1 },
  { name: "course_department_active" }
);

courseSchema.index(
  { name: 1 },
  { name: "course_name" }
);

const Course =
  mongoose.models.Course ||
  mongoose.model("Course", courseSchema);

export default Course;
