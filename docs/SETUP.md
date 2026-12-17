# Connect Supabase and Cloudinary

The production path uses Supabase Postgres and Auth and the Cloudinary image API. The isolated demo in the [root README](../README.md) works before you configure either provider.

## 1. Install and create the environment files

Use Node.js 24 LTS and npm. Open the extracted folder in a terminal. If you already installed dependencies for the demo, you can skip the first command.

```sh
npm run install:all
npm run setup:env
```

The second command creates `backend/.env` and `frontend/.env.local` from their examples. It preserves existing files on Windows, macOS and Linux.

## 2. Apply the SQL migration once

If this project already runs the Journal migration, skip this step. The navigation update uses the same schema.

1. Open your development project in Supabase. Confirm it is the intended database.
2. Open SQL Editor and paste the complete contents of [202612140001_journal.sql](../supabase/migrations/202612140001_journal.sql).
3. Run the full script as the project owner. Alternatively, include the file in your usual Supabase migration workflow. Use only one method.
4. Verify the tables exist. The following query should return zero articles on a fresh installation.

```sql
select count(*) from public.blog_posts;
```

The supplied scaffold has no schema. This migration creates UUID-based profiles for existing and new Auth users, journal tables, row-level security and service-role functions. It requires the Supabase roles, the auth.users table and Postgres 15 or newer. No demo data or default admin goes into Supabase.

**If your team already has a profile migration**, review the profile section with its owner before applying it. It expects public.profiles with id equal to auth.users.id and name, email, phone, role and blocked fields. Use one profile creation trigger. Reconcile existing column grants and any profile-edit flow with the migration’s restriction on direct client writes. If other journal tables already exist, compare the schemas in staging before applying the migration. The SQL runs in a single transaction and is intended for one application.

## 3. Set the keys

Use the same Supabase project URL for both apps. Copy its browser-safe publishable or legacy anon key into the frontend. Copy the server-side service role key into the backend. Keep all server secrets outside version control.

In Cloudinary, select the intended product environment. Copy its cloud name, API key and API secret to the backend file. The backend signs each upload and uses the same account for removal. An unsigned upload preset is unnecessary.

Example backend file with placeholders

```dotenv
NODE_ENV=development
PORT=4000
CORS_ORIGIN=http://localhost:3000
SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVER_KEY
CLOUDINARY_CLOUD_NAME=YOUR_CLOUD_NAME
CLOUDINARY_API_KEY=YOUR_API_KEY
CLOUDINARY_API_SECRET=YOUR_API_SECRET
```

Example frontend file with placeholders

```dotenv
NEXT_PUBLIC_API_URL=http://localhost:4000/api
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_BROWSER_KEY
```

## 4. Enable sign-in

In Supabase Authentication, configure the site URL and allow the sign-in return path for the frontend origin. For local development, allow `http://localhost:3000/sign-in**` to preserve the encoded internal destination. Restrict deployed origins to trusted domains.

- For Google, enable the Google provider with its client ID and secret. Register the callback URL provided by Supabase with Google. The browser client completes the PKCE exchange on the sign-in page.
- For mobile OTP, enable phone authentication, connect the SMS provider, and configure OTP expiry, throttling and approved message templates for the target region. Phone numbers include the country code.

Readers can browse without an account. Administrators and commenters need at least one configured provider. Use an identity you have verified for the first admin.

## 5. Start both apps and promote the first administrator

```sh
npm run dev
```

1. Sign in at [the journal](http://localhost:3000/journal) with the intended admin account.
2. In Supabase Authentication, copy the user UUID. Check the account carefully.
3. In the SQL Editor replace the placeholder below with that exact UUID and run the statement. Check that exactly one expected profile is returned.

```sql
update public.profiles
   set role = 'admin', updated_at = now()
 where id = 'REPLACE_WITH_VERIFIED_USER_UUID'::uuid
 returning id, name, role, blocked;
```

4. Refresh the page. Choose **Admin → Journal** or open [Journal admin](http://localhost:3000/admin/journal) and create a category and a first article. The menu also includes Comments, Media, Categories & tags and Market rates.

Role assignment stays in the database. Never grant administration based on a browser field or a user-editable OAuth attribute.

## 6. Check with real services

- Upload a test image. Confirm that the Media screen displays it and Cloudinary has an asset whose public ID begins with `garments-one/journal/`.
- Save a draft and verify a private browser window cannot read it. Publish it, verify the image and try scheduling a second article.
- Use a separate reader account to submit a comment. Confirm only the approved message becomes public.
- Remove the test image from every saved article before deleting it in Media. Verify removal in the Cloudinary console.
- For deployed builds, set the public site URL and API URL before building Next.js. Both the Next.js server and the browser must reach the Express URL. Set CORS and Supabase redirect origins to the actual HTTPS frontend. Run the production servers behind your normal TLS endpoint.
