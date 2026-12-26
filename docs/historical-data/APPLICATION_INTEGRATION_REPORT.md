# Application integration report

> Later corrections: see [the regression audit](../DEPLOYMENT_REGRESSION_AUDIT.md) and [data modes](../DATA_MODE_ARCHITECTURE.md). The app now opens on the home page and the review pages live under `/historical`.

## What changed
The local historical review mode now shows the master registry instead of the 100-entry pilot. Nothing is hosted, published or written to Supabase. Production and demo builds behave as before.

- `/historical`: the required counts, one row per individual with name, district and upazila filters, duplicate review by result class, datasets and limitations.
- `/records/:id`: every source entry behind the individual, why entries were merged or left apart, other spellings, and citations.
- Event Hub and Verify Queue reuse the same record cards and status badges. Voting stays off.

## Run it
```bash
git fetch origin claude/project-thread-pznghl feat/autonomous-records-expansion
git checkout claude/project-thread-pznghl
npm ci
npm run preview:historical
```
Open http://localhost:5173/historical (use the address Vite prints).

The page reads `data/historical/review/master-dataset.json`, which is not in git. Unzip the private data package into the repository folder, or rebuild:

```bash
npm run historical -- extract data/historical/sources/mappings/molwa-intellectuals-2021.json
git show origin/feat/autonomous-records-expansion:src/data/mockData.ts > data/historical/raw/pr2-mockData.ts
# In that copy, change '../types/archive' to '../../../src/types/archive.ts'
npm run historical -- import-records data/historical/raw/pr2-mockData.ts
npm run historical -- registry --limit 100
```
A rebuild also needs `data/historical/review/registry-decisions.json` from the data package. Without it nothing is merged and every candidate is listed as unresolved.

## Scope
- The gazette parse yields 191 entries. The registry takes the 100 in the pilot; entries 101–191 are not included.
- Supabase records were not inspected: the database was not reachable from the build machine, and it was not changed.

## Pull request conflicts
The sign-in work (pull request 1) conflicts with the pipeline and review work (pull requests 3 and 4) and with pull request 2, mainly in `src/lib/archive.ts`, `src/App.tsx` and the page components. This work does not include pull request 1, so nothing here waits on it. Suggested order: pull request 3, then this work, then pull request 1 reworked on top. Pull request 2 should not be merged.

## Publication blockers
1. Reuse permission for the gazette and for the cited publications is not established.
2. No person has checked any entry.
3. The repository is public.
4. The database migration has not been tested on a staging project.

## Validation
| Check | Result |
| --- | --- |
| `npm test` | 22 passed |
| `typecheck:scripts`, `lint`, `build`, `build:synthetic` | Passed |
| Chromium, real data | 267 individuals, Bengali and English search, district filter, profile with both source entries, no console errors, no requests off the machine |
| Demo samples in the registry | None |
