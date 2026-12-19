import { type ChildProcess, execFile, spawn } from "node:child_process";
import { appendFile, mkdir, open, readdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { stripVTControlCharacters } from "node:util";
import { isOneOf } from "@openbot/contracts/runtime-values";
import {
  CLIENT_COMPUTER_APPROVAL_MS,
  CLIENT_COMPUTER_LIMITS,
  CLIENT_COMPUTER_PLATFORMS,
  CLIENT_COMPUTER_ROUTES,
  type ClientComputerAccess,
  type ClientComputerAnswer,
  type ClientComputerCommand,
  type ClientComputerCommandEvent,
  type ClientComputerEvent,
  type ClientComputerInfo,
  type ClientComputerPlatform,
  type ClientComputerPresence,
  type ClientComputerResult,
} from "@openbot/contracts/team-protocol/client-computer-v1";
import { sourceText } from "@openbot/i18n/source";
import { Effect, Fiber, Semaphore } from "effect";
import { ClientComputerFailed } from "../backend/agent/client-computer-tools";
import type { RemoteComputerUse, RemoteComputerUseAgent } from "./client-computer-use";

const PRESENCE_REFRESH_MS = 30_000;
const CONNECTION_CHECK_MS = 10_000;
const TEXT_LIMIT_BYTES = 150_000;
const OUTPUT_HEAD_BYTES = 70_000;
const OUTPUT_TAIL_BYTES = 70_000;
const BINARY_PROBE_BYTES = 8_000;
const DIRECTORY_ENTRY_LIMIT = 1_000;
const IMAGE_FILE_LIMIT_BYTES = 30_000_000;
const KILL_GRACE_MS = 2_000;
const STREAM_DRAIN_MS = 500;
const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".gif", ".webp", ".bmp", ".tif", ".tiff", ".heic"]);

export type ClientComputerApproval = "deny" | "allow" | "always";

export interface ClientComputerImage {
  base64: string;
  width: number;
  height: number;
}

export interface ClientComputerApprovalRequest {
  serverName: string;
  agentName: string;
  command: ClientComputerCommand;
}

export interface ClientComputerDevice {
  approve(request: ClientComputerApprovalRequest, signal: AbortSignal): Promise<ClientComputerApproval>;
  screenshot(): Effect.Effect<ClientComputerImage, Error>;
  imageFile(file: string): Promise<ClientComputerImage | null>;
  open(target: string): Promise<void>;
}

export interface ClientComputerServers {
  computerId(): string;
  computerName(): string;
  renameComputer(name: string): Effect.Effect<void, Error>;
  sharedServerIds(): readonly string[];
  connection(serverId: string): {
    connectionSequence: number;
    capabilitiesPending: boolean;
    savedAccess: ClientComputerAccess | null;
  };
  access(serverId: string): ClientComputerAccess | null;
  computerUseHost(serverId: string): boolean;
  serverName(serverId: string): string;
  post(serverId: string, route: string, body: unknown): Effect.Effect<void, Error>;
}

export interface ClientComputerMachine {
  platform: NodeJS.Platform;
  home: string;
  shell: string | undefined;
  environment: NodeJS.ProcessEnv;
}

interface ShellCommand {
  file: string;
  args: readonly string[];
  name: string;
}

function failed(code: ClientComputerFailed["code"], message: string): ClientComputerFailed {
  return new ClientComputerFailed({ code, message: message.slice(0, CLIENT_COMPUTER_LIMITS.error) });
}

function connectionUnavailable(): ClientComputerFailed {
  return failed("failed", sourceText("error.remote.serverNotLoaded"));
}

function errorCode(cause: unknown): string | undefined {
  return cause instanceof Error && "code" in cause && typeof cause.code === "string" ? cause.code : undefined;
}

function ioFailure(cause: unknown, subject: string): ClientComputerFailed {
  const code = errorCode(cause);
  if (code === "ENOENT") return failed("not-found", subject);
  if (code === "EACCES" || code === "EPERM") return failed("failed", `No permission: ${subject}`);
  if (code === "EISDIR") return failed("failed", `${subject} is a folder. Use list_directory.`);
  return failed("failed", causeText(cause));
}

const APPROVAL_TEXT_LIMIT = 1_500;
const HIDDEN_FROM_APPROVAL = `The person must approve each action, and the approval request shows at most ${APPROVAL_TEXT_LIMIT} characters of a command, target, folder, path or written text, with no invisible control or format characters and no line breaks in a folder or path. Write a long text in parts with write_file and append: true, put a long command in a script file that way, then run the script.`;
const COMPUTER_USE_HIDDEN_FROM_APPROVAL = `The person must approve each Computer Use action, and the approval request shows at most ${APPROVAL_TEXT_LIMIT} characters of its arguments, with no invisible control or format characters. Type a long text in parts with several type_text calls.`;

function approvalText(command: ClientComputerCommand): string {
  if (command.kind === "run") return command.command;
  if (command.kind === "write_file") return command.text;
  if (command.kind === "computer_use") return JSON.stringify(command.arguments);
  return command.kind === "open" ? command.target : "";
}

function approvalPath(command: ClientComputerCommand): string {
  if (command.kind === "run") return command.cwd ?? "";
  return "path" in command ? command.path : "";
}

function hiddenFromApproval(command: ClientComputerCommand): boolean {
  const text = approvalText(command);
  const place = approvalPath(command);
  if (text.length > APPROVAL_TEXT_LIMIT || /[^\P{Cc}\t\n\r]|\p{Cf}/u.test(text)) return true;
  return place.length > APPROVAL_TEXT_LIMIT || /[\p{Cc}\p{Cf}]/u.test(place);
}

function causeText(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}

function io<A>(subject: string, run: () => Promise<A>): Effect.Effect<A, ClientComputerFailed> {
  return Effect.tryPromise({ try: run, catch: (cause) => ioFailure(cause, subject) });
}

function cleanText(value: string): string {
  const visible = stripVTControlCharacters(value).replaceAll("\r\n", "\n");
  let result = "";
  for (const character of visible) {
    const code = character.charCodeAt(0);
    if (code === 10 || code === 9 || (code >= 32 && code !== 127)) result += character;
  }
  return result;
}

function capText(value: string, limit = TEXT_LIMIT_BYTES): string {
  const bytes = Buffer.from(value, "utf8");
  if (bytes.length <= limit) return value;
  const half = Math.floor(limit / 2);
  const omitted = bytes.length - half * 2;
  return `${bytes.subarray(0, half).toString("utf8")}\n[${omitted} bytes left out]\n${bytes.subarray(bytes.length - half).toString("utf8")}`;
}

function sizeText(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value.toFixed(value < 10 ? 1 : 0)} ${units[unit]}`;
}

class OutputCapture {
  readonly #head: Buffer[] = [];
  #headBytes = 0;
  #tail: Buffer[] = [];
  #tailBytes = 0;
  #total = 0;

  readonly add = (chunk: Buffer): void => {
    this.#total += chunk.length;
    if (this.#headBytes < OUTPUT_HEAD_BYTES) {
      const taken = chunk.subarray(0, OUTPUT_HEAD_BYTES - this.#headBytes);
      this.#head.push(taken);
      this.#headBytes += taken.length;
      chunk = chunk.subarray(taken.length);
      if (chunk.length === 0) return;
    }
    this.#tail.push(chunk);
    this.#tailBytes += chunk.length;
    if (this.#tailBytes > OUTPUT_TAIL_BYTES * 2) {
      const joined = Buffer.concat(this.#tail);
      this.#tail = [joined.subarray(joined.length - OUTPUT_TAIL_BYTES)];
      this.#tailBytes = OUTPUT_TAIL_BYTES;
    }
  };

  text(): string {
    const head = Buffer.concat(this.#head).toString("utf8");
    const tail = Buffer.concat(this.#tail);
    const kept = tail.subarray(Math.max(0, tail.length - OUTPUT_TAIL_BYTES));
    const omitted = this.#total - this.#headBytes - kept.length;
    const middle = omitted > 0 ? `\n[${omitted} bytes of output left out]\n` : "";
    return cleanText(head + middle + kept.toString("utf8"));
  }
}

function shellCommand(machine: ClientComputerMachine): ShellCommand {
  if (machine.platform === "win32") {
    const root = machine.environment.SystemRoot?.trim() || machine.environment.windir?.trim() || "C:\\Windows";
    return {
      file: path.win32.join(root, "System32", "WindowsPowerShell", "v1.0", "powershell.exe"),
      args: ["-NoLogo", "-NoProfile", "-NonInteractive", "-Command"],
      name: "powershell",
    };
  }
  const file = machine.shell?.startsWith("/") ? machine.shell : "/bin/sh";
  return { file, args: ["-lc"], name: path.posix.basename(file) };
}

function endTree(child: ChildProcess, platform: NodeJS.Platform): void {
  const pid = child.pid;
  if (pid === undefined || child.exitCode !== null || child.signalCode !== null) return;
  if (platform === "win32") {
    execFile("taskkill", ["/pid", String(pid), "/T", "/F"], { windowsHide: true }, () => undefined);
    return;
  }
  const signal = (name: NodeJS.Signals) => {
    try {
      process.kill(-pid, name);
    } catch {
      child.kill(name);
    }
  };
  signal("SIGTERM");
  setTimeout(() => {
    if (child.exitCode === null && child.signalCode === null) signal("SIGKILL");
  }, KILL_GRACE_MS).unref();
}

interface RunOutcome {
  code: number | null;
  signal: NodeJS.Signals | null;
  timedOut: boolean;
  output: string;
}

function runShell(
  machine: ClientComputerMachine,
  command: string,
  cwd: string,
  timeoutMs: number,
): Effect.Effect<RunOutcome, ClientComputerFailed> {
  const shell = shellCommand(machine);
  return Effect.callback<RunOutcome, ClientComputerFailed>((resume) => {
    let child: ChildProcess;
    try {
      child = spawn(shell.file, [...shell.args, command], {
        cwd,
        env: machine.environment,
        detached: machine.platform !== "win32",
        stdio: ["ignore", "pipe", "pipe"],
        windowsHide: true,
      });
    } catch (cause) {
      resume(Effect.fail(ioFailure(cause, shell.file)));
      return;
    }
    const output = new OutputCapture();
    child.stdout?.on("data", output.add);
    child.stderr?.on("data", output.add);
    let timedOut = false;
    let drain: ReturnType<typeof setTimeout> | null = null;
    const deadline = setTimeout(() => {
      timedOut = true;
      endTree(child, machine.platform);
    }, timeoutMs);
    const finish = (code: number | null, signal: NodeJS.Signals | null) => {
      clearTimeout(deadline);
      if (drain) clearTimeout(drain);
      child.stdout?.destroy();
      child.stderr?.destroy();
      resume(Effect.succeed({ code, signal, timedOut, output: output.text() }));
    };
    child.once("error", (cause) => {
      clearTimeout(deadline);
      resume(Effect.fail(ioFailure(cause, shell.file)));
    });
    child.once("close", finish);
    child.once("exit", (code, signal) => {
      drain = setTimeout(() => {
        child.off("close", finish);
        finish(code, signal);
      }, STREAM_DRAIN_MS);
    });
    return Effect.sync(() => {
      clearTimeout(deadline);
      if (drain) clearTimeout(drain);
      endTree(child, machine.platform);
    });
  });
}

function runText(outcome: RunOutcome, timeoutMs: number): string {
  const status = outcome.timedOut
    ? `The command did not finish in ${Math.round(timeoutMs / 1000)} seconds and was stopped.`
    : outcome.signal
      ? `The command was ended by ${outcome.signal}.`
      : `Exit code: ${outcome.code ?? "unknown"}`;
  return capText(`${status}\n${outcome.output.trim() ? outcome.output : "(no output)"}`);
}

function resolveComputerPath(input: string, home: string, platform: NodeJS.Platform): string {
  const paths = platform === "win32" ? path.win32 : path.posix;
  if (input === "~") return home;
  if (input.startsWith("~/") || (platform === "win32" && input.startsWith("~\\"))) {
    return paths.join(home, input.slice(2));
  }
  return paths.resolve(home, input);
}

function looksBinary(bytes: Buffer): boolean {
  return bytes.subarray(0, BINARY_PROBE_BYTES).includes(0);
}

async function readStart(file: string): Promise<{ bytes: Buffer; more: boolean }> {
  const handle = await open(file, "r");
  try {
    const buffer = Buffer.alloc(TEXT_LIMIT_BYTES + 1);
    let filled = 0;
    while (filled < buffer.length) {
      const { bytesRead } = await handle.read(buffer, filled, buffer.length - filled, filled);
      if (bytesRead === 0) break;
      filled += bytesRead;
    }
    return { bytes: buffer.subarray(0, Math.min(filled, TEXT_LIMIT_BYTES)), more: filled > TEXT_LIMIT_BYTES };
  } finally {
    await handle.close();
  }
}

const readTextFile = Effect.fn("ClientComputer.readTextFile")(function* (file: string, size: number) {
  const { bytes, more } = yield* io(file, () => readStart(file));
  if (looksBinary(bytes))
    return `${file} is a binary file (${sizeText(Math.max(size, bytes.length))}). It was not read.`;
  const text = cleanText(bytes.toString("utf8"));
  if (!more) return text;
  const total = size > bytes.length ? ` of ${sizeText(size)}` : "";
  return `${text}\n[Only the first ${sizeText(bytes.length)}${total} were read.]`;
});

const listDirectory = Effect.fn("ClientComputer.listDirectory")(function* (directory: string) {
  const entries = yield* io(directory, () => readdir(directory, { withFileTypes: true }));
  const shown = [...entries]
    .sort((left, right) => {
      const folders = Number(right.isDirectory()) - Number(left.isDirectory());
      return folders || left.name.localeCompare(right.name);
    })
    .slice(0, DIRECTORY_ENTRY_LIMIT);
  const lines = yield* Effect.forEach(
    shown,
    (entry) => {
      if (entry.isDirectory()) return Effect.succeed(`${entry.name}/`);
      if (entry.isSymbolicLink()) return Effect.succeed(`${entry.name}@`);
      return Effect.promise(() =>
        stat(path.join(directory, entry.name)).then(
          (info) => `${entry.name}  ${sizeText(info.size)}`,
          () => entry.name,
        ),
      );
    },
    { concurrency: 32 },
  );
  const more = entries.length > shown.length ? `\n[${entries.length - shown.length} more entries left out]` : "";
  return capText(`${directory} (${entries.length} entries)\n${lines.join("\n")}${more}`);
});

function isWebTarget(target: string): boolean {
  if (!URL.canParse(target)) return false;
  const protocol = new URL(target).protocol;
  return protocol === "http:" || protocol === "https:" || protocol === "mailto:";
}

function imageResult(image: ClientComputerImage, text: string): ClientComputerResult {
  return { text: `${text} (${image.width}x${image.height})`, image: image.base64 };
}

type ClientComputerDeviceCommand = Exclude<
  ClientComputerCommand,
  { kind: "rename" } | { kind: "computer_use" } | { kind: "computer_tools" }
>;

function runKey(serverId: string, id: string): string {
  return `${serverId}\n${id}`;
}

const runClientComputerCommand = Effect.fn("ClientComputer.run")(function* (
  machine: ClientComputerMachine,
  device: ClientComputerDevice,
  command: ClientComputerDeviceCommand,
) {
  const resolve = (input: string) => resolveComputerPath(input, machine.home, machine.platform);
  switch (command.kind) {
    case "run": {
      const cwd = command.cwd === null ? machine.home : resolve(command.cwd);
      const info = yield* io(cwd, () => stat(cwd));
      if (!info.isDirectory()) return yield* failed("failed", `${cwd} is not a folder.`);
      const outcome = yield* runShell(machine, command.command, cwd, command.timeoutMs);
      return { text: runText(outcome, command.timeoutMs), image: null };
    }
    case "read_file": {
      const file = resolve(command.path);
      const info = yield* io(file, () => stat(file));
      if (info.isDirectory()) return yield* failed("failed", `${file} is a folder. Use list_directory.`);
      if (!info.isFile()) return yield* failed("failed", `${file} is not a regular file.`);
      if (IMAGE_EXTENSIONS.has(path.extname(file).toLowerCase()) && info.size <= IMAGE_FILE_LIMIT_BYTES) {
        const image = yield* io(file, () => device.imageFile(file));
        if (image) return imageResult(image, `Picture ${file}, ${sizeText(info.size)}`);
      }
      return { text: yield* readTextFile(file, info.size), image: null };
    }
    case "write_file": {
      const file = resolve(command.path);
      yield* io(path.dirname(file), () => mkdir(path.dirname(file), { recursive: true }));
      yield* io(file, () =>
        command.append ? appendFile(file, command.text, "utf8") : writeFile(file, command.text, "utf8"),
      );
      const bytes = Buffer.byteLength(command.text, "utf8");
      return { text: `${command.append ? "Added" : "Wrote"} ${sizeText(bytes)} to ${file}.`, image: null };
    }
    case "list_directory":
      return { text: yield* listDirectory(resolve(command.path)), image: null };
    case "open": {
      const target = isWebTarget(command.target) ? command.target : resolve(command.target);
      yield* io(target, () => device.open(target));
      return { text: `Opened ${target}.`, image: null };
    }
    case "screenshot": {
      const image = yield* device.screenshot().pipe(Effect.mapError((cause) => failed("failed", cause.message)));
      return imageResult(image, "Screenshot of the main display");
    }
  }
});

function computerPlatform(platform: NodeJS.Platform): ClientComputerPlatform | null {
  return isOneOf(CLIENT_COMPUTER_PLATFORMS, platform) ? platform : null;
}

function answerFor(id: string, exit: ClientComputerResult | ClientComputerFailed): ClientComputerAnswer {
  if (exit instanceof ClientComputerFailed) return { id, ok: false, error: exit.message, code: exit.code };
  return { id, ok: true, result: exit };
}

export class ClientComputerClient {
  readonly #servers: ClientComputerServers;
  readonly #device: ClientComputerDevice;
  readonly #machine: ClientComputerMachine;
  readonly #computerUse: RemoteComputerUse | null;
  readonly #sent = new Map<string, { connectionSequence: number; body: string | null }>();
  readonly #posting = new Map<string, Fiber.Fiber<void>>();
  readonly #waiting = new Set<() => void>();
  readonly #allowed = new Map<string, Set<string>>();
  readonly #running = new Map<string, { serverId: string; fiber: Fiber.Fiber<void> }>();
  readonly #approvalTurn = Semaphore.makeUnsafe(1);
  readonly #refresh: ReturnType<typeof setInterval>;
  #disposed = false;

  constructor(
    servers: ClientComputerServers,
    device: ClientComputerDevice,
    machine: ClientComputerMachine,
    computerUse: RemoteComputerUse | null = null,
  ) {
    this.#servers = servers;
    this.#device = device;
    this.#machine = machine;
    this.#computerUse = computerUse;
    this.#refresh = setInterval(() => this.#announce(true), PRESENCE_REFRESH_MS);
    this.#refresh.unref?.();
  }

  readonly reconcile = (): void => {
    this.#announce(false);
    for (const check of [...this.#waiting]) check();
  };

  readonly receive = (serverId: string, event: ClientComputerEvent): void => {
    if (this.#disposed) return;
    const key = runKey(serverId, event.id);
    if ("cancel" in event) {
      this.#interrupt(key);
      return;
    }
    if (this.#running.has(key)) return;
    const fiber = Effect.runFork(this.#handle(serverId, event));
    this.#running.set(key, { serverId, fiber });
    fiber.addObserver(() => {
      if (this.#running.get(key)?.fiber === fiber) this.#running.delete(key);
    });
  };

  dispose(): void {
    if (this.#disposed) return;
    this.#disposed = true;
    clearInterval(this.#refresh);
    for (const key of [...this.#running.keys()]) this.#interrupt(key);
    for (const serverId of this.#sent.keys()) this.#postPresence(serverId, { sharing: false });
    this.#sent.clear();
  }

  #interrupt(key: string): void {
    const running = this.#running.get(key);
    if (!running) return;
    this.#running.delete(key);
    Effect.runFork(Fiber.interrupt(running.fiber));
  }

  #info(serverId: string, access: ClientComputerAccess): ClientComputerInfo | null {
    const platform = computerPlatform(this.#machine.platform);
    if (platform === null) return null;
    return {
      id: this.#servers.computerId().slice(0, CLIENT_COMPUTER_LIMITS.computerId),
      name: this.#servers.computerName().slice(0, CLIENT_COMPUTER_LIMITS.name),
      platform,
      home: this.#machine.home.slice(0, CLIENT_COMPUTER_LIMITS.path),
      shell: shellCommand(this.#machine).name.slice(0, CLIENT_COMPUTER_LIMITS.shell),
      access,
      ...(this.#computerUseOn(serverId) ? { computerUse: true as const } : {}),
    };
  }

  #computerUseOn(serverId: string): boolean {
    return this.#computerUse?.available() === true && this.#servers.computerUseHost(serverId);
  }

  #announce(refresh: boolean): void {
    if (this.#disposed) return;
    const shared = new Set(this.#servers.sharedServerIds());
    for (const serverId of shared) {
      const { connectionSequence, capabilitiesPending, savedAccess } = this.#servers.connection(serverId);
      if (savedAccess === "full") this.#allowed.delete(serverId);
      if (capabilitiesPending) continue;
      const access = this.#servers.access(serverId);
      const computer = access === null ? null : this.#info(serverId, access);
      if (computer === null) continue;
      const presence: ClientComputerPresence = { sharing: true, computer };
      const body = JSON.stringify(presence);
      const previous = this.#sent.get(serverId);
      if (!refresh && previous?.connectionSequence === connectionSequence && previous.body === body) continue;
      this.#sent.set(serverId, { connectionSequence, body });
      this.#postPresence(serverId, presence);
    }
    const known = [
      ...this.#sent.keys(),
      ...this.#allowed.keys(),
      ...[...this.#running.values()].map((run) => run.serverId),
    ];
    for (const serverId of new Set(known)) {
      if (shared.has(serverId)) continue;
      this.#sent.delete(serverId);
      this.#stopSharing(serverId);
      this.#postPresence(serverId, { sharing: false });
    }
  }

  #postPresence(serverId: string, presence: ClientComputerPresence): void {
    const previous = this.#posting.get(serverId);
    const entry = this.#sent.get(serverId);
    const fiber = Effect.runFork(
      Effect.gen({ self: this }, function* () {
        if (previous) yield* Fiber.await(previous);
        if (presence.sharing && (this.#sent.get(serverId) !== entry || this.#servers.access(serverId) === null)) return;
        const sent = yield* this.#post(serverId, CLIENT_COMPUTER_ROUTES.presence, presence);
        if (!sent && presence.sharing && entry && this.#sent.get(serverId) === entry) entry.body = null;
      }),
    );
    this.#posting.set(serverId, fiber);
    fiber.addObserver(() => {
      if (this.#posting.get(serverId) === fiber) this.#posting.delete(serverId);
    });
  }

  #stopSharing(serverId: string): void {
    this.#allowed.delete(serverId);
    this.#computerUse?.endServer(serverId);
    for (const [key, running] of [...this.#running]) if (running.serverId === serverId) this.#interrupt(key);
  }

  #post(serverId: string, route: string, body: unknown): Effect.Effect<boolean> {
    return this.#servers.post(serverId, route, body).pipe(
      Effect.as(true),
      Effect.catch(() => Effect.succeed(false)),
    );
  }

  #handle(serverId: string, event: ClientComputerCommandEvent): Effect.Effect<void> {
    const deadline = Date.now() + CLIENT_COMPUTER_APPROVAL_MS;
    return this.#answer(serverId, event, deadline).pipe(
      Effect.catch((error) => Effect.succeed(error)),
      Effect.catchDefect((defect) => Effect.succeed(failed("failed", causeText(defect)))),
      Effect.flatMap((exit) => this.#post(serverId, CLIENT_COMPUTER_ROUTES.result, answerFor(event.id, exit))),
      Effect.asVoid,
    );
  }

  #waitForConnection(serverId: string, sequence: number, deadline: number) {
    const expires = Math.min(deadline, Date.now() + CONNECTION_CHECK_MS);
    const unavailable = () => Effect.fail(connectionUnavailable());
    return Effect.callback<void, ClientComputerFailed>((resume) => {
      const check = () => {
        const current = this.#servers.connection(serverId);
        if (current.connectionSequence === sequence && current.capabilitiesPending) return;
        this.#waiting.delete(check);
        if (current.connectionSequence !== sequence || Date.now() >= expires || this.#servers.access(serverId) === null)
          resume(unavailable());
        else resume(Effect.void);
      };
      this.#waiting.add(check);
      check();
      return Effect.sync(() => {
        this.#waiting.delete(check);
      });
    }).pipe(Effect.timeoutOrElse({ duration: Math.max(0, expires - Date.now()), orElse: unavailable }));
  }

  #checkAccess(serverId: string, sequence: number): Effect.Effect<void, ClientComputerFailed> {
    const current = this.#servers.connection(serverId);
    if (current.connectionSequence !== sequence || current.capabilitiesPending)
      return Effect.fail(connectionUnavailable());
    if (this.#servers.access(serverId) === null) return Effect.fail(failed("not-shared", ""));
    return Effect.void;
  }

  #answer(
    serverId: string,
    event: ClientComputerCommandEvent,
    deadline: number,
  ): Effect.Effect<ClientComputerResult, ClientComputerFailed> {
    const self = this;
    const { connectionSequence, capabilitiesPending } = this.#servers.connection(serverId);
    return Effect.gen(function* () {
      if (capabilitiesPending) {
        if (!self.#servers.sharedServerIds().includes(serverId)) return yield* failed("not-shared", "");
        yield* self.#waitForConnection(serverId, connectionSequence, deadline);
      }
      yield* self.#checkAccess(serverId, connectionSequence);
      const command = event.command;
      if (command.kind === "computer_tools") {
        const computerUse = yield* self.#computerUseFor(serverId);
        return yield* computerUse.tools(command.tool);
      }
      if (command.kind === "computer_use") {
        const computerUse = yield* self.#computerUseFor(serverId);
        const agent = self.#computerUseAgent(serverId, event);
        const refused = computerUse.refusal(agent, command.tool);
        if (refused !== null) return yield* refused;
        yield* self.#approve(serverId, event, deadline, connectionSequence);
        yield* self.#checkAccess(serverId, connectionSequence);
        return yield* computerUse.call(agent, command.tool, command.arguments);
      }
      yield* self.#approve(serverId, event, deadline, connectionSequence);
      yield* self.#checkAccess(serverId, connectionSequence);
      if (command.kind === "rename") return yield* self.#rename(command.name);
      return yield* runClientComputerCommand(self.#machine, self.#device, command);
    });
  }

  #computerUseFor(serverId: string): Effect.Effect<RemoteComputerUse, ClientComputerFailed> {
    const computerUse = this.#computerUse;
    if (computerUse === null || !this.#computerUseOn(serverId))
      return Effect.fail(failed("failed", "Computer Use is not ready on this computer."));
    return Effect.succeed(computerUse);
  }

  #computerUseAgent(serverId: string, event: ClientComputerCommandEvent): RemoteComputerUseAgent {
    return {
      serverId,
      serverName: this.#servers.serverName(serverId),
      agentId: event.agentId,
      agentName: event.agentName,
      agentColor: event.agentColor,
    };
  }

  #preapproved(serverId: string, event: ClientComputerCommandEvent): boolean {
    if (event.command.kind !== "computer_use")
      return this.#servers.access(serverId) === "full" || this.#allowed.get(serverId)?.has(event.agentId) === true;
    const computerUse = this.#computerUse;
    if (computerUse === null || computerUse.stopped(serverId, event.agentId)) return false;
    return this.#servers.access(serverId) === "full" || this.#allowed.get(serverId)?.has(event.agentId) === true;
  }

  #rename(name: string): Effect.Effect<ClientComputerResult, ClientComputerFailed> {
    const previous = this.#servers.computerName();
    return this.#servers.renameComputer(name).pipe(
      Effect.mapError((cause) => failed("failed", cause.message)),
      Effect.map(() => ({
        text: `Renamed the computer "${previous}" to "${this.#servers.computerName()}". All servers that it shares with see the new name.`,
        image: null,
      })),
    );
  }

  #approve(
    serverId: string,
    event: ClientComputerCommandEvent,
    deadline: number,
    sequence: number,
  ): Effect.Effect<void, ClientComputerFailed> {
    if (this.#preapproved(serverId, event)) return Effect.void;
    const decision = Effect.gen({ self: this }, function* () {
      yield* this.#checkAccess(serverId, sequence);
      if (this.#preapproved(serverId, event)) return;
      if (hiddenFromApproval(event.command))
        return yield* failed(
          "failed",
          event.command.kind === "computer_use" ? COMPUTER_USE_HIDDEN_FROM_APPROVAL : HIDDEN_FROM_APPROVAL,
        );
      if (Date.now() >= deadline) return yield* failed("timeout", "");
      const answer = yield* this.#askPerson(serverId, event, deadline);
      if (answer === "deny") return yield* failed("denied", "");
      if (answer === "always") {
        yield* this.#checkAccess(serverId, sequence);
        const allowed = this.#allowed.get(serverId) ?? new Set<string>();
        allowed.add(event.agentId);
        this.#allowed.set(serverId, allowed);
      }
    });
    return this.#approvalTurn.withPermits(1)(decision);
  }

  #askPerson(
    serverId: string,
    event: ClientComputerCommandEvent,
    deadline: number,
  ): Effect.Effect<ClientComputerApproval, ClientComputerFailed> {
    return Effect.callback<ClientComputerApproval, ClientComputerFailed>((resume) => {
      const controller = new AbortController();
      const expiry = setTimeout(() => controller.abort(), Math.max(0, deadline - Date.now()));
      const request = {
        serverName: this.#servers.serverName(serverId),
        agentName: event.agentName,
        command: event.command,
      };
      this.#device.approve(request, controller.signal).then(
        (answer) => {
          clearTimeout(expiry);
          if (!controller.signal.aborted) resume(Effect.succeed(answer));
          else
            resume(
              Effect.fail(this.#servers.access(serverId) === null ? failed("not-shared", "") : failed("timeout", "")),
            );
        },
        () => {
          clearTimeout(expiry);
          resume(Effect.fail(failed("timeout", "")));
        },
      );
      return Effect.sync(() => {
        clearTimeout(expiry);
        controller.abort();
      });
    });
  }
}
