# Garments One — Visual & Photography Asset Requirements

This document tracks visual assets that need final studio or brand replacements before production launch.

## 1. Logo (Reversed Light-on-Dark SVG)

- **File needed:** `/frontend/public/logo-dark.svg` (and ideally `/frontend/public/logo.svg` for crisp vector rendering at any zoom).
- **Spec:** Exact serif wordmark `"GARMENTS ONE"`, `"GARMENTS"` in `#ffffff` and `"ONE"` in `#e9b92e`, transparent background, clean vector outlines.
- **Current interim:** [Footer.tsx](file:///c:/Users/Musharraf/Documents/garmentOne/frontend/src/components/layout/Footer.tsx) renders `/logo.png` inside a `#ffffff` `6px`-radius container plate (`12px` vertical / `16px` horizontal padding).

## 2. Store Product Photography (`Shop`)

Current `/images/prod-*.jpg` files in `frontend/public/images/` are temporary placeholder renders and should be replaced with real studio photographs uploaded via `/admin/products` (`public-assets` bucket).

- **Aspect ratio:** Fixed `4:5` portrait framing
- **Minimum width:** `1600 px` (height `2000 px`)
- **Lighting & background:** Consistent neutral daylight studio lighting across all SKUs; matching backdrop and uniform camera angle
- **Shot list:** One clear front hero shot per product (`classic-cotton-tshirt`, `mens-oxford-casual-shirt`, `womens-everyday-cotton-kurta`, `heavyweight-240gsm-tee`, `mens-twill-chino-trousers`, `studio-twill-work-apron`, `womens-linen-blend-tunic-shirt`, `french-terry-studio-track-pants`, `heavy-canvas-chore-jacket`), plus detail shots uploaded in gallery if desired.

## 3. Journal Article Covers

- When an article has no article-specific photograph (`posts.image_url` is `null`), [JournalCover.tsx](file:///c:/Users/Musharraf/Documents/garmentOne/frontend/src/components/graphics/JournalCover.tsx) generates a unique technical cover per article in the hero's drafting language (yarn cone, armhole balance check, 44" vs 58" marker lay, shrinkage grid, tech-pack POM sheet, weave cross-section).
- Whenever a real documentary photograph exists for a specific article (e.g. mill floor, cutting room, fabric inspection), upload it directly on `/admin/journal` (`image_url`) — never reuse the same photo across two articles.
