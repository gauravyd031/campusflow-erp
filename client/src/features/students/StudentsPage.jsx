import { useEffect, useMemo, useState } from "react";
import * as Dropdown from "@radix-ui/react-dropdown-menu";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { flexRender, getCoreRowModel, useReactTable } from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Columns3, Download, Ellipsis, Plus, RotateCcw } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { SelectControl } from "../../components/ui/SelectControl.jsx";
import { Badge, dropdownClass, EmptyRecords, Field, menuItemClass, Modal, PageHeading, RecordsError, RecordsLoading, SearchField } from "../../components/ui/Records.jsx";
import { Avatar, Button, Card } from "../../components/ui/primitives.jsx";
import { cn } from "../../lib/cn.js";
import { download, errorText, read, readAll, recordId, write } from "../../lib/records.js";
import { campusDate } from "../analytics/dashboard.js";
import { useAuth } from "../auth/AuthProvider.jsx";

export function ReviewDialog({ review, onClose }) {
  const cache = useQueryClient();
  const [reason, setReason] = useState("");
  const operation = useMutation({
    mutationFn: async () => {
      const responses = await Promise.allSettled(review.ids.map((id) => write("patch", `/students/${id}/admission`, {
        status: review.status,
        ...(review.status === "rejected" && { reason: reason.trim() })
      })));
      return responses;
    },
    onSuccess: async (responses) => {
      await cache.invalidateQueries();
      const failures = responses.filter((response) => response.status === "rejected");
      if (failures.length) toast.error(`${failures.length} of ${responses.length} could not be reviewed. ${errorText(failures[0].reason)}`);
      else toast.success(responses.length === 1 ? "Admission reviewed" : `${responses.length} admissions reviewed`);
      onClose();
    }
  });
  const reject = review.status === "rejected";

  return (
    <Modal open onOpenChange={(open) => !open && !operation.isPending && onClose()} title={reject ? "Reject admissions" : "Approve admissions"} description={reject ? "Record the reason for this decision." : "Approval activates the selected student accounts."}>
      <form onSubmit={(event) => { event.preventDefault(); operation.mutate(); }}>
        {reject && <Field label="Rejection reason">{(props) => <textarea {...props} value={reason} onChange={(event) => setReason(event.target.value)} required maxLength={500} rows={4} />}</Field>}
        <p className="mt-3 text-sm text-muted-foreground">{review.ids.length} {review.ids.length === 1 ? "application" : "applications"} selected.</p>
        <div className="mt-4 flex justify-end gap-2">
          <Button onClick={onClose} disabled={operation.isPending}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={operation.isPending || (reject && !reason.trim())}>{operation.isPending ? "Saving…" : reject ? "Reject" : "Approve"}</Button>
        </div>
      </form>
    </Modal>
  );
}

function RowActions({ student, admin, setReview, setDeletion }) {
  const id = recordId(student);
  const pending = student.admissionStatus === "pending";
  return (
    <Dropdown.Root>
      <Dropdown.Trigger asChild><Button size="icon" variant="ghost" aria-label={`Actions for ${student.user?.name ?? student.enrollmentNo}`}><Ellipsis size={18} aria-hidden="true" /></Button></Dropdown.Trigger>
      <Dropdown.Portal>
        <Dropdown.Content align="end" sideOffset={6} className={dropdownClass}>
          <Dropdown.Item asChild className={menuItemClass}><Link to={`/students/${id}`}>View profile</Link></Dropdown.Item>
          {admin && <Dropdown.Item asChild className={menuItemClass}><Link to={`/students/${id}/edit`}>Edit profile</Link></Dropdown.Item>}
          {admin && pending && <Dropdown.Item className={menuItemClass} onSelect={() => setReview({ ids: [id], status: "approved" })}>Approve</Dropdown.Item>}
          {admin && pending && <Dropdown.Item className={menuItemClass} onSelect={() => setReview({ ids: [id], status: "rejected" })}>Reject</Dropdown.Item>}
          {admin && <Dropdown.Item className={menuItemClass} onSelect={() => setDeletion(student)}>Delete student</Dropdown.Item>}
        </Dropdown.Content>
      </Dropdown.Portal>
    </Dropdown.Root>
  );
}

function Checkbox({ mixed = false, ...props }) {
  return <input type="checkbox" ref={(node) => { if (node) node.indeterminate = mixed; }} className="size-4 accent-primary" {...props} />;
}

const empty = [];
const titleCase = { newest: "Newest first", oldest: "Oldest first", enrollment: "Enrollment number" };

export default function StudentsPage({ admissions = false }) {
  const { user } = useAuth();
  const admin = user.role === "admin";
  const cache = useQueryClient();
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [status, setStatus] = useState(admissions ? "pending" : "");
  const [course, setCourse] = useState("");
  const [semester, setSemester] = useState("");
  const [sorting, setSorting] = useState("newest");
  const [page, setPage] = useState(1);
  const [rowSelection, setRowSelection] = useState({});
  const [columnVisibility, setColumnVisibility] = useState({});
  const [review, setReview] = useState(null);
  const [deletion, setDeletion] = useState(null);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => { setTerm(search.trim()); setPage(1); setRowSelection({}); }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  const courses = useQuery({
    queryKey: ["course-options", user.id],
    queryFn: ({ signal }) => readAll("/courses", signal)
  });

  const data = useQuery({
    queryKey: ["students", user.id, term, status, course, semester, sorting, page],
    queryFn: ({ signal }) => read("/students", {
      page, limit: 12, sort: sorting,
      ...(term && { search: term }),
      ...(status && { status }),
      ...(course && { course }),
      ...(semester && { semester })
    }, signal)
  });

  function filter(set, value) {
    set(value);
    setPage(1);
    setRowSelection({});
  }

  const deleteAction = useMutation({
    mutationFn: () => write("delete", `/students/${recordId(deletion)}`),
    onSuccess: async () => {
      setDeletion(null);
      setRowSelection({});
      setPage(1);
      await cache.invalidateQueries();
      toast.success("Student deleted");
    },
    onError: (error) => toast.error(errorText(error))
  });

  async function exportDirectory(format) {
    setExporting(true);
    try {
      await download("/reports/students", { format }, `campusflow-students.${format}`);
      toast.success("Directory report downloaded");
    } catch {
      toast.error("The directory report could not be downloaded.");
    } finally {
      setExporting(false);
    }
  }

  const columns = useMemo(() => [
    ...(admin ? [{
      id: "select",
      enableHiding: false,
      header: ({ table }) => <Checkbox aria-label="Select page" checked={table.getIsAllPageRowsSelected()} mixed={table.getIsSomePageRowsSelected()} onChange={table.getToggleAllPageRowsSelectedHandler()} />,
      cell: ({ row }) => <Checkbox aria-label={`Select ${row.original.user?.name ?? row.original.enrollmentNo}`} checked={row.getIsSelected()} onChange={row.getToggleSelectedHandler()} />
    }] : []),
    {
      id: "student", header: "Student", enableHiding: false,
      cell: ({ row: { original: student } }) => (
        <Link to={`/students/${recordId(student)}`} className="flex w-fit items-center gap-3 rounded-lg font-semibold hover:underline">
          <Avatar name={student.user?.name ?? student.enrollmentNo} />
          <span>{student.user?.name ?? student.enrollmentNo}</span>
        </Link>
      )
    },
    { accessorKey: "enrollmentNo", header: "Enrollment" },
    { id: "course", accessorFn: (student) => student.course?.code ?? "—", header: "Course" },
    { accessorKey: "semester", header: "Semester" },
    { id: "status", header: "Status", cell: ({ row }) => <Badge value={row.original.admissionStatus} /> },
    ...(admin ? [{ id: "application", header: "Applied on", cell: ({ row }) => campusDate(row.original.createdAt, { dateStyle: "medium" }) || "—" }] : []),
    { id: "actions", header: () => <span className="sr-only">Actions</span>, enableHiding: false,
      cell: ({ row }) => <RowActions student={row.original} admin={admin} setReview={setReview} setDeletion={setDeletion} /> }
  ], [admin]);

  const rows = data.data?.items ?? empty;
  const table = useReactTable({
    data: rows, columns, state: { rowSelection, columnVisibility },
    enableRowSelection: admin,
    onRowSelectionChange: setRowSelection,
    onColumnVisibilityChange: setColumnVisibility,
    getRowId: recordId, getCoreRowModel: getCoreRowModel()
  });
  const selected = table.getSelectedRowModel().rows;
  const initialStatus = admissions ? "pending" : "";
  const filtered = Boolean(search || course || semester || status !== initialStatus || sorting !== "newest");

  function resetFilters() {
    setSearch("");
    setTerm("");
    setStatus(initialStatus);
    setCourse("");
    setSemester("");
    setSorting("newest");
    setPage(1);
    setRowSelection({});
  }
  const reviewable = selected.filter((row) => row.original.admissionStatus === "pending").map((row) => row.id);
  const total = data.data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / 12));
  const SortIcon = sorting === "enrollment" ? ArrowUpDown : sorting === "newest" ? ArrowDown : ArrowUp;

  useEffect(() => {
    if (data.data && page > pageCount) {
      setPage(pageCount);
      setRowSelection({});
    }
  }, [data.data, page, pageCount]);

  return (
    <div className="space-y-5 pb-12">
      <PageHeading title={admissions ? "Admissions" : "Students"} description={admissions ? "Review applications and manage enrollment decisions." : "Find student records and open their academic profiles."}>
        <Dropdown.Root>
          <Dropdown.Trigger asChild><Button disabled={exporting}><Download size={16} aria-hidden="true" />Export directory</Button></Dropdown.Trigger>
          <Dropdown.Portal><Dropdown.Content className={dropdownClass} align="end" sideOffset={6}>
            <Dropdown.Item className={menuItemClass} onSelect={() => exportDirectory("csv")}>Download CSV</Dropdown.Item>
            <Dropdown.Item className={menuItemClass} onSelect={() => exportDirectory("pdf")}>Download PDF</Dropdown.Item>
          </Dropdown.Content></Dropdown.Portal>
        </Dropdown.Root>
        {admin && <Button asChild variant="primary"><Link to="/admissions/new"><Plus size={17} aria-hidden="true" />New admission</Link></Button>}
      </PageHeading>

      <Card className="p-4 sm:p-5">
        <div className={cn("grid grid-cols-2 items-end gap-3 lg:grid-cols-4", admin ? "2xl:grid-cols-[minmax(14rem,2fr)_repeat(4,minmax(0,1fr))]" : "2xl:grid-cols-[minmax(14rem,2fr)_repeat(3,minmax(0,1fr))]")}>
          <SearchField label="Search" className="col-span-2 2xl:col-span-1" value={search} onChange={setSearch} placeholder="Name, email or enrollment" />
          <Field label="Course">{(props) => <SelectControl {...props} value={course} onValueChange={(value) => filter(setCourse, value)}>
            <option value="">All courses</option>
            {courses.data?.map((item) => <option key={recordId(item)} value={recordId(item)}>{item.code}</option>)}
          </SelectControl>}</Field>
          <Field label="Semester">{(props) => <SelectControl {...props} value={semester} onValueChange={(value) => filter(setSemester, value)}>
            <option value="">All semesters</option>
            {Array.from({ length: 16 }, (_, index) => <option key={index + 1} value={index + 1}>{index + 1}</option>)}
          </SelectControl>}</Field>
          {admin && <Field label="Status">{(props) => <SelectControl {...props} value={status} onValueChange={(value) => filter(setStatus, value)}>
            <option value="">All statuses</option><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option>
          </SelectControl>}</Field>}
          <Field label="Sort by">{(props) => <SelectControl {...props} value={sorting} onValueChange={(value) => filter(setSorting, value)}>
            {Object.entries(titleCase).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </SelectControl>}</Field>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          <p aria-live="polite" className="text-sm text-muted-foreground">{data.isPending ? "Loading records…" : `${total} ${total === 1 ? "record" : "records"}`}</p>
          <div className="flex flex-wrap gap-2">
            {filtered && <Button variant="ghost" onClick={resetFilters}><RotateCcw size={15} aria-hidden="true" />Reset filters</Button>}
            <Dropdown.Root>
              <Dropdown.Trigger asChild><Button className="hidden xl:inline-flex"><Columns3 size={16} aria-hidden="true" />Columns</Button></Dropdown.Trigger>
              <Dropdown.Portal>
                <Dropdown.Content className={dropdownClass} align="end" sideOffset={6}>
                  {table.getAllLeafColumns().filter((column) => column.getCanHide()).map((column) => (
                    <Dropdown.CheckboxItem key={column.id} className={menuItemClass} checked={column.getIsVisible()} onCheckedChange={(checked) => column.toggleVisibility(checked)} onSelect={(event) => event.preventDefault()}>
                      <span aria-hidden="true" className="grid size-4 place-items-center"><Dropdown.ItemIndicator>✓</Dropdown.ItemIndicator></span>{column.columnDef.header}
                    </Dropdown.CheckboxItem>
                  ))}
                </Dropdown.Content>
              </Dropdown.Portal>
            </Dropdown.Root>
          </div>
        </div>
      </Card>

      {data.isPending ? <RecordsLoading /> : data.isError ? <RecordsError error={data.error} retry={() => data.refetch()} /> : !rows.length ? <EmptyRecords /> : (
        <>
          <Card className="hidden max-h-[65vh] overflow-auto xl:block">
            <table className="w-full whitespace-nowrap text-left text-sm">
              <caption className="sr-only">{admissions ? "Admissions" : "Students"} directory</caption>
              <thead className="sticky top-0 z-10 bg-card text-xs text-muted-foreground">
                {table.getHeaderGroups().map((group) => (
                  <tr key={group.id}>{group.headers.map((header) => (
                    <th key={header.id} scope="col" className="border-b border-border px-4 py-3">
                      {header.column.id === "enrollmentNo" || header.column.id === "application" ? (
                        <button type="button" className="inline-flex items-center gap-1 rounded-sm" onClick={() => filter(setSorting, header.column.id === "enrollmentNo" ? "enrollment" : sorting === "newest" ? "oldest" : "newest")}>
                          {flexRender(header.column.columnDef.header, header.getContext())}<SortIcon size={13} aria-hidden="true" />
                        </button>
                      ) : flexRender(header.column.columnDef.header, header.getContext())}
                    </th>
                  ))}</tr>
                ))}
              </thead>
              <tbody>
                {table.getRowModel().rows.map((row) => (
                  <tr key={row.id} className={row.getIsSelected() ? "bg-muted" : "hover:bg-muted/50"}>
                    {row.getVisibleCells().map((cell) => <td key={cell.id} className="border-b border-border px-4 py-2.5">{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          <ul className="grid gap-3 lg:grid-cols-2 xl:hidden">
            {table.getRowModel().rows.map((row) => {
              const student = row.original;
              return <li key={row.id}><Card className={cn("h-full p-4", row.getIsSelected() && "border-ring bg-muted/50")}>
                <div className="flex items-center gap-3">
                  {admin && <Checkbox aria-label={`Select ${student.user?.name ?? student.enrollmentNo}`} checked={row.getIsSelected()} onChange={row.getToggleSelectedHandler()} />}
                  <Avatar name={student.user?.name ?? student.enrollmentNo} />
                  <Link to={`/students/${row.id}`} className="min-w-0 flex-1 truncate text-sm font-bold hover:underline">{student.user?.name ?? student.enrollmentNo}</Link>
                  <RowActions student={student} admin={admin} setReview={setReview} setDeletion={setDeletion} />
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>{student.enrollmentNo} · {student.course?.code} · Semester {student.semester}</span><Badge value={student.admissionStatus} />
                </div>
              </Card></li>;
            })}
          </ul>
        </>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <span aria-live="polite">Page {page} of {pageCount}</span>
        <div className="flex gap-2">
          <Button size="icon" aria-label="Previous page" disabled={page <= 1 || data.isPending} onClick={() => { setPage(page - 1); setRowSelection({}); }}><ChevronLeft size={17} /></Button>
          <Button size="icon" aria-label="Next page" disabled={page >= pageCount || data.isPending} onClick={() => { setPage(page + 1); setRowSelection({}); }}><ChevronRight size={17} /></Button>
        </div>
      </div>

      {selected.length > 0 && (
        <div className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 mx-auto flex w-fit max-w-[calc(100%-1.5rem)] flex-wrap items-center gap-2 rounded-card border border-border bg-card/95 p-2 shadow-raised backdrop-blur-md">
          <span className="px-2 text-sm font-bold">{selected.length} selected</span>
          <Button disabled={!reviewable.length} onClick={() => setReview({ ids: reviewable, status: "approved" })}>Approve pending</Button>
          <Button disabled={!reviewable.length} onClick={() => setReview({ ids: reviewable, status: "rejected" })}>Reject pending</Button>
          <Button variant="ghost" onClick={() => setRowSelection({})}>Clear</Button>
        </div>
      )}

      {review && <ReviewDialog review={review} onClose={() => { setReview(null); setRowSelection({}); }} />}
      <Modal open={Boolean(deletion)} onOpenChange={(open) => !open && !deleteAction.isPending && setDeletion(null)} title="Delete student" description={`Remove ${deletion?.user?.name ?? deletion?.enrollmentNo ?? "this student"} from the register. Students with recorded academic or financial history cannot be deleted.`}>
        <div className="flex justify-end gap-2">
          <Button disabled={deleteAction.isPending} onClick={() => setDeletion(null)}>Cancel</Button>
          <Button variant="primary" disabled={deleteAction.isPending} onClick={() => deleteAction.mutate()}>{deleteAction.isPending ? "Deleting…" : "Delete student"}</Button>
        </div>
      </Modal>
    </div>
  );
}
