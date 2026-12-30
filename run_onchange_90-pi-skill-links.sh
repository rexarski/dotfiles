#!/bin/sh
# Rebuild ~/.agents/skills/<name> and ~/.claude/skills/<name> as relative links
# into ~/.pi/agent/skills. Runs when this file changes; safe to re-run.
set -e
root="$HOME/.pi/agent/skills"
[ -d "$root" ] || exit 0
for d in "$root"/*/ ; do
  n="$(basename "$d")"
  for parent in "$HOME/.agents/skills" "$HOME/.claude/skills"; do
    mkdir -p "$parent"
    dest="$parent/$n"
    if [ -L "$dest" ]; then
      ln -sfn "../../.pi/agent/skills/$n" "$dest"
    elif [ -e "$dest" ]; then
      printf 'skip (real path exists): %s\n' "$dest" >&2
    else
      ln -s "../../.pi/agent/skills/$n" "$dest"
    fi
  done
done
