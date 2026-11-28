set shell := ["bash", "-euo", "pipefail", "-c"]

default:
    @just --list

sync:
    pnpm install --frozen-lockfile --silent

dev:
    pnpm dev

fix:
    pnpm -s fix

check: lint typecheck originality engine-purity

lint:
    pnpm -s lint

typecheck:
    pnpm -s check

# Arrives with a later task (scripts/ci/originality-check.sh); fails until then.
originality:
    @if [[ -f scripts/ci/originality-check.sh ]]; then bash scripts/ci/originality-check.sh; else echo "not yet implemented: scripts/ci/originality-check.sh" >&2; exit 1; fi

# Arrives with a later task (scripts/ci/engine-purity.sh); fails until then.
engine-purity:
    @if [[ -f scripts/ci/engine-purity.sh ]]; then bash scripts/ci/engine-purity.sh; else echo "not yet implemented: scripts/ci/engine-purity.sh" >&2; exit 1; fi

test:
    pnpm -s test

sim:
    pnpm -s sim

build:
    pnpm -s build

e2e:
    pnpm -s exec playwright test

e2e-deployed URL:
    E2E_BASE_URL={{ URL }} pnpm -s exec playwright test

fixtures:
    pnpm -s fixtures

sast:
    # semgrep pinned; exclusions documented inline with rule id + reason
    uvx semgrep==1.187.0 scan --error --metrics=off --quiet \
      --config p/default --config p/github-actions --config p/typescript --config p/javascript \
      --exclude design --exclude dist

sca:
    pnpm audit --audit-level high

# Arrives with a later task (scripts/ci/secrets-full.sh); fails until then.
secrets:
    @if [[ -f scripts/ci/secrets-full.sh ]]; then bash scripts/ci/secrets-full.sh; else echo "not yet implemented: scripts/ci/secrets-full.sh" >&2; exit 1; fi

ci: check test sim build sast secrets
