# Genocyclopedia

An evidence-based, community-reviewed archive for documenting genocide victims. The initial collection covers the Bangladesh Liberation War of 1971. The local demo uses clearly labeled sample records and browser storage; it does not represent real people or historical casualty totals. The source-cited research drafts from pull request 2 are not part of this branch’s app; the private owner review build includes them.

## Run locally

```sh
npm install
npm run dev
```

`npm run build` runs the TypeScript project checks and creates the production build in `dist/`.

## Connect Supabase

1. Create a Supabase project and run [`supabase/schema.sql`](supabase/schema.sql) in its SQL Editor.
2. Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from the project API settings.
3. Restart the dev server with `npm run dev`; the app detects the configured project and labels the connection state in the footer.

With both environment variables set, public records are loaded from the Supabase project instead of the local demo data. The database schema enables row-level security. Record and evidence submissions require an authenticated profile; reviewer voting additionally requires a reviewer profile. This MVP does not include sign-in, so configure authentication and grant reviewer access through a trusted administrative process before enabling community writes.

## Historical data

Tools for collecting and reviewing sourced historical records are described in [`docs/historical-data/README.md`](docs/historical-data/README.md). `npm test` runs their tests. `npm run preview:historical` shows collected records locally; they are never included in a production build.
