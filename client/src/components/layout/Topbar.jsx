import * as Dropdown from "@radix-ui/react-dropdown-menu";
import { Bell, ChevronDown, ChevronRight, LogOut, Menu, Moon, Search, Sun, UserRound } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "../../features/auth/AuthProvider.jsx";
import { destinations } from "../../routes/navigation.js";
import { useTheme } from "../../store/ThemeProvider.jsx";
import { cn } from "../../lib/cn.js";
import { dropdownClass, menuItemClass } from "../ui/Records.jsx";
import { Avatar, Button } from "../ui/primitives.jsx";

const menu = cn(dropdownClass, "min-w-56");

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const Icon = theme === "dark" ? Sun : Moon;

  return <Button size="icon" variant="ghost" aria-label={theme === "dark" ? "Use light theme" : "Use dark theme"} onClick={toggle}><Icon size={18} aria-hidden="true" /></Button>;
}

export default function Topbar({ onOpenNav, onOpenSearch }) {
  const { pathname } = useLocation();
  const { user, signOut } = useAuth();
  const rootPath = `/${pathname.split("/")[1] ?? ""}`;
  const current = destinations.find((entry) => entry.path === rootPath);
  const section = pathname === "/admissions/new" ? "New admission"
    : /^\/students\/[a-f0-9]{24}\/edit$/i.test(pathname) ? "Edit profile"
      : /^\/students\/[a-f0-9]{24}$/i.test(pathname) ? "Student profile" : null;

  async function logout() {
    try {
      await signOut();
    } catch {
      toast.error("Signed out on this page. The server could not clear your session.");
    }
  }

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-1 border-b border-border bg-background/95 px-2 backdrop-blur-xl sm:gap-2 sm:px-5 lg:gap-3">
      <Button variant="ghost" size="icon" className="md:hidden" aria-label="Open navigation" onClick={onOpenNav}><Menu size={20} aria-hidden="true" /></Button>
      <nav aria-label="Breadcrumb" className="mr-auto flex min-w-0 items-center gap-2 text-sm">
        {section && current && (
          <>
            <Link to={current.path} className="hidden truncate rounded-sm text-muted-foreground hover:text-foreground lg:block">{current.label}</Link>
            <ChevronRight aria-hidden="true" size={14} className="hidden shrink-0 text-muted-foreground lg:block" />
          </>
        )}
        <span aria-current="page" className="truncate font-semibold">{section ?? current?.label ?? "Workspace"}</span>
      </nav>

      <Button className="gap-2 max-md:size-10 max-md:p-0" aria-label="Search CampusFlow" onClick={onOpenSearch}>
        <Search size={17} aria-hidden="true" />
        <span className="hidden md:inline">Search</span>
        <kbd className="hidden rounded border border-border px-1.5 py-0.5 text-xs text-muted-foreground xl:inline">⌘ / Ctrl K</kbd>
      </Button>

      <ThemeToggle />

      <Dropdown.Root>
        <Dropdown.Trigger asChild><Button size="icon" variant="ghost" aria-label="Notifications"><Bell size={18} aria-hidden="true" /></Button></Dropdown.Trigger>
        <Dropdown.Portal>
          <Dropdown.Content sideOffset={10} align="end" className={menu}>
            <Dropdown.Label className="px-3 pt-2 text-sm font-bold">Notifications</Dropdown.Label>
            <div className="m-1.5 flex items-center gap-2 rounded-control bg-muted px-3 py-3 text-sm text-muted-foreground"><Bell size={15} aria-hidden="true" />No unread notifications.</div>
          </Dropdown.Content>
        </Dropdown.Portal>
      </Dropdown.Root>

      <Dropdown.Root>
        <Dropdown.Trigger asChild>
          <Button variant="ghost" aria-label="Account menu" className="px-1.5">
            <Avatar name={user.name} />
            <ChevronDown size={14} aria-hidden="true" className="hidden sm:block" />
          </Button>
        </Dropdown.Trigger>
        <Dropdown.Portal>
          <Dropdown.Content sideOffset={10} align="end" className={menu}>
            <Dropdown.Label className="m-1 flex items-center gap-3 rounded-control bg-muted px-3 py-2.5">
              <Avatar name={user.name} />
              <div className="min-w-0">
                <p className="truncate text-sm font-bold">{user.name}</p>
                <p className="text-xs capitalize text-muted-foreground">{user.role}</p>
              </div>
            </Dropdown.Label>
            <Dropdown.Separator className="my-1 h-px bg-border" />
            <Dropdown.Item asChild className={menuItemClass}><Link to="/profile"><UserRound size={16} />My profile</Link></Dropdown.Item>
            <Dropdown.Item className={menuItemClass} onSelect={logout}><LogOut size={16} />Sign out</Dropdown.Item>
          </Dropdown.Content>
        </Dropdown.Portal>
      </Dropdown.Root>
    </header>
  );
}
