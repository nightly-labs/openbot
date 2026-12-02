import { constants } from "node:fs";
import { access, chmod, stat } from "node:fs/promises";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { sep, win32 } from "node:path";
import type { IPty } from "@lydell/node-pty";
import {
  TERMINAL_OUTPUT_LIMIT,
  TERMINAL_SCROLLBACK_LIMIT,
  type TerminalExit,
  type TerminalOpenInput,
  type TerminalOutput,
  type TerminalSize,
  type TerminalSnapshot,
} from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import { Effect, Option, Schema } from "effect";
import { causeHelpers } from "../backend/effect-boundary";

const logger = createOpenBotLogger("agent-terminals");

class TerminalStartFailure extends Schema.TaggedError<TerminalStartFailure>()("TerminalStartFailure", {
  cause: Schema.Defect(),
}) {}

const { io, sync } = causeHelpers(TerminalStartFailure);

const noFolder = () => new TerminalStartFailure({ cause: new Error(sourceText("error.agent.terminalNoAgent")) });
const startFailed = () => new TerminalStartFailure({ cause: new Error(sourceText("error.agent.terminalFailed")) });

const KILL_GRACE = "1 second";
const OUTPUT_FLUSH_MS = 16;

type NodePty = typeof import("@lydell/node-pty");

export interface TerminalAgent {
  id: string;
  workspacePath: string;
}

export interface AgentTerminalsOptions {
  agents: () => readonly TerminalAgent[];
  platform: NodeJS.Platform;
  environment: NodeJS.ProcessEnv;
  sendOutput: (output: TerminalOutput) => void;
  sendExit: (exit: TerminalExit) => void;
}

interface Output {
  data: string;
  seq: number;
  pending: string;
  flush: ReturnType<typeof setTimeout> | null;
}

interface Shell {
  pty: IPty;
  cwd: string;
  running: boolean;
  exited: Promise<void>;
}

const BLOCKED_VARIABLES = new Set([
  "PORT",
  "TMUX",
  "TMUX_PANE",
  "STY",
  "WINDOW",
  "ZELLIJ",
  "ZELLIJ_SESSION_NAME",
  "ZELLIJ_PANE_ID",
  "TERM_PROGRAM_VERSION",
  "TERM_SESSION_ID",
  "COLUMNS",
  "LINES",
]);
const BLOCKED_PREFIXES = ["ELECTRON_", "OPENBOT_DEV_"];

function shellEnvironment(source: NodeJS.ProcessEnv): Record<string, string> {
  const environment: Record<string, string> = {};
  for (const [name, value] of Object.entries(source)) {
    if (value === undefined || BLOCKED_VARIABLES.has(name)) continue;
    if (BLOCKED_PREFIXES.some((prefix) => name.startsWith(prefix))) continue;
    environment[name] = value;
  }
  environment.TERM = "xterm-256color";
  environment.COLORTERM = "truecolor";
  environment.TERM_PROGRAM = "OpenBot";
  return environment;
}

interface ShellCommand {
  file: string;
  args: string[];
}

function shellCandidates(platform: NodeJS.Platform, environment: NodeJS.ProcessEnv): ShellCommand[] {
  if (platform === "win32") {
    const root = environment.SystemRoot?.trim() || environment.windir?.trim() || "C:\\Windows";
    return [
      { file: win32.join(root, "System32", "WindowsPowerShell", "v1.0", "powershell.exe"), args: ["-NoLogo"] },
      { file: environment.ComSpec?.trim() || win32.join(root, "System32", "cmd.exe"), args: [] },
    ];
  }
  const files = [environment.SHELL?.trim(), "/bin/zsh", "/bin/bash", "/bin/sh"].filter((file): file is string =>
    Boolean(file?.startsWith("/")),
  );
  return [...new Set(files)].map((file) => ({ file, args: ["-l"] }));
}

const findShell = Effect.fn("AgentTerminals.findShell")(function* (candidates: readonly ShellCommand[]) {
  for (const candidate of candidates) {
    const usable = yield* Effect.promise(() =>
      access(candidate.file, constants.X_OK).then(
        () => true,
        () => false,
      ),
    );
    if (usable) return candidate;
  }
  return yield* startFailed();
});

async function ensureSpawnHelper(): Promise<void> {
  const resolved = createRequire(import.meta.url).resolve(`@lydell/node-pty-darwin-${process.arch}/spawn-helper`);
  const helper = resolved.replace("app.asar", "app.asar.unpacked");
  const mode = (await stat(helper)).mode;
  if ((mode & 0o111) !== 0o111) await chmod(helper, mode | 0o755).catch(() => undefined);
}

function homeRelative(folder: string): string {
  const home = homedir();
  if (folder === home) return "~";
  return folder.startsWith(home + sep) ? `~${folder.slice(home.length)}` : folder;
}

const LINE_START_SEARCH = 8 * 1024;

function isLowSurrogate(text: string, index: number): boolean {
  const code = text.charCodeAt(index);
  return code >= 0xdc00 && code <= 0xdfff;
}

function scrollbackTail(data: string): string {
  if (data.length <= TERMINAL_SCROLLBACK_LIMIT) return data;
  const cut = data.length - TERMINAL_SCROLLBACK_LIMIT;
  const start = isLowSurrogate(data, cut) ? cut + 1 : cut;
  const line = data.indexOf("\n", start);
  return line === -1 || line - start > LINE_START_SEARCH ? data.slice(start) : data.slice(line + 1);
}

export class AgentTerminals {
  readonly #options: AgentTerminalsOptions;
  readonly #shells = new Map<string, Shell>();
  readonly #outputs = new Map<string, Output>();
  #nodePty: Promise<NodePty> | null = null;

  constructor(options: AgentTerminalsOptions) {
    this.#options = options;
  }

  readonly open = Effect.fn("AgentTerminals.open")(function* (this: AgentTerminals, input: TerminalOpenInput) {
    const shell = this.#shells.get(input.agentId);
    if (shell?.running) {
      shell.pty.resize(input.cols, input.rows);
      return this.#snapshot(input.agentId, shell);
    }
    const agent = this.#options.agents().find((candidate) => candidate.id === input.agentId);
    if (!agent) return yield* noFolder();
    const folder = yield* io(() => stat(agent.workspacePath)).pipe(Effect.mapError(noFolder));
    if (!folder.isDirectory()) return yield* noFolder();
    const nodePty = yield* io(() => this.#loadNodePty()).pipe(
      Effect.tapError(({ cause }) =>
        Effect.sync(() => logger.error("The terminal library could not load:", toLogValue(cause))),
      ),
      Effect.mapError(startFailed),
    );
    const command = yield* findShell(shellCandidates(this.#options.platform, this.#options.environment));
    const current = this.#shells.get(input.agentId);
    if (current?.running) return this.#snapshot(input.agentId, current);
    const started = yield* sync(() => this.#start(nodePty, command, agent, input)).pipe(
      Effect.tapError(({ cause }) =>
        Effect.sync(() => logger.error("The terminal shell could not start:", toLogValue(cause))),
      ),
      Effect.mapError(startFailed),
    );
    return this.#snapshot(input.agentId, started);
  });

  write(agentId: string, data: string): void {
    const shell = this.#shells.get(agentId);
    if (shell?.running) shell.pty.write(data);
  }

  resize(agentId: string, size: TerminalSize): void {
    const shell = this.#shells.get(agentId);
    if (shell?.running) shell.pty.resize(size.cols, size.rows);
  }

  readonly close = Effect.fn("AgentTerminals.close")(function* (this: AgentTerminals, agentId: string) {
    const shell = this.#shells.get(agentId);
    this.#shells.delete(agentId);
    if (shell) yield* this.#end(shell);
  });

  readonly agentsChanged = Effect.fn("AgentTerminals.agentsChanged")(function* (this: AgentTerminals) {
    const current = new Set(this.#options.agents().map((agent) => agent.id));
    const removed = [...new Set([...this.#shells.keys(), ...this.#outputs.keys()])].filter((id) => !current.has(id));
    for (const agentId of removed) this.#forgetOutput(agentId);
    yield* Effect.forEach(removed, (agentId) => this.close(agentId), { concurrency: "unbounded", discard: true });
  });

  readonly dispose = Effect.fn("AgentTerminals.dispose")(function* (this: AgentTerminals) {
    for (const agentId of this.#outputs.keys()) this.#forgetOutput(agentId);
    yield* Effect.forEach([...this.#shells.keys()], (agentId) => this.close(agentId), {
      concurrency: "unbounded",
      discard: true,
    });
  });

  #loadNodePty(): Promise<NodePty> {
    this.#nodePty ??= (async () => {
      const nodePty = await import("@lydell/node-pty");
      if (this.#options.platform === "darwin") await ensureSpawnHelper();
      return nodePty;
    })().catch((cause: unknown) => {
      this.#nodePty = null;
      throw cause;
    });
    return this.#nodePty;
  }

  #end(shell: Shell): Effect.Effect<void> {
    const { platform } = this.#options;
    return Effect.gen(function* () {
      if (!shell.running) return;
      if (platform === "win32") {
        yield* Effect.try(() => shell.pty.kill()).pipe(Effect.ignore);
        return;
      }
      yield* Effect.try(() => shell.pty.kill("SIGHUP")).pipe(Effect.ignore);
      const ended = yield* Effect.promise(() => shell.exited).pipe(Effect.timeoutOption(KILL_GRACE));
      if (Option.isNone(ended) && shell.running) {
        yield* Effect.try(() => shell.pty.kill("SIGKILL")).pipe(Effect.ignore);
      }
    });
  }

  #start(nodePty: NodePty, command: ShellCommand, agent: TerminalAgent, size: TerminalSize): Shell {
    const pty = nodePty.spawn(command.file, command.args, {
      name: "xterm-256color",
      cols: size.cols,
      rows: size.rows,
      cwd: agent.workspacePath,
      env: shellEnvironment(this.#options.environment),
    });
    let markExited = () => {};
    const exited = new Promise<void>((resolve) => {
      markExited = resolve;
    });
    const shell: Shell = { pty, cwd: agent.workspacePath, running: true, exited };
    this.#shells.set(agent.id, shell);
    pty.onData((data) => {
      if (this.#shells.get(agent.id) === shell) this.#append(agent.id, data);
    });
    pty.onExit(({ exitCode }) => {
      shell.running = false;
      markExited();
      if (this.#shells.get(agent.id) !== shell) return;
      this.#flush(agent.id);
      this.#options.sendExit({ agentId: agent.id, exitCode });
    });
    return shell;
  }

  #append(agentId: string, data: string): void {
    let output = this.#outputs.get(agentId);
    if (!output) {
      output = { data: "", seq: 0, pending: "", flush: null };
      this.#outputs.set(agentId, output);
    }
    output.pending += data;
    if (output.pending.length >= TERMINAL_OUTPUT_LIMIT) this.#flush(agentId);
    else output.flush ??= setTimeout(() => this.#flush(agentId), OUTPUT_FLUSH_MS);
  }

  #flush(agentId: string): void {
    const output = this.#outputs.get(agentId);
    if (!output) return;
    if (output.flush) clearTimeout(output.flush);
    output.flush = null;
    const { pending } = output;
    if (!pending) return;
    output.pending = "";
    output.data = scrollbackTail(output.data + pending);
    for (let start = 0; start < pending.length; start += TERMINAL_OUTPUT_LIMIT) {
      output.seq += 1;
      this.#options.sendOutput({ agentId, data: pending.slice(start, start + TERMINAL_OUTPUT_LIMIT), seq: output.seq });
    }
  }

  #forgetOutput(agentId: string): void {
    const output = this.#outputs.get(agentId);
    if (output?.flush) clearTimeout(output.flush);
    this.#outputs.delete(agentId);
  }

  #snapshot(agentId: string, shell: Shell): TerminalSnapshot {
    this.#flush(agentId);
    const output = this.#outputs.get(agentId);
    return {
      agentId,
      cwd: homeRelative(shell.cwd),
      data: output?.data ?? "",
      seq: output?.seq ?? 0,
      running: shell.running,
    };
  }
}
