# Garment One Research & Development — Brand Assets

This folder holds the vector and raster brand identity package for **Garment One Research & Development**. All SVGs use pure outlined glyph paths (zero `<text>`, `<image>`, gradient, or filter dependencies) and are reproducibly built from the 512×512 monkey source (`frontend/public/chatbot-avatar.png`).

---

## Brand Colours & Contrast

| Token | Hex | Intended Use | Contrast Check |
|---|---|---|---|
| `ink` (`--ink-900`) | `#171717` | Tile fill, `GARMENT` wordmark on light, dark surfaces | `17.93:1` on `#ffffff`, `17.61:1` on `#fffdf6` |
| `ink-soft` (`--ink-800`) | `#242320` | Raised tile fill on reversed dark-background lockups | Subtle separation against `#171717` |
| `gold` (`--gold-500`) | `#e9b92e` | Monkey mark inside dark tile, `ONE` on dark backgrounds, tile border hairline (`40%` opacity) | `9.77:1` on `#171717` |
| `gold-deep` (`--gold-600`) | `#c99400` | `ONE` wordmark on light (`#ffffff` / `#fffdf6`) backgrounds | `2.72:1` on `#ffffff` *(accent brand mark exception; never use below header lockup size)* |
| `cream` (`--cream-50`) | `#fffdf6` | Primary light page surface | `17.61:1` with `#171717` |
| `white` | `#ffffff` | Header surface, `GARMENT` on dark reversed lockups, mono-white | `17.93:1` on `#171717` |
| `muted` (tagline light) | `#686868` | `RESEARCH & DEVELOPMENT` tagline on white/cream | `5.57:1` on `#ffffff`, `5.47:1` on `#fffdf6` |
| `on-dark-muted` | `#d4d1c9` | `RESEARCH & DEVELOPMENT` tagline on `#171717` | `11.75:1` on `#171717` |

*(Source colour note: `chatbot-avatar.png` uses `#fed325` and legacy `logo.png` used `#000000` / `#ffd200`. The vector suite normalises those into the exact site palette tokens above.)*

---

## Proportions, Clear Space & Minimum Sizes

- **Tile height (`H`)**: Anchor unit (`H = 80` in SVGs; corner radius `0.2 H`).
- **Clear space**: Leave at least **`0.5 H`** clear margin on all four sides when placing the logo near edges, headlines, or buttons.
- **Minimum sizes**:
  - Full horizontal lockup (`garment-one-logo.svg`): **`>= 160 px` wide** (tagline `RESEARCH & DEVELOPMENT` must never render smaller than this threshold).
  - Compact lockup (`garment-one-logo-compact.svg`): **`110 px – 160 px` wide** (mobile headers, tight cards).
  - Square mark (`garment-one-mark.svg`) / `favicon.svg`: **`>= 16 px`**.

---

## Variant Matrix

| Asset | Purpose |
|---|---|
| `garment-one-logo.svg` | Primary horizontal lockup on `#ffffff` or `#fffdf6` |
| `garment-one-logo-reversed.svg` | Horizontal lockup on `#171717` dark backgrounds (footer, dark hero, OG) |
| `garment-one-logo-compact.svg` / `-reversed.svg` | Tagline-free horizontal lockups for widths under ~160 px |
| `garment-one-logo-stacked.svg` / `-reversed.svg` | Tile centered above wordmark for social cards, stamps |
| `garment-one-mark.svg` | Rounded-square tile + monkey mark alone |
| `garment-one-monkey.svg`, `-black.svg`, `-white.svg` | Standalone monkey silhouette (gold, ink, white) for embroidery, tags, loaders |
| `garment-one-logo-mono-black.svg`, `-mono-white.svg` | Single-colour lockup with outlined tile frame for single-ink print & labels |
| `favicon.svg`, `favicon.ico` | Small-size thickened monkey mark for 16–48 px browser tabs |
| `apple-touch-icon.png`, `icon-192.png`, `icon-512.png` | Full-bleed opaque `#171717` app icons |
| `icon-maskable-512.png` | Full-bleed opaque icon with monkey safely inside central 80% circle safe zone |
| `og-image.png` | 1200×630 Open Graph share banner (`#171717` background, reversed lockup) |

---

## Do and Don't

- **Do** use `garment-one-logo-reversed.svg` directly on dark ink surfaces — never place a white box behind the standard logo.
- **Do** switch to `garment-one-logo-compact.svg` whenever the rendered lockup width drops to or below `160 px`.
- **Don't** stretch, skew, outline, add drop shadows, apply gradients, or recolour `GARMENT` and `ONE` outside the tokens above.
- **Don't** place `garment-one-logo.svg` on dark `#171717` backgrounds.

---

## Rebuilding Rasters

Every raster export is generated deterministically from the SVGs:

```bash
python scripts/build-brand.py
```

---

## Integration Change Map *(Not Applied — Assets Only)*

| Surface | Replace Existing Asset / Component | Target Asset |
|---|---|---|
| Header (`frontend/src/components/layout/Logo.tsx`) | Live-text `LogoMark` (`GARMENT ONE`) | Render `/brand/garment-one-logo.svg` on desktop, `/brand/garment-one-logo-compact.svg` on `< sm`, or inline `frontend/public/brand/Logo.tsx` |
| Footer (`frontend/src/components/layout/Footer.tsx`) | `<Logo variant="dark" />` / earlier white plate | `/brand/garment-one-logo-reversed.svg` directly on `bg-ink` (**no white background box**) |
| Sign-in dialog (`frontend/src/components/features/auth/LoginModal.tsx`) | `<LogoMark size="sm" />` | `/brand/garment-one-logo-compact.svg` (or `Logo` `variant="compact"`) |
| Favicon (`frontend/src/app/icon.svg` / `layout.tsx`) | Legacy `icon.svg` | Copy `/brand/favicon.svg` + `/brand/favicon.ico` |
| PWA / Web Manifest & Apple Touch Icon | Default Next icons | Point `manifest` icons to `/brand/icon-192.png`, `/brand/icon-512.png`, `/brand/icon-maskable-512.png`, and `/brand/apple-touch-icon.png` |
| Open Graph metadata (`frontend/src/app/layout.tsx`) | Missing `openGraph.images` | Point `openGraph.images` to `/brand/og-image.png` (`1200×630`) |
