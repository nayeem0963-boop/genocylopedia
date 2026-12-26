# Duplicate detection audit

## The 2,265 pairs
They came from the synthetic fixture, not from historical data: every invented name was "কৃত্রিম ব্যক্তি N",
so names differing by one digit counted as similar. The fixture now uses distinct invented words
(1 unresolved pair), with a regression test. On the real registry the same matcher leaves 15.

## Rules
Name resemblance only *proposes* a pair. Only a recorded decision merges, and only the classes
`confirmed` and `owner_provisional`. A shared name, district or profession never merges by itself.
Conflicting decisions (indirect merge of a pair recorded as different) stop the build.

| Shown as | Meaning |
|---|---|
| Merged by rule, not human-confirmed | an AI session judged name plus a specific detail to agree |
| Merged on your provisional decision | entries 53 and 55 |
| High or moderate-confidence candidate | kept separate |
| Weak similarity | possible, or too little to compare |
| Judged distinct | kept separate, reason recorded |

The review page shows both entries' source cells side by side with the reason.

## Unresolved
- The 15 rule merges have not been confirmed by a person.
- Pairs whose names do not resemble each other are never proposed (nicknames, very different transliterations).
  No measurement of missed duplicates exists.
