#!/usr/bin/env bash
set -euo pipefail
# Upload WebP images to Vercel Blob and write the manifest files.
# Usage: BLOB_READ_WRITE_TOKEN=... scripts/blob-upload.sh <dir>
# The token is read from the environment and never printed.

if [[ $# -ne 1 ]]; then
  echo "usage: scripts/blob-upload.sh <dir>" >&2
  exit 2
fi
dir="$1"
if [[ ! -d "$dir" ]]; then
  echo "error: not a directory: $dir" >&2
  exit 2
fi
if [[ -z "${BLOB_READ_WRITE_TOKEN:-}" ]]; then
  echo "error: BLOB_READ_WRITE_TOKEN is not set" >&2
  exit 1
fi

files=()
while IFS= read -r f; do files+=("$f"); done < <(find "$dir" -maxdepth 1 -type f ! -name '.*' | sort)
if [[ ${#files[@]} -eq 0 ]]; then
  echo "error: no files in $dir" >&2
  exit 2
fi
for f in "${files[@]}"; do
  if [[ "${f##*.}" != "webp" ]]; then
    echo "error: not a .webp file: $f" >&2
    exit 1
  fi
done

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
entries=()
origin=""
for f in "${files[@]}"; do
  name="$(basename "$f" .webp)"
  out="$(vercel blob put "$f" --pathname "images/${name}.webp" --access public --cache-control-max-age 31536000)"
  url="$(grep -Eo 'https://[^ "]+' <<<"$out" | head -n1 || true)"
  if [[ -z "$url" ]]; then
    echo "error: no URL returned for $f" >&2
    exit 1
  fi
  origin="${url%%/images/*}"
  entries+=("  \"${name}\": \"${url}\",")
done

{
  echo "// Written by scripts/blob-upload.sh."
  echo "export const IMAGES = {"
  printf '%s\n' "${entries[@]}"
  echo "} as const;"
} >"$root/src/ui/assets/images.ts"
{
  echo "// Written by scripts/blob-upload.sh."
  echo "export const BLOB_ORIGIN = \"${origin}\";"
} >"$root/src/ui/assets/blob-origin.ts"
echo "wrote ${#entries[@]} image entries"
