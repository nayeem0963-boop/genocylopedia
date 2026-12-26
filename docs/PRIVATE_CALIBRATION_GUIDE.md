# Private calibration: owner guide

Calibration measures whether extraction of one document, layout and version can be trusted: at least 100 rows
compared with the original pages by a person. **Do not start until you have decided to** (V2.1 stops before this).
Everything stays on your computer.

## 1. Describe the table

In the document's mapping file add:

```json
"checks": { "columns": 7, "serialColumn": 0, "coreColumns": [1], "nameColumn": 1, "firstSerial": 1, "lastSerial": 191 },
"reference": "data/historical/v2/second-reading.json"
```

The numbers above are placeholders: take them from the document. The second reading is
`{ "method": "typed by <person> from the page images", "rows": [["1", "..."]] }`, made without looking at the
extracted output. Running the same software twice proves nothing.

## 2. Extract and prepare

```bash
npm run historical -- extract data/historical/sources/mappings/<name>.json
```

```bash
npm run historical -- v2-prepare data/historical/sources/mappings/<name>.json
```

`extract` rewrites the document's staging file, as before. Back it up first if it holds work you want to keep.
`v2-prepare` writes `data/historical/v2/batch.json` with nothing permitted, cleared or calibrated, and will not
replace an existing one.

## 3. Calibrate

`npm run preview:historical`, `/historical/sources`, "Calibration worksheet". Choose a seed, compare each row,
sign. Errors cannot be turned into passes. Download the file and copy its `calibration` object into
`calibrations` in `batch.json`. A passing calibration has 100 rows and no errors. With errors: fix the
extraction, which gives a new version, and calibrate again.

## 4. Privacy of rows

Each row's `riskClass` starts `unknown`, which holds it. Change it only after looking. There is no screen for
this yet; edit `batch.json`.

## 5. Keep failures

After any batch review, run this so that a failure is written to the private history:

```bash
npm run historical -- v2-audit --input data/historical/v2/batch.json --decision <downloaded-decision.json>
```

Keep the folder backed up and encrypted. It is Git-ignored, not encrypted.
