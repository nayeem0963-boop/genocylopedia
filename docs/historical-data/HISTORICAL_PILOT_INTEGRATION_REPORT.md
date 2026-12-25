# Historical pilot integration report (2026-12-25)

## Status
The pilot can be inspected in the application **locally**. It is not hosted anywhere. Nothing was published, merged, imported or written to Supabase.

## What the review mode shows
- Route `/historical` (the home page redirects there): source document and date, 100 source entries, 99 provisional identities, 0 checked by a person, duplicate review, limitations, Bengali name search, district and upazila filters.
- `/records/:id`: recorded address (labelled as not the place of death), unavailable fields, source references with page numbers, and each source entry's converted text, font encoding and normalized values.
- Event Hub and Verify Queue show the same 99 identities. Demo samples are not loaded.
- Entries 53 and 55 are one provisional identity, marked as not independently confirmed. Both entries remain.

## Running it
```bash
git checkout historical-pilot-preview
npm ci
npm run preview:historical
```
Open http://localhost:5173/historical (use the address Vite prints).

The data file `data/historical/review/pilot-dataset.json` is not in git. Either unzip the data package into the repository folder, or rebuild it:

```bash
npm run historical -- extract data/historical/sources/mappings/molwa-intellectuals-2021.json
npm run historical -- build --limit 100
```
A rebuild also needs `data/historical/review/duplicate-decisions.json`, or entries 53 and 55 appear separately.

## Hosted interface review
Netlify previews of this branch use `src/data/syntheticPilot.json`: 100 invented entries and 99 identities in the same shape, labelled synthetic. Netlify's preview login is not treated as approval to host real records, and there is no way to give it the data without committing it to a public repository.

## Files
- New: `src/pages/PilotReviewPage.tsx`, `src/components/PilotEntries.tsx`, `src/types/pilot.ts`, `src/lib/usePilotDataset.ts`, `src/lib/search.ts`, `src/data/syntheticPilot.json`, `scripts/historical-data/synthetic.ts`, `tests/historical-data/dataset.test.ts`, `netlify.toml`
- Changed: `src/App.tsx`, `src/lib/historicalPreview.ts`, `src/lib/supabase.ts`, `src/index.css`, `Navbar`, `Footer`, `MartyrCard`, `MartyrDetailPage`, `EventHubPage`, `scripts/historical-data/{cli.ts,exporters/index.ts,lib/types.ts}`, the gazette mapping, `package.json`

## Validation
| Check | Result |
| --- | --- |
| `npm test` | 18 passed |
| `typecheck:scripts`, `lint`, `build`, `build:synthetic` | Passed |
| Browser, real data | 100 rows, 99 identities, search and both filters work, both 53 and 55 listed, profile shows two entries, Bengali renders, no console errors, no outside requests |
| Browser, synthetic mode with Supabase variables set | No request left the machine |
| Browser, demo mode | Sample records shown, no Pilot Review link, `/historical` redirects home |
| Leak scan (names, parents, villages) | No match in repository files, branch history, production build or synthetic build |

The database checks were not rerun: the migration did not change. Browser checks were run in Chromium only.

## Publication blockers
1. Permission to republish the gazette content is unconfirmed.
2. No person has checked any entry against the source.
3. Entries 53 and 55 are unconfirmed; 15/16 and 21/22 are undecided.
4. The repository and the public site are not private.
5. The migration has not been tested on a Supabase staging project.
