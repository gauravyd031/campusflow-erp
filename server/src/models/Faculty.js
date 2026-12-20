import mongoose from "mongoose";
import {
  schemaOptions,
  reference,
  codeField,
  phoneField,
  uniqueReferences
} from "./schemaOptions.js";

const facultySchema = new mongoose.Schema(
  {
    user: reference("User"),

    employeeId: codeField(40),

    department: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120
    },

    designation: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
      default: "Assistant Professor"
    },

    phone: {
      ...phoneField(false),
      default: null
    },

    subjects: {
      type: [reference("Subject")],
      default: [],
      validate: {
        validator: uniqueReferences,
        message: "Duplicate subject assignments are not permitted"
      }
    }
  },
  schemaOptions
);

facultySchema.index(
  { user: 1 },
  { unique: true, name: "faculty_user_unique" }
);

facultySchema.index(
  { employeeId: 1 },
  { unique: true, name: "faculty_employee_unique" }
);

facultySchema.index(
  { department: 1 },
  { name: "faculty_department" }
);

facultySchema.index(
  { subjects: 1 },
  { name: "faculty_subjects" }
);

const Faculty =
  mongoose.models.Faculty ||
  mongoose.model("Faculty", facultySchema);

export default Faculty;
