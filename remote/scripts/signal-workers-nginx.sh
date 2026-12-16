#!/bin/sh
set -eu

root="$(cd "$(dirname "$0")/../.." && pwd)"
. "$root/remote/scripts/signal-workers.lib.sh"

printf '%s' "${SIGNAL_DOMAIN:-}" | grep -Eq '^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$' || {
  printf 'SIGNAL_DOMAIN must be the DNS name of the main worker.\n' >&2
  exit 1
}
for id in $(signal_worker_entries); do
  signal_worker_load "${id%%=*}"
  sed -e "s/\${SIGNAL_DOMAIN}/$SIGNAL_DOMAIN/g" \
    -e "s/\${SIGNAL_WORKER_DOMAIN}/$SIGNAL_WORKER_DOMAIN/g" \
    -e "s/\${SIGNAL_WORKER_PORT}/$SIGNAL_WORKER_PORT/g" \
    "$root/remote/nginx/signal-worker.conf.template"
done
