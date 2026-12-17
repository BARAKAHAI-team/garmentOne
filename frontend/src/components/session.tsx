'use client';
import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/client';
import { publicEnv } from '@/lib/env';
import { api } from '@/lib/api';
import type { Profile } from '@/types/journal';

type Session = {
  token: string;
  profile?: Profile;
  loading: boolean;
  error?: string;
  signOut: () => Promise<void>;
};
const SessionContext = createContext<Session | null>(null);
// Suspense boundaries may hydrate after the auth client has resolved. Preserve
// the server snapshot for the first render of each consumer.
const subscribe = () => () => {};
export function useSession(): Session {
  const session = useContext(SessionContext)!;
  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  return hydrated ? session : { token: '', loading: configured, signOut: session.signOut };
}
const configured = !!(publicEnv.supabaseUrl && publicEnv.supabaseAnonKey);

function Account({ children }: { children: ReactNode }) {
  const cache = useQueryClient();
  const [token, setToken] = useState<string | null>(configured ? null : '');
  const [problem, setProblem] = useState('');
  useEffect(() => {
    if (!configured) return;
    const auth = createClient().auth;
    const {
      data: { subscription },
    } = auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') cache.clear();
      setToken(session?.access_token ?? '');
    });
    return () => subscription.unsubscribe();
  }, [cache]);
  const me = useQuery({
    queryKey: ['profile', token],
    queryFn: () => api<Profile>('/journal/me', { token: token! }),
    enabled: !!token,
    retry: false,
    staleTime: 60000,
  });
  async function signOut() {
    setProblem('');
    const { error } = await createClient().auth.signOut({ scope: 'local' });
    if (error) setProblem(error.message);
    else {
      const path = window.location.pathname;
      const inJournal =
        path === '/journal' || path.startsWith('/journal/') || path.startsWith('/admin/journal') ||
        path === '/market-rates';
      window.location.replace(inJournal ? '/journal' : '/');
    }
  }
  return (
    <SessionContext.Provider
      value={{
        token: token ?? '',
        profile: me.data,
        loading: token === null || (me.isFetching && !me.data),
        error: problem || me.error?.message,
        signOut,
      }}
    >
      {children}
    </SessionContext.Provider>
  );
}
export default function Providers({ children }: { children: ReactNode }) {
  const [cache] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } } }),
  );
  return (
    <QueryClientProvider client={cache}>
      <Account>{children}</Account>
    </QueryClientProvider>
  );
}
