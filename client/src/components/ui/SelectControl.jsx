import { Children, forwardRef, isValidElement } from "react";
import * as Select from "@radix-ui/react-select";
import { Check, ChevronDown, ChevronUp } from "lucide-react";
import { useController } from "react-hook-form";
import { cn } from "../../lib/cn.js";

const encode = (value) => `option:${String(value)}`;
const decode = (value) => value.slice("option:".length);

export const SelectControl = forwardRef(function SelectControl({
  value, onValueChange, disabled, children, className, ...props
}, ref) {
  const options = Children.toArray(children).filter(isValidElement);
  const selected = encode(value ?? "");
  const selectionExists = options.some((option) => encode(option.props.value) === selected);

  return (
    <Select.Root value={selectionExists ? selected : ""} onValueChange={(next) => onValueChange(decode(next))} disabled={disabled}>
      <Select.Trigger
        {...props}
        ref={ref}
        className={cn(
          className,
          "erp-select-trigger inline-flex items-center justify-between gap-3 text-left",
          "data-[state=open]:border-ring data-[state=open]:ring-2 data-[state=open]:ring-ring/20",
          "disabled:cursor-not-allowed disabled:opacity-50"
        )}
      >
        <span className="min-w-0 flex-1 truncate"><Select.Value placeholder="Select an option" /></span>
        <Select.Icon asChild><ChevronDown aria-hidden="true" size={16} className="erp-select-chevron shrink-0 text-muted-foreground" /></Select.Icon>
      </Select.Trigger>

      <Select.Portal>
        <Select.Content position="popper" sideOffset={7} collisionPadding={12} className="erp-select-menu z-[70] overflow-hidden rounded-control border border-border bg-popover text-popover-foreground shadow-raised">
          <Select.ScrollUpButton className="flex h-6 items-center justify-center border-b border-border bg-popover text-muted-foreground"><ChevronUp size={15} aria-hidden="true" /></Select.ScrollUpButton>
          <Select.Viewport className="p-1.5">
            {options.length ? options.map((option) => (
              <Select.Item
                value={encode(option.props.value)}
                disabled={option.props.disabled}
                key={encode(option.props.value)}
                className="relative flex min-h-10 cursor-pointer select-none items-center rounded-[8px] py-2 pl-3 pr-9 text-sm leading-snug outline-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50 data-[highlighted]:bg-muted data-[state=checked]:font-semibold"
              >
                <Select.ItemText>{option.props.children}</Select.ItemText>
                <Select.ItemIndicator className="absolute right-3 inline-flex items-center text-ring"><Check aria-hidden="true" size={16} strokeWidth={2.5} /></Select.ItemIndicator>
              </Select.Item>
            )) : <p className="px-3 py-2 text-sm text-muted-foreground">No options available.</p>}
          </Select.Viewport>
          <Select.ScrollDownButton className="flex h-6 items-center justify-center border-t border-border bg-popover text-muted-foreground"><ChevronDown size={15} aria-hidden="true" /></Select.ScrollDownButton>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
});

export function FormSelect({ control, name, ...props }) {
  const { field } = useController({ control, name });
  return <SelectControl {...props} ref={field.ref} onBlur={field.onBlur} value={field.value} onValueChange={field.onChange} />;
}
