# Garments One

The Home page shows the original platform scaffold and the live Express backend status. Choose **Journal** in the header to read articles. Blog, Industry news and Market rates are available inside Journal. Signed-in administrators can open **Admin → Journal** for the editor and moderation tools.

The Next.js frontend runs on port 3000 and the Express API runs on port 4000. The home page and health check work before Supabase and Cloudinary are connected. See [Integration and local update](docs/INTEGRATION.md) to update an existing checkout and [Roadmap](docs/ROADMAP.md) for the other planned platform modules.

## Try it without credentials

Install Node.js 24 LTS and npm. Open a terminal in this folder, beside this README and the root package.json. Run these commands in order.

```sh
npm run install:all
npm run demo
```

1. Open [Home](http://localhost:3000/). Confirm the backend status is green. Choose **Journal** and open a story.
2. Select **Sign in to comment**, choose **Reader**, select **Send code** and enter **123456**. Submit a comment. It will wait for approval.
3. Sign out using the exit icon in the header. Choose **Sign in**, then **Admin**, select **Send code** and enter **123456**. Open **Admin → Journal**.
4. Open **Comments** and approve the message. Return to the article to see it.
5. Choose **New article** to test writing, adding a cover, inserting an image, previewing and publishing. See [Editor guide](docs/JOURNAL.md) for the full workflow.

The demo runs only on the local machine. It uses a temporary PostgreSQL database, local sign-in fixtures and in-memory media. It sends no SMS and needs no provider credentials. Changes disappear when you stop the demo. All sample rates and stories are illustrative.

## Connect your project

Stop the demo with Ctrl+C. Follow [Setup](docs/SETUP.md) for the migration, provider settings and first admin. After installing dependencies and configuring the two environment files, use `npm run dev`.

| Area | Local address |
| --- | --- |
| Platform and backend status | [Home](http://localhost:3000/) |
| All articles | [Journal](http://localhost:3000/journal) |
| Blog | [Blog](http://localhost:3000/journal?kind=blog) |
| News | [Industry news](http://localhost:3000/journal?kind=news) |
| Rates | [Market rates](http://localhost:3000/market-rates) |
| Administration | [Admin](http://localhost:3000/admin) |
| Editor and moderation | [Journal admin](http://localhost:3000/admin/journal) |
| API health | [Health check](http://localhost:4000/api/health) |

## Verify the code

```sh
npm run typecheck
npm run lint
npm test
npm run build
```

To exercise the browser flows, stop any running demo or development servers, then run the following.

```sh
npx playwright install chromium
npm run test:browser
```

See [Running and testing](docs/RUNNING.md), [API](docs/API.md), [Architecture](docs/ARCHITECTURE.md) and [Environment](docs/ENVIRONMENT.md). The repository contains no live account keys, uploaded production photos or database dump.
