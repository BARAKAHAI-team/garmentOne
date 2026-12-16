import { publicEnv } from './env';
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function api<T>(path: string, init: RequestInit & { token?: string } = {}): Promise<T> {
  const { token, headers, ...rest } = init;
  const requestHeaders = new Headers(headers);
  if (token) requestHeaders.set('Authorization', 'Bearer ' + token);
  if (typeof rest.body === 'string') requestHeaders.set('Content-Type', 'application/json');
  let res: Response;
  try {
    res = await fetch(publicEnv.apiUrl + path, {
      cache: 'no-store',
      ...rest,
      headers: requestHeaders,
      signal: init.signal ?? AbortSignal.timeout(rest.body instanceof FormData ? 65000 : 15000),
    });
  } catch {
    throw new ApiError(503, 'Cannot reach the journal. Check your connection and try again.');
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new ApiError(res.status, body.error || 'Request failed. Please try again.');
  }
  return res.json() as Promise<T>;
}
export function query(values: Record<string, string | number | undefined>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values))
    if (value !== undefined && value !== '') params.set(key, String(value));
  return params.size ? '?' + params.toString() : '';
}
