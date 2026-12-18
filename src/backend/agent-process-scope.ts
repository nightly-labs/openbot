import { type ChildProcess, execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import { type FSWatcher, readFileSync, watch } from "node:fs";
import { promisify } from "node:util";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import { Effect, Fiber, Schedule, Schema } from "effect";

const logger = createOpenBotLogger("agent-process-scope");
const execFileAsync = promisify(execFile);

const USER_MANAGER_CGROUP = /^0::(\/.*\/user@\d+\.service)\//mu;
const OOM_KILLS = /^oom_kill (\d+)$/mu;
const AGENT_SCOPE_SLICE = "app.slice";
const SCOPE_START_TIMEOUT_MS = 5_000;
const SCOPE_WATCH_TRIES = 40;
const SCOPE_WATCH_INTERVAL = "50 millis";
const OOM_EXIT_WINDOW_MS = 10_000;

class AgentScopeStartFailed extends Schema.TaggedError<AgentScopeStartFailed>()("AgentScopeStartFailed", {
  cause: Schema.Defect(),
}) {}

class AgentScopeWatchFailed extends Schema.TaggedError<AgentScopeWatchFailed>()("AgentScopeWatchFailed", {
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
  const oomKills = scopeOomKills(`/sys/fs/cgroup${manager}/${AGENT_SCOPE_SLICE}/${unit}/memory.events`);
  const placing = Effect.runFork(
    startAgentScope(pid, unit).pipe(Effect.flatMap((started) => (started ? oomKills.watch : Effect.void))),
  );
  child.once("exit", (_code, signal) => {
    Effect.runFork(Fiber.interrupt(placing));
    if (signal === "SIGKILL" && oomKills.roseJustNow()) shortageAt = Date.now();
    oomKills.close();
  });
}

export function agentScopeLowMemoryStopText(provider: string): string | null {
  const at = shortageAt;
  shortageAt = null;
  if (at === null || Date.now() - at > OOM_EXIT_WINDOW_MS) return null;
  return sourceText("error.provider.lowMemoryStoppedComputer", { provider });
}

const startAgentScope = Effect.fn("AgentProcessScope.start")(function* (pid: number, unit: string) {
  return yield* Effect.tryPromise({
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
    Effect.as(true),
    Effect.catch((error) =>
      Effect.sync(() => {
        stopUsingScopesAfter(pid, error);
        return false;
      }),
    ),
  );
});

function stopUsingScopesAfter(pid: number, error: AgentScopeStartFailed): void {
  const timedOut = isDynamicRecord(error.cause) && error.cause.killed === true;
  if (userManagerCgroup === null || timedOut || !isRunning(pid)) return;
  userManagerCgroup = null;
  logger.info(
    "Agent processes stay in the OpenBot scope: systemd did not start a scope for them.",
    toLogValue(error.cause),
  );
}

function scopeOomKills(events: string) {
  let seen = 0;
  let seenAt: number | null = null;
  let watcher: FSWatcher | null = null;
  const look = () => {
    const kills = readOomKills(events);
    if (kills === null || kills <= seen) return;
    seen = kills;
    seenAt = Date.now();
  };
  const watchEvents = Effect.try({
    try: () => watch(events, look),
    catch: (cause) => new AgentScopeWatchFailed({ cause }),
  }).pipe(
    Effect.retry({ times: SCOPE_WATCH_TRIES, schedule: Schedule.spaced(SCOPE_WATCH_INTERVAL) }),
    Effect.flatMap((opened) =>
      Effect.sync(() => {
        watcher = opened;
        opened.on("error", () => opened.close());
        look();
      }),
    ),
    Effect.catch(() => Effect.void),
  );
  return {
    watch: watchEvents,
    roseJustNow: () => {
      look();
      return seenAt !== null && Date.now() - seenAt <= OOM_EXIT_WINDOW_MS;
    },
    close: () => watcher?.close(),
  };
}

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
