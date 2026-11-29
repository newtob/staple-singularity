#!/usr/bin/env bash
# Runs the required staged secret scan with betterleaks, else gitleaks. Fails closed (exit 127) when neither exists.
# Works on macOS/Linux bash and Git Bash on Windows.
set -euo pipefail

find_command() {
  local tool="$1"
  local dir candidate

  if command -v "$tool" 2>/dev/null; then
    return 0
  fi

  for dir in /opt/homebrew/bin /usr/local/bin "$HOME/.local/bin" "$HOME/go/bin" "$HOME/.cargo/bin" \
    /c/ProgramData/chocolatey/bin; do
    for candidate in "$dir/$tool" "$dir/$tool.exe"; do
      if [[ -x "$candidate" ]]; then
        echo "$candidate"
        return 0
      fi
    done
  done

  if [[ -n "${USERPROFILE:-}" ]]; then
    local userprofile="${USERPROFILE//\\//}"
    for candidate in "$userprofile/scoop/shims/$tool.exe" "$userprofile/scoop/apps/$tool/current/$tool.exe"; do
      if [[ -x "$candidate" ]]; then
        echo "$candidate"
        return 0
      fi
    done
  fi

  if [[ -n "${LOCALAPPDATA:-}" ]]; then
    local localappdata="${LOCALAPPDATA//\\//}"
    for candidate in "$localappdata/Microsoft/WinGet/Links/$tool.exe" "$localappdata/Programs/$tool/$tool.exe"; do
      if [[ -x "$candidate" ]]; then
        echo "$candidate"
        return 0
      fi
    done
  fi

  return 1
}

main() {
  local betterleaks gitleaks

  if betterleaks=$(find_command betterleaks); then
    exec "$betterleaks" git --pre-commit --staged --redact=80 --no-banner -v --max-target-megabytes=2
  fi

  if gitleaks=$(find_command gitleaks); then
    exec "$gitleaks" git --pre-commit --staged --redact=80 --no-banner --timeout 2 -v --max-target-megabytes=2
  fi

  printf '%s\n' 'Neither betterleaks nor gitleaks is installed; cannot run the required secret scan.' >&2
  exit 127
}

if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
  main "$@"
fi
