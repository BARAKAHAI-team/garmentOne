import { env } from '../config/env';
import { isCloudinaryConfigured } from '../lib/cloudinary';
import { isR2Configured } from '../lib/r2';

export function getHealthStatus() {
  return {
    status: 'ok',
    service: 'garments-one-backend',
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    integrations: {
      supabase: Boolean(env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY),
      r2: isR2Configured(),
      cloudinary: isCloudinaryConfigured(),
    },
  };
}
