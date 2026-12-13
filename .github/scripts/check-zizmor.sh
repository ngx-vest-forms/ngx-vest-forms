#!/usr/bin/env bash
# Runs zizmor, the GitHub Actions security linter, on the workflows, the
# composite actions and dependabot.yml. Run from the repo root.
#
# In CI it does nothing: the `ci` job runs zizmorcore/zizmor-action, which
# shows the findings as annotations. Locally it uses `zizmor` from PATH, or
# else `uvx` with the version that zizmor-action v0.9.2 runs. Update
# ZIZMOR_VERSION when Dependabot bumps zizmor-action in ci.yml.
#
# Without a GH_TOKEN, zizmor runs only its offline audits. The online audits
# (impostor commits, known vulnerable actions) run in CI.
#
# Usage: check-zizmor.sh
set -euo pipefail

ZIZMOR_VERSION=1.33.1

if [[ -n "${CI:-}" ]]; then
  echo "zizmor: skipped in CI; the ci job runs zizmor-action."
  exit 0
fi

if command -v zizmor >/dev/null 2>&1; then
  exec zizmor .
elif command -v uvx >/dev/null 2>&1; then
  exec uvx "zizmor@${ZIZMOR_VERSION}" .
fi

echo "zizmor: not found. Install it (brew install zizmor) or install uv," >&2
echo "then run pnpm check:workflows again." >&2
exit 1
