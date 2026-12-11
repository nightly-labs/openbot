#!/usr/bin/env bash
set -euo pipefail

worker="$1"
endpoint="https://api.cloudflare.com/client/v4/accounts/$CLOUDFLARE_ACCOUNT_ID/workers/scripts/$worker"
deployment="$(mktemp)"
trap 'rm -f "$deployment"' EXIT
status="$(curl --silent --show-error --output "$deployment" --write-out '%{http_code}' -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" "$endpoint/deployments")"
if [[ "$status" == 404 && "$worker" != openbot-auth-api ]]; then
  exit 0
fi
if [[ "$status" != 200 ]]; then
  echo "Could not read the $worker deployment. HTTP $status." >&2
  exit 1
fi
versions="$(jq -er '.result.deployments[0].versions[].version_id' "$deployment")"
previous=""
for version in $versions; do
  deployed="$(curl --fail --silent --show-error -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" "$endpoint/versions/$version" | jq -er '.result.annotations["workers/message"] // ""')"
  if [[ "$deployed" =~ ^[0-9a-f]{40}$ ]]; then
    if [[ "$deployed" != "$GITHUB_SHA" ]]; then
      status="$(gh api "repos/$GITHUB_REPOSITORY/compare/$GITHUB_SHA...$deployed?per_page=1" --jq .status)"
      if [[ "$status" == ahead ]]; then
        echo skip
        exit 0
      fi
      git fetch -q --depth=1 origin "$deployed"
    fi
    previous="$deployed"
  fi
done
if [[ "$versions" != *$'\n'* ]]; then
  echo "$previous"
fi
