import { BrowserRouter, Link, Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import AppShell from "../components/layout/AppShell.jsx";
import { ThemeToggle } from "../components/layout/Topbar.jsx";
import { Avatar, Button, Card, Skeleton } from "../components/ui/primitives.jsx";
import { useAuth } from "../features/auth/AuthProvider.jsx";
import { lazy, Suspense } from "react";
import LoginPage from "../pages/LoginPage.jsx";
import { destinations } from "./navigation.js";

const DashboardPage = lazy(() => import("../features/analytics/DashboardPage.jsx"));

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
    const validPath = typeof path === "string" && path.startsWith("/") && !path.startsWith("//") && !path.includes("\\") && path !== "/login";
    return <Navigate to={validPath ? { pathname: path, search: from.search, hash: from.hash } : "/"} replace />;
  }

  return (
    <>
      <div className="absolute right-4 top-4 z-10"><ThemeToggle /></div>
      <LoginPage onSignIn={signIn} />
    </>
  );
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
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginRoute />} />
        <Route element={<RequireAuth />}>
          <Route element={<AppShell />}>
            <Route index element={<Suspense fallback={<WorkspaceSkeleton />}><DashboardPage /></Suspense>} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/forbidden" element={<WorkspaceNotice title="Access denied" message="Your role does not have access to this page." />} />
            {destinations.filter(({ path }) => path !== "/" && path !== "/profile").map((destination) => (
              <Route key={destination.path} element={<RequireAuth roles={destination.roles} />}>
                <Route
                  path={`${destination.path}/*`}
                  element={<WorkspaceNotice title={destination.label} message="This module will be available in a later phase." />}
                />
              </Route>
            ))}
            <Route path="*" element={<WorkspaceNotice title="Page not found" message="Check the address or return to your workspace." />} />
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
