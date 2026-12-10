#!/usr/bin/env bash
# =============================================================================
# Garments One — TECH-01 scaffold
#
# Run this INSIDE your cloned (empty) repo:
#   git clone https://github.com/BARAKAHAI-team/garmentOne.git
#   cd garmentOne
#   bash /path/to/setup-garments-one.sh
#
# Creates:
#   frontend/   Next.js (App Router, TypeScript, Tailwind)
#   backend/    Express REST API (TypeScript, layered structure)
#   docs/       Setup, running, architecture, env, API, contributing
#   README.md, .gitignore, package.json (root helper scripts)
#
# Backend services: Supabase (Postgres + Auth + Storage)
# Needs: Node.js >= 20, npm, git
# =============================================================================
set -euo pipefail

REPO_URL="https://github.com/BARAKAHAI-team/garmentOne.git"

command -v node >/dev/null || { echo "Node.js is required (>=20)"; exit 1; }
command -v npm  >/dev/null || { echo "npm is required"; exit 1; }
command -v git  >/dev/null || { echo "git is required"; exit 1; }

NODE_MAJOR="$(node -p "process.versions.node.split('.')[0]")"
if [ "$NODE_MAJOR" -lt 20 ]; then
  echo "Node >= 20 required (found $(node -v))"; exit 1
fi

for p in frontend backend package.json docs; do
  if [ -e "$p" ]; then
    echo "'$p' already exists in $(pwd). Run this in an empty repo. Aborting."; exit 1
  fi
done

# -----------------------------------------------------------------------------
# Git setup
# -----------------------------------------------------------------------------
if [ ! -d .git ]; then
  git init -q
fi
# make sure we are on 'main' (works even on an unborn branch)
git symbolic-ref HEAD refs/heads/main
if ! git remote get-url origin >/dev/null 2>&1; then
  git remote add origin "$REPO_URL"
  echo "▶ Added git remote origin -> $REPO_URL"
fi

# -----------------------------------------------------------------------------
# Root files
# -----------------------------------------------------------------------------
cat > .gitignore <<'EOF'
# dependencies
node_modules/

# build output
dist/
.next/
out/
coverage/

# env files (NEVER commit secrets) — only *.example files are tracked
.env
.env.*
!.env.example
!.env.local.example

# logs / OS / editor
*.log
npm-debug.log*
.DS_Store
.vscode/*
!.vscode/extensions.json
.idea/
EOF

cat > package.json <<'EOF'
{
  "name": "garments-one",
  "private": true,
  "version": "0.1.0",
  "description": "Garments One — industry platform (frontend + backend)",
  "scripts": {
    "install:all": "npm install && npm --prefix backend install && npm --prefix frontend install",
    "setup:env": "cp -n backend/.env.example backend/.env; cp -n frontend/.env.local.example frontend/.env.local; echo 'Env files created (existing ones untouched). Fill in values.'",
    "dev": "concurrently -n backend,frontend -c blue,green \"npm --prefix backend run dev\" \"npm --prefix frontend run dev\"",
    "dev:backend": "npm --prefix backend run dev",
    "dev:frontend": "npm --prefix frontend run dev",
    "build": "npm --prefix backend run build && npm --prefix frontend run build",
    "lint": "npm --prefix backend run lint && npm --prefix frontend run lint",
    "typecheck": "npm --prefix backend run typecheck"
  },
  "engines": { "node": ">=20" }
}
EOF

echo "▶ Installing root tooling (concurrently)…"
npm install -D concurrently --silent

# -----------------------------------------------------------------------------
# BACKEND  (Express + TypeScript, layered: routes -> controllers -> services)
# -----------------------------------------------------------------------------
echo "▶ Scaffolding backend/ …"
mkdir -p backend/src/{config,lib,middleware,routes,controllers,services,validators,types,utils}
mkdir -p backend/tests
touch backend/src/validators/.gitkeep backend/src/types/.gitkeep \
      backend/src/utils/.gitkeep backend/tests/.gitkeep
cd backend

npm init -y >/dev/null
npm pkg set name="@garments-one/backend" version="0.1.0" private=true \
  description="Garments One REST API" main="dist/server.js" >/dev/null
npm pkg delete keywords author license >/dev/null 2>&1 || true
npm pkg set scripts.dev="tsx watch src/server.ts" \
            scripts.build="tsc -p tsconfig.json" \
            scripts.start="node dist/server.js" \
            scripts.typecheck="tsc --noEmit" \
            scripts.lint="eslint src --ext .ts" >/dev/null

echo "  installing backend dependencies…"
npm install express cors helmet morgan dotenv zod @supabase/supabase-js --silent
npm install -D typescript tsx @types/node @types/express @types/cors @types/morgan \
  eslint@8 @typescript-eslint/parser@7 @typescript-eslint/eslint-plugin@7 --silent

cat > tsconfig.json <<'EOF'
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "CommonJS",
    "moduleResolution": "Node",
    "outDir": "dist",
    "rootDir": "src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "sourceMap": true
  },
  "include": ["src"]
}
EOF

cat > .eslintrc.json <<'EOF'
{
  "root": true,
  "parser": "@typescript-eslint/parser",
  "plugins": ["@typescript-eslint"],
  "extends": ["eslint:recommended", "plugin:@typescript-eslint/recommended"],
  "env": { "node": true, "es2022": true }
}
EOF

cat > .env.example <<'EOF'
# ---- Server ----
NODE_ENV=development
PORT=4000
# Comma-separated list of allowed browser origins
CORS_ORIGIN=http://localhost:3000

# ---- Supabase (server-side ONLY — never expose the service role key to the browser) ----
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
EOF

cat > src/config/env.ts <<'EOF'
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
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment variables:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
EOF

cat > src/lib/supabase.ts <<'EOF'
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { env } from '../config/env';

let client: SupabaseClient | null = null;

/** Server-side Supabase client (service role). Bypasses RLS — use carefully. */
export function getSupabaseAdmin(): SupabaseClient {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('Supabase is not configured: set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in backend/.env');
  }
  if (!client) {
    client = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return client;
}
EOF

cat > src/middleware/auth.ts <<'EOF'
import { NextFunction, Request, Response } from 'express';
import { getSupabaseAdmin } from '../lib/supabase';

declare module 'express-serve-static-core' {
  interface Request {
    user?: { id: string; email?: string };
  }
}

/** Verifies the Supabase access token sent as `Authorization: Bearer <jwt>`. */
export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Missing bearer token' });

  try {
    const { data, error } = await getSupabaseAdmin().auth.getUser(token);
    if (error || !data.user) return res.status(401).json({ error: 'Invalid or expired token' });
    req.user = { id: data.user.id, email: data.user.email };
    next();
  } catch (err) {
    next(err);
  }
}
EOF

cat > src/middleware/errors.ts <<'EOF'
import { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';

export function notFound(_req: Request, res: Response) {
  res.status(404).json({ error: 'Not found' });
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(err: Error, _req: Request, res: Response, _next: NextFunction) {
  console.error(err);
  res.status(500).json({
    error: 'Internal server error',
    ...(env.NODE_ENV !== 'production' && { detail: err.message }),
  });
}
EOF

# --- example of the layering: route -> controller -> service ---
cat > src/services/health.service.ts <<'EOF'
export function getHealthStatus() {
  return {
    status: 'ok',
    service: 'garments-one-backend',
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  };
}
EOF

cat > src/controllers/health.controller.ts <<'EOF'
import { Request, Response } from 'express';
import { getHealthStatus } from '../services/health.service';

export function healthCheck(_req: Request, res: Response) {
  res.json(getHealthStatus());
}
EOF

cat > src/routes/health.routes.ts <<'EOF'
import { Router } from 'express';
import { healthCheck } from '../controllers/health.controller';

export const healthRouter = Router();

healthRouter.get('/', healthCheck);
EOF

cat > src/routes/index.ts <<'EOF'
import { Router } from 'express';
import { healthRouter } from './health.routes';

export const apiRouter = Router();

apiRouter.use('/health', healthRouter);

// Feature routers get mounted here as modules are built, e.g.:
// apiRouter.use('/questions', questionsRouter);
// apiRouter.use('/designs', designsRouter);
EOF

cat > src/app.ts <<'EOF'
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env';
import { apiRouter } from './routes';
import { errorHandler, notFound } from './middleware/errors';

export const app = express();

app.disable('x-powered-by');
app.use(helmet());
app.use(cors({ origin: env.CORS_ORIGIN.split(',').map((o) => o.trim()), credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));

app.use('/api', apiRouter);

app.use(notFound);
app.use(errorHandler);
EOF

cat > src/server.ts <<'EOF'
import { app } from './app';
import { env } from './config/env';

app.listen(env.PORT, () => {
  console.log(`Backend listening on http://localhost:${env.PORT}  (health: /api/health)`);
});
EOF

cd ..

# -----------------------------------------------------------------------------
# FRONTEND  (Next.js + TypeScript + Tailwind)
# -----------------------------------------------------------------------------
echo "▶ Scaffolding frontend/ (create-next-app) …"
npx --yes create-next-app@latest frontend \
  --typescript --tailwind --eslint --app --src-dir \
  --import-alias "@/*" --use-npm --yes

cd frontend
echo "  installing frontend dependencies…"
npm install @supabase/supabase-js @supabase/ssr --silent

mkdir -p src/lib/supabase src/components src/types

cat > .env.local.example <<'EOF'
# Public values (safe for the browser — these are NOT secrets)
NEXT_PUBLIC_API_URL=http://localhost:4000/api
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
EOF

cat > src/lib/env.ts <<'EOF'
export const publicEnv = {
  apiUrl: process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api',
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '',
};
EOF

cat > src/lib/supabase/client.ts <<'EOF'
import { createBrowserClient } from '@supabase/ssr';
import { publicEnv } from '../env';

/** Browser Supabase client (anon key + user session). */
export function createClient() {
  if (!publicEnv.supabaseUrl || !publicEnv.supabaseAnonKey) {
    throw new Error('Supabase is not configured: set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in frontend/.env.local');
  }
  return createBrowserClient(publicEnv.supabaseUrl, publicEnv.supabaseAnonKey);
}
EOF

cat > src/lib/api.ts <<'EOF'
import { publicEnv } from './env';

/** Thin fetch wrapper for the Express API. Pass the Supabase access token for protected routes. */
export async function api<T>(path: string, init: RequestInit & { token?: string } = {}): Promise<T> {
  const { token, headers, ...rest } = init;
  const res = await fetch(`${publicEnv.apiUrl}${path}`, {
    ...rest,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
  });
  if (!res.ok) throw new Error(`API ${res.status}: ${await res.text()}`);
  return res.json() as Promise<T>;
}
EOF

cat > src/app/page.tsx <<'EOF'
import { publicEnv } from '@/lib/env';

type Health = { status: string; service: string; timestamp: string };

async function getHealth(): Promise<Health | null> {
  try {
    const res = await fetch(`${publicEnv.apiUrl}/health`, { cache: 'no-store' });
    return res.ok ? ((await res.json()) as Health) : null;
  } catch {
    return null;
  }
}

export default async function Home() {
  const health = await getHealth();
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-4 p-8">
      <h1 className="text-3xl font-bold">Garments One</h1>
      <p className="text-gray-600">Platform scaffold is running.</p>
      <div className="rounded-lg border p-4 text-sm">
        <div className="font-semibold">Backend status</div>
        {health ? (
          <div className="text-green-600">● {health.status} — {health.service}</div>
        ) : (
          <div className="text-red-600">● unreachable (is the backend running at {publicEnv.apiUrl}?)</div>
        )}
      </div>
    </main>
  );
}
EOF

cd ..

# -----------------------------------------------------------------------------
# DOCS
# -----------------------------------------------------------------------------
echo "▶ Writing docs/ …"
mkdir -p docs

cat > docs/README.md <<'EOF'
# Garments One — Documentation

| Doc | What it covers |
|-----|----------------|
| [SETUP.md](./SETUP.md) | First-time setup: prerequisites, Supabase project, env files |
| [RUNNING.md](./RUNNING.md) | How to run, build, lint and verify both services |
| [ARCHITECTURE.md](./ARCHITECTURE.md) | Repo layout, layering rules, auth flow |
| [ENVIRONMENT.md](./ENVIRONMENT.md) | Every environment variable and the secrets policy |
| [API.md](./API.md) | REST API conventions and endpoint reference |
| [CONTRIBUTING.md](./CONTRIBUTING.md) | Branching, commits, PR checklist |
| [ROADMAP.md](./ROADMAP.md) | Delivery phases and status |
EOF

cat > docs/SETUP.md <<'EOF'
# Setup

## Prerequisites
- Node.js >= 20 and npm
- git
- A Supabase project (https://supabase.com). Not required just to boot the scaffold,
  but needed for auth, database and file storage features.

## 1. Clone
```bash
git clone https://github.com/BARAKAHAI-team/garmentOne.git
cd garmentOne
```

## 2. Install dependencies
```bash
npm run install:all
```
This installs the root tooling, `backend/` and `frontend/`.

## 3. Create env files
```bash
npm run setup:env
```
This copies `backend/.env.example` to `backend/.env` and
`frontend/.env.local.example` to `frontend/.env.local` (existing files are not overwritten).

## 4. Get Supabase keys
In the Supabase dashboard: **Project Settings -> API**.

| Value | Goes in |
|-------|---------|
| Project URL | `backend/.env` `SUPABASE_URL` and `frontend/.env.local` `NEXT_PUBLIC_SUPABASE_URL` |
| `anon` public key | `frontend/.env.local` `NEXT_PUBLIC_SUPABASE_ANON_KEY` |
| `service_role` key | `backend/.env` `SUPABASE_SERVICE_ROLE_KEY` (**secret, backend only**) |

## 5. Run
See [RUNNING.md](./RUNNING.md).
EOF

cat > docs/RUNNING.md <<'EOF'
# Running the project

## Start everything
```bash
npm run dev
```
- Frontend: http://localhost:3000
- Backend:  http://localhost:4000

## Start individually
```bash
npm run dev:backend    # Express API with auto-reload (tsx watch)
npm run dev:frontend   # Next.js dev server
```

## Verify it works
```bash
curl http://localhost:4000/api/health
```
Expected response:
```json
{ "status": "ok", "service": "garments-one-backend", "uptime": 12, "timestamp": "..." }
```
Then open http://localhost:3000. The page shows the backend status (green = reachable).

## Other commands (run from repo root)
| Command | Purpose |
|---------|---------|
| `npm run build` | Build backend (tsc) and frontend (next build) |
| `npm run lint` | Lint both apps |
| `npm run typecheck` | Typecheck the backend |
| `npm --prefix backend run start` | Run the compiled backend (after build) |

## Troubleshooting
| Problem | Fix |
|---------|-----|
| Port 3000 or 4000 already in use | Stop the other process, or change `PORT` in `backend/.env` (and `NEXT_PUBLIC_API_URL` in the frontend) |
| Frontend shows "unreachable" | Backend is not running, or `NEXT_PUBLIC_API_URL` is wrong |
| Browser CORS error | Add the frontend origin to `CORS_ORIGIN` in `backend/.env` |
| "Supabase is not configured" | Fill in the Supabase keys, then restart the dev servers |
| Env changes not picked up | Restart the dev server; Next.js reads `.env.local` only at startup |
EOF

cat > docs/ARCHITECTURE.md <<'EOF'
# Architecture

## Repo layout
```
garmentOne/
├── backend/            Express REST API (TypeScript)
│   └── src/
│       ├── config/       env loading + validation (zod)
│       ├── lib/          third-party clients (Supabase)
│       ├── middleware/   auth, error handling
│       ├── routes/       URL -> controller mapping only
│       ├── controllers/  HTTP layer: parse request, call service, send response
│       ├── services/     business logic (no Express types here)
│       ├── validators/   zod schemas for request validation
│       ├── types/        shared TypeScript types
│       └── utils/        small helpers
├── frontend/           Next.js (App Router, Tailwind)
│   └── src/
│       ├── app/          routes/pages
│       ├── components/   reusable UI
│       ├── lib/          env, API client, Supabase browser client
│       └── types/        shared TypeScript types
└── docs/
```

## Layering rule (backend)
`route -> controller -> service -> Supabase`

- Routes only map URLs to controllers.
- Controllers handle HTTP only and contain no business rules.
- Services hold business logic and are the only layer that talks to Supabase.

## Auth flow
1. The frontend signs users in with Supabase Auth (browser client, anon key).
2. The frontend sends the access token to the backend: `Authorization: Bearer <jwt>`.
3. The backend `requireAuth` middleware verifies the token with Supabase and sets `req.user`.
4. Roles (user / seller / admin) will live in a `profiles` table keyed by `auth.users.id`.

## Data and files
- Database: Supabase Postgres.
- Files: Supabase Storage. Paid design files go in a **private** bucket and are served only
  through short-lived signed URLs after the purchase is verified.
- Moderated entities (questions, listings) carry a `status` field: pending / approved / rejected.
EOF

cat > docs/ENVIRONMENT.md <<'EOF'
# Environment variables

## Backend (`backend/.env`)
| Variable | Required | Secret | Notes |
|----------|----------|--------|-------|
| `NODE_ENV` | no | no | development / test / production |
| `PORT` | no | no | Default 4000 |
| `CORS_ORIGIN` | no | no | Comma-separated allowed origins. Default http://localhost:3000 |
| `SUPABASE_URL` | for Supabase features | no | Project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | for Supabase features | **YES** | Bypasses RLS. Backend only |

## Frontend (`frontend/.env.local`)
| Variable | Required | Secret | Notes |
|----------|----------|--------|-------|
| `NEXT_PUBLIC_API_URL` | no | no | Default http://localhost:4000/api |
| `NEXT_PUBLIC_SUPABASE_URL` | for auth | no | Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | for auth | no | Safe in browser only if RLS is enabled on all tables |

Anything prefixed `NEXT_PUBLIC_` is bundled into browser code, so never put a secret there.

## Secrets policy
- `.env` and `.env.*` are git-ignored. Only `*.example` files are committed.
- Never put the service role key in the frontend.
- If a secret is committed by mistake, rotate it in Supabase immediately. Deleting the commit is not enough.
EOF

cat > docs/API.md <<'EOF'
# API

Base URL (local): `http://localhost:4000/api`

## Conventions
- JSON request and response bodies.
- Protected routes need `Authorization: Bearer <supabase access token>`.
- Errors: `{ "error": "message" }` with an appropriate HTTP status (400, 401, 403, 404, 500).
- Request bodies are validated with zod in `backend/src/validators`.

## Endpoints

### GET /health
Public. Liveness check.

Response `200`:
```json
{ "status": "ok", "service": "garments-one-backend", "uptime": 12, "timestamp": "2026-01-01T00:00:00.000Z" }
```

## Adding a new endpoint
1. Add business logic in `services/<feature>.service.ts`.
2. Add the handler in `controllers/<feature>.controller.ts`.
3. Add the route in `routes/<feature>.routes.ts` and mount it in `routes/index.ts`.
4. Add a zod schema in `validators/` if it accepts input.
5. Document it in this file.
EOF

cat > docs/CONTRIBUTING.md <<'EOF'
# Contributing

## Branching
- `main` is always deployable. Do not push to it directly.
- Branch from `main`: `feature/<short-name>`, `fix/<short-name>`, `docs/<short-name>`.
- Reference the requirement ID where one exists, e.g. `feature/TECH-02-supabase-schema`.

## Commits
Use conventional commits:
```
feat: add questions list endpoint
fix: handle empty search query
docs: update setup steps
chore: bump dependencies
```

## Pull request checklist
- [ ] `npm run lint` and `npm run typecheck` pass
- [ ] `npm run build` passes
- [ ] No secrets or `.env` files in the diff
- [ ] New env variables added to `.env.example` and `docs/ENVIRONMENT.md`
- [ ] New endpoints documented in `docs/API.md`
EOF

cat > docs/ROADMAP.md <<'EOF'
# Roadmap

| Phase | Scope | Status |
|-------|-------|--------|
| 0 | TECH-01: frontend + backend scaffold, env loading, health endpoint, docs | Done |
| 1 | UI/UX: Home, Community, Blog, Designs, B2B, Profiles, Search, Auth, Admin shell | Next |
| 2 | Frontend functionality: navigation, search, filters, forms, responsive behaviour | |
| 3 | Backend: auth, users, database, Q&A, blogs, B2B, designs | |
| 4 | Marketplace: free/paid downloads, payments, invoices, commissions | |
| 5 | Admin panel: users, content, designs, B2B, payments, reports, SEO | |
| 6 | Integration and testing: mobile, security, performance, permissions | |
EOF

cat > README.md <<'EOF'
# Garments One

A one-stop digital platform for the garment industry: Q&A community, blog,
design marketplace and B2B portal.

| App | Path | Stack | Port |
|-----|------|-------|------|
| Frontend | `frontend/` | Next.js (App Router) + TypeScript + Tailwind | 3000 |
| Backend | `backend/` | Express + TypeScript | 4000 |

Services: Supabase (Postgres, Auth, Storage).

## Quick start
```bash
npm run install:all
npm run setup:env      # then fill in the Supabase keys
npm run dev
```
Check it: `curl http://localhost:4000/api/health` and open http://localhost:3000

## Documentation
Full docs live in [`docs/`](./docs/README.md): setup, running, architecture,
environment variables, API reference, contributing and roadmap.
EOF

# -----------------------------------------------------------------------------
# Commit (push is left to you so you stay in control of credentials)
# -----------------------------------------------------------------------------
git add -A
git -c user.name="${GIT_AUTHOR_NAME:-$(git config user.name || echo setup)}" \
    -c user.email="${GIT_AUTHOR_EMAIL:-$(git config user.email || echo setup@local)}" \
    commit -q -m "chore: scaffold frontend (Next.js) and backend (Express) — TECH-01"

cat <<EOF

Scaffold complete in $(pwd)

Next steps:
  npm run setup:env      # creates env files, then fill in your Supabase keys
  npm run dev            # frontend -> http://localhost:3000   backend -> http://localhost:4000/api/health
  git push -u origin main
EOF