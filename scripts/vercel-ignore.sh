#!/usr/bin/env bash
set -euo pipefail
# Vercel Ignored Build Step: exit 0 skips the build, exit 1 builds.
# Skip only when every changed path is docs, design, specs or CI-only.
prev="${VERCEL_GIT_PREVIOUS_SHA:-}"
if [[ -z "$prev" ]] || ! git cat-file -e "$prev^{commit}" 2>/dev/null; then exit 1; fi
changed="$(git diff --name-only "$prev" HEAD)"
[[ -z "$changed" ]] && exit 1
while IFS= read -r f; do
  case "$f" in
    specs/* | design/* | .github/* | *.md) ;;
    *) exit 1 ;;
  esac
done <<<"$changed"
exit 0
