# Contributing

## Branching
- `main` is always deployable. Do not push to it directly.
- Branch from `main`: `feature/<short-name>`, `fix/<short-name>`, `docs/<short-name>`.
- Reference the requirement ID where one exists, e.g. `feature/TECH-02-supabase-schema`.

## Commits
Use conventional commits:
```
feat: add questions list endpoint
fix: handle empty search query
docs: update setup steps
chore: bump dependencies
```

## Pull request checklist
- [ ] `npm run lint` and `npm run typecheck` pass
- [ ] `npm run build` passes
- [ ] No secrets or `.env` files in the diff
- [ ] New env variables added to `.env.example` and `docs/ENVIRONMENT.md`
- [ ] New endpoints documented in `docs/API.md`
