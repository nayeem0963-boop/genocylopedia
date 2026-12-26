# Verification V2: baseline

Recorded 26 December 2026, before any V2 change. Counts only.

## Repository

| Item | Value |
|---|---|
| `main` | `f1b4625c30b16e2bf89f4a2436f259e0e9c8ed7e` |
| V2 work | local branch `verification-v2-local`, from `records-staging` at `9e0e589` (`main`'s data plus the staging gate); nothing committed |
| Pull requests | 2 merged (head `5fe6217`, merge `3758c53`); 9 merged (`fae601e`); 10 merged (`f1b4625`) |
| `src/data/published.json` | 25 records, all legacy `VERIFIED`, 25 unique identifiers |
| Its SHA-256 | `fec0daff4baafc9c15c90d3dc75894ceffceb9c00c5026b1fd0e90e5844c4a30` |
| Visibility | public |

## Checks before any change

`npm test` 32 of 32; `test:import-gazette` 6 of 6; `test:extract-gazettes` 9 of 9; lint, script type check,
production and synthetic builds passed. No pre-existing failures.

## Findings

1. **Unreviewed draft records are already public.** The 183 drafts from pull request 2 can be read in the
   public repository's history. Options: leave as is and say so; make the repository private; or rewrite
   history (disruptive, and copies may already exist). Nothing was exported, rewritten or changed.
2. **Published records rest on sources not cleared in the registry.** The 25 public records cite the 2021
   gazette (reuse `unverified`) and Banglapedia (`permission_required`). Publication relied on the owner's
   confirmation in the review file. Counsel should look at this; no record was changed.
3. The registry has 11 sources: 1 `permitted`, 4 `unverified`, 6 `permission_required`.
4. The legacy pipeline's `applyDecisions` does not hold pairs rated `uncertain`. V2 holds them.
5. The master registry contains merges decided by AI sessions and not confirmed by a person. V2 releases a
   duplicate hold only on the owner's own decision.
6. Supabase row policies (read from `supabase/schema.sql` only) let anyone read `VERIFIED` and `IN_REVIEW`
   rows. The app would have shown them if `published.json` were empty.
7. `.env.example` contains a project URL and a publishable key. Publishable keys are meant to be public;
   confirm that row policies are what you intend for that project.
8. Review files are Git-ignored and were never committed. The folders are not encrypted.

## Cohorts compared

Published (25), staged (0) and the local master registry (329 individuals) were available. No other
private cohort was found on this machine.

## Changed-file plan

New: `src/lib/v2/`, `scripts/historical-data/v2.ts`, `normalizers/claims.ts`, `validators/v2.ts`,
`src/pages/BatchReviewPage.tsx`, `tests/historical-data/v2.test.ts`, four documents. Extended: types,
`publication.ts`, `ownerReview.ts`, `useOwnerReview.ts`, deduplication, CLI, badges, home, event and
methodology pages, archive loading. Untouched: `published.json`, the source registry, Netlify, Supabase.
