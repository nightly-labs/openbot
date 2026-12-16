#!/bin/sh
set -eu

root="$(cd "$(dirname "$0")/../.." && pwd)"
. "$root/remote/scripts/signal-workers.lib.sh"

refuse() {
  printf '%s\n' "$1" >&2
  exit 1
}

[ "$#" -ge 2 ] || refuse "Usage: signal-worker.sh <worker id> <docker compose arguments>"
signal_worker_load "$1"
shift

case "$1" in
  up | create | start | restart | run)
    named=0
    for argument in "$@"; do
      case "$argument" in
        remote-api-worker-blue | remote-api-worker-green) named=1 ;;
        acme | coturn | capacity-report | remote-api | remote-api-blue | remote-api-green)
          refuse "signal-worker.sh starts only remote-api-worker-blue or remote-api-worker-green. Use docker compose -p openbot-remote for $argument."
          ;;
      esac
    done
    [ "$named" = 1 ] ||
      refuse "Name remote-api-worker-blue or remote-api-worker-green. Without a service, $1 also starts acme, coturn and remote-api in the worker project."
    ;;
esac

exec docker compose -p "$SIGNAL_WORKER_PROJECT" -f "$root/remote/compose.yaml" --profile worker "$@"
