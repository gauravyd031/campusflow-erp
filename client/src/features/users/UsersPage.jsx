import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { UserPlus } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { FormSelect, SelectControl } from "../../components/ui/SelectControl.jsx";
import { Badge, EmptyRecords, Field, Modal, PageHeading, RecordsError, RecordsLoading } from "../../components/ui/Records.jsx";
import { Avatar, Button, Card } from "../../components/ui/primitives.jsx";
import { errorText, readAll, recordId, write } from "../../lib/records.js";
import { useAuth } from "../auth/AuthProvider.jsx";

const roles = ["admin", "faculty", "student"];
const account = z.object({
  name: z.string().trim().min(2, "Enter a name.").max(100),
  email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(254),
  password: z.string().min(10, "Use 10 or more characters.").refine((value) => new TextEncoder().encode(value).length <= 72, "Use 72 bytes or fewer."),
  role: z.enum(roles)
});

function NewAccount({ close }) {
  const cache = useQueryClient();
  const { register, control, handleSubmit, setError, formState: { errors } } = useForm({
    resolver: zodResolver(account),
    defaultValues: { name: "", email: "", password: "", role: "faculty" }
  });
  const create = useMutation({
    mutationFn: (values) => write("post", "/auth/register", values),
    onSuccess: async () => { await cache.invalidateQueries(); close(); toast.success("Account created"); },
    onError: (error) => setError("root", { message: errorText(error) })
  });

  return (
    <Modal open onOpenChange={(open) => !open && !create.isPending && close()} title="Create user account" description="Student accounts are activated when their admissions are approved.">
      <form noValidate onSubmit={handleSubmit((values) => create.mutate(values))} className="space-y-3">
        {[["name", "Full name", "text"], ["email", "Email", "email"], ["password", "Initial password", "password"]].map(([id, label, type]) => (
          <Field label={label} error={errors[id]?.message} key={id}>{(props) => <input {...props} {...register(id)} type={type} autoComplete={type === "password" ? "new-password" : "off"} />}</Field>
        ))}
        <Field label="Role" error={errors.role?.message}>{(props) => <FormSelect {...props} control={control} name={"role"}>{roles.map((role) => <option key={role} value={role}>{role[0].toUpperCase() + role.slice(1)}</option>)}</FormSelect>}</Field>
        {errors.root && <p role="alert" className="login-error text-sm">{errors.root.message}</p>}
        <Button variant="primary" type="submit" disabled={create.isPending}>{create.isPending ? "Creating…" : "Create account"}</Button>
      </form>
    </Modal>
  );
}

export default function UsersPage() {
  const { user } = useAuth();
  const cache = useQueryClient();
  const [open, setOpen] = useState(false);
  const [change, setChange] = useState(null);
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ["user-directory", user.id],
    queryFn: ({ signal }) => readAll("/users", signal)
  });
  const update = useMutation({
    mutationFn: () => write("patch", `/users/${recordId(change)}`, { isActive: !change.isActive }),
    onSuccess: async () => { await cache.invalidateQueries(); setChange(null); toast.success("Account updated"); },
    onError: (error) => toast.error(errorText(error))
  });
  const filter = search.trim().toLowerCase();
  const records = (query.data ?? []).filter((row) => (!role || row.role === role) &&
    (!filter || [row.name, row.email].some((value) => value.toLowerCase().includes(filter))));
  const pageCount = Math.max(1, Math.ceil(records.length / 12));

  return (
    <div className="space-y-4">
      <PageHeading title="User accounts" description="Create accounts and control sign-in access.">
        <Button variant="primary" onClick={() => setOpen(true)}><UserPlus size={17} aria-hidden="true" />New account</Button>
      </PageHeading>
      <Card className="grid gap-3 p-4 sm:grid-cols-2">
        <Field label="Search accounts">{(props) => <input {...props} value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Name or email" />}</Field>
        <Field label="Role">{(props) => <SelectControl {...props} value={role} onValueChange={(value) => { setRole(value); setPage(1); }}><option value="">All roles</option>{roles.map((item) => <option key={item} value={item}>{item[0].toUpperCase() + item.slice(1)}</option>)}</SelectControl>}</Field>
      </Card>
      {query.isPending ? <RecordsLoading label="Loading accounts" /> : query.isError ? <RecordsError error={query.error} retry={() => query.refetch()} /> : !records.length ? <EmptyRecords>No accounts match the filters.</EmptyRecords> : (
        <Card className="divide-y divide-border px-3 sm:px-5">
          {records.slice((page - 1) * 12, page * 12).map((row) => (
            <div key={recordId(row)} className="flex flex-wrap items-center gap-2 py-3 sm:gap-3">
              <Avatar name={row.name} />
              <div className="min-w-40 flex-1"><p className="font-semibold">{row.name}</p><p className="break-all text-xs text-muted-foreground">{row.email}</p></div>
              <Badge value={row.role} /><Badge value={row.isActive ? "active" : "inactive"} />
              <Button disabled={recordId(row) === user.id} onClick={() => setChange(row)}>{row.isActive ? "Deactivate" : "Activate"}<span className="sr-only"> {row.name}</span></Button>
            </div>
          ))}
        </Card>
      )}
      <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
        <span>{records.length} {records.length === 1 ? "account" : "accounts"} · Page {page} of {pageCount}</span>
        <div className="flex gap-2"><Button disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button><Button disabled={page >= pageCount} onClick={() => setPage(page + 1)}>Next</Button></div>
      </div>
      {open && <NewAccount close={() => setOpen(false)} />}
      <Modal open={Boolean(change)} onOpenChange={(open) => !open && !update.isPending && setChange(null)} title={change?.isActive ? "Deactivate account" : "Activate account"} description={change?.isActive ? `${change.name} will lose sign-in access and their active sessions will be revoked.` : `Restore sign-in access for ${change?.name ?? "this user"}.`}>
        <Button variant="primary" onClick={() => update.mutate()} disabled={update.isPending}>{update.isPending ? "Saving…" : "Confirm"}</Button>
      </Modal>
    </div>
  );
}
