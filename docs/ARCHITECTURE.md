# Garments One architecture

## Reader and editor

The existing Next.js App Router, React and Tailwind setup remains in place. The home page, filtered listings, article detail and market rates use server components. Search, type, category, tag and page are URL parameters. Uncached requests keep publishing decisions on the database clock. Loading boundaries allow the navigation and page frame to render before data arrives.

React Hook Form and Zod handle article and comment forms. TanStack Query manages sessions, moderation and administrative data. The project owns its shadcn-style Button and Input components. Tiptap loads only in the editor. The backend checks the node types, link protocols, nesting, image URLs and text length. The reader and preview render the same React elements from a restricted JSON document. No stored article HTML is injected into the page.

## Express and Supabase

The browser uses the existing Supabase browser client for sign-in. All journal business data goes through Express. Routes map requests to controllers, controllers parse Zod inputs, and services call the Supabase service-role client. Protected requests verify a bearer token with Supabase Auth. The server loads the profile, checks blocked status and requires the admin role on management routes. No API caller supplies their own database actor.

The migration enables RLS and restricts raw tables, the card view and RPC functions. A profile trigger and a one-time backfill handle new and existing Auth users. Profile role changes belong to the trusted project owner. The service-role functions use typed casts, a fixed search path and transaction boundaries.

## Data model

| Object | Role |
| --- | --- |
| profiles | Auth identity, display name, role and block status |
| blog_posts | Blog or news kind, slug, summary, Tiptap JSON body, cover, SEO, visibility, version and author |
| blog_categories, blog_tags, blog_post_tags | One category and up to twelve tags per published article |
| blog_media, blog_post_media | Cloudinary IDs and dimensions, delivery URL and links to every saved use |
| blog_comments | Plain text, display name, reviewer status, post and author references |
| market_rates | INR value per material, unit and reporting date |
| blog_audit | Admin actor, record, operation and timestamp |
| journal_cards | Read model with effective publication status, category, tags and approved comment counts |

Saves replace the post, tags and media references atomically. Updates and deletes require the last-read version. Scheduled posts become visible at publish_at according to PostgreSQL time. Public post requests exclude drafts and future dates even when a slug is known. Comment submission checks publication and the open-comments flag under a row lock. Limits apply at both the IP and account level. The admin action log excludes article and comment text.

## Images

The requested Cloudinary integration applies to journal images only. Express accepts a single bounded multipart file from an authenticated admin. Sharp checks format and dimensions, applies orientation, strips metadata and produces WebP. The Cloudinary SDK signs the upload using a random ID under garments-one/journal. Postgres stores only image references and metadata. Responsive image candidates use Cloudinary width, format and quality transforms.

Removing an article releases its media references. The Media screen lets an admin delete a file once all references have been removed. A database reservation blocks concurrent new references while Cloudinary invalidates and removes the asset. A failed removal remains visible for retry.

## Module boundaries

The root layout holds the header, footer and shared session provider. The home page calls only the health endpoint for its status panel. Journal stories, category lookups and rates load on their own pages. The main navigation treats article pages, both article types and the existing /market-rates URL as part of Journal.

The shared admin layout checks the session before showing admin tools. The /admin home links to the Journal module. The nested /admin/journal layout provides the article, comment, media, topic and rate navigation. Every management API request still passes through Express authentication and role checks.

The original project planned a Q&A community, design marketplace and B2B portal. The supplied scaffold contained no routes or database tables for them. See the [roadmap](ROADMAP.md). The current migration covers Journal and the profiles it needs.
