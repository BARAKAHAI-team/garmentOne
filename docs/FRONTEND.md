# Frontend Architecture (`frontend/`)

Client-side Next.js App Router UI for Garments One, currently backed by typed mock data and `localStorage` persistence for interactive flows.

## Routes

| Route | Purpose | Auth required |
|---|---|---|
| `/` | Home page: hero, studio toolkit, interactive pattern showcase, calculator workbench, custom job workflow, featured shop items, latest journal posts | No |
| `/patterns` | Full pattern & digital kit catalog with category tabs, filters (`category`, `type`, `format`, `sort` in URL query params) | No to browse; Download / Add to bag / Wishlist require sign-in |
| `/patterns/[category]` | Category-scoped pattern catalog (`mens`, `womens`, `kids`, `innerwear`) | No to browse |
| `/patterns/[category]/[slug]` | Pattern detail page with gallery, file formats, license terms, optional brown-sheet print add-on, and related patterns | No to browse |
| `/calculator` | Woven (meters) and knitted (kg) fabric consumption and cost estimator | No |
| `/jobs/new` | Custom job order form with client-side file validation (PDF/JPG/PNG/XLSX/XLS/DOC/DOCX, 10 MB, max 5 files) and generated Job ID | Yes |
| `/shop` | Apparel catalog with category tabs and filters (`category`, `size`, `color`, `priceRange`, `sort` in URL query params) | No to browse |
| `/shop/[slug]` | Product detail page with colour and size variant selectors, size chart modal, stock status, quantity stepper, and wishlist toggle | No to browse; Add to bag / Wishlist require sign-in |
| `/journal` | Industry journal listing with category filter (`?category=...`) | No |
| `/journal/[slug]` | Long-form article reader with Web Share / copy-link button and related articles | No |
| `/bag` | Shopping bag split into Digital downloads and Physical items, shipping calculation (`₹80` flat, free at `₹1,500+`), checkout link | Yes |
| `/checkout` | Contact details, conditional delivery address picker/form (shown only for physical or `print_addon` items), mock Razorpay checkout trigger | Yes |
| `/checkout/success` | Order confirmation view showing order number, stubbed digital download buttons, and dispatch status | Yes |
| `/account` | Profile edit form and sign out | Yes |
| `/account/orders` | User order history table | Yes |
| `/account/orders/[id]` | Order detail with 4-step status progress (`Placed`, `Packed`, `Shipped`, `Delivered`), Shadowfax tracking copy & link | Yes |
| `/account/downloads` | Claimed free and purchased digital files with remaining download counter (`X of 5 downloads left`) | Yes |
| `/account/wishlist` | Saved patterns and products with move-to-bag and remove actions | Yes |
| `/account/addresses` | Saved delivery addresses with add, edit, delete, and set default | Yes |
| `/account/jobs` | User's custom job enquiries list | Yes |
| `/account/jobs/[id]` | Job order detail view with brief and attached files | Yes |
| `/auth/callback` | Supabase OAuth PKCE code-exchange callback route | No |
| `/admin` | Admin overview dashboard (auto-redirected on sign-in for admin email) | Admin |
| `/admin/patterns` | Admin CRUD for patterns, thumbnails, and private `pattern-files` uploads | Admin |
| `/admin/products` | Admin CRUD for clothing products, photos, variants, and size charts | Admin |
| `/admin/journal` | Admin CRUD for news & blog posts | Admin |
| `/admin/orders` | Admin order status & Shadowfax tracking manager | Admin |
| `/admin/jobs` | Admin custom job enquiry review, quoting, and attachment downloads | Admin |
| `/terms`, `/privacy`, `/refunds`, `/shipping` | Static policy pages | No |

## Component & Source Folders

- `frontend/src/app/`: Route segments, `layout.tsx`, `globals.css` (Tailwind v4 `@theme` design tokens), `icon.svg`, `not-found.tsx`, `error.tsx`, `loading.tsx`.
- `frontend/src/components/ui/`: Reusable primitives (`Button`, `Badge`, `Input`, `Textarea`, `Select`, `Card`, `FeatureTile`, `SectionHeading`, `ProgressSteps`, `ProductImage`, `Modal`, `Drawer`, `Tabs`, `Accordion`, `Skeleton`, `Breadcrumbs`, `QuantityStepper`, `Price`, `StatusText`, `Notice`, `StateViews`) — re-exported via `src/components/ui/index.ts`.
- `frontend/src/components/motion/`: Reusable Framer Motion wrappers (`Reveal`, `StaggerGrid`, `StaggerItem`, `HoverLift`, `AnimatedNumber`) — re-exported via `src/components/motion/index.ts`.
- `frontend/src/components/graphics/`: Custom interactive atelier SVG illustrations (`HeroAtelierGraphic`).
- `frontend/src/components/layout/`: Global shell (`Header`, `MobileNav`, `Footer`, `Logo`, `Container`, `PolicyPageLayout`).
- `frontend/src/components/features/`: Domain UI modules (`auth`, `home`, `pattern`, `shop`, `calculator`, `journal`, `bag`, `jobs`, `account`).
- `frontend/src/context/`: Client state providers (`ToastProvider`, `AuthProvider`, `BagProvider`, `WishlistProvider`, `Providers`).
- `frontend/src/data/`: Static typed mock datasets (`patterns.ts`, `products.ts`, `journal.ts`, `account.ts`).
- `frontend/src/lib/`: Utilities (`cn.ts`, `format.ts`, `config.ts`, `env.ts`, `api.ts`, and `data.ts`).
- `frontend/src/types/`: Shared TypeScript domain interfaces.

## How the Mock Data Layer Works

1. Components and pages never import files from `src/data/` directly; all reads and mutations go through async functions in `frontend/src/lib/data.ts`.
2. In the browser (`typeof window !== 'undefined'`), `data.ts` runs `simulateLatency()` (180–400 ms) so loading skeletons, pending states, and error retries are exercisable.
3. Mutations (`claimFreePatternDownload`, `createMockOrder`, `triggerEntitlementDownload`, `saveAddress`, `deleteAddress`, `setDefaultAddress`, `submitJobOrder`) persist to `localStorage` keys (`g1_mock_*_v1`) seeded from `src/data/account.ts`.
4. `AuthProvider`, `BagProvider`, and `WishlistProvider` also persist mock state to `localStorage` via `useSyncExternalStore` so SSR and client hydration stay consistent.

## Functions in `frontend/src/lib/data.ts` to Replace with Real API Calls

Replace each function body with calls to `api()` from `frontend/src/lib/api.ts` (passing the Supabase JWT where required):

- `getPatternCategories()` -> `GET /api/patterns/categories`
- `getPatterns(filters)` -> `GET /api/patterns`
- `getPattern(slug, category)` -> `GET /api/patterns/:slug`
- `getRelatedPatterns(pattern, limit)` -> `GET /api/patterns/:slug/related`
- `claimFreePatternDownload(pattern)` -> `POST /api/downloads/claim` (returns signed R2 URL)
- `getProducts(filters)` -> `GET /api/products`
- `getProduct(slug)` -> `GET /api/products/:slug`
- `getPosts(category)` -> `GET /api/posts`
- `getPost(slug)` -> `GET /api/posts/:slug`
- `getMyOrders()` -> `GET /api/me/orders`
- `getMyOrder(orderIdOrNumber)` -> `GET /api/me/orders/:id`
- `getMyEntitlements()` -> `GET /api/me/downloads`
- `triggerEntitlementDownload(entitlementId)` -> `POST /api/me/downloads/:id/url` (returns signed R2 URL)
- `getMyAddresses()` -> `GET /api/me/addresses`
- `saveAddress(input)` -> `POST /api/me/addresses` or `PUT /api/me/addresses/:id`
- `deleteAddress(id)` -> `DELETE /api/me/addresses/:id`
- `setDefaultAddress(id)` -> `PATCH /api/me/addresses/:id/default`
- `getMyJobOrders()` -> `GET /api/me/jobs`
- `getMyJobOrder(idOrNumber)` -> `GET /api/me/jobs/:id`
- `submitJobOrder(input)` -> `POST /api/jobs` + R2 signed upload URLs
- `createMockOrder(input)` -> Razorpay order creation + signature verification (`POST /api/checkout/verify`)

Also replace mock `AuthProvider` / `LoginModal` flows with Supabase Auth (`signInWithOAuth` and phone OTP), and sync `BagProvider` / `WishlistProvider` with backend endpoints when logged in.
