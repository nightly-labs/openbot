#!/bin/bash
set -euo pipefail
ALLOWED_REPOSITORY=nightly-labs/openbot

refuse() {
  echo "openbot-ci refuses this job: $1" >&2
  exit 1
}

[ "${GITHUB_REPOSITORY:-}" = "$ALLOWED_REPOSITORY" ] || refuse "repository ${GITHUB_REPOSITORY:-unknown}"
case "${GITHUB_EVENT_NAME:-}" in
  push | workflow_dispatch) ;;
  pull_request)
    head=$(jq -r '.pull_request.head.repo.full_name // empty' "$GITHUB_EVENT_PATH")
    author=$(jq -r '.pull_request.user.login // empty' "$GITHUB_EVENT_PATH")
    [ "$head" = "$ALLOWED_REPOSITORY" ] || refuse "pull request from ${head:-unknown}"
    [ "$author" != "dependabot[bot]" ] || refuse "pull request from Dependabot"
    ;;
  *) refuse "event ${GITHUB_EVENT_NAME:-unknown}" ;;
esac
