import { createHash, randomUUID } from "node:crypto";
import { type DynamicRecord, isDynamicRecord, isString, isValueArray } from "@openbot/contracts/runtime-values";
import { CLIENT_COMPUTER_LIMITS, type ClientComputerResult } from "@openbot/contracts/team-protocol/client-computer-v1";
import { Effect, Semaphore } from "effect";
import { ClientComputerFailed } from "../backend/agent/client-computer-tools";
import { HIDDEN_TOOLS } from "./cua-driver-action-tap";
import { type CuaDriverAnswer, CuaDriverDaemonClient } from "./cua-driver-daemon-client";

const REMOTE_TURN_ID = "shared-computer";
const REMOTE_SESSION_IDLE_MS = 300_000;
const CALL_TIMEOUT_MS = 90_000;
const LIST_TIMEOUT_MS = 10_000;
const MAX_ANSWER_BYTES = 48 * 1024 * 1024;
const SCREENSHOT_SIDE = 1568;
const SCREENSHOT_TOOLS = new Set(["get_window_state"]);
const SCREENSHOT_SIZE_ARGUMENTS = ["max_image_dimension", "max_dimension"];
const DESCRIPTION_LIMIT = 160;

const REMOTE_HIDDEN_TOOLS: ReadonlySet<string> = new Set([
  ...HIDDEN_TOOLS,
  "set_config",
  "get_config",
  "check_for_update",
  "install_ffmpeg",
  "start_recording",
  "stop_recording",
  "replay_trajectory",
  "start_session",
  "end_session",
  "agent_display",
]);

export interface RemoteComputerUseAgent {
  serverId: string;
  serverName: string;
  agentId: string;
  agentName: string;
  agentColor: string | null;
}

export interface RemoteComputerUseLabel {
  name: string;
  color: string | null;
}

export interface ComputerUseImage {
  base64: string;
  width: number;
  height: number;
  sourceWidth: number;
  sourceHeight: number;
}

export interface RemoteComputerUseDriver {
  listAddress(): string | null;
  addressFor(tapId: string): string | null;
  turnStarted(tapId: string, threadId: string): void;
  turnEnded(tapId: string, threadId: string): void;
  stopAgent(tapId: string): Effect.Effect<void>;
  encodeImage(data: Buffer): ComputerUseImage | null;
}

interface RemoteSession {
  agent: RemoteComputerUseAgent;
  client: CuaDriverDaemonClient;
  idle: ReturnType<typeof setTimeout> | undefined;
  turn: Semaphore.Semaphore;
  started: boolean;
}

export function remoteComputerUseId(serverId: string, agentId: string): string {
  return `remote:${serverId}:${agentId}`;
}

function driverSessionId(tapId: string): string {
  return `openbot-remote-${createHash("sha256").update(tapId).digest("hex").slice(0, 12)}-${randomUUID().slice(0, 8)}`;
}

function failed(message: string): ClientComputerFailed {
  return new ClientComputerFailed({ code: "failed", message: message.slice(0, CLIENT_COMPUTER_LIMITS.error) });
}

function cappedText(value: string): string {
  const limit = CLIENT_COMPUTER_LIMITS.resultText - 200;
  if (value.length <= limit) return value;
  return `${value.slice(0, limit)}\n[${value.length - limit} characters left out]`;
}

function withScreenshotSize(tool: string, args: DynamicRecord): DynamicRecord {
  if (!SCREENSHOT_TOOLS.has(tool) || SCREENSHOT_SIZE_ARGUMENTS.some((name) => name in args)) return args;
  return { ...args, max_image_dimension: SCREENSHOT_SIDE };
}

function contentItems(result: DynamicRecord): DynamicRecord[] {
  return isValueArray(result.content) ? result.content.filter(isDynamicRecord) : [];
}

function answerText(result: DynamicRecord): string {
  const texts = contentItems(result)
    .filter((item) => item.type === "text" && isString(item.text))
    .map((item) => String(item.text));
  if (texts.length) return texts.join("\n");
  return result.structuredContent === undefined ? "" : JSON.stringify(result.structuredContent);
}

function answerImage(result: DynamicRecord): Buffer | null {
  const image = contentItems(result)
    .filter((item) => item.type === "image" && isString(item.data))
    .at(-1);
  return image && isString(image.data) ? Buffer.from(image.data, "base64") : null;
}

function imageNote(image: ComputerUseImage | null): string {
  if (image === null)
    return "The screenshot was too large to send. Call again with a smaller max_image_dimension, such as 1024.";
  if (image.width === image.sourceWidth && image.height === image.sourceHeight) return "";
  return `The screenshot was scaled from ${image.sourceWidth}x${image.sourceHeight} to ${image.width}x${image.height} to send it. Coordinates of the tools stay in the ${image.sourceWidth}x${image.sourceHeight} pixels: multiply by ${(image.sourceWidth / image.width).toFixed(4)}, or call again with max_image_dimension ${Math.max(image.width, image.height)}.`;
}

function toolLine(tool: DynamicRecord): string | null {
  if (!isString(tool.name) || REMOTE_HIDDEN_TOOLS.has(tool.name)) return null;
  const description = isString(tool.description) ? tool.description.replace(/\s+/gu, " ").trim() : "";
  const short =
    description.length > DESCRIPTION_LIMIT ? `${description.slice(0, DESCRIPTION_LIMIT - 1)}…` : description;
  return short ? `${tool.name}: ${short}` : tool.name;
}

function listedTools(result: unknown): DynamicRecord[] {
  return isDynamicRecord(result) && isValueArray(result.tools) ? result.tools.filter(isDynamicRecord) : [];
}

function closed(reader: CuaDriverDaemonClient): Effect.Effect<void> {
  return Effect.ignore(reader.close());
}

function warmedClose(reader: CuaDriverDaemonClient): Effect.Effect<void> {
  return Effect.ignore(reader.call("list_windows", {})).pipe(Effect.ensuring(closed(reader)));
}

export class RemoteComputerUse {
  readonly #driver: RemoteComputerUseDriver;
  readonly #sessions = new Map<string, RemoteSession>();
  readonly #listeners = new Set<() => void>();
  readonly #stopped = new Map<string, string>();

  constructor(driver: RemoteComputerUseDriver) {
    this.#driver = driver;
  }

  available(): boolean {
    return this.#driver.listAddress() !== null;
  }

  stopped(serverId: string, agentId: string): boolean {
    return this.#stopped.has(remoteComputerUseId(serverId, agentId));
  }

  active(): boolean {
    return this.#sessions.size > 0;
  }

  label(tapId: string): RemoteComputerUseLabel | null {
    const session = this.#sessions.get(tapId);
    return session ? { name: session.agent.agentName, color: session.agent.agentColor } : null;
  }

  onChanged(listener: () => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  stop(tapId: string): Effect.Effect<boolean> {
    const session = this.#sessions.get(tapId);
    if (!session) return Effect.succeed(false);
    this.#stopped.set(tapId, session.agent.serverId);
    return this.#driver
      .stopAgent(tapId)
      .pipe(Effect.ensuring(Effect.sync(() => this.#endIfCurrent(tapId, session))), Effect.as(true));
  }

  endServer(serverId: string): void {
    for (const [tapId, session] of [...this.#sessions])
      if (session.agent.serverId === serverId) this.#end(tapId, session);
    for (const [tapId, owner] of [...this.#stopped]) if (owner === serverId) this.#stopped.delete(tapId);
  }

  endAll(): void {
    for (const [tapId, session] of [...this.#sessions]) this.#end(tapId, session);
    this.#stopped.clear();
  }

  dispose(): void {
    this.endAll();
    this.#listeners.clear();
  }

  tools(tool: string | null): Effect.Effect<ClientComputerResult, ClientComputerFailed> {
    const address = this.#driver.listAddress();
    if (address === null) return Effect.fail(failed("Computer Use is not ready on this computer."));
    const reader = new CuaDriverDaemonClient(() => address, "openbot-remote-tools", {
      timeoutMs: LIST_TIMEOUT_MS,
      maxResponseBytes: MAX_ANSWER_BYTES,
    });
    return reader.listTools().pipe(
      Effect.mapError((error) => failed(error.message)),
      Effect.flatMap((result) => {
        const tools = listedTools(result).filter(
          (entry) => isString(entry.name) && !REMOTE_HIDDEN_TOOLS.has(entry.name),
        );
        if (tool === null) {
          const lines = tools.map(toolLine).filter((line) => line !== null);
          return Effect.succeed({
            text: cappedText(
              `Computer Use tools (call computer_tools with tool for the full input schema of one):\n${lines.join("\n")}`,
            ),
            image: null,
          });
        }
        const found = tools.find((entry) => entry.name === tool);
        if (!found) return Effect.fail(failed(`No Computer Use tool has the name "${tool}". Call computer_tools.`));
        return Effect.succeed({ text: cappedText(JSON.stringify(found)), image: null });
      }),
      Effect.ensuring(Effect.sync(() => Effect.runFork(tool === null ? warmedClose(reader) : closed(reader)))),
    );
  }

  refusal(agent: RemoteComputerUseAgent, tool: string): ClientComputerFailed | null {
    if (REMOTE_HIDDEN_TOOLS.has(tool)) return failed(`The tool "${tool}" is not available. Call computer_tools.`);
    if (this.#driver.addressFor(remoteComputerUseId(agent.serverId, agent.agentId)) === null)
      return failed("Computer Use is not ready on this computer.");
    return null;
  }

  call(
    agent: RemoteComputerUseAgent,
    tool: string,
    args: DynamicRecord,
  ): Effect.Effect<ClientComputerResult, ClientComputerFailed> {
    const tapId = remoteComputerUseId(agent.serverId, agent.agentId);
    const refused = this.refusal(agent, tool);
    if (refused !== null) return Effect.fail(refused);
    const session = this.#begin(tapId, agent);
    const run = Effect.suspend(() => {
      if (this.#sessions.get(tapId) !== session)
        return Effect.fail(failed("The person stopped Computer Use for this agent."));
      this.#touch(tapId, session);
      return this.#started(session).pipe(Effect.andThen(this.#call(session, tool, withScreenshotSize(tool, args))));
    });
    return session.turn
      .withPermits(1)(run)
      .pipe(Effect.ensuring(Effect.sync(() => this.#touch(tapId, session))));
  }

  #begin(tapId: string, agent: RemoteComputerUseAgent): RemoteSession {
    this.#stopped.delete(tapId);
    const session = this.#sessions.get(tapId);
    if (session) {
      session.agent = agent;
      this.#touch(tapId, session);
      return session;
    }
    const client = new CuaDriverDaemonClient(() => this.#driver.addressFor(tapId), driverSessionId(tapId), {
      timeoutMs: CALL_TIMEOUT_MS,
      maxResponseBytes: MAX_ANSWER_BYTES,
    });
    this.#driver.turnStarted(tapId, REMOTE_TURN_ID);
    const created: RemoteSession = { agent, client, idle: undefined, turn: Semaphore.makeUnsafe(1), started: false };
    this.#sessions.set(tapId, created);
    this.#touch(tapId, created);
    this.#changed();
    return created;
  }

  #call(
    session: RemoteSession,
    tool: string,
    args: DynamicRecord,
  ): Effect.Effect<ClientComputerResult, ClientComputerFailed> {
    return session.client.call(tool, args).pipe(
      Effect.mapError((error) => failed(error.message)),
      Effect.flatMap((answer) => this.#result(answer)),
    );
  }

  #started(session: RemoteSession): Effect.Effect<void, ClientComputerFailed> {
    if (session.started) return Effect.void;
    return this.#call(session, "start_session", {}).pipe(
      Effect.tap(() =>
        Effect.sync(() => {
          session.started = true;
        }),
      ),
      Effect.asVoid,
    );
  }

  #result(answer: CuaDriverAnswer): Effect.Effect<ClientComputerResult, ClientComputerFailed> {
    if (!answer.ok) return Effect.fail(failed(answer.error));
    if (!isDynamicRecord(answer.result)) return Effect.succeed({ text: "Done.", image: null });
    const text = answerText(answer.result);
    if (answer.result.isError === true) return Effect.fail(failed(text || "The tool reported an error."));
    const picture = answerImage(answer.result);
    const image = picture === null ? null : this.#driver.encodeImage(picture);
    const note = picture === null ? "" : imageNote(image);
    return Effect.succeed({
      text: cappedText([text, note].filter(Boolean).join("\n") || "Done."),
      image: image?.base64 ?? null,
    });
  }

  #touch(tapId: string, session: RemoteSession): void {
    if (this.#sessions.get(tapId) !== session) return;
    clearTimeout(session.idle);
    session.idle = this.#idleTimer(tapId, session);
  }

  #idleTimer(tapId: string, session: RemoteSession): ReturnType<typeof setTimeout> {
    const timer = setTimeout(() => this.#endIfCurrent(tapId, session), REMOTE_SESSION_IDLE_MS);
    timer.unref?.();
    return timer;
  }

  #endIfCurrent(tapId: string, session: RemoteSession): void {
    if (this.#sessions.get(tapId) === session) this.#end(tapId, session);
  }

  #end(tapId: string, session: RemoteSession): void {
    clearTimeout(session.idle);
    this.#sessions.delete(tapId);
    this.#driver.turnEnded(tapId, REMOTE_TURN_ID);
    Effect.runFork(Effect.ignore(session.client.close()));
    this.#changed();
  }

  #changed(): void {
    for (const listener of this.#listeners) listener();
  }
}
