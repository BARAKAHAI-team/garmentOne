'use client';

import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import type { User } from '@/types';

// TODO(integration): Replace localStorage mock auth with Supabase Auth session and JWT handling.
const AUTH_STORAGE_KEY = 'g1_mock_user_v1';

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

interface AuthContextValue {
  user: User | null;
  status: AuthStatus;
  loginOpen: boolean;
  openLogin: (onSuccess?: () => void) => void;
  closeLogin: () => void;
  completeLogin: (user: User) => void;
  updateProfile: (patch: Partial<Pick<User, 'name' | 'email' | 'phone'>>) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const listeners = new Set<() => void>();
let cachedRaw: string | null | undefined;
let cachedUser: User | null = null;

function notifyAuthListeners() {
  listeners.forEach((listener) => listener());
}

function subscribeAuth(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === AUTH_STORAGE_KEY) listener();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

function getAuthSnapshot(): User | null {
  try {
    const raw = window.localStorage.getItem(AUTH_STORAGE_KEY);
    if (raw !== cachedRaw) {
      cachedRaw = raw;
      cachedUser = raw ? (JSON.parse(raw) as User) : null;
    }
    return cachedUser;
  } catch {
    return null;
  }
}

function getAuthServerSnapshot(): User | null {
  return null;
}

const subscribeHydration = () => () => {};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const user = useSyncExternalStore(subscribeAuth, getAuthSnapshot, getAuthServerSnapshot);
  const hydrated = useSyncExternalStore(
    subscribeHydration,
    () => true,
    () => false
  );
  const status: AuthStatus = !hydrated
    ? 'loading'
    : user
      ? 'authenticated'
      : 'unauthenticated';

  const [loginOpen, setLoginOpen] = useState(false);
  const pendingActionRef = useRef<(() => void) | null>(null);

  const openLogin = useCallback((onSuccess?: () => void) => {
    pendingActionRef.current = onSuccess ?? null;
    setLoginOpen(true);
  }, []);

  const closeLogin = useCallback(() => {
    pendingActionRef.current = null;
    setLoginOpen(false);
  }, []);

  const completeLogin = useCallback((nextUser: User) => {
    try {
      const serialized = JSON.stringify(nextUser);
      window.localStorage.setItem(AUTH_STORAGE_KEY, serialized);
      cachedRaw = serialized;
      cachedUser = nextUser;
    } catch {
      // ignore storage failure
    }
    notifyAuthListeners();
    setLoginOpen(false);
    const action = pendingActionRef.current;
    pendingActionRef.current = null;
    if (action) {
      action();
    }
  }, []);

  const updateProfile = useCallback(
    (patch: Partial<Pick<User, 'name' | 'email' | 'phone'>>) => {
      const current = getAuthSnapshot();
      if (!current) return;
      const updated = { ...current, ...patch };
      try {
        const serialized = JSON.stringify(updated);
        window.localStorage.setItem(AUTH_STORAGE_KEY, serialized);
        cachedRaw = serialized;
        cachedUser = updated;
      } catch {
        // ignore
      }
      notifyAuthListeners();
    },
    []
  );

  const logout = useCallback(() => {
    try {
      window.localStorage.removeItem(AUTH_STORAGE_KEY);
      cachedRaw = null;
      cachedUser = null;
    } catch {
      // ignore
    }
    notifyAuthListeners();
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        status,
        loginOpen,
        openLogin,
        closeLogin,
        completeLogin,
        updateProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

export function useRequireAuth() {
  const { status, openLogin } = useAuth();
  return useCallback(
    (action: () => void) => {
      if (status === 'authenticated') {
        action();
      } else {
        openLogin(action);
      }
    },
    [status, openLogin]
  );
}
