import { type ChildProcessWithoutNullStreams, spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { ClientSideConnection, type InitializeResponse, ndJsonStream } from "@agentclientprotocol/sdk";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import { CUSTOM_AGENT_LIMITS, type CustomAgentCheckResult } from "@openbot/contracts/ipc";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger, redactText, toLogValue } from "@openbot/logging";
import { Deferred, Effect } from "effect";
import { OPENBOT_ACP_CLIENT_CAPABILITIES, OPENBOT_ACP_CLIENT_INFO } from "./acp-client";
import { type AcpModel, modelsFromSessionSetup } from "./acp-configuration";
import { cliSpawnTarget } from "./cli";
import {
  type ProviderClientOperationError,
  providerCall,
  providerFailure,
  providerSync,
} from "./provider-client-effects";
import {
  ProviderTempDiskSpaceError,
  type ProviderTempOptions,
  setsOwnTemp,
  spawnWithProviderTemp,
} from "./provider-temp";
import { shortenDiagnostic } from "./stderr-diagnostics";
import { stopWindowsProcessTree } from "./windows-process-tree";
import { TimeoutError } from "./with-timeout";

const logger = createOpenBotLogger("acp-agent-check");

const AGENT_CHECK_TIMEOUT_MS = 20_000;
const MODEL_LIST_TIMEOUT_MS = 10_000;
const STOP_GRACE_MS = 2_000;
const DETAIL_LIMIT = 300;
const STDERR_LINE_LIMIT = 8_192;
const UNREADABLE_CHARACTER = String.fromCharCode(0xfffd);
const OPENBOT_ACP_PROTOCOL_VERSION = 1;

export interface AgentCheckTarget {
  executable: string;
  args: readonly string[];
  env: Readonly<Record<string, string>>;
  path?: string | null;
  timeoutMs?: number;
  listModels?: boolean;
  privateTemp?: AgentCheckTemp | undefined;
}

export type AgentCheckTemp = Omit<ProviderTempOptions, "provider">;

export const checkAcpAgent = Effect.fn("AcpAgent.check")((target: AgentCheckTarget) =>
  Effect.acquireUseRelease(
    providerCall(() => mkdtemp(join(tmpdir(), "openbot-agent-check-"))),
    (folder) =>
      Effect.gen(function* () {
        const secrets = Object.values(target.env).filter((value) => value.length >= 4);
        const redact = (text: string) => maskValues(redactText(text), secrets);
        const spawnTarget = cliSpawnTarget(target.executable, target.args);
        let child: ChildProcessWithoutNullStreams | null = null;
        let lastStderr: string | null = null;
        let pendingStderr = "";
        const keepStderrLine = (line: string) => {
          if (line.trim()) lastStderr = line;
        };
        return yield* Effect.gen(function* () {
          child = yield* providerSync(() =>
            spawnWithProviderTemp(
              target.privateTemp && !setsOwnTemp(Object.keys(target.env))
                ? { ...target.privateTemp, provider: basename(target.executable) }
                : undefined,
              (tempEnv) =>
                spawn(spawnTarget.command, spawnTarget.args, {
                  cwd: folder,
                  stdio: ["pipe", "pipe", "pipe"],
                  env: { ...process.env, ...(target.path ? { PATH: target.path } : {}), ...target.env, ...tempEnv },
                  detached: process.platform !== "win32",
                  windowsVerbatimArguments: spawnTarget.windowsVerbatimArguments,
                  windowsHide: true,
                }),
            ),
          );
          const started = child;
          started.stderr.setEncoding("utf8");
          started.stderr.on("data", (chunk: string) => {
            const lines = `${pendingStderr}${chunk}`.split(/\r?\n/u);
            pendingStderr = (lines.pop() ?? "").slice(-STDERR_LINE_LIMIT);
            for (const line of lines) keepStderrLine(line);
          });
          const ended = Deferred.makeUnsafe<never, ProviderClientOperationError>();
          started.once("error", () =>
            Deferred.doneUnsafe(ended, Effect.fail(providerFailure(new CheckEnd("stopped")))),
          );
          started.once("close", () =>
            Deferred.doneUnsafe(ended, Effect.fail(providerFailure(new CheckEnd("stopped")))),
          );
          const connection = yield* providerSync(
            () =>
              new ClientSideConnection(
                () => ({
                  requestPermission: () => ({ outcome: { outcome: "cancelled" } }),
                  sessionUpdate: () => undefined,
                }),
                ndJsonStream(...processStreams(started)),
              ),
          );
          const initialization = yield* providerCall(() =>
            connection.initialize({
              protocolVersion: OPENBOT_ACP_PROTOCOL_VERSION,
              clientCapabilities: OPENBOT_ACP_CLIENT_CAPABILITIES,
              clientInfo: OPENBOT_ACP_CLIENT_INFO,
            }),
          ).pipe(
            Effect.raceFirst(Deferred.await(ended)),
            Effect.timeoutOrElse({
              duration: target.timeoutMs ?? AGENT_CHECK_TIMEOUT_MS,
              orElse: () =>
                Effect.fail(providerFailure(new TimeoutError(sourceText("error.provider.customAgentCheckTimedOut")))),
            }),
          );
          if (initialization.protocolVersion !== OPENBOT_ACP_PROTOCOL_VERSION) {
            return yield* providerFailure(
              new CheckFailure(
                sourceText("error.provider.customAgentProtocolVersion", {
                  version: String(initialization.protocolVersion),
                }),
              ),
            );
          }
          const models = target.listModels
            ? yield* providerCall(() => connection.newSession({ cwd: folder, mcpServers: [] })).pipe(
                Effect.raceFirst(Deferred.await(ended)),
                Effect.timeout(MODEL_LIST_TIMEOUT_MS),
                Effect.map((session) => modelNames(modelsFromSessionSetup(session))),
                Effect.orElseSucceed(() => []),
              )
            : [];
          return checkResult(initialization, target.executable, models);
        }).pipe(
          Effect.mapError((error) => {
            keepStderrLine(pendingStderr);
            return providerFailure(checkError(error.cause, lastStderr, redact));
          }),
          Effect.ensuring(Effect.suspend(() => (child ? stopGroup(child) : Effect.void)).pipe(Effect.orDie)),
        );
      }),
    (folder) =>
      providerCall(() => rm(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })).pipe(
        Effect.catch((error) =>
          Effect.sync(() => logger.warn("An agent check folder was not removed.", toLogValue(error.cause))),
        ),
      ),
  ),
);

class CheckEnd extends Error {}

class CheckFailure extends Error {}

function checkError(error: unknown, lastStderr: string | null, redact: (text: string) => string): Error {
  if (error instanceof CheckFailure || error instanceof TimeoutError) return new Error(error.message);
  if (error instanceof ProviderTempDiskSpaceError)
    return new Error(sourceText("error.provider.customAgentCheckDiskSpace"));
  const detail = lastStderr ? readableDetail(redact(lastStderr)) : "";
  const key =
    error instanceof CheckEnd ? "error.provider.customAgentCheckStopped" : "error.provider.customAgentCheckFailed";
  return new Error(`${sourceText(key)}${detail}`);
}

function readableDetail(line: string): string {
  if (line.includes(UNREADABLE_CHARACTER)) {
    logger.warn("The agent check output is not UTF-8 text.", { detail: shortenDiagnostic(line) });
    return "";
  }
  return ` ${Array.from(line).slice(0, DETAIL_LIMIT).join("")}`;
}

function checkResult(initialization: InitializeResponse, executable: string, models: string[]): CustomAgentCheckResult {
  const info = initialization.agentInfo;
  const agentName = (info?.title || info?.name || basename(executable)).slice(0, INPUT_LIMITS.agentName);
  const version = info?.version ? info.version.slice(0, 160) : null;
  return {
    agentName,
    version,
    protocolVersion: initialization.protocolVersion,
    capabilities: capabilityNames(initialization.agentCapabilities).slice(0, CUSTOM_AGENT_LIMITS.capabilities),
    models,
  };
}

function modelNames(models: readonly AcpModel[]): string[] {
  const names = new Set<string>();
  for (const model of models) {
    const name = (model.name.trim() || model.id).slice(0, INPUT_LIMITS.modelName);
    if (name) names.add(name);
    if (names.size >= CUSTOM_AGENT_LIMITS.checkModels) break;
  }
  return [...names];
}

function capabilityNames(capabilities: InitializeResponse["agentCapabilities"]): string[] {
  if (!capabilities) return [];
  const names: string[] = [];
  if (capabilities.loadSession === true) names.push("loadSession");
  const groups: ReadonlyArray<readonly [string, unknown]> = [
    ["", capabilities.promptCapabilities],
    ["mcp:", capabilities.mcpCapabilities],
    ["session:", capabilities.sessionCapabilities],
  ];
  for (const [prefix, group] of groups) {
    if (!isDynamicRecord(group)) continue;
    for (const [key, value] of Object.entries(group)) {
      if (key.startsWith("_") || value === false || value === null || value === undefined) continue;
      const name = `${prefix}${key}`;
      if (name.length <= INPUT_LIMITS.identifier) names.push(name);
    }
  }
  return names;
}

function maskValues(text: string, values: readonly string[]): string {
  let result = text;
  for (const value of values) result = result.split(value).join("[redacted]");
  return result;
}

function processStreams(
  child: ChildProcessWithoutNullStreams,
): [WritableStream<Uint8Array>, ReadableStream<Uint8Array>] {
  const output = new WritableStream<Uint8Array>({
    write: (chunk) =>
      new Promise<void>((resolve, reject) => {
        child.stdin.write(chunk, (error) => (error ? reject(error) : resolve()));
      }),
    close: () => {
      child.stdin.end();
    },
  });
  let open = true;
  let enqueue: (chunk: Buffer) => void = () => undefined;
  let close: () => void = () => undefined;
  const input = new ReadableStream<Uint8Array>({
    start: (controller) => {
      enqueue = (chunk) => {
        if (open) controller.enqueue(new Uint8Array(chunk));
      };
      close = () => {
        if (!open) return;
        open = false;
        controller.close();
      };
      child.stdout.on("data", enqueue);
      child.stdout.once("end", close);
      child.stdout.once("error", (error) => {
        if (!open) return;
        open = false;
        controller.error(error);
      });
    },
    cancel: () => {
      open = false;
      child.stdout.off("data", enqueue);
      child.stdout.off("end", close);
    },
  });
  child.stdin.on("error", () => undefined);
  return [output, input];
}

const stopGroup = Effect.fn("AcpAgent.stopGroup")(function* (
  child: ChildProcessWithoutNullStreams,
): Effect.fn.Return<void, ProviderClientOperationError> {
  if (process.platform === "win32") {
    child.stdin.destroy();
    return yield* stopWindowsProcessTree(child).pipe(Effect.mapError((failure) => providerFailure(failure.cause)));
  }
  const signal = (name: NodeJS.Signals) => {
    try {
      if (process.platform !== "win32" && child.pid !== undefined) process.kill(-child.pid, name);
      else child.kill(name);
    } catch {}
  };
  child.stdin.destroy();
  if (child.exitCode !== null || child.signalCode !== null) {
    signal("SIGKILL");
    return;
  }
  yield* Effect.callback<void>((resume) => {
    const force = setTimeout(() => signal("SIGKILL"), STOP_GRACE_MS);
    child.once("exit", () => {
      clearTimeout(force);
      signal("SIGKILL");
      resume(Effect.void);
    });
    signal("SIGTERM");
    return Effect.sync(() => clearTimeout(force));
  });
});
