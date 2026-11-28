#!/usr/bin/env bats

setup() {
  REPO_ROOT="$(cd "$BATS_TEST_DIRNAME/../.." && pwd)"
  TMP_DIR="$(mktemp -d)"
}

teardown() {
  rm -rf "$TMP_DIR"
}

@test "engine-purity passes on clean engine code" {
  echo 'export const add = (a: number, b: number) => a + b;' > "$TMP_DIR/a.ts"
  ENGINE_DIR="$TMP_DIR" run bash "$REPO_ROOT/scripts/ci/engine-purity.sh"
  [ "$status" -eq 0 ]
}

@test "engine-purity flags Math.random" {
  echo 'export const r = Math.random();' > "$TMP_DIR/a.ts"
  ENGINE_DIR="$TMP_DIR" run bash "$REPO_ROOT/scripts/ci/engine-purity.sh"
  [ "$status" -eq 1 ]
}

@test "engine-purity flags a svelte import" {
  echo "import { onMount } from 'svelte';" > "$TMP_DIR/a.ts"
  ENGINE_DIR="$TMP_DIR" run bash "$REPO_ROOT/scripts/ci/engine-purity.sh"
  [ "$status" -eq 1 ]
}

@test "engine-purity flags a ui import" {
  echo "import { x } from '../ui/thing';" > "$TMP_DIR/a.ts"
  ENGINE_DIR="$TMP_DIR" run bash "$REPO_ROOT/scripts/ci/engine-purity.sh"
  [ "$status" -eq 1 ]
}
