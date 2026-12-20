import { Router } from "express";
import rateLimit from "express-rate-limit";
import { env } from "../config/env.js";
import { pingDatabase } from "../config/database.js";
import { Course, Faculty, FeeStructure, Subject, User } from "../models/index.js";
import { authenticate, handle, roles, send } from "../middleware/http.js";
import * as auth from "../controllers/auth.js";
import * as catalog from "../controllers/catalog.js";
import * as academic from "../controllers/academic.js";
import * as fees from "../controllers/fees.js";
import * as reporting from "../controllers/reporting.js";
import * as v from "../validators/input.js";

const router = Router();
const admin = roles("admin");
const teaching = roles("admin", "faculty");
const finance = roles("admin", "student");

const limit = rateLimit({
  windowMs: env.AUTH_RATE_LIMIT_WINDOW_MS,
  limit: env.AUTH_RATE_LIMIT_MAX,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  handler(req, res) {
    res.status(429).json({ success: false, data: null, message: "Too many requests. Try again later." });
  }
});

router.get("/health", handle(async (req, res) => {
  const ready = await pingDatabase().catch(() => false);
  return res.status(ready ? 200 : 503).json({ success: ready, data: { database: ready ? "ready" : "unavailable" }, message: ready ? "Ready" : "Unavailable" });
}));
router.post("/auth/login", limit, auth.requireOrigin, handle(auth.signIn));
router.post("/auth/refresh", limit, auth.requireOrigin, handle(auth.refresh));
router.post("/auth/logout", limit, auth.requireOrigin, handle(auth.logout));
router.use(authenticate);
router.get("/auth/me", handle(auth.me));
router.post("/auth/register", limit, admin, handle(auth.register));
router.get("/users", admin, handle((req, res) => catalog.catalogList(req, res, User)));
router.patch("/users/:id", admin, handle(catalog.updateUser));
router.get("/students", handle(catalog.students));
router.post("/students", admin, handle(catalog.createStudent));
router.get("/students/:id", handle(catalog.studentDetail));
router.patch("/students/:id", admin, handle(catalog.updateStudent));
router.patch("/students/:id/admission", admin, handle(catalog.review));
router.delete("/students/:id", admin, handle(catalog.deleteStudent));

for (const [path, model, schema] of [
  ["/courses", Course, v.course], ["/faculty", Faculty, v.faculty],
  ["/subjects", Subject, v.subject], ["/fees/structures", FeeStructure, v.structure]
]) {
  const read = model === FeeStructure ? [admin] : [];
  router.get(path, ...read, handle((req, res) => catalog.catalogList(req, res, model)));
  router.get(`${path}/:id`, ...read, handle((req, res) => catalog.catalogDetail(req, res, model)));
  router.post(path, admin, handle(catalog.saveCatalog(model, schema)));
  router.patch(`${path}/:id`, admin, handle(catalog.saveCatalog(model, schema)));
}

router.delete("/fees/structures/:id", admin, handle(fees.deleteStructure));
router.get("/attendance", handle(academic.academicList("attendance")));
router.get("/attendance/summary", handle(academic.attendanceSummary));
router.post("/attendance/bulk", teaching, handle(academic.mark));
router.post("/fees/payments", admin, handle(fees.recordPayment));
router.get("/fees/dues", finance, handle(fees.dues));
router.get("/fees/receipts/:id", finance, handle(reporting.receipt));
router.get("/results", handle(academic.academicList("results")));
router.get("/results/marksheet", handle(reporting.marksheet));
router.post("/results/bulk", teaching, handle(academic.enter));
router.get("/reports/:type", handle(reporting.report));
for (const metric of ["overview", "attendance-trend", "fee-collection", "grade-distribution", "admissions"]) {
  router.get(`/analytics/${metric}`, handle(reporting.analytics(metric)));
}
export default router;
