import { BookOpen, CalendarCheck, ChartNoAxesCombined, ClipboardList, FileBarChart, GraduationCap, LayoutDashboard, ShieldCheck, UserRound, Users, Wallet } from "lucide-react";

const everyone = ["admin", "faculty", "student"];

export const destinations = [
  { path: "/", label: "Dashboard", icon: LayoutDashboard, group: "Workspace", roles: everyone },
  { path: "/students", label: "Students", icon: Users, group: "Academics", roles: ["admin", "faculty"] },
  { path: "/admissions", label: "Admissions", icon: ClipboardList, group: "Academics", roles: ["admin"] },
  { path: "/faculty", label: "Faculty", icon: GraduationCap, group: "Academics", roles: ["admin"] },
  { path: "/courses", label: "Courses", icon: BookOpen, group: "Academics", roles: ["admin", "faculty"] },
  { path: "/attendance", label: "Attendance", icon: CalendarCheck, group: "Academics", roles: everyone },
  { path: "/fees", label: "Fees", icon: Wallet, group: "Records", roles: ["admin", "student"] },
  { path: "/results", label: "Results", icon: ChartNoAxesCombined, group: "Records", roles: everyone },
  { path: "/reports", label: "Reports", icon: FileBarChart, group: "Records", roles: everyone },
  { path: "/users", label: "User accounts", icon: ShieldCheck, group: "Account", roles: ["admin"] },
  { path: "/profile", label: "My profile", icon: UserRound, group: "Account", roles: everyone }
];

export const destinationsFor = (role) => destinations.filter((item) => item.roles.includes(role));
