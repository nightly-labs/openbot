import { randomUUID } from "node:crypto";
import type { IncomingMessage } from "node:http";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import type { Duplex } from "node:stream";
import { Worker } from "node:worker_threads";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import {
  BROWSER_VIEW_MAX_CLIPBOARD_TEXT,
  BROWSER_VIEW_PAGE_COPY_AFTER_INPUT_MS,
  type BrowserViewContextMenu,
  type BrowserViewDialog,
  type BrowserViewHostMessage,
  type BrowserViewSessionResponse,
  type BrowserViewViewport,
  browserViewClientAcksFrames,
  browserViewClientFrameSize,
  browserViewClientViewport,
  browserViewClientWantsContextMenu,
  browserViewClientWantsCursor,
  browserViewClientWantsDialog,
  browserViewClientWantsPageCopy,
  browserViewFrameBytes,
  browserViewStreamPath,
  browserViewStreamSessionId,
  decodeBrowserViewInput,
  encodeBrowserViewCopied,
  encodeBrowserViewFrame,
  encodeBrowserViewHostMessage,
  isBrowserViewUserAction,
} from "@openbot/contracts/team-protocol/browser-view-v1";
import { REMOTE_DESKTOP_MAX_SIGNAL_BYTES } from "@openbot/contracts/team-protocol/remote-stream-v1";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger, redactText } from "@openbot/logging";
import { Context, Deferred, Effect, Layer, Result, Semaphore } from "effect";
import type * as Ws from "ws";
import type { BrowserScreencastFrame } from "../backend/browser-cdp";
import type { BrowserHost } from "../backend/browser-host";
import { recordRestartActivity } from "../backend/restart-activity";
import { RemoteWorkflowError, remoteDecode } from "./remote-service-effects";
import { HttpError } from "./team-api/http-error";
import { rawDataSize, rawDataText } from "./ws-raw-data";

const requireModule = createRequire(import.meta.url);
const webSockets: typeof Ws = requireModule(join(dirname(requireModule.resolve("ws/package.json")), "index.js"));

const logger = createOpenBotLogger("browser-view");
const MAX_IMAGE_BYTES = REMOTE_DESKTOP_MAX_SIGNAL_BYTES - browserViewFrameBytes({ image: new Uint8Array() });
const MAX_BUFFERED_FRAME_BYTES = 4 * 1024 * 1024;
const MAX_FRAMES_IN_FLIGHT = 4;
const HELD_FRAME_DEADLINE_MS = 1_000;
const MAX_UNACKNOWLEDGED_FRAMES = 120;
const MAX_REMEMBERED_FRAMES = 4096;
const MAX_ACK_MESSAGE_BYTES = 128;
const MAX_DIALOG_ANSWER_BYTES = 256;

function forgetFramesBefore(sizes: Map<number, { width: number; height: number }>, drawn: number): void {
  for (const sequence of sizes.keys()) {
    if (sequence < drawn) sizes.delete(sequence);
  }
}

function wheelDirection(input: { deltaX: number; deltaY: number }): string {
  return Math.abs(input.deltaY) >= Math.abs(input.deltaX)
    ? `y${Math.sign(input.deltaY)}`
    : `x${Math.sign(input.deltaX)}`;
}

function clampedWheelDelta(value: number): number {
  const limit = INPUT_LIMITS.browserCoordinate;
  return Math.min(limit, Math.max(-limit, value));
}

function heldPointerAfter(held: ViewInput | null, next: HeldPointerInput): ViewInput | null {
  if (held === null) return next;
  if (held.type !== "pointer" || held.action !== next.action) return null;
  if (next.action === "move") return next;
  if (
    held.x !== next.x ||
    held.y !== next.y ||
    held.modifiers !== next.modifiers ||
    wheelDirection(held) !== wheelDirection(next)
  )
    return null;
  return {
    ...next,
    deltaX: clampedWheelDelta(held.deltaX + next.deltaX),
    deltaY: clampedWheelDelta(held.deltaY + next.deltaY),
  };
}

function framesInFlight(session: Pick<ManagedViewSession, "frameSizes" | "drawnSequence">) {
  let count = 0;
  for (const sequence of session.frameSizes.keys()) {
    if (sequence > session.drawnSequence) count += 1;
  }
  return count;
}
const MAX_SESSIONS = 4;
const UNCONNECTED_SESSION_TTL_MS = 60_000;
const MAX_INPUT_MESSAGE_BYTES = 6 * BROWSER_VIEW_MAX_CLIPBOARD_TEXT + 4 * 1024;

export interface BrowserViewGatewayOptions {
  browser: Pick<BrowserHost, "startView" | "dispatchViewInput" | "copyViewSelection" | "answerViewDialog">;
  authenticate: (token: string) => { id: string } | null;
  onInput?: () => void;
  maxSessions?: number;
  connectTimeoutMs?: number;
}

class BrowserViewPort extends Context.Service<
  BrowserViewPort,
  {
    start(
      ...args: Parameters<BrowserHost["startView"]>
    ): Effect.Effect<Effect.Success<ReturnType<BrowserHost["startView"]>>, RemoteWorkflowError>;
    input(...args: Parameters<BrowserHost["dispatchViewInput"]>): Effect.Effect<void, RemoteWorkflowError>;
    copy(...args: Parameters<BrowserHost["copyViewSelection"]>): Effect.Effect<string | null, RemoteWorkflowError>;
    answerDialog(...args: Parameters<BrowserHost["answerViewDialog"]>): Effect.Effect<void, RemoteWorkflowError>;
  }
>()("openbot/main/BrowserViewPort") {
  static layer(browser: BrowserViewGatewayOptions["browser"]) {
    return Layer.succeed(
      BrowserViewPort,
      BrowserViewPort.of({
        start: (...args) =>
          browser.startView(...args).pipe(Effect.mapError(({ cause }) => new RemoteWorkflowError({ cause }))),
        input: (...args) =>
          browser.dispatchViewInput(...args).pipe(Effect.mapError(({ cause }) => new RemoteWorkflowError({ cause }))),
        copy: (...args) =>
          browser.copyViewSelection(...args).pipe(Effect.mapError(({ cause }) => new RemoteWorkflowError({ cause }))),
        answerDialog: (...args) =>
          browser.answerViewDialog(...args).pipe(Effect.mapError(({ cause }) => new RemoteWorkflowError({ cause }))),
      }),
    );
  }
}

type ViewInput = Parameters<BrowserHost["dispatchViewInput"]>[1];
type HeldPointerInput = Extract<ViewInput, { type: "pointer" }> & { action: "move" | "wheel" };

function isHeldPointerInput(input: ViewInput): input is HeldPointerInput {
  return input.type === "pointer" && (input.action === "move" || input.action === "wheel");
}

interface ManagedViewSession {
  id: string;
  tabId: string;
  memberId: string;
  teamSessionId: string;
  socket: Ws.WebSocket | null;
  stopView: (() => Effect.Effect<void>) | null;
  lastFrame: BrowserScreencastFrame | null;
  encoder: Worker | null;
  encoding: BrowserScreencastFrame | null;
  encodeTimer: ReturnType<typeof setTimeout> | null;
  warnedAboutFrame: boolean;
  frameSizes: Map<number, { width: number; height: number }>;
  rememberFrames: boolean;
  drawnSequence: number;
  heldFrame: BrowserScreencastFrame | null;
  heldFrameTimer: ReturnType<typeof setTimeout> | null;
  input: Semaphore.Semaphore;
  waiting: number;
  heldPointer: ViewInput | null;
  views: Semaphore.Semaphore;
  reportCursor: boolean;
  reportContextMenu: boolean;
  viewport: BrowserViewViewport | null;
  frameSize: BrowserViewViewport | null;
  reportPageCopy: boolean;
  reportDialog: boolean;
  dialog: BrowserViewDialog | null;
  lastActionAt: number;
  connectTimer: ReturnType<typeof setTimeout> | null;
}

export class BrowserViewGateway {
  readonly #options: BrowserViewGatewayOptions;
  readonly #layer: Layer.Layer<BrowserViewPort>;
  readonly #operations = new Set<Deferred.Deferred<void>>();
  #stopping: Deferred.Deferred<void, RemoteWorkflowError> | null = null;
  readonly #webSockets = new webSockets.WebSocketServer({ noServer: true, maxPayload: MAX_INPUT_MESSAGE_BYTES });
  readonly #sessions = new Map<string, ManagedViewSession>();

  constructor(options: BrowserViewGatewayOptions) {
    this.#options = options;
    this.#layer = BrowserViewPort.layer(options.browser);
  }

  createSession(input: { memberId: string; teamSessionId: string; tabId: string }): BrowserViewSessionResponse {
    if (this.#sessions.size >= (this.#options.maxSessions ?? MAX_SESSIONS)) {
      throw new HttpError(429, sourceText("error.backend.browserViewLimit"));
    }
    const id = randomUUID().replaceAll("-", "");
    const session: ManagedViewSession = {
      id,
      tabId: input.tabId,
      memberId: input.memberId,
      teamSessionId: input.teamSessionId,
      socket: null,
      stopView: null,
      lastFrame: null,
      encoder: null,
      encoding: null,
      encodeTimer: null,
      warnedAboutFrame: false,
      frameSizes: new Map(),
      rememberFrames: false,
      drawnSequence: 0,
      heldFrame: null,
      heldFrameTimer: null,
      input: Semaphore.makeUnsafe(1),
      waiting: 0,
      heldPointer: null,
      views: Semaphore.makeUnsafe(1),
      reportCursor: false,
      reportContextMenu: false,
      viewport: null,
      frameSize: null,
      reportPageCopy: false,
      reportDialog: false,
      dialog: null,
      lastActionAt: 0,
      connectTimer: null,
    };
    const connectTimeoutMs = this.#options.connectTimeoutMs ?? UNCONNECTED_SESSION_TTL_MS;
    session.connectTimer = setTimeout(() => {
      session.connectTimer = null;
      if (!session.socket && this.#sessions.get(id) === session) {
        this.#dispatch(this.#closeSession(session, "The browser view connection timed out."));
      }
    }, connectTimeoutMs);
    session.connectTimer.unref?.();
    this.#sessions.set(id, session);
    return { id, tabId: input.tabId, streamPath: browserViewStreamPath(id) };
  }

  readonly closeMemberSession = Effect.fn("BrowserViewGateway.closeMemberSession")(
    function* (
      this: BrowserViewGateway,
      id: string,
      memberId: string,
    ): Effect.fn.Return<boolean, RemoteWorkflowError, BrowserViewPort> {
      const session = this.#sessions.get(id);
      if (!session || session.memberId !== memberId) return false;
      yield* this.#closeSession(session, "The browser view was closed.");
      return true;
    },
    (operation) => this.#provide(operation),
  ).bind(this);

  activeViewCount(): number {
    let count = 0;
    for (const session of this.#sessions.values()) {
      if (session.socket) count += 1;
    }
    return count;
  }

  readonly revokeTeamSession = Effect.fn("BrowserViewGateway.revokeTeamSession")(
    function* (
      this: BrowserViewGateway,
      teamSessionId: string,
    ): Effect.fn.Return<void, RemoteWorkflowError, BrowserViewPort> {
      for (const session of [...this.#sessions.values()]) {
        if (session.teamSessionId === teamSessionId) yield* this.#closeSession(session, "Team access ended.");
      }
    },
    (operation) => this.#provide(operation),
  ).bind(this);

  readonly closeRefusedSessions = Effect.fn("BrowserViewGateway.closeRefusedSessions")(
    function* (
      this: BrowserViewGateway,
      refused: (view: { memberId: string; tabId: string }) => boolean,
    ): Effect.fn.Return<void, RemoteWorkflowError, BrowserViewPort> {
      for (const session of [...this.#sessions.values()]) {
        if (refused(session)) yield* this.#closeSession(session, "Access to the agent ended.");
      }
    },
    (operation) => this.#provide(operation),
  ).bind(this);

  readonly stop = Effect.fn("BrowserViewGateway.stop")(function* (this: BrowserViewGateway) {
    if (this.#stopping) return yield* Deferred.await(this.#stopping);
    const stopped = Deferred.makeUnsafe<void, RemoteWorkflowError>();
    this.#stopping = stopped;
    return yield* Effect.gen({ self: this }, function* () {
      for (const session of [...this.#sessions.values()]) {
        yield* this.#closeSession(session, "The host stopped.");
      }
      while (this.#operations.size > 0) {
        yield* Effect.all([...this.#operations].map(Deferred.await), { concurrency: "unbounded" });
      }
    }).pipe(
      Effect.provide(this.#layer),
      Effect.onExit((exit) =>
        Effect.sync(() => {
          Deferred.doneUnsafe(stopped, exit);
          this.#stopping = null;
        }),
      ),
    );
  }, Effect.uninterruptible).bind(this);

  handlesUpgrade(url: URL): boolean {
    return browserViewStreamSessionId(url.pathname) !== null;
  }

  handleUpgrade(request: IncomingMessage, socket: Duplex, head: Buffer, url: URL): void {
    const sessionId = browserViewStreamSessionId(url.pathname);
    const session = sessionId ? this.#sessions.get(sessionId) : undefined;
    if (this.#stopping || !session || !this.#authorized(request, session)) {
      socket.write("HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n");
      socket.destroy();
      return;
    }
    session.rememberFrames = browserViewClientAcksFrames(url);
    session.reportCursor = browserViewClientWantsCursor(url);
    session.reportContextMenu = browserViewClientWantsContextMenu(url);
    session.reportPageCopy = browserViewClientWantsPageCopy(url);
    session.reportDialog = browserViewClientWantsDialog(url);
    session.viewport = browserViewClientViewport(url);
    session.frameSize = browserViewClientFrameSize(url);
    this.#webSockets.handleUpgrade(request, socket, head, (client) => this.#dispatch(this.#connect(session, client)));
  }

  #authorized(request: IncomingMessage, session: ManagedViewSession): boolean {
    const remoteSession = request.headers["x-openbot-webrtc-session"];
    if (remoteSession === session.teamSessionId) return true;
    const protocols = (request.headers["sec-websocket-protocol"] ?? "").split(",").map((value) => value.trim());
    const encodedToken = protocols.find((value) => value.startsWith("openbot-token."));
    const token = encodedToken?.slice("openbot-token.".length) ?? "";
    if (!token || token.length > 512) return false;
    return this.#options.authenticate(token)?.id === session.memberId;
  }

  readonly #connect = Effect.fn("BrowserViewGateway.connect")(function* (
    this: BrowserViewGateway,
    session: ManagedViewSession,
    client: Ws.WebSocket,
  ): Effect.fn.Return<void, RemoteWorkflowError, BrowserViewPort> {
    if (session.connectTimer) {
      clearTimeout(session.connectTimer);
      session.connectTimer = null;
    }
    if (session.socket) session.socket.close(1000, "The browser view moved to a new connection.");
    session.socket = client;
    this.#resetFrames(session);
    session.frameSizes.clear();
    session.drawnSequence = 0;
    session.dialog = null;
    recordRestartActivity();
    client.on("message", (data, binary) => {
      if (binary || session.socket !== client) return;
      if (this.#answerDialog(session, data)) return;
      this.#noteDrawnFrame(session, client, data);
      session.waiting += 1;
      this.#dispatch(
        session.input.withPermits(1)(
          Effect.suspend(() => {
            session.waiting -= 1;
            return this.#handleInput(session, data);
          }).pipe(Effect.ensuring(this.#sendHeldPointer(session, false))),
        ),
      );
    });
    client.once("close", () => this.#dispatch(this.#detach(session, client)));
    client.once("error", () => this.#dispatch(this.#detach(session, client)));
    return yield* Effect.gen({ self: this }, function* () {
      const previousView = session.stopView;
      session.stopView = null;
      if (previousView) yield* previousView();
      if (session.socket !== client) return;
      const browser = yield* BrowserViewPort;
      const stopView = yield* browser.start(
        session.tabId,
        (frame) => {
          if (session.socket !== client) return;
          if (session.encoding) {
            session.heldFrame = frame;
            return;
          }
          if (session.rememberFrames && framesInFlight(session) >= MAX_FRAMES_IN_FLIGHT) {
            this.#holdFrame(session, client, frame);
            return;
          }
          this.#forgetHeldFrame(session);
          if (!this.#sendFrame(session, client, frame) && session.rememberFrames)
            this.#holdFrame(session, client, frame);
        },
        (reason) => {
          this.#dispatch(this.#closeSession(session, reason));
        },
        {
          ...(session.reportCursor
            ? { onCursor: (cursor) => this.#send(session, client, { type: "cursor", cursor }) }
            : {}),
          ...(session.viewport ? { viewport: session.viewport } : {}),
          onDialog: (dialog) => {
            if (session.socket !== client) return;
            session.dialog = dialog;
            if (session.reportDialog) this.#send(session, client, { type: "dialog", dialog });
          },
          ...(session.frameSize ? { frameSize: session.frameSize } : {}),
          ...(session.reportPageCopy
            ? {
                onPageCopy: (text: string) => {
                  if (Date.now() - session.lastActionAt > BROWSER_VIEW_PAGE_COPY_AFTER_INPUT_MS) return;
                  if (text.length > 0 && text.length <= BROWSER_VIEW_MAX_CLIPBOARD_TEXT)
                    this.#send(session, client, { type: "pageCopied", text });
                },
              }
            : {}),
        },
      );
      if (session.socket === client) session.stopView = stopView;
      else yield* stopView();
    }).pipe(
      Effect.catch(({ cause: error }) =>
        Effect.gen({ self: this }, function* () {
          client.close(1011, redactText(String(error instanceof Error ? error.message : error)).slice(0, 120));
          yield* this.#detach(session, client);
        }),
      ),
      session.views.withPermits(1),
    );
  });

  readonly #handleInput = Effect.fn("BrowserViewGateway.handleInput")(function* (
    this: BrowserViewGateway,
    session: ManagedViewSession,
    data: Ws.RawData,
  ): Effect.fn.Return<void, RemoteWorkflowError, BrowserViewPort> {
    if (!session.socket) return;
    if (rawDataSize(data) > MAX_INPUT_MESSAGE_BYTES) return;

    const attempt1 = yield* remoteDecode(() => decodeBrowserViewInput(rawDataText(data))).pipe(Effect.result);
    if (Result.isFailure(attempt1)) {
      session.socket?.close(1008, "Invalid browser view input.");
      return;
    }
    const input = attempt1.success;
    if (input.type === "ack") {
      if (!session.frameSizes.has(input.sequence)) return;
      forgetFramesBefore(session.frameSizes, input.sequence);
      return;
    }
    if (input.type === "dialog") return;
    if (session.dialog) {
      if (input.type === "copy" && session.socket.readyState === webSockets.WebSocket.OPEN)
        session.socket.send(encodeBrowserViewCopied({ type: "copied", text: "" }));
      return;
    }
    this.#options.onInput?.();
    if (isBrowserViewUserAction(input)) session.lastActionAt = Date.now();
    if (input.type === "copy") {
      const client = session.socket;
      const browser = yield* BrowserViewPort;
      const text = yield* browser
        .copy(session.tabId, BROWSER_VIEW_MAX_CLIPBOARD_TEXT)
        .pipe(Effect.catch(() => Effect.succeed("")));
      if (session.socket !== client || client.readyState !== webSockets.WebSocket.OPEN) return;
      client.send(encodeBrowserViewCopied(text === null ? { type: "copyTooLarge" } : { type: "copied", text }));
      return;
    }
    let dispatched: ViewInput = input;
    if (input.type === "pointer") {
      const { sequence, ...pointer } = input;
      const frame = sequence === undefined ? session.lastFrame : session.frameSizes.get(sequence);
      if (!frame) return;
      if (sequence !== undefined) forgetFramesBefore(session.frameSizes, sequence);
      dispatched = { ...pointer, x: pointer.x * frame.width, y: pointer.y * frame.height };
    }
    if (isHeldPointerInput(dispatched)) {
      const held = heldPointerAfter(session.heldPointer, dispatched);
      if (held) {
        session.heldPointer = held;
        return;
      }
      yield* this.#sendHeldPointer(session, true);
      session.heldPointer = dispatched;
      return;
    }
    yield* this.#sendHeldPointer(session, true);
    const browser = yield* BrowserViewPort;
    const client = session.socket;
    const onContextMenu =
      session.reportContextMenu && client
        ? (menu: BrowserViewContextMenu) => this.#send(session, client, { type: "context-menu", ...menu })
        : undefined;
    yield* browser
      .input(session.tabId, dispatched, onContextMenu, session.reportDialog)
      .pipe(Effect.catch(() => Effect.void));
  });

  readonly #sendHeldPointer = Effect.fn("BrowserViewGateway.sendHeldPointer")(function* (
    this: BrowserViewGateway,
    session: ManagedViewSession,
    beforeInput: boolean,
  ): Effect.fn.Return<void, never, BrowserViewPort> {
    const held = session.heldPointer;
    if (!held || (!beforeInput && session.waiting > 0)) return;
    session.heldPointer = null;
    if (!session.socket || session.dialog) return;
    const browser = yield* BrowserViewPort;
    yield* browser.input(session.tabId, held).pipe(Effect.catch(() => Effect.void));
  });

  #sendFrame(session: ManagedViewSession, client: Ws.WebSocket, frame: BrowserScreencastFrame): boolean {
    if (session.socket !== client || client.readyState !== webSockets.WebSocket.OPEN) return false;
    const last = session.lastFrame;
    if (
      last &&
      last.sequence === session.drawnSequence &&
      last.width === frame.width &&
      last.height === frame.height &&
      last.image.byteLength === frame.image.byteLength &&
      Buffer.compare(last.image, frame.image) === 0
    )
      return true;
    if (client.bufferedAmount > MAX_BUFFERED_FRAME_BYTES) return false;
    if (frame.image.byteLength <= MAX_IMAGE_BYTES) {
      this.#writeFrame(session, client, frame, frame.image);
      return true;
    }
    session.encoding = frame;
    try {
      if (!session.encoder) {
        const worker = new Worker(new URL("./browser-view-frame-worker.js", import.meta.url));
        session.encoder = worker;
        worker.on("message", (image: Uint8Array | null) => {
          if (session.encoder === worker) this.#encodedFrame(session, client, image);
        });
        const failed = () => {
          if (session.encoder === worker) this.#encoderFailed(session, client);
        };
        worker.once("error", failed);
        worker.once("exit", failed);
      }
      session.encodeTimer = setTimeout(() => this.#encoderFailed(session, client), 5000);
      session.encoder.postMessage({ image: frame.image, limit: MAX_IMAGE_BYTES });
    } catch {
      this.#encoderFailed(session, client);
    }
    return true;
  }

  #encoderFailed(session: ManagedViewSession, client: Ws.WebSocket): void {
    void session.encoder?.terminate();
    session.encoder = null;
    this.#encodedFrame(session, client, null);
  }

  #encodedFrame(session: ManagedViewSession, client: Ws.WebSocket, image: Uint8Array | null): void {
    const frame = session.encoding;
    if (session.encodeTimer) clearTimeout(session.encodeTimer);
    session.encodeTimer = null;
    session.encoding = null;
    if (!frame || session.socket !== client || client.readyState !== webSockets.WebSocket.OPEN) return;
    if (image && image.byteLength <= MAX_IMAGE_BYTES) {
      this.#writeFrame(session, client, frame, image);
    } else if (!session.warnedAboutFrame) {
      session.warnedAboutFrame = true;
      logger.warn("A browser view frame could not be compressed to the stream limit.");
    }
    this.#releaseHeldFrame(session, client, false);
  }

  #resetFrames(session: ManagedViewSession): void {
    this.#forgetHeldFrame(session);
    session.lastFrame = null;
    session.encoding = null;
    if (session.encodeTimer) clearTimeout(session.encodeTimer);
    session.encodeTimer = null;
    void session.encoder?.terminate();
    session.encoder = null;
  }

  #writeFrame(
    session: ManagedViewSession,
    client: Ws.WebSocket,
    frame: BrowserScreencastFrame,
    image: Uint8Array,
  ): void {
    client.send(encodeBrowserViewFrame({ ...frame, image }), { binary: true });
    session.lastFrame = frame;
    if (session.rememberFrames) {
      session.frameSizes.set(frame.sequence, { width: frame.width, height: frame.height });
      if (session.frameSizes.size > MAX_REMEMBERED_FRAMES || framesInFlight(session) > MAX_UNACKNOWLEDGED_FRAMES) {
        this.#dispatch(this.#closeSession(session, "The live view fell too far behind."));
      }
    }
  }

  #holdFrame(session: ManagedViewSession, client: Ws.WebSocket, frame: BrowserScreencastFrame): void {
    session.heldFrame = frame;
    if (session.heldFrameTimer) return;
    session.heldFrameTimer = setTimeout(() => {
      session.heldFrameTimer = null;
      this.#releaseHeldFrame(session, client, true);
    }, HELD_FRAME_DEADLINE_MS);
    session.heldFrameTimer.unref?.();
  }

  #releaseHeldFrame(session: ManagedViewSession, client: Ws.WebSocket, overdue: boolean): void {
    const held = session.heldFrame;
    if (!held || session.socket !== client || session.encoding) return;
    if (!overdue && framesInFlight(session) >= MAX_FRAMES_IN_FLIGHT) {
      this.#holdFrame(session, client, held);
      return;
    }
    this.#forgetHeldFrame(session);
    if (!this.#sendFrame(session, client, held)) this.#holdFrame(session, client, held);
  }

  #forgetHeldFrame(session: ManagedViewSession): void {
    if (session.heldFrameTimer) clearTimeout(session.heldFrameTimer);
    session.heldFrameTimer = null;
    session.heldFrame = null;
  }

  #noteDrawnFrame(session: ManagedViewSession, client: Ws.WebSocket, data: Ws.RawData): void {
    if (!session.rememberFrames || rawDataSize(data) > MAX_ACK_MESSAGE_BYTES) return;
    let input: ReturnType<typeof decodeBrowserViewInput>;
    try {
      input = decodeBrowserViewInput(rawDataText(data));
    } catch {
      return;
    }
    if (input.type !== "ack" || !session.frameSizes.has(input.sequence)) return;
    session.drawnSequence = Math.max(session.drawnSequence, input.sequence);
    this.#releaseHeldFrame(session, client, false);
  }

  #answerDialog(session: ManagedViewSession, data: Ws.RawData): boolean {
    if (!session.dialog || rawDataSize(data) > MAX_DIALOG_ANSWER_BYTES) return false;
    let input: ReturnType<typeof decodeBrowserViewInput>;
    try {
      input = decodeBrowserViewInput(rawDataText(data));
    } catch {
      return false;
    }
    if (input.type !== "dialog") return false;
    const { id, accept } = input;
    if (session.dialog?.id !== id) return true;
    this.#options.onInput?.();
    this.#dispatch(
      Effect.gen(function* () {
        const browser = yield* BrowserViewPort;
        yield* browser.answerDialog(session.tabId, id, accept).pipe(Effect.catch(() => Effect.void));
      }),
    );
    return true;
  }

  #send(session: ManagedViewSession, client: Ws.WebSocket, message: BrowserViewHostMessage): void {
    if (session.socket !== client || client.readyState !== webSockets.WebSocket.OPEN) return;
    client.send(encodeBrowserViewHostMessage(message));
  }

  readonly #detach = Effect.fn("BrowserViewGateway.detach")(function* (
    this: BrowserViewGateway,
    session: ManagedViewSession,
    client: Ws.WebSocket,
  ): Effect.fn.Return<void, RemoteWorkflowError, BrowserViewPort> {
    if (session.socket !== client) return;
    this.#sessions.delete(session.id);
    session.socket = null;
    this.#resetFrames(session);
    const stopView = session.stopView;
    session.stopView = null;
    if (stopView) yield* stopView().pipe(Effect.catch(() => Effect.void));
  });

  readonly #closeSession = Effect.fn("BrowserViewGateway.closeSession")(function* (
    this: BrowserViewGateway,
    session: ManagedViewSession,
    reason: string,
  ): Effect.fn.Return<void, RemoteWorkflowError, BrowserViewPort> {
    this.#sessions.delete(session.id);
    if (session.connectTimer) {
      clearTimeout(session.connectTimer);
      session.connectTimer = null;
    }
    const client = session.socket;
    session.socket = null;
    this.#resetFrames(session);
    const stopView = session.stopView;
    session.stopView = null;
    client?.close(1000, reason.slice(0, 120));
    if (stopView) yield* stopView().pipe(Effect.catch(() => Effect.void));
  });
  #provide<A>(
    operation: Effect.Effect<A, RemoteWorkflowError, BrowserViewPort>,
  ): Effect.Effect<A, RemoteWorkflowError> {
    return Effect.suspend(() => {
      const completed = Deferred.makeUnsafe<void>();
      this.#operations.add(completed);
      return operation.pipe(
        Effect.provide(this.#layer),
        Effect.ensuring(
          Effect.sync(() => {
            this.#operations.delete(completed);
            Deferred.doneUnsafe(completed, Effect.void);
          }),
        ),
      );
    });
  }

  #dispatch(operation: Effect.Effect<void, RemoteWorkflowError, BrowserViewPort>): void {
    Effect.runFork(this.#provide(operation));
  }
}
