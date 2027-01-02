import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(4000),
  CORS_ORIGIN: z.string().default('http://localhost:3000'),
  // Optional at boot so the health endpoint works before Supabase is configured.
  // They are enforced when the Supabase client is first used (see lib/supabase.ts).
  SUPABASE_URL: z.string().url().optional().or(z.literal('')),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  SUPABASE_ANON_KEY: z.string().optional().default(''),
  CALC_CONTRAST_ENABLED: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) =>
      v === undefined ? process.env.NODE_ENV !== 'production' : v === 'true'
    ),
  CALC_CONTRAST_MODE: z.enum(['corrected', 'excel_compat']).optional().default('corrected'),
  CALC_BREAKDOWN_MODE: z.enum(['areas', 'full']).optional().default('areas'),
  CALC_STORE_MODE: z.enum(['auto', 'supabase', 'memory']).optional().default('auto'),
  COMPANY_NAME: z
    .string()
    .optional()
    .default('Garments One Research & Development Pvt. Ltd.'),
  RAZORPAY_KEY_ID: z.string().optional().default(''),
  RAZORPAY_KEY_SECRET: z.string().optional().default(''),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional().default(''),

  // ---- Cloudflare R2 (private CDR / AI / PDF / XLSX / job attachments) ----
  R2_ACCOUNT_ID: z.string().optional().default(''),
  R2_ACCESS_KEY_ID: z.string().optional().default(''),
  R2_SECRET_ACCESS_KEY: z.string().optional().default(''),
  R2_BUCKET_NAME: z.string().optional().default('garments-one-files'),
  R2_ENDPOINT: z.string().optional().default(''),
  R2_PUBLIC_URL: z.string().optional().default(''),

  // ---- Cloudinary (public product, pattern, and journal images) ----
  CLOUDINARY_CLOUD_NAME: z.string().optional().default(''),
  CLOUDINARY_API_KEY: z.string().optional().default(''),
  CLOUDINARY_API_SECRET: z.string().optional().default(''),
  CLOUDINARY_FOLDER: z.string().optional().default('garments-one'),

  // ---- Phone OTP (dev testing mode now; MSG91 ready) ----
  OTP_PROVIDER: z.enum(['dev', 'msg91']).optional().default('dev'),
  OTP_SECRET: z.string().optional().default(''),
  MSG91_AUTH_KEY: z.string().optional().default(''),
  MSG91_TEMPLATE_ID: z.string().optional().default(''),
  MSG91_SENDER_ID: z.string().optional().default(''),

  // ---- Admin overrides & notifications ----
  ADMIN_EMAILS: z.string().optional().default(''),
  ADMIN_PHONES: z.string().optional().default(''),
  ENABLE_ADMIN_PHONE: z.string().optional().default(''),
  NEXT_PUBLIC_ENABLE_ADMIN_PHONE: z.string().optional().default(''),
  ADMIN_NOTIFY_EMAIL: z.string().optional().default('mail@garmentsone.com'),
  SMTP_HOST: z.string().optional().default(''),
  SMTP_PORT: z.coerce.number().optional().default(465),
  SMTP_SECURE: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === 'true')),
  SMTP_USER: z.string().optional().default(''),
  SMTP_PASS: z.string().optional().default(''),
  SMTP_FROM: z.string().optional().default('Garments One <mail@garmentsone.com>'),
  RESEND_API_KEY: z.string().optional().default(''),
  RESEND_FROM_EMAIL: z.string().optional().default('Garments One <mail@garmentsone.com>'),
  ADMIN_NOTIFY_WEBHOOK_URL: z.string().optional().default(''),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment variables:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
