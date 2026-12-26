# Feasibility: genuine public submissions

Prepared 2026-12-26. Nothing here has been built, enabled or purchased.

## Where things stand
- The public site is static (Netlify) and is **not connected** to a database. The old form wrote only to the visitor's
  browser, so it is now replaced by a notice. Its code is kept (`src/lib/features.ts`).
- A Supabase project address and publishable key are in `.env.example`. A publishable key is meant to be public; what
  protects the data is row-level security. The live project was not contacted, so its actual tables, policies and
  sign-up settings are unknown.

## Netlify Forms
| Topic | Assessment |
|---|---|
| Cost | Reported free with no submission cap on current credit-based plans; older plans: 100 per month. The free plan pauses sites when its monthly credits run out. Check which plan this site is on. |
| Spam | Akismet filtering on every submission; honeypot and reCAPTCHA optional. |
| Security | No accounts and nothing public to read. Netlify holds submitters' personal details, so a privacy notice and consent are needed. |
| Persistence | Stored in Netlify and exportable. Retention and backup terms **not confirmed**; export regularly. |
| Uploads | About 8 MB per request, one file per field. Start without uploads: ask for references and links. |
| Moderation | Manual, from the dashboard or e-mail notifications. No review states or history. |
| Work to build | Small: a form, a hidden static copy so Netlify detects it, form detection switched on, a thank-you page. |

## Supabase
| Topic | Assessment |
|---|---|
| Cost | Free: 500 MB database, 2 projects, **pauses after about a week without use, no backups**. Pro: from US$25 per month, daily backups kept 7 days. |
| Spam | CAPTCHA (hCaptcha or Turnstile) covers sign-in and sign-up, not row inserts by signed-in users; inserts need their own limits. |
| Security | Strong if row-level security is right; see the gaps below. |
| Persistence | A real database. On the free plan you must take backups yourself. |
| Moderation | The schema has statuses, votes and an audit log, but no sign-in screen, moderation screen or working approval path. |
| Work to build | Large: accounts, moderation screens, policy fixes, backups, monitoring. |

### Gaps found in `supabase/schema.sql` (fix before any connection)
1. A submitter can add sources to their own record at any time, including after it is verified.
2. A submitter can write audit-log entries with any wording, such as "Verified", on their own record.
3. Records and sources are publicly readable while merely "in review".
4. No policy lets a reviewer change a record's status, so nothing can be moderated through the app.
5. The seeded event summary still says "community-reviewed".

If that schema has already been applied to the live project and sign-up is open, strangers could create rows now.
**Owner check:** in the Supabase dashboard, confirm whether the tables exist and consider turning sign-ups off.

## Recommendation
1. Start with **Netlify Forms as intake only**. Nothing submitted appears on the site. Each worthwhile submission enters
   the existing pipeline: registry, source check, owner verification, approval.
2. Move to Supabase only when several reviewers need accounts, and after the gaps above are fixed.

## Administrative workload (rough estimate, not measured)
- Set-up: about a day of development, plus the privacy and consent wording.
- Per genuine submission: 15–45 minutes to check sources and duplicates and reply.
- Weekly: clear spam and export submissions.

## Decisions needed before building
- Who answers submitters, how quickly, and from which contact address.
- Privacy notice, consent wording and how long personal details are kept.
- Whether to open a simple corrections contact first. The site currently offers **no way to report an error**.

## Sources
Pricing and limits come from web-search summaries, mostly of third-party pages. Vendor pages could not be read from the
build environment; confirm before deciding.
- https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/credit-based-pricing-plans/
- https://www.staticforms.dev/blog/netlify-forms-vs-static-forms-comparison
- https://answers.netlify.com/t/file-upload-limits-on-forms/136798
- https://www.nocode.mba/articles/supabase-pricing
- https://supabase.com/docs/guides/auth/auth-captcha
- https://supabase.com/docs/guides/auth/rate-limits
