import { useId } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { AlertCircle, FileSearch, X } from "lucide-react";
import { cn } from "../../lib/cn.js";
import { errorText } from "../../lib/records.js";
import { Button, Card, Skeleton } from "./primitives.jsx";

export const inputClass = "min-h-11 w-full rounded-control border border-input bg-card px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground";
export const dropdownClass = "z-50 min-w-40 rounded-control border border-border bg-popover p-1.5 shadow-raised";
export const menuItemClass = "flex min-h-9 cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-sm outline-none data-[highlighted]:bg-muted data-[disabled]:opacity-50";

export function Field({ label, error, children }) {
  const id = useId();
  return (
    <div>
      <label className="mb-1.5 block text-sm font-semibold" htmlFor={id}>{label}</label>
      {children({ id, "aria-invalid": Boolean(error), "aria-describedby": error ? `${id}-error` : undefined, className: inputClass })}
      {error && <p id={`${id}-error`} className="login-error mt-1 text-xs">{error}</p>}
    </div>
  );
}

const badgeTones = {
  approved: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
  present: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
  paid: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
  pass: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
  pending: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  partial: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  late: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  rejected: "bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200",
  absent: "bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200",
  overdue: "bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200",
  fail: "bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200"
};

const gradeTones = Object.fromEntries([
  ...["O", "A+", "A"].map((grade) => [grade, badgeTones.approved]),
  ...["B+", "B", "C", "P"].map((grade) => [grade, "bg-indigo-100 text-indigo-900 dark:bg-indigo-950 dark:text-indigo-200"]),
  ["F", badgeTones.fail]
]);

export function Badge({ value }) {
  return <span className={cn("inline-flex w-fit rounded-full px-2.5 py-1 text-xs font-semibold capitalize", badgeTones[value] ?? gradeTones[value] ?? "bg-muted text-foreground")}>{value}</span>;
}

export function RecordsLoading({ label = "Loading records" }) {
  return (
    <Card role="status" aria-label={label} className="space-y-3 p-5">
      <Skeleton className="h-8 w-48" />
      {Array.from({ length: 5 }, (_, index) => <Skeleton key={index} className="h-12" />)}
    </Card>
  );
}

export function RecordsError({ error, retry }) {
  return (
    <Card role="alert" className="p-5">
      <AlertCircle size={21} className="mb-2 text-danger" aria-hidden="true" />
      <p className="text-sm">{errorText(error)}</p>
      {retry && <Button className="mt-3" onClick={retry}>Try again</Button>}
    </Card>
  );
}

export function EmptyRecords({ children = "No records match your filters." }) {
  return (
    <div className="grid min-h-40 place-content-center justify-items-center gap-3 rounded-card border border-dashed border-border px-5 text-center text-sm text-muted-foreground">
      <span className="grid size-10 place-items-center rounded-control bg-muted"><FileSearch size={19} aria-hidden="true" /></span>
      {children}
    </div>
  );
}

export function PageHeading({ title, description, children }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-3xl font-extrabold sm:text-4xl">{title}</h1>
        {description && <p className="mt-2 text-sm text-muted-foreground">{description}</p>}
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </header>
  );
}

export function Modal({ open, onOpenChange, title, description, children }) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm" />
        <Dialog.Content className="fixed inset-x-4 top-[8dvh] z-50 mx-auto max-h-[84dvh] max-w-xl overflow-y-auto rounded-card border border-border bg-card/95 p-5 shadow-raised backdrop-blur-xl motion-safe:animate-[palette-in_170ms_ease-out] sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <Dialog.Title className="font-heading text-xl font-extrabold">{title}</Dialog.Title>
              <Dialog.Description className="mb-4 mt-1 text-sm text-muted-foreground">{description}</Dialog.Description>
            </div>
            <Dialog.Close asChild><Button size="icon" variant="ghost" aria-label="Close dialog"><X size={18} aria-hidden="true" /></Button></Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
