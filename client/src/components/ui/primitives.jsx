import { forwardRef } from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva } from "class-variance-authority";
import { cn } from "../../lib/cn.js";

const button = cva("inline-flex min-h-10 items-center justify-center gap-2 rounded-control px-3 text-sm font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50", {
  variants: {
    variant: {
      primary: "bg-brand text-primary-foreground",
      outline: "border border-border bg-card hover:bg-muted",
      ghost: "hover:bg-muted"
    },
    size: { default: "", icon: "size-10 shrink-0 p-0" }
  },
  defaultVariants: { variant: "outline", size: "default" }
});

export const Button = forwardRef(function Button({ asChild, variant, size, className, type = "button", ...props }, ref) {
  const Component = asChild ? Slot : "button";
  return <Component ref={ref} {...(!asChild && { type })} className={cn(button({ variant, size }), className)} {...props} />;
});

export function Card({ className, ...props }) {
  return <div className={cn("rounded-card border border-border bg-card shadow-card", className)} {...props} />;
}

export function Skeleton({ className }) {
  return <div aria-hidden="true" className={cn("rounded-control bg-muted motion-safe:animate-pulse", className)} />;
}

export function Avatar({ name }) {
  const initials = name?.trim().split(/\s+/).slice(0, 2).map((word) => word[0]).join("").toUpperCase();
  return <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-brand text-xs font-bold text-white">{initials}</span>;
}
