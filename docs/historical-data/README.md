# Historical data pipeline

Runs on your computer, outside the browser app. Needs Node 22.13 or later. Processes one document at a time.

```sh
npm run historical -- check-registry
npm run historical -- extract data/historical/sources/mappings/<name>.json
npm run historical -- build --limit 100
npm run historical -- import-records <copy of mockData.ts>
npm run historical -- registry --limit 100
npm run preview:historical
```

## Mapping file

One per document. It says where the document is and which column holds what. Headings must match the document.

```json
{
  "sourceId": "SRC-001",
  "format": "pdf",
  "url": "https://molwa.gov.bd/…",
  "columns": { "sourceEntryNumber": 0, "nameBn": 1, "fatherName": 2, "district": 3 },
  "noHeader": true,
  "pdfColumnBoundaries": [80, 250, 420],
  "categories": ["MARTYRED_INTELLECTUAL"],
  "categoryBasis": "Title of the gazette notification"
}
```

Ruled tables with wrapped cells use `pdfRowStartColumn` (the serial-number column), `pdfXRange`, `pdfTableAfterNumbering` and `pdfMaxLineGap`; see `data/historical/sources/mappings/`. A `parents` column is split on পিতা / মাতা.

`format` is `csv`, `xlsx`, `html`, `pdf` or `ocr`. For a dataset you were given, use `"file"` instead of `"url"`; its registry entry must say reuse is `permitted`.

## Review files (in `data/historical/review/`, not committed)

- `extraction-checks.json`: list of source record IDs a person has compared with the document.
- `duplicate-decisions.json`: `[{"a": "<id>", "b": "<id>", "decision": "same" | "distinct", "note": "why"}]`. A "same" decision keeps the fields of `a` and adds `b`'s citation with its own source text, so put the fuller entry first. Unresolved exact and probable pairs are left out of the preview's merge and of imports.

## Master registry

`registry` combines the gazette entries with named records from the app's data file into one list of individuals. `data/historical/review/registry-decisions.json` holds the reviewed pair decisions: `[{"a": "gazette:15", "b": "app:record-001", "class": "confirmed | owner_provisional | probable | possible | distinct | insufficient", "confidence": "high | medium | low", "evidence": "…", "reasoning": "…"}]`. Only `confirmed` and `owner_provisional` merge; `a` keeps its fields. Pairs with similar names and no decision are listed as unresolved. See `APPLICATION_INTEGRATION_REPORT.md`.

## Limits

- Text in the legacy SutonnyMJ (Bijoy) font is converted to Unicode; unmapped characters make a record unimportable. Check converted values against the page.
- PDFs with other legacy fonts or visual-order Bengali are rejected, not guessed. Use OCR on page images (needs Tesseract with `ben`), then check by hand.
- OCR takes one page image per mapping.
- Names are matched within one script only: a Bengali-only and an English-only entry for one person are not detected.
- The collector follows `robots.txt`, waits 3 seconds between requests to a host, and caches downloads so a re-run resumes. Errors are logged to `data/historical/staging/errors.log`.
- Behind an HTTP proxy, set `NODE_USE_ENV_PROXY=1`.
