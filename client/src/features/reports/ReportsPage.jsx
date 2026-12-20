import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarCheck, ClipboardList, Download, FileBarChart, GraduationCap, Users, Wallet } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { SelectControl } from "../../components/ui/SelectControl.jsx";
import { EmptyRecords, Field, PageHeading, RecordsError } from "../../components/ui/Records.jsx";
import { Button, Card } from "../../components/ui/primitives.jsx";
import { cn } from "../../lib/cn.js";
import { download, read, recordId } from "../../lib/records.js";
import { useAuth } from "../auth/AuthProvider.jsx";
import PdfReport from "./PdfReport.jsx";

const reportTypes = [
  { value: "students", title: "Student directory", description: "Enrollment, course, semester and admission status.", icon: Users },
  { value: "attendance", title: "Attendance", description: "Subject, attendance date and status for each record.", icon: CalendarCheck },
  { value: "fees", title: "Fee payments", description: "Payment dates, transaction references, amounts and receipts.", icon: Wallet },
  { value: "results", title: "Results", description: "Internal and external marks, grades and pass status.", icon: GraduationCap }
];

export default function ReportsPage() {
  const { user } = useAuth();
  const scope = user.role === "admin" ? "Institution" : user.role === "faculty" ? "Assigned classes" : "My records";
  const [selected, setSelected] = useState(user.role === "admin" ? "students" : "attendance");
  const [format, setFormat] = useState("csv");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [student, setStudent] = useState("");
  const [search, setSearch] = useState("");
  const [submittedSearch, setSubmittedSearch] = useState("");
  const [pdf, setPdf] = useState(null);
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState([]);
  const available = reportTypes.filter((type) => user.role !== "faculty" || type.value !== "fees");
  const type = available.find(({ value }) => value === selected);
  const dateRange = selected !== "students";
  const invalidRange = Boolean(dateRange && from && to && from > to);

  const options = useQuery({
    queryKey: ["report-students", user.id, submittedSearch],
    enabled: user.role !== "student",
    queryFn: ({ signal }) => read("/students", {
      limit: 100, ...(submittedSearch && { search: submittedSearch })
    }, signal)
  });

  async function generate(event) {
    event.preventDefault();
    if (invalidRange) return;
    const params = {
      format, ...(student && { student }),
      ...(dateRange && from && { from }), ...(dateRange && to && { to })
    };
    const request = {
      route: `/reports/${selected}`, params, title: `${type.title} report`,
      filename: `campusflow-${selected}.${format}`, type: type.title
    };
    if (format === "pdf") {
      setPdf(request);
      return;
    }

    await exportCsv(request);
  }

  async function exportCsv(request) {
    setBusy(true);
    try {
      await download(request.route, request.params, request.filename);
      setHistory((rows) => [{ ...request, id: crypto.randomUUID(), createdAt: new Date() }, ...rows].slice(0, 5));
      toast.success("CSV downloaded");
    } catch (error) {
      let message = "The report could not be generated.";
      try { message = JSON.parse(await error.response.data.text()).message || message; } catch {}
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  const rows = options.data?.items ?? [];

  return (
    <div className="space-y-5">
      <PageHeading title="Reports and exports" description={`Export ERP records within your access scope · ${scope}.`}>
        <Button asChild><Link to="/results"><ClipboardList size={16} aria-hidden="true" />Academic marksheets</Link></Button>
      </PageHeading>

      <form className="space-y-4" onSubmit={generate}>
        <fieldset>
          <legend className="mb-3 text-sm font-bold">Report type</legend>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {available.map(({ value, title, description, icon: Icon }) => (
              <label key={value} className={cn(
                "relative flex min-h-36 cursor-pointer flex-col gap-2 rounded-card border bg-card p-4 shadow-card focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring",
                value === selected ? "border-ring" : "border-border"
              )}>
                <input type="radio" className="sr-only" name="report-type" value={value} checked={selected === value} onChange={() => setSelected(value)} />
                <span className={cn("grid size-9 place-items-center rounded-control", selected === value ? "bg-brand text-white" : "bg-muted text-foreground")}><Icon size={18} aria-hidden="true" /></span>
                <span className="font-heading font-extrabold">{title}</span>
                <span className="text-xs text-muted-foreground">{description}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <Card className="space-y-4 p-5">
          <h2 className="text-lg font-extrabold">Export options</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {user.role !== "student" && (
              <>
                <Field label="Find a student">{(props) => (
                  <input {...props} value={search} maxLength={80} onChange={(event) => setSearch(event.target.value)} onBlur={() => setSubmittedSearch(search.trim())}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") { event.preventDefault(); setSubmittedSearch(search.trim()); }
                    }}
                    placeholder="Name or enrollment number" />
                )}</Field>
                <Field label="Student filter">{(props) => (
                  <SelectControl {...props} value={student} onValueChange={(value) => setStudent(value)}>
                    <option value="">All accessible students</option>
                    {student && !rows.some((row) => recordId(row) === student) && <option value={student}>Selected student</option>}
                    {rows.map((row) => <option key={recordId(row)} value={recordId(row)}>{row.user?.name ?? row.enrollmentNo} · {row.enrollmentNo}</option>)}
                  </SelectControl>
                )}</Field>
              </>
            )}
            <Field label="Format">{(props) => (
              <SelectControl {...props} value={format} onValueChange={(value) => setFormat(value)}><option value="csv">CSV spreadsheet</option><option value="pdf">Printable PDF</option></SelectControl>
            )}</Field>
            {dateRange && (
              <>
                <Field label="From date (optional)">{(props) => <input {...props} type="date" value={from} onChange={(event) => setFrom(event.target.value)} />}</Field>
                <Field label="To date (optional)" error={invalidRange ? "End date must be on or after the start date." : undefined}>{(props) => <input {...props} type="date" min={from || undefined} value={to} onChange={(event) => setTo(event.target.value)} />}</Field>
              </>
            )}
          </div>
          {options.isError && <RecordsError error={options.error} retry={() => options.refetch()} />}
          <Button variant="primary" type="submit" disabled={invalidRange || busy}>
            {format === "pdf" ? <FileBarChart size={17} aria-hidden="true" /> : <Download size={17} aria-hidden="true" />}
            {busy ? "Generating…" : format === "pdf" ? "Preview PDF" : "Download CSV"}
          </Button>
        </Card>
      </form>

      <Card className="p-5">
        <h2 className="mb-4 text-lg font-extrabold">Recent CSV exports</h2>
        {history.length ? (
          <ul className="divide-y divide-border">
            {history.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <div><p className="font-semibold">{item.type}</p><p className="text-xs text-muted-foreground">{item.createdAt.toLocaleString()}</p></div>
                <Button onClick={() => exportCsv(item)} disabled={busy} aria-label={`Download ${item.type} again`}><Download size={16} aria-hidden="true" />Download</Button>
              </li>
            ))}
          </ul>
        ) : <EmptyRecords>Downloads from this session appear here.</EmptyRecords>}
      </Card>
      {pdf && <PdfReport request={pdf} onClose={() => setPdf(null)} />}
    </div>
  );
}
