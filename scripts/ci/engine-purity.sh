#!/usr/bin/env bash
# Fails (exit 1) when src/engine uses a banned global or imports Svelte or src/ui.
# Set ENGINE_DIR to scan another directory (used by tests).
set -euo pipefail

main() {
  local dir="${ENGINE_DIR:-src/engine}"
  if [[ ! -d "$dir" ]]; then
    echo "engine-purity: ok (no $dir)"
    return 0
  fi

  local hits
  hits=$(grep -rnIE --include='*.ts' \
    -e '\bMath\.random\b' -e '\bDate\.now\b' -e '\bperformance\.now\b' \
    -e '\bsetTimeout\b' -e '\bsetInterval\b' -e '\bwindow\.' -e '\bdocument\.' -e '\blocalStorage\b' \
    -e "from ['\"]svelte" -e "from ['\"][./]*/?(src/)?ui/" \
    "$dir" || true)

  if [[ -n "$hits" ]]; then
    printf '%s\n' "$hits" >&2
    echo "engine-purity: banned global or import in $dir" >&2
    return 1
  fi
  echo "engine-purity: ok"
}

if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
  main "$@"
fi
