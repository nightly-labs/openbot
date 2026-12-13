#!/bin/sh
set -eu

project="${SIGNAL_COMPOSE_PROJECT:-openbot-remote}"
ready_seconds="${SIGNAL_HANDOFF_READY_SECONDS:-120}"
stop_seconds="${SIGNAL_HANDOFF_STOP_SECONDS:-1080}"
steal_limit="${SIGNAL_HANDOFF_STEAL_LIMIT:-10}"
ignore_load="${SIGNAL_HANDOFF_IGNORE_LOAD:-0}"
worker="${SIGNAL_HANDOFF_WORKER:-main}"
root="$(cd "$(dirname "$0")/../.." && pwd)"

status_probe='const token=process.env.REMOTE_HANDOFF_TOKEN||process.env.REMOTE_METRICS_TOKEN||"";const answer=await fetch("http://127.0.0.1:"+process.env.REMOTE_HEALTH_PORT+"/handoff/status",{method:"POST",headers:{"OpenBot-Handoff-Token":token},signal:AbortSignal.timeout(3000)}).catch(()=>null);if(!answer||!answer.ok)process.exit(1);const body=await answer.json();console.log(JSON.stringify({state:body.state,linked:body.linked,sockets:body.sockets,drain:body.drain??null}))'

case "$worker" in
  main)
    profile=slots
    slot_prefix=remote-api
    ;;
  *)
    . "$root/remote/scripts/signal-workers.lib.sh"
    signal_worker_load "$worker" || {
      printf 'SIGNAL_HANDOFF_WORKER must be main or a worker ID of SIGNAL_WORKERS.\n' >&2
      exit 1
    }
    project="$SIGNAL_WORKER_PROJECT"
    profile=worker
    slot_prefix=remote-api-worker
    ;;
esac

start_command() {
  if [ "$worker" = main ]; then
    printf 'docker compose --profile slots up -d --no-build --no-deps remote-api-blue'
  else
    printf 'remote/scripts/signal-worker.sh %s up -d --no-build --no-deps remote-api-worker-blue' "$worker"
  fi
}

compose() {
  docker compose -p "$project" -f "$root/remote/compose.yaml" --profile "$profile" "$@"
}

container() {
  docker ps -q --filter "label=com.docker.compose.project=$project" --filter "label=com.docker.compose.service=$1"
}

status() {
  id="$(container "$1")"
  [ -n "$id" ] || return 1
  docker exec "$id" bun -e "$status_probe" 2>/dev/null
}

status_within() {
  until_time=$(($(date +%s) + $2))
  while :; do
    status "$1" && return 0
    [ "$(date +%s)" -lt "$until_time" ] || return 1
    sleep 1
  done
}

fail() {
  printf '%s\n' "$1" >&2
  exit 1
}

cpu_sample() {
  awk '$1=="cpu"{busy=$2+$3+$4+$7+$8; total=0; for(i=2;i<=9&&i<=NF;i++) total+=$i; print busy, $9, total}' /proc/stat
}

check_host_load() {
  [ -r /proc/stat ] || return 0
  first="$(cpu_sample)"
  sleep 5
  second="$(cpu_sample)"
  cores="$(nproc)"
  load="$(cut -d' ' -f1 /proc/loadavg)"
  verdict="$(printf '%s %s %s %s\n' "$first" "$second" "$cores" "$load" | awk -v limit="$steal_limit" '{
    total=$6-$3; steal=(total>0)?100*($5-$2)/total:0; busy=(total>0)?100*($4-$1)/total:0
    printf "steal_pct=%.1f busy_pct=%.1f load=%s cores=%s", steal, busy, $8, $7
    if (steal>limit || $8>$7) print " refuse"; else print " ok"}')"
  printf 'Host load: %s\n' "$verdict"
  case "$verdict" in
    *refuse)
      [ "$ignore_load" = "1" ] && { printf 'SIGNAL_HANDOFF_IGNORE_LOAD=1: the handoff continues.\n'; return 0; }
      fail "The host CPU is stolen or overloaded (limit: steal ${steal_limit}%, load ${cores}). A new slot can starve during the reconnect flood. Nothing changed. Try again later, or set SIGNAL_HANDOFF_IGNORE_LOAD=1."
      ;;
  esac
}

if [ "$worker" = main ] && [ -n "$(container remote-api)" ]; then
  fail "The single remote-api service runs. Move this home to the slots first (signal-deploy skill, step 6)."
fi

blue="$(container "$slot_prefix-blue")"
green="$(container "$slot_prefix-green")"
if [ -n "$blue" ] && [ -n "$green" ]; then
  fail "Both slots run. A handoff is not complete. Wait, or stop one slot."
fi
if [ -z "$blue" ] && [ -z "$green" ]; then
  fail "No slot runs. Start one slot with: $(start_command)"
fi
if [ -n "$blue" ]; then
  old="$slot_prefix-blue"
  new="$slot_prefix-green"
else
  old="$slot_prefix-green"
  new="$slot_prefix-blue"
fi

before="$(status "$old")" || fail "The running slot $old does not answer the handoff status. Nothing changed."
case "$before" in
  *'"state":"ready"'*) ;;
  *) fail "The running slot $old is not ready. Nothing changed." ;;
esac
printf 'Before: %s %s\n' "$old" "$before"
check_host_load

compose up -d --no-build --no-deps "$new"

deadline=$(($(date +%s) + ready_seconds))
joined=""
while [ "$(date +%s)" -lt "$deadline" ]; do
  if [ -z "$(container "$new")" ]; then
    fail "The new slot $new stopped before it joined. $old keeps all sockets. Read: docker logs ${project}-${new}-1"
  fi
  joined="$(status "$new" || true)"
  case "$joined" in
    *'"state":"ready"'*'"linked":true'*) break ;;
  esac
  joined=""
  sleep 2
done
if [ -z "$joined" ]; then
  compose stop -t "$stop_seconds" "$new" || true
  fail "The new slot $new did not join $old in ${ready_seconds} s. It is stopped, and $old keeps all sockets."
fi
printf 'Joined: %s %s\n' "$new" "$joined"

compose stop -t "$stop_seconds" "$old" &
stopping=$!
drain=""
while [ -n "$(container "$old")" ]; do
  drain="$(status "$old" || printf '%s' "$drain")"
  sleep 5
done
wait "$stopping" || fail "docker compose stop $old failed. Check the two slots."

after="$(status_within "$new" 30)" || fail "The new slot $new does not answer in 30 s after the drain."
printf 'Drain: %s %s\n' "$old" "${drain:-unknown}"
printf 'After: %s %s\n' "$new" "$after"
case "$after" in
  *'"state":"ready"'*) ;;
  *) fail "The new slot $new is not ready after the drain." ;;
esac
printf 'Handoff complete. %s runs, %s is stopped.\n' "$new" "$old"
