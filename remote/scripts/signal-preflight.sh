#!/bin/sh
set -eu

root="$(cd "$(dirname "$0")/../.." && pwd)"
release_commit="$(basename "$root")"
host_file="$root/remote/.env.production"
keys_file="$root/remote/.env.keys"
stops=""

stop() {
  stops="$stops
stop: $1"
}

[ -t 0 ] && {
  printf 'Usage: git show <tag>:remote/.env.production | ssh <home> %s\n' "$0" >&2
  exit 1
}
printf '%s' "$release_commit" | grep -Eqx '[0-9a-f]{40}' || {
  printf 'Run this script from a release directory.\n' >&2
  exit 1
}

if [ -x "$root/runtime/node/bin/node" ]; then
  node_executable="$root/runtime/node/bin/node"
else
  node_executable="$(command -v node)"
fi

umask 077
tag_file="$(mktemp)"
trap 'rm -f "$tag_file"' EXIT
cat >"$tag_file"
[ -s "$tag_file" ] || {
  printf 'The tag env file on stdin is empty. Usage: git show <tag>:remote/.env.production | ssh <home> %s\n' "$0" >&2
  exit 1
}

value_hashes() {
  "$root/remote/bin/dotenvx" get -f "$1" -fk "$keys_file" 2>/dev/null |
    "$node_executable" -e 'const c=require("node:crypto");let t="";process.stdin.on("data",d=>t+=d).on("end",()=>{for(const[k,v]of Object.entries(JSON.parse(t||"{}")))console.log(k,v===""?"empty":String(v).startsWith("encrypted:")?"encrypted":c.createHash("sha256").update(String(v)).digest("hex"))})'
}

public_key() {
  sed -n 's/^DOTENV_PUBLIC_KEY_PRODUCTION=//p' "$1" | tr -d '"'
}

signal_containers() {
  docker ps --format '{{.Names}}' | grep -E '^openbot-remote(-worker-[a-z0-9-]+)?-remote-api(-worker)?(-blue|-green)?-1$' || true
}

image_commit() {
  docker image inspect "$1" --format '{{range .Config.Env}}{{println .}}{{end}}' 2>/dev/null | sed -n 's/^OPENBOT_SOURCE_COMMIT=//p'
}

printf '== Release %s\n' "$release_commit"
printf 'staged image commit: %s\n' "$(image_commit openbot-remote-remote-api || true)"

printf '\n== Signal processes\n'
containers="$(signal_containers)"
[ -n "$containers" ] || stop "no Signal container runs"
for name in $containers; do
  printf '%s: image commit %s, %s\n' "$name" \
    "$(image_commit "$(docker inspect "$name" --format '{{.Image}}')")" \
    "$(docker inspect "$name" --format '{{.State.Health.Status}}' 2>/dev/null || echo 'no health')"
done
printf '%s\n' "$containers" | grep -q -- '-remote-api-blue-1$' &&
  printf '%s\n' "$containers" | grep -q -- '-remote-api-green-1$' &&
  stop "both main slots run: a handoff is not complete"

printf '\n== Metrics\n'
metrics_probe='const r=await fetch(`http://127.0.0.1:${process.env.REMOTE_HEALTH_PORT}/metrics`,{headers:{authorization:`Bearer ${process.env.REMOTE_METRICS_TOKEN}`},signal:AbortSignal.timeout(3000)});for(const l of (await r.text()).split("\n"))if(/^openbot_remote_(peer_connections|auth_unavailable_total|auth_unavailable_reasons_total|signal_entry)[ {]/.test(l))console.log(l);console.log(`admin token: ${process.env.REMOTE_ADMIN_TOKEN?"set":"missing"}`)'
for name in $containers; do
  metrics="$(docker exec "$name" bun -e "$metrics_probe" 2>/dev/null || true)"
  printf '%s\n' "${metrics:-metrics did not answer}" | sed "s/^/$name: /"
done

printf '\n== Secrets\n'
tag_public="$(public_key "$tag_file")"
host_public="$(public_key "$host_file")"
if [ -n "$tag_public" ] && [ "$tag_public" = "$host_public" ]; then
  printf 'DOTENV_PUBLIC_KEY_PRODUCTION: same\n'
else
  stop "DOTENV_PUBLIC_KEY_PRODUCTION is not the same in the tag and on the host"
fi
tag_hashes="$(value_hashes "$tag_file" || true)"
host_hashes="$(value_hashes "$host_file" || true)"
[ -n "$tag_hashes" ] || stop "the tag env file did not decrypt"
[ -n "$host_hashes" ] || stop "the host env file did not decrypt"
printf '%s\n%s\n' "$tag_hashes" "$host_hashes" | grep -q ' encrypted$' &&
  stop "a value did not decrypt: the host .env.keys does not match"
printf '%s\n%s\n' "$tag_hashes" "$host_hashes" | awk -v tag_count="$(printf '%s\n' "$tag_hashes" | grep -c .)" '
  NF == 0 { next }
  ++line <= tag_count { tag[$1] = $2; next }
  { host[$1] = $2 }
  END {
    for (k in tag) if (!(k in host)) print k ": only-in-tag"; else if (tag[k] != host[k]) print k ": DIFFERENT"; else same++
    for (k in host) if (!(k in tag)) print k ": only-on-host"
    print "same: " same + 0
  }' | sort
for key in $(grep -oE '\$\{[A-Z0-9_]+:\?' "$root/remote/compose.yaml" | sed 's/^\${//;s/:?$//' | sort -u); do
  case "$(printf '%s\n' "$host_hashes" | awk -v k="$key" '$1 == k { print $2 }')" in
    "" | empty) stop "required key $key is missing or empty on the host" ;;
  esac
done

printf '\n== Memory\n'
awk '/^MemTotal:|^MemAvailable:/ { printf "%s %d MB\n", $1, $2 / 1024 }' /proc/meminfo
old_workers="$(ps -eo pid,lstart,rss,args | grep 'shutting down$' || true)"
if [ -n "$old_workers" ]; then
  printf 'old Nginx workers:\n%s\n' "$old_workers"
else
  printf 'old Nginx workers: none\n'
fi

if [ -n "$stops" ]; then
  printf '%s\n' "$stops"
  exit 1
fi
printf '\nNo stop.\n'
