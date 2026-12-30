#!/bin/sh
# Keep installed Pi extension versions in sync with settings.json `packages`.
# node_modules itself is never tracked; this runs when the script changes.
command -v pi >/dev/null 2>&1 || exit 0
pi update --extensions || printf 'pi update --extensions failed\n' >&2
