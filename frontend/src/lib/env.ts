export const publicEnv = {
  apiUrl: process.env.NEXT_PUBLIC_API_URL || '/api',
  backendUrl: (process.env.NEXT_PUBLIC_BACKEND_URL ?? '').trim(),
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
  supabaseAnonKey:
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    '',
  whatsappNumber: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? '919902501801',
  devOtpMode: process.env.NEXT_PUBLIC_DEV_OTP_MODE === 'true',
  enableAdminPhone: process.env.NEXT_PUBLIC_ENABLE_ADMIN_PHONE === 'true',
};

const DEFAULT_WHATSAPP_MESSAGE =
  'Hi Garments One! I was browsing your website and wanted to ask about a pattern / custom order. Are you available to chat?';

export function buildWhatsAppUrl(message: string = DEFAULT_WHATSAPP_MESSAGE): string {
  const digits = publicEnv.whatsappNumber.replace(/\D/g, '');
  const normalized = digits.length === 10 ? `91${digits}` : digits || '919902501801';
  const text = message.trim() || DEFAULT_WHATSAPP_MESSAGE;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}
