import { getSupabaseTokenVerifier } from './config';

export interface CalculatorUser {
  id: string;
  email?: string;
}

/**
 * Verifies the Supabase bearer token sent from the client without requiring the external backend server.
 */
export async function verifyCalculatorBearerToken(
  req: Request
): Promise<{ ok: true; user: CalculatorUser } | { ok: false; status: number; error: string }> {
  const header = req.headers.get('authorization');
  const token = header?.startsWith('Bearer ') ? header.slice(7).trim() : null;
  if (!token) {
    return { ok: false, status: 401, error: 'Missing bearer token' };
  }

  const client = getSupabaseTokenVerifier();
  if (!client) {
    return { ok: false, status: 503, error: 'Authentication service is not configured.' };
  }

  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) {
    return { ok: false, status: 401, error: 'Invalid or expired token' };
  }

  return {
    ok: true,
    user: { id: data.user.id, email: data.user.email },
  };
}
