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
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment variables:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
