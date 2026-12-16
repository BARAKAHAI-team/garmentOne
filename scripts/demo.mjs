import { spawn } from 'node:child_process';
const env = {
  ...process.env,
  NEXT_PUBLIC_JOURNAL_DEMO: '1',
  NEXT_PUBLIC_API_URL: 'http://127.0.0.1:4000/api',
  NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:4000',
  NEXT_PUBLIC_SUPABASE_ANON_KEY: 'local-demo',
  NEXT_PUBLIC_SITE_URL: 'http://localhost:3000',
};
const command =
  'concurrently --kill-others -n api,web "npm --prefix backend run demo" "node scripts/wait-demo.mjs && npm --prefix frontend run dev -- -H 127.0.0.1"';
const child = spawn(command, { shell: true, stdio: 'inherit', env });
child.on('exit', (code) => (process.exitCode = code ?? 0));
