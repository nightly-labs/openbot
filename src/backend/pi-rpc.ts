import { type ChildProcessWithoutNullStreams, execFile, spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import { readFile } from "node:fs/promises";
import { StringDecoder } from "node:string_decoder";
import type { KeyOnlyProviderId } from "@openbot/contracts/agent-providers";
import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger } from "@openbot/logging";
import { Effect } from "effect";
import { RequestTimeoutError } from "./agent-client";
import { PI_MCP_SERVER_VARIABLE } from "./pi-mcp-names";
import type { SpawnTarget } from "./process-confinement";
import { limitProcessOutputDrain } from "./process-launch";
import {
  type ProviderClientOperationError,
  providerFailure,
  toProviderClientOperationError,
} from "./provider-client-effects";
import { endProcessGroupOnExit, PROVIDER_PROCESS_GROUP } from "./provider-process-group";
import { registerProviderProcess } from "./provider-processes";
import { createDiagnosticStream } from "./stderr-diagnostics";
import { stopWindowsProcessTree } from "./windows-process-tree";

const PI_RECORD_LIMIT_BYTES = 256 * 1024 * 1024;

export const PI_REQUEST_TIMEOUT_MS = 30_000;
const logger = createOpenBotLogger("provider-runtime");

function piRecord(line: string): DynamicRecord | null {
  let value: unknown;
  try {
    value = JSON.parse(line);
  } catch {
    return null;
  }
  return isDynamicRecord(value) && typeof value.type === "string" ? value : null;
}

const PROCESS_READ_TIMEOUT_MS = 5_000;
const PROCESS_TABLE_LIMIT_BYTES = 32 * 1024 * 1024;
const MCP_SERVER_ENTRY = `${PI_MCP_SERVER_VARIABLE}=1`;

function commandOutput(file: string, args: readonly string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(
      file,
      [...args],
      { timeout: PROCESS_READ_TIMEOUT_MS, maxBuffer: PROCESS_TABLE_LIMIT_BYTES },
      (error, stdout) => (error ? reject(error) : resolve(stdout)),
    );
  });
}

function liveChildren(table: string, parent: number): number[] {
  return table.split("\n").flatMap((line) => {
    const [pid, ppid, state] = line.trim().split(/\s+/u);
    return Number(ppid) === parent && state !== undefined && !state.startsWith("Z") ? [Number(pid)] : [];
  });
}

async function runsMcpServer(pid: number): Promise<boolean> {
  if (process.platform === "linux") {
    const environment = await readFile(`/proc/${pid}/environ`, "latin1");
    return `\0${environment}\0`.includes(`\0${MCP_SERVER_ENTRY}\0`);
  }
  const command = await commandOutput("ps", ["-ww", "-E", "-o", "command=", "-p", String(pid)]);
  return ` ${command.trim()} `.includes(` ${MCP_SERVER_ENTRY} `);
}

function exitedBeforeRead(error: unknown): boolean {
  return error instanceof Error && "code" in error && error.code === "ENOENT";
}

async function runsBackgroundChild(parent: number): Promise<boolean> {
  const children = liveChildren(await commandOutput("ps", ["-A", "-o", "pid=,ppid=,stat="]), parent);
  for (const child of children) if (!(await runsMcpServer(child).catch(exitedBeforeRead))) return true;
  return false;
}

const PI_EXTENSION_FAILURE = /^(?:Error:\s*)?(Failed to load extension\b.*)$/u;
const PI_EXTENSION_FAILURE_DETAIL_LIMIT = 500;

export class PiProcessClosedError extends Error {}

export class PiRpc extends EventEmitter<{ record: [DynamicRecord]; diagnostic: [string]; exit: [Error] }> {
  readonly #pending = new Map<string, (result: Effect.Effect<DynamicRecord, ProviderClientOperationError>) => void>();
  #child: ChildProcessWithoutNullStreams | null = null;
  #stopping = false;
  constructor(
    private readonly redact: (text: string) => string,
    private readonly provider: "pi" | KeyOnlyProviderId = "pi",
  ) {
    super();
  }

  start(target: SpawnTarget, cwd: string, env: NodeJS.ProcessEnv): void {
    if (this.#child) throw new Error("Pi process is already running.");
    const child = spawn(target.command, target.args, {
      cwd,
      env,
      stdio: "pipe",
      windowsHide: true,
      windowsVerbatimArguments: target.windowsVerbatimArguments,
      detached: PROVIDER_PROCESS_GROUP,
    });
    this.#child = child;
    registerProviderProcess(child, this.provider);
    endProcessGroupOnExit(child);
    limitProcessOutputDrain(child);
    const decoder = new StringDecoder("utf8");
    let buffered = "";
    let extensionFailure: string | null = null;
    const diagnostics = createDiagnosticStream({
      redact: this.redact,
      emit: (line) => {
        extensionFailure ??= PI_EXTENSION_FAILURE.exec(line.trim())?.[1] ?? null;
        this.emit("diagnostic", line);
      },
    });
    let failed = false;
    const fail = (error: Error) => {
      if (failed) return;
      failed = true;
      const message = this.redact(error.message);
      const safe =
        error instanceof PiProcessClosedError && !this.#stopping
          ? new PiProcessClosedError(message)
          : new Error(message);
      for (const resume of this.#pending.values()) resume(Effect.fail(providerFailure(safe)));
      this.#pending.clear();
      if (!this.#stopping) this.emit("exit", safe);
    };
    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (chunk: string) => diagnostics.push(chunk));
    child.stdin.on("error", fail);
    child.once("error", fail);
    child.once("close", (code, signal) => {
      diagnostics.flush();
      fail(
        extensionFailure !== null && code !== 0 && signal === null
          ? new Error(
              sourceText("error.provider.piExtensionFailed", {
                detail: extensionFailure.slice(0, PI_EXTENSION_FAILURE_DETAIL_LIMIT),
              }),
            )
          : new PiProcessClosedError(`Pi process closed (${signal ?? code ?? "unknown"}).`),
      );
      if (this.#child === child) this.#child = null;
    });
    let skippedLine = false;
    child.stdout.on("data", (chunk: Buffer) => {
      buffered += decoder.write(chunk);
      try {
        let newline = buffered.indexOf("\n");
        while (newline >= 0) {
          const line = buffered.slice(0, newline);
          buffered = buffered.slice(newline + 1);
          if (Buffer.byteLength(line) > PI_RECORD_LIMIT_BYTES) throw new Error("Pi RPC record is too large.");
          const record = line.trim() ? piRecord(line) : null;
          if (record) this.#record(record);
          else if (line.trim() && !skippedLine) {
            skippedLine = true;
            logger.warn("Pi wrote a stdout line that is not an RPC record. OpenBot skips such lines.", {
              provider: this.provider,
              length: line.length,
            });
          }
          newline = buffered.indexOf("\n");
        }
        if (Buffer.byteLength(buffered) > PI_RECORD_LIMIT_BYTES) throw new Error("Pi RPC record is too large.");
      } catch {
        buffered = "";
        fail(new Error("Pi returned an invalid RPC record."));
        child.kill("SIGTERM");
      }
    });
  }

  #record(value: DynamicRecord): void {
    if (value.type !== "response") {
      this.emit("record", value);
      return;
    }
    if (typeof value.id !== "string") return;
    const resume = this.#pending.get(value.id);
    if (!resume) return;
    this.#pending.delete(value.id);
    if (value.success === true) resume(Effect.succeed(isDynamicRecord(value.data) ? value.data : {}));
    else
      resume(
        Effect.fail(
          providerFailure(new Error(this.redact(typeof value.error === "string" ? value.error : "Pi request failed."))),
        ),
      );
  }

  readonly request = Effect.fn("PiRpc.request")(function* (
    this: PiRpc,
    command: DynamicRecord,
    timeoutMs: number | null = PI_REQUEST_TIMEOUT_MS,
  ) {
    const id = randomUUID();
    return yield* Effect.callback<DynamicRecord, ProviderClientOperationError>((resume) => {
      const timer =
        timeoutMs === null
          ? undefined
          : setTimeout(() => {
              this.#pending.delete(id);
              resume(Effect.fail(providerFailure(new RequestTimeoutError("Pi", String(command.type)))));
            }, timeoutMs);
      this.#pending.set(id, (result) => {
        clearTimeout(timer);
        resume(result);
      });
      try {
        this.send({ ...command, id });
      } catch (cause) {
        clearTimeout(timer);
        this.#pending.delete(id);
        resume(Effect.fail(providerFailure(cause)));
      }
      return Effect.sync(() => {
        clearTimeout(timer);
        this.#pending.delete(id);
      });
    });
  });

  send(record: DynamicRecord): void {
    const child = this.#child;
    if (!child || child.stdin.destroyed || child.stdin.writableEnded) throw new Error("Pi is not running.");
    child.stdin.write(`${JSON.stringify(record)}\n`);
  }

  runsBackgroundChild(): Effect.Effect<boolean> {
    const pid = this.#child?.pid;
    if (pid === undefined || process.platform === "win32") return Effect.succeed(false);
    return Effect.tryPromise(() => runsBackgroundChild(pid)).pipe(Effect.orElseSucceed(() => false));
  }

  readonly stop = Effect.fn("PiRpc.stop")(function* (this: PiRpc) {
    this.#stopping = true;
    const child = this.#child;
    if (!child) return;
    if (process.platform === "win32") {
      yield* stopWindowsProcessTree(child).pipe(toProviderClientOperationError);
      return;
    }
    yield* Effect.callback<void, ProviderClientOperationError>((resume) => {
      if (child.exitCode !== null || child.signalCode !== null) {
        resume(Effect.void);
        return;
      }
      const signal = (value: NodeJS.Signals) => {
        try {
          if (child.pid) process.kill(-child.pid, value);
        } catch {}
      };
      const terminate = setTimeout(() => signal("SIGTERM"), 1_000);
      const kill = setTimeout(() => signal("SIGKILL"), 3_000);
      const closed = () => {
        clearTimeout(terminate);
        clearTimeout(kill);
        signal("SIGKILL");
        resume(Effect.void);
      };
      child.once("close", closed);
      child.stdin.end();
      return Effect.sync(() => {
        clearTimeout(terminate);
        clearTimeout(kill);
        child.off("close", closed);
      });
    });
  }, Effect.uninterruptible);
}
