import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { randomUUID, createHash } from "node:crypto";
import { authConfig, clearRefreshCookieOptions, refreshCookieOptions } from "../config/auth.js";
import { isAllowedOrigin } from "../config/cors.js";
import { User, RefreshSession } from "../models/index.js";
import { HttpError, send, verify } from "../middleware/http.js";
import { account, login } from "../validators/input.js";

const hash = value => createHash("sha256").update(value).digest("hex");
const fallback = await bcrypt.hash(randomUUID(), authConfig.bcryptRounds);

function sign(user, type, options = {}) {
  return jwt.sign({ type, version: user.tokenVersion }, authConfig[type + "Secret"], {
    algorithm: authConfig.algorithm,
    issuer: authConfig.issuer,
    audience: authConfig.audience,
    subject: String(user._id),
    expiresIn: authConfig[type + "ExpiresIn"],
    ...options
  });
}

function deliver(res, user, token) {
  res.set("Cache-Control", "no-store");
  res.cookie(authConfig.cookieName, token, refreshCookieOptions);
  return send(res, { user: user.toPublicProfile(), accessToken: sign(user, "access") });
}

function sessionFor(user, token, familyId, req) {
  return new RefreshSession({
    user: user._id,
    familyId,
    tokenHash: hash(token),
    expiresAt: new Date(Date.now() + authConfig.refreshTokenLifetime),
    userAgent: req.get("user-agent")?.slice(0, 512),
    ipAddress: req.ip?.slice(0, 64)
  });
}

export function requireOrigin(req, res, next) {
  if (!isAllowedOrigin(req.get("origin"))) return next(new HttpError(403, "Trusted origin required"));
  next();
}

export async function register(req, res) {
  const { password, ...data } = account.parse(req.body);
  const user = await User.create({ ...data, isActive: data.role !== "student", passwordHash: await bcrypt.hash(password, authConfig.bcryptRounds) });
  return send(res, user.toPublicProfile(), "Account created", 201);
}

export async function signIn(req, res) {
  const input = login.parse(req.body);
  const user = await User.findOne({ email: input.email }).select("+passwordHash +tokenVersion");
  const valid = await bcrypt.compare(input.password, user?.passwordHash ?? fallback);
  if (!valid || !user?.isActive || (input.role && input.role !== user.role)) {
    throw new HttpError(401, "Invalid credentials");
  }
  user.lastLoginAt = new Date();
  await user.save();
  const token = sign(user, "refresh", { jwtid: randomUUID() });
  await sessionFor(user, token, randomUUID(), req).save();
  return deliver(res, user, token);
}

export async function refresh(req, res) {
  const token = req.cookies[authConfig.cookieName];
  const claims = verify(token, "refresh");
  const user = await User.findById(claims.sub).select("+tokenVersion");
  if (!user?.isActive || user.tokenVersion !== claims.version) throw new HttpError(401, "Session expired");
  const current = await RefreshSession.findOne({ tokenHash: hash(token), user: user._id });
  if (!current || current.isExpired) throw new HttpError(401, "Session expired");
  const replacementToken = sign(user, "refresh", { jwtid: randomUUID() });
  const replacement = sessionFor(user, replacementToken, current.familyId, req);
  const now = new Date();
  await replacement.save();
  let accepted = false;
  try {
    const claimed = await RefreshSession.updateOne({ _id: current._id, revokedAt: null }, {
      $set: { revokedAt: now, replacedBy: replacement._id, lastUsedAt: now }
    });
    accepted = claimed.modifiedCount === 1;
    if (!accepted) throw new HttpError(401, "Session already rotated");
  } finally {
    if (!accepted) await RefreshSession.deleteOne({ _id: replacement._id });
  }
  return deliver(res, user, replacementToken);
}

export async function logout(req, res) {
  const token = req.cookies[authConfig.cookieName];
  if (typeof token === "string") {
    const session = await RefreshSession.findOne({ tokenHash: hash(token) });
    if (session) await RefreshSession.updateMany({ familyId: session.familyId, revokedAt: null }, { $set: { revokedAt: new Date() } });
  }
  res.clearCookie(authConfig.cookieName, clearRefreshCookieOptions);
  return send(res, null, "Signed out");
}

export const me = (req, res) => send(res, req.user.toPublicProfile());
