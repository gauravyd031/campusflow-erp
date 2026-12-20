import { z } from "zod";
import { ACADEMIC, ATTENDANCE_STATUS_VALUES, GENDERS, MONEY, PAYMENT_METHODS, ROLE_VALUES } from "../config/constants.js";
import { normalizeCalendarDate } from "../utils/dates.js";

export const object = (shape) => z.object(shape).strict();
export const id = z.string().regex(/^[0-9a-f]{24}$/i);
export const identifier = object({ id });
export const text = (max = 150, min = 1) => z.string().trim().min(min).max(max);
export const email = z.string().trim().toLowerCase().email().max(254);
export const password = z.string().min(10).max(72).refine(value => Buffer.byteLength(value) <= 72);
export const semester = z.coerce.number().int().min(1).max(ACADEMIC.MAX_SEMESTER);
export const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => {
  try { normalizeCalendarDate(value); return true; } catch { return false; }
}, "Invalid calendar date").transform(normalizeCalendarDate);
export const page = {
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20)
};
export const range = { from: date.optional(), to: date.optional() };
export const login = object({ email, password, role: z.enum(ROLE_VALUES).optional() });
export const account = object({ name: text(100, 2), email, password, role: z.enum(ROLE_VALUES) });
export const student = object({
  user: id, enrollmentNo: text(40, 2), course: id, semester, dob: date,
  gender: z.enum(GENDERS), phone: text(24, 7),
  address: object({
    line1: text(180), line2: text(180, 0).optional(), city: text(80),
    state: text(80), postalCode: text(15), country: text(80).optional()
  }),
  guardian: object({ name: text(100, 2), relationship: text(50), phone: text(24, 7), email: email.nullable().optional() })
});
export const course = object({ name: text(), code: text(20, 2), department: text(120, 2), durationSems: semester, description: text(1500, 0).optional(), isActive: z.boolean().optional() });
export const faculty = object({ user: id, employeeId: text(40, 2), department: text(120, 2), designation: text(100).optional(), phone: text(24, 7).nullable().optional() });
export const subject = object({ name: text(), code: text(30, 2), course: id, semester, credits: z.number().int().min(1).max(20), faculty: id.nullable().optional(), isActive: z.boolean().optional() });
export const structure = object({ course: id, semester, dueDate: date, components: z.array(object({ label: text(100, 2), amount: z.number().int().positive().max(MONEY.MAX_AMOUNT) })).min(1).max(30), isActive: z.boolean().optional() });
export const payment = object({ student: id, structure: id, amountPaid: z.number().int().positive().max(MONEY.MAX_AMOUNT), method: z.enum(PAYMENT_METHODS), transactionId: text(120, 4), notes: text(500, 0).optional() });
function roster(schema) {
  return z.array(schema).min(1).max(100).refine(rows => new Set(rows.map(row => row.student.toLowerCase())).size === rows.length, "Duplicate students");
}
export const attendance = object({
  subject: id, date, entries: roster(object({ student: id, status: z.enum(ATTENDANCE_STATUS_VALUES), remarks: text(300, 0).optional() }))
});
export const results = object({
  subject: id, publish: z.boolean().default(true),
  entries: roster(object({
    student: id,
    internal: z.number().min(0).max(30).multipleOf(0.01),
    external: z.number().min(0).max(70).multipleOf(0.01)
  }))
});
