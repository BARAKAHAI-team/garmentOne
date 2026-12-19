import { calculatorEnv, getSupabaseAdmin, getSupabaseTokenVerifier } from './config';

export interface CalculatorUser {
  id: string;
  email?: string;
  phone?: string;
}

const DEFAULT_ADMIN_EMAILS = ['iammusharraf11@gmail.com'];
const DEFAULT_ADMIN_PHONES = ['9876543210'];

function isAdminPhoneServer(phone?: string): boolean {
  if (process.env.NEXT_PUBLIC_ENABLE_ADMIN_PHONE !== 'true' || !phone) return false;
  const digits = phone.replace(/\D/g, '').slice(-10);
  const configured = (process.env.NEXT_PUBLIC_ADMIN_PHONES ?? DEFAULT_ADMIN_PHONES.join(','))
    .split(',')
    .map((p) => p.replace(/\D/g, '').slice(-10))
    .filter((d) => d.length === 10);
  return configured.includes(digits);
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
    user: { id: data.user.id, email: data.user.email, phone: data.user.phone },
  };
}

export async function verifyCalculatorAdminToken(
  req: Request
): Promise<{ ok: true; user: CalculatorUser } | { ok: false; status: number; error: string }> {
  const auth = await verifyCalculatorBearerToken(req);
  if (!auth.ok) return auth;

  const email = auth.user.email?.trim().toLowerCase() ?? '';
  if (DEFAULT_ADMIN_EMAILS.includes(email) || isAdminPhoneServer(auth.user.phone)) {
    return auth;
  }

  if (calculatorEnv.SUPABASE_URL && calculatorEnv.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      const { data } = await getSupabaseAdmin()
        .from('profiles')
        .select('role')
        .eq('id', auth.user.id)
        .maybeSingle();
      if (data?.role === 'admin') {
        return auth;
      }
    } catch {
      // fall through to 403
    }
  }

  return { ok: false, status: 403, error: 'Admin access required' };
}
