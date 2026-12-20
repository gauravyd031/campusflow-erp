import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Command } from "cmdk";
import { Clock3, Moon, Search, UserRound } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { api } from "../../lib/api.js";
import { destinationsFor } from "../../routes/navigation.js";
import { useTheme } from "../../store/ThemeProvider.jsx";

const recentKey = (user) => `campusflow-recent:${user.id}`;

function getRecent(user) {
  try {
    const entries = JSON.parse(sessionStorage.getItem(recentKey(user)) ?? "[]");
    return Array.isArray(entries) ? entries.filter((entry) => typeof entry === "string").slice(0, 4) : [];
  } catch {
    return [];
  }
}

function useDebouncedSearch(value) {
  const [search, setSearch] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSearch(value), 250);
    return () => clearTimeout(timer);
  }, [value]);
  return search;
}

export default function CommandPalette({ open, onOpenChange, user }) {
  const navigate = useNavigate();
  const { toggle } = useTheme();
  const [value, setValue] = useState("");
  const current = value.trim().slice(0, 80);
  const search = useDebouncedSearch(current);
  const lookup = useQuery({
    queryKey: ["command-students", user.id, search],
    enabled: open && user.role !== "student" && search.length >= 2,
    queryFn: async ({ signal }) => {
      const response = await api.get("/students", { signal, params: { search, limit: 6 } });
      return response.data.data.items;
    }
  });

  const pages = destinationsFor(user.role).filter((item) => item.label.toLowerCase().includes(current.toLowerCase()));
  const students = current === search && search.length >= 2 ? lookup.data ?? [] : [];
  const recent = current ? [] : getRecent(user);

  function select(action) {
    if (current) {
      try {
        sessionStorage.setItem(recentKey(user), JSON.stringify([current, ...getRecent(user).filter((entry) => entry !== current)].slice(0, 4)));
      } catch {}
    }
    onOpenChange(false);
    setValue("");
    action();
  }

  return (
    <Command.Dialog
      open={open}
      onOpenChange={onOpenChange}
      label="Search CampusFlow"
      title="Search CampusFlow"
      description="Find pages, students and actions."
      shouldFilter={false}
      overlayClassName="fixed inset-0 z-50 bg-black/45 backdrop-blur-sm"
      contentClassName="fixed inset-x-4 top-[12vh] z-50 mx-auto max-w-xl overflow-hidden rounded-card border border-border bg-card/95 shadow-raised backdrop-blur-xl motion-safe:animate-[palette-in_170ms_ease-out]"
    >
      <div className="flex items-center gap-3 border-b border-border px-4">
        <Search aria-hidden="true" className="text-muted-foreground" size={18} />
        <Command.Input value={value} onValueChange={setValue} maxLength={80} placeholder="Search pages, students or actions…" className="h-14 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
        <kbd aria-hidden="true" className="rounded border border-border px-1.5 text-xs text-muted-foreground">Esc</kbd>
      </div>
      <Command.List className="command-list max-h-[52vh] overflow-y-auto p-2">
        <Command.Empty className="px-3 py-6 text-center text-sm text-muted-foreground">
          {lookup.isFetching && current === search ? "Searching students…" : lookup.isError && current === search ? "Student search is unavailable." : "No matching results."}
        </Command.Empty>
        {recent.length > 0 && <Command.Group heading="Recent searches">{recent.map((item) => (
          <Command.Item key={item} value={`recent-${item}`} onSelect={() => setValue(item)}><Clock3 size={16} />{item}</Command.Item>
        ))}</Command.Group>}
        {pages.length > 0 && <Command.Group heading="Pages">{pages.map(({ path, label, icon: Icon }) => (
          <Command.Item key={path} value={`page-${path}`} onSelect={() => select(() => navigate(path))}><Icon size={16} />{label}</Command.Item>
        ))}</Command.Group>}
        {students.length > 0 && <Command.Group heading="Students">{students.map((student) => (
          <Command.Item key={student.id} value={`student-${student.id}`} onSelect={() => select(() => navigate(`/students/${student.id}`))}>
            <UserRound size={16} />
            <span>{student.user?.name ?? student.enrollmentNo}</span>
            <span className="ml-auto text-xs text-muted-foreground">{student.enrollmentNo}</span>
          </Command.Item>
        ))}</Command.Group>}
        {(!current || "toggle color theme light dark".includes(current.toLowerCase())) && (
          <Command.Group heading="Actions"><Command.Item value="toggle-theme" onSelect={() => select(toggle)}><Moon size={16} />Toggle color theme</Command.Item></Command.Group>
        )}
      </Command.List>
    </Command.Dialog>
  );
}
