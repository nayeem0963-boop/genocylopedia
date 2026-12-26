# Publication workflow

`gazette / draft entry → master registry → source check → verification → owner approval → publish → public archive`

| Step | Where | What is recorded |
|---|---|---|
| Source check | First Five page | the extracted gazette row matches the page |
| Verification | checklist | five statements ticked, then "Mark as verified" |
| Permission | First Five page | the owner's statement that they may publish from the sources |
| Approval | per record | approval of this exact presentation and these source entries |
| Publish | `npm run historical -- publish` | writes `src/data/published.json` |

The review app and the command use the same code (`src/lib/publication.ts`). A change to the presentation or to
the source entries withdraws verification and approval. Only the presentation is published: draft summaries written
by an AI session, gazette page images and every other record stay private.

`src/data/published.json` is empty. **Committing and merging it is publication**: the repository is public.
When it holds records the public pages show only those and no demonstration records (the demo data is still
present in the bundle, unused).

## Steps after the owner's review
1. Put the downloaded `owner-review.json` in `data/historical/review/`.
2. `npm run historical -- registry`
3. `npm run historical -- publish`
4. Show the owner the diff of `published.json`; commit only on their explicit approval.

## Limits
- "Verified" means one person, the owner, compared the record with its sources. The page says so.
- Permission to publish is the owner's statement, not a legal review.
- The approval is kept in one browser until the decisions file is downloaded.
- The five biography accounts were written by an AI session from the cited articles. No person has checked them.
- Publishing is not connected to Supabase.
