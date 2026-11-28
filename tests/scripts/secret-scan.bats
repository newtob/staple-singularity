#!/usr/bin/env bats

# The fake credentials are assembled at runtime so no key-shaped literal sits in the repo.

setup() {
  REPO_ROOT="$(cd "$BATS_TEST_DIRNAME/../.." && pwd)"
  TMP_REPO="$(mktemp -d)"
  cd "$TMP_REPO" || return 1
  git init -q
  git config user.email "test@example.com"
  git config user.name "Test"
  git config commit.gpgsign false
  FAKE_ID="AK""IAIOSFODNN7ABCDEFG"
  FAKE_SECRET="wJalrXUtn""FEMI/K7MDENG/bPxRfiCYzK3Y9Qd2eLm0Ab"
}

teardown() {
  rm -rf "$TMP_REPO"
}

write_leak() {
  {
    printf 'aws_access_key_id = "%s"\n' "$FAKE_ID"
    printf 'aws_secret_access_key = "%s"\n' "$FAKE_SECRET"
  } > leak.txt
}

@test "secret-scan blocks a staged fake AWS key" {
  write_leak
  git add leak.txt
  run bash "$REPO_ROOT/scripts/hooks/secret-scan.sh"
  [ "$status" -ne 0 ]
}

@test "secret-scan passes on a clean staged file" {
  printf '%s\n' 'hello world' > clean.txt
  git add clean.txt
  run bash "$REPO_ROOT/scripts/hooks/secret-scan.sh"
  [ "$status" -eq 0 ]
}

@test "secrets-full fails on a committed fake key" {
  write_leak
  git add leak.txt
  git commit -q -m "leak"
  run bash "$REPO_ROOT/scripts/ci/secrets-full.sh"
  [ "$status" -ne 0 ]
}
