# Genocyclopedia

An evidence-based, community-reviewed archive for documenting genocide victims. The initial collection covers the Bangladesh Liberation War of 1971. The local demo uses clearly labeled sample records and browser storage; it does not represent real people or historical casualty totals.

## Run locally

```sh
npm install
npm run dev
```

`npm run build` runs the TypeScript project checks and creates the production build in `dist/`.

## Connect Supabase

1. Create a Supabase project. In **Project Settings → API**, copy the Project URL and the **publishable** (or legacy `anon`) key. Never put a `service_role` key in this frontend.
2. In the Supabase **SQL Editor**, run [`supabase/schema.sql`](supabase/schema.sql), then run [`supabase/migrations/202612190001_archive_auth_review.sql`](supabase/migrations/202612190001_archive_auth_review.sql).
3. In **Authentication → Providers → Email**, enable Email sign-in. Configure the confirmation and password policies appropriate for your project; if confirmations are enabled, users must confirm before signing in.
4. Copy `.env.example` to `.env.local`, set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, then restart with `npm run dev`. The app uses sample records and browser storage when either variable is absent.
5. Sign up in the app. A database trigger creates each user's `member` profile. The profile and role are shown after sign-in.
6. To grant reviewer access, find the account UUID in **Authentication → Users**, then run this in the SQL Editor as a trusted project administrator:

   ```sql
   update public.profiles
   set role = 'reviewer'
   where id = 'AUTH_USER_UUID';
   ```

   Grant `admin` instead only to trusted administrators. Never allow users to change their own role. Role changes are performed in the SQL Editor and are enforced by RLS and database review functions.

Authenticated members can submit records and citations; submissions start `PENDING`, and citations are visible publicly only after reviewer approval and when their parent record is public. The migration marks existing citations pending for review as well. Reviewers cannot review their own contributions. Before corroborating a record, a reviewer must approve at least one independently submitted citation. A record becomes `VERIFIED` only after two distinct corroborating reviewer votes; a flag marks it `DISPUTED`, and a request for more information returns it to `PENDING`. Each reviewer can vote once per record. Pending records are visible to their submitter and reviewers, not to the public.
