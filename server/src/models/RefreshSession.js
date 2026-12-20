import mongoose from "mongoose";
import {
  reference,
  schemaOptions
} from "./schemaOptions.js";

const refreshSessionSchema = new mongoose.Schema(
  {
    user: reference("User"),

    tokenHash: {
      type: String,
      required: true,
      select: false,
      minlength: 64,
      maxlength: 64,
      match: /^[a-f0-9]{64}$/
    },

    familyId: {
      type: String,
      required: true,
      trim: true,
      minlength: 36,
      maxlength: 36,
      match: /^[a-f0-9-]{36}$/i
    },

    expiresAt: {
      type: Date,
      required: true
    },

    revokedAt: {
      type: Date,
      default: null
    },

    replacedBy: {
      ...reference("RefreshSession", false),
      default: null
    },

    userAgent: {
      type: String,
      trim: true,
      maxlength: 512,
      default: null
    },

    ipAddress: {
      type: String,
      trim: true,
      maxlength: 64,
      default: null
    },

    lastUsedAt: {
      type: Date,
      default: Date.now
    }
  },
  schemaOptions
);

refreshSessionSchema.index(
  { tokenHash: 1 },
  { unique: true, name: "refresh_token_hash_unique" }
);

refreshSessionSchema.index(
  { expiresAt: 1 },
  {
    expireAfterSeconds: 0,
    name: "refresh_session_expiry"
  }
);

refreshSessionSchema.index(
  { user: 1, revokedAt: 1 },
  { name: "refresh_user_revocation" }
);

refreshSessionSchema.index(
  { familyId: 1, revokedAt: 1 },
  { name: "refresh_family_revocation" }
);

refreshSessionSchema.virtual("isExpired").get(function () {
  return this.expiresAt.getTime() <= Date.now();
});

refreshSessionSchema.virtual("isRevoked").get(function () {
  return Boolean(this.revokedAt);
});

const RefreshSession =
  mongoose.models.RefreshSession ||
  mongoose.model("RefreshSession", refreshSessionSchema);

export default RefreshSession;
