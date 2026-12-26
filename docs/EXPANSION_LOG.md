# Historical Records Expansion Log

## Gazette import and scale infrastructure

- **Records imported:** 0. No official Gazette export was present in the repository; the requested list totals and individual entries have not been independently verified here.
- **Schema:** Added optional category, affiliation, and gazette-reference metadata; legacy records remain valid.
- **Importer:** `scripts/import-gazette.mjs` accepts documented CSV/JSON rows, skips unambiguous duplicate identities, assigns sequential record IDs, validates metadata, and flags incomplete entries `PENDING` / `NEEDS_URL_CHECK`. Generated JSON is a review artifact and is not automatically added to the live archive.
- **Extraction pipeline:** `scripts/extract-gazettes.py` accepts CSV/TSV, JSON, HTML tables, and PDFs; maintains hash-based resumable state; and writes structured or quarantined rows. Optional downloads require explicit filtered HTTPS PDF manifests. No source files were present in `data/imports/sources/`; extractor processed 0 sources, extracted 0 rows, quarantined 0, and found 0 duplicate candidates. Existing importer wrote 0 records to the review batch. PDF/OCR dependencies are not installed in this environment.
- **UI/performance:** Added bilingual category badges and filters, paged Event Hub and verification queue results, deferred keyword filtering, and lazy-loaded route pages.
- **Verification:** Importer and extractor unit tests, production build/type-check, lint, and whitespace checks passed. No Gazette names or sample people were added.

## Batch 1 — 2026-12-25

- **Records added:** `record-001`–`record-010` (10 records).
- **Coverage:** Moulvibazar, Jashore (Jessore), Brahmanbaria, Rangamati, Chapainawabganj, Khulna, Mymensingh, and Dhaka.
- **Statuses:** 9 `PENDING`; 1 `DISPUTED`; 0 `VERIFIED`.
- **Sources:** All 10 records have citations marked `NEEDS_URL_CHECK`. Direct HTTP checks failed because host names could not be resolved; URLs were not invented.
- **Validation:** Build and lint passed. TypeScript build checks record types; no test or standalone schema-validation script exists.

| ID | Subject | Status | Research / review note |
| --- | --- | --- | --- |
| `record-001` | Mohammad Hamidur Rahman | PENDING | Banglapedia search result supports death at Dhalai on 28 October 1971. |
| `record-002` | Nur Mohammad Sheikh | PENDING | Banglapedia and NTV results support the 5 September incident; NTV places it at Goalhati and Chutipur. |
| `record-003` | Mohammad Mostafa Kamal | PENDING | Banglapedia search result supports the 18 April Daruin battle. |
| `record-004` | Munshi Abdur Rouf | DISPUTED | Date conflict: a Banglapedia-based account reports 8 April, while Liberation War website reports 18 April. Date omitted pending human review. |
| `record-005` | Mahiuddin Jahangir | PENDING | Banglapedia and The Daily Star results support the 14 December battle at Rehaichar. |
| `record-006` | Mohammad Ruhul Amin | PENDING | Banglapedia and BSS results support the 10 December Rupsha River incident; cited accounts do not identify a formal upazila. |
| `record-007` | Mufti Mohammad Kased | PENDING | The Daily Star reports his death at Paithol, Gafargaon, on 15 June and says he is not officially recognized as a martyred freedom fighter. Review inclusion and recognition separately. |
| `record-008` | AFM Abdul Alim Chowdhury | PENDING | Abducted from Purana Paltan on 14 December; later recovered at Rayer Bazar. Exact death date not stated. |
| `record-009` | SMA Rashidul Hasan | PENDING | Abducted on 14 December; body recovered at Mirpur 22 days later. Record date is abduction, not death. |
| `record-010` | Ghiyasuddin Ahmad | PENDING | Abducted at Mohsin Hall on 14 December; recovered at Rayer Bazar 20 days later. Record date is abduction, not death. |

## Batch 2 — 2026-12-25

- **Records added:** `record-011`–`record-022` (12 records).
- **Coverage:** Dhaka, Rajshahi, Chandpur, and Jhenidah.
- **Cumulative records/statuses:** 22; 21 `PENDING`, 1 `DISPUTED`, 0 `VERIFIED`.
- **Sources:** All 12 new records have citations marked `NEEDS_URL_CHECK`; cumulatively all 22 records need direct URL verification.
- **Validation:** Build and lint passed; no test or standalone schema-validation script exists.

| ID | Subject | Status | Research / review note |
| --- | --- | --- | --- |
| `record-011` | ANM Faizul Mohee | PENDING | Banglapedia reports 14 December abduction and later body recovery at Rayer Bazar. |
| `record-012` | Serajul Haque Khan | PENDING | Banglapedia reports 14 December abduction and later body recovery at Mirpur. |
| `record-013` | Mohammad Mortaza | PENDING | Banglapedia reports 14 December abduction and recovery from Mirpur on 3 January 1972. |
| `record-014` | Mir Abdul Qayyum | PENDING | Banglapedia reports arrest and burial alive at Bablatala on the night of 25 November 1971. |
| `record-015` | Jogesh Chandra Ghosh | PENDING | Banglapedia reports he was shot at his Gandaria office on 4 April 1971. |
| `record-016` | Suleman Khan | PENDING | Banglapedia reports the 24 April 1971 attack at his Sheikhdi home in Faridganj. |
| `record-017` | M Abul Khair | PENDING | Banglapedia reports 14 December abduction and later body recovery at Mirpur; residence address is not given. |
| `record-018` | Momin Hossain | PENDING | The Daily Star lists him among the 27 freedom fighters named on the Kamanna memorial plaque. |
| `record-019` | Abdul Kader | PENDING | The Daily Star lists him among the 27 freedom fighters named on the Kamanna memorial plaque. |
| `record-020` | Shahidul Islam | PENDING | The Daily Star lists him among the 27 freedom fighters named on the Kamanna memorial plaque. |
| `record-021` | Fani Bhusan Kundo | PENDING | The Daily Star identifies him as a local resident killed in the Kamanna attack. |
| `record-022` | Ranga Bibi | PENDING | The Daily Star identifies her as a local resident killed in the Kamanna attack. |

## Batch 3 — 2026-12-25

- **Records added:** `record-023`–`record-034` (12 records).
- **Coverage:** Dhaka, Magura, Kurigram, and Bogura.
- **Cumulative records/statuses:** 34; 33 `PENDING`, 1 `DISPUTED`, 0 `VERIFIED`.
- **Sources:** All 12 new records have citations marked `NEEDS_URL_CHECK`; cumulatively all 34 records need direct URL verification.
- **Validation:** Build and lint passed; no test or standalone schema-validation script exists.

| ID | Subject | Status | Research / review note |
| --- | --- | --- | --- |
| `record-023` | Mohammad Fazle Rabbee | PENDING | Banglapedia reports abduction from Siddheswari on 15 December and body recovery on 18 December. |
| `record-024` | Khondakar Abu Taleb | PENDING | Banglapedia reports arrest in Mirpur on 29 March 1971 and later recovery of his body there; death date is not stated. |
| `record-025` | Abdul Wahab Talukdar | PENDING | The Daily Star reports his killing near Singjhar on 7 August 1971; exact upazila is not specified. |
| `record-026` | Lutfunnahar Helen | PENDING | The Daily Star and Prothom Alo results support her killing on 5 October 1971; exact site is unspecified and her body was not recovered. |
| `record-027` | Jogendranath Chowdhury (Khitish Chowdhury) | PENDING | The Daily Star names him among those killed at Chowdhurybari on 23 April 1971. |
| `record-028` | Manmath Kundu | PENDING | The Daily Star names him among those killed at Chowdhurybari on 23 April 1971. |
| `record-029` | Kalachand Kundu | PENDING | The Daily Star names him among those killed at Chowdhurybari on 23 April 1971. |
| `record-030` | Santosh Kundu | PENDING | The Daily Star names him among those killed at Chowdhurybari on 23 April 1971. |
| `record-031` | Durga Kundu | PENDING | The Daily Star names her among those killed at Chowdhurybari on 23 April 1971. |
| `record-032` | Kanailal Poddar | PENDING | The Daily Star names him among those killed at Chowdhurybari on 23 April 1971. |
| `record-033` | Brajomahan Saha | PENDING | The Daily Star names him among those killed at Chowdhurybari on 23 April 1971. |
| `record-034` | Kakoli | PENDING | The Daily Star reports five-year-old Kakoli was killed at Chowdhurybari; only the single name is reported. |

## Batch 4 — 2026-12-25

- **Records added:** `record-035`–`record-047` (13 records).
- **Coverage:** Rangpur, Narsingdi, Jashore, and Bogura.
- **Cumulative records/statuses:** 47; 45 `PENDING`, 2 `DISPUTED`, 0 `VERIFIED`.
- **Sources:** All 13 new records have citations marked `NEEDS_URL_CHECK`; cumulatively all 47 records need direct URL verification.
- **Validation:** Build and lint passed; no test or standalone schema-validation script exists.

| ID | Subject | Status | Research / review note |
| --- | --- | --- | --- |
| `record-035` | Jekrul Haque | PENDING | Banglapedia reports he was executed near Rangpur Cantonment on 12 April 1971. |
| `record-036` | Saroz Kumar Nath Adhikari | PENDING | Banglapedia reports arrest on 28 August and later killing near Panchdona; the record date is arrest, not a confirmed death date. |
| `record-037` | Abul Kashem Miah | PENDING | BSS reports abduction and killing at Airkhamar school, Borobari, on 9 November 1971. |
| `record-038` | Moktar Elahi | PENDING | BSS reports he was martyred at the Airkhamar site on 9 November 1971. |
| `record-039` | Mohammad Anwar Hossain | DISPUTED | One page gives 29 March 1971; Banglapedia describes the encounter after a 30 March disarm order but gives no date. Date withheld pending review. |
| `record-040` | Azhar Ali Fakir | PENDING | Mirzapur Union's official page lists him among 24 victims killed on 26 April 1971. |
| `record-041` | Osman Gani Fakir | PENDING | Mirzapur Union's official page lists him among 24 victims killed on 26 April 1971. |
| `record-042` | Azizur Rahman Fakir | PENDING | Mirzapur Union's official page lists him among 24 victims killed on 26 April 1971. |
| `record-043` | Ekramul Haque Fakir | PENDING | Mirzapur Union's official page lists him among 24 victims killed on 26 April 1971. |
| `record-044` | Sujir Uddin Fakir | PENDING | Mirzapur Union's official page lists him among 24 victims killed on 26 April 1971. |
| `record-045` | Sekendar Ali | PENDING | Mirzapur Union's official page lists him among 24 victims killed on 26 April 1971. |
| `record-046` | Bulu Majan Mia | PENDING | Mirzapur Union's official page lists him among 24 victims killed on 26 April 1971. |
| `record-047` | Jopi Pramanik | PENDING | Mirzapur Union's official page lists him among 24 victims killed on 26 April 1971. |

## Batch 5 — 2026-12-25

- **Records added:** `record-048`–`record-059` (12 records).
- **Cumulative records/statuses:** 59; 57 `PENDING`, 2 `DISPUTED`, 0 `VERIFIED`.
- **Sources:** All 12 new records have citations marked `NEEDS_URL_CHECK`; cumulatively all 59 records need direct URL verification.
- **Validation:** Build and lint passed; no test or standalone schema-validation script exists.

| ID | Subject | Status | Research / review note |
| --- | --- | --- | --- |
| `record-048` | Mofazzal Haider Chaudhuri | PENDING | Banglapedia and Prothom Alo support abduction and killing on 14 December; the report places the abduction at a family home in Shantibagh. |
| `record-049` | Anwar Pasha | PENDING | Banglapedia reports abduction from his university flat and killing at Mirpur shortly before 16 December; exact date omitted. |
| `record-050` | Munier Chowdhury | PENDING | Banglapedia describes abduction and killing shortly before the end of the war; BSS includes him among the intellectual martyrs commemorated on 14 December. |
| `record-051` | Shahidullah Kaiser | PENDING | Banglapedia reports he was taken on the night of 14 December and never returned; no separate death date or body recovery is stated. |
| `record-052` | Meherun Nesa | PENDING | Banglapedia reports she was killed at her Mirpur residence on 27 March 1971. |
| `record-053` | Kosiruddin Talukder | PENDING | Banglapedia dates his abduction to 29 May and reports his body was found later near Majhira; exact death date and upazila omitted. |
| `record-054` | Nirmala Nandi | PENDING | The Daily Star names her among those killed at Morar Bhita on 15 May 1971. |
| `record-055` | Anita | PENDING | The Daily Star names seven-year-old Anita among those killed at Morar Bhita; source gives no surname, which was not inferred. |
| `record-056` | Jyotirmoy Guhathakurta | PENDING | Banglapedia reports he was shot on 25 March and died at Dhaka Medical College Hospital on 30 March. |
| `record-057` | Govinda Chandra Dev | PENDING | Banglapedia reports he was killed on 26 March and buried in the Jagannath Hall mass grave. |
| `record-058` | ANM Muniruzzaman | PENDING | Banglapedia reports the 25 March attack on his residence and the deaths of family members; exact residence address omitted. |
| `record-059` | Santosh Chandra Bhattacharyya | PENDING | Banglapedia reports his killing on 14 December; exact site omitted. |

## Batch 6 — 2026-12-25

- **Records added:** `record-060`–`record-069` (10 records).
- **Coverage:** Rajshahi, Sylhet, Kurigram, Dhaka, Pabna, and Bagerhat.
- **Cumulative records/statuses:** 69; 67 `PENDING`, 2 `DISPUTED`, 0 `VERIFIED`.
- **Sources:** All 10 new records have Banglapedia citations marked `NEEDS_URL_CHECK`; Ashfakus Samad also has a Daily Star citation. Cumulatively all 69 records need direct URL verification.
- **Validation:** Build and lint passed; a record check confirmed sequential IDs, status counts, and a `NEEDS_URL_CHECK` citation on every record. No standalone schema-validation script exists.

| ID | Subject | Status | Research / review note |
| --- | --- | --- | --- |
| `record-060` | Mamun Mahmud | PENDING | Banglapedia reports his removal to the Rajshahi cantonment on 26 March and a radio report of the DIG's killing on 13 April; exact death date is not established. |
| `record-061` | Khwaja Nizamuddin Bhuyan | PENDING | Banglapedia reports his death in battle near Atgram Road market, Kanaighat, on 4 September 1971. |
| `record-062` | Abu Mayeen Ashfakus Samad | PENDING | Banglapedia and The Daily Star support his death at Raiganj Bridge in Nageshwari on 20 November 1971. |
| `record-063` | Selina Parvin | PENDING | Banglapedia reports abduction from Siddheswari on 13 December and killing at Rayer Bazar; the record date is the abduction date. |
| `record-064` | Anudvaipayan Bhattacharya | PENDING | Banglapedia reports he was shot dead at Jagannath Hall on the night of 25 March 1971. |
| `record-065` | ANM Gholam Mostafa | PENDING | Banglapedia reports abduction from Gopibagh on 11 December; he was never traced and was reported killed, with no confirmed death date. |
| `record-066` | Khondakar Abul Kashem | PENDING | Banglapedia reports abduction near Chhondaha Bridge on 9 September and no later trace; exact bridge location needs review. |
| `record-067` | Mohammad Moazzem Hossain | PENDING | Banglapedia reports he was shot by Razakars on 28 October while returning from Badokhali camp; exact killing site omitted. |
| `record-068` | Nizamuddin Ahmad | PENDING | Banglapedia reports abduction and killing at Rokanpurn, Dhaka, on 12 December 1971. |
| `record-069` | Nazmul Hoque Sarkar | PENDING | Banglapedia reports he was taken from a Rajshahi hideout after 25 March; exact date and site omitted. |

## Batch 7 — 2026-12-25

- **Records added:** `record-070`–`record-079` (10 records).
- **Coverage:** Sylhet, Rajshahi, Dhaka, and Narayanganj.
- **Cumulative records/statuses:** 79; 75 `PENDING`, 4 `DISPUTED`, 0 `VERIFIED`.
- **Sources:** All 10 new records have citations marked `NEEDS_URL_CHECK`; the six Sylhet Medical College records cite the same Banglapedia account. Cumulatively all 79 records need direct URL verification.
- **Validation:** Build and lint passed; a record check confirmed sequential IDs, status counts, URL-check flags, and unique source/audit IDs. No standalone schema-validation script exists.

| ID | Subject | Status | Research / review note |
| --- | --- | --- | --- |
| `record-070` | Shamsuddin Ahmed | PENDING | Banglapedia reports he was shot at Sylhet Medical College on 9 April 1971. |
| `record-071` | Shyamal Kanti Lala | PENDING | Banglapedia names him among hospital staff shot on 9 April 1971. |
| `record-072` | Mahmudur Rahman | PENDING | Banglapedia names nurse Mahmudur Rahman among hospital staff shot on 9 April 1971. |
| `record-073` | Muhibur Rahman | PENDING | Banglapedia names peon Md. Muhibur Rahman among hospital staff shot on 9 April 1971. |
| `record-074` | Mokhlesur Rahman | PENDING | Banglapedia names him among hospital staff shot on 9 April 1971. |
| `record-075` | Korban Ali | PENDING | Banglapedia names ambulance driver Korban Ali among hospital staff shot on 9 April 1971. |
| `record-076` | Sukharanjan Samaddar | PENDING | Banglapedia reports his abduction from his Rajshahi residence on 14 April; he was not traced afterward. |
| `record-077` | Shahid Saber | PENDING | Banglapedia reports he died in the fire at the Daily Sangbad office on 31 March 1971. |
| `record-078` | Ranada Prasad Saha | DISPUTED | The Daily Star gives two specific abduction sites: the Kumudini Welfare Trust head office (2017) and his Narayanganj residence (2021). |
| `record-079` | Bhavani Prasad Saha | DISPUTED | Abducted with his father; the same two Daily Star reports disagree on the exact site. |

## Batch 8 — 2026-12-25

- **Records added:** `record-080`–`record-091` (12 records).
- **Coverage:** Cumilla, Rajshahi, Dhaka, Pabna, and Chattogram.
- **Cumulative records/statuses:** 91; 85 `PENDING`, 6 `DISPUTED`, 0 `VERIFIED`.
- **Sources:** All 12 new records have citations marked `NEEDS_URL_CHECK`; cumulatively all 91 records need direct URL verification.
- **Validation:** Build and lint passed; a record check confirmed sequential IDs, status counts, URL-check flags, and unique source/audit IDs. No standalone schema-validation script exists.

| ID | Subject | Status | Research / review note |
| --- | --- | --- | --- |
| `record-080` | Dhirendranath Datta | PENDING | Banglapedia reports his arrest with his son on 29 March and their killing at Mainamati Cantonment; date is the arrest date. |
| `record-081` | Dilipkumar Datta | PENDING | Banglapedia names him among those arrested with Dhirendranath Datta and killed at Mainamati Cantonment. |
| `record-082` | Muhammad Habibar Rahman | PENDING | Banglapedia reports arrest on 15 April and confinement at Rajshahi University; he was not traced afterward. |
| `record-083` | Mohammad Abdul Muktadir | DISPUTED | Banglapedia gives the night of 25 March; another biography narrates the shooting at sunrise on 26 March. Date omitted pending review. |
| `record-084` | Altaf Mahmud | PENDING | Banglapedia reports arrest on 30 August and later killing; no separate death date or exact site is stated. |
| `record-085` | Muhammad Aminuddin | PENDING | Banglapedia reports arrest on 26 March and shooting death on 29 March 1971. |
| `record-086` | Ataur Rahman Khan Khadim | PENDING | Banglapedia reports his killing at the Shahidullah Hall teachers' quarters on the night of 25 March. |
| `record-087` | Mujibur Rahman Chowdhury | PENDING | The Daily Star and family account place his death during the Chattogram Cantonment attack; neither establishes an exact calendar date. |
| `record-088` | Shafi Imam Rumi | PENDING | The Daily Star reports his arrest on 29 August and that he never returned; date is the arrest date. |
| `record-089` | Bodi | DISPUTED | Daily Star reports use Bodi, Bodiul Alam (Bodi), and Badi; the exact identity and spelling require review. |
| `record-090` | Abdul Halim Chowdhury (Jewel) | PENDING | The Daily Star identifies him as a Crack Platoon member arrested in Dhaka on 29 August. |
| `record-091` | Magfar Ahmed Chowdhury (Azad) | PENDING | The Daily Star identifies him as a Crack Platoon member arrested in Dhaka on 29 August. |

## Batch 9 — 2026-12-25

- **Records added:** `record-092`–`record-101` (10 records).
- **Coverage:** Rangpur (Saidpur intellectuals executed at Balarkhail).
- **Cumulative records/statuses:** 101; 94 `PENDING`, 7 `DISPUTED`, 0 `VERIFIED`.
- **Sources:** All 10 new records cite The Daily Star and are marked `NEEDS_URL_CHECK`; Dr Yakub Ali also has a second local-source citation documenting an identity/name discrepancy. Cumulatively all 101 records need direct URL verification.
- **Validation:** Build and lint passed; a record check confirmed sequential IDs, status counts, URL-check flags, and unique source/audit IDs. No standalone schema-validation script exists.

| ID | Subject | Status | Research / review note |
| --- | --- | --- | --- |
| `record-092` | Dr Shamsul Haque | PENDING | The Daily Star names the physician and politician among those executed at Balarkhail on 12 April 1971. |
| `record-093` | Tulsiram Agarwala | PENDING | The Daily Star names him among those executed at Balarkhail on 12 April 1971. |
| `record-094` | Dr Badiuzzaman | PENDING | The Daily Star names the physician among those executed at Balarkhail on 12 April 1971. |
| `record-095` | Dr Yakub Ali | DISPUTED | The Daily Star gives Dr Yakub Ali; a local list gives S M Yakub. Whether these are the same person is unconfirmed. |
| `record-096` | Jamuna Prasad Kedia | PENDING | The Daily Star names the education patron and philanthropist among those executed at Balarkhail on 12 April 1971. |
| `record-097` | Rameshwar Lal Agarwala | PENDING | The Daily Star names him among those executed at Balarkhail on 12 April 1971. |
| `record-098` | Harihar Prasad | PENDING | The Daily Star names him among those executed at Balarkhail on 12 April 1971. |
| `record-099` | Hariram Singhania | PENDING | The Daily Star names the businessman among those executed at Balarkhail on 12 April 1971. |
| `record-100` | Aminul Haque | PENDING | The Daily Star names the theatre actor among those executed at Balarkhail on 12 April 1971. |
| `record-101` | Benarasi Lala Gupta | PENDING | The Daily Star names the businessman among those executed at Balarkhail on 12 April 1971. |

## Batch 10 — 2026-12-25

- **Records added:** `record-102`–`record-111` (10 records).
- **Coverage:** Thatta, Pakistan; Dhaka; Chattogram; and Rangpur.
- **Cumulative records/statuses:** 111; 103 `PENDING`, 8 `DISPUTED`, 0 `VERIFIED`.
- **Sources:** All 10 new records have citations marked `NEEDS_URL_CHECK`; Phulchand Kedia's record awaits independent corroboration, and Ayez Uddin/Ayez Ali is flagged as a possible identity conflict. Cumulatively all 111 records need direct URL verification.
- **Validation:** Build and lint passed; a record check confirmed sequential IDs, status counts, URL-check flags, and unique source/audit IDs. No standalone schema-validation script exists.

| ID | Subject | Status | Research / review note |
| --- | --- | --- | --- |
| `record-102` | Matiur Rahman | PENDING | Banglapedia reports his death in the 20 August 1971 training-aircraft crash near Thatta, Pakistan, while attempting to join the Liberation War. |
| `record-103` | Syed Nazmul Haque | PENDING | Banglapedia reports his abduction from Purana Paltan on 10 December; his body was not recovered. |
| `record-104` | Sirajuddin Hossain | PENDING | Banglapedia reports his arrest from Chamelibagh on 10 December and subsequent killing; no separate death date is stated. |
| `record-105` | Azharul Haque | PENDING | Banglapedia reports his body was found on 16 November near Notre Dame College; The Daily Star reports the killing on 15 November. |
| `record-106` | ABM Hamayun Kabir | PENDING | Banglapedia and The Daily Star report his killing with Dr Azharul Haque; body found on 16 November. |
| `record-107` | Mohammad Sadat Ali | PENDING | Banglapedia reports his arrest from his university residence on 26 April; he was not traced afterward. |
| `record-108` | Muhammad Shafi | PENDING | Banglapedia reports detention on 7 April, brief release, renewed detention, and a reported killing; his body was not found. |
| `record-109` | Khondakar Ehsanul Haque | PENDING | Banglapedia reports his detention with Muhammad Shafi and that he was reported killed; his body was not found. |
| `record-110` | Phulchand Kedia | PENDING | Named in a local memorial list of those killed at Balarkhail on 12 April; independent corroboration is pending. |
| `record-111` | Ayez Uddin (also reported as Ayez Ali) | DISPUTED | A local list says Ayez Uddin; The Daily Star says Ayez Ali. Whether these are the same railway employee is unresolved. |

## Batch 11 — 2026-12-25

- **Records added:** `record-112`–`record-121` (10 records).
- **Coverage:** Dhaka; Rajshahi; Natore; Moulvibazar; and Golahat, Saidpur.
- **Cumulative records/statuses:** 121; 112 `PENDING`, 9 `DISPUTED`, 0 `VERIFIED`.
- **Sources:** The five biographical records cite Banglapedia; five named Golahat victims cite a local memorial account and await independent corroboration. All new citations are marked `NEEDS_URL_CHECK`; cumulatively all 121 records need direct URL verification.
- **Validation:** `npm run build`, `npm run lint`, `git diff --check`, and record/source/audit consistency checks passed. IDs are sequential and unique; status counts match the cumulative totals. No separate schema-validation script exists.

| ID | Subject | Status | Research / review note |
| --- | --- | --- | --- |
| `record-112` | Atiqur Rahman | PENDING | Banglapedia reports his abduction from Gopibagh on 26 September 1971 and that he could not be traced; date records abduction, not confirmed death. |
| `record-113` | ABM Nurul Alam | PENDING | Banglapedia reports he was shot at the Zoha Hall army camp in Rajshahi on 20 November 1971. |
| `record-114` | Abul Fazal Ziaur Rahman | DISPUTED | Banglapedia says abducted on 14 April and untraced; Wikipedia lists 23 May death at Dhaka Cantonment, but its narrative says he was never seen again. |
| `record-115` | M Anwarul Azim | PENDING | Banglapedia reports execution at Gopal Sagar in the North Bengal Sugar Mill residential area after the 5 May 1971 arrest. |
| `record-116` | Rakhal Chandra Das | PENDING | Banglapedia reports his abduction from Mirzapur Ispahani Tea Garden Hospital on 12 May; he was not traced. |
| `record-117` | Poonamchand Kedia | PENDING | Named in a local Golahat memorial account; spelling and identity await independent corroboration. |
| `record-118` | Pradeep Kumar Agarwala | PENDING | Named in a local Golahat memorial account; spelling and identity await independent corroboration. |
| `record-119` | Rajesh Kumar Agarwala | PENDING | Named in a local Golahat memorial account; spelling and identity await independent corroboration. |
| `record-120` | Suresh Kedia | PENDING | Named in a local Golahat memorial account; spelling and identity await independent corroboration. |
| `record-121` | Mita Kedia | PENDING | Named in a local Golahat memorial account; spelling and identity await independent corroboration. |

## Batch 12 — 2026-12-25

- **Records added:** `record-122`–`record-131` (10 records).
- **Coverage:** Golahat railway culvert, Saidpur, Nilphamari.
- **Cumulative records/statuses:** 131; 122 `PENDING`, 9 `DISPUTED`, 0 `VERIFIED`.
- **Sources:** All 10 names are drawn from the same local Golahat memorial account cited in batch 11. Individual identities and spellings await independent corroboration; citations are marked `NEEDS_URL_CHECK`. Cumulatively all 131 records need direct URL verification.
- **Validation:** `npm run build`, `npm run lint`, `git diff --check`, and record/source/audit consistency checks passed. IDs are sequential and unique; status counts match the cumulative totals. No separate schema-validation script exists.

| ID | Subject | Status | Research / review note |
| --- | --- | --- | --- |
| `record-122` | Lalit Kumar | PENDING | Named in a local Golahat memorial account; the source provides no additional identifying details. |
| `record-123` | Dilip Kumar | PENDING | Named in a local Golahat memorial account; the source provides no additional identifying details. |
| `record-124` | Salil Kumar | PENDING | Named in a local Golahat memorial account; the source provides no additional identifying details. |
| `record-125` | Sumitra Devi | PENDING | Named in a local Golahat memorial account; identity and spelling await independent corroboration. |
| `record-126` | Usha Agarwala | PENDING | Named in a local Golahat memorial account; identity and spelling await independent corroboration. |
| `record-127` | Sunita | PENDING | The account gives only this name; no surname is inferred. |
| `record-128` | Rita | PENDING | The account gives only this name; no surname is inferred. |
| `record-129` | Purushottam Lal Agarwala | PENDING | Named in a local Golahat memorial account; identity and spelling await independent corroboration. |
| `record-130` | Bimal Kumar Agarwala | PENDING | Named in a local Golahat memorial account; identity and spelling await independent corroboration. |
| `record-131` | Murulidhar Agarwala | PENDING | Named in a local Golahat memorial account; identity and spelling await independent corroboration. |

## Batch 13 — 2026-12-25

- **Records added:** `record-132`–`record-141` (10 records).
- **Coverage:** Chattogram; Jessore; and Golahat, Saidpur.
- **Cumulative records/statuses:** 141; 132 `PENDING`, 9 `DISPUTED`, 0 `VERIFIED`.
- **Sources:** The first three records cite Banglapedia, with a second secondary citation for Major AKM Asadul Haq. Seven additional Golahat names come from the same local memorial account cited in the previous batches and await independent corroboration. All new citations are marked `NEEDS_URL_CHECK`; cumulatively all 141 records need direct URL verification.
- **Validation:** `npm run build`, `npm run lint`, `git diff --check`, and record/source/audit consistency checks passed. IDs are sequential and unique; status counts match the cumulative totals. No separate schema-validation script exists.

| ID | Subject | Status | Research / review note |
| --- | --- | --- | --- |
| `record-132` | Major AKM Asadul Haq | PENDING | Banglapedia reports detention at the Chittagong CMH and execution on 17 April 1971. |
| `record-133` | Mashiur Rahman | PENDING | Banglapedia reports his arrest on 25 March and killing at Jessore Cantonment on 25 April 1971. |
| `record-134` | Sheikh Abdus Salam | PENDING | Banglapedia reports his early-May arrest and killing at Jessore Cantonment on 13 May 1971. |
| `record-135` | Nita Kumari | PENDING | Named in a local Golahat memorial account; identity and spelling await independent corroboration. |
| `record-136` | Pushpa Devi | PENDING | Named in a local Golahat memorial account; identity and spelling await independent corroboration. |
| `record-137` | Mangalilal Agarwala | PENDING | Named in a local Golahat memorial account; identity and spelling await independent corroboration. |
| `record-138` | Lalitkumar Agarwala | PENDING | Named in a local Golahat memorial account; identity and spelling await independent corroboration. |
| `record-139` | Ranjit Kumar Agarwala | PENDING | Named in a local Golahat memorial account; identity and spelling await independent corroboration. |
| `record-140` | Manik Kumar Agarwala | PENDING | Named in a local Golahat memorial account; identity and spelling await independent corroboration. |
| `record-141` | Tilok Kumar Agarwala | PENDING | Named in a local Golahat memorial account; identity and spelling await independent corroboration. |

## Batch 14 — 2026-12-25

- **Records added:** `record-142`–`record-151` (10 records).
- **Coverage:** Noakhali, Habiganj, Panchagarh, Brahmanbaria, Sylhet, Lakshmipur, Rajshahi, Sunamganj, Kushtia, and Sherpur; each record concerns a distinct incident.
- **Cumulative records/statuses:** 151; 140 `PENDING`, 11 `DISPUTED`, 0 `VERIFIED`.
- **Sources:** Each record cites one or more accounts returned by live search. All new citations remain `NEEDS_URL_CHECK` because direct DNS/HTTP checks failed; cumulatively all 151 records have citations requiring direct verification. Multiple accounts may share an underlying source and do not by themselves establish independence.
- **Validation:** Build, lint, whitespace and record/source/audit consistency checks passed. There is no standalone test or schema-validation script.

| ID | Subject | Status | Research / review note |
| --- | --- | --- | --- |
| `record-142` | Ali Hossain | PENDING | Named in accounts of the 15 June Shreepur–Sonapur massacre in Noakhali. |
| `record-143` | Jagatjyoti Das | PENDING | Prothom Alo and a historical account report his death at Badalpur on 16 November. |
| `record-144` | Nurul Haque | PENDING | Named as killed in the 22 November night attack at Amarkhana; date denotes the start of the battle. |
| `record-145` | Mohammad Ashraf Ali Khan | PENDING | Prothom Alo reports his death at Azampur near Akhaura on 3 December. |
| `record-146` | Captain Mahbubur Rahman | PENDING | Bangla Tribune reports a fellow fighter's account of his death at Kanaighat in the 21 November battle. |
| `record-147` | Ruhul Amin (Bir Bikram) | PENDING | The cited accounts report the 27 November death and late-November operation at Ramganj; precise death site requires corroboration. Distinct from naval Bir Sreshtho `record-006`. |
| `record-148` | Abul Kasem (Bir Bikram) | DISPUTED | One account reports Hakimpur and Sector 8; a similarly named biography describes Haripur and Sector 7. Identity match and exact location are unresolved. |
| `record-149` | Sirajul Islam (Bir Bikram) | DISPUTED | Kishorgonj.com and The Daily Star report death in the Sachna battle; Noakhalipedia reports death en route to India and describes different units. Whether the accounts refer to the same person is unresolved. |
| `record-150` | Habibur Rahman (Bir Pratik) | PENDING | A historical account reports his death at Sherpur, Daulatpur, on 26 November; distinct from professor `record-082`. |
| `record-151` | Sirajul Haque (Bir Pratik) | PENDING | Two accounts report his death at Nakshi border outpost on 4 August. |

## Batch 15 — 2026-12-25

- **Records added:** `record-152`–`record-161` (10 records).
- **Coverage:** Pirojpur, Magura, Habiganj, Brahmanbaria, Chandpur, Chattogram, and Jhalakathi; each record concerns a distinct incident.
- **Cumulative records/statuses:** 161; 149 `PENDING`, 12 `DISPUTED`, 0 `VERIFIED`.
- **Sources:** Each record cites accounts returned by live search. Direct DNS/HTTP checks remain unavailable; all new citations are marked `NEEDS_URL_CHECK`. Accounts may share sources and do not necessarily provide independent corroboration.
- **Validation:** Build, lint, whitespace and record/source/audit consistency checks passed. There is no standalone test or schema-validation script.

| ID | Subject | Status | Research / review note |
| --- | --- | --- | --- |
| `record-152` | Hirendra Mahajan | PENDING | Prothom Alo reports his killing at the Baleshwar landing on 6 May. |
| `record-153` | Moktadirul Islam | PENDING | Prothom Alo reports his killing at Kawkhali landing on 22 May; check the spelling. |
| `record-154` | Abir Hossain | PENDING | Reports describe his death in the 16 October Joyrampur battle. |
| `record-155` | Zahurul Alam Mukul | PENDING | Reports describe his death in the separate 8 October Binodpur battle. |
| `record-156` | Ramiz Uddin | PENDING | A memorial account reports death in fighting in the Balumara area on 16 May. |
| `record-157` | Abdus Salam (Bir Bikram) | PENDING | Accounts report his death near the Salda river on 5 August; distinct from `record-134`. |
| `record-158` | Abul Hossain (Bir Pratik) | DISPUTED | Wikipedia places Hasnabad in Hajiganj; সংগ্রামের নোটবুক places the battle in Faridganj. Verify the precise site and administrative boundary. |
| `record-159` | Mohammad Hossain (Bir Pratik) | PENDING | A university history club reports his death in the Karnaphuli river; exact date and upazila are unestablished. |
| `record-160` | Abdur Razzaq | PENDING | Reports name him among those killed in the overnight Rajapur battle; the date records the start of fighting, not a confirmed death date. |
| `record-161` | Jahangir Hossain (Bir Pratik) | PENDING | An account describes his death in the Kumira battle; the date denotes the start of the 26–28 March fighting, not a confirmed death date. Distinct from `record-005`. |

## Batch 16 — 2026-12-25

- **Records added:** `record-162`–`record-171` (10 records).
- **Coverage:** Brahmanbaria, Dinajpur, Cumilla, Feni, Kishoreganj, Manikganj, and Jashore.
- **Cumulative records/statuses:** 171; 156 `PENDING`, 15 `DISPUTED`, 0 `VERIFIED`.
- **Sources:** All new citations are marked `NEEDS_URL_CHECK` because direct DNS/HTTP verification remains unavailable. Search snippets are used as drafting evidence and do not establish URL or source independence.
- **Validation:** Build, lint, whitespace and record/source/audit consistency checks passed. There is no standalone test or schema-validation script.

| ID | Subject | Status | Research / review note |
| --- | --- | --- | --- |
| `record-162` | Abdul Baset (Bir Pratik) | PENDING | Accounts place his death at Krishnapur on 12 November 1971. |
| `record-163` | Mohammad Amanullah (Bir Bikram) | PENDING | Accounts place his death in the 13 December Khansama attack. |
| `record-164` | Abdul Motaleb (Bir Bikram) | PENDING | Accounts place his death near Mohonpur bridge on 27 April 1971. |
| `record-165` | Kazi Murshedul Alam (Bir Pratik) | PENDING | Accounts describe the Chandidar attack on 22 November; spelling varies. |
| `record-166` | Mohammad Sharif (Bir Pratik) | PENDING | Bibirbazar fighting in late March or April; no exact death date assigned. |
| `record-167` | Ali Ashraf (Bir Bikram) | DISPUTED | A single biography gives late-September for Kongsatala and no exact date; a separate Bir Uttam Ali Ashraf account must not be merged. |
| `record-168` | Abdur Rab Chowdhury (Bir Bikram) | PENDING | Accounts place his death in the Bilonia fighting on 5 December. |
| `record-169` | Mohammad Selim (Bir Pratik) | DISPUTED | Accounts give 26 November but differ on Pyradaha/Parabhanga locality spelling. |
| `record-170` | Mahfuzur Rahman Khan (Bir Pratik) | PENDING | Baraikhali attack in October 1971; exact death date omitted. |
| `record-171` | Tariqullah (Bir Bikram) | DISPUTED | Kagajpukur date conflicts between 28 and 29 November 1971. |

## Batch 17 — 2026-12-25

- **Records added:** `record-172`–`record-183` (12 records).
- **Coverage:** Satkhira, Feni, Cumilla, Kushtia, Jamalpur, Jhalakathi, Jashore, Noakhali, Narayanganj, and Brahmanbaria.
- **Cumulative records/statuses:** 183; 165 `PENDING`, 18 `DISPUTED`, 0 `VERIFIED`.
- **Sources:** All new citations are marked `NEEDS_URL_CHECK` because direct DNS/HTTP verification remains unavailable. Search snippets are drafting evidence, not verified URL content or proof of source independence.
- **Validation:** Build, lint, whitespace and record/source/audit consistency checks passed. There is no standalone test or schema-validation script.

| ID | Subject | Status | Research / review note |
| --- | --- | --- | --- |
| `record-172` | Abdul Wahed (Bir Pratik) | PENDING | Wounded at Teligachhi on 21 June and died in India on 23 June; dates are distinguished. |
| `record-173` | Air Ahmad (Bir Bikram) | PENDING | Reported killed in the 9 November Bilonia rail-line ambush. |
| `record-174` | Jumma Mia (Bir Bikram) | DISPUTED | One account gives a broad April period, another gives 9 May at Bibirbazar. |
| `record-175` | Sheikh Didar Ali (Bir Pratik) | PENDING | Accounts place his death near Durbachara on 5 September. |
| `record-176` | Mohammad Shahjahan Ali (Bir Bikram) | PENDING | Teenage martyr near Dhanuya Kamalpur; exact death date omitted. |
| `record-177` | Hochan Ali | PENDING | Reported killed in the overnight Rajapur battle beginning 22 November; exact death time omitted. |
| `record-178` | Abdul Malek Patwari (Bir Pratik) | DISPUTED | A general Jashore/Sector 8 biography gives no exact date or battle location. |
| `record-179` | Abul Kalam Azad (Noakhali Bir Bikram) | DISPUTED | Available biography gives no exact battle, date or location. |
| `record-180` | Bajlu Mia (Bir Pratik) | PENDING | Reported killed at Kuripara on 15 December; exact martyrdom time not separately established. |
| `record-181` | Abdul Halim (Bir Bikram) | PENDING | Night attack at Chandpur-Latumura began 22 November; exact death time omitted. |
| `record-182` | Mohammad Zakir Hossain (Bir Pratik) | PENDING | Accounts place his death in the 26 August Salda river fighting. |
| `record-183` | Abdul Latif (Bir Pratik) | PENDING | Mandabhag river-crossing killing in 1971; no exact death date established. |

## Needs Human Review

- Resolve the conflicting death date and confirm the exact site for Munshi Abdur Rouf before adding a date.
- Confirm direct accessibility and contents of all 183 records' citations marked `NEEDS_URL_CHECK`.
- Review the inclusion/recognition basis for Mufti Mohammad Kased, whose reported martyr status is not official.
- Confirm city-level location labels and Bengali name spellings where sources do not provide a formal upazila or Bengali spelling; verify Bengali spellings for the five Kamanna victims against the memorial plaque.
- Verify Abdul Wahab Talukdar's upazila and Lutfunnahar Helen's exact death site.
- Confirm the names, identities, and Bengali spellings of the Chowdhurybari victims, including Kakoli's single-name identity.
- Check the Jekrul/Zikrul spelling variant, Saroz Kumar Nath Adhikari's death date versus documented abduction date, and Mirzapur Union victim spellings and village assignments.
- Resolve the conflicting date evidence for Mohammad Anwar Hossain.
- Check the exact dates or killing sites omitted by sources for records `record-049`, `record-051`, `record-053`, `record-058`, `record-060`, `record-065`–`record-067`, and `record-069`; confirm that abduction dates are not misread as death dates.
- Verify the exact location of the abduction of Khondakar Abul Kashem and the spelling of Rokanpurn in Nizamuddin Ahmad's account.
- Resolve the conflicting exact abduction site for Ranada Prasad Saha and Bhavani Prasad Saha; verify Bengali name spellings for the six Sylhet Medical College victims.
- Resolve the 25/26 March date conflict for Mohammad Abdul Muktadir and the Bodi/Badi spelling and identity question; confirm that recorded dates for abductions are not mistaken for death dates.
- Resolve whether Dr Yakub Ali and S M Yakub are the same Balarkhail victim and confirm Bengali spellings for the newly added Saidpur names.
- Resolve whether the railway employee listed as Ayez Uddin is the same person as Ayez Ali, corroborate Phulchand Kedia's name independently, and confirm the reported killing-date chronology for the Azharul Haque/Hamayun Kabir records.
- Resolve the conflicting fate/date/location claim for Abul Fazal Ziaur Rahman; corroborate the five individually named Golahat victims and verify their Bengali spellings.
- Corroborate the additional ten Golahat names independently; the source provides little or no identifying detail for some entries, and verify all Bengali spellings.
- Corroborate the additional seven Golahat names from batch 13 independently and verify their Bengali spellings.
- Resolve the identity and Hakimpur/Haripur and Sector 8/Sector 7 discrepancies for `record-148`; resolve whether the differing Sachna accounts in `record-149` describe the same Sirajul Islam and where he died.
- Independently verify the 10 batch-14 identities, spellings, locations, and source independence; confirm Ruhul Amin's exact death site and that the Amarkhana date denotes the night battle.
- Resolve the Hajiganj/Faridganj location conflict for `record-158`; confirm the exact date and administrative location for `record-159`.
- Review all batch-15 identities, spellings, locations, and source independence, especially the night-battle and multi-day incident dates in `record-160` and `record-161`.
- Review the 28/29 November conflict for `record-171` and the exact locality spelling for `record-169`.
- Verify that `record-167` is not confused with the separate Bir Uttam Ali Ashraf incident in Chattogram.
- Review records with incident-period-only dates: `record-166`, `record-167`, and `record-170`; do not convert period references into confirmed death dates.
- Verify the 21 June incident and 23 June death distinction for `record-172`; resolve the broad April/9 May conflict for `record-174`.
- Confirm the exact village, date and source independence for `record-176`; verify the Rajapur overnight date in `record-177`.
- Resolve the insufficient identity and location evidence for `record-178` and `record-179`; do not treat unspecified battles as verified.
- Review `record-180`–`record-183` for exact dates, battle sites and source independence, especially the overnight and period-only records.
- Independently verify all batch-16 identities, Bengali spellings, locations, dates and source independence.
- Independently verify all batch-17 records; no record is marked `VERIFIED`.
- Independently review all 183 records; none is marked `VERIFIED`.
