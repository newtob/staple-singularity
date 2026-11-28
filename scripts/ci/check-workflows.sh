#!/usr/bin/env bash
# Static policy checks for GitHub workflows and composite actions:
#   - every `uses:` is pinned to a 40-char SHA with a `# vX.Y.Z` comment (local ./ actions exempt)
#   - every workflow has top-level `permissions:`; every job has `permissions` and `timeout-minutes`
#   - no `pull_request_target`
#   - `secrets.` references only from the allow-list
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"

ALLOWED_SECRETS=("VERCEL_AUTOMATION_BYPASS_SECRET")

fail=0
err() {
  echo "check-workflows: $1" >&2
  fail=1
}

shopt -s nullglob
workflows=(.github/workflows/*.yml .github/workflows/*.yaml)
actions=(.github/actions/*/action.yml .github/actions/*/action.yaml)
files=("${workflows[@]}" "${actions[@]}")

if ((${#workflows[@]} == 0)); then
  err "no workflows found"
fi

for f in "${files[@]}"; do
  # uses: pinning
  while IFS= read -r line; do
    n="${line%%:*}"
    body="${line#*:}"
    ref="$(sed -E 's/^[[:space:]-]*uses:[[:space:]]*([^[:space:]#]+).*/\1/' <<<"$body")"
    [[ "$ref" == ./* ]] && continue
    if ! [[ "$ref" =~ @[0-9a-f]{40}$ ]]; then
      err "$f:$n: action not pinned to a 40-char SHA: $ref"
    elif ! grep -Eq '#[[:space:]]*v[0-9]+(\.[0-9]+)*[[:space:]]*$' <<<"$body"; then
      err "$f:$n: pinned action missing '# vX.Y.Z' comment: $ref"
    fi
  done < <(grep -nE '^[[:space:]-]*uses:' "$f" || true)

  if grep -nE 'pull_request_target' "$f" >/dev/null; then
    err "$f: pull_request_target is forbidden"
  fi

  # secrets allow-list
  while IFS= read -r name; do
    ok=0
    for a in "${ALLOWED_SECRETS[@]}"; do [[ "$name" == "$a" ]] && ok=1; done
    ((ok)) || err "$f: secrets.$name is not in the allow-list"
  done < <(grep -oE 'secrets\.[A-Za-z0-9_]+' "$f" | sed 's/^secrets\.//' | sort -u || true)
done

# permissions / timeouts (workflows only)
for f in "${workflows[@]}"; do
  grep -qE '^permissions:' "$f" || err "$f: missing top-level permissions"
  # walk jobs: lines at 2-space indent under `jobs:`
  awk -v file="$f" '
    /^jobs:/ { injobs = 1; next }
    injobs && /^[^ #]/ { injobs = 0 }
    injobs && /^  [A-Za-z0-9_-]+:[[:space:]]*$/ {
      if (job != "") report()
      job = $1; sub(/:$/, "", job); perm = 0; tmo = 0; next
    }
    injobs && /^    permissions:/ { perm = 1 }
    injobs && /^    timeout-minutes:/ { tmo = 1 }
    function report() {
      if (!perm) { print file ": job " job " missing permissions" > "/dev/stderr"; bad = 1 }
      if (!tmo) { print file ": job " job " missing timeout-minutes" > "/dev/stderr"; bad = 1 }
    }
    END { if (job != "") report(); exit bad }
  ' "$f" || fail=1
done

if ((fail)); then
  echo "check-workflows: FAILED" >&2
  exit 1
fi
echo "check-workflows: OK (${#files[@]} files)"
