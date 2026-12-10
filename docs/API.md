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
