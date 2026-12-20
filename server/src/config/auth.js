import { env } from "./env.js";
import { AUTH } from "./constants.js";

const durationMultipliers = Object.freeze({
  s: 1000,
  m: 60000,
  h: 3600000,
  d: 86400000
});

export function durationToMilliseconds(duration) {
  const match = /^([1-9]\d{0,5})([smhd])$/.exec(duration);

  if (!match) {
    throw new TypeError("Invalid token duration");
  }

  return Number(match[1]) * durationMultipliers[match[2]];
}

const accessTokenLifetime = durationToMilliseconds(
  env.JWT_ACCESS_EXPIRES_IN
);

const refreshTokenLifetime = durationToMilliseconds(
  env.JWT_REFRESH_EXPIRES_IN
);

if (accessTokenLifetime >= refreshTokenLifetime) {
  throw new Error(
    "Refresh-token lifetime must exceed access-token lifetime"
  );
}

if (accessTokenLifetime > 3600000) {
  throw new Error("Access-token lifetime cannot exceed one hour");
}

if (refreshTokenLifetime > 30 * 86400000) {
  throw new Error("Refresh-token lifetime cannot exceed 30 days");
}

export const authConfig = Object.freeze({
  algorithm: AUTH.TOKEN_ALGORITHM,
  issuer: AUTH.TOKEN_ISSUER,
  audience: AUTH.TOKEN_AUDIENCE,
  accessSecret: env.JWT_ACCESS_SECRET,
  refreshSecret: env.JWT_REFRESH_SECRET,
  accessExpiresIn: env.JWT_ACCESS_EXPIRES_IN,
  refreshExpiresIn: env.JWT_REFRESH_EXPIRES_IN,
  accessTokenLifetime,
  refreshTokenLifetime,
  bcryptRounds: env.BCRYPT_ROUNDS,
  cookieName: AUTH.REFRESH_COOKIE_NAME
});

export const refreshCookieOptions = Object.freeze({
  httpOnly: true,
  secure: env.COOKIE_SECURE,
  sameSite: env.COOKIE_SAME_SITE,
  path: AUTH.REFRESH_COOKIE_PATH,
  maxAge: refreshTokenLifetime,
  ...(env.COOKIE_DOMAIN
    ? { domain: env.COOKIE_DOMAIN }
    : {})
});

export const clearRefreshCookieOptions = Object.freeze({
  httpOnly: refreshCookieOptions.httpOnly,
  secure: refreshCookieOptions.secure,
  sameSite: refreshCookieOptions.sameSite,
  path: refreshCookieOptions.path,
  ...(refreshCookieOptions.domain
    ? { domain: refreshCookieOptions.domain }
    : {})
});
