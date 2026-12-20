import { BrowserRouter, Link, Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import AppShell from "../components/layout/AppShell.jsx";
import { ThemeToggle } from "../components/layout/Topbar.jsx";
import { Avatar, Button, Card, Skeleton } from "../components/ui/primitives.jsx";
import { useAuth } from "../features/auth/AuthProvider.jsx";
import { lazy, Suspense } from "react";
import LoginPage from "../pages/LoginPage.jsx";

const DashboardPage = lazy(() => import("../features/analytics/DashboardPage.jsx"));
const StudentsPage = lazy(() => import("../features/students/StudentsPage.jsx"));
const StudentProfile = lazy(() => import("../features/students/StudentProfile.jsx"));
const AdmissionForm = lazy(() => import("../features/students/AdmissionForm.jsx"));
const AttendancePage = lazy(() => import("../features/attendance/AttendancePage.jsx"));
const ResultsPage = lazy(() => import("../features/results/ResultsPage.jsx"));
const UsersPage = lazy(() => import("../features/users/UsersPage.jsx"));
const ReportsPage = lazy(() => import("../features/reports/ReportsPage.jsx"));
const FeesPage = lazy(() => import("../features/fees/FeesPage.jsx"));
const CatalogPage = lazy(() => import("../features/academics/CatalogPage.jsx"));

function load(element) {
  return <Suspense fallback={<WorkspaceSkeleton />}>{element}</Suspense>;
}

function isWorkspacePath(path) {
  return typeof path === "string" && path.length <= 256 && /^\/(?:[a-zA-Z0-9-]+\/)*[a-zA-Z0-9-]*$/.test(path);
}

function WorkspaceSkeleton() {
  return (
    <div role="status" aria-label="Loading CampusFlow" className="mx-auto max-w-6xl space-y-6 px-5 py-14">
      <Skeleton className="h-10 w-52" />
      <Skeleton className="h-4 w-72 max-w-full" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-28" />)}
      </div>
    </div>
  );
}

function RequireAuth({ roles }) {
  const { user, ready } = useAuth();
  const location = useLocation();

  if (!ready) return <WorkspaceSkeleton />;
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/forbidden" replace />;
  return <Outlet />;
}

function LoginRoute() {
  const { user, ready, signIn } = useAuth();
  const { state } = useLocation();

  if (!ready) return <WorkspaceSkeleton />;
  if (user) {
    const from = state?.from;
    const path = from?.pathname;
    const validPath = isWorkspacePath(path) && path !== "/login";
    return <Navigate to={validPath ? { pathname: path, search: from.search, hash: from.hash } : "/"} replace />;
  }

  return (
    <>
      <div className="absolute right-4 top-4 z-10"><ThemeToggle /></div>
      <LoginPage onSignIn={signIn} />
    </>
  );
}

function AccountProfile() {
  const { user } = useAuth();
  return user.role === "student" ? load(<StudentProfile />) : <Profile />;
}

function Profile() {
  const { user } = useAuth();

  return (
    <>
      <h1 className="text-3xl font-extrabold">My profile</h1>
      <Card className="mt-6 max-w-xl p-6">
        <div className="flex items-center gap-3">
          <Avatar name={user.name} />
          <div>
            <p className="font-semibold">{user.name}</p>
            <p className="break-all text-sm text-muted-foreground">{user.email}</p>
          </div>
        </div>
        <dl className="mt-5 border-t border-border pt-4 text-sm">
          <div className="flex items-center justify-between gap-2">
            <dt className="text-muted-foreground">Role</dt>
            <dd className="capitalize">{user.role}</dd>
          </div>
        </dl>
      </Card>
    </>
  );
}

function WorkspaceNotice({ title, message }) {
  return (
    <Card className="max-w-xl p-6">
      <h1 className="text-2xl font-extrabold">{title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{message}</p>
      <Button asChild className="mt-4"><Link to="/">Back to workspace</Link></Button>
    </Card>
  );
}

export default function AppRoutes() {
  if (!isWorkspacePath(window.location.pathname)) {
    return <main className="mx-auto max-w-xl p-6"><Card className="p-6">
      <h1 className="text-2xl font-extrabold">Page not found</h1>
      <Button asChild className="mt-4"><a href="/">Back to workspace</a></Button>
    </Card></main>;
  }
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginRoute />} />
        <Route element={<RequireAuth />}>
          <Route element={<AppShell />}>
            <Route index element={<Suspense fallback={<WorkspaceSkeleton />}><DashboardPage /></Suspense>} />
            <Route path="/profile" element={<AccountProfile />} />
            <Route path="/attendance" element={load(<AttendancePage />)} />
            <Route element={<RequireAuth roles={["admin", "student"]} />}>
              <Route path="/fees" element={load(<FeesPage />)} />
            </Route>
            <Route element={<RequireAuth roles={["admin", "faculty"]} />}>
              <Route path="/students" element={load(<StudentsPage />)} />
              <Route path="/students/:id" element={load(<StudentProfile />)} />
              <Route path="/courses" element={load(<CatalogPage />)} />
            </Route>
            <Route element={<RequireAuth roles={["admin"]} />}>
              <Route path="/students/:id/edit" element={load(<StudentProfile edit />)} />
              <Route path="/admissions" element={load(<StudentsPage key="admissions" admissions />)} />
              <Route path="/admissions/new" element={load(<AdmissionForm />)} />
              <Route path="/users" element={load(<UsersPage />)} />
              <Route path="/faculty" element={load(<CatalogPage key="faculty" faculty />)} />
            </Route>
            <Route path="/forbidden" element={<WorkspaceNotice title="Access denied" message="Your role does not have access to this page." />} />
            <Route path="/results" element={load(<ResultsPage />)} />
            <Route path="/reports" element={load(<ReportsPage />)} />
            <Route path="*" element={<WorkspaceNotice title="Page not found" message="Check the address or return to your workspace." />} />
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
