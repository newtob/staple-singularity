#!/usr/bin/env bash
# Fails (exit 1) when a banned term appears in src/, e2e/, tests/ or specs/tasks/.
# Allowed: CREDITS.md, README.md, and the CREDITS_URL / CREDIT_WORK lines in src/ui/about.ts.
# Set ORIGINALITY_ROOT to scan another directory (used by tests).
set -euo pipefail

readonly TERMS='paperclip|yomi|hypnodrone|hypno|drifter|value drift|universe next door|universe within|token of goodwill|xavier|tothflag|decisionproblem|clipper|megaclipper|wirebuyer'

main() {
  local root="${ORIGINALITY_ROOT:-.}"
  local dirs=() d hits
  for d in src e2e tests specs/tasks; do
    if [[ -d "$root/$d" ]]; then
      dirs+=("$root/$d")
    fi
  done
  if [[ ${#dirs[@]} -eq 0 ]]; then
    echo "originality-check: ok (nothing to scan)"
    return 0
  fi

  hits=$(grep -rniIE \
    --exclude=CREDITS.md --exclude=README.md --exclude-dir=node_modules \
    "$TERMS" "${dirs[@]}" || true)

  # Allow the CREDITS_URL and CREDIT_WORK constants in src/ui/about.ts.
  hits=$(printf '%s\n' "$hits" | grep -v -E '/src/ui/about\.ts:[0-9]+:.*(CREDITS_URL|CREDIT_WORK) =' || true)
  hits=$(printf '%s\n' "$hits" | sed '/^$/d')

  if [[ -n "$hits" ]]; then
    printf '%s\n' "$hits" | awk -F: '{print $1":"$2}' | sed "s#^$root/##; s#^\./##" >&2
    echo "originality-check: banned term found" >&2
    return 1
  fi
  echo "originality-check: ok"
}

if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
  main "$@"
fi
