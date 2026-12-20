import mongoose from "mongoose";
import {
  ADMISSION_STATUS,
  ADMISSION_STATUS_VALUES,
  GENDERS
} from "../config/constants.js";
import { normalizeCalendarDate } from "../utils/dates.js";
import {
  schemaOptions,
  reference,
  semesterField,
  codeField,
  phoneField
} from "./schemaOptions.js";

const addressSchema = new mongoose.Schema(
  {
    line1: {
      type: String,
      required: true,
      trim: true,
      maxlength: 180
    },

    line2: {
      type: String,
      trim: true,
      maxlength: 180,
      default: ""
    },

    city: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80
    },

    state: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80
    },

    postalCode: {
      type: String,
      required: true,
      trim: true,
      maxlength: 15,
      match: /^[A-Za-z0-9 -]{3,15}$/
    },

    country: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
      default: "India"
    }
  },
  {
    _id: false,
    strict: "throw"
  }
);

const guardianSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100
    },

    relationship: {
      type: String,
      required: true,
      trim: true,
      maxlength: 50
    },

    phone: phoneField(),

    email: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 254,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
      default: null
    }
  },
  {
    _id: false,
    strict: "throw"
  }
);

const studentSchema = new mongoose.Schema(
  {
    user: reference("User"),

    enrollmentNo: codeField(40),

    course: reference("Course"),

    semester: semesterField(),

    dob: {
      type: Date,
      required: true,
      set: normalizeCalendarDate,
      validate: {
        validator(value) {
          return (
            value.getTime() < Date.now() &&
            value.getUTCFullYear() >= 1900
          );
        },
        message: "Invalid date of birth"
      }
    },

    gender: {
      type: String,
      required: true,
      enum: GENDERS
    },

    phone: phoneField(),

    address: {
      type: addressSchema,
      required: true
    },

    guardian: {
      type: guardianSchema,
      required: true
    },

    admissionStatus: {
      type: String,
      enum: ADMISSION_STATUS_VALUES,
      default: ADMISSION_STATUS.PENDING,
      required: true
    },

    admissionDate: {
      type: Date,
      default: null,
      set(value) {
        return value == null
          ? null
          : normalizeCalendarDate(value);
      }
    },

    reviewedBy: {
      ...reference("User", false),
      default: null
    },

    reviewedAt: {
      type: Date,
      default: null
    },

    rejectionReason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: null
    }
  },
  schemaOptions
);

studentSchema.index(
  { user: 1 },
  { unique: true, name: "student_user_unique" }
);

studentSchema.index(
  { enrollmentNo: 1 },
  { unique: true, name: "student_enrollment_unique" }
);

studentSchema.index(
  { course: 1, semester: 1, admissionStatus: 1 },
  { name: "student_course_semester_status" }
);

studentSchema.index(
  { admissionStatus: 1, admissionDate: -1 },
  { name: "student_admission_status_date" }
);

studentSchema.index(
  { createdAt: -1 },
  { name: "student_created_at" }
);

studentSchema.pre("validate", function () {
  if (
    this.admissionStatus === ADMISSION_STATUS.APPROVED &&
    !this.admissionDate
  ) {
    this.invalidate(
      "admissionDate",
      "Approved students require an admission date"
    );
  }

  if (
    this.admissionStatus !== ADMISSION_STATUS.APPROVED &&
    this.admissionDate
  ) {
    this.invalidate(
      "admissionDate",
      "Only approved students can have an admission date"
    );
  }

  if (
    this.admissionStatus === ADMISSION_STATUS.REJECTED &&
    !this.rejectionReason?.trim()
  ) {
    this.invalidate(
      "rejectionReason",
      "Rejected admissions require a reason"
    );
  }

  if (
    this.admissionStatus !== ADMISSION_STATUS.REJECTED &&
    this.rejectionReason
  ) {
    this.invalidate(
      "rejectionReason",
      "Rejection reason requires rejected admission status"
    );
  }

  if (
    this.dob &&
    this.admissionDate &&
    this.dob >= this.admissionDate
  ) {
    this.invalidate(
      "dob",
      "Date of birth must precede admission"
    );
  }
});

const Student =
  mongoose.models.Student ||
  mongoose.model("Student", studentSchema);

export default Student;
