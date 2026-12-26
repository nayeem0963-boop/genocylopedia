# Verification V2: test report and handover

26 December 2026. All V2 tests use invented data.

## Results

| Command | Result |
|---|---|
| `npm test` | 49 of 49 (32 before V2) |
| `npm run lint` | clean |
| `npx tsc -b`, `npm run typecheck:scripts` | clean |
| `npm run test:import-gazette` | 6 of 6 |
| `npm run test:extract-gazettes` | 9 of 9 |
| `npm run build`, `build:synthetic`, `build:owner-review` | built |
| Browser, synthetic batch | sample 90 rows of 169 eligible (89 random; edge cases overlap), pass, approve, one `critical` blocks and cannot be re-passed; no page errors, no outside requests, no overflow at 390 px |
| Read-only aggregate check of the 191 extracted gazette rows | 0 eligible, 191 held: `SOURCE_UNQUALIFIED` 191, `EXTRACTION_MISMATCH` 191, `PRIVACY_RISK` 191, `DUPLICATE_CANDIDATE` 36 |

Fixed during testing: approval expiry used the machine clock instead of the batch date; releasing over an
existing identifier reported a stale manifest instead of a duplicate; invented names were close enough to be
held as duplicates.

## Behaviour changes to existing features

- A connected Supabase project is read only with `VITE_SUPABASE_PUBLIC_READ=true`.
- New badge `Documented` and its home and event counts appear only if a batch record exists. None does.
- Methodology gains a paragraph saying the batch pathway is being prepared and unused.

## Not done, or partial

- No calibration screen: calibration results are entered as data.
- Source qualifications are edited as JSON; there is no form.
- The approver is recorded in the decision file, not the manifest.
- Sampling strata are layout and parser version only.
- Public list, search and record pages were not exercised in a browser with a batch record, because no mode
  shows one. The wording was checked on the review page and in unit tests.
- Extraction checks are tested on invented tables, not wired into `extract`; a second independent reading of
  the gazette does not exist.
- Suspension and withdrawal are plans only; nothing can alter a published record.
- Release of genuine records is disabled and no writer for it exists.
- No legal point was checked. No source has permission to be used in a batch.

## What did not happen

No commit, push, pull request, deployment, Netlify or Supabase change, migration, download, release or new
public record. `published.json` is byte-identical:
`fec0daff4baafc9c15c90d3dc75894ceffceb9c00c5026b1fd0e90e5844c4a30`.
