import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { useFieldArray, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { FormSelect } from "../../components/ui/SelectControl.jsx";
import { Button } from "../../components/ui/primitives.jsx";
import { Field, Modal } from "../../components/ui/Records.jsx";
import { errorText, recordId, write } from "../../lib/records.js";
import { cash } from "../analytics/dashboard.js";

const id = z.string().regex(/^[a-f0-9]{24}$/i, "Select a course or fee structure.");
const maximum = 100000000000;

function minorUnits(value) {
  const [whole, cents = ""] = value.split(".");
  return Number(whole) * 100 + Number(cents.padEnd(2, "0"));
}

const amount = z.string().trim().regex(/^\d{1,10}(?:\.\d{1,2})?$/, "Enter an amount with up to two decimal places.")
  .transform(minorUnits).refine((value) => Number.isSafeInteger(value) && value > 0 && value <= maximum, "Enter a positive amount within the supported range.");

const component = z.object({ label: z.string().trim().min(2, "Enter a component label.").max(100), amount });
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a due date.");
const structureSchema = z.object({
  course: id,
  semester: z.coerce.number().int().min(1).max(16),
  dueDate: date,
  components: z.array(component).min(1).max(30),
  isActive: z.boolean()
}).superRefine(({ components }, context) => {
  const seen = new Set();
  components.forEach(({ label }, index) => {
    const key = label.toLowerCase();
    if (seen.has(key)) context.addIssue({ code: "custom", path: ["components", index, "label"], message: "Component labels must be unique." });
    seen.add(key);
  });
  if (components.reduce((sum, entry) => sum + entry.amount, 0) > maximum) {
    context.addIssue({ code: "custom", path: ["components", "root"], message: "The total exceeds the supported fee amount." });
  }
});

const methods = [["cash", "Cash"], ["upi", "UPI"], ["card", "Card"], ["bank_transfer", "Bank transfer"], ["cheque", "Cheque"], ["online", "Online"]];
const paymentSchema = z.object({
  structure: id, amountPaid: amount,
  method: z.enum(["cash", "upi", "card", "bank_transfer", "cheque", "online"]),
  transactionId: z.string().trim().toUpperCase().regex(/^[A-Z0-9][A-Z0-9_.:/-]{3,119}$/, "Enter a unique reference with 4 to 120 characters."),
  notes: z.string().trim().max(500)
});

export function PaymentForm({ student, data, structureId, close, onReceipt }) {
  const cache = useQueryClient();
  const outstanding = data.items.filter((row) => row.outstanding > 0);
  const { register, control, watch, setError, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(paymentSchema),
    defaultValues: { structure: structureId ?? recordId(outstanding[0]?.structure) ?? "", amountPaid: "", method: "upi", transactionId: "", notes: "" }
  });
  const selected = outstanding.find((row) => recordId(row.structure) === watch("structure"));

  const save = useMutation({
    mutationFn: async (values) => {
      if (!selected || values.amountPaid > selected.outstanding) {
        setError("amountPaid", { message: "Enter an amount within the outstanding balance." });
        return null;
      }
      return write("post", "/fees/payments", { ...values, student });
    },
    onSuccess: async (payment) => {
      if (!payment) return;
      await cache.invalidateQueries();
      toast.success("Payment recorded");
      onReceipt(payment);
    },
    onError: (error) => setError("root", { message: errorText(error) })
  });

  return (
    <Modal open onOpenChange={(open) => !open && !save.isPending && close()} title="Record payment" description="Record a payment already received by the institution.">
      <form noValidate onSubmit={handleSubmit((values) => save.mutate(values))} className="space-y-4">
        <Field label="Fee structure" error={errors.structure?.message}>{(props) => (
          <FormSelect {...props} control={control} name={"structure"}>
            <option value="">Select a semester</option>
            {outstanding.map((row) => <option key={recordId(row.structure)} value={recordId(row.structure)}>Semester {row.structure.semester} · {cash(row.outstanding, data.currency)} due</option>)}
          </FormSelect>
        )}</Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={`Amount (${data.currency})`} error={errors.amountPaid?.message}>{(props) => <input {...props} {...register("amountPaid")} inputMode="decimal" />}</Field>
          <Field label="Payment method" error={errors.method?.message}>{(props) => (
            <FormSelect {...props} control={control} name={"method"}>{methods.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</FormSelect>
          )}</Field>
        </div>
        <Field label="Transaction reference" error={errors.transactionId?.message}>{(props) => <input {...props} {...register("transactionId")} maxLength={120} />}</Field>
        <Field label="Notes (optional)" error={errors.notes?.message}>{(props) => <textarea {...props} {...register("notes")} rows={3} />}</Field>
        {errors.root && <p role="alert" className="login-error text-sm">{errors.root.message}</p>}
        <div className="flex justify-end gap-2">
          <Button disabled={save.isPending} onClick={close}>Cancel</Button>
          <Button variant="primary" type="submit" disabled={!outstanding.length || save.isPending}>{save.isPending ? "Recording…" : "Record payment"}</Button>
        </div>
      </form>
    </Modal>
  );
}

export function StructureForm({ value, courses, currency, close }) {
  const cache = useQueryClient();
  const editing = Boolean(value);
  const { register, control, watch, setError, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(structureSchema),
    defaultValues: {
      course: value ? recordId(value.course) ?? value.course : "",
      semester: value?.semester ?? 1,
      dueDate: value?.dueDate?.slice(0, 10) ?? "",
      isActive: value?.isActive ?? true,
      components: value?.components?.map(({ label, amount: componentAmount }) => ({ label, amount: (componentAmount / 100).toFixed(2) })) ?? [{ label: "", amount: "" }]
    }
  });
  const { fields, append, remove } = useFieldArray({ name: "components", control });
  const selectedCourse = courses.find((row) => recordId(row) === watch("course"));
  const save = useMutation({
    mutationFn: async (values) => {
      if (!selectedCourse || selectedCourse.durationSems < values.semester) {
        setError("semester", { message: "Select a semester in this course." });
        return null;
      }
      if (!editing) return write("post", "/fees/structures", values);
      const { components, dueDate, isActive } = values;
      const unchanged = JSON.stringify(components) === JSON.stringify(value.components.map(({ label, amount: componentAmount }) => ({ label, amount: componentAmount })));
      return write("patch", `/fees/structures/${recordId(value)}`, {
        dueDate, isActive, ...(!unchanged && { components })
      });
    },
    onSuccess: async (saved) => {
      if (!saved) return;
      await cache.invalidateQueries();
      toast.success("Fee structure saved");
      close();
    },
    onError: (error) => setError("root", { message: errorText(error) })
  });

  return (
    <Modal open onOpenChange={(open) => !open && !save.isPending && close()} title={editing ? "Edit fee structure" : "New fee structure"} description="Set the semester fees and payment deadline for a course.">
      <form noValidate onSubmit={handleSubmit((values) => save.mutate(values))} className="space-y-4">
        <Field label="Course" error={errors.course?.message}>{(props) => editing ? (
          <input {...props} readOnly value={selectedCourse?.name ?? "Course"} />
        ) : (
          <FormSelect {...props} control={control} name={"course"}>
            <option value="">Choose a course</option>{courses.filter((row) => row.isActive).map((row) => <option key={recordId(row)} value={recordId(row)}>{row.code} · {row.name}</option>)}
          </FormSelect>
        )}</Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Semester" error={errors.semester?.message}>{(props) => <input {...props} {...register("semester")} type="number" min={1} max={selectedCourse?.durationSems ?? 16} readOnly={editing} />}</Field>
          <Field label="Due date" error={errors.dueDate?.message}>{(props) => <input {...props} {...register("dueDate")} type="date" />}</Field>
        </div>
        <fieldset className="space-y-2">
          <legend className="mb-2 text-sm font-semibold">Fee components</legend>
          {fields.map((field, index) => (
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-2" key={field.id}>
              <Field label={`Component ${index + 1}`} error={errors.components?.[index]?.label?.message}>{(props) => <input {...props} {...register(`components.${index}.label`)} />}</Field>
              <Field label={`Amount (${currency})`} error={errors.components?.[index]?.amount?.message}>{(props) => <input {...props} {...register(`components.${index}.amount`)} inputMode="decimal" />}</Field>
              <Button size="icon" aria-label={`Remove component ${index + 1}`} disabled={fields.length < 2} onClick={() => remove(index)}><Trash2 size={16} aria-hidden="true" /></Button>
            </div>
          ))}
          {errors.components?.root && <p className="login-error text-xs">{errors.components.root.message}</p>}
          <Button disabled={fields.length >= 30} onClick={() => append({ label: "", amount: "" })}><Plus size={16} aria-hidden="true" />Add component</Button>
        </fieldset>
        <label className="flex items-center gap-2 text-sm font-semibold"><input {...register("isActive")} type="checkbox" className="size-4 accent-primary" />Active fee structure</label>
        {errors.root && <p role="alert" className="login-error text-sm">{errors.root.message}</p>}
        <div className="flex justify-end gap-2">
          <Button disabled={save.isPending} onClick={close}>Cancel</Button>
          <Button variant="primary" type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : "Save structure"}</Button>
        </div>
      </form>
    </Modal>
  );
}
