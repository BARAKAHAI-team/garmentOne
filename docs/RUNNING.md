# Run and test

Use Node.js 24 LTS with npm. The supplied Supabase and root tooling require Node 22 or later. The supported engines here are Node 22.13+ within the 22 release line, or Node 24+. Run commands from the root folder. Do not start the connected and demo servers simultaneously.

| Command | Purpose |
| --- | --- |
| npm run install:all | Clean dependency installs using all three package locks |
| npm run demo | Run local fixtures, demo API and Next on ports 4000 and 3000 |
| npm run setup:env | Create missing environment files without replacing existing values |
| npm run dev | Run the connected Express server and Next.js |
| npm run dev:backend | Run Express with file watching |
| npm run dev:frontend | Run Next.js only |
| npm run typecheck | Check TypeScript in the API, its tests, and the frontend |
| npm run lint | Check backend, backend tests and frontend |
| npm test | Run API, database, permission, image and SDK tests locally |
| npx playwright install chromium | Install the optional test browser once |
| npm run test:browser | Start a fresh demo and run the six Chromium workflows |
| npm run build | Compile the API and build the production frontend |
| npm --prefix backend start | Run the compiled Express server |
| npm --prefix frontend start | Run the built Next.js site |

Run the two production start commands in separate terminals after a build. The demo is a development fixture. The production entry point does not import the demo server. An existing Chromium executable can be used for browser tests by setting CHROMIUM_PATH.

## Verification boundaries

The backend tests apply the real migration to an isolated PGlite PostgreSQL engine. A loopback bridge implements the Supabase calls used by the journal. It runs the SQL functions with the service role and tests denial under the anonymous and authenticated database roles. Browser tests use sample sign-in sessions and local images. The separate Cloudinary test exercises the installed SDK’s signed multipart requests against a local HTTP receiver.

The tests do not contact a hosted project, send an SMS or use Google credentials. Complete the [provider checks](SETUP.md) with your own development accounts before release.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Home reports the backend is unreachable | Check that Express is running and NEXT_PUBLIC_API_URL includes /api. Open http://localhost:4000/api/health with the default settings. |
| Port 3000 or 4000 in use | Stop the other process. For connected development, match PORT, NEXT_PUBLIC_API_URL and CORS_ORIGIN to the ports in use. Restart after editing environment files. |
| API health works, journal does not | Check the database keys, schema migration and project URL. Health only confirms Express is running. |
| Blank journal on a fresh connected project | Create a category and publish the first article. Demo rows stay separate. |
| Browser CORS error | Match CORS_ORIGIN to the exact scheme, host and port of the frontend. |
| Sign-in does not return to the article | Review the permitted redirect paths and the provider callback in Supabase. |
| No access to admin | Verify the account UUID in profiles, role admin and blocked false. Refresh after changing roles. |
| Image rejected | Check file size, extension, actual image format, pixel count and Cloudinary configuration. |
| Topic or media cannot be deleted | Remove references from all posts, including drafts and scheduled articles, then save them. |
| Build fails after moving a checkout | Run the clean dependency installation from the new root. Stop running dev servers before rebuilding. |
| Local sample session expired | Restart the demo and sign in again. The fixture data is disposable. |
