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
