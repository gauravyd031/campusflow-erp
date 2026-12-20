import { useId } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { AlertCircle, FileSearch, Search, X } from "lucide-react";
import { cn } from "../../lib/cn.js";
import { errorText } from "../../lib/records.js";
import { Button, Card, Skeleton } from "./primitives.jsx";

export const inputClass = "min-h-11 w-full min-w-0 rounded-control border border-input bg-card px-3 py-2 text-sm text-foreground transition-colors placeholder:text-muted-foreground aria-[invalid=true]:border-danger focus-visible:border-ring focus-visible:outline-offset-2 disabled:opacity-50";
export const dropdownClass = "erp-action-menu z-[65] min-w-44 rounded-control border border-border bg-popover p-1.5 text-popover-foreground shadow-raised";
export const menuItemClass = "flex min-h-10 cursor-pointer select-none items-center gap-2 rounded-lg px-2.5 py-2 text-sm outline-none data-[highlighted]:bg-muted data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50";
export const tabsListClass = "flex w-fit max-w-full flex-wrap gap-1 rounded-control border border-border bg-muted p-1";
export const tabsTriggerClass = "min-h-10 rounded-[9px] px-3 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-card sm:px-4";

export function SearchField({ label = "Search", value, onChange, placeholder, className }) {
  return (
    <Field label={label} className={className}>
      {(props) => (
        <div className="relative">
          <Search aria-hidden="true" size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input {...props} className={cn(props.className, "pl-9 pr-10")} maxLength={80} placeholder={placeholder} value={value} onChange={(event) => onChange(event.target.value)} />
          {value && <button type="button" aria-label={`Clear ${label.toLowerCase()}`} className="absolute inset-y-1 right-1 grid w-8 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground" onClick={() => onChange("")}><X size={16} aria-hidden="true" /></button>}
        </div>
      )}
    </Field>
  );
}

export function Field({ label, error, children, className }) {
  const id = useId();
  return (
    <div className={cn("min-w-0", className)}>
      <label className="mb-1.5 block text-sm font-semibold" htmlFor={id}>{label}</label>
      {children({ id, "aria-invalid": Boolean(error), "aria-describedby": error ? `${id}-error` : undefined, className: inputClass })}
      {error && <p id={`${id}-error`} className="login-error mt-1 text-xs">{error}</p>}
    </div>
  );
}

const badgeTones = {
  approved: "tone-success",
  present: "tone-success",
  paid: "tone-success",
  pass: "tone-success",
  pending: "tone-warning",
  partial: "tone-warning",
  late: "tone-warning",
  rejected: "tone-danger",
  absent: "tone-danger",
  overdue: "tone-danger",
  fail: "tone-danger"
};

const gradeTones = Object.fromEntries([
  ...["O", "A+", "A"].map((grade) => [grade, badgeTones.approved]),
  ...["B+", "B", "C", "P"].map((grade) => [grade, "tone-info"]),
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
    <header className="flex flex-wrap items-end justify-between gap-x-5 gap-y-4 border-b border-border pb-5 sm:pb-6">
      <div className="min-w-0 max-w-prose">
        <h1 className="text-[clamp(1.75rem,5vw,2.5rem)] font-extrabold leading-tight">{title}</h1>
        {description && <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}

export function Modal({ open, onOpenChange, title, description, children }) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm" />
        <Dialog.Content className="erp-dialog fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[92dvh] max-w-xl flex-col overflow-hidden rounded-t-card border border-border bg-card shadow-raised sm:inset-x-5 sm:bottom-auto sm:top-[8dvh] sm:max-h-[84dvh] sm:rounded-card">
          <div className="flex shrink-0 items-start justify-between gap-3 border-b border-border px-5 py-4 sm:px-6">
            <div className="min-w-0">
              <Dialog.Title className="font-heading text-xl font-extrabold">{title}</Dialog.Title>
              <Dialog.Description className="mt-1 text-sm leading-relaxed text-muted-foreground">{description}</Dialog.Description>
            </div>
            <Dialog.Close asChild><Button size="icon" variant="ghost" aria-label="Close dialog"><X size={18} aria-hidden="true" /></Button></Dialog.Close>
          </div>
          <div className="overflow-y-auto overscroll-contain px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4 sm:p-6">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
