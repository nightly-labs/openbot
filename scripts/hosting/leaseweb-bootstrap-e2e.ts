import { spawn } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { createOpenBotLogger } from "@openbot/logging";

const logger = createOpenBotLogger("leaseweb-bootstrap-e2e");
const BOOTSTRAP = join(import.meta.dirname, "leaseweb-bootstrap.sh");
const REPORT_DIRECTORY = join(process.cwd(), ".openbot-build", "leaseweb-bootstrap");
const SSH_OPTIONS = ["-o", "BatchMode=yes", "-o", "ConnectTimeout=8", "-o", "ServerAliveInterval=15"];
const STATE_FILE = "/etc/openbot/egress-router";
const OPERATOR_KEYS = "/etc/ssh/openbot-operator-keys/root";
const FINISHED = "/etc/openbot/bootstrapped";
const APT_LOCK_UNIT = "openbot-e2e-apt-lock";
const APT_LOCK_HELD = "/run/openbot-e2e-apt-lock-held";
const APT_LOCK_RELEASE = "/run/openbot-e2e-apt-lock-release";
const APT_LOCK_HOLDER = "/run/openbot-e2e-apt-lock.py";
const HOLD_APT_LOCK = `set -euo pipefail
rm -f ${APT_LOCK_HELD} ${APT_LOCK_RELEASE}
DEBIAN_FRONTEND=noninteractive apt-get -o DPkg::Lock::Timeout=600 remove -y -q age >/dev/null
cat >${APT_LOCK_HOLDER} <<'HOLDER'
import fcntl, os, time
lock = open("/var/lib/apt/lists/lock", "w")
fcntl.lockf(lock, fcntl.LOCK_EX)
open("${APT_LOCK_HELD}", "w").close()
while not os.path.exists("${APT_LOCK_RELEASE}"):
    time.sleep(0.2)
HOLDER
systemd-run --quiet --collect --unit=${APT_LOCK_UNIT} python3 ${APT_LOCK_HOLDER}
`;
const RELEASE_APT_LOCK = `touch ${APT_LOCK_RELEASE}
systemctl stop ${APT_LOCK_UNIT} 2>/dev/null || true
rm -f ${APT_LOCK_HELD} ${APT_LOCK_RELEASE} ${APT_LOCK_HOLDER}
command -v age >/dev/null || DEBIAN_FRONTEND=noninteractive apt-get -o DPkg::Lock::Timeout=600 install -y -q --no-install-recommends age >/dev/null`;
const WRONG_ROUTER = "192.0.2.1";
const COMMAND_DEADLINE_MS = 300_000;
const WAIT_DEADLINE_MS = 420_000;

const PROBE = `
set -u
export LC_ALL=C
user=$(</opt/OpenBot/hosted/service-user)
router=$(cut -d, -f1 ${STATE_FILE})
connect='exec 3<>"/dev/tcp/$0/$1"'
result() {
  local output code
  output=$("$@" 2>&1)
  code=$?
  case "$code:$output" in
    0:*) echo connected ;;
    124:*) echo timeout ;;
    *"Connection refused"*) echo refused ;;
    *unreachable* | *"No route"*) echo unreachable ;;
    *) echo other ;;
  esac
}
as_root() { result timeout 6 bash -c "$connect" "$1" "$2"; }
as_user() { result runuser -u "$user" -- timeout 6 bash -c "$connect" "$1" "$2"; }
mail_rejects() { nft list chain inet openbot_egress output | sed -n 's/.*tcp dport 25 counter packets \\([0-9]*\\).*/\\1/p'; }
monotonic() { systemctl show "$1" -p "$2" --value; }
echo "bootId=$(</proc/sys/kernel/random/boot_id)"
echo "serviceUser=$user"
echo "openbotPid=$(systemctl show openbot.service -p MainPID --value)"
echo "openbot=$(systemctl is-active openbot.service)"
echo "rules=$(systemctl is-active openbot-egress-firewall.service)"
echo "updates=$(systemctl is-active unattended-upgrades.service)"
echo "routerState=$(<${STATE_FILE})"
echo "routerLease=$(sed -n 's/^SERVER_ADDRESS=//p' /run/systemd/netif/leases/* | sort -u | paste -sd, -)"
echo "rootRouter=$(as_root "$router" 80)"
echo "userRouter=$(as_user "$router" 80)"
echo "userRouterPassword=$(as_user "$router" 8080)"
echo "rootRouterPassword=$(as_root "$router" 8080)"
echo "userMetadata=$(as_user 169.254.169.254 80)"
echo "rootMetadata=$(as_root 169.254.169.254 80)"
echo "userPrivate=$(as_user 10.0.0.1 80)"
echo "rootPrivate=$(as_root 10.0.0.1 80)"
echo "userPublic=$(as_user openbot.run 443)"
echo "userSubmission=$(as_user smtp.gmail.com 587)"
before=$(mail_rejects)
echo "rootMail=$(as_root 1.1.1.1 25)"
echo "mailRejects=$(($(mail_rejects) - before))"
# The route comes from a router advertisement, on Leaseweb about 50 seconds after the start.
while [ -z "$(ip -6 route show default)" ] && [ "$(cut -d. -f1 /proc/uptime)" -lt 120 ]; do
  sleep 2
done
if [ -n "$(ip -6 route show default)" ]; then
  echo "userPrivate6=$(as_user fd00::1 80)"
  echo "rootPrivate6=$(as_root fd00::1 80)"
  echo "userPublic6=$(as_user 2606:4700:4700::1111 443)"
  echo "rootPublic6=$(as_root 2606:4700:4700::1111 443)"
fi
gemini=$(runuser -u "$user" -- curl -s -o /dev/null --max-time 10 -w '%{http_code}' https://generativelanguage.googleapis.com/ 2>/dev/null)
if [ -n "$gemini" ] && [ "$gemini" != 000 ]; then echo userGemini=connected; else echo userGemini=failed; fi
echo "sshd=$(sshd -T | grep -E '^(passwordauthentication|kbdinteractiveauthentication|permitrootlogin|allowtcpforwarding) ' | sort | paste -sd, -)"
echo "updatePeriod=$(apt-config dump | sed -n 's/^APT::Periodic::Unattended-Upgrade "\\(.*\\)";$/\\1/p')"
echo "updateReboot=$(apt-config dump | sed -n 's/^Unattended-Upgrade::Automatic-Reboot "\\(.*\\)";$/\\1/p')"
# As needrestart does: the first key, in sort order, that matches the unit gives the value.
echo "updateServiceRestart=$(perl -e 'our %nrconf = (verbosity => 0, override_rc => {}); our $LOGPREF = ""; do "/etc/needrestart/needrestart.conf"; for my $re (sort keys %{$nrconf{override_rc}}) { next unless "openbot.service" =~ /$re/; print $nrconf{override_rc}{$re}; last }' 2>/dev/null)"
echo "updateOrigins=$(apt-config dump | sed -n 's/^Unattended-Upgrade::Allowed-Origins:: "\\(.*\\)";$/\\1/p' | paste -sd, -)"
# /boot/vmlinuz is a link that Ubuntu keeps on the newest kernel.
echo "kernelNewest=$(readlink /boot/vmlinuz | sed 's/^vmlinuz-//')"
echo "kernelFirstEntry=$(sed -n 's/^[[:space:]]*linux[[:space:]]*\\/boot\\/vmlinuz-\\([^ ]*\\) .*/\\1/p' /boot/grub/grub.cfg | head -n 1)"
echo "kernelRunning=$(uname -r)"
echo "kernelArguments=$(tr ' ' '\\n' </proc/cmdline | grep -v -E '^(BOOT_IMAGE=.*|root=.*)$' | paste -sd' ' -)"
echo "rulesLoaded=$(monotonic openbot-egress-firewall.service ExecMainExitTimestampMonotonic)"
echo "networkStarted=$(monotonic systemd-networkd.service ExecMainStartTimestampMonotonic)"
echo "server=$(runuser -u "$user" -- openbot status 2>/dev/null | sed -n 's/^Server: //p')"
echo "finished=$([ -e ${FINISHED} ] && echo yes || echo no)"
`;

type Facts = Record<string, string>;

interface Check {
  name: string;
  expected: string;
  actual: string;
  pass: boolean;
}

interface Options {
  host: string;
  restart: boolean;
}

interface CommandResult {
  code: number | null;
  stdout: string;
  stderr: string;
}

async function main(): Promise<void> {
  const options = parseOptions(process.argv.slice(2));
  const bootstrap = await readFile(BOOTSTRAP, "utf8");
  const checks: Check[] = [];
  const expect = (name: string, actual: string | undefined, expected: string) => {
    checks.push({ name, expected, actual: actual ?? "", pass: actual === expected });
  };

  const start = await probe(options.host);
  if (start.openbot !== "active") throw new Error("openbot.service is not active. Install OpenBot first.");
  const server = start.server ?? "";
  const address = options.host.slice(options.host.indexOf("@") + 1);
  const keyDirectory = await mkdtemp(join(tmpdir(), "leaseweb-bootstrap-e2e-"));
  const operatorsBefore = await sshOk(options.host, `cat ${OPERATOR_KEYS} 2>/dev/null || true`);
  try {
    const operator = await temporaryKey(keyDirectory, "operator");
    const stranger = await temporaryKey(keyDirectory, "stranger");
    const withOperator = `${operatorsBefore}\n${operator.publicKey}\n`;
    for (const [index, list] of [withOperator, undefined].entries()) {
      const result = await bootstrapRun(options.host, bootstrap, list);
      expect(`bootstrap run ${index + 1} exit code`, String(result.code), "0");
      if (result.code !== 0) logger.error("The bootstrap failed.", { stderr: result.stderr.slice(-2000) });
    }
    const hardened = await probe(options.host);
    expect("OpenBot keeps its process through the bootstrap", hardened.openbotPid, start.openbotPid ?? "");
    expectHardened(expect, "bootstrap", hardened, server);
    expect("SSH offers keys only", await offeredLoginMethods(options.host), "publickey");
    expect("an operator key signs in as root", await signIn(`root@${address}`, operator.path), "root");
    expect(
      "an operator key does not sign in as the service user",
      await signIn(`${hardened.serviceUser}@${address}`, operator.path),
      "refused",
    );
    expect("a key that is not in the list does not sign in", await signIn(`root@${address}`, stranger.path), "refused");
    await aptLockChecks(options.host, bootstrap, expect);
    const damaged = await bootstrapRun(options.host, bootstrap, `${withOperator}not a key\n`);
    expect("a list with a bad line stops the bootstrap", String(damaged.code !== 0), "true");
    expect(
      "a list with a bad line changes no key",
      await sshOk(options.host, `cat ${OPERATOR_KEYS}`),
      keyLines(withOperator),
    );

    if (options.restart) await restartChecks(options.host, expect, hardened, server);
    expect("the operator key still signs in at the end", await signIn(`root@${address}`, operator.path), "root");

    await restoreOperators(options.host, bootstrap, operatorsBefore);
    expect("a removed operator key does not sign in", await signIn(`root@${address}`, operator.path), "refused");
    expect(
      "the operator keys are those from before the test",
      await sshOk(options.host, `cat ${OPERATOR_KEYS} 2>/dev/null || true`),
      operatorsBefore,
    );
  } finally {
    await restoreOperators(options.host, bootstrap, operatorsBefore);
    await rm(keyDirectory, { recursive: true, force: true });
  }

  const failed = checks.filter((check) => !check.pass);
  await mkdir(REPORT_DIRECTORY, { recursive: true });
  const reportPath = join(REPORT_DIRECTORY, "report.json");
  const report = {
    host: options.host,
    restart: options.restart,
    at: new Date().toISOString(),
    failed: failed.length,
    checks,
  };
  await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  for (const check of failed) logger.error("A check failed.", { ...check });
  logger.info("Wrote the bootstrap report.", { reportPath, checks: checks.length, failed: failed.length });
  if (failed.length > 0) process.exitCode = 1;
}

type Expect = (name: string, actual: string | undefined, expected: string) => void;

async function restartChecks(host: string, expect: Expect, hardened: Facts, server: string): Promise<void> {
  await sshOk(host, `echo ${WRONG_ROUTER} >${STATE_FILE} && systemctl stop openbot-egress-firewall.service`);
  const stopped = await sshOk(
    host,
    "systemctl is-active openbot.service; nft list table inet openbot_egress >/dev/null 2>&1; echo table=$?",
  );
  expect("OpenBot stops with the rules", stopped.trim().split("\n").join(","), "inactive,table=1");
  await sshOk(host, "systemctl start openbot.service");
  await waitForServer(host, server);
  expectHardened(expect, "start after a stop of the rules", await probe(host), server);

  await ssh(host, "systemctl reboot");
  const restarted = await waitForBoot(host, hardened.bootId ?? "");
  await waitForServer(host, server);
  const afterBoot = await probe(host);
  expectHardened(expect, "restart", afterBoot, server);
  expect("restart: the server runs the newest kernel", afterBoot.kernelRunning, afterBoot.kernelNewest ?? "");
  expect(
    "restart: the kernel has the boot arguments of the image",
    afterBoot.kernelArguments,
    hardened.kernelArguments ?? "",
  );
  expect(
    "restart: the rules load before the network starts",
    String(Number(afterBoot.rulesLoaded) > 0 && Number(afterBoot.rulesLoaded) < Number(afterBoot.networkStarted)),
    "true",
  );
  logger.info("The server restarted.", { bootId: restarted });
}

async function aptLockChecks(host: string, bootstrap: string, expect: Expect): Promise<void> {
  try {
    await sshOk(host, "bash -s", HOLD_APT_LOCK);
    await waitForFile(host, APT_LOCK_HELD);
    const releases: Promise<string>[] = [];
    const result = await bootstrapRun(host, bootstrap, undefined, (stderr) => {
      if (releases.length === 0 && stderr.includes("Could not get lock"))
        releases.push(
          sshOk(host, `[ -e ${FINISHED} ] && echo yes || echo no; touch ${APT_LOCK_RELEASE}`).catch(
            (error: unknown) => `failed: ${String(error)}`,
          ),
        );
    });
    const [finishedWhileWaiting] = await Promise.all(releases);
    expect("a held apt lock: the bootstrap meets the lock", String(releases.length), "1");
    expect("a held apt lock: a waiting bootstrap has no finish mark", finishedWhileWaiting?.trim(), "no");
    expect("a held apt lock: the bootstrap exit code", String(result.code), "0");
    if (result.code !== 0) logger.error("The bootstrap failed.", { stderr: result.stderr.slice(-2000) });
    const after = await sshOk(
      host,
      `command -v age >/dev/null && echo yes || echo no; [ -e ${FINISHED} ] && echo yes || echo no`,
    );
    expect("a held apt lock: the bootstrap installs age after the lock", after.split("\n")[0], "yes");
    expect("a held apt lock: the bootstrap writes the finish mark", after.split("\n")[1], "yes");
  } finally {
    await sshOk(host, RELEASE_APT_LOCK);
  }
}

async function waitForFile(host: string, path: string): Promise<void> {
  const deadline = Date.now() + WAIT_DEADLINE_MS;
  while (Date.now() < deadline) {
    if ((await ssh(host, `test -e ${path}`)).code === 0) return;
    await delay(1000);
  }
  throw new Error(`${path} did not appear on the server.`);
}

function expectHardened(expect: Expect, phase: string, facts: Facts, server: string): void {
  const name = (text: string) => `${phase}: ${text}`;
  expect(name("openbot.service"), facts.openbot, "active");
  expect(name("openbot-egress-firewall.service"), facts.rules, "active");
  expect(name("unattended-upgrades.service"), facts.updates, "active");
  expect(name("the state file names the DHCP server"), facts.routerState, facts.routerLease ?? "");
  expect(name("root connects to the router"), facts.rootRouter, "connected");
  expect(name("the service user cannot connect to the router"), facts.userRouter, "refused");
  const refusedByRules = (text: string, user: string | undefined, root: string | undefined) => {
    expect(name(`the service user cannot connect to ${text}`), user, "refused");
    expect(
      name(`the network does not refuse root at ${text}`),
      String(root !== undefined && root !== "refused"),
      "true",
    );
  };
  refusedByRules("the password port of the router", facts.userRouterPassword, facts.rootRouterPassword);
  refusedByRules("the metadata address", facts.userMetadata, facts.rootMetadata);
  refusedByRules("a private address", facts.userPrivate, facts.rootPrivate);
  if (facts.userPrivate6 !== undefined)
    refusedByRules("a private IPv6 address", facts.userPrivate6, facts.rootPrivate6);
  if (facts.userPublic6 !== undefined) refusedByRules("a public IPv6 address", facts.userPublic6, facts.rootPublic6);
  expect(name("the service user gets an HTTPS answer from the Gemini API"), facts.userGemini, "connected");
  expect(name("the service user connects to a public address"), facts.userPublic, "connected");
  expect(name("the service user connects to a mail submission port"), facts.userSubmission, "connected");
  expect(name("root cannot connect to port 25"), facts.rootMail, "refused");
  expect(name("the rules count the connection to port 25"), String(Number(facts.mailRejects) >= 1), "true");
  expect(
    name("sshd settings"),
    facts.sshd?.replace("without-password", "prohibit-password"),
    "allowtcpforwarding no,kbdinteractiveauthentication no,passwordauthentication no,permitrootlogin prohibit-password",
  );
  expect(name("updates install each day"), facts.updatePeriod, "1");
  expect(name("updates do not restart the server"), facts.updateReboot, "false");
  expect(name("updates do not restart OpenBot"), facts.updateServiceRestart, "0");
  const origins = (facts.updateOrigins ?? "").split(",");
  expect(
    name("updates come only from security origins"),
    String(origins.every((origin) => origin.endsWith("-security"))),
    "true",
  );
  expect(name("the newest kernel has the first boot entry"), facts.kernelFirstEntry, facts.kernelNewest ?? "");
  expect(name("server state"), facts.server, server);
  expect(name("the bootstrap marks that it finished"), facts.finished, "yes");
}

function keyLines(list: string): string {
  const lines = list.split("\n").filter((line) => line !== "" && !line.startsWith("#"));
  return lines.map((line) => `${line}\n`).join("");
}

function bootstrapRun(
  host: string,
  bootstrap: string,
  operatorKeys?: string,
  onStderr?: (stderr: string) => void,
): Promise<CommandResult> {
  const argument = operatorKeys === undefined ? "" : ` ${Buffer.from(operatorKeys).toString("base64")}`;
  return ssh(host, `bash -s${argument}`, bootstrap, onStderr);
}

async function restoreOperators(host: string, bootstrap: string, before: string): Promise<void> {
  if (keyLines(before) === "") await sshOk(host, `rm -f ${OPERATOR_KEYS}`);
  else if ((await bootstrapRun(host, bootstrap, before)).code !== 0)
    throw new Error("The bootstrap did not restore the operator keys.");
}

async function temporaryKey(directory: string, name: string): Promise<{ path: string; publicKey: string }> {
  const path = join(directory, name);
  const result = await run("ssh-keygen", ["-q", "-t", "ed25519", "-N", "", "-C", `e2e-${name}`, "-f", path]);
  if (result.code !== 0) throw new Error(`ssh-keygen failed: ${result.stderr.slice(-300)}`);
  return { path, publicKey: (await readFile(`${path}.pub`, "utf8")).trim() };
}

async function signIn(target: string, keyPath: string): Promise<string> {
  const only = ["-F", "/dev/null", "-i", keyPath, "-o", "IdentitiesOnly=yes", "-o", "IdentityAgent=none"];
  const result = await run("ssh", [...only, ...SSH_OPTIONS, "-o", "ControlPath=none", target, "id -un"]);
  if (result.code === 0) return result.stdout.trim();
  return result.stderr.includes("Permission denied") ? "refused" : `exit ${result.code}`;
}

async function probe(host: string): Promise<Facts> {
  const facts: Facts = {};
  for (const line of (await sshOk(host, "bash -s", PROBE)).split("\n")) {
    const separator = line.indexOf("=");
    if (separator > 0) facts[line.slice(0, separator)] = line.slice(separator + 1);
  }
  return facts;
}

async function offeredLoginMethods(host: string): Promise<string> {
  const result = await run("ssh", [
    ...SSH_OPTIONS,
    "-o",
    "PubkeyAuthentication=no",
    "-o",
    "PreferredAuthentications=password,keyboard-interactive",
    host,
    "true",
  ]);
  const denied = /Permission denied \(([^)]*)\)/u.exec(result.stderr)?.[1];
  return denied ?? `exit ${result.code}: ${result.stderr.trim().split("\n").at(-1) ?? ""}`;
}

async function waitForBoot(host: string, lastBootId: string): Promise<string> {
  const deadline = Date.now() + WAIT_DEADLINE_MS;
  while (Date.now() < deadline) {
    const result = await ssh(host, "cat /proc/sys/kernel/random/boot_id");
    const bootId = result.stdout.trim();
    if (result.code === 0 && bootId && bootId !== lastBootId) return bootId;
    await delay(4000);
  }
  throw new Error("The server did not start again.");
}

async function waitForServer(host: string, server: string): Promise<void> {
  const deadline = Date.now() + WAIT_DEADLINE_MS;
  const command = `runuser -u "$(</opt/OpenBot/hosted/service-user)" -- openbot status 2>/dev/null | sed -n 's/^Server: //p'`;
  while (Date.now() < deadline) {
    const result = await ssh(host, command);
    if (result.code === 0 && result.stdout.trim() === server) return;
    await delay(4000);
  }
  logger.warn("The server state did not come back.", { expected: server });
}

async function sshOk(host: string, command: string, input?: string): Promise<string> {
  const result = await ssh(host, command, input);
  if (result.code !== 0)
    throw new Error(`A command on the server failed (${result.code}): ${result.stderr.slice(-500)}`);
  return result.stdout;
}

function ssh(
  host: string,
  command: string,
  input?: string,
  onStderr?: (stderr: string) => void,
): Promise<CommandResult> {
  return run("ssh", [...SSH_OPTIONS, host, command], input, onStderr);
}

function run(
  file: string,
  args: string[],
  input?: string,
  onStderr?: (stderr: string) => void,
): Promise<CommandResult> {
  return new Promise((resolveRun, rejectRun) => {
    const child = spawn(file, args, { stdio: ["pipe", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    const deadline = setTimeout(() => child.kill("SIGKILL"), COMMAND_DEADLINE_MS);
    child.stdout.setEncoding("utf8").on("data", (chunk: string) => {
      stdout += chunk;
    });
    child.stderr.setEncoding("utf8").on("data", (chunk: string) => {
      stderr += chunk;
      onStderr?.(stderr);
    });
    child.on("error", rejectRun);
    child.on("close", (code) => {
      clearTimeout(deadline);
      resolveRun({ code, stdout, stderr });
    });
    child.stdin.end(input ?? "");
  });
}

function parseOptions(argv: string[]): Options {
  const values = new Map(
    argv.map((argument) => {
      const match = /^--([a-z-]+)=(.*)$/u.exec(argument);
      if (!match) throw new Error(`Unknown argument: ${argument}`);
      return [match[1], match[2]] as const;
    }),
  );
  const host = values.get("host") ?? "";
  if (!/^[a-z_][a-z0-9_-]*@[A-Za-z0-9.:-]+$/u.test(host)) throw new Error("Pass --host=root@<address>.");
  const restart = values.get("restart") ?? "no";
  if (restart !== "yes" && restart !== "no") throw new Error("--restart must be yes or no.");
  return { host, restart: restart === "yes" };
}

await main();
