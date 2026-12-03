import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { createOpenBotLogger } from "@openbot/logging";

const NAME = "pool-wait-restore-failure-e2e";
const ROOT = resolve(import.meta.dirname, "../..");
const HOSTING = join(ROOT, "scripts", "hosting");
const OUT = join(ROOT, ".openbot-build", NAME);
const IMAGE = `openbot-${NAME}:ubuntu-24.04`;
const CONTAINER = `openbot-${NAME}-${process.pid}`;
const SERVER_ID = "69cc92a0-2c41-4386-ae33-28b36563a9ee";
const TOKEN = "t".repeat(43);
const POOL = "/usr/local/lib/openbot-pool";
const logger = createOpenBotLogger(NAME);

interface PoolRequest {
  hostId: unknown;
  token: unknown;
  restoreVersion: unknown;
  restored: unknown;
  failed: unknown;
  machineFault: unknown;
}

function poolRequest(line: string): PoolRequest {
  const value = JSON.parse(line);
  if (!isDynamicRecord(value))
    throw new Error(`The fake account service logged a request that is not an object: ${line}`);
  return {
    hostId: value.hostId,
    token: value.token,
    restoreVersion: value.restoreVersion,
    restored: value.restored,
    failed: value.failed,
    machineFault: value.machineFault,
  };
}

const FAKE_WORKER = `import json, ssl, sys
from http.server import BaseHTTPRequestHandler, HTTPServer

ASSIGNED = {"state": "assigned", "serverId": "${SERVER_ID}", "claim": "c" * 32,
  "restore": {"url": "https://worker.test/archive", "key": "AGE-SECRET-KEY-1" + "A" * 58,
  "sha256": "0" * 64, "bytes": 1}}

class Handler(BaseHTTPRequestHandler):
  def do_POST(self):
    body = json.loads(self.rfile.read(int(self.headers["content-length"])))
    with open("/e2e/requests.jsonl", "a") as log:
      log.write(json.dumps(body) + "\\n")
    mode = open("/e2e/mode").read().strip()
    if "failed" in body and mode == "401":
      self.send_response(401); self.end_headers(); return
    if "failed" in body and mode == "new":
      answer = {"state": "released"}
    else:
      answer = ASSIGNED
    data = json.dumps(answer, separators=(",", ":")).encode()
    self.send_response(200)
    self.send_header("content-type", "application/json")
    self.send_header("content-length", str(len(data)))
    self.end_headers()
    self.wfile.write(data)
  def log_message(self, *args):
    pass

server = HTTPServer(("127.0.0.1", 443), Handler)
context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
context.load_cert_chain("/e2e/worker.crt", "/e2e/worker.key")
server.socket = context.wrap_socket(server.socket, server_side=True)
server.serve_forever()
`;

const FAKE_MOVE = `#!/bin/bash
echo "$1" >>/e2e/move.log
case $1 in
  restore) cat >/dev/null; exit "$(cat /e2e/restore-exit)" ;;
  update) rm -f /opt/OpenBot/staged.ready; exit 0 ;;
esac
exit 2
`;

const STUB = `#!/bin/bash
echo "$(basename "$0") $*" >>/e2e/stubs.log
`;

const SETUP = `set -euo pipefail
useradd --create-home user
install -d -m 0755 /opt/OpenBot/hosted /e2e/bin ${POOL}
printf 'user\\n' >/opt/OpenBot/hosted/service-user
printf 'OPENBOT_AUTH_API_URL=https://worker.test\\n' >/opt/OpenBot/hosted/openbot.env
for stub in systemctl setpriv age; do install -m 0755 /e2e/stub /e2e/bin/$stub; done
install -m 0755 /e2e/hosting/openbot-pool-wait ${POOL}/openbot-pool-wait
install -m 0755 /e2e/move ${POOL}/move-from-boat.sh
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj /CN=worker.test -addext subjectAltName=DNS:worker.test \\
  -keyout /e2e/worker.key -out /e2e/worker.crt 2>/dev/null
cp /e2e/worker.crt /usr/local/share/ca-certificates/worker.crt
update-ca-certificates >/dev/null 2>&1
echo '127.0.0.1 worker.test' >>/etc/hosts
printf 'new\n' >/e2e/mode
nohup python3 /e2e/worker.py >/e2e/worker.log 2>&1 &
for _ in $(seq 50); do curl -s -o /dev/null https://worker.test/ -X POST -d '{}' -H 'content-length: 2' && break; sleep 0.1; done
: >/e2e/requests.jsonl
`;

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
const check = (name: string, passed: boolean, detail?: unknown) => checks.push({ name, passed, detail });

function docker(args: string[], input?: string) {
  const result = spawnSync("docker", args, { input, encoding: "utf8" });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

function exec(script: string) {
  return docker(["exec", "-i", CONTAINER, "bash", "-uo", "pipefail", "-s"], script);
}

function must(result: { status: number | null; stderr: string }, what: string) {
  if (result.status !== 0) throw new Error(`${what} failed: ${result.stderr}`);
}

function runCase(mode: "new" | "old" | "401", staged: boolean, restoreExit = 1) {
  must(
    exec(`set -e
printf '%s\\n' ${mode} >/e2e/mode
printf '%s\\n' ${restoreExit} >/e2e/restore-exit
: >/e2e/requests.jsonl; : >/e2e/move.log; : >/e2e/stubs.log
install -d -m 0700 /etc/openbot-pool
printf 'leaseweb:1\\n' >/etc/openbot-pool/host
printf '%s\\n' ${TOKEN} >/etc/openbot-pool/token
${staged ? "printf '9.9.9\\n' >/opt/OpenBot/staged.ready" : "rm -f /opt/OpenBot/staged.ready"}`),
    "case setup",
  );
  const run = exec(`PATH=/e2e/bin:$PATH RUNTIME_DIRECTORY=/run/pool-e2e timeout 120 ${POOL}/openbot-pool-wait`);
  const state =
    exec(`echo "token=$([ -e /etc/openbot-pool/token ] && echo yes || echo no) key=$(grep -rl AGE-SECRET-KEY /run/pool-e2e 2>/dev/null | wc -l)"
echo "move=$(paste -sd, /e2e/move.log)"
cat /e2e/requests.jsonl`);
  const lines = state.stdout.trim().split("\n");
  const requests = lines.slice(2).map(poolRequest);
  return {
    status: run.status,
    stderr: run.stderr.trim(),
    token: lines[0]?.split(" ")[0]?.slice("token=".length),
    keyFiles: lines[0]?.split(" ")[1]?.slice("key=".length),
    move: lines[1]?.slice("move=".length),
    requests,
  };
}

let passed = false;
try {
  if (docker(["image", "inspect", IMAGE]).status !== 0) {
    must(
      docker(
        ["build", "--tag", IMAGE, "-"],
        `FROM ubuntu:24.04
RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates openssl python3 && rm -rf /var/lib/apt/lists/*
`,
      ),
      "image build",
    );
  }
  must(docker(["run", "-d", "--name", CONTAINER, IMAGE, "sleep", "infinity"]), "container start");
  must(exec("mkdir -p /e2e"), "work folder");
  must(docker(["cp", HOSTING, `${CONTAINER}:/e2e/hosting`]), "copy hosting");
  const files: [string, string][] = [
    ["worker.py", FAKE_WORKER],
    ["move", FAKE_MOVE],
    ["stub", STUB],
  ];
  mkdirSync(OUT, { recursive: true });
  for (const [name, text] of files) {
    writeFileSync(join(OUT, name), text);
    must(docker(["cp", join(OUT, name), `${CONTAINER}:/e2e/${name}`]), `copy ${name}`);
  }
  must(exec(SETUP), "setup");

  const released = runCase("new", true);
  const report = released.requests.at(-1);
  check(
    "a waiting machine installs a staged release before it asks, then once only",
    released.move === "update,restore",
    released.move,
  );
  check(
    "a failed restore sends one failure report with the token and the server ID",
    released.requests.length === 2 &&
      report?.failed === SERVER_ID &&
      report.token === TOKEN &&
      report.hostId === "leaseweb:1" &&
      report.restoreVersion === 1 &&
      report.machineFault === false &&
      report.restored === undefined,
    released.requests,
  );
  check(
    "when the account service releases the server, the machine says so, exits 1 and keeps no offer",
    released.status === 1 && released.stderr.includes("gives it to another machine") && released.token === "no",
    released,
  );

  const unknown = runCase("401", false);
  check(
    "a 401 answer to the report means that the server left this machine, with no claim of a new machine",
    unknown.status === 1 &&
      unknown.stderr.includes("has no restore of it on this machine now") &&
      unknown.token === "no" &&
      unknown.move === "restore",
    unknown,
  );

  const old = runCase("old", false);
  check(
    "an account service without failure reports gets one report, and the machine says the release takes 3 hours",
    old.status === 1 &&
      old.requests.filter((request) => request.failed === SERVER_ID).length === 1 &&
      old.stderr.includes("after 3 hours") &&
      old.token === "no",
    old,
  );
  check(
    "the answer of an old account service, which has the age key, is not left in the work folder",
    old.keyFiles === "0",
    old.keyFiles,
  );

  const machine = runCase("new", false, 3);
  check(
    "a failure before the download (exit 3) is reported as a fault of the machine",
    machine.status === 1 &&
      machine.requests.at(-1)?.machineFault === true &&
      machine.requests.at(-1)?.failed === SERVER_ID &&
      machine.token === "no",
    machine.requests,
  );

  const restart =
    exec(`PATH=/e2e/bin:$PATH RUNTIME_DIRECTORY=/run/pool-e2e timeout 120 ${POOL}/openbot-pool-wait; echo "exit=$?"
cat /e2e/stubs.log`);
  check(
    "the systemd restart after a failure finds no offer, does not restore again, and turns the service off",
    restart.stdout.includes("This machine has no offer.") &&
      restart.stdout.includes("exit=0") &&
      restart.stdout.includes("systemctl disable --quiet openbot-pool-wait.service"),
    restart.stdout,
  );
  passed = checks.every((item) => item.passed);
} finally {
  docker(["rm", "-f", CONTAINER]);
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify({ passed, checks }, null, 2)}\n`);
}
for (const item of checks) logger.info(`${item.passed ? "ok  " : "FAIL"} ${item.name}`);
logger.info(`Report: ${join(OUT, "report.json")}`);
if (!passed) process.exit(1);
