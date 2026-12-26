# Project audit (Phase 0)

Audit date: 2026-12-25. Baseline commit: `cece6dd`.

## Baseline

| Check | Result |
| --- | --- |
| `npm ci` | Succeeded |
| `npm run build` (`tsc -b && vite build`) | Passed |
| `npm run lint` (`oxlint`) | Passed |
| Automated tests | **None existed** (no test script, no test files) |
| `git status` | Clean |

## What already exists

| Capability | Where | State |
| --- | --- | --- |
| Record, evidence, audit, vote, profile types | `src/types/archive.ts` | Reused by the pipeline; extended with optional fields only |
| Database schema with RLS | `supabase/schema.sql` | `events`, `profiles`, `martyrs`, `evidence_sources`, `verification_votes`, `audit_logs` |
| Supabase client, mock-mode switch | `src/lib/supabase.ts` | Mock mode when either `VITE_` variable is empty |
| Record loading, browser storage | `src/lib/archive.ts` | Demo records plus `localStorage` additions |
| Fictional demo data | `src/data/mockData.ts` | Six records, clearly labeled `[Sample Record]` |
| Cards, profile page, evidence list | `src/components`, `src/pages` | Reusable for a historical preview |
| Search and filters | `src/pages/EventHubPage.tsx` | Keyword, district, verification status; client-side |
| Duplicate warning on submission | `src/pages/SubmitRecordPage.tsx` | Exact English name and district only |
| Review queue | `src/pages/ReviewQueuePage.tsx` | Demonstration only; votes are not saved |
| Authentication UI | none | As documented in the README |

## What needed implementation

- Source registry, collection, parsing, normalization, validation, deduplication, export and import tooling: none existed.
- Provenance fields (page number, gazette reference, extraction method, access date, original spellings).
- Victim classification (no category field existed).
- A way to show staged historical records without mixing them with demo records.
- Tests.

## Findings that affect historical data

1. **Required columns block honest records.** `martyrs.name_en`, `location_district`, `location_upazila` and `incident_description` are `not null`. Many source lists give only a Bengali name. Filling these with placeholders would invent data, so an additive migration is needed.
2. **No columns for birth date, death date, category, import batch or source record ID.**
3. **`IN_REVIEW` is publicly readable.** The RLS policy exposes `VERIFIED` and `IN_REVIEW`. Imports must use `PENDING`, otherwise importing would publish.
4. **`submitted_by` is required.** An import needs a real, non-reviewer profile to attribute records to.
5. **The profile page always showed the "Sample data" notice**, including in Supabase mode. Fixed as part of the preview work.
6. **Scale limit.** The app loads all records in one query and filters in the browser. Supabase returns at most 1,000 rows per request by default. Server-side search and pagination are needed before the archive reaches thousands of records. Not changed in this phase.
7. **The repository is public.** Anything committed is published. Raw documents and collected records are therefore excluded by `.gitignore`.
8. **`.env.example` contains a real Supabase project URL and publishable key.** A publishable key is designed to be public and RLS limits it, but anyone copying the example connects to that project. Consider replacing both with placeholders (not changed here: it was added deliberately in `cece6dd`).

9. **`npm audit` reports advisories in `react-router` / `react-router-dom` 6**, an existing app dependency (one high, one moderate). The offered fix is a major upgrade; not changed here.

## Architecture decision

No parallel database or replacement model. The pipeline is a set of Node/TypeScript scripts under `scripts/historical-data/` that import the app's own types and produce (a) files for review and (b) input for one SQL function that writes into the existing tables. It never connects to Supabase.

Three small dependencies were added as `devDependencies`, none of which reach the browser bundle: `node-html-parser` (HTML tables), `pdfjs-dist` (PDF text; pure JavaScript, so no Poppler install on Windows) and `read-excel-file` (Excel). Tests use Node's built-in runner.
