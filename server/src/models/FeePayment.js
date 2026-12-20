import mongoose from "mongoose";
import {
  MONEY,
  PAYMENT_METHODS,
  PAYMENT_STATUS,
  PAYMENT_STATUS_VALUES
} from "../config/constants.js";
import {
  schemaOptions,
  reference
} from "./schemaOptions.js";

const feePaymentSchema = new mongoose.Schema(
  {
    student: reference("Student"),

    structure: reference("FeeStructure"),

    amountPaid: {
      type: Number,
      required: true,
      min: 0,
      max: MONEY.MAX_AMOUNT,
      validate: {
        validator: Number.isSafeInteger,
        message: "Payment must be an integer in minor currency units"
      }
    },

    balanceBefore: { type: Number, min: 0, max: MONEY.MAX_AMOUNT, validate: Number.isSafeInteger },

    method: {
      type: String,
      enum: PAYMENT_METHODS,
      default: null
    },

    transactionId: {
      type: String,
      trim: true,
      uppercase: true,
      minlength: 4,
      maxlength: 120,
      match: /^[A-Z0-9][A-Z0-9_.:/-]*$/,
      default: null
    },

    receiptNo: {
      type: String,
      trim: true,
      uppercase: true,
      minlength: 4,
      maxlength: 60,
      match: /^[A-Z0-9][A-Z0-9_-]*$/,
      default: null
    },

    status: {
      type: String,
      enum: PAYMENT_STATUS_VALUES,
      required: true
    },

    paidOn: {
      type: Date,
      default: null
    },

    recordedBy: reference("User"),

    notes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: ""
    }
  },
  schemaOptions
);

feePaymentSchema.index(
  { student: 1, structure: 1, balanceBefore: 1 },
  {
    unique: true,
    partialFilterExpression: { balanceBefore: { $type: "number" } },
    name: "fee_payment_balance_unique"
  }
);

feePaymentSchema.index(
  { transactionId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      transactionId: { $type: "string" }
    },
    name: "fee_payment_transaction_unique"
  }
);

feePaymentSchema.index(
  { receiptNo: 1 },
  {
    unique: true,
    partialFilterExpression: {
      receiptNo: { $type: "string" }
    },
    name: "fee_payment_receipt_unique"
  }
);

feePaymentSchema.index(
  { student: 1, structure: 1, paidOn: -1 },
  { name: "fee_payment_student_structure_date" }
);

feePaymentSchema.index(
  { structure: 1, status: 1 },
  { name: "fee_payment_structure_status" }
);

feePaymentSchema.index(
  { paidOn: -1, status: 1 },
  { name: "fee_payment_date_status" }
);

feePaymentSchema.index(
  { recordedBy: 1, createdAt: -1 },
  { name: "fee_payment_recorded_by" }
);

feePaymentSchema.pre("validate", function () {
  const settledTransaction = [
    PAYMENT_STATUS.PAID,
    PAYMENT_STATUS.PARTIAL
  ].includes(this.status);

  if (settledTransaction) {
    if (!Number.isSafeInteger(this.amountPaid) || this.amountPaid <= 0) {
      this.invalidate(
        "amountPaid",
        "A recorded payment must have a positive amount"
      );
    }

    for (const field of [
      "method",
      "transactionId",
      "receiptNo",
      "paidOn"
    ]) {
      if (!this[field]) {
        this.invalidate(
          field,
          `${field} is required for a recorded payment`
        );
      }
    }

    if (this.paidOn && this.paidOn.getTime() > Date.now()) {
      this.invalidate("paidOn", "Payment date cannot be in the future");
    }

    return;
  }

  if (this.amountPaid !== 0) {
    this.invalidate(
      "amountPaid",
      "Unpaid records must have an amount of zero"
    );
  }

  for (const field of [
    "method",
    "transactionId",
    "receiptNo",
    "paidOn"
  ]) {
    if (this[field] != null) {
      this.invalidate(
        field,
        `${field} must be empty for unpaid records`
      );
    }
  }
});

const FeePayment =
  mongoose.models.FeePayment ||
  mongoose.model("FeePayment", feePaymentSchema);

export default FeePayment;
