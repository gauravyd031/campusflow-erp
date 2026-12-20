import { useEffect, useState } from "react";
import * as Tabs from "@radix-ui/react-tabs";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, CalendarClock, Download, Pencil, Plus, Receipt, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Badge, EmptyRecords, Field, Modal, PageHeading, RecordsError, RecordsLoading } from "../../components/ui/Records.jsx";
import { Button, Card } from "../../components/ui/primitives.jsx";
import { download, errorText, read, readAll, recordId, write } from "../../lib/records.js";
import { api } from "../../lib/api.js";
import { campusDate, cash } from "../analytics/dashboard.js";
import { useAuth } from "../auth/AuthProvider.jsx";
import { PaymentForm, StructureForm } from "./FeeForms.jsx";

function ReceiptPreview({ payment, currency, studentName, onClose }) {
  const id = recordId(payment);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [previewError, setPreviewError] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let url;
    api.get(`/fees/receipts/${id}`, { signal: controller.signal, responseType: "blob" })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        url = URL.createObjectURL(data);
        setPreviewUrl(url);
      })
      .catch(() => { if (!controller.signal.aborted) setPreviewError(true); });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [id]);

  async function save() {
    setBusy(true);
    try {
      await download(`/fees/receipts/${id}`, undefined, `${payment.receiptNo}.pdf`);
    } catch {
      toast.error("The receipt could not be downloaded.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open onOpenChange={(open) => !open && onClose()} title="Receipt preview" description={payment.receiptNo}>
      <dl className="mb-4 grid grid-cols-2 gap-3 rounded-control bg-muted p-4 text-sm">
        {[
          ["Student", studentName], ["Amount", cash(payment.amountPaid, currency)],
          ["Recorded", campusDate(payment.paidOn, { dateStyle: "medium" })],
          ["Method", payment.method?.replaceAll("_", " ")], ["Reference", payment.transactionId]
        ].map(([label, value]) => <div key={label}><dt className="text-muted-foreground">{label}</dt><dd className="break-words font-semibold tabular-nums">{value}</dd></div>)}
      </dl>
      {previewUrl && <iframe className="mb-4 h-64 w-full rounded-control border border-border" title="Fee receipt PDF" src={previewUrl} />}
      {!previewUrl && !previewError && <p role="status" className="mb-3 text-sm text-muted-foreground">Loading PDF preview…</p>}
      {previewError && <p className="mb-3 text-sm text-muted-foreground">PDF preview is unavailable. The receipt details appear above.</p>}
      <Button variant="primary" onClick={save} disabled={busy}><Download size={16} aria-hidden="true" />Download PDF</Button>
    </Modal>
  );
}

function Summary({ items, currency }) {
  const totals = items.reduce((acc, row) => ({
    total: acc.total + row.total,
    paid: acc.paid + row.paid,
    outstanding: acc.outstanding + row.outstanding
  }), { total: 0, paid: 0, outstanding: 0 });
  const progress = totals.total ? totals.paid / totals.total * 100 : 0;
  return (
    <Card className="p-5 sm:p-6">
      <h2 className="flex items-center gap-2 text-lg font-extrabold"><Wallet size={18} aria-hidden="true" />Fee balance</h2>
      <dl className="mb-4 mt-4 grid gap-3 sm:grid-cols-3">
        {[["Total", totals.total], ["Paid", totals.paid], ["Outstanding", totals.outstanding]].map(([label, value]) => (
          <div key={label}><dt className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{label}</dt><dd className="mt-1 font-heading text-xl font-extrabold tabular-nums">{cash(value, currency)}</dd></div>
        ))}
      </dl>
      <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)} aria-label="Percentage of fees paid" className="flex h-3 overflow-hidden rounded-full bg-amber-300/60 dark:bg-amber-800/70">
        <span className="bg-emerald-600 dark:bg-emerald-400" style={{ width: `${progress}%` }} />
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{Math.round(progress)}% paid · {100 - Math.round(progress)}% outstanding</p>
    </Card>
  );
}

function FeeLedger({ data, student, studentName, admin }) {
  const [form, setForm] = useState(null);
  const [receipt, setReceipt] = useState(null);
  const semesterByStructure = new Map(data.items.map((row) => [recordId(row.structure), row.structure.semester]));
  const history = data.payments ?? data.items.flatMap((row) => row.payments);
  const payments = history.filter((row) => row.receiptNo).map((row) => ({
    ...row, semester: semesterByStructure.get(recordId(row.structure) ?? row.structure)
  })).sort((a, b) => b.paidOn.localeCompare(a.paidOn));

  if (!data.items.length && !payments.length) return <EmptyRecords>No fee structures or payments apply to this account.</EmptyRecords>;

  return (
    <>
      {data.items.length > 0 && <Summary items={data.items} currency={data.currency} />}
      <section aria-label="Semester fee statements" className="grid gap-4 md:grid-cols-2">
        {data.items.map((row) => (
          <Card key={recordId(row.structure)} className="p-5">
            <div className="flex items-start justify-between gap-2"><h2 className="text-lg font-extrabold">Semester {row.structure.semester}</h2><Badge value={row.status} /></div>
            <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground"><CalendarClock size={16} aria-hidden="true" />Due {campusDate(row.structure.dueDate, { dateStyle: "medium" })}</p>
            {row.status === "overdue" && <p className="login-error mt-2 text-sm font-semibold">The payment deadline has passed.</p>}
            <dl className="mt-3 divide-y divide-border text-sm">
              {row.structure.components.map((item) => (
                <div key={item.label} className="flex justify-between gap-2 py-2"><dt>{item.label}</dt><dd className="font-semibold tabular-nums">{cash(item.amount, data.currency)}</dd></div>
              ))}
              <div className="flex justify-between gap-2 py-2"><dt>Outstanding</dt><dd className="font-bold tabular-nums">{cash(row.outstanding, data.currency)}</dd></div>
            </dl>
            {admin && row.outstanding > 0 && <Button variant="primary" className="mt-3" onClick={() => setForm(recordId(row.structure))}><Plus size={16} aria-hidden="true" />Record payment</Button>}
          </Card>
        ))}
      </section>
      <Card className="p-5">
        <h2 className="mb-4 text-lg font-extrabold">Payment timeline</h2>
        {payments.length ? <ol className="divide-y divide-border">
          {payments.map((payment) => (
            <li key={recordId(payment)} className="flex flex-wrap items-center gap-3 py-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-control bg-muted"><Receipt size={17} aria-hidden="true" /></span>
              <div className="min-w-0 flex-1"><p className="font-semibold tabular-nums">{cash(payment.amountPaid, data.currency)}</p>
                <p className="break-words text-xs text-muted-foreground">{[campusDate(payment.paidOn, { dateStyle: "medium" }), payment.semester && `Semester ${payment.semester}`, payment.receiptNo].filter(Boolean).join(" · ")}</p>
              </div>
              <Button onClick={() => setReceipt(payment)}>View receipt</Button>
            </li>
          ))}
        </ol> : <EmptyRecords>No payments have been recorded.</EmptyRecords>}
      </Card>
      {form && <PaymentForm data={data} student={student} structureId={form} close={() => setForm(null)} onReceipt={(payment) => { setForm(null); setReceipt(payment); }} />}
      {receipt && <ReceiptPreview key={recordId(receipt)} payment={receipt} currency={data.currency} studentName={studentName} onClose={() => setReceipt(null)} />}
    </>
  );
}

function Structures({ user }) {
  const [editor, setEditor] = useState(null);
  const [archive, setArchive] = useState(null);
  const cache = useQueryClient();
  const all = useQuery({
    queryKey: ["fee-structures", user.id],
    queryFn: async ({ signal }) => {
      const [structures, courses, overview] = await Promise.all([
        readAll("/fees/structures", signal), readAll("/courses", signal), read("/analytics/overview", undefined, signal)
      ]);
      return { structures, courses, currency: overview.currency };
    }
  });
  const remove = useMutation({
    mutationFn: () => write("delete", `/fees/structures/${recordId(archive)}`),
    onSuccess: async () => { setArchive(null); await cache.invalidateQueries(); toast.success("Fee structure archived"); },
    onError: (error) => toast.error(errorText(error))
  });

  if (all.isPending) return <RecordsLoading label="Loading fee structures" />;
  if (all.isError) return <RecordsError error={all.error} retry={() => all.refetch()} />;
  const { courses, structures, currency } = all.data;
  const title = (item) => courses.find((course) => recordId(course) === (recordId(item.course) ?? item.course))?.code ?? "Course";

  return (
    <div className="space-y-4">
      <div className="flex justify-end"><Button variant="primary" onClick={() => setEditor({})}><Plus size={16} aria-hidden="true" />New structure</Button></div>
      {!structures.length ? <EmptyRecords>No fee structures have been configured.</EmptyRecords> : (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {structures.map((item) => (
            <li key={recordId(item)}><Card className="h-full p-4">
              <div className="flex items-start justify-between gap-2">
                <h2 className="font-extrabold">{title(item)} · Semester {item.semester}</h2>
                <Badge value={item.isActive ? "active" : "archived"} />
              </div>
              <p className="my-2 text-sm text-muted-foreground">{cash(item.totalAmount, currency)} · Due {campusDate(item.dueDate, { dateStyle: "medium" })}</p>
              <div className="flex gap-2">
                <Button onClick={() => setEditor({ value: item })}><Pencil size={15} aria-hidden="true" />Edit</Button>
                {item.isActive && <Button onClick={() => setArchive(item)}><Archive size={15} aria-hidden="true" />Archive</Button>}
              </div>
            </Card></li>
          ))}
        </ul>
      )}
      {editor && <StructureForm value={editor.value} courses={courses} currency={currency} close={() => setEditor(null)} />}
      <Modal open={Boolean(archive)} onOpenChange={(open) => !open && !remove.isPending && setArchive(null)} title="Archive fee structure" description="Archiving removes this structure from active dues. Recorded payments remain in the database.">
        <div className="flex justify-end gap-2">
          <Button disabled={remove.isPending} onClick={() => setArchive(null)}>Cancel</Button>
          <Button variant="primary" disabled={remove.isPending} onClick={() => remove.mutate()}>{remove.isPending ? "Archiving…" : "Archive structure"}</Button>
        </div>
      </Modal>
    </div>
  );
}

function Ledger({ user }) {
  const admin = user.role === "admin";
  const [student, setStudent] = useState("");
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [studentName, setStudentName] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setTerm(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const students = useQuery({
    queryKey: ["fees-students", user.id, term],
    enabled: admin,
    queryFn: ({ signal }) => read("/students", { status: "approved", limit: 100, ...(term && { search: term }) }, signal)
  });
  const dues = useQuery({
    queryKey: ["fee-dues", user.id, student],
    enabled: !admin || Boolean(student),
    queryFn: ({ signal }) => read("/fees/dues", admin ? { student } : undefined, signal)
  });
  const options = students.data?.items ?? [];
  const outsideResults = student && !options.some((row) => recordId(row) === student);

  return (
    <div className="space-y-4">
      {admin && <Card className="grid gap-3 p-4 sm:grid-cols-2">
        <Field label="Find student">{(props) => <input {...props} value={search} maxLength={80} onChange={(event) => setSearch(event.target.value)} placeholder="Name or enrollment number" />}</Field>
        <Field label="Student account">{(props) => <select {...props} value={student} onChange={(event) => {
          const id = event.target.value;
          setStudent(id);
          setStudentName(options.find((row) => recordId(row) === id)?.user?.name ?? "");
        }}>
          <option value="">Choose a student</option>
          {outsideResults && <option value={student}>{studentName}</option>}
          {options.map((row) => <option key={recordId(row)} value={recordId(row)}>{row.user?.name} · {row.enrollmentNo}</option>)}
        </select>}</Field>
      </Card>}
      {students.isError && <RecordsError error={students.error} retry={() => students.refetch()} />}
      {admin && !student ? <EmptyRecords>Select an approved student to open their fee ledger.</EmptyRecords> : dues.isPending ? <RecordsLoading label="Loading fee ledger" /> : dues.isError ? <RecordsError error={dues.error} retry={() => dues.refetch()} /> : (
        <FeeLedger key={student || user.id} data={dues.data} student={student || dues.data.student} studentName={admin ? studentName : user.name} admin={admin} />
      )}
    </div>
  );
}

export default function FeesPage() {
  const { user } = useAuth();
  const admin = user.role === "admin";
  return (
    <div className="space-y-5">
      <PageHeading title="Fees" description={admin ? "Review balances, record payments and maintain semester fee structures." : "See your balances, deadlines and payment receipts."} />
      {!admin ? <Ledger user={user} /> : (
        <Tabs.Root defaultValue="ledger">
          <Tabs.List aria-label="Fee sections" className="mb-4 flex w-fit gap-1 rounded-control border border-border bg-muted p-1">
            <Tabs.Trigger value="ledger" className="rounded-lg px-4 py-2 text-sm font-bold data-[state=active]:bg-card">Student ledger</Tabs.Trigger>
            <Tabs.Trigger value="structures" className="rounded-lg px-4 py-2 text-sm font-bold data-[state=active]:bg-card">Fee structures</Tabs.Trigger>
          </Tabs.List>
          <Tabs.Content value="ledger"><Ledger user={user} /></Tabs.Content>
          <Tabs.Content value="structures"><Structures user={user} /></Tabs.Content>
        </Tabs.Root>
      )}
    </div>
  );
}
