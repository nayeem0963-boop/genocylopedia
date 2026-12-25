# Official gazette imports

Place an official Bangladesh Gazette export in this directory as UTF-8 CSV or JSON. The importer validates and deduplicates rows against `src/data/mockData.ts`; it produces pending records for editorial review and does not add them to the live archive automatically. Never supply guessed names, dates, gazette references, or URLs.

The importer requires Node.js 23.6 or newer for built-in TypeScript type stripping when reading the existing archive.

Run the importer from the repository root:

```sh
node scripts/import-gazette.mjs data/imports/official-export.csv --output data/imports/review-batch.json
node scripts/import-gazette.mjs data/imports/official-export.json --output data/imports/review-batch.json
```

The output file is created only if it does not already exist. Review the report and every generated record before importing it into the archive. Missing names, location, incident date, incident description, or source URL are not inferred; generated entries remain `PENDING` and their audit history records `NEEDS_URL_CHECK`. All records remain pending until independent review, even when the input row is complete.

CSV headers (the first four are required; all remaining columns are optional):

```text
nameEn,nameBn,district,upazila,village,incidentDate,incidentDescription,category,affiliation,serialNumber,memoNumber,publicationDate,volume,sourceAgency,sourceUrl,sourceTitle
```

JSON input must be an array of objects using those same case-sensitive field names. Values must be strings or `null`; dates, when present, use `YYYY-MM-DD`. Supported `category` values are `shaheed_muktijoddha`, `shaheed_buddhijibi`, and `civilian_genocide_victim`. Supported `affiliation` values are `civilian`, `armed_forces`, `epr_bgb`, `police`, `ansar`, and `intellectual`. Preserve source spelling and punctuation exactly; `serialNumber` and all gazette metadata are retained in the generated citation/reference.

Run importer tests with `npm run test:import-gazette`. Tests use the repository's existing record for duplicate detection and no invented person fixture.
