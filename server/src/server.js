import app from "./app.js";
import { connectDatabase, disconnectDatabase } from "./config/database.js";
import { createDatabaseIndexes } from "./config/createIndexes.js";
import { env, isProduction } from "./config/env.js";

try {
  await connectDatabase();
  if (!isProduction) await createDatabaseIndexes();
  const server = app.listen(env.PORT, isProduction ? "0.0.0.0" : "127.0.0.1", () => {
    console.log(`CampusFlow API listening on port ${env.PORT}`);
  });

  function stop(exitCode) {
    const timeout = setTimeout(() => process.exit(1), 10000);
    timeout.unref();
    server.close(async () => {
      try {
        await disconnectDatabase();
        process.exitCode = exitCode;
      } catch {
        process.exitCode = 1;
      } finally {
        clearTimeout(timeout);
      }
    });
  }

  server.once("error", error => {
    console.error(`API listener failed (${error.code ?? error.name})`);
    stop(1);
  });
  process.once("SIGINT", () => stop(0));
  process.once("SIGTERM", () => stop(0));
} catch (error) {
  console.error(`API startup failed (${error.code ?? error.name})`);
  await disconnectDatabase();
  process.exitCode = 1;
}
