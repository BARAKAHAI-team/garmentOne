export const publicEnv = {
  apiUrl: (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api').replace(/\/$/, ''),
  siteUrl: (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, ''),
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
  demo: process.env.NEXT_PUBLIC_JOURNAL_DEMO === '1',
};
