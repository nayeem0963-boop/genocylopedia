# Verification V2.1: hardening report

26 December 2026. Local work on top of `c20a0cb`. Invented data only. Release of genuine records stays disabled.

## Defects repaired

| # | Defect | Repair |
|---|---|---|
| 1 | Row checks were not part of extraction | `extract` now runs them and writes a private report. A row passes only if the structure check **and** an agreeing second reading both ran. Editing a claim afterwards voids the result. |
| 2 | A row imported twice could give two identities | The first copy by identifier is kept; every later copy is held. File order does not matter. |
| 3 | Browser and command line compared different people | Both freeze through `src/lib/v2/population.ts`. A genuine batch with a missing cohort is flagged and blocked. |
| 4 | Input files were trusted | `validate.ts` refuses unknown fields, bad enums, impossible dates and times, empty locators, bad checksums and repeats. Approval files must be in time order. |
| 5 | The label came from the first citation | It is the weakest support behind the name and the inclusion claims, which must share a source row. Names and district must appear in the source text. |
| 6 | A failed audit could be escaped | Append-only, chained history. A failure retires that document and extraction version, and the failed rows as they read. Renaming, reseeding, re-dating or looser thresholds do not help. |
| 7 | A link at the output file name was followed | Links are refused; files are written to a new file and renamed into place. |

Found during this work and also fixed:

- The synthetic review page compared with no published records while the command line used 25. Invented batches are now compared with nobody real, in both.
- A failure was silently not recorded if the batch had changed before `v2-audit` ran.
- Batch commands, including a test run, appended lines to the private `staging/errors.log`. They no longer do. Lines already added by earlier test runs (`v2-qualify: A given file is not valid JSON`, `v2-plan: ENOENT`) contain no record data and were left.
- Drawing a sample briefly showed `SAMPLE_SUBSTITUTED`.
- Strata and calibration were not tied to a document.

## Owner experience

- `/historical/sources`: registry, document qualification with blocking reasons, expiry and revocation, a blank draft form, calibration results and worksheet, exception queue.
- `/historical/batch`: progress, random and edge-case rows told apart, field-by-field comparison, P/M/C and J/K keys, a confirmation before recording an error, search and filters, failed-audit history.

The policy version is now `2.1.0`, so any V2.0 batch decision file is void. Record-by-record review decisions are not affected. Sampling policy `sampling-proposal-1` (2%, 95%) can be set in the batch file and is shown as awaiting your approval.

## Remaining defects and limits

1. **A failure found in the browser is durable only after you run `v2-audit` with the decision file.** A web page cannot write to your disk. Until then, clearing browser storage loses it. The command line also does not import the browser's history download.
2. Deleting the history file, or cutting lines from its end, cannot be detected.
3. Decision, approval, calibration and check results are unauthenticated files. Someone who can edit them can forge them.
4. "Independent" second reading rests on the declared method name. A copy under another name would pass.
5. Calibration results are not added to the batch file automatically; you copy them in. A failed calibration is remembered only in the browser.
6. A registry identity is recognised as the row itself only for gazette mappings with a single-entry identity. Merged identities will hold their rows for your decision.
7. No genuine mapping has `checks` or `reference` yet, so genuine extraction stays pending.
8. A genuine batch needs `approved/staged-records.json` and the registry dataset present, or it is blocked.
9. No writer exists for releasing, suspending or withdrawing genuine records.
10. No legal point was checked. No genuine source has permission for batch use.
11. `npm run build:owner-review` was run as a check and regenerated the private `owner-review.html`. Your decision files were not changed.
