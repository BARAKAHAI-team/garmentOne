# Platform roadmap

The original roadmap describes the product plan. The table distinguishes the functions present in this code from the remaining work.

| Phase | Original scope | Current implementation |
| --- | --- | --- |
| 0 | TECH-01 frontend and backend scaffold, environment loading, health endpoint and docs | Home, health check, Supabase clients, bearer authentication and documentation |
| 1 | Home, Community, Blog, Designs, B2B, Profiles, Search, Auth and Admin UI | Platform home, Journal, sign-in, admin entry and Journal management |
| 2 | Navigation, search, filters, forms and responsive behaviour | Shared navigation and Journal workflows |
| 3 | Authentication, users, database, Q&A, blogs, B2B and designs | Supabase authentication, profiles, Journal articles, news, comments, media and market rates |
| 4 | Marketplace downloads, payments, invoices and commissions | Planned |
| 5 | Admin tools for users, content, designs, B2B, payments, reports and SEO | Journal publishing, moderation, media, tags, categories, SEO and rates |
| 6 | Integration, mobile, permissions and performance testing | Local API and browser tests for the current platform and Journal. Hosted provider checks remain. |

Cloudinary stores Journal images. The original plan for private design files remains separate. Before launch, configure the providers, verify the first admin and follow the [connected checks](SETUP.md).
