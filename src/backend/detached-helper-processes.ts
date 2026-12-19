import { execFile } from "node:child_process";
import { readdir, readFile, readlink } from "node:fs/promises";
import { basename } from "node:path";
import { promisify } from "node:util";
import { Duration, Effect } from "effect";

const execFileAsync = promisify(execFile);
const HELPER_STOP_GRACE = Duration.seconds(1);
const HELPER_OWN_EXIT_WAIT_MS = 500;
const HELPER_EXIT_POLL = Duration.millis(50);
const PROCESS_TABLE_TIMEOUT_MS = 2_000;
const MAC_PROCESS_ROW = /^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\S+)\s+(\w{3}\s+\w{3}\s+\d+\s+[\d:]{8}\s+\d{4})\s+(.+?)\s*$/u;

export type DetachedHelperMatch = (args: readonly string[]) => boolean;

export interface DetachedHelperProcess {
  readonly pid: number;
  readonly startedAt: string;
}

interface ProcessEntry {
  readonly pid: number;
  readonly ppid: number;
  readonly group: number;
  readonly zombie: boolean;
  readonly startedAt: string;
  readonly args: readonly string[] | null;
}

function linuxEntry(pid: number, stat: string): ProcessEntry | null {
  const fields = stat.slice(stat.lastIndexOf(")") + 2).split(" ");
  const [state, ppid, group] = fields;
  const startedAt = fields[19];
  if (!state || !ppid || !group || !startedAt) return null;
  return { pid, ppid: Number(ppid), group: Number(group), zombie: state === "Z", startedAt, args: null };
}

const readLinuxTable = Effect.tryPromise(() => readdir("/proc")).pipe(
  Effect.flatMap((names) =>
    Effect.forEach(
      names.filter((name) => /^\d+$/u.test(name)),
      (name) =>
        Effect.tryPromise((signal) => readFile(`/proc/${name}/stat`, { encoding: "utf8", signal })).pipe(
          Effect.map((stat) => linuxEntry(Number(name), stat)),
          Effect.orElseSucceed(() => null),
        ),
      { concurrency: 32 },
    ),
  ),
  Effect.map((entries) => entries.filter((entry): entry is ProcessEntry => entry !== null)),
);

const readMacTable = Effect.tryPromise((signal) =>
  execFileAsync("ps", ["-A", "-ww", "-o", "pid=,ppid=,pgid=,stat=,lstart=,command="], {
    encoding: "utf8",
    signal,
    timeout: PROCESS_TABLE_TIMEOUT_MS,
    maxBuffer: 16 * 1024 * 1024,
    env: { ...process.env, LC_ALL: "C" },
  }),
).pipe(
  Effect.map(({ stdout }) =>
    stdout.split("\n").flatMap((line): ProcessEntry[] => {
      const match = MAC_PROCESS_ROW.exec(line);
      if (!match) return [];
      const [, pid, ppid, group, state, startedAt, command] = match;
      if (!pid || !ppid || !group || !state || !startedAt || !command) return [];
      return [
        {
          pid: Number(pid),
          ppid: Number(ppid),
          group: Number(group),
          zombie: state.startsWith("Z"),
          startedAt,
          args: command.split(/\s+/u),
        },
      ];
    }),
  ),
);

const readProcessTable: Effect.Effect<readonly ProcessEntry[]> = (
  process.platform === "linux" ? readLinuxTable : process.platform === "darwin" ? readMacTable : Effect.succeed([])
).pipe(Effect.orElseSucceed(() => []));

function processArgs(entry: ProcessEntry): Effect.Effect<readonly string[]> {
  if (entry.args) return Effect.succeed(entry.args);
  return Effect.tryPromise((signal) => readFile(`/proc/${entry.pid}/cmdline`, { encoding: "utf8", signal })).pipe(
    Effect.map((cmdline) => cmdline.split("\0").filter(Boolean)),
    Effect.orElseSucceed(() => []),
  );
}

function processExecutable(entry: ProcessEntry): Effect.Effect<string | null> {
  if (entry.args) return Effect.succeed(entry.args[0] ? basename(entry.args[0]) : null);
  return Effect.tryPromise(() => readlink(`/proc/${entry.pid}/exe`)).pipe(Effect.orElseSucceed(() => null));
}

export const findDetachedHelpers = Effect.fn("DetachedHelpers.find")(function* (
  rootPid: number,
  matches: DetachedHelperMatch,
) {
  const table = yield* readProcessTable;
  const root = table.find((entry) => entry.pid === rootPid);
  if (!root) return [];
  const descendants: ProcessEntry[] = [];
  const parents = [rootPid];
  for (let index = 0; index < parents.length; index++) {
    for (const entry of table) {
      if (entry.ppid !== parents[index] || parents.includes(entry.pid)) continue;
      descendants.push(entry);
      parents.push(entry.pid);
    }
  }
  const leaders = descendants.filter(
    (entry) => !entry.zombie && entry.group === entry.pid && entry.group !== root.group,
  );
  const helpers: DetachedHelperProcess[] = [];
  for (const entry of leaders) {
    const parent = table.find((candidate) => candidate.pid === entry.ppid);
    if (!parent || !matches(yield* processArgs(entry))) continue;
    const executable = yield* processExecutable(entry);
    if (executable !== null && executable === (yield* processExecutable(parent)))
      helpers.push({ pid: entry.pid, startedAt: entry.startedAt });
  }
  return helpers;
});

const stillRunning = Effect.fn("DetachedHelpers.stillRunning")(function* (helpers: readonly DetachedHelperProcess[]) {
  const table = yield* readProcessTable;
  return helpers.filter((helper) =>
    table.some((entry) => entry.pid === helper.pid && entry.startedAt === helper.startedAt && !entry.zombie),
  );
});

const waitForOwnExit = Effect.fn("DetachedHelpers.waitForOwnExit")(function* (
  helpers: readonly DetachedHelperProcess[],
) {
  const deadline = Date.now() + HELPER_OWN_EXIT_WAIT_MS;
  let running = yield* stillRunning(helpers);
  while (running.length > 0 && Date.now() < deadline) {
    yield* Effect.sleep(HELPER_EXIT_POLL);
    running = yield* stillRunning(running);
  }
  return running;
});

function signalGroups(helpers: readonly DetachedHelperProcess[], signal: NodeJS.Signals): void {
  for (const helper of helpers) {
    try {
      process.kill(-helper.pid, signal);
    } catch {}
  }
}

export const endDetachedHelpers = Effect.fn("DetachedHelpers.end")(function* (
  helpers: readonly DetachedHelperProcess[],
) {
  if (helpers.length === 0) return 0;
  const running = yield* waitForOwnExit(helpers);
  if (running.length === 0) return 0;
  signalGroups(running, "SIGTERM");
  yield* Effect.sleep(HELPER_STOP_GRACE);
  signalGroups(yield* stillRunning(running), "SIGKILL");
  return running.length;
});
