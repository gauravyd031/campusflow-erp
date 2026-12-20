import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpen, GraduationCap, Pencil, Plus } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { FormSelect, SelectControl } from "../../components/ui/SelectControl.jsx";
import { Avatar, Button, Card } from "../../components/ui/primitives.jsx";
import { Badge, EmptyRecords, Field, Modal, PageHeading, RecordsError, RecordsLoading } from "../../components/ui/Records.jsx";
import { errorText, readAll, recordId, write } from "../../lib/records.js";
import { useAuth } from "../auth/AuthProvider.jsx";

const id = z.string().regex(/^[a-f0-9]{24}$/i, "Select a record.");
const text = (max) => z.string().trim().min(2, "Enter at least 2 characters.").max(max);
const code = (max) => z.string().trim().toUpperCase().regex(/^[A-Z0-9][A-Z0-9_-]+$/, "Use letters, numbers, hyphens or underscores.").max(max);
const semester = z.coerce.number().int().min(1).max(16);
const courseSchema = z.object({ name: text(150), code: code(20), department: text(120), durationSems: semester, description: z.string().trim().max(1500), isActive: z.boolean() });
const subjectSchema = z.object({ name: text(150), code: code(30), course: id, semester, credits: z.coerce.number().int().min(1).max(20), faculty: id.or(z.literal("")), isActive: z.boolean() });
const facultySchema = z.object({ user: id, employeeId: code(40), department: text(120), designation: text(100), phone: z.string().trim().regex(/^\+?[0-9][0-9 ()-]{6,23}$/, "Enter a valid phone number.").or(z.literal("")) });

const settings = {
  courses: {
    label: "Course", schema: courseSchema, initial: { name: "", code: "", department: "", durationSems: 6, description: "", isActive: true }
  },
  subjects: {
    label: "Subject", schema: subjectSchema, initial: { name: "", code: "", course: "", semester: 1, credits: 3, faculty: "", isActive: true }
  },
  faculty: {
    label: "Faculty profile", schema: facultySchema, initial: { user: "", employeeId: "", department: "", designation: "Assistant Professor", phone: "" }
  }
};

function CatalogForm({ type, value, initialValues, data, close }) {
  const { label, schema, initial } = settings[type];
  const editing = Boolean(value);
  const current = Object.fromEntries(Object.keys(initial).map((key) => [key, value?.[key] ?? initialValues?.[key] ?? initial[key]]));
  const defaults = { ...current };
  for (const key of ["course", "faculty", "user"]) {
    if (defaults[key] && typeof defaults[key] === "object") defaults[key] = recordId(defaults[key]);
  }
  const cache = useQueryClient();
  const { register, control, watch, handleSubmit, setError, formState: { errors } } = useForm({ resolver: zodResolver(schema), defaultValues: defaults });
  const selectedCourse = data.courses.find((row) => recordId(row) === watch("course"));
  const mutation = useMutation({
    mutationFn: async (form) => {
      const payload = { ...form };
      if (type === "subjects") {
        if (selectedCourse && form.semester > selectedCourse.durationSems) {
          setError("semester", { message: "This semester exceeds the course duration." });
          return false;
        }
        payload.faculty ||= null;
        if (editing) {
          delete payload.course;
          delete payload.semester;
        }
      }
      if (type === "faculty") {
        payload.phone ||= null;
        if (editing) delete payload.user;
      }
      await write(editing ? "patch" : "post", `/${type}${editing ? `/${recordId(value)}` : ""}`, payload);
      return true;
    },
    onSuccess: async (saved) => {
      if (!saved) return;
      await cache.invalidateQueries();
      toast.success(`${label} saved`);
      close();
    },
    onError: (error) => setError("root", { message: errorText(error) })
  });

  function field(key, title, attributes = {}) {
    return <Field label={title} error={errors[key]?.message}>{(props) => <input {...props} {...register(key)} {...attributes} />}</Field>;
  }

  function select(key, title, choices, disabled = false) {
    return <Field label={title} error={errors[key]?.message}>{(props) => (
      <FormSelect {...props} control={control} name={key} disabled={disabled}>
        {choices.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
      </FormSelect>
    )}</Field>;
  }

  const userChoices = data.users.filter((user) => user.role === "faculty" &&
    (editing ? recordId(user) === defaults.user : !data.faculty.some((row) => row.user === recordId(user))));
  const facultyName = (row) => data.users.find((user) => recordId(user) === row.user)?.name ?? row.employeeId;

  return (
    <Modal open onOpenChange={(open) => !open && !mutation.isPending && close()} title={`${editing ? "Edit" : "Add"} ${label.toLowerCase()}`} description={type === "subjects" ? "Set the class details and teaching assignment." : "Enter the details used in the campus register."}>
      <form noValidate onSubmit={handleSubmit((form) => mutation.mutate(form))}>
        <fieldset disabled={mutation.isPending} className="grid gap-4 sm:grid-cols-2">
          {type === "faculty" ? (
            <>
              {select("user", "Faculty account", [["", "Choose an account"], ...userChoices.map((row) => [recordId(row), row.name])], editing)}
              {field("employeeId", "Employee ID")}{field("department", "Department")}
              {field("designation", "Designation")}{field("phone", "Phone (optional)", { type: "tel" })}
            </>
          ) : (
            <>
              {field("name", "Name")}{field("code", "Code")}
              {type === "courses" ? (
                <>
                  {field("department", "Department")}
                  {field("durationSems", "Semesters", { type: "number", min: 1, max: 16 })}
                  <div className="sm:col-span-2"><Field label="Description (optional)" error={errors.description?.message}>{(props) => <textarea {...props} {...register("description")} rows={3} />}</Field></div>
                </>
              ) : (
                <>
                  {select("course", "Course", [["", "Choose a course"], ...data.courses.filter((row) => row.isActive || recordId(row) === defaults.course).map((row) => [recordId(row), `${row.code} · ${row.name}`])], editing)}
                  {field("semester", "Semester", { type: "number", min: 1, max: selectedCourse?.durationSems ?? 16, readOnly: editing })}
                  {field("credits", "Credits", { type: "number", min: 1, max: 20 })}
                  {select("faculty", "Assigned faculty", [["", "Unassigned"], ...data.faculty.map((row) => [recordId(row), facultyName(row)])])}
                </>
              )}
              <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" {...register("isActive")} className="size-4 accent-primary" />Active</label>
            </>
          )}
        </fieldset>
        {errors.root && <p role="alert" className="login-error mt-4 text-sm">{errors.root.message}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <Button disabled={mutation.isPending} onClick={close}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={mutation.isPending}>{mutation.isPending ? "Saving…" : "Save"}</Button>
        </div>
      </form>
    </Modal>
  );
}

function FacultyAccount({ close }) {
  const cache = useQueryClient();
  const schema = z.object({
    name: text(100), email: z.string().trim().toLowerCase().email("Enter a valid email address."),
    password: z.string().min(10, "Use at least 10 characters.").refine((value) => new TextEncoder().encode(value).length <= 72, "Use at most 72 bytes.")
  });
  const { handleSubmit, register, setError, formState: { errors } } = useForm({ resolver: zodResolver(schema) });
  const mutation = useMutation({
    mutationFn: (form) => write("post", "/auth/register", { ...form, role: "faculty" }),
    onSuccess: async (account) => {
      await cache.invalidateQueries();
      toast.success("Faculty account created");
      close(account);
    },
    onError: (error) => setError("root", { message: errorText(error) })
  });

  return (
    <Modal open onOpenChange={(open) => !open && !mutation.isPending && close()} title="New faculty account" description="Create the sign-in account, then add the faculty profile.">
      <form noValidate onSubmit={handleSubmit((form) => mutation.mutate(form))} className="space-y-4">
        {[["name", "Full name", "text"], ["email", "Email", "email"], ["password", "Initial password", "password"]].map(([key, label, type]) => (
          <Field key={key} label={label} error={errors[key]?.message}>{(props) => <input {...props} {...register(key)} type={type} autoComplete={type === "password" ? "new-password" : "off"} />}</Field>
        ))}
        {errors.root && <p role="alert" className="login-error text-sm">{errors.root.message}</p>}
        <Button type="submit" variant="primary" disabled={mutation.isPending}>{mutation.isPending ? "Creating…" : "Create account"}</Button>
      </form>
    </Modal>
  );
}

export default function CatalogPage({ faculty = false }) {
  const { user } = useAuth();
  const admin = user.role === "admin";
  const [editor, setEditor] = useState(null);
  const [account, setAccount] = useState(false);
  const [query, setQuery] = useState("");
  const [courseFilter, setCourseFilter] = useState("");
  const catalog = useQuery({
    queryKey: ["academic-catalog", user.id],
    queryFn: async ({ signal }) => {
      const [courses, subjects, teachers, users] = await Promise.all([
        readAll("/courses", signal), readAll("/subjects", signal),
        admin ? readAll("/faculty", signal) : [], admin ? readAll("/users", signal) : []
      ]);
      return { courses, subjects, faculty: teachers, users };
    }
  });
  if (catalog.isPending) return <RecordsLoading label="Loading academic catalog" />;
  if (catalog.isError) return <RecordsError error={catalog.error} retry={() => catalog.refetch()} />;

  const data = catalog.data;
  const openAdd = (type, initial) => setEditor({ type, initial });
  const openEdit = (type, value) => setEditor({ type, value });
  const userFor = (reference) => data.users.find((row) => recordId(row) === reference);
  const facultyFor = (reference) => data.faculty.find((row) => recordId(row) === reference);
  const courseFor = (reference) => data.courses.find((row) => recordId(row) === reference);
  const matches = (...values) => values.some((value) => value?.toLowerCase().includes(query.trim().toLowerCase()));
  const courses = data.courses.filter((row) => (!courseFilter || recordId(row) === courseFilter) && matches(row.name, row.code, row.department));
  const subjects = data.subjects.filter((row) => (!courseFilter || row.course === courseFilter) && matches(row.name, row.code, courseFor(row.course)?.name, courseFor(row.course)?.code));
  const facultyRows = data.faculty.filter((row) => matches(userFor(row.user)?.name, userFor(row.user)?.email, row.employeeId, row.department));

  return (
    <div className="space-y-5">
      <PageHeading title={faculty ? "Faculty" : "Courses and subjects"} description={faculty ? "Manage teaching profiles and check subject assignments." : "Browse academic programs and their teaching assignments."}>
        {admin && (faculty ? <>
          <Button onClick={() => setAccount(true)}><Plus size={16} />Faculty account</Button>
          <Button variant="primary" onClick={() => openAdd("faculty")}><Plus size={16} />Faculty profile</Button>
        </> : <>
          <Button onClick={() => openAdd("subjects")}><Plus size={16} />Subject</Button>
          <Button variant="primary" onClick={() => openAdd("courses")}><Plus size={16} />Course</Button>
        </>)}
      </PageHeading>

      <Card className="grid gap-4 p-4 sm:grid-cols-2">
        <Field label={faculty ? "Search faculty" : "Search catalog"}>{(props) => (
          <input {...props} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name, code or department" />
        )}</Field>
        {!faculty && <Field label="Course filter">{(props) => <SelectControl {...props} value={courseFilter} onValueChange={(value) => setCourseFilter(value)}>
          <option value="">All courses</option>{data.courses.map((row) => <option value={recordId(row)} key={recordId(row)}>{row.code} · {row.name}</option>)}
        </SelectControl>}</Field>}
      </Card>

      {faculty ? (
        facultyRows.length ? <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {facultyRows.map((row) => {
            const accountRecord = userFor(row.user);
            return (
              <li key={recordId(row)}><Card className="h-full p-5">
                <div className="flex items-center gap-3">
                  <Avatar name={accountRecord?.name ?? row.employeeId} />
                  <div className="min-w-0 flex-1"><h2 className="font-bold">{accountRecord?.name ?? row.employeeId}</h2><p className="text-sm text-muted-foreground">{row.designation}</p></div>
                  <Button size="icon" variant="ghost" aria-label={`Edit ${accountRecord?.name ?? row.employeeId}`} onClick={() => openEdit("faculty", row)}><Pencil size={16} /></Button>
                </div>
                <p className="mt-3 text-sm">{row.department} · {row.employeeId}</p>
                <p className="mt-1 break-words text-sm text-muted-foreground">{accountRecord?.email}</p>
                <ul className="mt-3 flex flex-wrap gap-2" aria-label="Assigned subjects">
                  {data.subjects.filter((subject) => subject.faculty === recordId(row)).map((subject) => <li key={recordId(subject)}><Badge value={subject.code} /></li>)}
                </ul>
              </Card></li>
            );
          })}
        </ul> : <EmptyRecords>No faculty profiles match your search.</EmptyRecords>
      ) : (
        <>
          <section className="space-y-3" aria-label="Courses">
            {courses.length ? <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {courses.map((row) => (
                <li key={recordId(row)}><Card className="h-full p-5">
                  <div className="flex items-start justify-between gap-2">
                    <span className="grid size-10 place-items-center rounded-control bg-brand text-white"><GraduationCap size={20} aria-hidden="true" /></span>
                    {admin && <Button size="icon" variant="ghost" aria-label={`Edit ${row.code}`} onClick={() => openEdit("courses", row)}><Pencil size={16} /></Button>}
                  </div>
                  <p className="mt-3 text-xs font-bold text-muted-foreground">{row.code} · {row.department}</p>
                  <h2 className="mt-1 font-extrabold">{row.name}</h2>
                  <p className="mb-3 mt-2 text-sm text-muted-foreground">{row.durationSems} semesters{row.description ? ` · ${row.description}` : ""}</p>
                  <Button onClick={() => setCourseFilter(recordId(row))}>Show subjects</Button>
                </Card></li>
              ))}
            </ul> : <EmptyRecords>No courses match your search.</EmptyRecords>}
          </section>
          <section className="space-y-3" aria-labelledby="catalog-subjects">
            <h2 id="catalog-subjects" className="text-xl font-extrabold">Subjects</h2>
            {subjects.length ? <Card className="divide-y divide-border px-3 sm:px-5">
              {subjects.map((row) => {
                const teacher = facultyFor(row.faculty);
                const teacherName = userFor(teacher?.user)?.name;
                return (
                  <div key={recordId(row)} className="flex items-center gap-3 py-3">
                    <BookOpen aria-hidden="true" size={17} className="shrink-0 text-ring" />
                    <div className="min-w-0 flex-1"><p className="font-semibold">{row.name}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{row.code} · Semester {row.semester} · {row.credits} credits{admin ? ` · ${teacherName ?? "Unassigned"}` : ""}</p>
                    </div>
                    {!row.isActive && <Badge value="inactive" />}
                    {admin && <Button size="icon" variant="ghost" aria-label={`Edit ${row.code}`} onClick={() => openEdit("subjects", row)}><Pencil size={16} /></Button>}
                  </div>
                );
              })}
            </Card> : <EmptyRecords>No subjects match your search.</EmptyRecords>}
          </section>
        </>
      )}

      {account && <FacultyAccount close={(created) => {
        setAccount(false);
        if (created) openAdd("faculty", { user: recordId(created) });
      }} />}
      {editor && <CatalogForm type={editor.type} value={editor.value} initialValues={editor.initial} data={data} close={() => setEditor(null)} />}
    </div>
  );
}
