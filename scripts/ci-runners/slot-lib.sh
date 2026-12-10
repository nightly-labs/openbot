MIN_VM_SECONDS=20
MAX_BACKOFF_SECONDS=300
TOKEN=""
RUNNER_ID=""
JIT=""

api_raw() {
  curl -sS -H @<(printf 'Authorization: Bearer %s\n' "$TOKEN") -H "Accept: application/vnd.github+json" \
    -H "X-GitHub-Api-Version: 2022-11-28" "$@"
}

api() {
  api_raw -f "$@"
}

wait_after_failures() {
  local steps=$((FAILURES > 6 ? 6 : FAILURES))
  local delay=$((10 << (steps - 1)))
  [ "$delay" -gt "$MAX_BACKOFF_SECONDS" ] && delay=$MAX_BACKOFF_SECONDS
  echo "Slot $SLOT waits ${delay}s after $FAILURES failed starts${1:+: $1}"
  sleep "$delay" &
  wait $!
}

slot_size() {
  VM_MEMORY_MB=$MEMORY_MB
  LABELS=$(printf '%s\n' "$LABEL" ${EXTRA_LABELS:-} | jq -R . | jq -sc .)
  if [ "$SLOT" -le "${BIG_SLOTS:-0}" ]; then
    VM_MEMORY_MB=$BIG_MEMORY_MB
    LABELS='["openbot-ci-big"]'
  fi
}

register_runner() {
  local name=$1 request response code
  TOKEN=$(/opt/openbot-ci/github-token.sh) || return 1
  request=$(jq -nc --arg name "$name" --argjson labels "$LABELS" --argjson group "$RUNNER_GROUP_ID" \
    '{name: $name, runner_group_id: $group, labels: $labels, work_folder: "../work"}') || return 1
  response=$(api_raw -w '\n%{http_code}' -X POST "https://api.github.com/orgs/$ORG/actions/runners/generate-jitconfig" -d "$request") || return 1
  code=${response##*$'\n'}
  response=${response%$'\n'*}
  if [ "$code" != 201 ]; then
    echo "runner registration failed: HTTP $code: $(jq -r '.message // empty' <<< "$response" 2>/dev/null | head -c 300)" >&2
    return 1
  fi
  RUNNER_ID=$(jq -er '.runner.id' <<< "$response") || return 1
  JIT=$(jq -er '.encoded_jit_config' <<< "$response") || return 1
}

delete_runner() {
  [ -n "$RUNNER_ID" ] || return 0
  local code
  TOKEN=$(/opt/openbot-ci/github-token.sh 2>/dev/null || echo "$TOKEN")
  code=$(api -o /dev/null -w '%{http_code}' -X DELETE "https://api.github.com/orgs/$ORG/actions/runners/$RUNNER_ID" 2>/dev/null || true)
  echo "runner delete: ran=$1 http=${code:-none}"
  RUNNER_ID=""
}

watch_vm() {
  local pid=$1 qemu_pid
  PEAK_KB=0
  CPU_TICKS=0
  sleep 1
  qemu_pid=$(pgrep -P "$pid" || true)
  while kill -0 "$pid" 2>/dev/null; do
    if [ -n "$qemu_pid" ]; then
      PEAK_KB=$(awk '/^VmHWM/ {print $2}' "/proc/$qemu_pid/status" 2>/dev/null || echo "$PEAK_KB")
      CPU_TICKS=$(awk '{print $14 + $15}' "/proc/$qemu_pid/stat" 2>/dev/null || echo "$CPU_TICKS")
    fi
    sleep 10 &
    wait -n "$pid" $! || true
    kill $! 2>/dev/null || true
  done
  wait "$pid" || true
}

vm_ran() {
  case "$1" in
    *OPENBOT_CI_JOB_RAN*) echo 1 ;;
    *OPENBOT_CI_NO_JOB*) echo 0 ;;
    *) [ "$2" -ge "$MIN_VM_SECONDS" ] && echo 1 || echo 0 ;;
  esac
}

log_vm() {
  local name=$1 result=$2 t_start=$3 t_jit=$4 t_qemu=$5 t_end=$6 lifetime=$7 gap=${8:-}
  local guest
  guest=$(sed -n 's/^OPENBOT_CI_STAGES //p' <<< "$result" | tail -1)
  awk -v guest="start=$t_qemu $guest" -v host="$t_start $t_jit $t_qemu $t_end" -v name="$name" -v gap="$gap" '
    function d(a, b) { return (a in g && b in g) ? sprintf("%.1fs", g[b] - g[a]) : "-" }
    BEGIN {
      split(host, h, " ")
      n = split(guest, kv, " ")
      for (i = 1; i <= n; i++) { split(kv[i], p, "="); g[p[1] (i == 1 ? "_host" : "")] = p[2] }
      g["vm_end"] = h[4]
      printf "vm stages: runner=%s%s jit=%.1fs disk=%.1fs boot=%s kernel=%s net=%s listen=%s wait_job=%s job=%s shutdown=%s\n",
        name, (gap == "" ? "" : sprintf(" preboot=1 gap=%.1fs", gap)), h[2] - h[1], (gap == "" ? h[3] - h[2] : 0),
        d("start_host", "start"), ("booted" in g ? g["booted"] "s" : "-"),
        d("start", "net"), d("runner", "listen"), d("runner", "job"), d("job", "end"), d("end", "vm_end")
    }'
  sed -n 's/^OPENBOT_CI_RUNNER_OUT /runner output: /p' <<< "$result"
  echo "vm stats: runner=$name lifetime=${lifetime}s cpu=$((CPU_TICKS / $(getconf CLK_TCK)))s peak_rss=$((PEAK_KB / 1024))MB"
}
