import { type ChildProcess, spawn } from "node:child_process";
import { Socket } from "node:net";
import type { Writable } from "node:stream";
import type { RunningProcess } from "./process-launch";

export const PROVIDER_PROCESS_GROUP = process.platform !== "win32";

const GROUP_KILL_GRACE_MS = 2_000;

function signalProcessGroup(leader: number, signal: NodeJS.Signals): boolean {
  try {
    process.kill(-leader, signal);
    return true;
  } catch {
    return false;
  }
}

const processGroupLeaders = new WeakSet<RunningProcess>();

export function isProcessGroupLeader(child: RunningProcess): boolean {
  return processGroupLeaders.has(child);
}

export function endProcessGroupOnExit(child: ChildProcess): void {
  const leader = child.pid;
  if (!PROVIDER_PROCESS_GROUP || leader === undefined) return;
  processGroupLeaders.add(child);
  const forget = endGroupOnQuit(leader);
  child.once("exit", () => {
    if (!signalProcessGroup(leader, "SIGTERM")) {
      forget();
      return;
    }
    setTimeout(() => {
      signalProcessGroup(leader, "SIGKILL");
      forget();
    }, GROUP_KILL_GRACE_MS).unref();
  });
}

const groupsToEndOnQuit = new Set<number>();

function endGroupsOnQuit(): void {
  for (const leader of groupsToEndOnQuit) signalProcessGroup(leader, "SIGKILL");
}

function endGroupOnQuit(leader: number): () => void {
  if (groupsToEndOnQuit.size === 0) process.once("exit", endGroupsOnQuit);
  groupsToEndOnQuit.add(leader);
  watchGroupAfterCrash(leader);
  return () => {
    if (!groupsToEndOnQuit.delete(leader)) return;
    crashWatcherInput?.write(`-${leader}\n`);
    if (groupsToEndOnQuit.size > 0) return;
    process.off("exit", endGroupsOnQuit);
  };
}

const CRASH_KILL_GRACE_SECONDS = 5;

const CRASH_WATCH_SCRIPT = [
  "set -f",
  "started() {",
  "  if [ -r \"/proc/$1/stat\" ]; then sed 's/.*) //' \"/proc/$1/stat\" 2>/dev/null | cut -d ' ' -f 20",
  "  else ps -o lstart= -p \"$1\" 2>/dev/null | tr -d ' '; fi",
  "}",
  "owned() {",
  '  if [ "$(ps -o ppid= -p "$1" 2>/dev/null | tr -d \' \')" = "$PPID" ]; then started "$1"; else echo foreign; fi',
  "}",
  "tracked=''",
  "while IFS= read -r line; do",
  `  id=\${line#?}`,
  "  case $id in ''|*[!0-9]*) continue ;; esac",
  "  case $line in",
  '    +*) tracked="$tracked $id:$(owned "$id")" ;;',
  `    -*) kept=""; for entry in $tracked; do [ "\${entry%%:*}" = "$id" ] || kept="$kept $entry"; done; tracked=$kept ;;`,
  "  esac",
  "done",
  "groups=''",
  "for entry in $tracked; do",
  `  id=\${entry%%:*}`,
  '  now=$(started "$id")',
  `  [ -z "$now" ] || [ "$now" = "\${entry#*:}" ] || continue`,
  '  groups="$groups $id"',
  "done",
  '[ -n "$groups" ] || exit 0',
  "members() {",
  '  ps -A -o pgid= -o pid= -o stat= -o lstart= | awk -v groups="$groups" \'BEGIN { n = split(groups, list, " "); for (i = 1; i <= n; i++) wanted[list[i]] = 1 } ($1 in wanted) && $3 !~ /^Z/ { $3 = ""; $1 = $1; print }\'',
  "}",
  "before=$(members)",
  '[ -n "$before" ] || exit 0',
  'for id in $groups; do kill -s TERM -- "-$id" 2>/dev/null; done',
  'sleep "$1"',
  'members | BEFORE="$before" awk \'BEGIN { n = split(ENVIRON["BEFORE"], lines, "\\n"); for (i = 1; i <= n; i++) seen[lines[i]] = 1 } ($0 in seen) { print $1 }\' | sort -u | while read -r id; do kill -s KILL -- "-$id" 2>/dev/null; done',
].join("\n");

let crashWatcherInput: Writable | null = null;

function startCrashWatcher(): Writable | null {
  try {
    const watcher = spawn(
      "/bin/sh",
      ["-c", CRASH_WATCH_SCRIPT, "openbot-group-watch", String(CRASH_KILL_GRACE_SECONDS)],
      {
        detached: true,
        stdio: ["pipe", "ignore", "ignore"],
        env: { PATH: "/usr/bin:/bin:/usr/sbin:/sbin", LC_ALL: "C" },
      },
    );
    const input = watcher.stdin;
    const stopped = () => {
      if (crashWatcherInput === input) crashWatcherInput = null;
    };
    watcher.once("error", stopped);
    watcher.once("exit", stopped);
    input.on("error", stopped);
    watcher.unref();
    if (input instanceof Socket) input.unref();
    return input;
  } catch {
    return null;
  }
}

function watchGroupAfterCrash(leader: number): void {
  if (!PROVIDER_PROCESS_GROUP) return;
  if (crashWatcherInput) {
    crashWatcherInput.write(`+${leader}\n`);
    return;
  }
  crashWatcherInput = startCrashWatcher();
  for (const tracked of groupsToEndOnQuit) crashWatcherInput?.write(`+${tracked}\n`);
}

type GroupReadFailure = Error & { code?: string | number | null; killed?: boolean; signal?: NodeJS.Signals | null };

export function readProcessGroupOutput(
  file: string,
  args: readonly string[],
  options: { env: NodeJS.ProcessEnv; timeout: number; maxBuffer: number; signal: AbortSignal; cwd?: string },
): Promise<{ stdout: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(file, [...args], {
      env: options.env,
      detached: true,
      ...(options.cwd === undefined ? {} : { cwd: options.cwd }),
    });
    const leader = child.pid;
    if (leader === undefined) {
      child.once("error", reject);
      return;
    }
    const forget = endGroupOnQuit(leader);
    const chunks: Buffer[] = [];
    let size = 0;
    let failure: GroupReadFailure | null = null;
    let ending = false;
    let settled = false;
    const endGroup = () => {
      if (ending) return;
      ending = true;
      if (!signalProcessGroup(leader, "SIGTERM")) return forget();
      setTimeout(() => {
        signalProcessGroup(leader, "SIGKILL");
        forget();
      }, GROUP_KILL_GRACE_MS).unref();
    };
    const stop = (error: GroupReadFailure) => {
      failure ??= error;
      child.stdout.destroy();
      child.stderr.destroy();
      endGroup();
    };
    const timer = setTimeout(
      () => stop(Object.assign(new Error(`Command timed out: ${file}`), { killed: true, signal: "SIGTERM" as const })),
      options.timeout,
    );
    const abort = () => stop(Object.assign(new Error("The operation was aborted"), { name: "AbortError" }));
    const settle = (error: GroupReadFailure | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      options.signal.removeEventListener("abort", abort);
      if (error) reject(error);
      else resolve({ stdout: Buffer.concat(chunks).toString("utf8") });
    };
    if (options.signal.aborted) abort();
    else options.signal.addEventListener("abort", abort, { once: true });
    child.stdout.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size <= options.maxBuffer) chunks.push(chunk);
      else stop(Object.assign(new RangeError("stdout maxBuffer length exceeded"), { killed: true }));
    });
    child.stderr.resume();
    child.once("exit", endGroup);
    child.once("error", (error) => {
      stop(error);
      settle(error);
    });
    child.once("close", (code, signal) => {
      if (failure) return settle(failure);
      if (code === 0) return settle(null);
      settle(Object.assign(new Error(`Command failed: ${file}`), { code, signal, killed: false }));
    });
  });
}
