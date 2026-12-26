# Verification V2: policy (version 2.1.0, proposed)

Not legal advice, and not yet approved by the owner. Code: `src/lib/v2/policy.ts`.

## Two pathways

- **Legacy, record by record.** A person compares each record with its sources. All 25 public records came
  this way. Unchanged.
- **Source-based batch.** For large, low-risk lists. A record published this way is labelled by its source
  (`DOCUMENTED`), never `VERIFIED`, and says whether it was in the checked sample.

Victim category is separate from evidence. Being listed is not a legal finding of genocide about a person.

## Default deny

A source qualification applies to one document (by SHA-256) and records issuer, date, locator scheme,
allowed fields and categories, scope, permission with its evidence, authenticity, privacy risk, origins,
extraction version, reviewer, expiry and revocation. Anything missing, unknown or expired blocks.
Only `official_documented`, `institutional_documented` and `independently_corroborated` can qualify.
Sources sharing an origin do not corroborate each other. Agreement between AI tools is not evidence.
A Wikipedia licence permits reuse of text; it does not make a claim authoritative.
The older `reusePermitted` flag and the review file's `reuse` statement do not count here.

## A candidate is held when

`SOURCE_UNQUALIFIED`, `RIGHTS_UNKNOWN`, `PRIVACY_RISK` (including any risk class other than `low`),
`EXTRACTION_MISMATCH` (including extraction not yet passed), `ROW_ALIGNMENT`, `CORE_CLAIM_MISSING`,
`DUPLICATE_CANDIDATE`, `FIELD_CONFLICT`, `UNSUPPORTED_CLAIM`, `SOURCE_REVOKED`, `AUDIT_FAILED` or
`OUT_OF_SCOPE`. Holds do not time out. A similar name holds; it never merges.

## Batch gates, in order

1. Freeze a manifest: SHA-256 over sources, candidates, projections, exceptions, policy and sampling.
2. Calibration for each layout and parser version: at least 100 rows compared field by field, no critical or
   uncorrected errors.
3. The reviewer chooses a seed. All edge cases, plus a random sample drawn without replacement, are compared
   with the original.
4. Any failure, minor or critical, blocks the whole batch. Fix, reprocess, new manifest, new audit.
5. Owner approves that exact manifest; the approval expires.
6. Release needs a separate authorisation. **Release of genuine records is disabled in code.**

Changing anything makes the earlier decision void.

## Sampling (proposed thresholds)

Smallest `n` with `C(N-D,n)/C(N,n) <= alpha`, where `D = ceil(rate*N)`, computed on the exact population.
Defaults: rate 2%, alpha 0.05 (about 149 rows for a very large list; 1% needs about 299). Strata are document,
layout and parser version, sharing alpha. A passed sample lowers the chance of many errors. It does not show that
unsampled records are right.

## Public fields

Names, category, district, exact supported birth and death dates, one fixed sentence of context, citation,
labels. No raw cells, reviewer names, notes, relatives, addresses, photographs or generated biography.

## Legal and ethical obligations to clear before real intake

These points come from your brief and were **not checked** by the author of this code:

- Copyright Act 2023 (Bangladesh), s. 28: government works can remain under copyright; assume no general
  exemption for gazettes. https://bdlaws.minlaw.gov.bd/act-print-1452/section-print-52654.html
- Personal Data Protection Act 2026 (gazetted 10 April): counsel to check applicability, commencement,
  amendments and cross-border transfer; also privacy and defamation.
  https://dpp.gov.bd/bgpress/index.php/document/get_extraordinary/61156
- OHCHR Guidance on Casualty Recording, on independence and confidentiality.
  https://www.ohchr.org/Documents/Publications/Guidance_on_Casualty_Recording.pdf
  A single-source index is not claimed to comply with it.
