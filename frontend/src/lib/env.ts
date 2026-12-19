export const publicEnv = {
  apiUrl: process.env.NEXT_PUBLIC_API_URL || '/api',
  backendUrl: (process.env.NEXT_PUBLIC_BACKEND_URL ?? '').trim(),
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
  supabaseAnonKey:
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    '',
  whatsappNumber: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? '919800000000',
  devOtpMode: process.env.NEXT_PUBLIC_DEV_OTP_MODE === 'true',
  enableAdminPhone: process.env.NEXT_PUBLIC_ENABLE_ADMIN_PHONE === 'true',
};
