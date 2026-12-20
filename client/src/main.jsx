import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "framer-motion";
import { Toaster } from "sonner";
import ErrorBoundary from "./components/ui/ErrorBoundary.jsx";
import { AuthProvider } from "./features/auth/AuthProvider.jsx";
import { queryClient } from "./lib/query.js";
import AppRoutes from "./routes/AppRoutes.jsx";
import { ThemeProvider, useTheme } from "./store/ThemeProvider.jsx";
import "./index.css";

function Root() {
  const { theme } = useTheme();
  return (
    <>
      <AppRoutes />
      <Toaster theme={theme} position="top-right" richColors closeButton />
    </>
  );
}

document.title = import.meta.env.VITE_APP_NAME || "CampusFlow";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <ErrorBoundary>
      <ThemeProvider>
        <MotionConfig reducedMotion="user">
          <QueryClientProvider client={queryClient}>
            <AuthProvider><Root /></AuthProvider>
          </QueryClientProvider>
        </MotionConfig>
      </ThemeProvider>
    </ErrorBoundary>
  </StrictMode>
);
