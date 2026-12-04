#!/bin/sh
set -eu

tip=$1
checkout=$(git rev-parse --show-toplevel)
snapshot=$(mktemp -d "${FLOEGENCE_TEST_RUN_DIR:-${TMPDIR:-/tmp}}/floe-pre-push.XXXXXXXX")
trap 'rm -rf -- "$snapshot"' EXIT
unset $(git rev-parse --local-env-vars)
git clone --quiet --local --no-checkout "$checkout" "$snapshot"
git -C "$snapshot" checkout --quiet --detach "$tip"
cd "$snapshot"
if [ -n "${FLOEGENCE_TEST_REPORTS:-}" ]; then
  log=$FLOEGENCE_TEST_REPORTS/pre-push.log
  printf 'Checking %s. Log: %s\n' "$tip" "$log"
  if make pre-push >"$log" 2>&1; then
    printf 'PASS %s\n' "$tip" >>"$log"
  else
    tail -80 "$log" >&2
    exit 1
  fi
else
  make pre-push
fi
test -z "$(git status --porcelain)"
