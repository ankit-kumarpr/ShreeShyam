import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import type { PermissionKey, UserType } from '../../types/auth';

interface ProtectedRouteProps {
  children: React.ReactNode;
  /** If set, user must have this userType */
  role?: UserType;
  /** If set, user must have at least one of these permissions */
  permissions?: PermissionKey[];
  /** Where to redirect on permission denied (default: /unauthorized) */
  redirectTo?: string;
}

/**
 * Shows a spinner while session is being restored.
 * Redirects to /login if not authenticated.
 * Redirects to /unauthorized if role or permission check fails.
 */
export default function ProtectedRoute({
  children,
  role,
  permissions,
  redirectTo = '/unauthorized',
}: ProtectedRouteProps) {
  const { isAuthenticated, isLoading, user, hasAnyPermission, isSuperAdmin } = useAuth();
  const location = useLocation();

  // Session restore in progress — show spinner, don't redirect yet
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-mainbg">
        <div className="w-8 h-8 border-2 border-primary-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // Not logged in → go to login, remember where they were
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Role check (ADMIN / EMPLOYEE)
  if (role && user?.userType !== role) {
    return <Navigate to={redirectTo} replace />;
  }

  // Permission check — super admin always passes
  if (permissions && permissions.length > 0 && !isSuperAdmin) {
    if (!hasAnyPermission(permissions)) {
      return <Navigate to={redirectTo} replace />;
    }
  }

  return <>{children}</>;
}
