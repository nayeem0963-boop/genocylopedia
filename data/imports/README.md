# Official gazette imports

Place an official Bangladesh Gazette export in `data/imports/sources/` as UTF-8 CSV, TSV, JSON, HTML, or PDF. The extraction pipeline validates structured rows and deduplicates candidate identities; the importer then deduplicates against `src/data/mockData.ts`. It produces pending records for editorial review and does not add them to the live archive automatically. Never supply guessed names, dates, gazette references, or URLs.

The importer requires Node.js 23.6 or newer for built-in TypeScript type stripping when reading the existing archive.

Run the importer from the repository root:

```sh
python3 scripts/extract-gazettes.py
node scripts/import-gazette.mjs data/imports/official-export.csv --output data/imports/review-batch.json
```

Extraction checkpoints file hashes and results in `data/imports/state/manifest.json`; unchanged files are not reprocessed on the next run. Changed sources are reprocessed. Structured rows go to `official-export.csv`; ambiguous rows go to `quarantine.csv` with `LOW_OCR`, `MISSING_NAME`, `DATE_CONFLICT`, `DUPLICATE_CANDIDATE`, `INVALID_DATE`, or `INVALID_METADATA`. Generated files and the local source folder are ignored by Git. The importer creates its output only if it does not already exist. Review the report and every generated record before importing it into the archive.

The extractor quarantines exact repeated English or Bengali names across source rows as duplicate candidates. The importer skips a row when both normalized names match an existing record, or when either normalized name matches and both district and upazila match. The importer requires these exact CSV columns: `nameEn`, `nameBn`, `district`, and `upazila`; other documented columns are optional. JSON uses the same case-sensitive field names and requires rows to be objects with string or `null` values.

The extractor uses Python's standard library for CSV/TSV, JSON, and HTML tables. PDF extraction requires `pdfplumber` (recommended for tables and page images) or `pypdf` for embedded text. OCR is optional and requires `pdfplumber`, `tesseract`, and both `ben` and `eng` Tesseract language data. Without these optional packages, PDF processing reports a visible error; without the OCR language data, scanned pages are quarantined rather than guessed. OCR-derived clean rows include page provenance in their source title and retain page number/confidence in the resumable state; low-confidence rows include page/confidence in `quarantine.csv`. Install optional Python packages with `python3 -m pip install pdfplumber` or `python3 -m pip install pypdf`. Check OCR support with `tesseract --list-langs`.

Optional manifest download mode accepts only explicit JSON entries with public HTTPS PDF URLs and an explicit allowlisted martyr/gazette filter matching the URL or title. It caps downloads at 100 MiB, checks redirects and PDF content, and avoids saving duplicate SHA-256 files:

```json
[
  {
    "title": "Gazette title",
    "url": "https://public.example/path/martyr-gazette.pdf",
    "filters": ["gazette", "martyr"]
  }
]
```

```sh
python3 scripts/extract-gazettes.py --manifest data/imports/download-manifest.json
```

Missing names, location, incident date, incident description, or source URL are not inferred; generated entries remain `PENDING` and their audit history records `NEEDS_URL_CHECK`. All records remain pending until independent review, even when the input row is complete.

CSV headers (the first four are required; all remaining columns are optional):

```text
nameEn,nameBn,district,upazila,village,incidentDate,incidentDescription,category,affiliation,serialNumber,memoNumber,publicationDate,volume,sourceAgency,sourceUrl,sourceTitle
```

JSON input must be an array of objects using those same case-sensitive field names. Values must be strings or `null`; dates, when present, use `YYYY-MM-DD`. Supported `category` values are `shaheed_muktijoddha`, `shaheed_buddhijibi`, and `civilian_genocide_victim`. Supported `affiliation` values are `civilian`, `armed_forces`, `epr_bgb`, `police`, `ansar`, and `intellectual`. Preserve source spelling and punctuation exactly; `serialNumber` and all gazette metadata are retained in the generated citation/reference.

Run importer and extractor tests with `npm run test:import-gazette` and `npm run test:extract-gazettes`. Tests use the repository's existing record for archive duplicate detection and non-person structural sample text only.
