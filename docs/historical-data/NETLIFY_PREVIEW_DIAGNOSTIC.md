# Netlify preview diagnostic (2026-12-25)

## Root cause
The historical pilot was never part of anything Netlify builds, for three separate reasons:

1. **The public site is `main`.** https://genocyclopedia.netlify.app serves `index-cT97_DBa.js`, the same file name a local build of `main` (`cece6dd`) produces. None of the pilot work is merged.
2. **A production build cannot show the pilot.** The preview from pull request 3 runs `npm run build`. The historical mode existed only in the Vite dev server (`import.meta.env.DEV` and `--mode historical`), so it was removed at build time.
3. **The data is not in git.** `data/historical/{raw,staging,review}` are ignored because reuse of the gazette content is unconfirmed. Netlify's checkout has no records to load.

A local build of the pull request 3 commit (`46ddcdc`) contains no pilot records or preview text, so apart from small interface changes it looks like the old application.

## Observed
| Check | Result |
| --- | --- |
| Local branch before this work | `claude/adoring-thompson-p2mnx5` at `46ddcdc`, clean and equal to the remote |
| `main` | `cece6dd` |
| Netlify configuration in the repository | None. Settings are in the Netlify dashboard, which was not accessible |
| `genocyclopedia.netlify.app` | HTTP 200, public, demo mode (no Supabase address in the bundle) |
| `genocyclopedia.netlify.app/methodology` | HTTP 404. Deep links fail because there is no single-page-app redirect |
| `deploy-preview-3--genocyclopedia.netlify.app` | HTTP 401, redirects to Netlify login. Its contents were not loaded |
| Pull request 2 preview | Not opened |

## Also found
`feat/autonomous-records-expansion` (pull request 2, not part of this work and not changed) adds about 180 named people to `src/data/mockData.ts`, the demo data file, mostly `PENDING`, with a log saying their citation URLs still need checking. The repository is public. Merging it would put real names in demo mode beside fictional samples, and it will conflict with this branch.

## Fix on `historical-pilot-preview`
`netlify.toml` builds deploy previews and branch deploys with invented data (`npm run build:synthetic`) and adds the redirect for deep links. The production command is unchanged.
