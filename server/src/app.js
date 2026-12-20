import { randomUUID } from "node:crypto";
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
app.use(helmet());
app.use(cors(corsOptions));
app.use(morgan((tokens, req, res) =>
  [req.id, tokens.method(req, res), req.path, tokens.status(req, res), tokens["response-time"](req, res), "ms"].join(" ")
));
app.use(express.json({ limit: "256kb" }));
app.use(cookieParser());
app.use("/api/v1", routes);
app.use((req, res, next) => next(new HttpError(404, "Route not found")));
app.use(errorHandler);

export default app;
