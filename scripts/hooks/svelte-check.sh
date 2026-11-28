#!/usr/bin/env bash
# Runs svelte-check through the project script (pnpm check).
set -euo pipefail

main() {
  exec pnpm -s check
}

if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
  main "$@"
fi
