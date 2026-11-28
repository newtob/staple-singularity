#!/usr/bin/env bats

# The banned terms are assembled from fragments so this file does not trip the check it tests.

setup() {
  REPO_ROOT="$(cd "$BATS_TEST_DIRNAME/../.." && pwd)"
  TMP_DIR="$(mktemp -d)"
  mkdir -p "$TMP_DIR/src/ui"
  TERM_A="Paper""Clip"
  TERM_B="yo""mi"
}

teardown() {
  rm -rf "$TMP_DIR"
}

@test "originality-check passes when no banned term is present" {
  echo 'export const NAME = "staples";' > "$TMP_DIR/src/a.ts"
  ORIGINALITY_ROOT="$TMP_DIR" run bash "$REPO_ROOT/scripts/ci/originality-check.sh"
  [ "$status" -eq 0 ]
}

@test "originality-check flags a planted term with file:line" {
  printf 'line one\nconst x = "%s";\n' "$TERM_A" > "$TMP_DIR/src/a.ts"
  ORIGINALITY_ROOT="$TMP_DIR" run bash "$REPO_ROOT/scripts/ci/originality-check.sh"
  [ "$status" -eq 1 ]
  [[ "$output" == *"src/a.ts:2"* ]]
}

@test "originality-check allows CREDITS_URL in src/ui/about.ts and README.md" {
  printf 'export const CREDITS_URL = "https://example.com/%s";\n' "$TERM_A" > "$TMP_DIR/src/ui/about.ts"
  mkdir -p "$TMP_DIR/tests"
  echo "$TERM_A" > "$TMP_DIR/tests/README.md"
  ORIGINALITY_ROOT="$TMP_DIR" run bash "$REPO_ROOT/scripts/ci/originality-check.sh"
  [ "$status" -eq 0 ]
}

@test "originality-check flags a banned term elsewhere in about.ts" {
  printf 'export const CREDITS_URL = "x";\nconst y = "%s";\n' "$TERM_B" > "$TMP_DIR/src/ui/about.ts"
  ORIGINALITY_ROOT="$TMP_DIR" run bash "$REPO_ROOT/scripts/ci/originality-check.sh"
  [ "$status" -eq 1 ]
}
