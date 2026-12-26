# Historical data integrity

## Confirmed
- Datasets found: 191 extracted records from the gazette PDF (100 in the pilot), 183 drafts in pull request 2's
  `mockData.ts`, 6 fictional samples (excluded from the registry).
- Rebuilt on this machine: 283 source entries, 267 provisional individuals, 15 entries merged by rule,
  1 owner merge (entries 53 and 55), 11 probable, 15 unresolved pairs, 28 judged distinct, 0 verified, 0 published.
  These match the earlier session's report.
- Merging never removes a source entry. Extracted text, original encoding, pages and citations are kept per entry.
- The merge decisions were recovered from the earlier session's transcript by running only the script that wrote them.
- No private name from the registry is in any tracked file or hosted bundle built here (checked; also a test).

## Assumptions
- The recovered decisions are complete because every count matches. They were not compared file to file.

## Unresolved
- **The 183 draft names are already public**: pull request 2's branch is in a public repository, with citations
  marked `NEEDS_URL_CHECK`. Closing the pull request would not remove them. This needs the owner's decision.
- No record has been checked by a person. Draft summaries were written by an AI session.
- Permission to republish gazette material is not confirmed.
- The private files exist only in Git-ignored folders of temporary cloud machines. The owner must keep the backup.
- A source check is stored by entry key. If an entry is extracted again with different text, recheck it.

## Completed corrections
Checkpoint of all branches and private data taken before changes. Nothing reset, force-pushed or merged.
