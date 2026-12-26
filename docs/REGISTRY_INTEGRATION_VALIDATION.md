# Validation (run 2026-12-26 on this machine)

Passed: 30 tests (`npm test`), the 6 importer and 9 extractor tests, type check, script type check, lint, production, synthetic and owner-review builds.

Browser run (headless Chromium) on the owner review file and a local copy of the synthetic build:
267 individuals on the home page; Bengali and English name search; district and upazila filters; a duplicate
verdict persists after reload and downloads; approval is disabled until both source entries are checked and
still reports missing reuse permission; no network requests; no console errors; no horizontal overflow at 390 px;
synthetic build shows no private name tested.

Round trip: a downloaded "same person" verdict and source check, read by the registry command, gave 266
individuals and one checked entry; removing the file restored 267.

## Not tested
Safari, Firefox, real phones, screen readers, the hosted Netlify preview, Supabase reads or writes, the database
migration (not rerun for this change). Citation links were not opened. Bengali rendering was judged from screenshots.
The browser script is not part of `npm test`.

## Fixed during review
Approval surviving a later merge; a verdict clearing a blocker before the rebuild; damaged decision files being
accepted; long URLs overflowing the comparison; public demo figures without a notice.

## Added later
All 183 drafts are reachable by paging the source-entry view; its search and source filter work; no requests or errors.

## Publication workflow
Browser test with throwaway decisions on four of five records: nothing public before approval; four after; the
fifth unavailable; decisions survived reload; the publish command excluded the fifth and a production build of its
output showed four records with English and Bengali name search, district and upazila filters and citations, and
held none of the other registry names. The test decisions and output were deleted.
