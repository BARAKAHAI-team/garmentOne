# Garments One · Industry Journal

This folder extends the supplied Garments One project. It includes the Next.js reader and editor, the Express API, a Supabase migration, Cloudinary image storage, and tests. The home page has a journal preview and a market-rate widget. The original health endpoint remains available.

## Try it without credentials

Install Node.js 24 LTS and npm. Open a terminal in this folder, beside this README and the root package.json. Run these commands in order.

```sh
npm run install:all
npm run demo
```

1. Open [the journal](http://localhost:3000/journal). Choose a story to read it.
2. Select **Sign in to comment**, choose **Reader**, select **Send code** and enter **123456**. Submit a comment. It will wait for approval.
3. Sign out using the exit icon in the header. Visit [Journal admin](http://localhost:3000/admin/journal) and select **Sign in**. Choose **Admin**, select **Send code** and enter **123456**.
4. Open **Comments** and approve the message. Return to the article to see it.
5. Choose **New article** to test writing, adding a cover, inserting an image, previewing and publishing. See [Editor guide](docs/JOURNAL.md) for the full workflow.

The demo runs only on the local machine. It uses a temporary PostgreSQL database, local sign-in fixtures and in-memory media. It sends no SMS and needs no provider credentials. Changes disappear when you stop the demo. All sample rates and stories are illustrative.

## Connect your project

Stop the demo with Ctrl+C. Follow [Setup](docs/SETUP.md) for the migration, provider settings and first admin. After installing dependencies and configuring the two environment files, use `npm run dev`.

| Area | Local address |
| --- | --- |
| Home preview | [Home](http://localhost:3000/) |
| All articles | [Journal](http://localhost:3000/journal) |
| Blog | [Blog](http://localhost:3000/journal?kind=blog) |
| News | [Industry news](http://localhost:3000/journal?kind=news) |
| Rates | [Market rates](http://localhost:3000/market-rates) |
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
