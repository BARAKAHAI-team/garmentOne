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
