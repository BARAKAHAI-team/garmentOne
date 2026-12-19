import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const calculatorEnv = {
  SUPABASE_URL:
    process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
  SUPABASE_ANON_KEY:
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    '',
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY ?? '',
  CALC_CONTRAST_ENABLED:
    process.env.CALC_CONTRAST_ENABLED !== undefined
      ? process.env.CALC_CONTRAST_ENABLED.toLowerCase() === 'true'
      : process.env.NODE_ENV !== 'production',
  CALC_CONTRAST_MODE:
    process.env.CALC_CONTRAST_MODE === 'excel_compat'
      ? ('excel_compat' as const)
      : ('corrected' as const),
  CALC_BREAKDOWN_MODE:
    process.env.CALC_BREAKDOWN_MODE === 'full' ? ('full' as const) : ('areas' as const),
  CALC_STORE_MODE:
    process.env.CALC_STORE_MODE === 'supabase'
      ? ('supabase' as const)
      : process.env.CALC_STORE_MODE === 'memory'
        ? ('memory' as const)
        : ('auto' as const),
  COMPANY_NAME:
    process.env.COMPANY_NAME ?? 'Garments One Research & Development Pvt. Ltd.',
};

export const env = calculatorEnv;

let adminClient: SupabaseClient | null = null;
let authClient: SupabaseClient | null = null;

export function getSupabaseAdmin(): SupabaseClient {
  if (adminClient) return adminClient;
  if (!calculatorEnv.SUPABASE_URL || !calculatorEnv.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('Missing server Supabase URL or SUPABASE_SERVICE_ROLE_KEY');
  }
  adminClient = createClient(
    calculatorEnv.SUPABASE_URL,
    calculatorEnv.SUPABASE_SERVICE_ROLE_KEY,
    {
      auth: { persistSession: false, autoRefreshToken: false },
    }
  );
  return adminClient;
}

export function getSupabaseTokenVerifier(): SupabaseClient | null {
  if (calculatorEnv.SUPABASE_URL && calculatorEnv.SUPABASE_SERVICE_ROLE_KEY) {
    return getSupabaseAdmin();
  }
  if (authClient) return authClient;
  if (!calculatorEnv.SUPABASE_URL || !calculatorEnv.SUPABASE_ANON_KEY) {
    return null;
  }
  authClient = createClient(
    calculatorEnv.SUPABASE_URL,
    calculatorEnv.SUPABASE_ANON_KEY,
    {
      auth: { persistSession: false, autoRefreshToken: false },
    }
  );
  return authClient;
}
