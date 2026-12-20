import mongoose from "mongoose";
import { ACADEMIC } from "../config/constants.js";

export const schemaOptions = {
  timestamps: true,
  strict: "throw",
  optimisticConcurrency: true,
  toJSON: {
    virtuals: true,
    versionKey: false,
    transform(document, result) {
      delete result.passwordHash;
      delete result.tokenHash;
      delete result.tokenVersion;

      return result;
    }
  }
};

export function reference(model, required = true) {
  return {
    type: mongoose.Schema.Types.ObjectId,
    ref: model,
    required
  };
}

export function semesterField() {
  return {
    type: Number,
    required: true,
    min: ACADEMIC.MIN_SEMESTER,
    max: ACADEMIC.MAX_SEMESTER,
    validate: {
      validator: Number.isInteger,
      message: "Semester must be an integer"
    }
  };
}

export function codeField(maxlength = 30) {
  return {
    type: String,
    required: true,
    trim: true,
    uppercase: true,
    minlength: 2,
    maxlength,
    match: /^[A-Z0-9][A-Z0-9_-]*$/
  };
}

export function phoneField(required = true) {
  return {
    type: String,
    required,
    trim: true,
    minlength: 7,
    maxlength: 24,
    match: /^\+?[0-9][0-9 ()-]{6,23}$/
  };
}

export function uniqueReferences(values) {
  return (
    Array.isArray(values) &&
    new Set(values.map((value) => String(value))).size === values.length
  );
}
