import * as Dialog from "@radix-ui/react-dialog";
import * as Tooltip from "@radix-ui/react-tooltip";
import { GraduationCap, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { NavLink } from "react-router-dom";
import { destinationsFor } from "../../routes/navigation.js";
import { cn } from "../../lib/cn.js";
import { Button } from "../ui/primitives.jsx";

function SidebarLinks({ role, collapsed, onNavigate }) {
  const links = destinationsFor(role);
  const groups = [...new Set(links.map((item) => item.group))];

  return (
    <nav aria-label="Main navigation" className="space-y-5 overflow-y-auto p-3">
      {groups.map((group) => (
        <div key={group} className="space-y-1">
          <p className={cn("px-3 pb-1 text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground", collapsed && "sr-only")}>{group}</p>
          {links.filter((item) => item.group === group).map(({ path, label, icon: Icon }) => {
            const link = (
              <NavLink
                end={path === "/"}
                to={path}
                aria-label={collapsed ? label : undefined}
                onClick={onNavigate}
                className={({ isActive }) => cn(
                  "relative flex min-h-11 items-center gap-3 rounded-control px-3 text-sm font-semibold hover:bg-muted",
                  collapsed && "justify-center px-2",
                  isActive && "bg-brand text-primary-foreground shadow-card ring-1 ring-inset ring-white/15 hover:bg-brand"
                )}
              >
                <Icon aria-hidden="true" size={18} className="shrink-0" />
                {!collapsed && <span className="truncate">{label}</span>}
              </NavLink>
            );

            return collapsed ? (
              <Tooltip.Root key={path}>
                <Tooltip.Trigger asChild>{link}</Tooltip.Trigger>
                <Tooltip.Portal>
                  <Tooltip.Content side="right" sideOffset={10} className="z-50 rounded-lg border border-border bg-card px-3 py-2 text-sm shadow-card">{label}</Tooltip.Content>
                </Tooltip.Portal>
              </Tooltip.Root>
            ) : <div key={path}>{link}</div>;
          })}
        </div>
      ))}
    </nav>
  );
}

function Brand({ collapsed }) {
  return (
    <div className="flex items-center gap-3 overflow-hidden whitespace-nowrap">
      <span className="grid size-10 shrink-0 place-items-center rounded-control bg-brand text-primary-foreground">
        <GraduationCap aria-hidden="true" size={21} />
      </span>
      {!collapsed && <span className="font-heading text-lg font-extrabold">CampusFlow</span>}
    </div>
  );
}

export default function Sidebar({ role, collapsed, setCollapsed, open, setOpen }) {
  const reducedMotion = useReducedMotion();
  const CollapseIcon = collapsed ? PanelLeftOpen : PanelLeftClose;

  return (
    <>
      <motion.aside
        initial={false}
        animate={{ width: collapsed ? 76 : 246 }}
        transition={{ duration: reducedMotion ? 0 : 0.2 }}
        className="sticky top-0 hidden h-dvh shrink-0 flex-col overflow-hidden border-r border-border bg-card md:flex"
      >
        <header className="px-[18px] pb-3 pt-5"><Brand collapsed={collapsed} /></header>
        <SidebarLinks role={role} collapsed={collapsed} />
        <div className="mt-auto p-3">
          <Button variant="ghost" className="w-full" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} onClick={() => setCollapsed(!collapsed)}>
            <CollapseIcon aria-hidden="true" size={18} />
            {!collapsed && "Collapse"}
          </Button>
        </div>
      </motion.aside>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-black/45 backdrop-blur-sm md:hidden" />
          <Dialog.Content className="fixed inset-y-0 left-0 z-50 flex w-[min(85vw,19rem)] flex-col border-r border-border bg-card shadow-raised motion-safe:animate-[drawer-in_180ms_ease-out] md:hidden">
            <Dialog.Title className="sr-only">Main navigation</Dialog.Title>
            <Dialog.Description className="sr-only">Navigate the CampusFlow workspace.</Dialog.Description>
            <div className="flex items-center justify-between p-4">
              <Brand />
              <Dialog.Close asChild><Button size="icon" variant="ghost" aria-label="Close navigation"><X size={19} /></Button></Dialog.Close>
            </div>
            <SidebarLinks role={role} onNavigate={() => setOpen(false)} />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
