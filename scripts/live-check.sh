#!/usr/bin/env bash
# Probe the live site. Prints one line per check; exits 1 when any check still fails after its retries.
# Usage: scripts/live-check.sh [base-url]
set -u
BASE="${1:-https://wordisles.com}"
TRIES="${LIVE_CHECK_TRIES:-3}"
WAIT="${LIVE_CHECK_WAIT_SECONDS:-20}"
body="$(mktemp)"
trap 'rm -f "$body"' EXIT
failed=0

# check <name> <path> <command that reads the response body on stdin and succeeds when it is right>
check() {
  local name="$1" path="$2" code why i
  shift 2
  for ((i = 1; i <= TRIES; i++)); do
    if ! code="$(curl -sS -L --max-time 20 -o "$body" -w '%{http_code} %{content_type}' "$BASE$path" 2>/dev/null)"; then
      why="the transfer did not finish (HTTP ${code%% *})"
    elif [[ "${code%% *}" != 200 ]]; then
      why="HTTP ${code%% *}"
    elif ! "$@" < "$body" > /dev/null 2>&1; then
      why="HTTP 200 with the wrong content (${code#* }, $(wc -c < "$body") bytes)"
    else
      echo "ok: $name ($path)"
      return
    fi
    ((i < TRIES)) && sleep "$WAIT"
  done
  echo "FAILED: $name ($path): $why, $TRIES tries"
  failed=1
}

# is_image: a whole PNG or JPEG, from its first bytes to its end marker, so an empty or cut file fails
is_image() { local hex; hex="$(od -An -v -tx1 | tr -d ' \n')"; [[ "$hex" =~ ^89504e470d0a1a0a.*49454e44ae426082$ || "$hex" =~ ^ffd8ff.*ffd9$ ]]; }

check "home page" "/" grep -q "Word Isles"
check "leaderboard API" "/api/leaderboard?timeframe=all" jq -e '.data | type == "array"'
check "share image" "/og-image.png" is_image
check "app manifest" "/manifest.webmanifest" jq -e '.name'

exit "$failed"
