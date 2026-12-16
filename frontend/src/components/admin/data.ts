'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useSession } from '@/components/session';
type Change = { path: string; method: 'POST' | 'PUT' | 'PATCH' | 'DELETE'; data?: object };
export function useAdmin<T>(path: string) {
  const { token, profile } = useSession();
  return useQuery({
    queryKey: ['admin', profile?.id, path],
    enabled: !!token && profile?.role === 'admin',
    queryFn: () => api<T>('/admin' + path, { token }),
    retry: false,
  });
}
export function useChange<T = { id: string }>() {
  const { token } = useSession();
  const cache = useQueryClient();
  return useMutation({
    mutationFn: ({ method, path, data }: Change) =>
      api<T>('/admin' + path, {
        method,
        token,
        body: data instanceof FormData ? data : JSON.stringify(data),
      }),
    onSuccess: () => {
      void cache.invalidateQueries({ queryKey: ['admin'] });
      void cache.invalidateQueries({ queryKey: ['comments'] });
    },
  });
}
