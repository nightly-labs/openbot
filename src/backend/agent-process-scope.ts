import { type ChildProcess, execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { promisify } from "node:util";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import { Effect, Schema } from "effect";

const logger = createOpenBotLogger("agent-process-scope");
const execFileAsync = promisify(execFile);

const USER_MANAGER_CGROUP = /^0::(\/.*\/user@\d+\.service)\//mu;
const OOM_KILLS = /^oom_kill (\d+)$/mu;
const HOST_VM_STAT = "/proc/vmstat";
const AGENT_SCOPE_SLICE = "app.slice";
const SCOPE_START_TIMEOUT_MS = 5_000;
const SHORTAGE_WINDOW_MS = 60_000;

class AgentScopeStartFailed extends Schema.TaggedError<AgentScopeStartFailed>()("AgentScopeStartFailed", {
  cause: Schema.Defect(),
}) {}

let userManagerCgroup: string | null = null;
let shortageAt: number | null = null;

export function useAgentProcessScopes(): void {
  if (process.platform !== "linux") return;
  userManagerCgroup = USER_MANAGER_CGROUP.exec(readOptional("/proc/self/cgroup") ?? "")?.[1] ?? null;
}

export function placeInAgentProcessScope(child: ChildProcess): void {
  const pid = child.pid;
  const manager = userManagerCgroup;
  if (manager === null || pid === undefined) return;
  const unit = `openbot-agent-${pid}-${randomBytes(4).toString("hex")}.scope`;
  const scopeEvents = `/sys/fs/cgroup${manager}/${AGENT_SCOPE_SLICE}/${unit}/memory.events`;
  const hostKillsAtStart = readOomKills(HOST_VM_STAT);
  Effect.runFork(startAgentScope(pid, unit));
  child.once("exit", (_code, signal) => {
    if (signal !== "SIGKILL") return;
    const scopeKills = readOomKills(scopeEvents);
    const hostKills = readOomKills(HOST_VM_STAT);
    const killedForMemory =
      scopeKills !== null
        ? scopeKills > 0
        : hostKills !== null && hostKillsAtStart !== null && hostKills > hostKillsAtStart;
    if (killedForMemory) shortageAt = Date.now();
  });
}

export function agentScopeLowMemoryStopText(provider: string): string | null {
  if (shortageAt === null || Date.now() - shortageAt > SHORTAGE_WINDOW_MS) return null;
  return sourceText("error.provider.lowMemoryStoppedComputer", { provider });
}

const startAgentScope = Effect.fn("AgentProcessScope.start")(function* (pid: number, unit: string) {
  yield* Effect.tryPromise({
    try: (signal) =>
      execFileAsync(
        "busctl",
        [
          "--user",
          "call",
          "org.freedesktop.systemd1",
          "/org/freedesktop/systemd1",
          "org.freedesktop.systemd1.Manager",
          "StartTransientUnit",
          "ssa(sv)a(sa(sv))",
          unit,
          "fail",
          "4",
          "PIDs",
          "au",
          "1",
          String(pid),
          "Slice",
          "s",
          AGENT_SCOPE_SLICE,
          "OOMPolicy",
          "s",
          "continue",
          "CollectMode",
          "s",
          "inactive-or-failed",
          "0",
        ],
        { signal, timeout: SCOPE_START_TIMEOUT_MS },
      ),
    catch: (cause) => new AgentScopeStartFailed({ cause }),
  }).pipe(
    Effect.catch((error) =>
      Effect.sync(() => {
        if (userManagerCgroup === null || !isRunning(pid)) return;
        userManagerCgroup = null;
        logger.info(
          "Agent processes stay in the OpenBot scope: systemd did not start a scope for them.",
          toLogValue(error.cause),
        );
      }),
    ),
  );
});

function isRunning(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function readOomKills(file: string): number | null {
  const count = OOM_KILLS.exec(readOptional(file) ?? "")?.[1];
  return count === undefined ? null : Number(count);
}

function readOptional(file: string): string | null {
  try {
    return readFileSync(file, "utf8");
  } catch {
    return null;
  }
}
