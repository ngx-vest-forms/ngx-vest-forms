#!/usr/bin/env bash
# Fails when a workflow references a remote action by anything other than a
# 40-hex commit SHA (ADR-0001: SHA-Pinned Workflow Actions).
#
# Reads the `uses:` value itself, so the SHA must be the ref, not a comment.
# Covers `uses:` as its own key and as the first key of a list item
# (`- uses: owner/repo@ref`). Local actions (`./...`) and `docker://` images
# are out of scope.
#
# Textual, not a YAML parser: a `uses:` line inside a `run: |` block is
# checked too, and a block scalar (`uses: >-`) or a flow mapping
# (`- {uses: ...}`) is not understood. Write refs as plain `uses: owner/repo@sha`.
#
# Usage: check-action-pins.sh [workflows-dir [actions-dir]]
#        (default: .github/workflows and .github/actions)
# The actions dir holds local composite actions, one folder each with an
# action.yml.
set -euo pipefail

dir="${1:-.github/workflows}"
actions_dir="${2:-.github/actions}"

shopt -s nullglob
workflows=("$dir"/*.yml "$dir"/*.yaml)
files=("${workflows[@]}" "$actions_dir"/*/action.yml "$actions_dir"/*/action.yaml)
shopt -u nullglob

if [ "${#workflows[@]}" -eq 0 ]; then
  echo "::error::SHA-pin check found no workflow files in $dir"
  exit 2
fi

violations=$(awk -v q="'" '
  match($0, /^[[:space:]]*(-[[:space:]]+)?uses:[[:space:]]*/) {
    value = substr($0, RLENGTH + 1)
    sub(/[[:space:]]+#.*$/, "", value)
    sub(/[[:space:]]+$/, "", value)
    gsub("^[\"" q "]|[\"" q "]$", "", value)
    if (value ~ /^\$\// || value ~ /^\.\// || value ~ /^docker:\/\//) next
    ref = value
    if (!sub(/^.*@/, "", ref) || length(ref) != 40 || ref ~ /[^0-9a-f]/) {
      print FILENAME ":" FNR ": " value
      next
    }
    action = value
    sub(/@.*/, "", action)
    if (action in pins && pins[action] != ref) {
      print FILENAME ":" FNR ": " value " differs from " sources[action]
    } else {
      pins[action] = ref
      sources[action] = FILENAME ":" FNR " (" ref ")"
    }
  }
' "${files[@]}") || {
  echo "::error::SHA-pin scan failed to read the files in $dir and $actions_dir"
  exit 2
}

if [ -n "$violations" ]; then
  echo "::error::Each remote action must use the same lowercase 40-hex commit SHA (ADR-0001: SHA-Pinned Workflow Actions):"
  echo "$violations"
  exit 1
fi

echo "All ${#files[@]} workflow and action files pin their actions to commit SHAs."
