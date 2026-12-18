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
