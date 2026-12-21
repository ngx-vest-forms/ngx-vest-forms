#!/usr/bin/env bash
set -euo pipefail

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/workflows" "$tmp/actions/setup"
check() {
  bash "$(dirname "$0")/check-action-pins.sh" "$tmp/workflows" "$tmp/actions"
}

sha=0123456789012345678901234567890123456789
echo "- uses: owner/action@$sha # v1" > "$tmp/workflows/ci.yml"
echo "  uses: 'owner/action@$sha'" > "$tmp/actions/setup/action.yml"
check > /dev/null

echo "  uses: owner/action@${sha%?}0" > "$tmp/actions/setup/action.yml"
if check > "$tmp/result"; then
  echo "Expected conflicting pins to fail"
  exit 1
fi
grep -q 'setup/action.yml:1: .* differs from .*ci.yml:1' "$tmp/result"
