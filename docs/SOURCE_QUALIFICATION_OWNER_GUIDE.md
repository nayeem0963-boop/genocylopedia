# Source qualification: owner guide

A qualification is your written finding about **one version of one document**. Without it every row is held.
Filling in a form does not give you permission; it records permission you already hold.

## Before you start

- The exact file you extracted from (its SHA-256 is filled in for you).
- Written permission, or a documented legal basis from counsel, covering each field you mean to publish.
- A private place to keep that evidence.

## Steps

1. `npm run preview:historical`, then open `/historical/sources` (needs `data/historical/v2/batch.json`; see the calibration guide).
2. Read the blocking reasons for the document.
3. Under "Draft a qualification", fill in only what you know. Leave the rest blank or `unknown`.
4. Download the draft and replace that document's entry in `sources` in your private `batch.json`.
5. `npm run historical -- v2-qualify --input data/historical/v2/batch.json`

## What each answer means

| Field | Answer honestly |
|---|---|
| Evidence basis | `official_documented` for an authority's own list; `institutional_documented` for an institution's; `reported` or `disputed` cannot be published |
| Permission | `permitted` only with a basis and a pointer to the evidence |
| Fields and categories | Only what the permission and the document cover |
| Privacy | `low` and cleared only after you considered living relatives and third parties |
| Origins | What it copies from. Sources sharing an origin do not corroborate each other |
| Expires | When you will look again |

To withdraw a source, set `revokedAt`. Its rows are held. Records already public are not changed for you.

The source registry's reuse setting is separate. Nothing here changes it.
