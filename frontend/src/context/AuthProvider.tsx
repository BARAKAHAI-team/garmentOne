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
import { isAdminEmail, isAdminPhone, isSyntheticPhoneEmail } from '@/lib/admin';
import { useToast } from './ToastProvider';
import type { User } from '@/types';

// Legacy mock keys cleaned up automatically so old preview sessions never shadow real Supabase auth.
const LEGACY_MOCK_KEYS = ['g1_mock_user_v1', 'g1_mock_known_phones_v1'];

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

interface AuthContextValue {
  user: User | null;
  status: AuthStatus;
  isAdmin: boolean;
  loginOpen: boolean;
  openLogin: (onSuccess?: () => void) => void;
  closeLogin: () => void;
  completeLogin: (user?: User) => void;
  updateProfile: (patch: Partial<Pick<User, 'name' | 'email' | 'phone'>>) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const subscribeHydration = () => () => {};

function mapSupabaseUser(
  sbUser: SupabaseUser,
  profileRow?: Record<string, unknown> | null
): User {
  const meta = (sbUser.user_metadata ?? {}) as Record<string, unknown>;
  const provider =
    profileRow?.auth_provider === 'phone' ||
    meta.auth_provider === 'phone' ||
    isSyntheticPhoneEmail(sbUser.email)
      ? 'phone'
      : 'google';

  const authEmail =
    sbUser.email && !isSyntheticPhoneEmail(sbUser.email) ? sbUser.email : '';
  const profileEmail =
    typeof profileRow?.email === 'string' && !isSyntheticPhoneEmail(profileRow.email)
      ? profileRow.email
      : '';
  const metaEmail =
    typeof meta.contact_email === 'string' && !isSyntheticPhoneEmail(meta.contact_email)
      ? meta.contact_email
      : '';
  const email = profileEmail || authEmail || metaEmail;

  const rawName =
    (typeof profileRow?.full_name === 'string' && profileRow.full_name.trim()) ||
    (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
    (typeof meta.name === 'string' && meta.name.trim()) ||
    (email ? email.split('@')[0] : provider === 'phone' ? 'Member' : 'User');

  const rawPhone =
    (typeof profileRow?.phone === 'string' && profileRow.phone) ||
    sbUser.phone ||
    (typeof meta.phone === 'string' ? meta.phone : '');

  const dbRole =
    profileRow?.role === 'admin' || profileRow?.role === 'seller' || profileRow?.role === 'user'
      ? profileRow.role
      : 'user';

  // SECURITY: Only grant admin from verified auth email, verified auth.users.phone, or DB role —
  // never from user-editable `profiles.phone` (prevents privilege escalation via Edit Profile).
  const role =
    isAdminEmail(authEmail) || isAdminPhone(sbUser.phone) ? 'admin' : dbRole;

  const avatarUrl =
    (typeof profileRow?.avatar_url === 'string' && profileRow.avatar_url) ||
    (typeof meta.avatar_url === 'string' && meta.avatar_url) ||
    (typeof meta.picture === 'string' && meta.picture) ||
    null;

  return {
    id: sbUser.id,
    name: rawName,
    email,
    phone: rawPhone,
    provider,
    role,
    avatarUrl,
  };
}

async function loadOrEnsureProfileUser(sbUser: SupabaseUser): Promise<User> {
  const supabase = createClient();
  const baseUser = mapSupabaseUser(sbUser);

  try {
    const { data: existing, error } = await supabase
      .from('profiles')
      .select('full_name, email, phone, auth_provider, role, avatar_url')
      .eq('id', sbUser.id)
      .maybeSingle();

    if (!error && existing) {
      return mapSupabaseUser(sbUser, existing as Record<string, unknown>);
    }

    if (!error && !existing) {
      const { error: upsertErr } = await supabase.from('profiles').upsert(
        {
          id: sbUser.id,
          full_name: baseUser.name,
          email: baseUser.email,
          phone: baseUser.phone,
          auth_provider: baseUser.provider,
          avatar_url: baseUser.avatarUrl ?? null,
        },
        { onConflict: 'id', ignoreDuplicates: true }
      );
      if (upsertErr) {
        console.warn('[AuthProvider] Could not initialize profile row:', upsertErr.message);
      }
    }
  } catch {
    // Fall back cleanly to Supabase Auth metadata
  }

  return baseUser;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const hydrated = useSyncExternalStore(
    subscribeHydration,
    () => true,
    () => false
  );
  const { showToast } = useToast();

  const [user, setUser] = useState<User | null>(null);
  const [supabaseReady, setSupabaseReady] = useState(() => !isSupabaseConfigured());
  const [loginOpen, setLoginOpen] = useState(false);
  const pendingActionRef = useRef<(() => void) | null>(null);

  // Clean up any legacy mock auth storage keys once on mount.
  useEffect(() => {
    try {
      for (const key of LEGACY_MOCK_KEYS) {
        window.localStorage.removeItem(key);
      }
    } catch {
      // ignore
    }
  }, []);

  // Show OAuth callback error feedback when redirected back from /auth/callback.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('authError') === 'google') {
      const msg = params.get('authErrorMsg');
      showToast(msg ? `Google sign-in failed: ${msg}` : 'Google sign-in could not be completed. Please try again.');
      params.delete('authError');
      params.delete('authErrorMsg');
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
      .then(async ({ data }) => {
        if (!active) return;
        const next = data.session?.user
          ? await loadOrEnsureProfileUser(data.session.user)
          : null;
        if (!active) return;
        setUser(next);
        setSupabaseReady(true);
      })
      .catch(() => {
        if (active) setSupabaseReady(true);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      if (!session?.user) {
        setUser(null);
        setSupabaseReady(true);
        return;
      }
      void loadOrEnsureProfileUser(session.user).then((next) => {
        if (!active) return;
        setUser(next);
        setSupabaseReady(true);
      });
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const isAdmin = Boolean(user && user.role === 'admin');
  const status: AuthStatus =
    !hydrated || !supabaseReady
      ? 'loading'
      : user
        ? 'authenticated'
        : 'unauthenticated';

  const openLogin = useCallback((onSuccess?: () => void) => {
    pendingActionRef.current = onSuccess ?? null;
    setLoginOpen(true);
  }, []);

  const closeLogin = useCallback(() => {
    pendingActionRef.current = null;
    setLoginOpen(false);
  }, []);

  const completeLogin = useCallback((nextUser?: User) => {
    if (nextUser) {
      setUser(nextUser);
    }
    setLoginOpen(false);
    const action = pendingActionRef.current;
    pendingActionRef.current = null;
    if (action) {
      action();
    }
  }, []);

  const updateProfile = useCallback(
    async (patch: Partial<Pick<User, 'name' | 'email' | 'phone'>>) => {
      if (!user || !isSupabaseConfigured()) return;

      const updated = { ...user, ...patch };
      const supabase = createClient();

      const { error: profileErr } = await supabase
        .from('profiles')
        .update({
          full_name: updated.name,
          phone: updated.phone,
          ...(updated.provider !== 'google' && !isSyntheticPhoneEmail(updated.email)
            ? { email: updated.email }
            : {}),
        })
        .eq('id', user.id);

      if (profileErr) {
        throw new Error(profileErr.message || 'Could not update profile.');
      }

      await supabase.auth.updateUser({
        data: {
          full_name: updated.name,
          phone: updated.phone,
          ...(updated.provider !== 'google' && !isSyntheticPhoneEmail(updated.email)
            ? { contact_email: updated.email }
            : {}),
        },
      });

      setUser(updated);
    },
    [user]
  );

  const logout = useCallback(() => {
    if (isSupabaseConfigured()) {
      const supabase = createClient();
      void supabase.auth.signOut().catch(() => {});
    }
    setUser(null);
    try {
      for (const key of LEGACY_MOCK_KEYS) {
        window.localStorage.removeItem(key);
      }
    } catch {
      // ignore
    }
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
