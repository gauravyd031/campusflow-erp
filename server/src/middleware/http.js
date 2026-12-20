import jwt from "jsonwebtoken";
import { User } from "../models/index.js";
import { authConfig } from "../config/auth.js";

export class HttpError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

export const handle = (fn) => (req, res, next) =>
  Promise.resolve().then(() => fn(req, res, next)).catch(next);

export function send(res, data, message = "OK", status = 200) {
  return res.status(status).json({ success: true, data, message });
}

export const authenticate = handle(async (req, res, next) => {
  const token = /^Bearer (\S+)$/.exec(req.get("authorization") ?? "")?.[1];
  const claims = verify(token, "access");
  const user = await User.findById(claims.sub).select("+tokenVersion");
  if (!user?.isActive || user.tokenVersion !== claims.version) {
    throw new HttpError(401, "Authentication required");
  }
  req.user = user;
  next();
});

export function verify(token, type) {
  try {
    const claims = jwt.verify(token, authConfig[type + "Secret"], {
      algorithms: [authConfig.algorithm],
      issuer: authConfig.issuer,
      audience: authConfig.audience
    });
    if (claims.type !== type || !/^[a-f0-9]{24}$/.test(claims.sub)) throw new Error();
    return claims;
  } catch {
    throw new HttpError(401, "Invalid or expired session");
  }
}

export const roles = (...allowed) => (req, res, next) => {
  if (!allowed.includes(req.user.role)) return next(new HttpError(403, "Access denied"));
  next();
};

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  const status = error.code === 11000 ? 409
    : error.name === "VersionError" ? 409
    : ["ZodError", "ValidationError", "CastError", "StrictModeError"].includes(error.name) ? 400
    : error.statusCode ?? error.status ?? 500;
  if (status >= 500) console.error(req.id, error.name);
  const message = status >= 500 ? "Internal server error"
    : error.code === 11000 ? "A record with that identifier already exists"
    : error.name === "ZodError" ? error.issues.map(issue => [issue.path.join("."), issue.message].filter(Boolean).join(" ")).join(", ")
    : error.message;
  return res.status(status).json({ success: false, data: null, message });
}
