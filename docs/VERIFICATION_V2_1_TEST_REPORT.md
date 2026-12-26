# Verification V2.1: test report

26 December 2026. Invented data only.

| Command | Result |
|---|---|
| `npm test` | 63 of 63 (49 before V2.1) |
| `npm run lint`, `npx tsc -b`, `npm run typecheck:scripts` | clean |
| `npm run test:import-gazette` | 6 of 6 |
| `npm run test:extract-gazettes` | 9 of 9 |
| `build`, `build:synthetic`, `build:owner-review` | built |

## Required coverage

| Requirement | Where |
|---|---|
| Repeated rows with different identifiers; cross-cohort duplicates | `v21.test.ts` |
| Command line and shared freeze give one manifest | `v21.test.ts`; browser check below |
| Malformed input, invalid times | `v21.test.ts` |
| Claim-level evidence and category | `v21.test.ts`, `v2.test.ts` |
| Expired and revoked qualifications | `v21.test.ts` |
| Reseeding, substitution, failed-audit retention | `v21.test.ts`, `v2.test.ts` |
| Link attacks on output | `v21.test.ts` |
| Privacy canaries in an isolated copy, whatever real data exists, with a control build proving they are wired | `build.test.ts` |
| Documented record on home, archive, search and detail | `v21.test.ts` (server-rendered) |
| Legacy records byte-for-byte; genuine release refused | `v21.test.ts`, `v2.test.ts` |

## Browser check (not part of `npm test`)

Chromium, synthetic build, plus a development server over invented "genuine" files.

- Command line and browser digests matched: synthetic and three-cohort private.
- Sample drawn with no substitution warning; keyboard pass; approval; a cancelled critical changes nothing; a confirmed one blocks.
- After removing the decision but keeping history, a new seed was refused.
- Draft form started with permission `unknown`, no reviewer, nothing ticked.
- No page errors, no outside requests apart from fonts, no sideways scroll at 390 px.

Not checked: a screen reader, other browsers, or a batch of thousands of rows (the review list is not paged).
