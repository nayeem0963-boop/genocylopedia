# Verification V2: owner guide

> Updated by V2.1: see [source qualification](SOURCE_QUALIFICATION_OWNER_GUIDE.md) and
> [private calibration](PRIVATE_CALIBRATION_GUIDE.md), which replace the batch-preparation steps below.

Everything here runs on your own computer. Nothing uploads, publishes or changes the public site.

## See it with invented data

```bash
npm run preview:synthetic
```

Open `/historical/batch`. Choose a seed, draw the sample, mark rows, approve. Try one `critical`.

```bash
npm run historical -- v2-demo
```

## A real batch (blocked until you clear rights)

1. `npm run historical -- v2-template <source-id>` writes a blank qualification. Complete it only from
   documents you hold. Keep the evidence of permission with your private files.
2. Build `data/historical/v2/batch.json` (Git-ignored) with `cohort`, `createdAt`, `candidates` (see
   `normalizers/claims.ts`), `sources`, `calibrations`, `duplicates` and `decisions`.
3. `npm run historical -- v2-qualify --input data/historical/v2/batch.json`
4. `npm run historical -- v2-audit --input data/historical/v2/batch.json`
5. Review in `npm run preview:historical` at `/historical/batch`, or in the offline file from
   `npm run build:owner-review`. Download the decision file.
6. `npm run historical -- v2-plan --input ... --decision v2-decision.json` reports the state. It cannot
   release genuine records.

Output goes to a new temporary folder, or under `data/historical/v2`.

## Know this

- The decision file and the offline page are only as safe as whoever holds them. A digest ties a decision to
  content; it does not prove who made it.
- The record of a failed sample lives in your browser and in the file. Deleting both would hide it.
- The folders are Git-ignored, not encrypted. Use disk encryption and keep a backup.
- The repository is public. Never add these files with `git add -f`.

## Before the first real batch

- [ ] Written permission or a documented legal basis for each source and field
- [ ] Counsel's view on copyright, data protection, privacy and defamation
- [ ] A view on the 25 published records' sources (baseline, finding 2)
- [ ] Approve or change the sampling thresholds
- [ ] A 100-row calibration against the original pages, by you or a qualified reviewer, plus a held-out layout
- [ ] Decide what to do about the older drafts in public history
- [ ] A way for people to ask for correction or removal
