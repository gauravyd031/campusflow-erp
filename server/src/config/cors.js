import { env } from "./env.js";

const allowedOrigins = new Set(env.CLIENT_ORIGINS);

export function isAllowedOrigin(origin) {
  return allowedOrigins.has(origin);
}

export const corsOptions = {
  origin(origin, callback) {
    if (!origin || isAllowedOrigin(origin)) {
      callback(null, true);

      return;
    }

    const error = new Error("Origin is not permitted");

    error.statusCode = 403;

    callback(error);
  },

  credentials: true,

  methods: [
    "GET",
    "POST",
    "PUT",
    "PATCH",
    "DELETE",
    "OPTIONS"
  ],

  allowedHeaders: [
    "Content-Type",
    "Authorization",
    "X-Requested-With"
  ],

  exposedHeaders: [
    "Content-Disposition",
    "X-Request-Id"
  ],

  maxAge: 600,

  optionsSuccessStatus: 204
};
