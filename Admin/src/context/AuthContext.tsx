import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { AuthUser, PermissionKey } from '../types/auth';
import {
  apiLogin,
  apiLogout,
  apiGetMe,
  apiRefreshToken,
  getAccessToken,
  setAccessToken,
} from '../services/authService';

// ── Context shape ─────────────────────────────────────────────────────────────

interface AuthContextType {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;                 // true during initial session restore
  isAdmin: boolean;
  isEmployee: boolean;
  isSuperAdmin: boolean;
  // permission helpers
  hasPermission: (key: PermissionKey) => boolean;
  hasAnyPermission: (keys: PermissionKey[]) => boolean;
  hasAllPermissions: (keys: PermissionKey[]) => boolean;
  // actions
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  updateUser: (user: AuthUser) => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

// ── user persistence (sessionStorage) ────────────────────────────────────────

const USER_KEY = 'ge_auth_user';

function saveUser(u: AuthUser) {
  sessionStorage.setItem(USER_KEY, JSON.stringify(u));
}
function clearUser() {
  sessionStorage.removeItem(USER_KEY);
  sessionStorage.removeItem('ge_access_token');
}
function loadCachedUser(): AuthUser | null {
  try {
    const s = sessionStorage.getItem(USER_KEY);
    return s ? (JSON.parse(s) as AuthUser) : null;
  } catch { return null; }
}

// ── Provider ──────────────────────────────────────────────────────────────────

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);  // start true → restore session

  // ── On mount: restore session ──────────────────────────────────────────────
  useEffect(() => {
    const restore = async () => {
      const cached = loadCachedUser();
      const token  = getAccessToken();

      if (cached && token) {
        // Quick optimistic restore — verify silently in background
        setUser(cached);
        setIsLoading(false);

        // Verify token is still valid
        const fresh = await apiGetMe(token);
        if (fresh) {
          setUser(fresh);
          saveUser(fresh);
        } else {
          // Token dead → try refresh
          await tryRefresh();
        }
      } else if (token) {
        // Token in storage but no user cache → fetch
        const fresh = await apiGetMe(token);
        if (fresh) {
          setUser(fresh);
          saveUser(fresh);
        } else {
          await tryRefresh();
        }
        setIsLoading(false);
      } else {
        // No token → try refresh cookie
        await tryRefresh();
        setIsLoading(false);
      }
    };

    restore();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tryRefresh = async () => {
    const refreshRes = await apiRefreshToken();
    if (refreshRes.success && refreshRes.data?.accessToken) {
      setAccessToken(refreshRes.data.accessToken);
      const me = await apiGetMe(refreshRes.data.accessToken);
      if (me) {
        setUser(me);
        saveUser(me);
      } else {
        clearUser();
        setUser(null);
      }
    } else {
      clearUser();
      setUser(null);
    }
    setIsLoading(false);
  };

  // ── login ─────────────────────────────────────────────────────────────────
  const login = useCallback(async (
    email: string,
    password: string,
  ): Promise<{ success: boolean; error?: string }> => {
    const res = await apiLogin(email, password);
    if (!res.success || !res.data) {
      return { success: false, error: res.message || 'Invalid email or password.' };
    }

    setAccessToken(res.data.accessToken);
    setUser(res.data.user);
    saveUser(res.data.user);
    return { success: true };
  }, []);

  // ── logout ────────────────────────────────────────────────────────────────
  const logout = useCallback(async () => {
    const token = getAccessToken();
    if (token) await apiLogout(token);
    setAccessToken(null);
    clearUser();
    setUser(null);
  }, []);

  const updateUser = useCallback((next: AuthUser) => {
    setUser(next);
    saveUser(next);
  }, []);

  // ── permission helpers ────────────────────────────────────────────────────
  const hasPermission = useCallback(
    (key: PermissionKey) => {
      if (!user) return false;
      if (user.isSuperAdmin) return true;
      return user.permissions.includes(key);
    },
    [user],
  );

  const hasAnyPermission = useCallback(
    (keys: PermissionKey[]) => {
      if (!user) return false;
      if (user.isSuperAdmin) return true;
      return keys.some((k) => user.permissions.includes(k));
    },
    [user],
  );

  const hasAllPermissions = useCallback(
    (keys: PermissionKey[]) => {
      if (!user) return false;
      if (user.isSuperAdmin) return true;
      return keys.every((k) => user.permissions.includes(k));
    },
    [user],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        isAdmin:      user?.userType === 'ADMIN',
        isEmployee:   user?.userType === 'EMPLOYEE',
        isSuperAdmin: user?.isSuperAdmin === true,
        hasPermission,
        hasAnyPermission,
        hasAllPermissions,
        login,
        logout,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
