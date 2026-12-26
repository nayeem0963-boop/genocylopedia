# Schema compatibility report

2026-12-25. Tested on a local PostgreSQL 16 database with stand-ins for Supabase's `auth` schema and API roles. **Not tested against Supabase itself; no Supabase project was contacted.**

## Current schema versus historical records

| Need | `supabase/schema.sql` | Migration |
| --- | --- | --- |
| Bengali-only name | `name_en` required | Nullable; at least one name required |
| Unknown district, upazila, circumstances | Required | Nullable |
| Birth and death date | Missing | Added |
| Categories, including overlapping | Missing | `victim_categories text[]`, default `UNCERTAIN` |
| Source record ID, import batch | Missing | Added; source record ID unique |
| Page, gazette, method, access date, original spellings | Missing | Added to `evidence_sources` |
| Import batches and audit log | Missing | New tables, reviewer-readable only |
| Duplicate review queue | Missing | Kept in files (`DUPLICATE_REVIEW.md`), not in the database |

## Verified by `tests/database/migration_checks.sql`

- The migration applies over existing data and can be run twice.
- A dry run keeps nothing. A batch with one invalid record keeps nothing.
- Imports are `PENDING` and invisible to the anonymous role, as is their evidence.
- A source record ID already present is skipped.
- Anonymous and signed-in users cannot call the import or rollback functions.
- Ordinary submission still works; contributors cannot claim an import ID.
- Rollback refuses reviewed records, and removes only the batch's rows.
- The down migration restores the old columns and keeps existing records.

The 100-record pilot payload was also run through the import function on the same local database: the dry run kept nothing, and the real run stored 100 `PENDING` records with 100 evidence rows.

## Applying it (owner approval required; try a staging project first)

1. Back up the database.
2. Run `supabase/migrations/20261225000000_historical_provenance.sql` in the SQL Editor.
3. Create a dedicated non-reviewer import user and profile.
4. `npm run historical -- import-plan --importer <that profile's uuid>` writes a dry-run SQL file in `data/historical/review/`. Run it in the SQL Editor and check the counts.
5. Only then re-run with `--write`.

Undo a batch: `select public.rollback_historical_batch('<batch id>', true);` then with `false`.
Undo the migration: `supabase/rollback/20261225000000_historical_provenance.down.sql`.

The app keeps working before and after the migration.
