import { Navigate, Outlet } from "react-router";
import { getHomePathForRole, type UserRole } from "../../../../shared/roles";
import { useAuth } from "../hooks/useAuth";

export function ProtectedRoute({ allowedRole }: { allowedRole: UserRole }) {
  const { status, user } = useAuth();

  if (status === "loading") {
    return null;
  }

  if (status === "unauthenticated" || !user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role !== allowedRole) {
    return <Navigate to={getHomePathForRole(user.role)} replace />;
  }

  return <Outlet />;
}

export function PublicOnlyRoute() {
  const { status, user } = useAuth();

  if (status === "loading") {
    return null;
  }

  if (status === "authenticated" && user) {
    return <Navigate to={getHomePathForRole(user.role)} replace />;
  }

  return <Outlet />;
}

export function RootRedirect() {
  const { status, user } = useAuth();

  if (status === "loading") {
    return null;
  }

  if (status === "authenticated" && user) {
    return <Navigate to={getHomePathForRole(user.role)} replace />;
  }

  return <Navigate to="/login" replace />;
}
