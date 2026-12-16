# Environment reference

Use `npm run setup:env` from the root. See the [connection guide](SETUP.md) for the full sequence.

## Express server

| Variable | Purpose |
| --- | --- |
| NODE_ENV | development, test or production |
| PORT | API listener, default 4000 |
| CORS_ORIGIN | Comma-separated trusted frontend origins, without trailing slashes |
| SUPABASE_URL | Supabase project URL |
| SUPABASE_SERVICE_ROLE_KEY | Server-only credential used by the API. Keep out of all client code. |
| CLOUDINARY_CLOUD_NAME | Product environment used for journal images |
| CLOUDINARY_API_KEY | Cloudinary signing key ID |
| CLOUDINARY_API_SECRET | Server-only signing secret |

## Next.js frontend

| Variable | Purpose |
| --- | --- |
| NEXT_PUBLIC_API_URL | Absolute API base including /api, reachable from Next and the browser |
| NEXT_PUBLIC_SITE_URL | Public site origin used for canonical URLs, social sharing and sitemap |
| NEXT_PUBLIC_SUPABASE_URL | Same project URL as the backend |
| NEXT_PUBLIC_SUPABASE_ANON_KEY | Browser-safe Supabase anon or publishable key |

The frontend public variables are included in the build. Restart the dev servers after changes and rebuild for production. The demo launcher injects its own loopback configuration and sets NEXT_PUBLIC_JOURNAL_DEMO. Leave this demo flag unset in connected environments.

Ignore local env files in Git. Only placeholder examples belong in the repository. If a private key is disclosed, rotate it at its provider.
