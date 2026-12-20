import { z } from "zod";

const required = (label, max, min = 1) => z.string().trim().min(min, `${label} is required.`).max(max);
const id = z.string().regex(/^[0-9a-f]{24}$/i, "Choose an account or course.");
const phone = z.string().trim().regex(/^\+?[0-9][0-9 ()-]{6,23}$/, "Enter a valid phone number.");
const intake = {
  course: id,
  semester: z.coerce.number().int().min(1).max(16),
  enrollmentNo: z.string().trim().toUpperCase().regex(/^[A-Z0-9][A-Z0-9_-]{1,39}$/, "Use letters, numbers, hyphens or underscores."),
  dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a date of birth.").refine((value) => {
    const date = new Date(`${value}T00:00:00Z`);
    return Number.isFinite(date.getTime()) && date.getUTCFullYear() >= 1900
      && date.toISOString().slice(0, 10) === value && date < new Date();
  }, "Enter a valid date of birth."),
  gender: z.string().refine((value) => ["male", "female", "non_binary", "other", "prefer_not_to_say"].includes(value), "Choose a gender."),
  phone,
  address: z.object({
    line1: required("Street address", 180),
    line2: z.string().trim().max(180),
    city: required("City", 80),
    state: required("State or province", 80),
    postalCode: z.string().trim().regex(/^[A-Za-z0-9 -]{3,15}$/, "Enter a valid postal code."),
    country: required("Country", 80)
  }),
  guardian: z.object({
    name: required("Guardian name", 100, 2),
    relationship: required("Relationship", 50),
    phone,
    email: z.string().trim().email("Enter a valid email address.").or(z.literal(""))
  })
};

export const profileSchema = z.object(intake);
export const admissionSchema = profileSchema.extend({
  accountMode: z.enum(["new", "existing"]),
  user: z.string(),
  name: z.string().trim(),
  email: z.string().trim().toLowerCase(),
  password: z.string()
}).superRefine((values, context) => {
  const issue = (key, message) => context.addIssue({ code: "custom", path: [key], message });
  if (values.accountMode === "existing") {
    if (!id.safeParse(values.user).success) issue("user", "Choose an existing student account.");
    return;
  }
  if (!required("Student name", 100, 2).safeParse(values.name).success) issue("name", "Enter a student name of 2 to 100 characters.");
  if (!z.string().email().max(254).safeParse(values.email).success) issue("email", "Enter a valid email address.");
  if (values.password.length < 10 || new TextEncoder().encode(values.password).length > 72) issue("password", "Use at least 10 characters and at most 72 bytes.");
});

export const genders = [
  ["", "Select gender"], ["male", "Male"], ["female", "Female"], ["non_binary", "Non-binary"],
  ["other", "Other"], ["prefer_not_to_say", "Prefer not to say"]
];

export function admissionDefaults(student) {
  return {
    accountMode: "new", user: "", name: "", email: "", password: "",
    course: student?.course?.id ?? student?.course?._id ?? "",
    semester: student?.semester ?? 1,
    enrollmentNo: student?.enrollmentNo ?? "",
    dob: student?.dob?.slice(0, 10) ?? "",
    gender: student?.gender ?? "",
    phone: student?.phone ?? "",
    address: { line1: "", line2: "", city: "", state: "", postalCode: "", country: "India", ...student?.address },
    guardian: {
      name: student?.guardian?.name ?? "", relationship: student?.guardian?.relationship ?? "",
      phone: student?.guardian?.phone ?? "", email: student?.guardian?.email ?? ""
    }
  };
}
