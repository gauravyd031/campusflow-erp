import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import { z } from "zod";

const environmentPath = fileURLToPath(
  new URL("../../.env", import.meta.url)
);

dotenv.config({ path: environmentPath });

const booleanString = z
  .enum(["true", "false"])
  .transform((value) => value === "true");

const durationSchema = z
  .string()
  .regex(/^[1-9]\d{0,5}[smhd]$/, "Use a duration such as 15m or 7d");

const originSchema = z.string().transform((value, context) => {
  const origins = value
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (origins.length === 0) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "At least one client origin is required"
    });

    return z.NEVER;
  }

  const normalized = [];

  for (const origin of origins) {
    try {
      const url = new URL(origin);

      if (
        !["http:", "https:"].includes(url.protocol) ||
        url.username ||
        url.password ||
        url.search ||
        url.hash ||
        url.pathname !== "/"
      ) {
        throw new Error("Invalid origin");
      }

      normalized.push(url.origin);
    } catch {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Client origins must be valid HTTP or HTTPS origins"
      });

      return z.NEVER;
    }
  }

  return [...new Set(normalized)];
});

const timeZoneSchema = z.string().refine((value) => {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value }).format();

    return true;
  } catch {
    return false;
  }
}, "Invalid IANA time zone");

const environmentSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),

    PORT: z.coerce.number().int().min(1).max(65535).default(5000),

    MONGODB_URI: z
      .string()
      .trim()
      .regex(
        /^mongodb(?:\+srv)?:\/\/.+/,
        "A valid MongoDB connection string is required"
      ),

    CLIENT_ORIGINS: originSchema,

    JWT_ACCESS_SECRET: z.string().min(43),

    JWT_REFRESH_SECRET: z.string().min(43),

    JWT_ACCESS_EXPIRES_IN: durationSchema.default("15m"),

    JWT_REFRESH_EXPIRES_IN: durationSchema.default("7d"),

    COOKIE_SECURE: booleanString.default(false),

    COOKIE_SAME_SITE: z
      .enum(["strict", "lax", "none"])
      .default("lax"),

    COOKIE_DOMAIN: z
      .string()
      .trim()
      .default("")
      .transform((value) => value || undefined),

    TRUST_PROXY: z.coerce.number().int().min(0).max(10).default(0),

    AUTH_RATE_LIMIT_WINDOW_MS: z.coerce
      .number()
      .int()
      .min(1000)
      .max(86400000)
      .default(900000),

    AUTH_RATE_LIMIT_MAX: z.coerce
      .number()
      .int()
      .min(1)
      .max(10000)
      .default(30),

    BCRYPT_ROUNDS: z.coerce.number().int().min(12).max(12).default(12),

    INSTITUTE_NAME: z.string().trim().min(2).max(150),

    INSTITUTE_ADDRESS: z.string().trim().min(5).max(400),

    INSTITUTE_EMAIL: z.string().trim().email(),

    INSTITUTE_PHONE: z.string().trim().min(7).max(30),

    CURRENCY: z.string().trim().regex(/^[A-Z]{3}$/).default("INR"),

    TIMEZONE: timeZoneSchema.default("Asia/Kolkata"),

    SEED_ENABLED: booleanString.default(false),

    SEED_PASSWORD: z.string().default(""),

    SEED_RANDOM: z.coerce
      .number()
      .int()
      .min(1)
      .max(4294967295)
      .default(20261220)
  })
  .superRefine((value, context) => {
    if (value.JWT_ACCESS_SECRET === value.JWT_REFRESH_SECRET) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["JWT_REFRESH_SECRET"],
        message: "Access and refresh secrets must be different"
      });
    }

    if (value.COOKIE_SAME_SITE === "none" && !value.COOKIE_SECURE) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["COOKIE_SECURE"],
        message: "SameSite=None requires secure cookies"
      });
    }

    if (value.NODE_ENV === "production") {
      if (!value.COOKIE_SECURE) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["COOKIE_SECURE"],
          message: "Production requires secure cookies"
        });
      }

      if (value.SEED_ENABLED) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["SEED_ENABLED"],
          message: "Seeding must be disabled in production"
        });
      }

      if (
        value.CLIENT_ORIGINS.some(
          (origin) => !origin.startsWith("https://")
        )
      ) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["CLIENT_ORIGINS"],
          message: "Production client origins must use HTTPS"
        });
      }
    }

    if (
      value.SEED_ENABLED &&
      (
        value.SEED_PASSWORD.length < 10 ||
        Buffer.byteLength(value.SEED_PASSWORD, "utf8") > 72
      )
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["SEED_PASSWORD"],
        message: "Seed password must contain at least 10 characters and at most 72 bytes"
      });
    }
  });

const result = environmentSchema.safeParse({
  ...process.env,
  CLIENT_ORIGINS: process.env.CLIENT_ORIGINS || process.env.RENDER_EXTERNAL_URL
});

if (!result.success) {
  const errors = result.error.issues.map(
    (issue) => `${issue.path.join(".")}: ${issue.message}`
  );

  throw new Error(
    `Invalid environment configuration\n${errors.join("\n")}`
  );
}

export const env = Object.freeze({
  ...result.data,
  CLIENT_ORIGINS: Object.freeze(result.data.CLIENT_ORIGINS)
});

export const isProduction = env.NODE_ENV === "production";

export const isDevelopment = env.NODE_ENV === "development";

export const isTest = env.NODE_ENV === "test";
