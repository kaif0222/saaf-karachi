import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { PageSpinner } from "./PageSpinner";

/** Sends signed-out visitors to Login, then back to where they were going. */
export function RequireAuth({ children, reason }: { children: ReactNode; reason?: string }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <PageSpinner />;
  if (!user) {
    const q = new URLSearchParams({ next: location.pathname });
    if (reason) q.set("why", reason);
    return <Navigate to={`/login?${q.toString()}`} replace />;
  }
  return <>{children}</>;
}
