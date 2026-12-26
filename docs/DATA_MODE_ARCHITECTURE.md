# Data modes

`documents → source entries → normalization → duplicate review → master registry → human check → approval → public archive`

| Mode | Command | Data | Where it may run |
|---|---|---|---|
| A. Demonstration | `npm run build:synthetic` | invented only, labelled | Netlify previews |
| B. Owner review | `npm run build:owner-review` | real, unpublished | the owner's computer only |
| B. Development | `npm run preview:historical` | real, unpublished | local dev server |
| C. Public archive | `npm run build` | published records from Supabase; demo when unconfigured | production |

## Owner review file
One HTML file (`data/historical/review/owner-review.html`, Git-ignored). It opens from disk, needs no server,
and its content policy blocks network requests. The build refuses to run when `NETLIFY` or `CI` is set.
**Access control is possession of the file.** Anyone who gets a copy can read it. There is no login.

Decisions (source checks, duplicate verdicts, approvals) stay in the browser. "Download decisions" saves
`owner-review.json`; put it in `data/historical/review/` and run `npm run historical -- registry`.

## Publication gate
Every source entry checked, no undecided duplicate, not disputed, reuse permission confirmed, owner approval
covering exactly the current entries. Reuse permission is `false` in code, so **nothing can be published**.
There is deliberately no publish action.

## Why there is no hosted review yet
- The GitHub repository is public, so a host that builds from it cannot be given the private data.
- Pull request 2 and 3 previews answered `401` with a Netlify login page (checked 2026-12-26). Pull request 6's
  could not be reached from the development environment.
- **The 183 drafts are already readable in the public repository** on pull request 2's branch and in this branch's
  history. No build setting changes that. Only making the repository private (or rewriting history) would.

## Not built (needs owner approval)
A hosted review site with login: Supabase Auth with row-level security, or Netlify password protection.
The first changes the database; the second may need a paid plan. The migration has not been applied anywhere.
