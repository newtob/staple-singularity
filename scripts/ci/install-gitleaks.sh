#!/usr/bin/env bash
# Install a pinned gitleaks release (linux_x64) and verify it before use.
# Two checks: the tarball must match the sha256 pinned below AND the release's own checksums file.
set -euo pipefail

VERSION="8.30.1"
TARBALL="gitleaks_${VERSION}_linux_x64.tar.gz"
PINNED_SHA256="551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb"
BASE_URL="https://github.com/gitleaks/gitleaks/releases/download/v${VERSION}"
INSTALL_DIR="${GITLEAKS_INSTALL_DIR:-${RUNNER_TEMP:-/tmp}/gitleaks-bin}"

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

curl -fsSL --retry 3 -o "$work/$TARBALL" "$BASE_URL/$TARBALL"
curl -fsSL --retry 3 -o "$work/checksums.txt" "$BASE_URL/gitleaks_${VERSION}_checksums.txt"

echo "${PINNED_SHA256}  ${TARBALL}" >"$work/pinned.sha256"
(cd "$work" && sha256sum -c pinned.sha256)
(cd "$work" && grep " ${TARBALL}\$" checksums.txt | sha256sum -c -)

mkdir -p "$INSTALL_DIR"
tar -xzf "$work/$TARBALL" -C "$INSTALL_DIR" gitleaks
chmod +x "$INSTALL_DIR/gitleaks"

if [[ -n "${GITHUB_PATH:-}" ]]; then
  echo "$INSTALL_DIR" >>"$GITHUB_PATH"
fi
"$INSTALL_DIR/gitleaks" version
