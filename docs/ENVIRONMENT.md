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
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | no | no | Digits-only WhatsApp number (with country code) for support links |

Anything prefixed `NEXT_PUBLIC_` is bundled into browser code, so never put a secret there.

## Secrets policy
- `.env` and `.env.*` are git-ignored. Only `*.example` files are committed.
- Never put the service role key in the frontend.
- If a secret is committed by mistake, rotate it in Supabase immediately. Deleting the commit is not enough.
