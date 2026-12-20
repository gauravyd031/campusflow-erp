import { useEffect, useState } from "react";
import { motion, useMotionValue, useReducedMotion, animate } from "framer-motion";
import {
  ArrowDownRight, ArrowRight, ArrowUpRight, Bell, BookOpen, CalendarCheck,
  CalendarClock, ClipboardList, GraduationCap, RefreshCw, Users, Wallet
} from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "../../components/ui/Records.jsx";
import { cn } from "../../lib/cn.js";
import { Button, Card, Skeleton } from "../../components/ui/primitives.jsx";
import { GradeChart, SeriesChart, Sparkline } from "../../components/charts/DashboardCharts.jsx";
import { useAuth } from "../auth/AuthProvider.jsx";
import { attendanceChange, campusDate, cash, number, percentage, useDashboard } from "./dashboard.js";

const quickActions = {
  admin: ["/admissions", "Review admissions", ClipboardList],
  faculty: ["/attendance", "Open attendance", CalendarCheck],
  student: ["/results", "View results", GraduationCap]
};

const dashboardTitle = { admin: "Campus overview", faculty: "Teaching workspace", student: "Student overview" };
const dateLabel = new Intl.DateTimeFormat(undefined, { dateStyle: "full" });
const metricTones = new Map([
  [CalendarCheck, "tone-success"],
  [Wallet, "tone-warning"],
  [ClipboardList, "tone-warning"],
  [GraduationCap, "tone-info"]
]);

function AnimatedValue({ value, format }) {
  const reduceMotion = useReducedMotion();
  const displayed = useMotionValue(0);
  const [visual, setVisual] = useState(value);

  useEffect(() => {
    if (reduceMotion) return undefined;
    const unsubscribe = displayed.on("change", (next) => setVisual(next));
    const control = animate(displayed, value, { duration: 0.6, ease: "easeOut" });
    return () => { control.stop(); unsubscribe(); };
  }, [displayed, reduceMotion, value]);

  return (
    <>
      <span className="sr-only">{format(value)}</span>
      <span aria-hidden="true">{format(reduceMotion ? value : Math.round(visual * 100) / 100)}</span>
    </>
  );
}

function MetricCard({ metric, index }) {
  const reduceMotion = useReducedMotion();
  const Icon = metric.icon;
  const Trend = metric.change < 0 ? ArrowDownRight : ArrowUpRight;
  const format = (value) => metric.format(value);

  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: reduceMotion ? 0 : index * 0.045, duration: reduceMotion ? 0 : 0.24 }}
      className="min-w-0"
    >
      <Card className={cn(
        "workspace-metric flex h-full flex-col p-4 shadow-none motion-safe:transition-all motion-safe:hover:-translate-y-0.5 motion-safe:hover:shadow-card sm:p-5",
        metric.featured && "workspace-metric-featured"
      )}>
        <div className="flex items-center gap-2.5">
          <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg", metricTones.get(Icon) ?? "tone-info")}><Icon size={16} aria-hidden="true" /></span>
          <p className="min-w-0 text-sm font-semibold leading-snug text-muted-foreground">{metric.label}</p>
        </div>
        <div className="mb-3 mt-4 flex min-w-0 flex-wrap items-end justify-between gap-x-1">
          <p className="min-w-0 break-words font-heading text-[clamp(1.45rem,2.6vw,2.05rem)] font-bold leading-tight tracking-tight tabular-nums">
            <AnimatedValue value={metric.value} format={format} />
          </p>
          {metric.series && <Sparkline rows={metric.series} dataKey={metric.seriesKey ?? "total"} />}
        </div>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 border-t border-border pt-2.5">
          <p className="text-xs leading-relaxed text-muted-foreground">{metric.detail}</p>
          {metric.change != null && metric.change !== 0 && (
            <span
              title="Attendance difference between the two halves of the current period"
              className="tone-info inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums"
            >
              <Trend aria-hidden="true" size={12} />
              <span className="sr-only">Attendance change </span>{metric.change > 0 ? "+" : ""}{metric.change} pp
            </span>
          )}
        </div>
      </Card>
    </motion.div>
  );
}

const integer = (value) => number(Math.round(value));

function getMetrics(role, data) {
  const { overview, attendance, financial, results, dues, subjects } = data;
  const attendanceMetric = {
    label: "Attendance", icon: CalendarCheck, featured: true, value: overview.attendancePercentage,
    format: percentage, detail: "Present and late · last 3 months", series: attendance,
    seriesKey: "percentage", change: attendanceChange(attendance)
  };
  const resultMetric = {
    label: "Published grades", icon: GraduationCap, value: overview.publishedResults,
    format: integer, detail: "Last 3 months"
  };

  if (role === "admin") return [
    { label: "Students", icon: Users, value: overview.studentCount, format: integer, detail: "All admission statuses" },
    attendanceMetric,
    { label: "Fees collected", icon: Wallet, value: overview.feeCollection, format: (value) => cash(Math.round(value), overview.currency), detail: "Last 3 months", series: financial },
    { label: "Pending admissions", icon: ClipboardList, value: overview.pendingAdmissions, format: integer, detail: "Awaiting review" }
  ];

  if (role === "faculty") return [
    { label: "Assigned classes", icon: BookOpen, value: subjects.total, format: integer, detail: "Subject assignments" },
    { label: "Active students", icon: Users, value: overview.studentCount, format: integer, detail: "Approved students in assigned classes" },
    attendanceMetric,
    resultMetric
  ];

  return [
    attendanceMetric,
    { label: "Fee balance", icon: Wallet, value: dues.items.reduce((sum, row) => sum + row.outstanding, 0), format: (value) => cash(Math.round(value), dues.currency), detail: "Across active fee structures" },
    { label: "CGPA", icon: GraduationCap, value: results.cgpa, format: (value) => results.total ? value.toFixed(2) : "—", detail: "Credit-weighted published results" },
    resultMetric
  ];
}

function Panel({ title, subtitle, children, action }) {
  return (
    <section className="min-w-0">
      <Card className="h-full p-5 sm:p-6">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold">{title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
          </div>
          {action && <Button asChild size="icon" variant="ghost"><Link to={action[0]} aria-label={action[1]}><ArrowRight size={17} aria-hidden="true" /></Link></Button>}
        </div>
        {children}
      </Card>
    </section>
  );
}

function EmptyRows({ children }) {
  return <p className="rounded-control border border-dashed border-border px-4 py-5 text-sm text-muted-foreground">{children}</p>;
}

function Activity({ role, data }) {
  const admissions = role === "admin";
  const rows = data.activity.items;
  return (
    <Panel title="Recent activity" subtitle={admissions ? "Latest applications added to the register" : "Latest attendance entries"} action={admissions ? ["/admissions", "Open admissions"] : ["/attendance", "Open attendance"]}>
      {!rows.length ? <EmptyRows>No activity recorded yet.</EmptyRows> : (
        <ol className="space-y-2">
          {rows.map((row) => {
            const status = admissions ? row.admissionStatus : row.status;
            const title = admissions ? row.user?.name ?? row.enrollmentNo
              : role === "faculty" ? row.student?.user?.name ?? row.student?.enrollmentNo : row.subject?.name;
            const description = admissions ? row.course?.code : role === "faculty" ? row.subject?.name : row.subject?.code;
            return (
              <li key={row.id ?? row._id} className="flex min-w-0 items-start gap-3 rounded-control px-1 py-2">
                <span className="mt-1.5 size-2.5 shrink-0 rounded-full bg-primary ring-4 ring-primary/10" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{title ?? "Attendance recorded"}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{[description, campusDate(admissions ? row.createdAt : row.date)].filter(Boolean).join(" · ")}</p>
                </div>
                <Badge value={status} />
              </li>
            );
          })}
        </ol>
      )}
    </Panel>
  );
}

function Upcoming({ role, data }) {
  const faculty = role === "faculty";
  const today = new Date().toISOString().slice(0, 10);
  const fees = role === "admin"
    ? data.dues.items.filter((row) => row.isActive && row.dueDate.slice(0, 10) >= today)
    : role === "student" ? data.dues.items.filter((row) => row.outstanding > 0) : [];
  const entries = faculty ? data.subjects.items.filter((row) => row.isActive).slice(0, 5)
    : [...fees].sort((a, b) => (a.structure ?? a).dueDate.localeCompare((b.structure ?? b).dueDate)).slice(0, 5);

  return (
    <Panel
      title={faculty ? "Assigned classes" : "Fee deadlines"}
      subtitle={faculty ? "Active subjects in your teaching roster" : role === "admin" ? "Upcoming published fee dates" : "Semester fees with a balance"}
      action={faculty ? ["/courses", "Open courses"] : ["/fees", "Open fees"]}
    >
      {!entries.length ? <EmptyRows>{faculty ? "No active classes assigned." : "No fee deadlines to display."}</EmptyRows> : (
        <ul className="space-y-2">
          {entries.map((entry) => {
            const row = entry.structure ?? entry;
            const Icon = faculty ? BookOpen : CalendarClock;
            return (
              <li key={row.id ?? row._id} className="flex items-center gap-3 rounded-control bg-muted/55 p-2.5">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-card text-foreground"><Icon size={16} aria-hidden="true" /></span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{faculty ? row.name : `Semester ${row.semester}${row.course?.code ? ` · ${row.course.code}` : ""}`}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{faculty ? `${row.code} · Semester ${row.semester}` : `Due ${campusDate(row.dueDate)}`}</p>
                </div>
                {!faculty && <span className="text-xs font-semibold tabular-nums">{cash(entry.outstanding ?? row.totalAmount, data.overview.currency)}</span>}
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

function Announcements({ role, data }) {
  const n = data.overview.pendingAdmissions;
  const overdue = role === "student" ? data.dues.items.filter((row) => row.status === "overdue").length : 0;

  return (
    <Panel title="Announcements" subtitle="Updates for your workspace">
      {role === "admin" && n > 0 ? (
        <Link to="/admissions" className="flex gap-3 rounded-control bg-muted p-3 text-sm">
          <Bell size={17} className="shrink-0" aria-hidden="true" />
          <span>{number(n)} {n === 1 ? "application is" : "applications are"} waiting for review.</span>
        </Link>
      ) : overdue > 0 ? (
        <Link to="/fees" className="flex gap-3 rounded-control bg-muted p-3 text-sm">
          <Bell size={17} className="shrink-0" aria-hidden="true" />
          <span>{number(overdue)} overdue fee {overdue === 1 ? "balance" : "balances"}.</span>
        </Link>
      ) : <EmptyRows>No announcements right now.</EmptyRows>}
    </Panel>
  );
}

function DashboardLoading() {
  return (
    <div role="status" aria-label="Loading dashboard" className="space-y-5">
      <Skeleton className="h-24" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-36" />)}
      </div>
      <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]"><Skeleton className="h-80" /><Skeleton className="h-80" /></div>
    </div>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const query = useDashboard(user);
  const role = user.role;
  const [primaryPath, primaryLabel, PrimaryIcon] = quickActions[role];
  const name = role === "faculty" ? user.name : user.name.trim().split(/\s+/)[0];

  if (query.isPending) return <DashboardLoading />;
  if (!query.data) return (
    <Card className="max-w-lg p-6" role="alert">
      <h1 className="text-xl font-extrabold">Dashboard data is unavailable</h1>
      <p className="mt-2 text-sm text-muted-foreground">Try loading the workspace again.</p>
      <Button className="mt-4" disabled={query.isFetching} onClick={() => query.refetch()}><RefreshCw size={16} />Try again</Button>
    </Card>
  );

  const data = query.data;
  return (
    <div className="space-y-5">
      <header className="campus-hero relative isolate overflow-hidden rounded-card border border-border px-5 py-6 shadow-card sm:flex sm:items-end sm:justify-between sm:gap-5 sm:px-7">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">{dashboardTitle[role]}</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Welcome, {name}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{dateLabel.format(new Date())}</p>
        </div>
        <div className="mt-5 flex flex-wrap gap-2 sm:mt-0">
          <Button size="icon" aria-label="Refresh dashboard" title="Refresh dashboard" disabled={query.isFetching} onClick={() => query.refetch()}><RefreshCw size={16} aria-hidden="true" /></Button>
          <Button asChild className="workspace-highlight border-0"><Link to={primaryPath}><PrimaryIcon size={17} aria-hidden="true" />{primaryLabel}</Link></Button>
        </div>
      </header>

      {query.isError && <p role="status" className="rounded-control bg-muted p-3 text-sm">Refresh failed. Showing the last loaded data.</p>}

      <section aria-label="Key metrics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {getMetrics(role, data).map((metric, index) => <MetricCard key={metric.label} metric={metric} index={index} />)}
      </section>

      <section aria-label="Analytics charts" className="grid gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <SeriesChart type="attendance" title="Attendance trend" subtitle="Daily attendance · last three months" rows={data.attendance} />
        <GradeChart rows={data.grades} />
        {role === "admin" && (
          <>
            <SeriesChart type="fees" title="Fee collection" subtitle="Recorded payments by month" rows={data.financial} currency={data.overview.currency} />
            <SeriesChart type="admissions" title="Admissions" subtitle="Applications received by month" rows={data.admissions} />
          </>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <Activity role={role} data={data} />
        <Upcoming role={role} data={data} />
        <Announcements role={role} data={data} />
      </div>
    </div>
  );
}
