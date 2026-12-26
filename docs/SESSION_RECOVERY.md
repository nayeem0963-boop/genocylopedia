# Session recovery

Branch `corrective-integration` (from `claude/project-thread-pznghl`, 8203385).

The private data is not in Git. Restore the backup zip over the repository root, then:

```bash
npm ci
```

```bash
npm run historical -- registry
```

```bash
npm run build:owner-review
```

Without the backup: rerun collection (see `docs/historical-data/README.md`), import pull request 2's
`src/data/mockData.ts` with `npm run historical -- import-records <file>`; the merge decisions would be lost.
Keep `registry-decisions.json` and `owner-review.json` safe: they hold the judgments.
