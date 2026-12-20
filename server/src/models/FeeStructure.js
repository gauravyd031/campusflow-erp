import mongoose from "mongoose";
import { MONEY } from "../config/constants.js";
import { calculateFeeTotal } from "../utils/money.js";
import { normalizeCalendarDate } from "../utils/dates.js";
import {
  schemaOptions,
  reference,
  semesterField
} from "./schemaOptions.js";

const feeComponentSchema = new mongoose.Schema(
  {
    label: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100
    },

    amount: {
      type: Number,
      required: true,
      min: 1,
      max: MONEY.MAX_AMOUNT,
      validate: {
        validator: Number.isSafeInteger,
        message: "Amount must be an integer in minor currency units"
      }
    }
  },
  {
    _id: false,
    strict: "throw"
  }
);

const feeStructureSchema = new mongoose.Schema(
  {
    course: reference("Course"),

    semester: semesterField(),

    components: {
      type: [feeComponentSchema],
      required: true,
      validate: [
        {
          validator(components) {
            return (
              Array.isArray(components) &&
              components.length > 0 &&
              components.length <= 30
            );
          },
          message: "A fee structure requires between 1 and 30 components"
        },
        {
          validator(components) {
            const labels = components.map(
              ({ label }) => label?.trim().toLowerCase()
            );

            return new Set(labels).size === labels.length;
          },
          message: "Fee component labels must be unique"
        },
        {
          validator(components) {
            try {
              calculateFeeTotal(components);

              return true;
            } catch {
              return false;
            }
          },
          message: "Invalid fee structure total"
        }
      ]
    },

    dueDate: {
      type: Date,
      required: true,
      set: normalizeCalendarDate
    },

    isActive: {
      type: Boolean,
      required: true,
      default: true
    },

    createdBy: {
      ...reference("User", false),
      default: null
    }
  },
  schemaOptions
);

feeStructureSchema.index(
  { course: 1, semester: 1 },
  {
    unique: true,
    name: "fee_structure_course_semester_unique"
  }
);

feeStructureSchema.index(
  { dueDate: 1, isActive: 1 },
  { name: "fee_structure_due_active" }
);

feeStructureSchema.virtual("totalAmount").get(function () {
  if (!this.components?.length) {
    return 0;
  }

  return calculateFeeTotal(this.components);
});

const FeeStructure =
  mongoose.models.FeeStructure ||
  mongoose.model("FeeStructure", feeStructureSchema);

export default FeeStructure;
