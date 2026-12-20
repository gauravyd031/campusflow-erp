import mongoose from "mongoose";
import {
  ACADEMIC,
  GRADE_VALUES,
  RESULT_STATUS_VALUES
} from "../config/constants.js";
import { calculateGrade } from "../utils/academics.js";
import {
  schemaOptions,
  reference,
  semesterField
} from "./schemaOptions.js";

function marksField(maximum) {
  return {
    type: Number,
    required: true,
    min: 0,
    max: maximum,
    validate: {
      validator(value) {
        return (
          Number.isFinite(value) &&
          Math.abs(value * 100 - Math.round(value * 100)) <= 1e-8
        );
      },
      message: "Marks must have at most two decimal places"
    }
  };
}

const resultSchema = new mongoose.Schema(
  {
    student: reference("Student"),

    subject: reference("Subject"),

    semester: semesterField(),

    internal: marksField(ACADEMIC.MAX_INTERNAL),

    external: marksField(ACADEMIC.MAX_EXTERNAL),

    total: marksField(ACADEMIC.MAX_TOTAL),

    grade: {
      type: String,
      required: true,
      enum: GRADE_VALUES
    },

    gradePoint: {
      type: Number,
      required: true,
      min: 0,
      max: 10,
      validate: Number.isInteger
    },

    status: {
      type: String,
      required: true,
      enum: RESULT_STATUS_VALUES
    },

    enteredBy: reference("User"),

    publishedAt: {
      type: Date,
      default: null
    }
  },
  schemaOptions
);

resultSchema.pre("validate", function () {
  if (
    !Number.isFinite(this.internal) ||
    !Number.isFinite(this.external)
  ) {
    return;
  }

  try {
    const calculated = calculateGrade(
      this.internal,
      this.external
    );

    this.total = calculated.total;
    this.grade = calculated.grade;
    this.gradePoint = calculated.gradePoint;
    this.status = calculated.status;
  } catch (error) {
    this.invalidate("internal", error.message);
  }
});

resultSchema.pre(
  ["updateOne", "updateMany", "findOneAndUpdate", "replaceOne"],
  function () {
    throw new Error(
      "Result changes require document validation and save()"
    );
  }
);

resultSchema.index(
  { student: 1, subject: 1, semester: 1 },
  {
    unique: true,
    name: "result_student_subject_semester_unique"
  }
);

resultSchema.index(
  { student: 1, semester: 1, publishedAt: 1 },
  { name: "result_student_semester_published" }
);

resultSchema.index(
  { subject: 1, semester: 1, grade: 1 },
  { name: "result_subject_semester_grade" }
);

resultSchema.index(
  { grade: 1, status: 1 },
  { name: "result_grade_status" }
);

resultSchema.index(
  { enteredBy: 1, updatedAt: -1 },
  { name: "result_entered_by" }
);

const Result =
  mongoose.models.Result ||
  mongoose.model("Result", resultSchema);

export default Result;
