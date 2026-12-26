# Human review checklist

Open the source PDF from the review page and keep `/historical` beside it.

## Each entry (100)
- [ ] Name matches the page, including dots, titles and conjunct letters
- [ ] Father and mother match; a spouse is not recorded as a parent
- [ ] Village, upazila and district are in the right fields
- [ ] Profession text matches (not yet compared by anyone)
- [ ] Page number is right
- [ ] Nothing was added that the page does not say

After checking an entry, add its id (for example `SRC-001:…:entry-12`, from `victims_pilot.json`) to `data/historical/review/extraction-checks.json` and rebuild. This records a transcription check only, not historical verification.

## Duplicates
- [ ] 53 and 55: look for independent confirmation; reverse the decision if they differ
- [ ] 15 and 16
- [ ] 21 and 22
- [ ] Look for repeats the automatic matching missed (different spellings)

## Interface
- [ ] No page calls a record verified
- [ ] Addresses are not presented as places of death
- [ ] Unavailable fields read clearly

## Before any publication
- [ ] Written decision on reuse permission
- [ ] Decision on hosting and access control
- [ ] Migration tested on a staging project
- [ ] Decision on pull request 2's names in the demo data
