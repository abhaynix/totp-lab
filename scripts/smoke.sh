#!/usr/bin/env bash
# End-to-end check of a running stack: page, setup, current, verify, and no secret in logs.
set -euo pipefail
base="${1:-http://localhost:8080}"

curl -fsS "$base/" | grep -q '<title>TOTP Lab</title>'
secret=$(curl -fsS -X POST "$base/api/totp/setup" -H 'Content-Type: application/json' -d '{}' | jq -er .secret)
code=$(curl -fsS "$base/api/totp/current?secret=$secret" | jq -er .otp)
curl -fsS -X POST "$base/api/totp/verify" -H 'Content-Type: application/json' \
  -d "{\"secret\":\"$secret\",\"code\":\"$code\"}" | jq -e '.valid == true' >/dev/null

if docker compose logs 2>/dev/null | grep -q "$secret"; then
  echo "FAIL: the secret is in the container logs" >&2
  exit 1
fi
echo "OK: $base"
