# Fabric Consumption Calculator

## Architecture Overview

The Garments One fabric consumption calculator is a **data-driven, server-authoritative costing engine**. Each garment type (starting with `Shirt` v1) is modelled as a versioned JSON definition containing sections, fields, allowances, named constants, term formulas, assignable components, fabric groups, and a multi-step consumption pipeline (`ready -> buffer -> shrinkage -> margins`). All formula parsing and evaluation happens strictly on the Express backend (`backend/src/calculator/`) using an AST whitelist evaluator—no proprietary formulas, constants, allowances, or cut-size terms are ever sent to browsers. The `/calculator` Next.js frontend renders forms dynamically from the stripped public schema, evaluates UI visibility rules using a small client JSON AST interpreter (`frontend/src/lib/calculator/visibility.ts`), debounces recalculations cleanly, persists drafts locally (`go.calc.draft.v1`), and generates deterministic `.pdf` and `.xlsx` reports for saved user estimates pinned to the exact immutable garment version used.

## Adding or Updating a Garment Definition

Adding a new garment (such as trousers or kurtas) requires **no code changes**:

1. Author a JSON file following `backend/definitions/shirt.json` (`schema_version: 1`). Ensure every non-auto term includes `"public": true | false`, piece shares per component sum to `1.0`, and presets contain only valid field keys.
2. Validate locally via the CLI:
   ```bash
   npm --prefix backend run calc:cli -- validate definitions/pant.json
   ```
3. Run preset self-checks:
   ```bash
   npm --prefix backend run calc:cli -- test definitions/pant.json
   ```
4. Seed and publish an immutable version in Supabase Postgres:
   ```bash
   npm --prefix backend run calc:cli -- seed definitions/pant.json --notes "Initial pant release"
   ```
   Seeding computes a canonical SHA-256 hash (`definition_hash`) and is idempotent—identical definitions will not create duplicate versions.

## Environment Variables (`backend/.env`)

| Variable | Default | Purpose |
|---|---|---|
| `CALC_CONTRAST_ENABLED` | `false` | Controls `features.contrast` in `GET /api/v1/calculator/garments`. When `false`, the contrast/bias assignment switch stays hidden in the UI while findings #1–#3 remain pending client confirmation. |
| `CALC_BREAKDOWN_MODE` | `areas` | `areas` (default) exposes only public part-area breakdown items; `full` also includes internal `*_cut` terms and `shrink_factor`. |
| `CALC_STORE_MODE` | `auto` | `auto` uses Supabase Postgres tables (`calc_*`) when present and gracefully falls back to an in-memory seeded store if tables are unmigrated; `supabase` requires migrated DB tables; `memory` isolates local tests. |
| `COMPANY_NAME` | `Garments One Research & Development Pvt. Ltd.` | Printed in the footer of generated PDF and Excel costing reports. |

## Regenerating Golden Fixtures

When `CONSUMPTION_FORMAT.xlsx` and LibreOffice (`soffice`) are available, regenerate both the 12-case golden parity fixture and the 768-case visibility grid fixture using:

```bash
python backend/tools/dump_golden.py --dump backend/tests/fixtures/shirt_golden.json /path/to/CONSUMPTION_FORMAT.xlsx
```

Running the script without the workbook falls back cleanly to `ref_calcuator/consumption_engine.py` and preserves the workbook sanity numbers for cross-verification.

## Open Decisions

| Decision | Default Implemented |
|---|---|
| Contrast fabric behaviour (sheet finding #1) | Engine uses per-fabric `area / width`; **contrast UI hidden behind `CALC_CONTRAST_ENABLED=false`** |
| Zero-size / unused optional parts | Off by default via toggles (`has_neck_piping`, `has_pocket_patch`, `has_side_gusset`) and zero counts (`pocket_qty`, `flap_qty`), except `has_back_pleat` default `1` |
| Breakdown shown to users | Public part areas and 4-step pipeline only (`CALC_BREAKDOWN_MODE=areas`) |
| Report ("invoice") type | Downloadable costing consumption report in PDF and Excel (`GO-EST-YYYY-NNNNNN`), not a tax invoice |
| Login boundary | Garment loading, calculating and preview are public; saving estimates and downloading reports require login |
| Units | Metres primary (`m`) and centimetres secondary (`cm`); no yards or kg in `/calculator` |
| Contrast and bias shrinkage | Reuse main fabric shrinkage percentages (`shrink_len`, `shrink_wid`) |
| Multi-size costing | One size per line; users add or duplicate lines in the rail for multiple sizes |
| Unimplemented client workbook columns | "One garment one way", "all garment one way" and "CSV consumption" are omitted |
