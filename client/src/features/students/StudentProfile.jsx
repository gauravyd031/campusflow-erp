import { useState } from "react";
import * as Tabs from "@radix-ui/react-tabs";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, CalendarCheck, GraduationCap, Pencil, Wallet } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { Badge, EmptyRecords, RecordsError, RecordsLoading } from "../../components/ui/Records.jsx";
import { Avatar, Button, Card } from "../../components/ui/primitives.jsx";
import { read, recordId } from "../../lib/records.js";
import { campusDate, cash, number, percentage } from "../analytics/dashboard.js";
import { useAuth } from "../auth/AuthProvider.jsx";
import AdmissionForm from "./AdmissionForm.jsx";
import { ReviewDialog } from "./StudentsPage.jsx";

function useStudent(id, user) {
  return useQuery({
    queryKey: ["student-profile", user.id, id ?? "self"],
    queryFn: ({ signal }) => id ? read(`/students/${id}`, undefined, signal)
      : read("/students", { limit: 1 }, signal).then((data) => data.items[0] ?? null)
  });
}

function Ring({ value }) {
  return (
    <div role="img" aria-label={`Attendance ${percentage(value)}`} className="relative grid size-[7.5rem] shrink-0 place-items-center">
      <svg viewBox="0 0 100 100" className="absolute size-full -rotate-90" aria-hidden="true">
        <circle cx="50" cy="50" r="42" fill="none" stroke="rgb(var(--muted))" strokeWidth="9" />
        <circle cx="50" cy="50" r="42" fill="none" stroke="#8b73ff" strokeWidth="9" pathLength="100" strokeLinecap="round" strokeDasharray={`${Math.min(100, value)} 100`} />
      </svg>
      <span aria-hidden="true" className="font-heading text-xl font-extrabold tabular-nums">{percentage(value)}</span>
    </div>
  );
}

function AttendanceSummary({ data }) {
  return (
    <Card className="flex items-center gap-4 p-5 sm:gap-7">
      <Ring value={data.percentage} />
      <div>
        <h2 className="text-lg font-extrabold">Attendance</h2>
        <dl className="mt-2 space-y-1 text-sm text-muted-foreground">
          {["present", "late", "absent"].map((key) => (
            <div key={key} className="flex justify-between gap-4">
              <dt className="capitalize">{key}</dt><dd className="font-semibold tabular-nums text-foreground">{number(data[key])}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Card>
  );
}

function CgpaSummary({ data }) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-extrabold">CGPA</h2>
        <span className="font-heading text-2xl font-extrabold tabular-nums">{data.total ? data.cgpa.toFixed(2) : "—"}</span>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">Credit-weighted grades by semester</p>
      {data.semesters?.length ? (
        <dl className="mt-4 space-y-2">
          {data.semesters.map(({ semester, sgpa }) => (
            <div key={semester} className="grid grid-cols-[5rem_1fr_2.5rem] items-center gap-2 text-xs">
              <dt>Semester {semester}</dt>
              <div aria-hidden="true" className="h-2 rounded-full bg-muted"><div style={{ width: `${sgpa * 10}%` }} className="h-full rounded-full bg-brand" /></div>
              <dd className="text-right font-semibold tabular-nums">{sgpa.toFixed(2)}</dd>
            </div>
          ))}
        </dl>
      ) : <p className="mt-4 text-sm text-muted-foreground">No grades recorded.</p>}
    </Card>
  );
}

function Overview({ student, attendance, results }) {
  const details = [
    ["Enrollment", student.enrollmentNo], ["Course", student.course?.name], ["Semester", student.semester],
    ["Email", student.user?.email], ["Phone", student.phone], ["Date of birth", student.dob && campusDate(student.dob, { dateStyle: "medium" })],
    ["Admission date", student.admissionDate && campusDate(student.admissionDate, { dateStyle: "medium" })],
    ["Guardian", student.guardian?.name], ["Guardian phone", student.guardian?.phone],
    ["Address", student.address && [student.address.line1, student.address.line2, student.address.city, student.address.state, student.address.postalCode, student.address.country].filter(Boolean).join(", ")]
  ];

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        {attendance && <AttendanceSummary data={attendance} />}
        {results && <CgpaSummary data={results} />}
      </div>
      <Card className="p-5">
        <h2 className="text-lg font-extrabold">Student details</h2>
        <dl className="mt-4 grid gap-x-5 gap-y-4 text-sm sm:grid-cols-2">
          {details.filter(([, value]) => Boolean(value)).map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-muted-foreground">{label}</dt><dd className="mt-1 break-words font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
        {student.rejectionReason && <p className="mt-4 rounded-control bg-muted p-3 text-sm">Rejection reason: {student.rejectionReason}</p>}
      </Card>
    </div>
  );
}

function ActivityRows({ title, rows, type }) {
  return (
    <Card className="p-5">
      <h2 className="mb-4 text-lg font-extrabold">{title}</h2>
      {rows.length ? <ul className="divide-y divide-border">
        {rows.map((row) => (
          <li key={recordId(row)} className="flex items-center justify-between gap-3 py-3 text-sm">
            <div className="min-w-0"><p className="truncate font-semibold">{row.subject?.name ?? "Subject"}</p>
              <p className="mt-1 text-xs text-muted-foreground">{type === "attendance" ? campusDate(row.date, { dateStyle: "medium" }) : `Semester ${row.semester} · ${row.total}/100`}</p>
            </div>
            {type === "results" && <span className="font-bold tabular-nums">{row.grade}</span>}
            <Badge value={row.status} />
          </li>
        ))}
      </ul> : <EmptyRecords>No {type} records to display.</EmptyRecords>}
    </Card>
  );
}

function FeeOverview({ data }) {
  if (!data.items.length) return <EmptyRecords>No fee structures apply to this student.</EmptyRecords>;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {data.items.map(({ structure, outstanding, total, paymentPercentage, status }) => (
        <Card className="space-y-3 p-5" key={recordId(structure)}>
          <div className="flex items-center justify-between">
            <h2 className="font-bold">Semester {structure.semester}</h2><Badge value={status} />
          </div>
          <p className="text-sm text-muted-foreground">Due {campusDate(structure.dueDate, { dateStyle: "medium" })}</p>
          <progress className="h-2 w-full accent-primary" value={paymentPercentage} max={100} aria-label={`Semester ${structure.semester} paid`} />
          <p className="text-sm tabular-nums"><strong>{cash(outstanding, data.currency)}</strong> remaining of {cash(total, data.currency)}</p>
        </Card>
      ))}
    </div>
  );
}

function ProfileContent({ student, user }) {
  const [tab, setTab] = useState("overview");
  const [review, setReview] = useState(null);
  const id = recordId(student);
  const admin = user.role === "admin";
  const categories = [
    ["overview", "Overview", GraduationCap],
    ["attendance", "Attendance", CalendarCheck],
    ...(user.role !== "faculty" && student.admissionStatus === "approved" ? [["fees", "Fees", Wallet]] : []),
    ["results", "Results", GraduationCap]
  ];

  const attendance = useQuery({
    queryKey: ["student-attendance-summary", user.id, id],
    queryFn: ({ signal }) => read("/attendance/summary", { student: id }, signal)
  });
  const attendanceRows = useQuery({
    queryKey: ["student-attendance", user.id, id],
    enabled: tab === "attendance",
    queryFn: ({ signal }) => read("/attendance", { student: id, limit: 10 }, signal)
  });
  const results = useQuery({
    queryKey: ["student-results", user.id, id],
    queryFn: ({ signal }) => read("/results", { student: id, limit: 10 }, signal)
  });
  const fees = useQuery({
    queryKey: ["student-fees", user.id, id],
    enabled: tab === "fees",
    queryFn: ({ signal }) => read("/fees/dues", { student: id }, signal)
  });

  function state(query, render) {
    if (query.isPending) return <RecordsLoading />;
    if (query.isError) return <RecordsError error={query.error} retry={() => query.refetch()} />;
    return render(query.data);
  }

  return (
    <div className="space-y-5">
      {user.role !== "student" && <Button asChild variant="ghost"><Link to="/students"><ArrowLeft size={16} aria-hidden="true" />Students</Link></Button>}
      <Card className="overflow-hidden">
        <div aria-hidden="true" className="h-28 bg-[radial-gradient(circle_at_85%_12%,#c084fc,transparent_43%),linear-gradient(110deg,#292062,#4f46e5_65%,#7c3aed)] sm:h-36" />
        <div className="relative px-5 pb-5 pt-11 sm:px-7">
          <div className="absolute -top-8 grid size-[4.5rem] place-items-center rounded-full border-4 border-card bg-muted [&>span]:size-full [&>span]:text-xl">
            <Avatar name={student.user?.name ?? user.name} />
          </div>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-3xl font-extrabold">{student.user?.name ?? user.name}</h1>
                <Badge value={student.admissionStatus} />
              </div>
              <p className="mt-2 text-sm text-muted-foreground">{student.enrollmentNo} · {student.course?.code} · Semester {student.semester}</p>
            </div>
            {admin && <div className="flex flex-wrap gap-2">
              {student.admissionStatus === "pending" && <>
                <Button onClick={() => setReview({ ids: [id], status: "rejected" })}>Reject</Button>
                <Button onClick={() => setReview({ ids: [id], status: "approved" })}>Approve</Button>
              </>}
              <Button asChild variant="primary"><Link to={`/students/${id}/edit`}><Pencil size={15} aria-hidden="true" />Edit student</Link></Button>
            </div>}
          </div>
        </div>
      </Card>
      <Tabs.Root value={tab} onValueChange={setTab}>
        <Tabs.List aria-label="Student profile sections" className="flex flex-wrap gap-1 border-b border-border">
          {categories.map(([value, label, Icon]) => (
            <Tabs.Trigger key={value} value={value} className="relative flex min-h-11 items-center gap-2 px-3 text-sm font-semibold text-muted-foreground data-[state=active]:text-foreground data-[state=active]:after:absolute data-[state=active]:after:inset-x-2 data-[state=active]:after:bottom-0 data-[state=active]:after:h-0.5 data-[state=active]:after:bg-primary">
              <Icon size={16} aria-hidden="true" />{label}
            </Tabs.Trigger>
          ))}
        </Tabs.List>
        <Tabs.Content value="overview" className="mt-5 space-y-4">
          {(attendance.isPending || results.isPending) && <RecordsLoading label="Loading academic overview" />}
          {attendance.isError && <RecordsError error={attendance.error} retry={() => attendance.refetch()} />}
          {results.isError && <RecordsError error={results.error} retry={() => results.refetch()} />}
          <Overview student={student} attendance={attendance.data} results={results.data} />
        </Tabs.Content>
        <Tabs.Content value="attendance" className="mt-5 space-y-4">
          {state(attendance, (data) => <AttendanceSummary data={data} />)}
          {state(attendanceRows, (data) => <ActivityRows title="Recent attendance" rows={data.items} type="attendance" />)}
        </Tabs.Content>
        <Tabs.Content value="fees" className="mt-5">{tab === "fees" && state(fees, (data) => <FeeOverview data={data} />)}</Tabs.Content>
        <Tabs.Content value="results" className="mt-5 space-y-4">
          {state(results, (data) => <><CgpaSummary data={data} /><ActivityRows title="Recent results" rows={data.items} type="results" /></>)}
        </Tabs.Content>
      </Tabs.Root>
      {review && <ReviewDialog review={review} onClose={() => setReview(null)} />}
    </div>
  );
}

export default function StudentProfile({ edit = false }) {
  const { id } = useParams();
  const { user } = useAuth();
  const student = useStudent(id, user);

  if (student.isPending) return <RecordsLoading label="Loading student profile" />;
  if (student.isError) return <RecordsError error={student.error} retry={() => student.refetch()} />;
  if (!student.data) return <EmptyRecords>Your account has no linked student profile.</EmptyRecords>;
  return edit ? <AdmissionForm key={recordId(student.data)} student={student.data} /> : <ProfileContent key={recordId(student.data)} student={student.data} user={user} />;
}
