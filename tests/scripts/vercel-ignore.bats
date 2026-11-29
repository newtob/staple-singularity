#!/usr/bin/env bats

setup() {
  SCRIPT="$BATS_TEST_DIRNAME/../../scripts/vercel-ignore.sh"
  REPO="$(mktemp -d)"
  cd "$REPO" || return 1
  git init -q
  git config user.email t@example.com
  git config user.name t
  git config commit.gpgsign false
  mkdir -p src specs
  echo a >src/a.ts
  echo a >README.md
  git add -A
  git commit -qm base
  BASE="$(git rev-parse HEAD)"
  unset VERCEL_GIT_PREVIOUS_SHA
}

teardown() {
  rm -rf "$REPO"
}

commit_files() {
  for f in "$@"; do
    mkdir -p "$(dirname "$f")"
    echo change >>"$f"
  done
  git add -A
  git commit -qm change
}

@test "docs-only change skips the build" {
  commit_files specs/a.md README.md .github/workflows/ci.yml
  VERCEL_GIT_PREVIOUS_SHA="$BASE" run bash "$SCRIPT"
  [ "$status" -eq 0 ]
}

@test "src change builds" {
  commit_files src/a.ts
  VERCEL_GIT_PREVIOUS_SHA="$BASE" run bash "$SCRIPT"
  [ "$status" -eq 1 ]
}

@test "mixed change builds" {
  commit_files specs/a.md src/a.ts
  VERCEL_GIT_PREVIOUS_SHA="$BASE" run bash "$SCRIPT"
  [ "$status" -eq 1 ]
}

@test "missing previous sha builds" {
  commit_files specs/a.md
  run bash "$SCRIPT"
  [ "$status" -eq 1 ]
}

@test "unknown sha builds" {
  commit_files specs/a.md
  VERCEL_GIT_PREVIOUS_SHA="0123456789abcdef0123456789abcdef01234567" run bash "$SCRIPT"
  [ "$status" -eq 1 ]
}
