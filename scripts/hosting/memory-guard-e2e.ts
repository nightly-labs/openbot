import { spawn } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { createOpenBotLogger } from "@openbot/logging";

const NAME = "memory-guard-e2e";
const logger = createOpenBotLogger(NAME);
const HOSTING = import.meta.dirname;
const REPORT_DIRECTORY = join(process.cwd(), ".openbot-build", NAME);
const REMOTE = `/tmp/openbot-${NAME}`;
const LEAK_DIRECTORY = `/usr/local/lib/openbot-${NAME}`;
const LEAK_PROGRAM = `${LEAK_DIRECTORY}/leak.py`;
const GROWN_MB = 1024;
const UNIT = `openbot-${NAME}.service`;
const GUARD_CONFIG = "/etc/systemd/oomd.conf.d/50-openbot.conf";
const SSH_OPTIONS = [
  "-o",
  "BatchMode=yes",
  "-o",
  "ConnectTimeout=8",
  "-o",
  "ServerAliveInterval=15",
  "-o",
  "ControlMaster=auto",
  "-o",
  `ControlPath=/tmp/openbot-${NAME}-${process.pid}`,
  "-o",
  "ControlPersist=120",
];
const COMMAND_DEADLINE_MS = 600_000;
const LEAK_DEADLINE_MS = 900_000;
const RESTART_DEADLINE_MS = 60_000;
const POLL_MS = 2_000;
const RESPONSIVE_MS = 10_000;
const GUARDED_SETTINGS = /^(MemoryMax|OOMScoreAdjust|OOMPolicy|ManagedOOM[A-Za-z]*)=/u;

const LEAK = `import os, subprocess, sys, time
child = """
import os, time
open("/proc/self/oom_score_adj", "w").write("500")
block = bytearray((os.urandom(1536) + bytes(2560)) * (120 * 256))
while True:
    bytes(block[::4096])
    time.sleep(1)
"""
agents = []
held = []
last_touch = 0.0
while True:
    agents = [agent for agent in agents if agent.poll() is None]
    while len(agents) < 8:
        agents.append(subprocess.Popen([sys.executable, "-c", child]))
    held.append(bytearray((os.urandom(1536) + bytes(2560)) * (16 * 256)))
    if time.time() - last_touch > 5:
        for block in held:
            bytes(block[::4096])
        last_touch = time.time()
    time.sleep(0.5)
`;

interface Check {
  name: string;
  expected: string;
  actual: string;
  pass: boolean;
}

interface CommandResult {
  code: number | null;
  stdout: string;
  stderr: string;
}

interface Options {
  host: string;
  fresh: boolean;
}

type Expect = (name: string, actual: string | undefined, expected: string) => void;

async function main(): Promise<void> {
  const options = parseOptions(process.argv.slice(2));
  const checks: Check[] = [];
  const expect: Expect = (name, actual, expected) => {
    checks.push({ name, expected, actual: actual ?? "", pass: actual === expected });
  };
  const guardConfig = await readFile(join(HOSTING, "openbot-oomd.conf"), "utf8");
  const serviceUnit = await readFile(join(HOSTING, "openbot.service"), "utf8");
  const guardedSettings = serviceUnit.split("\n").filter((line) => GUARDED_SETTINGS.test(line));
  let leak: LeakResult | undefined;
  let error: string | undefined;
  try {
    leak = await runSteps(options, expect, guardConfig, guardedSettings);
  } catch (cause) {
    error = cause instanceof Error ? cause.message : String(cause);
    await ssh(options.host, `rm -rf ${REMOTE}`).catch(() => undefined);
  }
  const failed = checks.filter((check) => !check.pass);
  await mkdir(REPORT_DIRECTORY, { recursive: true });
  const reportPath = join(REPORT_DIRECTORY, "report.json");
  const report = {
    host: options.host,
    fresh: options.fresh,
    at: new Date().toISOString(),
    guardedSettings,
    leak,
    error,
    failed: failed.length,
    checks,
  };
  await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  for (const check of failed) logger.error("A check failed.", { ...check });
  if (error) logger.error("The test stopped.", { error });
  logger.info("Wrote the memory guard report.", { reportPath, checks: checks.length, failed: failed.length });
  if (failed.length > 0 || error) process.exitCode = 1;
}

async function runSteps(
  options: Options,
  expect: Expect,
  guardConfig: string,
  guardedSettings: readonly string[],
): Promise<LeakResult | undefined> {
  const installed = await ssh(options.host, "test -e /opt/OpenBot && echo yes || echo no");
  if (installed.stdout.trim() !== "no") {
    throw new Error("The host has OpenBot installed. Run this test only on a test machine.");
  }
  await upload(options.host, "openbot-hosted-update", await readFile(join(HOSTING, "openbot-hosted-update"), "utf8"));
  await upload(options.host, "openbot-oomd.conf", guardConfig);
  await upload(options.host, "leak.py", LEAK);

  if (options.fresh) {
    await sshOk(
      options.host,
      `apt-get -o DPkg::Lock::Timeout=600 purge -y systemd-oomd >/dev/null && rm -f ${GUARD_CONFIG}`,
    );
    expect("fresh: systemd-oomd is not installed", await packageState(options.host), "missing");
  }

  const first = await installGuard(options.host);
  expect("install: exit code", String(first.code), "0");
  expect("install: systemd-oomd is installed", await packageState(options.host), "installed");
  expect(
    "install: the guard configuration is the release file",
    await remoteFile(options.host, GUARD_CONFIG),
    guardConfig,
  );
  expect("install: systemd-oomd is active", await active(options.host, "systemd-oomd.service"), "active");
  expect("install: systemd-oomd has its bus name", await busName(options.host), "acquired");
  if (first.code !== 0) {
    await ssh(options.host, `rm -rf ${REMOTE}`);
    return undefined;
  }

  const started = await oomdStart(options.host);
  const second = await installGuard(options.host);
  expect("second install: exit code", String(second.code), "0");
  expect("second install: systemd-oomd is not restarted", await oomdStart(options.host), started);

  const leak = await runLeak(options.host, guardedSettings);
  expect("leak: the unit grows past 1 GB", String(leak.peakMb > GROWN_MB), "true");
  expect("leak: systemd-oomd stops the unit", String(leak.oomdKills > 0), "true");
  expect("leak: the unit starts again", String(leak.restarts > 0), "true");
  expect("leak: the kernel OOM killer does not act", String(leak.kernelKills), "0");
  expect("leak: SSH stays responsive", String(leak.slowestSshMs < RESPONSIVE_MS), "true");
  return leak;
}

async function installGuard(host: string): Promise<CommandResult> {
  const result = await ssh(
    host,
    `set -euo pipefail; source ${REMOTE}/openbot-hosted-update; set +e; install_memory_guard ${REMOTE}`,
  );
  if (result.code !== 0) logger.error("The guard install failed.", { stderr: result.stderr.slice(-2000) });
  return result;
}

interface LeakResult {
  seconds: number;
  oomdKills: number;
  kernelKills: number;
  restarts: number;
  slowestSshMs: number;
  peakMb: number;
}

async function runLeak(host: string, guardedSettings: readonly string[]): Promise<LeakResult> {
  const unit = [
    "[Service]",
    "Type=simple",
    "DynamicUser=yes",
    `ExecStart=/usr/bin/python3 -u ${LEAK_PROGRAM}`,
    "Restart=always",
    "RestartSec=10",
    ...guardedSettings,
    "",
  ].join("\n");
  const since = (await sshOk(host, "date +%s")).trim();
  await upload(host, UNIT, unit);
  await sshOk(
    host,
    `install -D -m 0644 ${REMOTE}/leak.py ${LEAK_PROGRAM} && install -m 0644 ${REMOTE}/${UNIT} /etc/systemd/system/${UNIT} && systemctl daemon-reload`,
  );
  const start = Date.now();
  let slowestSshMs = 0;
  let oomdKills = 0;
  let restarts = 0;
  let peakMb = 0;
  try {
    await sshOk(host, `systemctl start ${UNIT}`);
    while (Date.now() - start < LEAK_DEADLINE_MS) {
      await delay(POLL_MS);
      const asked = Date.now();
      const sample = await ssh(
        host,
        `systemctl show ${UNIT} -p MemoryCurrent --value; journalctl -u systemd-oomd.service --since @${since} -o cat | grep -c "Killed .*${UNIT}" || true`,
      );
      slowestSshMs = Math.max(slowestSshMs, Date.now() - asked);
      const [memory = "", kills = ""] = sample.stdout.trim().split("\n");
      peakMb = Math.max(peakMb, Math.round((Number(memory) || 0) / 1_048_576));
      oomdKills = Number(kills) || 0;
      if (oomdKills > 0) break;
    }
    if (oomdKills > 0) restarts = await waitForRestart(host);
  } finally {
    await ssh(
      host,
      `systemctl stop ${UNIT}; rm -f /etc/systemd/system/${UNIT}; rm -rf ${LEAK_DIRECTORY}; systemctl daemon-reload`,
    );
  }
  const kernelKills = await sshOk(
    host,
    `journalctl -k --since @${since} -o cat | grep -c "Out of memory: Killed" || true`,
  );
  await ssh(host, `rm -rf ${REMOTE}`);
  return {
    seconds: Math.round((Date.now() - start) / 1000),
    oomdKills,
    kernelKills: Number(kernelKills.trim()) || 0,
    restarts,
    slowestSshMs,
    peakMb,
  };
}

async function waitForRestart(host: string): Promise<number> {
  const start = Date.now();
  while (Date.now() - start < RESTART_DEADLINE_MS) {
    const restarts = Number((await sshOk(host, `systemctl show ${UNIT} -p NRestarts --value`)).trim()) || 0;
    if (restarts > 0) return restarts;
    await delay(POLL_MS);
  }
  return 0;
}

async function packageState(host: string): Promise<"installed" | "missing"> {
  const state = await ssh(
    host,
    "dpkg -s systemd-oomd 2>/dev/null | grep -qx 'Status: install ok installed' && echo installed",
  );
  return state.stdout.trim() === "installed" ? "installed" : "missing";
}

async function remoteFile(host: string, path: string): Promise<string> {
  return (await ssh(host, `cat ${path}`)).stdout;
}

async function active(host: string, unit: string): Promise<string> {
  return (await ssh(host, `systemctl is-active ${unit}`)).stdout.trim();
}

async function busName(host: string): Promise<"acquired" | "missing"> {
  const result = await ssh(host, "busctl --timeout=5 status org.freedesktop.oom1 >/dev/null");
  return result.code === 0 ? "acquired" : "missing";
}

async function oomdStart(host: string): Promise<string> {
  return (await sshOk(host, "systemctl show systemd-oomd.service -p ActiveEnterTimestampMonotonic --value")).trim();
}

async function upload(host: string, name: string, content: string): Promise<void> {
  const result = await ssh(host, `install -d -m 0700 ${REMOTE} && cat >${REMOTE}/${name}`, content);
  if (result.code !== 0) throw new Error(`The upload of ${name} failed: ${result.stderr.slice(-500)}`);
}

async function sshOk(host: string, script: string): Promise<string> {
  const result = await ssh(host, script);
  if (result.code !== 0) throw new Error(`A remote command failed: ${result.stderr.slice(-500)}`);
  return result.stdout;
}

function ssh(host: string, script: string, input = ""): Promise<CommandResult> {
  return new Promise((resolve, reject) => {
    const child = spawn("ssh", [...SSH_OPTIONS, host, "bash", "-c", shellQuote(script)], {
      stdio: ["pipe", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => child.kill("SIGTERM"), COMMAND_DEADLINE_MS);
    child.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString();
    });
    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString();
    });
    child.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ code, stdout, stderr });
    });
    child.stdin.end(input);
  });
}

function shellQuote(value: string): string {
  return `'${value.replaceAll("'", "'\\''")}'`;
}

function parseOptions(args: readonly string[]): Options {
  const host = args.find((arg) => !arg.startsWith("--"));
  if (!host || !/^root@[A-Za-z0-9.:-]+$/u.test(host)) {
    throw new Error("usage: bun scripts/hosting/memory-guard-e2e.ts root@<test machine> [--fresh]");
  }
  return { host, fresh: args.includes("--fresh") };
}

await main();
