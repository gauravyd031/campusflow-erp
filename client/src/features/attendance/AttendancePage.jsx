import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarCheck, ChevronLeft, ChevronRight, Check, Clock3, Save, X } from "lucide-react";
import { toast } from "sonner";
import { Badge, EmptyRecords, Field, PageHeading, RecordsError, RecordsLoading } from "../../components/ui/Records.jsx";
import { Avatar, Button, Card } from "../../components/ui/primitives.jsx";
import { cn } from "../../lib/cn.js";
import { errorText, read, readAll, recordId, write } from "../../lib/records.js";
import { campusDate, number, percentage } from "../analytics/dashboard.js";
import { useAuth } from "../auth/AuthProvider.jsx";
import { calendarMonth, campusToday, shiftMonth } from "./calendar.js";

const choices = [
  { value: "present", key: "P", label: "Present", icon: Check },
  { value: "absent", key: "A", label: "Absent", icon: X },
  { value: "late", key: "L", label: "Late", icon: Clock3 }
];

async function pages(path, params, signal) {
  const first = await read(path, { ...params, limit: 100 }, signal);
  const remaining = [];
  for (let page = 2; page <= Math.ceil(first.total / 100); page += 1) {
    const next = await read(path, { ...params, page, limit: 100 }, signal);
    remaining.push(...next.items);
  }
  return [...first.items, ...remaining];
}

function CountCards({ counts }) {
  if (!counts) return null;
  return (
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {[["Attendance", percentage(counts.percentage)], ["Present", number(counts.present)], ["Absent", number(counts.absent)], ["Late", number(counts.late)]].map(([label, value]) => (
        <Card key={label} className="p-4">
          <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</dt>
          <dd className="mt-2 font-heading text-2xl font-extrabold tabular-nums">{value}</dd>
        </Card>
      ))}
    </dl>
  );
}

function MonthCalendar({ month, setMonth, selected, setSelected, counts, today }) {
  const calendar = calendarMonth(month);
  const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  return (
    <Card className="p-4 sm:p-5">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div><h2 className="text-lg font-extrabold">Attendance calendar</h2><p className="text-sm text-muted-foreground">{campusDate(calendar.from, { month: "long", year: "numeric" })}</p></div>
        <div className="flex gap-1">
          <Button size="icon" variant="ghost" aria-label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))}><ChevronLeft size={17} /></Button>
          <Button size="icon" variant="ghost" aria-label="Next month" disabled={month >= today.slice(0, 7)} onClick={() => setMonth(shiftMonth(month, 1))}><ChevronRight size={17} /></Button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center sm:gap-2">
        {weekdays.map((day) => <span key={day} className="py-1 text-[11px] font-bold text-muted-foreground" title={day}>{day.slice(0, 2)}</span>)}
        {Array.from({ length: calendar.start }, (_, index) => <span key={`offset-${index}`} />)}
        {calendar.days.map((day) => {
          const summary = counts.get(day);
          const count = summary?.total ?? 0;
          const rate = count ? Math.round((summary.present + summary.late) * 100 / count) : 0;
          const tone = !count ? "bg-muted/50" : rate >= 85 ? "bg-emerald-200 text-emerald-950 dark:bg-emerald-900 dark:text-emerald-50"
            : rate >= 60 ? "bg-amber-200 text-amber-950 dark:bg-amber-900 dark:text-amber-50"
              : "bg-red-200 text-red-950 dark:bg-red-900 dark:text-red-50";
          return (
            <button
              key={day}
              type="button"
              aria-pressed={day === selected}
              aria-label={`${campusDate(day, { dateStyle: "full" })}, ${count ? `${rate}% attendance across ${count} records` : "no records"}`}
              onClick={() => setSelected(day)}
              disabled={day > today}
              className={cn("grid min-h-10 place-items-center rounded-lg text-xs font-bold tabular-nums hover:brightness-95 disabled:opacity-40 sm:min-h-12 sm:text-sm", tone, day === selected && "ring-2 ring-inset ring-ring")}
            >
              {Number(day.slice(-2))}
            </button>
          );
        })}
      </div>
      <p className="mt-4 text-xs text-muted-foreground">Green 85–100% · Amber 60–84% · Red below 60%</p>
    </Card>
  );
}

function Roster({ subject, date, user, activeRows, markable }) {
  const cache = useQueryClient();
  const [changes, setChanges] = useState({});
  const [focus, setFocus] = useState(null);
  const roster = useQuery({
    queryKey: ["attendance-roster", user.id, recordId(subject)],
    enabled: markable,
    queryFn: ({ signal }) => pages("/students", { course: recordId(subject.course) ?? subject.course, semester: subject.semester, status: "approved" }, signal)
  });
  const save = useMutation({
    mutationFn: async () => {
      const entries = roster.data.filter((student) => changes[recordId(student)]).map((student) => {
        const id = recordId(student);
        const prior = activeRows.find((row) => recordId(row.student) === id);
        return { student: id, status: changes[id], remarks: prior?.remarks ?? "" };
      });
      for (let index = 0; index < entries.length; index += 100) {
        await write("post", "/attendance/bulk", {
          subject: recordId(subject), date, entries: entries.slice(index, index + 100)
        });
      }
    },
    onSuccess: async () => {
      await cache.invalidateQueries();
      setChanges({});
      toast.success("Attendance saved");
    },
    onError: async (error) => {
      await cache.invalidateQueries({ queryKey: ["attendance-month"] });
      toast.error(errorText(error));
    }
  });

  const saved = useMemo(() => new Map(activeRows.map((row) => [recordId(row.student), row.status])), [activeRows]);
  const statusFor = (student) => changes[student] ?? saved.get(student);

  function cycle(id) {
    const previous = statusFor(id);
    const index = choices.findIndex((choice) => choice.value === previous);
    setChanges((current) => ({ ...current, [id]: choices[(index + 1) % choices.length].value }));
    setFocus(id);
  }

  function shortcut(event) {
    if (!focus || event.ctrlKey || event.metaKey || event.altKey || save.isPending) return;
    const selection = choices.find((choice) => choice.key === event.key.toUpperCase());
    if (!selection) return;
    event.preventDefault();
    setChanges((current) => ({ ...current, [focus]: selection.value }));
  }

  if (!markable) return null;
  if (roster.isPending) return <RecordsLoading label="Loading class roster" />;
  if (roster.isError) return <RecordsError error={roster.error} retry={() => roster.refetch()} />;
  if (!roster.data.length) return <EmptyRecords>No approved students in this class.</EmptyRecords>;

  const marked = roster.data.filter((student) => statusFor(recordId(student))).length;
  return (
    <Card className="p-4 sm:p-5" onKeyDown={shortcut}>
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-extrabold">Class roster</h2>
          <p className="mt-1 text-sm text-muted-foreground">{marked} of {roster.data.length} marked · {campusDate(date, { dateStyle: "medium" })}</p>
        </div>
        <Button disabled={save.isPending} onClick={() => setChanges(Object.fromEntries(roster.data.map((student) => [recordId(student), "present"])))}><Check size={16} aria-hidden="true" />Mark all present</Button>
      </header>
      <p className="my-3 text-xs text-muted-foreground">Select a student to cycle their status. With a student chip focused, press P, A or L.</p>
      <ul className="grid gap-2 sm:grid-cols-2">
        {roster.data.map((student) => {
          const id = recordId(student);
          const status = statusFor(id);
          return (
            <li key={id}>
              <button type="button" disabled={save.isPending} onFocus={() => setFocus(id)} onClick={() => cycle(id)} className="flex min-h-14 w-full items-center gap-2 rounded-control border border-border px-2.5 text-left hover:bg-muted">
                <Avatar name={student.user?.name ?? student.enrollmentNo} />
                <span className="min-w-0 flex-1 truncate text-sm font-semibold">{student.user?.name ?? student.enrollmentNo}</span>
                <Badge value={status ?? "unmarked"} />
              </button>
            </li>
          );
        })}
      </ul>
      <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-border pt-4">
        <Button disabled={!Object.keys(changes).length || save.isPending} onClick={() => setChanges({})}>Discard changes</Button>
        <Button variant="primary" disabled={!Object.keys(changes).length || save.isPending} onClick={() => save.mutate()}><Save size={16} aria-hidden="true" />{save.isPending ? "Saving…" : "Save attendance"}</Button>
      </div>
    </Card>
  );
}

export default function AttendancePage() {
  const { user } = useAuth();
  const today = campusToday();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [date, setDate] = useState(today);
  const [subjectId, setSubjectId] = useState("");
  const [studentId, setStudentId] = useState("");
  const { from, to } = calendarMonth(month);
  const teacher = user.role !== "student";

  const subjects = useQuery({
    queryKey: ["attendance-subjects", user.id],
    queryFn: ({ signal }) => readAll("/subjects", signal)
  });
  const students = useQuery({
    queryKey: ["attendance-students", user.id],
    enabled: teacher,
    queryFn: ({ signal }) => pages("/students", { status: "approved" }, signal)
  });
  const subject = subjects.data?.find((row) => recordId(row) === subjectId);
  const markable = Boolean(teacher && subject?.isActive && !studentId);
  const range = { from, to, ...(subjectId && { subject: subjectId }), ...(studentId && { student: studentId }) };
  const needsSelection = teacher && !subjectId && !studentId;
  const monthData = useQuery({
    queryKey: ["attendance-month", user.id, range],
    enabled: !needsSelection,
    queryFn: ({ signal }) => pages("/attendance", range, signal)
  });

  const { counts, summary } = useMemo(() => {
    const totals = { present: 0, late: 0, absent: 0 };
    const grouped = new Map();
    for (const row of monthData.data ?? []) {
      const key = row.date.slice(0, 10);
      const group = grouped.get(key) ?? { present: 0, late: 0, absent: 0, total: 0 };
      group[row.status] += 1;
      group.total += 1;
      totals[row.status] += 1;
      grouped.set(key, group);
    }
    const total = totals.present + totals.late + totals.absent;
    return { counts: grouped, summary: { ...totals, percentage: total ? Math.round((totals.present + totals.late) * 10000 / total) / 100 : 0 } };
  }, [monthData.data]);

  useEffect(() => {
    if (!date.startsWith(month)) setDate(month === today.slice(0, 7) ? today : `${month}-01`);
  }, [month, date, today]);

  function setDay(value) {
    if (!value || value > today) return;
    setMonth(value.slice(0, 7));
    setDate(value);
  }

  const activeRows = (monthData.data ?? []).filter((row) => row.date.slice(0, 10) === date);

  return (
    <div className="space-y-5">
      <PageHeading title="Attendance" description={teacher ? "Review participation and mark attendance for an assigned class." : "Review your class attendance by month and subject."} />
      <Card className="grid gap-4 p-4 sm:grid-cols-3">
        <Field label="Class or subject">{(props) => (
          <select {...props} value={subjectId} onChange={(event) => setSubjectId(event.target.value)}>
            <option value="">{teacher ? "Select a class" : "All subjects"}</option>
            {subjects.data?.map((row) => <option key={recordId(row)} value={recordId(row)}>{row.code} · {row.name}</option>)}
          </select>
        )}</Field>
        {teacher && <Field label="Student filter">{(props) => (
          <select {...props} value={studentId} onChange={(event) => setStudentId(event.target.value)}>
            <option value="">All students in class</option>
            {students.data?.map((row) => <option key={recordId(row)} value={recordId(row)}>{row.user?.name} · {row.enrollmentNo}</option>)}
          </select>
        )}</Field>}
        <Field label="Class date">{(props) => <input {...props} type="date" value={date} max={today} onChange={(event) => setDay(event.target.value)} />}</Field>
      </Card>
      {subjects.isError && <RecordsError error={subjects.error} retry={() => subjects.refetch()} />}
      {teacher && students.isError && <RecordsError error={students.error} retry={() => students.refetch()} />}
      {needsSelection ? <EmptyRecords>Choose a class or student to view attendance.</EmptyRecords> : monthData.isPending ? <RecordsLoading label="Loading attendance" /> : monthData.isError ? <RecordsError error={monthData.error} retry={() => monthData.refetch()} /> : (
        <>
          <CountCards counts={summary} />
          <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
            <MonthCalendar month={month} setMonth={setMonth} selected={date} setSelected={setDay} counts={counts} today={today} />
            {markable ? <Roster key={`${subjectId}:${date}`} subject={subject} date={date} user={user} activeRows={activeRows} markable /> : (
              <Card className="p-5">
                <h2 className="flex items-center gap-2 text-lg font-extrabold"><CalendarCheck size={18} aria-hidden="true" />{campusDate(date, { dateStyle: "long" })}</h2>
                {activeRows.length ? <ul className="mt-3 divide-y divide-border">{activeRows.map((row) => (
                  <li key={recordId(row)} className="flex items-center justify-between gap-2 py-3 text-sm">
                    <div><p className="font-semibold">{row.subject?.name ?? "Subject"}</p>{teacher && <p className="text-xs text-muted-foreground">{row.student?.user?.name}</p>}</div>
                    <Badge value={row.status} />
                  </li>
                ))}</ul> : <div className="mt-3"><EmptyRecords>No attendance recorded for this date.</EmptyRecords></div>}
              </Card>
            )}
          </div>
        </>
      )}
    </div>
  );
}
