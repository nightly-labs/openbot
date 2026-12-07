signal_workers_fail() {
  printf '%s\n' "$1" >&2
  return 1
}

signal_worker_entries() {
  printf '%s\n' "${SIGNAL_WORKERS:-}" | tr ',' '\n' | sed 's/^[[:space:]]*//;s/[[:space:]]*$//' | grep -v '^$' || true
}

signal_worker_check_entry() {
  case "$1" in
    *=*) ;;
    *) signal_workers_fail "SIGNAL_WORKERS: each entry must be <id>=<name>." || return 1 ;;
  esac
  printf '%s' "${1%%=*}" | grep -Eq '^[a-z0-9-]{1,32}$' ||
    signal_workers_fail "SIGNAL_WORKERS: each worker ID must match ^[a-z0-9-]{1,32}$." ||
    return 1
  printf '%s' "${1#*=}" | grep -Eq '^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$' ||
    signal_workers_fail "SIGNAL_WORKERS: the name of ${1%%=*} is not a DNS name." ||
    return 1
  [ "${1%%=*}" != "${SIGNAL_ID:-}" ] ||
    signal_workers_fail "SIGNAL_WORKERS: ${1%%=*} is the SIGNAL_ID of the main worker." ||
    return 1
}

signal_worker_load() {
  health_base="${SIGNAL_WORKER_HEALTH_PORT_BASE:-9650}"
  printf '%s' "$health_base" | grep -Eq '^[1-9][0-9]{0,4}$' && [ "$health_base" -le 65400 ] ||
    signal_workers_fail "SIGNAL_WORKER_HEALTH_PORT_BASE must be a port number." ||
    return 1
  signal_worker_count=0
  signal_worker_seen=" "
  signal_worker_match=""
  for signal_worker_entry in $(signal_worker_entries); do
    signal_worker_check_entry "$signal_worker_entry" || return 1
    signal_worker_count=$((signal_worker_count + 1))
    [ "$signal_worker_count" -le 24 ] || signal_workers_fail "SIGNAL_WORKERS has more than 24 workers." || return 1
    case "$signal_worker_seen" in
      *" ${signal_worker_entry%%=*} "*) signal_workers_fail "SIGNAL_WORKERS names ${signal_worker_entry%%=*} two times." || return 1 ;;
    esac
    signal_worker_seen="$signal_worker_seen${signal_worker_entry%%=*} "
    [ "${signal_worker_entry%%=*}" = "$1" ] && signal_worker_match="$signal_worker_count $signal_worker_entry"
  done
  [ -n "$signal_worker_match" ] || signal_workers_fail "SIGNAL_WORKERS has no worker $1." || return 1
  SIGNAL_WORKER_INDEX="${signal_worker_match%% *}"
  SIGNAL_WORKER_ID="$1"
  SIGNAL_WORKER_DOMAIN="${signal_worker_match#*=}"
  SIGNAL_WORKER_PORT=$((8100 + SIGNAL_WORKER_INDEX))
  SIGNAL_WORKER_HEALTH_PORT=$((health_base + 2 * SIGNAL_WORKER_INDEX))
  SIGNAL_WORKER_PEER_PORT=$((health_base + 2 * SIGNAL_WORKER_INDEX + 1))
  SIGNAL_WORKER_PROJECT="openbot-remote-worker-$1"
  export SIGNAL_WORKER_INDEX SIGNAL_WORKER_ID SIGNAL_WORKER_DOMAIN SIGNAL_WORKER_PORT
  export SIGNAL_WORKER_HEALTH_PORT SIGNAL_WORKER_PEER_PORT SIGNAL_WORKER_PROJECT
}
