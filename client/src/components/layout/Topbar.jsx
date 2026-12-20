import * as Dropdown from "@radix-ui/react-dropdown-menu";
import { Bell, ChevronDown, ChevronRight, LogOut, Menu, Moon, Search, Sun, UserRound } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "../../features/auth/AuthProvider.jsx";
import { destinations } from "../../routes/navigation.js";
import { useTheme } from "../../store/ThemeProvider.jsx";
import { Avatar, Button } from "../ui/primitives.jsx";

const menu = "z-40 min-w-56 rounded-card border border-border bg-card/95 p-1.5 shadow-raised backdrop-blur-xl";
const item = "flex min-h-10 cursor-pointer select-none items-center gap-2 rounded-control px-3 text-sm outline-none data-[highlighted]:bg-muted";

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

  async function logout() {
    try {
      await signOut();
    } catch {
      toast.error("Signed out on this page. The server could not clear your session.");
    }
  }

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-border bg-background/90 px-3 backdrop-blur-xl sm:gap-3 sm:px-6">
      <Button variant="ghost" size="icon" className="md:hidden" aria-label="Open navigation" onClick={onOpenNav}><Menu size={20} aria-hidden="true" /></Button>
      <nav aria-label="Breadcrumb" className="mr-auto flex min-w-0 items-center gap-2 text-sm">
        {pathname !== "/" && <Link to="/" className="hidden text-muted-foreground hover:text-foreground sm:block">Workspace</Link>}
        {pathname !== "/" && <ChevronRight aria-hidden="true" size={14} className="hidden shrink-0 text-muted-foreground sm:block" />}
        <span aria-current="page" className="truncate font-semibold">{current?.label ?? "Workspace"}</span>
      </nav>

      <Button className="gap-2 max-sm:size-10 max-sm:p-0" aria-label="Search CampusFlow" onClick={onOpenSearch}>
        <Search size={17} aria-hidden="true" />
        <span className="hidden sm:inline">Search</span>
        <kbd className="hidden rounded border border-border px-1.5 py-0.5 text-xs text-muted-foreground lg:inline">⌘ / Ctrl K</kbd>
      </Button>

      <ThemeToggle />

      <Dropdown.Root>
        <Dropdown.Trigger asChild><Button size="icon" variant="ghost" aria-label="Notifications"><Bell size={18} aria-hidden="true" /></Button></Dropdown.Trigger>
        <Dropdown.Portal>
          <Dropdown.Content sideOffset={10} align="end" className={menu}>
            <Dropdown.Label className="px-3 pt-2 text-sm font-bold">Notifications</Dropdown.Label>
            <p className="px-3 pb-3 pt-1 text-sm text-muted-foreground">No unread notifications.</p>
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
            <Dropdown.Label className="px-3 py-2">
              <p className="text-sm font-bold">{user.name}</p>
              <p className="text-xs capitalize text-muted-foreground">{user.role}</p>
            </Dropdown.Label>
            <Dropdown.Separator className="my-1 h-px bg-border" />
            <Dropdown.Item asChild className={item}><Link to="/profile"><UserRound size={16} />My profile</Link></Dropdown.Item>
            <Dropdown.Item className={item} onSelect={logout}><LogOut size={16} />Sign out</Dropdown.Item>
          </Dropdown.Content>
        </Dropdown.Portal>
      </Dropdown.Root>
    </header>
  );
}
