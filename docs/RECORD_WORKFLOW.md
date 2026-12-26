# Record review and publication

`main` is production. `records-staging` carries the staging workflow and is never deployed (see `netlify.toml`).

## Privacy

This repository is public: anything pushed to any branch is visible to everyone. Review material and staged
records therefore stay in Git-ignored folders (`data/historical/`). Do not commit them without the owner's
explicit authorisation for public exposure. They exist only where they were made, so keep the backup archive.

## Each review cycle (on `records-staging`)

1. Restore the private backup into `data/historical/`.
2. `git fetch origin && git merge origin/main`
3. Import the owner's decisions: `npm run historical -- stage --decisions <owner-review.json>`.
   Only records with every check, verification, approval and the reuse confirmation are staged. AI checks do
   not count. Published and already staged records are never changed; possible duplicates are held back.
4. `npm test`, `npm run lint`, `npm run build`
5. Commit and push code or documentation changes only, then report published, staged and pending counts and
   send the owner a new backup.

Do not ask for production approval after each cycle.

## Production gate

Only when the owner writes **PUBLISH STAGED RECORDS TO PRODUCTION**:

```bash
npm run historical -- publish --confirm "PUBLISH STAGED RECORDS TO PRODUCTION"
```

Then test, commit `src/data/published.json`, open a pull request from `records-staging` and merge it.
Do not put `[skip netlify]` in any commit message, or the production build could be skipped too.
