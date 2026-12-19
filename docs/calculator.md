# Fabric Consumption Calculator

## Architecture Overview

The Garments One fabric consumption calculator is a **data-driven, server-authoritative costing engine**. Each garment type (starting with `Shirt` v2) is modelled as a versioned JSON definition containing sections, component groups, fields, component/field `visible_if` expressions, allowances, named constants, term formulas, assignable components, fabric groups (`main`, `contrast_1`, `contrast_2`, `bias`), and a multi-step consumption pipeline (`ready -> buffer -> shrinkage -> margins`) plus optional `pipeline_overrides`.

All formula parsing and evaluation happens strictly on the server (`backend/src/calculator/` and the standalone Next.js API mirror under `frontend/src/lib/calculator/server/`) using an AST whitelist evaluator—no proprietary formulas, constants, allowances, buffers, or cut-size terms are ever sent to browsers. The `/calculator` Next.js frontend renders forms and the contrast assignment matrix dynamically from the stripped public schema, evaluates UI visibility rules using a small client JSON AST interpreter (`frontend/src/lib/calculator/visibility.ts`), debounces recalculations cleanly, persists drafts locally (`go.calc.draft.v1`, schema v2), and generates deterministic `.pdf` and `.xlsx` reports for saved user estimates pinned to the exact immutable garment version and calculation mode used.

## Contrast and Bias Fabrics Model

Every cut garment piece (`component.piece`) belongs to **exactly one fabric group**:

- `main`: Main fabric (3% allowance buffer)
- `contrast_1`: Contrast fabric 1 (20% allowance buffer)
- `contrast_2`: Contrast fabric 2 (20% allowance buffer)
- `bias`: Bias trim (20% allowance buffer)

Rules:
- All contrast and bias fabrics share the main fabric's length/width shrinkage percentages (`shrink_len`, `shrink_wid`), while each fabric uses its own width (inch) and optional printing/embroidery margins (cm).
- Hidden optional components (e.g. `pocket` when `pocket_qty == 0`) are ignored by the engine and hidden in the assignment matrix so non-existent parts never trigger contrast fabric usage.
- Total cut area across all used fabrics always equals total visible component area (strict conservation, zero double counting).

## The Workbook Bug and the Two Modes (`corrected` vs `excel_compat`)

The client's reference workbook (`CONSUMPTION FORMAT.xlsx`, sheet `FORMULA-dont touch`) contains a bug in cell `H5`:

```
H5 = (H11 - H42 - H67 - H91) * 3% + H11
```

It subtracts contrast lengths only inside the `3%` buffer multiplier, then adds the **full** all-parts main length `H11` back. As a result, moving pieces to contrast barely reduces main fabric (for example, moving Top collar to Contrast 1 at 56 in reduces main by only `0.09 cm` instead of the actual `3.11 cm`), and subtracts lengths computed on differing fabric widths directly.

The calculator supports two modes via `CALC_CONTRAST_MODE`:

1. **`corrected` (default):** Each fabric is computed strictly from the pieces assigned to it (`area / width_cm`), then buffered, shrunk, and margined. Total fabric area equals total component area across all used fabrics. Also computes `main_saving_cm` (main fabric all-on-main minus main as assigned).
2. **`excel_compat`:** Keeps contrast/bias pipelines identical and overrides only the `main` pipeline (`pipeline_overrides.excel_compat.main` in `shirt.json`) to replicate cell `H5` (`total_area / width_cm` as `ready_cm`, then `ready_cm + (ready_cm - others_ready_cm) * buffer`), without replicating the workbook's `N6` contrast-margin pointer typo or double yoke removal.

When all pieces remain on `main`, `corrected` and `excel_compat` produce identical results. Saved estimates store `result.mode` so reprints reproduce identically.

## Environment Variables & Changing Defaults

Configure in `backend/.env` and `frontend/.env.local` (or deployment environment variables):

| Variable | Default | Purpose |
|---|---|---|
| `CALC_CONTRAST_ENABLED` | `true` in dev/staging (`false` only when explicitly set `'false'` or unset in production) | Controls `features.contrast` in `GET /api/v1/calculator/garments`. When `false`, the Contrast and bias fabrics UI section and link stay hidden. |
| `CALC_CONTRAST_MODE` | `corrected` | Sets the contrast pipeline mode: `corrected` (area-conserving model) or `excel_compat` (workbook `H5` compatibility). Change this env var and restart/redeploy to flip the default calculation mode for new calculations and estimates. |
| `CALC_BREAKDOWN_MODE` | `areas` | `areas` (default) exposes only public part-area breakdown items; `full` also includes internal `*_cut` terms and `shrink_factor`. |
| `CALC_STORE_MODE` | `auto` | `auto` uses Supabase Postgres tables (`calc_*`) when present and falls back to the in-memory store if unmigrated; `supabase` requires migrated DB tables; `memory` isolates tests. |
| `COMPANY_NAME` | `Garments One Research & Development Pvt. Ltd.` | Printed in the footer of generated PDF and Excel costing reports. |

## Comparing Modes via Admin Endpoint

Admins can compare both modes side by side on any input/assignment combination using:

```http
POST /api/v1/admin/calculator/garments/shirt/compare
Authorization: Bearer <admin-jwt>
Content-Type: application/json

{
  "inputs": { ... },
  "assignments": { "collar.top": "contrast_1" }
}
```

The endpoint returns `{ slug, version, status, corrected, excel_compat, differences }` with per-fabric `corrected_cm`, `excel_compat_cm`, and `diff_cm`.

## Publishing a Garment Version (CLI)

1. Validate definition, visibility ASTs, groups, and pipeline overrides:
   ```bash
   npm --prefix backend run calc:cli -- validate definitions/shirt.json
   ```
2. Run preset self-checks:
   ```bash
   npm --prefix backend run calc:cli -- test definitions/shirt.json
   ```
3. Publish a new immutable version in Supabase Postgres:
   ```bash
   npm --prefix backend run calc:cli -- seed definitions/shirt.json --notes "Contrast 1, Contrast 2 and Bias support (v2)"
   ```
   Seeding computes a canonical SHA-256 hash (`definition_hash`) and is idempotent—identical definitions never create duplicate versions, while prior estimates remain pinned to their stored version snapshot.

## Regenerating Golden Fixtures

```bash
python backend/tools/dump_golden.py --dump backend/tests/fixtures/shirt_golden.json
```

Generates `shirt_golden.json`, `shirt_contrast_golden.json`, and `shirt_visibility_cases.json` (768 field checks + 576 component checks). If LibreOffice (`soffice`) is unavailable, the script uses `ref_calcuator/consumption_engine.py` alongside the exact workbook formula model (`FORMULA!H5..O8`) and records a note in the fixture metadata.
