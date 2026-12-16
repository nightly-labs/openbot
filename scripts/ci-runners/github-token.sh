#!/bin/bash
set -euo pipefail
source /etc/openbot-ci/config
KEY=/etc/openbot-ci/github-app.pem
PAT=/etc/openbot-ci/github-token
CACHE="$STATE/github-app-token"
MIN_LEFT_SECONDS=900

b64url() { openssl base64 -A | tr '+/' '-_' | tr -d '='; }

app_token() {
  local now expires token header payload signature response
  now=$(date +%s)
  if read -r expires token 2>/dev/null < "$CACHE" && [ $((expires - now)) -gt "$MIN_LEFT_SECONDS" ]; then
    echo "$token"
    return
  fi
  header=$(printf '{"alg":"RS256","typ":"JWT"}' | b64url)
  payload=$(printf '{"iat":%d,"exp":%d,"iss":"%s"}' $((now - 60)) $((now + 540)) "$APP_ID" | b64url)
  signature=$(printf '%s.%s' "$header" "$payload" | openssl dgst -sha256 -sign "$KEY" | b64url) || return 1
  response=$(curl -fsS --retry 3 -X POST -H @<(printf 'Authorization: Bearer %s.%s.%s\n' "$header" "$payload" "$signature") \
    -H "Accept: application/vnd.github+json" "https://api.github.com/app/installations/$APP_INSTALLATION_ID/access_tokens") || return 1
  token=$(jq -er '.token' <<< "$response") || return 1
  expires=$(jq -er '.expires_at | fromdateiso8601' <<< "$response") || return 1
  ( umask 077; printf '%s %s\n' "$expires" "$token" > "$CACHE.$$" ) && mv -f "$CACHE.$$" "$CACHE" || rm -f "$CACHE.$$"
  echo "$token"
}

if [ -n "${APP_ID:-}" ] && [ -n "${APP_INSTALLATION_ID:-}" ] && [ -r "$KEY" ]; then
  if app_token; then
    exit 0
  fi
  echo "GitHub App token failed, using $PAT" >&2
fi
cat "$PAT"
