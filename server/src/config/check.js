import { env } from "./env.js";
import { authConfig } from "./auth.js";

console.table({
  Environment: env.NODE_ENV,
  Port: env.PORT,
  "Client origins": env.CLIENT_ORIGINS.join(", "),
  "Access token lifetime": authConfig.accessExpiresIn,
  "Refresh token lifetime": authConfig.refreshExpiresIn,
  "Secure cookies": env.COOKIE_SECURE,
  "SameSite policy": env.COOKIE_SAME_SITE,
  "Bcrypt cost": env.BCRYPT_ROUNDS,
  Institute: env.INSTITUTE_NAME,
  Currency: env.CURRENCY,
  Timezone: env.TIMEZONE,
  "Development seeding": env.SEED_ENABLED
});

console.log("Configuration validated successfully.");
