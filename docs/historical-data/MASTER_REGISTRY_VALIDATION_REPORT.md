# Master registry validation report

Generated 2026-12-25T18:06:21.970Z by `npm run historical -- registry`. Counts only; no names. These are archive entries, not casualty totals.

| Count | Value |
| --- | --- |
| sourceEntries | 283 |
| identities | 267 |
| confirmedDuplicateEntries | 15 |
| ownerProvisionalMerges | 1 |
| probableCandidates | 11 |
| unresolvedCandidates | 15 |
| distinctPairs | 28 |
| humanVerified | 0 |
| awaitingVerification | 267 |

| Check | Result |
| --- | --- |
| Every source entry belongs to exactly one individual | Pass |
| No demo sample is in the registry | Pass |
| Identity IDs are unique | Pass |
| Every individual has at least one cited source | Pass |
| Merged pairs share one individual | Pass |
| Unresolved pairs stay separate and are flagged on both | Pass |
| Nothing is marked human-verified | Pass |
| Bengali names are valid NFC with no replacement characters | Pass |
