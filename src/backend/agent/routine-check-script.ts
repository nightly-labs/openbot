import { execFile } from "node:child_process";
import { realpath } from "node:fs/promises";
import { extname, join, win32 } from "node:path";
import { type AgentSummary, isRoutineCheckScriptName, workspaceAccessEnforced } from "@openbot/contracts/ipc";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { createOpenBotLogger } from "@openbot/logging";
import { Effect } from "effect";
import { cliSpawnTarget } from "../cli";
import { isPathInside } from "../path-containment";
import {
  canConfineProcesses,
  confineSpawnTarget,
  customAgentStatePaths,
  type SpawnTarget,
} from "../process-confinement";
import { windowsPowerShellPathEnv } from "../windows-powershell-path";
import { workspaceExcludedFolders, workspaceWritableRoots } from "./workspace-sandbox";

export const ROUTINE_CHECK_SCRIPT_FOLDER = "scripts";
const ROUTINE_CHECK_SCRIPT_TIMEOUT_MS = 60_000;
const OUTPUT_LIMIT_BYTES = 64 * 1024;
const PASSED_ENVIRONMENT = [
  "PATH",
  "HOME",
  "USER",
  "LOGNAME",
  "LANG",
  "LC_ALL",
  "TMPDIR",
  "SHELL",
  "TZ",
  "SystemRoot",
  "windir",
  "USERPROFILE",
  "LOCALAPPDATA",
  "APPDATA",
  "TEMP",
  "TMP",
  "PATHEXT",
  "ComSpec",
];

const logger = createOpenBotLogger("routine-check-script");

type RoutineCheckScriptAgent = Pick<
  AgentSummary,
  "id" | "access" | "additionalFolders" | "excludedFolders" | "workspacePath"
>;

export interface RoutineCheckScriptRun {
  agent: RoutineCheckScriptAgent;
  sharedRoot: string;
  checkScript: string;
  routineId: string;
  scheduledFor: string;
}

type RoutineCheckScriptOutcome = "skip" | "wake";

function routineCheckScriptSaysSkip(stdout: string): boolean {
  const lastLine = stdout
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .at(-1);
  if (!lastLine) return false;
  try {
    return wakeAgentIsFalse(JSON.parse(lastLine));
  } catch {
    return false;
  }
}

function wakeAgentIsFalse(value: unknown): boolean {
  return isDynamicRecord(value) && value.wakeAgent === false;
}

const resolveScript = Effect.fn("routineCheckScript.resolve")(function* (workspacePath: string, checkScript: string) {
  if (!isRoutineCheckScriptName(checkScript)) return null;
  const folder = join(workspacePath, ROUTINE_CHECK_SCRIPT_FOLDER);
  const [realFolder, realScript] = yield* Effect.tryPromise(() =>
    Promise.all([realpath(folder), realpath(join(folder, checkScript))]),
  ).pipe(Effect.orElseSucceed(() => [null, null] as const));
  if (realFolder === null || realScript === null || !isPathInside(realFolder, realScript)) return null;
  return realScript;
});

function windowsPowerShell(environment: NodeJS.ProcessEnv): string {
  const systemRoot = environment.SystemRoot || environment.windir;
  const folder = systemRoot && /^[a-zA-Z]:[\\/]/u.test(systemRoot) ? systemRoot : "C:\\Windows";
  return win32.join(folder, "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
}

export function routineCheckScriptLaunch(
  script: string,
  environment: NodeJS.ProcessEnv = process.env,
  platform: NodeJS.Platform = process.platform,
): SpawnTarget {
  if (platform !== "win32" || extname(script).toLowerCase() !== ".ps1") return cliSpawnTarget(script, [], platform);
  return {
    command: windowsPowerShell(environment),
    args: ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", script],
    windowsVerbatimArguments: false,
  };
}

function spawnTarget(run: RoutineCheckScriptRun, script: string): SpawnTarget | null {
  const target = routineCheckScriptLaunch(script);
  if (!workspaceAccessEnforced(run.agent)) return target;
  if (!canConfineProcesses()) return null;
  try {
    return confineSpawnTarget(
      target,
      {
        writableRoots: workspaceWritableRoots(run.agent, run.sharedRoot),
        excludedFolders: workspaceExcludedFolders(run.agent),
      },
      customAgentStatePaths(),
    );
  } catch {
    return null;
  }
}

function scriptEnvironment(run: RoutineCheckScriptRun): NodeJS.ProcessEnv {
  const environment: NodeJS.ProcessEnv = {};
  for (const name of PASSED_ENVIRONMENT) {
    const value = process.env[name];
    if (value !== undefined) environment[name] = value;
  }
  return {
    ...environment,
    ...windowsPowerShellPathEnv(environment),
    OPENBOT_AGENT_ID: run.agent.id,
    OPENBOT_ROUTINE_ID: run.routineId,
    OPENBOT_ROUTINE_SCHEDULED_FOR: run.scheduledFor,
  };
}

function runTarget(target: SpawnTarget, cwd: string, env: NodeJS.ProcessEnv) {
  return Effect.callback<string, Error>((resume, signal) => {
    try {
      execFile(
        target.command,
        target.args,
        {
          cwd,
          env,
          signal,
          timeout: ROUTINE_CHECK_SCRIPT_TIMEOUT_MS,
          maxBuffer: OUTPUT_LIMIT_BYTES,
          windowsHide: true,
          windowsVerbatimArguments: target.windowsVerbatimArguments,
          encoding: "utf8",
        },
        (error, stdout) => {
          resume(error ? Effect.fail(error) : Effect.succeed(stdout));
        },
      );
    } catch (error) {
      resume(Effect.fail(error instanceof Error ? error : new Error(String(error))));
    }
  });
}

export const runRoutineCheckScript = Effect.fn("routineCheckScript.run")(function* (run: RoutineCheckScriptRun) {
  const script = yield* resolveScript(run.agent.workspacePath, run.checkScript);
  if (script === null) {
    logger.warn("The routine check script was not found in the scripts folder. The agent wakes.", {
      agentId: run.agent.id,
      routineId: run.routineId,
    });
    return "wake" satisfies RoutineCheckScriptOutcome;
  }
  const target = spawnTarget(run, script);
  if (target === null) {
    logger.warn("The routine check script cannot run with the agent's workspace access. The agent wakes.", {
      agentId: run.agent.id,
      routineId: run.routineId,
    });
    return "wake" satisfies RoutineCheckScriptOutcome;
  }
  const stdout = yield* runTarget(target, run.agent.workspacePath, scriptEnvironment(run)).pipe(
    Effect.catch((error) =>
      Effect.sync(() => {
        logger.warn("The routine check script failed. The agent wakes.", {
          agentId: run.agent.id,
          routineId: run.routineId,
          error,
        });
        return null;
      }),
    ),
  );
  if (stdout === null) return "wake" satisfies RoutineCheckScriptOutcome;
  return routineCheckScriptSaysSkip(stdout) ? "skip" : "wake";
});
