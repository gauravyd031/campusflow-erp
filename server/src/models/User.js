import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import {
  ROLES,
  ROLE_VALUES
} from "../config/constants.js";
import { schemaOptions } from "./schemaOptions.js";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100
    },

    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    },

    passwordHash: {
      type: String,
      required: true,
      select: false,
      match: /^\$2[aby]\$12\$[./A-Za-z0-9]{53}$/
    },

    role: {
      type: String,
      required: true,
      enum: ROLE_VALUES,
      default: ROLES.STUDENT
    },

    avatar: {
      type: String,
      trim: true,
      maxlength: 2048,
      default: null,
      validate: {
        validator(value) {
          if (!value) {
            return true;
          }

          try {
            const url = new URL(value);

            return url.protocol === "https:";
          } catch {
            return false;
          }
        },
        message: "Avatar must be an HTTPS URL"
      }
    },

    isActive: {
      type: Boolean,
      default: true,
      required: true
    },

    tokenVersion: {
      type: Number,
      default: 0,
      min: 0,
      select: false,
      validate: Number.isSafeInteger
    },

    lastLoginAt: {
      type: Date,
      default: null
    }
  },
  schemaOptions
);

userSchema.index(
  { email: 1 },
  { unique: true, name: "user_email_unique" }
);

userSchema.index(
  { role: 1, isActive: 1 },
  { name: "user_role_active" }
);

userSchema.index(
  { name: 1 },
  { name: "user_name" }
);

userSchema.index(
  { createdAt: -1 },
  { name: "user_created_at" }
);

userSchema.methods.comparePassword = async function (password) {
  if (!this.passwordHash || typeof password !== "string") {
    return false;
  }

  if (Buffer.byteLength(password, "utf8") > 72) {
    return false;
  }

  return bcrypt.compare(password, this.passwordHash);
};

userSchema.methods.toPublicProfile = function () {
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    role: this.role,
    avatar: this.avatar,
    isActive: this.isActive,
    lastLoginAt: this.lastLoginAt,
    createdAt: this.createdAt
  };
};

const User =
  mongoose.models.User || mongoose.model("User", userSchema);

export default User;
