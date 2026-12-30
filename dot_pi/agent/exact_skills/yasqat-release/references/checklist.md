# yasqat Release Checklist — Detailed Reference

## Phase 1 — Branch setup

`dev` is long-lived. Sync it with `main` rather than recreating it:

```bash
git fetch origin
git switch dev
git rebase origin/main          # or: git merge origin/main
git rev-list --left-right --count origin/main...dev   # expect "0 N"
```

If the remote `dev` is behind `main` after a merge, rebase and push with
`--force-with-lease` (only ever rewriting your own commits).

## Phase 2 — Development

Ask the user: "Has development work already been completed, or do you need to
implement changes first?" If work is done, proceed.

## Phase 3 — Changelog

### Gather commits since last release

```bash
git describe --tags --abbrev=0            # e.g. v0.5.0
git log v0.5.0..HEAD --oneline --no-merges
```

### Shape the section

`CHANGELOG.md` accumulates entries under `## Unreleased` as work lands. At
release time:

1. Rename `## Unreleased` → `## X.Y.Z (YYYY-MM-DD)`.
2. Merge duplicate headings (separate commits often add a second `### Added`).
3. Normalise heading names to the house categories, in this order:

| Category | When to use |
|---|---|
| **Breaking changes** | API removals, renames, signature or return changes, default changes that alter results |
| **New features** | New public functions, classes, parameters |
| **Bug fixes** | Corrections to incorrect behaviour (fidelity fixes against TraMineR go here) |
| **Other changes** | Non-breaking behaviour changes that are neither features nor fixes |
| **Performance** | Speed or memory improvements |
| **CI** | Workflow, lockfile, dependency, tooling changes |
| **Documentation** | Doc-only changes worth a user's attention |

Format:

```markdown
## X.Y.Z (YYYY-MM-DD)

### Breaking changes

- **Short bold lead.** Description with `code_references` and a migration hint.
```

### Docs

`docs/changelog.md` is a MyST `{include}` of `CHANGELOG.md` — one source of
truth, nothing to mirror.

## Phase 4 — Version bump

```bash
grep '^version' pyproject.toml
```

| Change type | Bump (pre-1.0) | Example |
|---|---|---|
| Breaking API changes | Minor | 0.5.0 → 0.6.0 |
| New features (non-breaking) | Minor | 0.5.0 → 0.6.0 |
| Bug fixes, performance, docs only | Patch | 0.5.0 → 0.5.1 |

Post-1.0, breaking changes bump major instead.

Edit `pyproject.toml` (`version = "X.Y.Z"`), then:

```bash
uv lock          # uv.lock pins the project version; CI runs --locked
```

`yasqat.__version__` reads from `importlib.metadata`, so no other file changes.

## Phase 5 — README update

Only modify `README.md` if new user-facing features were added. Target the
`## Features` bullet list and match the existing `- **Name** — description`
style. Do not reorganise existing bullets.

## Phase 6 — Quality gates

Run in order, stop on first failure:

```bash
uv run --extra dev ruff check src/ tests/
uv run --extra dev ruff format --check src/ tests/
uv run --locked --extra dev pytest
uv run --extra dev mypy src/yasqat/
uv run --extra docs sphinx-build -q -b html docs docs/_build/html   # expect no output
```

Common fixes: `ruff check --fix`, `ruff format`. Sphinx errors are usually
RST in a docstring (nested bullets under an `Args:` item, `|A|`-style
substitution references); flatten the docstring rather than suppress.

## Phase 7 — Docs update

- API pages (`docs/api/*.md`) use `automodule` with `:members:`, honouring
  `__all__`; exporting a symbol is enough to document it.
- Guides (`docs/guides/*.md`) contain pasted outputs. If the release changed
  a function's numbers, regenerate the affected snippet (the pool is built in
  `docs/guides/index.md`).
- `docs/why-yasqat.md` has a roadmap paragraph; update it if the release
  closed roadmap items.

## Phase 8 — Commit and PR

```bash
git add -A && git status
git commit -m "release: vX.Y.Z"
git push origin dev
gh pr create --base main --head dev \
  --title "release: vX.Y.Z — <theme>" \
  --body-file notes.md        # changelog highlights + "Closes .scratch issues NN"
gh pr checks <PR>             # wait for the ci workflow
```

Commits are SSH-signed through 1Password. If `git commit` fails with
"1Password: failed to fill whole buffer", the app is locked or needs an
approval prompt: ask the user to unlock it, or to run the commit themselves
with the `!` prefix.

## Phase 9 — Merge and sync

```bash
gh pr merge <PR> --merge
git switch main && git pull origin main
```

## Phase 10 — Tag

```bash
git tag vX.Y.Z
git push origin vX.Y.Z
```

**Do not** `gh release create`. `publish.yml` runs
`gh release create "$tag" dist/* --generate-notes` after the PyPI upload;
creating one by hand first makes that step fail. To use the changelog as the
release notes afterwards:

```bash
awk '/^## X.Y.Z/{f=1;next} /^## /{f=0} f' CHANGELOG.md > notes.md
gh release edit vX.Y.Z --notes-file notes.md
```

## Phase 11 — Publish to PyPI

```bash
gh run list --workflow=publish.yml --limit=1
gh run watch <run-id> --exit-status
curl -s https://pypi.org/pypi/yasqat/json | python3 -c 'import json,sys; print(json.load(sys.stdin)["info"]["version"])'
```

Local fallback only if CI publishing is broken:
`uv build --no-sources && uv publish --token $PYPI_TOKEN`.

## Phase 12 — Post-release

- Keep `dev`. It is the working branch; the next cycle starts there. If the
  merge commit left `dev` behind `main`:
  `git switch dev && git rebase origin/main && git push --force-with-lease`.
- Verify docs deployed: `gh run list --workflow=docs.yml --limit=1`.
- Optionally update `.scratch/README.md` statuses `resolved (dev)` →
  `resolved (X.Y.Z)`.
- Delete stale feature/demo branches only when the user asks.
