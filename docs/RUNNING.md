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
