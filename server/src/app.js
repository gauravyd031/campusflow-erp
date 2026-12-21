import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import path from "node:path";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import morgan from "morgan";
import { corsOptions } from "./config/cors.js";
import { env } from "./config/env.js";
import { errorHandler, HttpError } from "./middleware/http.js";
import routes from "./routes/index.js";

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", env.TRUST_PROXY);
app.set("query parser", "simple");
app.use((req, res, next) => {
  req.id = randomUUID();
  res.set("X-Request-Id", req.id);
  res.set("Cache-Control", "no-store");
  next();
});
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      frameSrc: ["'self'", "blob:"],
      objectSrc: ["'self'", "blob:"]
    }
  }
}));
app.use(cors(corsOptions));
app.use(morgan((tokens, req, res) =>
  [req.id, tokens.method(req, res), req.path, tokens.status(req, res), tokens["response-time"](req, res), "ms"].join(" ")
));
app.use(express.json({ limit: "256kb" }));
app.use(cookieParser());
app.use("/api/v1", routes);

if (env.NODE_ENV === "production") {
  const clientDirectory = fileURLToPath(new URL("../../client/dist/", import.meta.url));
  app.use("/assets", express.static(path.join(clientDirectory, "assets"), {
    fallthrough: false,
    immutable: true,
    maxAge: "1y",
    setHeaders: (res) => res.set("Cache-Control", "public, max-age=31536000, immutable")
  }));
  app.get(/^\/(?:[a-zA-Z0-9-]+\/)*[a-zA-Z0-9-]*$/, (req, res, next) => {
    const firstSegment = req.path.split("/")[1];
    if (firstSegment === "api" || firstSegment === "assets" || req.path.length > 256 || !req.accepts("html")) return next();
    return res.sendFile(path.join(clientDirectory, "index.html"), (error) => {
      if (error) next(error);
    });
  });
}

app.use((req, res, next) => next(new HttpError(404, "Route not found")));
app.use(errorHandler);

export default app;
