import assert from "node:assert/strict";
import { type ChildProcessWithoutNullStreams, execFileSync, spawn } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { agentScopeLowMemoryStopText, useAgentProcessScopes } from "../src/backend/agent-process-scope";
import { endProcessGroupOnExit } from "../src/backend/provider-process-group";

const OUT = resolve(import.meta.dirname, "../.openbot-build/agent-process-scope-e2e");
const SCOPE_MEMORY_MAX = "256M";
const WAIT_MS = 20_000;

const PROVIDER_STUB = `
const { spawn } = require("node:child_process");
const hog = "const kept = []; for (;;) kept.push(Buffer.alloc(32 * 1024 * 1024, 1));";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (line) => {
  if (line.startsWith("hog")) {
    const child = spawn(process.execPath, ["-e", hog], { stdio: "ignore" });
    child.on("exit", (code, signal) => process.stdout.write(JSON.stringify({ hogExit: { code, signal } }) + "\\n"));
  }
  if (line.startsWith("self")) eval(hog);
});
process.stdout.write("ready\\n");
`;

interface Report {
  platform: NodeJS.Platform;
  skipped: string | null;
  commandKilled?: { scope: string; hogSignal: string | null; providerAlive: boolean; scopeOomKills: number };
  plainKill?: { scope: string; stopText: string | null };
  providerKilled?: { scope: string; signal: string | null; stopText: string | null };
  runnerAlive?: boolean;
  passed: boolean;
}

const report: Report = { platform: process.platform, skipped: null, passed: false };

function userScopesWithOomPolicy(): string | null {
  if (process.platform !== "linux") return "not Linux";
  const own = execFileSync("cat", ["/proc/self/cgroup"], { encoding: "utf8" });
  if (!/\/user@\d+\.service\//u.test(own)) return "this process does not run under a systemd user manager";
  try {
    execFileSync(
      "systemd-run",
      ["--user", "--scope", "--quiet", "--collect", "--property=OOMPolicy=continue", "--", "true"],
      { stdio: "pipe" },
    );
    return null;
  } catch (error) {
    return `the user manager does not take OOMPolicy on a scope (systemd before 253): ${String(error).slice(0, 200)}`;
  }
}

async function waitFor<T>(what: string, read: () => Promise<T | null> | T | null): Promise<T> {
  const deadline = Date.now() + WAIT_MS;
  for (;;) {
    const value = await read();
    if (value !== null) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${what}.`);
    await new Promise((done) => setTimeout(done, 50));
  }
}

function startProvider(): ChildProcessWithoutNullStreams {
  const child = spawn(process.execPath, ["-e", PROVIDER_STUB], { stdio: ["pipe", "pipe", "pipe"], detached: true });
  endProcessGroupOnExit(child);
  child.stdout.setEncoding("utf8");
  return child;
}

async function scopeOf(child: ChildProcessWithoutNullStreams): Promise<string> {
  return waitFor("the provider to move into an agent scope", async () => {
    const line = (await readFile(`/proc/${child.pid}/cgroup`, "utf8")).trim();
    return /\/app\.slice\/openbot-agent-[^/]+\.scope$/u.test(line) ? line.slice(3) : null;
  });
}

function limitScope(cgroup: string): void {
  execFileSync("systemctl", [
    "--user",
    "set-property",
    "--runtime",
    basename(cgroup),
    `MemoryMax=${SCOPE_MEMORY_MAX}`,
    "MemorySwapMax=0",
  ]);
}

async function oomKills(cgroup: string): Promise<number> {
  const text = await readFile(`/sys/fs/cgroup${cgroup}/memory.events`, "utf8");
  return Number(/^oom_kill (\d+)$/mu.exec(text)?.[1] ?? "0");
}

function exited(child: ChildProcessWithoutNullStreams): Promise<NodeJS.Signals | null> {
  return new Promise((done) => child.once("exit", (_code, signal) => done(signal)));
}

try {
  report.skipped = userScopesWithOomPolicy();
  if (report.skipped === null) {
    useAgentProcessScopes();

    const provider = startProvider();
    await new Promise((done) => provider.stdout.once("data", done));
    const scope = await scopeOf(provider);
    limitScope(scope);
    const hogExit = new Promise<{ signal: string | null }>((done) =>
      provider.stdout.on("data", (chunk: string) => {
        const line = chunk.split("\n").find((entry) => entry.includes("hogExit"));
        if (line) done(JSON.parse(line).hogExit);
      }),
    );
    provider.stdin.write("hog\n");
    const hog = await hogExit;
    report.commandKilled = {
      scope,
      hogSignal: hog.signal,
      providerAlive: provider.exitCode === null && provider.signalCode === null,
      scopeOomKills: await oomKills(scope),
    };
    assert.equal(hog.signal, "SIGKILL", "the kernel stops the command that used too much memory");
    assert.ok(report.commandKilled.providerAlive, "the provider keeps running after its command is stopped");
    assert.ok(report.commandKilled.scopeOomKills >= 1, "the agent scope counts the OOM kill");
    const providerDone = exited(provider);
    provider.kill("SIGTERM");
    await providerDone;

    const plain = startProvider();
    const plainScope = await scopeOf(plain);
    const plainDone = exited(plain);
    plain.kill("SIGKILL");
    await plainDone;
    report.plainKill = { scope: plainScope, stopText: agentScopeLowMemoryStopText("OpenCode") };
    assert.equal(report.plainKill.stopText, null, "a SIGKILL that is not an OOM kill shows no memory text");

    const greedy = startProvider();
    const greedyScope = await scopeOf(greedy);
    limitScope(greedyScope);
    const greedyDone = exited(greedy);
    greedy.stdin.write("self\n");
    const signal = await greedyDone;
    report.providerKilled = { scope: greedyScope, signal, stopText: agentScopeLowMemoryStopText("OpenCode") };
    assert.equal(signal, "SIGKILL", "the kernel stops the provider that used too much memory");
    assert.ok(report.providerKilled.stopText?.includes("OpenCode"), "the chat text says that memory ran out");

    report.runnerAlive = true;
  }
  report.passed = true;
} finally {
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
}
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
