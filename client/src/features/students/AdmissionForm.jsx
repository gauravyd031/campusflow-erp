import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { FormSelect } from "../../components/ui/SelectControl.jsx";
import { Button, Card } from "../../components/ui/primitives.jsx";
import { Field, PageHeading, RecordsError, RecordsLoading } from "../../components/ui/Records.jsx";
import { readAll, recordId, write } from "../../lib/records.js";
import { cn } from "../../lib/cn.js";
import { useAuth } from "../auth/AuthProvider.jsx";
import { admissionDefaults, admissionSchema, genders, profileSchema } from "./admissionSchema.js";

const steps = [
  { title: "Account", fields: ["accountMode", "user", "name", "email", "password"] },
  { title: "Enrollment", fields: ["course", "semester", "enrollmentNo", "dob", "gender", "phone"] },
  { title: "Contact details", fields: ["address", "guardian"] }
];

function getError(errors, key) {
  return key.split(".").reduce((current, part) => current?.[part], errors)?.message;
}

export default function AdmissionForm({ student }) {
  const editing = Boolean(student);
  const formSteps = editing ? steps.slice(1) : steps;
  const [step, setStep] = useState(0);
  const [provisioned, setProvisioned] = useState(null);
  const { user } = useAuth();
  const navigate = useNavigate();
  const cache = useQueryClient();

  const options = useQuery({
    queryKey: ["admission-options", user.id, editing],
    queryFn: async ({ signal }) => {
      const [courses, users, students] = await Promise.all([
        readAll("/courses", signal),
        editing ? [] : readAll("/users", signal),
        editing ? [] : readAll("/students", signal)
      ]);
      const linkedUsers = new Set(students.map((row) => recordId(row.user)));
      return {
        courses: courses.filter((course) => course.isActive),
        accounts: users.filter((account) => account.role === "student" && !linkedUsers.has(recordId(account)))
      };
    }
  });

  const {
    register, control, handleSubmit, trigger, watch, setValue, setError,
    formState: { errors, isSubmitting }
  } = useForm({ defaultValues: admissionDefaults(student), resolver: zodResolver(editing ? profileSchema : admissionSchema) });

  const accountMode = watch("accountMode");
  const courseId = watch("course");
  const selectedCourse = options.data?.courses.find((course) => recordId(course) === courseId);

  useEffect(() => {
    if (selectedCourse && Number(watch("semester")) > selectedCourse.durationSems) {
      setValue("semester", 1, { shouldValidate: true });
    }
  }, [selectedCourse, setValue, watch]);

  const input = (key, label, attributes = {}) => (
    <Field key={key} label={label} error={getError(errors, key)}>
      {(props) => <input {...props} {...register(key)} {...attributes} />}
    </Field>
  );

  const select = (key, label, choices, disabled = false) => (
    <Field key={key} label={label} error={getError(errors, key)}>
      {(props) => (
        <FormSelect {...props} control={control} name={key} disabled={disabled}>
          {choices.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
        </FormSelect>
      )}
    </Field>
  );

  async function progress() {
    if (await trigger(formSteps[step].fields, { shouldFocus: true })) setStep((index) => index + 1);
  }

  async function save(values) {
    try {
      const { accountMode: mode, user: existing, name, email, password, ...profile } = values;
      const course = options.data.courses.find((row) => recordId(row) === profile.course);
      if (!course || profile.semester > course.durationSems) {
        setStep(editing ? 0 : 1);
        setError("semester", { message: "Choose a semester available for this course." });
        return;
      }

      profile.guardian.email ||= null;
      let account = provisioned;
      if (!editing && !account) {
        const created = mode === "new" ? await write("post", "/auth/register", { name, email, password, role: "student" }) : null;
        account = created ? recordId(created) : existing;
        setProvisioned(account);
      }

      const saved = editing
        ? await write("patch", `/students/${recordId(student)}`, profile)
        : await write("post", "/students", { ...profile, user: account });

      await cache.invalidateQueries();
      toast.success(editing ? "Student profile saved" : "Admission submitted for review");
      navigate(`/students/${recordId(saved)}`, { replace: true });
    } catch (error) {
      setError("root", { message: error?.response?.data?.message || "Could not save the application. Try again." });
    }
  }

  function invalid(issues) {
    const index = formSteps.findIndex(({ fields }) => fields.some((name) => issues[name]));
    if (index >= 0) setStep(index);
  }

  if (options.isPending) return <RecordsLoading label="Loading admission options" />;
  if (options.isError) return <RecordsError error={options.error} retry={() => options.refetch()} />;

  const current = formSteps[step].title;
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeading title={editing ? "Edit student" : "New admission"} description={editing ? student.user?.name : "Enter the application details before sending it for review."}>
        <Button asChild><Link to={editing ? `/students/${recordId(student)}` : "/admissions"}>Cancel</Link></Button>
      </PageHeading>

      <ol aria-label="Application steps" className="grid gap-2 sm:grid-flow-col sm:auto-cols-fr">
        {formSteps.map(({ title }, index) => (
          <li key={title} aria-current={index === step ? "step" : undefined} className={cn(
            "flex items-center gap-2 rounded-control border border-border px-3 py-2 text-sm font-semibold",
            index === step ? "bg-muted text-foreground" : "bg-card text-muted-foreground"
          )}>
            <span className={cn("grid size-6 shrink-0 place-items-center rounded-full text-xs", index <= step ? "bg-brand text-white" : "bg-muted")}>
              {index < step ? <Check size={14} aria-hidden="true" /> : index + 1}
            </span>{title}
          </li>
        ))}
      </ol>

      <Card className="p-5 sm:p-7">
        <form noValidate onSubmit={step === formSteps.length - 1 ? handleSubmit(save, invalid) : (event) => { event.preventDefault(); progress(); }}>
          <h2 className="mb-5 text-lg font-extrabold">{current}</h2>
          {current === "Account" && (
            <fieldset disabled={Boolean(provisioned) || isSubmitting} className="grid gap-4 sm:grid-cols-2">
              {select("accountMode", "Account option", [["new", "Create student account"], ["existing", "Link an existing account"]])}
              {accountMode === "new" ? (
                <>
                  {input("name", "Full name", { autoComplete: "off" })}
                  {input("email", "Student email", { type: "email", autoComplete: "off" })}
                  {input("password", "Initial password", { type: "password", autoComplete: "new-password" })}
                </>
              ) : select("user", "Student account", [["", "Choose an account"], ...options.data.accounts.map((account) => [recordId(account), `${account.name} · ${account.email}`])])}
              {provisioned && <p className="text-sm text-muted-foreground sm:col-span-2">The account is saved and will be linked when the application is submitted.</p>}
            </fieldset>
          )}
          {current === "Enrollment" && (
            <div className="grid gap-4 sm:grid-cols-2">
              {select("course", "Course", [["", "Choose a course"], ...options.data.courses.map((course) => [recordId(course), `${course.code} · ${course.name}`])])}
              {select("semester", "Semester", Array.from({ length: selectedCourse?.durationSems ?? 1 }, (_, index) => [index + 1, `Semester ${index + 1}`]))}
              {input("enrollmentNo", "Enrollment number")}
              {input("dob", "Date of birth", { type: "date" })}
              {select("gender", "Gender", genders)}
              {input("phone", "Student phone", { type: "tel" })}
            </div>
          )}
          {current === "Contact details" && (
            <div className="space-y-6">
              <fieldset className="grid gap-4 sm:grid-cols-2">
                <legend className="mb-3 font-semibold">Address</legend>
                {input("address.line1", "Street address")}
                {input("address.line2", "Address line 2 (optional)")}
                {input("address.city", "City")}
                {input("address.state", "State or province")}
                {input("address.postalCode", "Postal code")}
                {input("address.country", "Country")}
              </fieldset>
              <fieldset className="grid gap-4 sm:grid-cols-2">
                <legend className="mb-3 font-semibold">Guardian</legend>
                {input("guardian.name", "Guardian name")}
                {input("guardian.relationship", "Relationship")}
                {input("guardian.phone", "Guardian phone", { type: "tel" })}
                {input("guardian.email", "Guardian email (optional)", { type: "email" })}
              </fieldset>
            </div>
          )}
          {errors.root && <p role="alert" className="login-error mt-4 text-sm">{errors.root.message}</p>}
          <div className="mt-6 flex justify-between gap-2 border-t border-border pt-4">
            <Button disabled={step === 0 || isSubmitting} onClick={() => setStep((index) => index - 1)}><ChevronLeft size={16} aria-hidden="true" />Back</Button>
            <Button key={current} type="submit" variant="primary" disabled={isSubmitting}>
              {step < formSteps.length - 1 ? <>Continue<ChevronRight size={16} aria-hidden="true" /></> : editing ? "Save changes" : "Submit admission"}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
