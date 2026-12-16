// Local test fixture only. No route here is mounted by src/server.ts.
import express from 'express';
import cors from 'cors';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { seed, users } from './seed';

export async function startDemo(port = 0) {
  if (process.env.NODE_ENV === 'production') throw new Error('This fixture is for local development only.');
  const mock = express();
  const origin = 'http://localhost:3000';
  mock.use(cors({ origin: [origin, 'http://127.0.0.1:3000'] }), express.json({ limit: '2mb' }));
  const db = new PGlite();
  for (const filename of ['bootstrap.sql', '../../../supabase/migrations/202612140001_journal.sql'])
    await db.exec(readFileSync(path.join(__dirname, filename), 'utf8'));
  const mockServer = mock.listen(0, '127.0.0.1');
  await once(mockServer, 'listening');
  const address = mockServer.address();
  if (!address || typeof address === 'string') throw new Error('No database port available.');
  const secret = randomUUID();
  Object.assign(process.env, {
    SUPABASE_URL: 'http://127.0.0.1:' + address.port,
    SUPABASE_SERVICE_ROLE_KEY: secret,
    CORS_ORIGIN: origin + ',http://127.0.0.1:3000',
  });
  const { app } = await import('../../src/app');
  const files = new Map<string, Buffer>();
  const sessions = new Map<string, (typeof users)[number]>();
  const tokens = users.map((u) => {
    const token = randomUUID();
    sessions.set(token, u);
    return token;
  });
  const userData = (u: (typeof users)[number]) => ({
    ...u,
    aud: 'authenticated',
    role: 'authenticated',
    app_metadata: { provider: 'phone' },
    user_metadata: { full_name: u.name },
    created_at: new Date().toISOString(),
  });
  mock.get('/auth/v1/user', (req, res) => {
    const user = sessions.get(req.headers.authorization?.slice(7) ?? '');
    return user ? res.json(userData(user)) : res.status(401).json({ message: 'Invalid session' });
  });
  // Only signed-in local test processes know the bridge key.
  mock.post('/rest/v1/rpc/:fn', async (req, res) => {
    const fn = req.params.fn;
    if (
      req.headers.apikey !== secret ||
      !/^journal_(profile|list|post|topics|comment|comments|rates|media|write)$/.test(fn)
    )
      return res.sendStatus(403);
    try {
      const { rows } = await db.query<{ result: unknown }>('select public.' + fn + '($1::jsonb) result', [
        JSON.stringify(req.body.payload),
      ]);
      res.json(rows[0].result);
    } catch (err) {
      const { code, message } = err as Error & { code: string };
      res.status(400).json({ code, message });
    }
  });
  app.locals.imageStore = {
    async upload(bytes: Buffer, key: string) {
      files.set(key, bytes);
      return api + '/demo-images/' + encodeURIComponent(key);
    },
    async remove(key: string) {
      files.delete(key);
    },
  };
  // Expose fixture login and photos on the loopback demo API only. Route them before the app's 404.
  const local = express();
  local.use(cors({ origin: [origin, 'http://127.0.0.1:3000'] }), express.json({ limit: '1mb' }));
  local.get('/demo-images/:key', (req, res) => {
    const bytes = files.get(req.params.key);
    if (!bytes) return res.sendStatus(404);
    res.type(req.params.key.startsWith('sample-') ? 'image/jpeg' : 'image/webp').send(bytes);
  });
  local.post('/auth/v1/otp', (_req, res) => res.json({}));
  local.post('/auth/v1/verify', (req, res) => {
    const i = users.findIndex((u) => u.phone === String(req.body.phone).replace(/^\+/, ''));
    if (i < 0 || i > 1 || req.body.token !== '123456')
      return res.status(400).json({ message: 'Use a demo number and the demo code.' });
    res.json({
      access_token: tokens[i],
      refresh_token: randomUUID(),
      token_type: 'bearer',
      expires_in: 3600,
      user: userData(users[i]),
    });
  });
  local.get('/auth/v1/user', (req, res) => {
    const u = sessions.get(req.headers.authorization?.slice(7) ?? '');
    return u ? res.json(userData(u)) : res.sendStatus(401);
  });
  local.post('/auth/v1/logout', (_req, res) => res.sendStatus(204));
  local.use(app);
  const server = local.listen(port, '127.0.0.1');
  await once(server, 'listening');
  const addr = server.address();
  if (!addr || typeof addr === 'string') throw new Error('No API port available.');
  const api = 'http://127.0.0.1:' + addr.port;
  await seed(db, api, files);
  await db.exec('set role service_role');
  return {
    api,
    tokens,
    db,
    close: async () => {
      server.close();
      mockServer.close();
      await db.close();
    },
  };
}

if (require.main === module)
  startDemo(4000)
    .then(() => console.log('Local demo ready. Open http://localhost:3000'))
    .catch((err) => {
      console.error(err.message);
      process.exit(1);
    });
