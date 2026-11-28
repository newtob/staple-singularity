#!/usr/bin/env bash
# Full-history secret scan, plus the built bundle in dist/ when present.
# Prefers betterleaks, else gitleaks. Exit 127 when neither is installed; non-zero on a finding.
set -euo pipefail

main() {
  local tool
  if command -v betterleaks >/dev/null 2>&1; then
    tool=betterleaks
  elif command -v gitleaks >/dev/null 2>&1; then
    tool=gitleaks
  else
    printf '%s\n' 'Neither betterleaks nor gitleaks is installed; cannot run the secret scan.' >&2
    exit 127
  fi

  "$tool" git --redact --no-banner -v
  if [[ -d dist ]]; then
    "$tool" dir dist --redact --no-banner
  fi
}

if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
  main "$@"
fi
