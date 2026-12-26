# Historical data integrity

## Confirmed
- Datasets found: 191 extracted records from the gazette PDF (100 in the pilot), 183 drafts in pull request 2's
  `mockData.ts`, 6 fictional samples (excluded from the registry).
- Rebuilt on this machine: 283 source entries, 267 provisional individuals, 15 entries merged by rule,
  1 owner merge (entries 53 and 55), 11 probable, 15 unresolved pairs, 28 judged distinct, 0 verified, 0 published.
  These match the earlier session's report.
- Merging never removes a source entry. Extracted text, original encoding, pages and citations are kept per entry.
- The merge decisions were recovered from the earlier session's transcript by running only the script that wrote them.
- No private name, father's name or citation link is in a hosted bundle built here (a test on a machine with the data).
- Correction: an earlier version said no tracked file held a private name. `docs/EXPANSION_LOG.md`, merged from pull
  request 2, lists most drafts' English names. The check had covered Bengali names only.

## Reconciliation (283 source entries → 267 individuals)
100 gazette entries + 183 drafts − 16 repeats (15 draft/gazette links, 1 owner merge of gazette 53 and 55).
Individuals: 15 in both, 84 gazette only, 168 drafts only. No draft repeats another draft.
91 extracted gazette records are outside the registry (pilot limit of 100). 36 drafts resemble at least one of them
by name (38 resemblances). They are listed in the private review app, not merged: "drafts only" is an upper figure.
Draft fields: Bengali name, district and upazila 183; named place 180; father and mother 0.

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

## Data availability check (2026-12-26)
The 183 drafts are identical to those in `5fe6217`; 191 extracted gazette records are present (100 in the registry);
the stored gazette PDF matches its recorded checksum and the official URL still served the same file. The master
registry is built (283 entries, 267 provisional individuals). Private files are in `data/historical/`, outside Git.
Nothing was lost in the corrective integration.
