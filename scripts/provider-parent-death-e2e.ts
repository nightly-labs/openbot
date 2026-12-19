import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { Schema } from "effect";

const OUT = resolve(import.meta.dirname, "../.openbot-build/provider-parent-death-e2e");
const HELPER = resolve(import.meta.dirname, "../src/backend/provider-process-group.ts");
const GONE_DEADLINE_MS = 10_000;
const MISSING_COMMAND = "openbot-parent-death-missing-command";

type HostMode = "helper" | "plain" | "exit" | "missing" | "interpreter";

const HOST = `
import { spawn } from "node:child_process";
import { endProcessGroupOnExit, withParentDeathSignal } from ${JSON.stringify(HELPER)};
const mode = process.argv[2];
const command = mode === "missing" ? ${JSON.stringify(MISSING_COMMAND)} : mode === "interpreter" ? process.argv[3] : "sleep";
const launch = mode === "plain" ? { command: "sleep", args: ["300"] } : withParentDeathSignal(command, ["300"], { env: process.env });
const child = spawn(launch.command, launch.args, { stdio: ["pipe", "pipe", "pipe"], detached: true });
endProcessGroupOnExit(child);
const report = (entry) => process.stdout.write(JSON.stringify(entry) + "\\n");
child.once("error", (error) => {
  report({ kind: "error", code: error.code, syscall: error.syscall, launcher: launch.command });
  process.exit(0);
});
child.once("spawn", () => {
  report({ kind: "spawned", pid: child.pid, launcher: launch.command });
  if (mode === "exit") setTimeout(() => process.exit(0), 100);
});
setInterval(() => {}, 1_000);
`;

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    const state = readFileSync(`/proc/${pid}/stat`, "utf8").split(") ")[1]?.split(" ")[0];
    return state !== "Z";
  } catch {
    return false;
  }
}

function processDetails(pid: number): { comm: string; pgid: number } {
  try {
    const stat = readFileSync(`/proc/${pid}/stat`, "utf8");
    const fields = stat.slice(stat.lastIndexOf(")") + 2).split(" ");
    return { comm: readFileSync(`/proc/${pid}/comm`, "utf8").trim(), pgid: Number(fields[2]) };
  } catch {
    return { comm: "", pgid: -1 };
  }
}

async function waitForCommand(pid: number, comm: string): Promise<{ comm: string; pgid: number }> {
  const deadline = Date.now() + GONE_DEADLINE_MS;
  let details = processDetails(pid);
  while (details.comm !== comm && details.pgid !== -1 && Date.now() < deadline) {
    await new Promise((done) => setTimeout(done, 20));
    details = processDetails(pid);
  }
  return details;
}

async function waitUntilGone(pid: number): Promise<boolean> {
  const deadline = Date.now() + GONE_DEADLINE_MS;
  while (Date.now() < deadline) {
    if (!alive(pid)) return true;
    await new Promise((done) => setTimeout(done, 50));
  }
  return !alive(pid);
}

const decodeHostLine = Schema.decodeUnknownSync(
  Schema.fromJsonString(
    Schema.Struct({
      kind: Schema.Literals(["spawned", "error"]),
      launcher: Schema.String,
      pid: Schema.optional(Schema.Number),
      code: Schema.optional(Schema.String),
      syscall: Schema.optional(Schema.String),
    }),
  ),
);

async function runHost(hostFile: string, mode: HostMode, command?: string) {
  const host = spawn(process.execPath, [hostFile, mode, ...(command ? [command] : [])], {
    stdio: ["ignore", "pipe", "inherit"],
  });
  const first = await new Promise<ReturnType<typeof decodeHostLine>>((done, fail) => {
    host.once("exit", (code) => fail(new Error(`The ${mode} host exited with ${code} before it reported.`)));
    createInterface({ input: host.stdout }).once("line", (line) => done(decodeHostLine(line)));
  });
  return { host, first };
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  if (process.platform !== "linux") {
    writeFileSync(join(OUT, "report.json"), JSON.stringify({ skipped: `platform ${process.platform}` }, null, 2));
    process.stdout.write(`Skipped: the parent-death signal is Linux only (${process.platform}).\n`);
    return;
  }
  const root = await mkdtemp(join(tmpdir(), "openbot-parent-death-"));
  const hostFile = join(root, "host.ts");
  await writeFile(hostFile, HOST);
  const brokenScript = join(root, "provider-with-missing-interpreter");
  await writeFile(brokenScript, "#!/openbot-missing-interpreter/node\n", { mode: 0o755 });
  const leftovers: number[] = [];
  try {
    const killed = await runHost(hostFile, "helper");
    const killedPid = Number(killed.first.pid);
    leftovers.push(killedPid);
    const details = await waitForCommand(killedPid, "sleep");
    killed.host.kill("SIGKILL");
    const killedGone = await waitUntilGone(killedPid);

    const plain = await runHost(hostFile, "plain");
    const plainPid = Number(plain.first.pid);
    leftovers.push(plainPid);
    plain.host.kill("SIGKILL");
    await new Promise((done) => plain.host.once("exit", done));
    const plainSurvived = alive(plainPid);

    const exited = await runHost(hostFile, "exit");
    const exitedPid = Number(exited.first.pid);
    leftovers.push(exitedPid);
    const exitedGone = await waitUntilGone(exitedPid);

    const missing = await runHost(hostFile, "missing");
    missing.host.kill("SIGKILL");

    const interpreter = await runHost(hostFile, "interpreter", brokenScript);
    interpreter.host.kill("SIGKILL");

    const checks = {
      launcherUsed: killed.first.launcher.endsWith("/setpriv"),
      samePidRunsTheCommand: details.comm === "sleep" && details.pgid === killedPid,
      stopsWhenHostIsKilled: killedGone,
      plainSpawnSurvivesHostKill: plainSurvived,
      normalExitStillEndsGroup: exitedGone,
      missingCommandKeepsSpawnError:
        missing.first.kind === "error" &&
        missing.first.code === "ENOENT" &&
        missing.first.syscall === `spawn ${MISSING_COMMAND}` &&
        missing.first.launcher === MISSING_COMMAND,
      missingInterpreterKeepsSpawnError:
        interpreter.first.kind === "error" &&
        interpreter.first.code === "ENOENT" &&
        interpreter.first.launcher === brokenScript,
    };
    const report = { checks, details, killed: killed.first, missing: missing.first, interpreter: interpreter.first };
    writeFileSync(join(OUT, "report.json"), JSON.stringify(report, null, 2));
    const failed = Object.entries(checks).filter(([, passed]) => !passed);
    if (failed.length > 0) throw new Error(`Failed checks: ${failed.map(([name]) => name).join(", ")}`);
    process.stdout.write("Provider parent-death E2E passed.\n");
  } finally {
    for (const pid of leftovers) if (alive(pid)) process.kill(pid, "SIGKILL");
    await rm(root, { recursive: true, force: true });
  }
}

await main();
