# Working on this project

## Branches

`main` always holds the latest working version. Do each piece of work on its own branch from `main`
and merge it back with `git merge --no-ff`, so the history shows what belonged together.

| Branch | For |
| --- | --- |
| `feature/…` | something new |
| `bugfix/…` | fixing a fault found before release |
| `hotfix/…` | an urgent fix to what is live, branched from the released tag |
| `docs/…` | documentation only |
| `test/…` | tests only |
| `chore/…` | upkeep: settings, tidying, dependencies |
| `release/…` | preparing a version, e.g. `release/1.0.0`; tag it `v1.0.0` once merged |

## Commit messages

[Conventional Commits](https://www.conventionalcommits.org): `type(scope): what changed`, in the
imperative, with types `feat`, `fix`, `docs`, `test`, `chore`, `refactor` and `style`.

## Before merging

```bash
npm run lint
```

```bash
npm test
```

```bash
npm run build
```

Keys and passwords belong in `.env.local`, which is never committed.
