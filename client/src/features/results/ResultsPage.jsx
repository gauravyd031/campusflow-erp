import { useEffect, useMemo, useState } from "react";
import * as Tabs from "@radix-ui/react-tabs";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, GraduationCap, Save, Sheet } from "lucide-react";
import { toast } from "sonner";
import { Badge, EmptyRecords, Field, inputClass, PageHeading, RecordsError, RecordsLoading } from "../../components/ui/Records.jsx";
import { Avatar, Button, Card } from "../../components/ui/primitives.jsx";
import { cn } from "../../lib/cn.js";
import { errorText, read, readAll, recordId, write } from "../../lib/records.js";
import { campusDate } from "../analytics/dashboard.js";
import { useAuth } from "../auth/AuthProvider.jsx";
import PdfReport from "../reports/PdfReport.jsx";
import { previewGrade, readMark } from "./grading.js";

const draftFields = ["internal", "external"];

function StudentPicker({ user, student, setStudent }) {
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  useEffect(() => {
    const timeout = setTimeout(() => setTerm(search.trim()), 250);
    return () => clearTimeout(timeout);
  }, [search]);

  const options = useQuery({
    queryKey: ["result-students", user.id, term],
    queryFn: ({ signal }) => read("/students", { limit: 100, status: "approved", ...(term && { search: term }) }, signal)
  });
  const rows = options.data?.items ?? [];

  return (
    <>
      <Field label="Find student">{(props) => (
        <input {...props} value={search} onChange={(event) => setSearch(event.target.value)} maxLength={80} placeholder="Name or enrollment number" />
      )}</Field>
      <Field label="Student">{(props) => (
        <select {...props} value={student?.id ?? ""} onChange={(event) => {
          const row = rows.find((item) => recordId(item) === event.target.value);
          setStudent(row ? { id: recordId(row), label: row.user?.name ?? row.enrollmentNo } : null);
        }}>
          <option value="">All students</option>
          {student && !rows.some((row) => recordId(row) === student.id) && <option value={student.id}>{student.label}</option>}
          {rows.map((row) => <option key={recordId(row)} value={recordId(row)}>{row.user?.name ?? row.enrollmentNo} · {row.enrollmentNo}</option>)}
        </select>
      )}</Field>
      {options.isError && <RecordsError error={options.error} retry={() => options.refetch()} />}
    </>
  );
}

function ResultSummary({ data, role }) {
  const scoped = role === "faculty";
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <Card className="p-4"><p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Matching results</p><p className="mt-2 font-heading text-2xl font-extrabold tabular-nums">{data.total}</p></Card>
      {data.cgpa != null && (
        <Card className="p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{scoped ? "Assigned subjects GPA" : "Overall CGPA"}</p>
          <p className="mt-2 font-heading text-2xl font-extrabold tabular-nums">{data.semesters?.length ? data.cgpa.toFixed(2) : "—"}</p>
        </Card>
      )}
      {data.semesters?.length > 0 && (
        <Card className="p-4"><p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Semester GPA</p>
          <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-sm tabular-nums">
            {data.semesters.map((item) => <li key={item.semester}>S{item.semester} <strong>{item.sgpa.toFixed(2)}</strong></li>)}
          </ul>
        </Card>
      )}
    </div>
  );
}

function ResultsHistory({ user }) {
  const [student, setStudent] = useState(null);
  const [semester, setSemester] = useState("");
  const [page, setPage] = useState(1);
  const [pdf, setPdf] = useState(null);
  const teaching = user.role !== "student";
  const params = { ...(student && { student: student.id }), ...(semester && { semester }) };
  const results = useQuery({
    queryKey: ["results-history", user.id, student?.id, semester, page],
    queryFn: ({ signal }) => read("/results", { ...params, page, limit: 12 }, signal)
  });
  const pageCount = Math.max(1, Math.ceil((results.data?.total ?? 0) / 12));

  return (
    <div className="space-y-4">
      <Card className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        {teaching && <StudentPicker user={user} student={student} setStudent={(value) => { setStudent(value); setPage(1); }} />}
        <Field label="Semester">{(props) => (
          <select {...props} value={semester} onChange={(event) => { setSemester(event.target.value); setPage(1); }}>
            <option value="">All semesters</option>
            {Array.from({ length: 16 }, (_, index) => <option key={index + 1} value={index + 1}>Semester {index + 1}</option>)}
          </select>
        )}</Field>
        <div className="flex items-end">
          <Button
            className="min-h-11"
            disabled={(teaching && !student) || !results.data?.items.some((row) => row.publishedAt)}
            onClick={() => setPdf({ route: "/results/marksheet", params, title: "Academic marksheet", filename: "campusflow-marksheet.pdf" })}
          >
            <Sheet size={16} aria-hidden="true" />Preview marksheet
          </Button>
        </div>
      </Card>

      {results.isPending ? <RecordsLoading label="Loading results" /> : results.isError ? <RecordsError error={results.error} retry={() => results.refetch()} /> : (
        <>
          <ResultSummary data={results.data} role={user.role} />
          {!results.data.items.length ? <EmptyRecords>No results match the selected filters.</EmptyRecords> : (
            <Card className="overflow-hidden">
              <ul className="divide-y divide-border" aria-label="Academic results">
                {results.data.items.map((row) => (
                  <li key={recordId(row)} className="grid gap-2 px-4 py-3 sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_auto] sm:items-center">
                    <div><p className="font-semibold">{row.subject?.name ?? "Subject"}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{[teaching && (row.student?.user?.name ?? row.student?.enrollmentNo), `Semester ${row.semester}`, row.publishedAt ? `Published ${campusDate(row.publishedAt)}` : "Draft"].filter(Boolean).join(" · ")}</p>
                    </div>
                    <p className="text-xs text-muted-foreground tabular-nums">Internal {row.internal}/30 · External {row.external}/70 · <strong className="text-foreground">{row.total}/100</strong></p>
                    <div className="flex items-center gap-2"><Badge value={row.grade} /><Badge value={row.status} /></div>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span>Page {page} of {pageCount}</span>
            <div className="flex gap-2">
              <Button size="icon" aria-label="Previous results page" disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft size={17} /></Button>
              <Button size="icon" aria-label="Next results page" disabled={page >= pageCount} onClick={() => setPage(page + 1)}><ChevronRight size={17} /></Button>
            </div>
          </div>
        </>
      )}
      {pdf && <PdfReport request={pdf} onClose={() => setPdf(null)} />}
    </div>
  );
}

async function paged(path, params, signal) {
  const first = await read(path, { ...params, limit: 100 }, signal);
  const pages = Math.ceil(first.total / first.limit);
  const items = [...first.items];
  for (let page = 2; page <= pages; page += 1) {
    const next = await read(path, { ...params, page, limit: first.limit }, signal);
    items.push(...next.items);
  }
  return items;
}

function MarksGrid({ user, subject }) {
  const cache = useQueryClient();
  const [draft, setDraft] = useState({});
  const [publish, setPublish] = useState(true);
  const [submitted, setSubmitted] = useState(false);
  const subjectId = recordId(subject);
  const data = useQuery({
    queryKey: ["marks-grid", user.id, subjectId],
    queryFn: async ({ signal }) => {
      const [students, results] = await Promise.all([
        paged("/students", { status: "approved", course: recordId(subject.course) ?? subject.course, semester: subject.semester }, signal),
        paged("/results", { subject: subjectId, semester: subject.semester }, signal)
      ]);
      return { students, prior: new Map(results.map((row) => [recordId(row.student), row])) };
    }
  });
  const rows = useMemo(() => (data.data?.students ?? []).map((student) => {
    const key = recordId(student);
    const prior = data.data.prior.get(key);
    const values = Object.fromEntries(draftFields.map((field) => [field, draft[key]?.[field] ?? (prior ? String(prior[field]) : "")]));
    return { key, student, prior, ...values, preview: previewGrade(values.internal, values.external) };
  }), [data.data, draft]);

  const changed = rows.filter((row) => draft[row.key]);
  const invalid = changed.filter((row) => !row.preview);
  const save = useMutation({
    mutationFn: async () => {
      const entries = changed.map((row) => ({ student: row.key, internal: row.preview.internal, external: row.preview.external }));
      for (let index = 0; index < entries.length; index += 100) {
        await write("post", "/results/bulk", { subject: subjectId, publish, entries: entries.slice(index, index + 100) });
      }
    },
    onSuccess: async () => {
      await cache.invalidateQueries();
      setDraft({});
      setSubmitted(false);
      toast.success(publish ? "Results published" : "Result drafts saved");
    },
    onError: async (error) => {
      await cache.invalidateQueries({ queryKey: ["marks-grid", user.id, subjectId] });
      toast.error(errorText(error));
    }
  });

  if (data.isPending) return <RecordsLoading label="Loading marks grid" />;
  if (data.isError) return <RecordsError error={data.error} retry={() => data.refetch()} />;
  if (!rows.length) return <EmptyRecords>No approved students match this class.</EmptyRecords>;

  const publishDrafts = () => {
    setDraft((previous) => {
      const next = { ...previous };
      for (const row of rows) {
        if (row.prior && !row.prior.publishedAt && !next[row.key]) next[row.key] = { internal: row.internal, external: row.external };
      }
      return next;
    });
    setPublish(true);
  };

  function input(row, key, maximum) {
    const label = `${key === "internal" ? "Internal" : "External"} marks for ${row.student.user?.name ?? row.student.enrollmentNo}`;
    const invalidMark = Boolean((submitted || row[key]) && draft[row.key] && readMark(row[key], maximum) == null);
    return (
      <input
        aria-label={label}
        aria-invalid={invalidMark}
        value={row[key]}
        inputMode="decimal"
        maxLength={5}
        placeholder={`0–${maximum}`}
        className={cn(inputClass, "w-20 tabular-nums", invalidMark && "border-danger")}
        onChange={(event) => {
          const value = event.target.value;
          setDraft((current) => ({ ...current, [row.key]: { ...current[row.key], [key]: value } }));
        }}
        readOnly={save.isPending}
      />
    );
  }

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 p-4 sm:p-5">
        <div>
          <h2 className="text-lg font-extrabold">Marks entry</h2>
          <p className="mt-1 text-sm text-muted-foreground">{subject.code} · Semester {subject.semester} · Internal 30 / External 70</p>
        </div>
        <Button disabled={save.isPending || !rows.some((row) => row.prior && !row.prior.publishedAt)} onClick={publishDrafts}>Select existing drafts</Button>
      </div>
      <form onSubmit={(event) => {
        event.preventDefault();
        setSubmitted(true);
        if (!changed.length || invalid.length) return;
        save.mutate();
      }}>
        <ul aria-label="Marks entry" className="space-y-2 px-4 pb-4 md:hidden">
          {rows.map((row) => (
            <li key={row.key} className="space-y-3 rounded-control border border-border p-3">
              <div className="flex flex-wrap items-center gap-2">
                <Avatar name={row.student.user?.name ?? row.student.enrollmentNo} />
                <span className="flex-1 text-sm font-semibold">{row.student.user?.name ?? row.student.enrollmentNo}</span>
                <Badge value={draft[row.key] ? "edited" : row.prior?.publishedAt ? "published" : row.prior ? "draft" : "ungraded"} />
              </div>
              <div className="flex flex-wrap items-end gap-3">
                <div><p className="mb-1 text-xs text-muted-foreground">Internal / 30</p>{input(row, "internal", 30)}</div>
                <div><p className="mb-1 text-xs text-muted-foreground">External / 70</p>{input(row, "external", 70)}</div>
                <div className="flex gap-2 pb-2 text-sm tabular-nums">
                  <span>{row.preview ? `${row.preview.total}/100` : "—"}</span>{row.preview && <Badge value={row.preview.grade} />}
                </div>
              </div>
            </li>
          ))}
        </ul>
        <div className="hidden max-h-[63vh] overflow-auto md:block">
          <table className="w-full min-w-[37rem] text-left text-sm">
            <caption className="sr-only">Marks entry for {subject.name}</caption>
            <thead className="sticky top-0 z-10 bg-card text-xs text-muted-foreground">
              <tr>{["Student", "Internal / 30", "External / 70", "Total", "Grade", "Publication"].map((label) => <th key={label} scope="col" className="border-b border-border px-3 py-3">{label}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((row) => (
                <tr key={row.key} className="hover:bg-muted/50">
                  <th scope="row" className="px-3 py-2 font-semibold">
                    <div className="flex items-center gap-2"><Avatar name={row.student.user?.name ?? row.student.enrollmentNo} />{row.student.user?.name ?? row.student.enrollmentNo}</div>
                  </th>
                  <td className="px-3 py-2">{input(row, "internal", 30)}</td>
                  <td className="px-3 py-2">{input(row, "external", 70)}</td>
                  <td className="px-3 py-2 font-bold tabular-nums">{row.preview?.total ?? "—"}</td>
                  <td className="px-3 py-2">{row.preview ? <Badge value={row.preview.grade} /> : "—"}</td>
                  <td className="px-3 py-2"><Badge value={draft[row.key] ? "edited" : row.prior?.publishedAt ? "published" : row.prior ? "draft" : "ungraded"} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="space-y-3 border-t border-border p-4">
          {submitted && invalid.length > 0 && <p role="alert" className="login-error text-sm">Enter valid internal and external marks for all changed rows. Use up to two decimal places.</p>}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" className="size-4 accent-primary" checked={publish} onChange={(event) => setPublish(event.target.checked)} disabled={save.isPending} />Publish edited results</label>
            <div className="flex flex-wrap gap-2">
              <Button disabled={!changed.length || save.isPending} onClick={() => { setDraft({}); setSubmitted(false); }}>Discard edits</Button>
              <Button type="submit" variant="primary" disabled={!changed.length || save.isPending}><Save size={16} aria-hidden="true" />{save.isPending ? "Saving…" : publish ? "Publish results" : "Save drafts"}</Button>
            </div>
          </div>
        </div>
      </form>
    </Card>
  );
}

function Entry({ user }) {
  const [selected, setSelected] = useState("");
  const subjects = useQuery({
    queryKey: ["result-subjects", user.id],
    queryFn: ({ signal }) => readAll("/subjects", signal)
  });
  const current = subjects.data?.find((item) => recordId(item) === selected);

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <Field label="Class or subject">{(props) => (
          <select {...props} value={selected} onChange={(event) => setSelected(event.target.value)} disabled={subjects.isPending}>
            <option value="">Choose a class</option>
            {subjects.data?.filter((item) => item.isActive).map((item) => <option key={recordId(item)} value={recordId(item)}>{item.code} · {item.name}</option>)}
          </select>
        )}</Field>
      </Card>
      {subjects.isError ? <RecordsError error={subjects.error} retry={() => subjects.refetch()} /> : current ? <MarksGrid key={selected} user={user} subject={current} /> : <EmptyRecords>Select a class to start entering marks.</EmptyRecords>}
    </div>
  );
}

export default function ResultsPage() {
  const { user } = useAuth();
  const student = user.role === "student";
  return (
    <div className="space-y-5">
      <PageHeading title="Results" description={student ? "Review your published grades and download your marksheet." : "Enter marks, review grades and generate academic marksheets."}>
        <GraduationCap className="text-ring" size={25} aria-hidden="true" />
      </PageHeading>
      {student ? <ResultsHistory user={user} /> : (
        <Tabs.Root defaultValue="history">
          <Tabs.List aria-label="Results sections" className="mb-4 flex w-fit gap-1 rounded-control border border-border bg-muted p-1">
            <Tabs.Trigger value="history" className="rounded-lg px-4 py-2 text-sm font-bold data-[state=active]:bg-card">Results register</Tabs.Trigger>
            <Tabs.Trigger value="entry" className="rounded-lg px-4 py-2 text-sm font-bold data-[state=active]:bg-card">Enter marks</Tabs.Trigger>
          </Tabs.List>
          <Tabs.Content value="history"><ResultsHistory user={user} /></Tabs.Content>
          <Tabs.Content value="entry"><Entry user={user} /></Tabs.Content>
        </Tabs.Root>
      )}
    </div>
  );
}
