# Integrating Journal into Garments One

## What changed

The original main (1) archive had a home page showing the backend status, an Express health endpoint, environment helpers and Supabase clients. It had no implemented header, admin dashboard, community, design marketplace or B2B screens. The Journal archive and main (2) contained identical source files. Both rendered Journal on the home route.

This integration restores the original home content inside one shared layout. The header uses the supplied Garments One branding. Home and Journal stay visible on desktop and mobile. Admin appears for signed-in administrators. There are no additional top-level tabs for Blog, Industry news or Market rates. Their existing URLs and management tools remain available.

| Entry | Path | Expected result |
| --- | --- | --- |
| Logo or Home | `/` | Garments One, the platform message and live backend status |
| Journal | `/journal` | All stories, search, topics and a rate widget |
| Blog or Industry news inside Journal | `/journal?kind=blog` or `/journal?kind=news` | A filtered list |
| Story | `/journal/[slug]` | Article and comments |
| Market rates inside Journal | `/market-rates` | The latest published prices |
| Admin | `/admin` | Protected administration page with a Journal entry |
| Admin → Journal | `/admin/journal` | Articles, comments, media, categories and tags, and rates |

Existing direct links to Journal and its admin pages still work. The Express health handler, Journal APIs, Supabase migration and provider settings are unchanged from main (2). A database that already runs Journal needs no new migration for this update.

## Option A. Update the folder you used for the PR

Use Node.js 24 and npm. The updater is a separate file supplied with the project. It includes the source changes, so you can use it without extracting the full project.

1. Stop the running app. Place `Apply-GarmentsOne.mjs` **beside** your existing project folder. For example, if your checkout is `C:\work\garmentOne`, save the script as `C:\work\Apply-GarmentsOne.mjs`.
2. Open a terminal inside your current project root. Confirm you can see `package.json`, `frontend` and `backend`. Use your PR branch if the PR is open. If it has merged, start a fix branch from your updated main. Check `git status` before applying the update.
3. Preview the affected files and apply the update.

```sh
node ../Apply-GarmentsOne.mjs --dry-run
node ../Apply-GarmentsOne.mjs
```

If you keep the script elsewhere, use its full path in quotes in place of `../Apply-GarmentsOne.mjs`. The working directory determines which checkout is updated. The script supports the two supplied Journal versions and the original scaffold.

Before the first write it compares affected paths with the uploaded versions, allowing Windows line endings. It stops if a file to be replaced contains unfamiliar edits. In that case, keep your changes and compare the named file with the integrated ZIP. You can also apply the update to a clean copy and merge your work with Git.

The updater backs up replaced files in a sibling directory and records the files it adds. Save the printed backup path. Running it again on the integrated project makes no further changes. It leaves unrelated files, local credentials, Git metadata, dependencies and databases alone. It does not commit, push or modify a PR.

4. Review and test the changes.

```sh
git status --short
git diff --stat
npm run install:all
npm run demo
```

The dependency install recreates the three node_modules folders from the lockfiles. Open [Home](http://localhost:3000/), choose **Journal** and verify the article list. Select **Sign in → Admin → Send code** and enter **123456** in the local demo. Choose **Admin → Journal** and verify the editor. Sign out and repeat with **Reader** to confirm the admin controls are hidden.

Stop the demo before running the [verification commands](RUNNING.md). Review both modified and newly added files before committing to your branch. Keep the updater and backups outside Git.

### Undo the update

Stop the app. In the same checkout use the exact restore command printed during installation. Substitute the actual backup folder below. The preview is optional.

```sh
node ../Apply-GarmentsOne.mjs --restore "../garmentOne-before-journal-XXXXXX" --dry-run
node ../Apply-GarmentsOne.mjs --restore "../garmentOne-before-journal-XXXXXX"
```

Restore puts back the previous file contents and removes unchanged files that this installation added. It stops before changing files if it finds later edits to those paths. Keep the backup until you have verified the result. Restore can leave empty directories. If the package locks changed, reinstall the dependencies for the restored version.

## Option B. Run the complete project separately

Extract the ZIP to a new location, open the enclosed `garmentOne` directory, then follow the [quick start](../README.md). The complete project already contains all changes. The Git history remains in your original checkout.

## Connect existing services

For a configured checkout, stop the demo and run `npm run dev`. For a clean installation use [Setup](SETUP.md). `npm run setup:env` only creates missing environment files. Compare existing files with their examples for missing keys. Demo accounts, images and articles are temporary. They never populate your hosted database.
