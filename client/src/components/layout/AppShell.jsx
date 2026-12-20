import * as Tooltip from "@radix-ui/react-tooltip";
import { motion, useReducedMotion } from "framer-motion";
import { useEffect, useLayoutEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../../features/auth/AuthProvider.jsx";
import { cn } from "../../lib/cn.js";
import { destinationsFor } from "../../routes/navigation.js";
import CommandPalette from "./CommandPalette.jsx";
import Sidebar from "./Sidebar.jsx";
import Topbar from "./Topbar.jsx";

const mobileRoutes = new Set(["/", "/attendance", "/fees", "/results", "/profile"]);

function StudentMobileNav() {
  return (
    <nav aria-label="Student navigation" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-border bg-card/95 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden">
      {destinationsFor("student").filter(({ path }) => mobileRoutes.has(path)).map(({ path, label, icon: Icon }) => (
        <NavLink key={path} end={path === "/"} to={path} className={({ isActive }) => cn(
          "flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-control px-1 text-[10px] font-semibold text-muted-foreground",
          isActive && "bg-muted text-foreground"
        )}>
          <Icon aria-hidden="true" size={18} />
          <span className="max-w-full truncate">{path === "/profile" ? "Profile" : label}</span>
        </NavLink>
      ))}
    </nav>
  );
}

export default function AppShell() {
  const { user } = useAuth();
  const location = useLocation();
  const reducedMotion = useReducedMotion();
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [command, setCommand] = useState(false);

  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [location.pathname]);

  useEffect(() => {
    const desktop = matchMedia("(min-width: 768px)");
    function closeDrawer(event) {
      if (event.matches) setDrawer(false);
    }
    desktop.addEventListener("change", closeDrawer);
    return () => desktop.removeEventListener("change", closeDrawer);
  }, []);

  useEffect(() => {
    function shortcut(event) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setDrawer(false);
        setCommand((open) => !open);
      }
    }
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, []);

  return (
    <Tooltip.Provider delayDuration={180}>
      <a href="#workspace-content" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-2 focus:z-[60] focus:rounded-control focus:bg-card focus:p-3">Skip to content</a>
      <div className="flex min-h-dvh">
        <Sidebar role={user.role} collapsed={collapsed} setCollapsed={setCollapsed} open={drawer} setOpen={setDrawer} />
        <div className="min-w-0 flex-1">
          <Topbar onOpenNav={() => setDrawer(true)} onOpenSearch={() => setCommand(true)} />
          <motion.main
            key={location.pathname}
            id="workspace-content"
            tabIndex={-1}
            initial={reducedMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.2 }}
            className={cn("mx-auto max-w-screen-2xl px-4 py-5 outline-none sm:px-6 sm:py-7 lg:px-9", user.role === "student" && "pb-24 md:pb-8")}
          >
            <Outlet />
          </motion.main>
        </div>
        {user.role === "student" && <StudentMobileNav />}
      </div>
      <CommandPalette open={command} onOpenChange={setCommand} user={user} />
    </Tooltip.Provider>
  );
}
