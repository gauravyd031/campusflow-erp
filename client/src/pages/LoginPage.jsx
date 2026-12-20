import { useId, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import * as Tabs from "@radix-ui/react-tabs";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  BookOpenCheck,
  Check,
  Eye,
  EyeOff,
  GraduationCap,
  LoaderCircle,
  ShieldCheck,
  Wallet
} from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";

const roles = [
  {
    value: "admin",
    label: "Admin",
    email: "admin@campusflow.test",
    description: "Manage admissions, academics and campus operations."
  },
  {
    value: "faculty",
    label: "Faculty",
    email: "ananya.sharma@campusflow.test",
    description: "Open your assigned classes, attendance and gradebook."
  },
  {
    value: "student",
    label: "Student",
    email: "student001@campusflow.test",
    description: "View your attendance, fee balances and academic results."
  }
];

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  password: z.string()
    .min(10, "Enter at least 10 characters.")
    .refine((value) => new TextEncoder().encode(value).length <= 72, {
      message: "Use a password of 72 bytes or fewer."
    })
});

function CampusPanel() {
  const reducedMotion = useReducedMotion();

  const floating = (offset, delay) => reducedMotion ? {} : {
    animate: { y: [0, offset, 0] },
    transition: { duration: 6, delay, repeat: Infinity, ease: "easeInOut" }
  };

  return (
    <aside className="login-campus relative isolate hidden min-h-screen flex-col overflow-hidden p-10 text-white lg:flex xl:p-14">
      <div className="login-mesh pointer-events-none absolute inset-[-16%] -z-10" />
      <div className="login-grid pointer-events-none absolute inset-0 -z-10" />

      <div className="flex items-center gap-3">
        <span className="grid size-11 place-items-center rounded-control border border-white/25 bg-white/15">
          <GraduationCap aria-hidden="true" size={24} />
        </span>
        <span className="font-heading text-lg font-extrabold">CampusFlow</span>
      </div>

      <div className="my-auto pt-16">
        <h2 className="max-w-[13ch] text-5xl font-extrabold leading-[1.1] xl:text-6xl">
          A clearer view of campus life.
        </h2>
        <p className="mt-5 max-w-sm text-base leading-relaxed text-[rgb(var(--campus-mist))]">
          Follow the student journey from first admission to final results.
        </p>

        <div aria-hidden="true" className="relative mx-auto mt-8 h-64 w-full max-w-[28rem] select-none">
          <motion.div {...floating(-7, 0)} className="login-glass absolute left-1 top-8 flex items-center gap-4 p-4 xl:left-4">
            <div
              className="grid size-[3.75rem] place-items-center rounded-full p-[5px]"
              style={{ background: "conic-gradient(rgb(var(--campus-sage)) 0% 92%, rgb(255 255 255 / 0.2) 92% 100%)" }}
            >
              <span className="grid size-full place-items-center rounded-full bg-[rgb(var(--campus-navy))] text-sm font-bold tabular-nums">
                92%
              </span>
            </div>
            <div>
              <p className="text-sm font-semibold">Attendance</p>
              <p className="mt-1 text-xs text-[rgb(var(--campus-mist))]">This semester</p>
            </div>
          </motion.div>

          <motion.div {...floating(-9, 0.7)} className="login-glass absolute right-1 top-24 flex items-center gap-3 p-4 xl:right-2">
            <span className="grid size-9 place-items-center rounded-control bg-[rgb(var(--campus-gold)/0.20)] text-[rgb(var(--campus-gold))]">
              <Wallet size={17} />
            </span>
            <div>
              <p className="text-sm font-semibold">Fees received</p>
              <p className="mt-1 flex items-center gap-1 text-xs text-[rgb(var(--campus-sage))]">
                <Check size={13} />
                Receipt ready
              </p>
            </div>
          </motion.div>

          <motion.div {...floating(-6, 1.2)} className="login-glass absolute bottom-3 left-[16%] flex items-center gap-3 p-3">
            <span className="grid size-9 place-items-center rounded-control bg-[rgb(var(--campus-sage)/0.15)] text-[rgb(var(--campus-mist))]">
              <BookOpenCheck size={17} />
            </span>
            <p className="text-sm font-semibold">Semester results</p>
            <span className="rounded-full bg-[rgb(var(--campus-mist))] px-2.5 py-1 text-xs font-bold text-[rgb(var(--campus-navy))]">A+</span>
          </motion.div>
        </div>
      </div>
    </aside>
  );
}

export default function LoginPage({
  onSignIn,
  demoPassword = import.meta.env.DEV ? import.meta.env.VITE_DEMO_PASSWORD : undefined
}) {
  const [role, setRole] = useState("admin");
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState("");
  const baseId = useId();
  const reducedMotion = useReducedMotion();
  const selected = roles.find((item) => item.value === role);
  const {
    register,
    handleSubmit,
    setValue,
    setFocus,
    clearErrors,
    formState: { errors, isSubmitting }
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" }
  });

  function selectRole(value) {
    if (isSubmitting) return;
    setServerError("");
    setRole(value);
  }

  function fillDemo(demo) {
    setRole(demo.value);
    setServerError("");
    clearErrors();
    setValue("email", demo.email, { shouldDirty: true });
    setValue("password", demoPassword ?? "", { shouldDirty: Boolean(demoPassword) });
    setFocus("password");
  }

  async function submit(values) {
    setServerError("");
    try {
      await onSignIn({ ...values, role });
    } catch (error) {
      const status = error?.response?.status;

      if (status === 401) {
        setServerError("Check your email, password and selected role, then try again.");
      } else if (status === 429) {
        setServerError("Too many sign-in attempts. Try again later.");
      } else {
        setServerError("Sign-in is temporarily unavailable. Try again in a moment.");
      }
    }
  }

  return (
    <main className="min-h-screen lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <CampusPanel />

      <section aria-labelledby={`${baseId}-title`} className="relative flex min-h-screen items-center justify-center px-5 py-12 sm:px-10 lg:py-16">
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-gradient-to-b from-muted/70 to-transparent" />
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reducedMotion ? 0 : 0.28 }}
          className="relative w-full max-w-[27rem]"
        >
          <div className="mb-10 flex items-center gap-3 lg:hidden">
            <span className="grid size-10 place-items-center rounded-control bg-brand text-primary-foreground">
              <GraduationCap aria-hidden="true" size={22} />
            </span>
            <span className="font-heading font-extrabold">CampusFlow</span>
          </div>

          <header className="mb-7">
            <h1 id={`${baseId}-title`} className="text-4xl font-extrabold sm:text-5xl">Sign in</h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Choose your role to access your campus account.</p>
          </header>

          <Tabs.Root value={role} onValueChange={selectRole} activationMode="manual">
            <Tabs.List aria-label="Account role" className="grid grid-cols-3 gap-1 rounded-control border border-border bg-muted p-1">
              {roles.map((item) => (
                <Tabs.Trigger
                  key={item.value}
                  value={item.value}
                  disabled={isSubmitting}
                  className="relative isolate min-h-10 rounded-[9px] px-2 text-sm font-semibold text-muted-foreground data-[state=active]:text-foreground disabled:opacity-70"
                >
                  {role === item.value && (
                    <motion.span
                      aria-hidden="true"
                      layoutId={reducedMotion ? undefined : `${baseId}-active-role`}
                      transition={{ type: "spring", stiffness: 420, damping: 36 }}
                      className="absolute inset-0 -z-10 rounded-[9px] bg-card shadow-card"
                    />
                  )}
                  {item.label}
                </Tabs.Trigger>
              ))}
            </Tabs.List>
            {roles.map((item) => (
              <Tabs.Content
                key={item.value}
                value={item.value}
                className="mt-3 min-h-8 rounded-sm text-sm leading-relaxed text-muted-foreground"
              >
                {item.description}
              </Tabs.Content>
            ))}
          </Tabs.Root>

          <form noValidate onSubmit={handleSubmit(submit)} className="mt-4 space-y-5">
            <div>
              <label htmlFor={`${baseId}-email`} className="mb-2 block text-sm font-semibold">Email address</label>
              <input
                {...register("email")}
                id={`${baseId}-email`}
                type="email"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="you@college.edu"
                className="login-control"
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? `${baseId}-email-error` : undefined}
                readOnly={isSubmitting}
              />
              {errors.email && (
                <p id={`${baseId}-email-error`} className="login-error mt-2 text-sm">{errors.email.message}</p>
              )}
            </div>

            <div>
              <label htmlFor={`${baseId}-password`} className="mb-2 block text-sm font-semibold">Password</label>
              <div className="relative">
                <input
                  {...register("password")}
                  id={`${baseId}-password`}
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  className="login-control pr-14"
                  aria-invalid={Boolean(errors.password)}
                  aria-describedby={errors.password ? `${baseId}-password-error` : undefined}
                  readOnly={isSubmitting}
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((visible) => !visible)}
                  className="absolute inset-y-1 right-1 grid w-11 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  {showPassword ? <EyeOff aria-hidden="true" size={19} /> : <Eye aria-hidden="true" size={19} />}
                </button>
              </div>
              {errors.password && (
                <p id={`${baseId}-password-error`} className="login-error mt-2 text-sm">{errors.password.message}</p>
              )}
            </div>

            {serverError && <p role="alert" className="login-error text-sm">{serverError}</p>}

            <button
              type="submit"
              disabled={isSubmitting}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-control bg-brand px-4 text-sm font-bold text-primary-foreground shadow-card hover:shadow-raised disabled:cursor-wait disabled:opacity-80 motion-safe:transition motion-safe:hover:-translate-y-0.5"
            >
              {isSubmitting ? (
                <>
                  <LoaderCircle aria-hidden="true" size={17} className="motion-safe:animate-spin" />
                  Signing in…
                </>
              ) : (
                <>
                  Sign in as {selected.label}
                  <ArrowRight aria-hidden="true" size={17} />
                </>
              )}
            </button>
          </form>

          {import.meta.env.DEV && (
            <section aria-labelledby={`${baseId}-demo`} className="mt-7 rounded-card border border-border bg-muted/70 p-4">
              <h2 id={`${baseId}-demo`} className="text-sm font-bold">Demo accounts</h2>
              {!demoPassword && (
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  Select an account, then enter the password printed by the seed script.
                </p>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                {roles.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => fillDemo(item)}
                    disabled={isSubmitting}
                    className="min-h-9 rounded-full border border-border bg-card px-3 text-xs font-semibold hover:border-ring disabled:opacity-60"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </section>
          )}

          <p className="mt-7 flex items-center gap-2 text-xs text-muted-foreground">
            <ShieldCheck aria-hidden="true" size={16} />
            Access is limited to your assigned role.
          </p>
        </motion.div>
      </section>
    </main>
  );
}
