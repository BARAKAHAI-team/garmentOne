'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { isAdminEmail } from '@/lib/admin';
import { useToast } from './ToastProvider';
import type { User } from '@/types';

// Mock localStorage key used for preview phone OTP flow until SMS OTP is wired.
const AUTH_STORAGE_KEY = 'g1_mock_user_v1';

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

interface AuthContextValue {
  user: User | null;
  status: AuthStatus;
  isAdmin: boolean;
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

function mapSupabaseUser(sbUser: SupabaseUser): User {
  const meta = (sbUser.user_metadata ?? {}) as Record<string, unknown>;
  const email = sbUser.email ?? '';
  const rawName =
    (typeof meta.full_name === 'string' && meta.full_name) ||
    (typeof meta.name === 'string' && meta.name) ||
    (email ? email.split('@')[0] : 'Member');
  const rawPhone =
    sbUser.phone || (typeof meta.phone === 'string' ? meta.phone : '');
  const provider =
    sbUser.app_metadata?.provider === 'google' ? 'google' : 'phone';
  const role = isAdminEmail(email) ? 'admin' : 'user';

  return {
    id: sbUser.id,
    name: rawName,
    email,
    phone: rawPhone,
    provider,
    role,
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const mockUser = useSyncExternalStore(
    subscribeAuth,
    getAuthSnapshot,
    getAuthServerSnapshot
  );
  const hydrated = useSyncExternalStore(
    subscribeHydration,
    () => true,
    () => false
  );
  const { showToast } = useToast();

  const [supabaseUser, setSupabaseUser] = useState<User | null>(null);
  const [supabaseReady, setSupabaseReady] = useState(() => !isSupabaseConfigured());

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('authError') === 'google') {
      showToast('Google sign-in could not be completed. Please try again.');
      params.delete('authError');
      const nextQs = params.toString();
      const nextUrl = nextQs
        ? `${window.location.pathname}?${nextQs}`
        : window.location.pathname;
      window.history.replaceState({}, '', nextUrl);
    }
  }, [showToast]);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;

    const supabase = createClient();
    let active = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        setSupabaseUser(data.session?.user ? mapSupabaseUser(data.session.user) : null);
        setSupabaseReady(true);
      })
      .catch(() => {
        if (active) setSupabaseReady(true);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setSupabaseUser(session?.user ? mapSupabaseUser(session.user) : null);
      setSupabaseReady(true);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const user = supabaseUser ?? mockUser;
  const isAdmin = Boolean(user && (user.role === 'admin' || isAdminEmail(user.email)));
  const status: AuthStatus =
    !hydrated || !supabaseReady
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
      if (supabaseUser && isSupabaseConfigured()) {
        const updated = { ...supabaseUser, ...patch };
        setSupabaseUser(updated);
        const supabase = createClient();
        void supabase.auth.updateUser({
          data: {
            full_name: updated.name,
            phone: updated.phone,
          },
        });
        void supabase
          .from('profiles')
          .update({
            full_name: updated.name,
            phone: updated.phone,
          })
          .eq('id', supabaseUser.id);
        return;
      }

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
    [supabaseUser]
  );

  const logout = useCallback(() => {
    if (isSupabaseConfigured()) {
      const supabase = createClient();
      void supabase.auth.signOut();
    }
    setSupabaseUser(null);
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
        isAdmin,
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
