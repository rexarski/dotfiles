---
name: yasqat-release
description: >
  End-to-end release workflow for the yasqat Python package — from the dev
  branch through PyPI publishing. Use when asked to "release yasqat", "publish
  to pypi", "bump version", "prepare a release", "cut a release", "ship it",
  "deploy new version", or any variation of releasing/publishing yasqat. Also
  triggers on "update changelog", "version bump", or "create release PR" in the
  yasqat project context.
---

# yasqat Release Workflow

Guided, sequential release process for yasqat. Each phase has a **checkpoint**
where the user must confirm before proceeding. Checkpoints for Phases 3–7 may
be batched into one when the user has already said to go ahead; the checkpoint
before Phase 9 (merge, tag, publish) is never skipped.

See [references/checklist.md](references/checklist.md) for the full step-by-step
checklist with commands and edge cases.

## Quick reference

| Item | Location / Command |
|---|---|
| Version | `pyproject.toml` → `version = "X.Y.Z"`, then `uv lock` (lockfile pins it; CI runs `--locked`) |
| Changelog | `CHANGELOG.md` (repo root). Work accumulates under `## Unreleased`; release renames that heading |
| Docs changelog | `docs/changelog.md` includes `CHANGELOG.md` directly — nothing to mirror |
| Tests | `uv run --locked --extra dev pytest` |
| Lint | `uv run --extra dev ruff check src/ tests/` |
| Format | `uv run --extra dev ruff format --check src/ tests/` |
| Types | `uv run --extra dev mypy src/yasqat/` |
| Docs build | `uv run --extra docs sphinx-build -q -b html docs docs/_build/html` (must be warning-free) |
| CI on push/PR | `.github/workflows/ci.yml` (pytest 3.11–3.14, ruff, mypy) |
| CI publish | Push tag `vX.Y.Z` → `.github/workflows/publish.yml` (tests, build, PyPI, **and** the GitHub release) |
| CI docs | Push to `main` → `.github/workflows/docs.yml` (GitHub Pages) |
| Issue tracker | `.scratch/README.md` board + `.scratch/issues/NN-*.md` (statuses say `resolved (dev)` until released) |

## Workflow phases

### Phase 1 — Branch setup

`dev` is a **long-lived** working branch, not a per-release branch. Check it
out and make sure it is rebased on (or merged with) `main`; never recreate it.

### Phase 2 — Development

Implementation work happens here. This phase is usually already done when the
skill is invoked — ask the user.

### Phase 3 — Changelog

Rename `## Unreleased` to `## X.Y.Z (YYYY-MM-DD)`. Merge any duplicate
headings that accumulated (e.g. two `### Added`), and normalise names to the
house categories: Breaking changes, New features, Bug fixes, Other changes,
Performance, CI, Documentation. Cross-check against
`git log v<last>..HEAD --oneline --no-merges` for anything missing.

**Checkpoint: Show the finished section header list, ask for approval.**

### Phase 4 — Version bump

Read current version from `pyproject.toml`. Propose next version by semver
(see checklist). Update `pyproject.toml`, then run `uv lock` so `uv.lock`
carries the new project version.

**Checkpoint: Confirm version number with user.**

### Phase 5 — README update

Update `README.md` only if new features warrant mention. Touch only the Features
section. Skip if no user-facing features were added.

**Checkpoint: Show diff if changed, confirm.**

### Phase 6 — Quality gates

Run all checks — stop on first failure:

```bash
uv run --extra dev ruff check src/ tests/
uv run --extra dev ruff format --check src/ tests/
uv run --locked --extra dev pytest
uv run --extra dev mypy src/yasqat/
uv run --extra docs sphinx-build -q -b html docs docs/_build/html
```

Fix issues before proceeding.

**Checkpoint: Report results to user.**

### Phase 7 — Docs update

The API pages are `automodule` directives honouring each subpackage's
`__all__`, so a new public function only needs exporting. Check guides under
`docs/guides/` for pasted outputs that the release changed (they are static
markdown, not executed), and `docs/why-yasqat.md` for roadmap text.

**Checkpoint: Confirm docs are ready.**

### Phase 8 — Commit and PR

Commit `release: vX.Y.Z` on `dev`, push, open a PR to `main` with the
changelog highlights in the body. Wait for the `ci` workflow on the PR.

**Checkpoint: Show PR URL and CI status, wait for user approval to merge.**

### Phase 9 — Merge and sync

After user approves: merge PR (`--merge`), checkout `main`, pull.

### Phase 10 — Tag

Create tag `vX.Y.Z` on `main` and push it. **Do not** run
`gh release create`: `publish.yml` creates the GitHub release itself after
the PyPI upload (with `--generate-notes`). After it finishes, replace the
generated notes with the changelog section via
`gh release edit vX.Y.Z --notes-file`.

### Phase 11 — Publish to PyPI

CI publishes on the tag push. Watch the run (`gh run list
--workflow=publish.yml --limit=1`, then `gh run watch`) and verify with the
PyPI JSON API that the new version is listed.

**Checkpoint: Confirm package is live on PyPI.**

### Phase 12 — Post-release

Do **not** delete `dev`; it keeps being the working branch. Rebase `dev` onto
`main` if the merge left it behind. Verify the `docs.yml` run on `main`
succeeded. Update `.scratch/README.md` statuses from `resolved (dev)` to
`resolved (X.Y.Z)` if the user wants the board to reflect the release.
