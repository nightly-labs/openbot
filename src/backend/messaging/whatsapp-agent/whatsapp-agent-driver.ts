import { createHash } from "node:crypto";
import { stat } from "node:fs/promises";
import { extname } from "node:path";
import type { MessagingConnectionState } from "@openbot/contracts/ipc";
import { sourceTranslateFor, type TranslatedLocale } from "@openbot/i18n/source";
import { Effect, Fiber, Result } from "effect";
import type { MessagingAnswerFile } from "../messaging-threads";
import {
  type ConnectionIdentity,
  type ContextEntry,
  type HistoryFilter,
  type InboundAction,
  type InboundFile,
  type InboundMessage,
  type MessageBody,
  type MessageTarget,
  type MessagingAdapter,
  MessagingAdapterError,
  MessagingConnectionError,
  type MessagingDriver,
  type MessagingPlaces,
  type MessagingTransport,
  type RecentMessages,
  type StatusReaction,
  type TransportSink,
} from "../messaging-types";
import { whatsAppChunks, whatsAppText } from "../whatsapp/whatsapp-render";
import {
  WHATSAPP_AGENT_LIMITS,
  WhatsAppAgentApi,
  WhatsAppAgentApiError,
  type WhatsAppAgentMediaPayload,
  type WhatsAppAgentMessage,
  type WhatsAppAgentOutbound,
  type WhatsAppAgentUpdates,
} from "./whatsapp-agent-api";

const WHATSAPP_AGENT_THREAD = "dm";

const ANSWER_AFTER_MS = 24 * 60 * 60_000;
const RECENT_LIMIT = 200;
const MENU_LIMIT = 50;
const REPLACED_WAIT_MS = 60_000;
const RATE_LIMIT_WAIT_MS = 60_000;
const RETRY_BASE_MS = 2_000;
const RETRY_LIMIT_MS = 60_000;
const APPROVE_TEXT = /^(1|approve|yes)$/iu;
const DECLINE_TEXT = /^(2|deny|no)$/iu;
const OWNER_UNKNOWN_NOTE =
  "The WhatsApp agent chat is listed after the user sends it a first message in WhatsApp. Tell the user to write to the agent in WhatsApp once.";
const HISTORY_NOTE =
  "WhatsApp gives OpenBot no history of the agent chat. OpenBot has only the messages of this chat that it saw since it started.";

const IMAGE_TYPES: Record<string, string> = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png" };
const VIDEO_TYPES: Record<string, string> = { ".mp4": "video/mp4", ".3gp": "video/3gpp" };
const AUDIO_TYPES: Record<string, string> = {
  ".aac": "audio/aac",
  ".m4a": "audio/mp4",
  ".mp3": "audio/mpeg",
  ".amr": "audio/amr",
  ".ogg": "audio/ogg",
  ".opus": "audio/opus",
};
const DOCUMENT_TYPES: Record<string, string> = {
  ".pdf": "application/pdf",
  ".txt": "text/plain",
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xls": "application/vnd.ms-excel",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".ppt": "application/vnd.ms-powerpoint",
  ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};
const MEDIA_EXTENSIONS: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "video/mp4": ".mp4",
  "video/3gpp": ".3gp",
  "audio/ogg": ".ogg",
  "audio/mpeg": ".mp3",
  "audio/mp4": ".m4a",
  "audio/aac": ".aac",
  "audio/amr": ".amr",
  "application/pdf": ".pdf",
};

export const WHATSAPP_AGENT_CREDENTIAL = "whatsappAgentToken";

export interface WhatsAppAgentStatePatch {
  ownerId?: string;
  offset?: number;
}

interface MenuPost {
  chatId: string;
  buttons: NonNullable<MessageBody["buttons"]>;
}

class WhatsAppAgentConnectionState {
  ownerId: string | null;
  offset: number | null;
  readonly names = new Map<string, string>();
  readonly menus = new Map<string, MenuPost>();
  readonly recent: ContextEntry[] = [];

  constructor(values: Record<string, string>) {
    this.ownerId = values.whatsappAgentOwnerId || null;
    const saved = values.whatsappAgentOffset;
    const offset = Number(saved);
    this.offset = saved && Number.isSafeInteger(offset) && offset >= 0 ? offset : null;
  }

  remember(entry: ContextEntry): void {
    this.recent.push(entry);
    if (this.recent.length > RECENT_LIMIT) this.recent.splice(0, this.recent.length - RECENT_LIMIT);
  }

  rememberMenu(messageId: string, menu: MenuPost): void {
    this.menus.set(messageId, menu);
    if (this.menus.size > MENU_LIMIT) {
      const oldest = this.menus.keys().next().value;
      if (oldest !== undefined) this.menus.delete(oldest);
    }
  }

  latestMenu(chatId: string): { messageId: string; menu: MenuPost } | null {
    let found: { messageId: string; menu: MenuPost } | null = null;
    for (const [messageId, menu] of this.menus) if (menu.chatId === chatId) found = { messageId, menu };
    return found;
  }
}

export interface WhatsAppAgentRuntimeOptions {
  origin?: string | undefined;
}

export class WhatsAppAgentRuntime {
  locale: () => TranslatedLocale = () => "en";
  readonly origin: string | undefined;
  readonly #states = new Map<string, WhatsAppAgentConnectionState>();
  #save: ((workspaceId: string, patch: WhatsAppAgentStatePatch) => Effect.Effect<void>) | null = null;

  constructor(options: WhatsAppAgentRuntimeOptions = {}) {
    this.origin = options.origin;
  }

  api(token: string): WhatsAppAgentApi {
    return new WhatsAppAgentApi({ token, origin: this.origin });
  }

  setSave(save: ((workspaceId: string, patch: WhatsAppAgentStatePatch) => Effect.Effect<void>) | null): void {
    this.#save = save;
  }

  state(workspaceId: string, values: Record<string, string>): WhatsAppAgentConnectionState {
    let state = this.#states.get(workspaceId);
    if (!state) {
      state = new WhatsAppAgentConnectionState(values);
      this.#states.set(workspaceId, state);
    }
    return state;
  }

  forget(workspaceId: string): void {
    this.#states.delete(workspaceId);
  }

  save(workspaceId: string, patch: WhatsAppAgentStatePatch): Effect.Effect<void> {
    return this.#save ? this.#save(workspaceId, patch) : Effect.void;
  }
}

export function whatsAppAgentWorkspaceId(token: string): string {
  return `wa-${createHash("sha256").update(token).digest("hex").slice(0, 24)}`;
}

interface OutboundFile {
  kind: "image" | "video" | "audio" | "document";
  mimeType: string;
  limit: number;
}

function outboundFile(file: MessagingAnswerFile): OutboundFile {
  const extension = extname(file.name).toLowerCase();
  const image = IMAGE_TYPES[extension];
  if (image) return { kind: "image", mimeType: image, limit: WHATSAPP_AGENT_LIMITS.imageBytes };
  const video = VIDEO_TYPES[extension];
  if (video) return { kind: "video", mimeType: video, limit: WHATSAPP_AGENT_LIMITS.fileBytes };
  const audio = AUDIO_TYPES[extension];
  if (audio) return { kind: "audio", mimeType: audio, limit: WHATSAPP_AGENT_LIMITS.fileBytes };
  return {
    kind: "document",
    mimeType: DOCUMENT_TYPES[extension] ?? "application/octet-stream",
    limit: WHATSAPP_AGENT_LIMITS.fileBytes,
  };
}

function outboundMessage(kind: OutboundFile["kind"], id: string, name: string, caption: string): WhatsAppAgentOutbound {
  const withCaption = caption ? { caption } : {};
  if (kind === "image") return { type: "image", image: { id, ...withCaption } };
  if (kind === "video") return { type: "video", video: { id, ...withCaption } };
  if (kind === "audio") return { type: "audio", audio: { id } };
  return { type: "document", document: { id, filename: name.slice(0, 255) || "file", ...withCaption } };
}

class WhatsAppAgentAdapter implements MessagingAdapter {
  readonly platform = "whatsapp-agent" as const;
  readonly #api: WhatsAppAgentApi;
  readonly #state: WhatsAppAgentConnectionState;
  readonly #workspaceId: string;
  readonly #name: string;

  readonly #locale: () => TranslatedLocale;
  constructor(
    api: WhatsAppAgentApi,
    state: WhatsAppAgentConnectionState,
    workspaceId: string,
    name: string,
    locale: () => TranslatedLocale,
  ) {
    this.#locale = locale;
    this.#api = api;
    this.#state = state;
    this.#workspaceId = workspaceId;
    this.#name = name;
  }

  identify(): Effect.Effect<ConnectionIdentity, MessagingAdapterError> {
    return Effect.succeed({
      workspaceId: this.#workspaceId,
      workspaceName: this.#name,
      botUserId: "agent",
      appId: "whatsapp-agent",
      missingScopes: [],
    });
  }

  readonly post = Effect.fnUntraced(function* (this: WhatsAppAgentAdapter, target: MessageTarget, body: MessageBody) {
    const text = this.#statusText(body);
    const id = yield* this.#sendText(target, text);
    if (body.buttons?.length) this.#state.rememberMenu(id, { chatId: target.platformChannelId, buttons: body.buttons });
    return id;
  });

  edit(target: MessageTarget, messageId: string, body: MessageBody): Effect.Effect<string, MessagingAdapterError> {
    if (body.buttons?.length) return this.post(target, body);
    this.#state.menus.delete(messageId);
    return Effect.succeed(messageId);
  }

  postPrivate(target: MessageTarget, _userId: string, text: string): Effect.Effect<void, MessagingAdapterError> {
    return this.post(target, { text }).pipe(Effect.asVoid);
  }

  react(
    _target: MessageTarget,
    messageId: string,
    reaction: StatusReaction,
    on: boolean,
  ): Effect.Effect<void, MessagingAdapterError> {
    return reaction === "received" && on ? this.#api.markRead(messageId, true) : Effect.void;
  }

  readonly postAnswer = Effect.fnUntraced(function* (
    this: WhatsAppAgentAdapter,
    target: MessageTarget,
    markdown: string,
    _replaceMessageId: string | null,
  ) {
    let firstId: string | null = null;
    for (const chunk of whatsAppChunks(markdown)) {
      const id = yield* this.#sendText(target, chunk);
      firstId ??= id;
    }
    return firstId ?? "";
  });

  fileBytesLimit(file: MessagingAnswerFile): number {
    return outboundFile(file).limit;
  }

  readonly upload = Effect.fnUntraced(function* (
    this: WhatsAppAgentAdapter,
    target: MessageTarget,
    files: MessagingAnswerFile[],
  ) {
    const skipped: string[] = [];
    let firstId: string | null = null;
    for (const file of files) {
      const sent = yield* Effect.result(this.#sendFile(target, file, ""));
      if (Result.isFailure(sent) || sent.success === null) skipped.push(file.name);
      else firstId ??= sent.success;
    }
    return { skipped, firstId };
  });

  readonly postFileWithText = Effect.fnUntraced(function* (
    this: WhatsAppAgentAdapter,
    target: MessageTarget,
    markdown: string,
    file: MessagingAnswerFile,
  ) {
    const chunks = whatsAppChunks(markdown);
    const caption = chunks.length === 1 ? (chunks[0] ?? "") : "";
    if (!caption || caption.length > WHATSAPP_AGENT_LIMITS.caption || outboundFile(file).kind === "audio") return null;
    return yield* this.#sendFile(target, file, caption);
  });

  history(): Effect.Effect<ContextEntry[], MessagingAdapterError> {
    return Effect.succeed([]);
  }

  recent(
    _platformChannelId: string,
    _threadKey: string | null,
    limit: number,
    filter?: HistoryFilter,
  ): Effect.Effect<RecentMessages, MessagingAdapterError> {
    return Effect.sync(() => {
      const words = (filter?.query ?? "").toLowerCase().split(/\s+/u).filter(Boolean);
      const messages = this.#state.recent
        .filter((entry) => !filter?.before || entry.sentAt < filter.before)
        .filter((entry) => {
          const text = `${entry.authorName} ${entry.text}`.toLowerCase();
          return words.every((word) => text.includes(word));
        })
        .slice(-limit);
      return messages.length < limit ? { messages, note: HISTORY_NOTE } : { messages };
    });
  }

  download(file: InboundFile, destination: string, maxBytes: number): Effect.Effect<void, MessagingAdapterError> {
    return this.#api.download(file.url, destination, maxBytes);
  }

  authorName(userId: string): Effect.Effect<string, MessagingAdapterError> {
    return Effect.succeed(this.#state.names.get(userId) ?? "WhatsApp user");
  }

  placeName(): Effect.Effect<string, MessagingAdapterError> {
    return Effect.succeed(this.#name);
  }

  places(): Effect.Effect<MessagingPlaces, MessagingAdapterError> {
    const ownerId = this.#state.ownerId;
    return Effect.succeed(
      ownerId
        ? { places: [{ id: ownerId, name: this.#name, kind: "chat" }] }
        : { places: [], note: OWNER_UNKNOWN_NOTE },
    );
  }

  directChat(target: MessageTarget): { userId: string; threadKey: string } {
    return { userId: target.platformChannelId, threadKey: WHATSAPP_AGENT_THREAD };
  }

  mention(userId: string): string {
    return this.#state.names.get(userId) ?? "";
  }

  readonly #sendText = Effect.fnUntraced(function* (this: WhatsAppAgentAdapter, target: MessageTarget, text: string) {
    const to = yield* this.#recipient(target);
    const id = yield* this.#api.send(to, { type: "text", text: { body: text || " " } }, null);
    this.#rememberOwn(id, text);
    return id;
  });

  readonly #sendFile = Effect.fnUntraced(function* (
    this: WhatsAppAgentAdapter,
    target: MessageTarget,
    file: MessagingAnswerFile,
    caption: string,
  ) {
    const kind = outboundFile(file);
    const size = yield* Effect.tryPromise({
      try: () => stat(file.path).then((info) => info.size),
      catch: (cause) => new MessagingAdapterError({ cause }),
    });
    if (size === 0 || size > kind.limit) return null;
    const to = yield* this.#recipient(target);
    const mediaId = yield* this.#api.upload(file.path, file.name, kind.mimeType);
    const id = yield* this.#api.send(to, outboundMessage(kind.kind, mediaId, file.name, caption), null);
    this.#rememberOwn(id, caption || file.name);
    return id;
  });

  #recipient(target: MessageTarget): Effect.Effect<string, MessagingAdapterError> {
    const to = target.platformChannelId || this.#state.ownerId;
    return to ? Effect.succeed(to) : Effect.fail(new MessagingAdapterError({ cause: new Error("no_owner") }));
  }

  #rememberOwn(id: string, text: string): void {
    this.#state.remember({ id, authorName: "OpenBot", text, sentAt: new Date().toISOString() });
  }

  #statusText(body: MessageBody): string {
    const actions = new Set(body.buttons?.map((button) => button.action));
    const t = sourceTranslateFor(this.#locale());
    const menu = [
      actions.has("accept") && actions.has("decline") ? t("status.messaging.whatsappApprovalMenu") : "",
      actions.has("stop") ? t("status.messaging.whatsappStopMenu") : "",
    ].filter(Boolean);
    const room = WHATSAPP_AGENT_LIMITS.text - menu.reduce((total, line) => total + line.length + 2, 0);
    return [whatsAppText(body.text).slice(0, Math.max(0, room)), ...menu].join("\n\n");
  }
}

interface WhatsAppAgentTransportOptions {
  api: WhatsAppAgentApi;
  runtime: WhatsAppAgentRuntime;
  state: WhatsAppAgentConnectionState;
  workspaceId: string;
}

class WhatsAppAgentTransport implements MessagingTransport {
  readonly #api: WhatsAppAgentApi;
  readonly #runtime: WhatsAppAgentRuntime;
  readonly #state: WhatsAppAgentConnectionState;
  readonly #workspaceId: string;
  #sink: TransportSink | null = null;
  #fiber: Fiber.Fiber<void> | null = null;
  #reported: MessagingConnectionState | null = null;

  constructor(options: WhatsAppAgentTransportOptions) {
    this.#api = options.api;
    this.#runtime = options.runtime;
    this.#state = options.state;
    this.#workspaceId = options.workspaceId;
  }

  start(sink: TransportSink): void {
    this.#sink = sink;
    this.#report("connecting");
    this.#fiber ??= Effect.runFork(this.#poll());
  }

  reconnect(): void {
    const fiber = this.#fiber;
    if (!fiber || !this.#sink) return;
    this.#fiber = null;
    Effect.runFork(Fiber.interrupt(fiber));
    this.#fiber = Effect.runFork(this.#poll());
  }

  readonly stop = Effect.fn("WhatsAppAgentTransport.stop")(function* (this: WhatsAppAgentTransport) {
    this.#sink = null;
    const fiber = this.#fiber;
    this.#fiber = null;
    if (fiber) yield* Fiber.interrupt(fiber);
  });

  #poll(): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      let failures = 0;
      let waitSeconds = 0;
      for (;;) {
        const page = yield* Effect.result(this.#api.updates(this.#state.offset, waitSeconds));
        if (Result.isSuccess(page)) {
          failures = 0;
          waitSeconds = WHATSAPP_AGENT_LIMITS.pollSeconds;
          this.#report("connected");
          if (page.success) yield* this.#receive(page.success);
          continue;
        }
        const cause = page.failure.cause;
        if (cause instanceof MessagingConnectionError) {
          this.#report("invalid_token");
          return;
        }
        if (cause instanceof WhatsAppAgentApiError && cause.pollReplaced) {
          this.#report("error");
          yield* Effect.sleep(REPLACED_WAIT_MS);
          continue;
        }
        if (cause instanceof WhatsAppAgentApiError && cause.rateLimited) {
          this.#report("rate_limited", { retryAt: new Date(Date.now() + RATE_LIMIT_WAIT_MS).toISOString() });
          yield* Effect.sleep(RATE_LIMIT_WAIT_MS);
          continue;
        }
        failures += 1;
        this.#report("reconnecting");
        yield* Effect.sleep(Math.min(RETRY_LIMIT_MS, RETRY_BASE_MS * 2 ** Math.min(failures, 5)));
      }
    });
  }

  readonly #receive = Effect.fnUntraced(function* (this: WhatsAppAgentTransport, updates: WhatsAppAgentUpdates) {
    for (const [userId, name] of updates.names) this.#state.names.set(userId, name);
    let ownerChanged = false;
    for (const message of updates.messages) {
      if (message.from !== this.#state.ownerId) {
        this.#state.ownerId = message.from;
        ownerChanged = true;
      }
      const event = this.#event(message);
      if (event?.type === "message") this.#sink?.message(event.message);
      else if (event?.type === "action") this.#sink?.action(event.action);
    }
    const offsetChanged = updates.nextOffset !== this.#state.offset;
    this.#state.offset = updates.nextOffset;
    if (ownerChanged || offsetChanged)
      yield* this.#runtime.save(this.#workspaceId, {
        offset: updates.nextOffset,
        ...(ownerChanged && this.#state.ownerId ? { ownerId: this.#state.ownerId } : {}),
      });
  });

  #event(
    message: WhatsAppAgentMessage,
  ): { type: "message"; message: InboundMessage } | { type: "action"; action: InboundAction } | null {
    if (message.type === "reaction") return null;
    const sentAt = Number(message.timestamp) * 1_000;
    if (!Number.isFinite(sentAt) || sentAt < Date.now() - ANSWER_AFTER_MS) return null;
    const media = mediaOf(message);
    const text = message.text?.body ?? media?.payload.caption ?? "";
    const files = media ? [inboundFile(media.type, media.payload)] : [];
    if (!text && files.length === 0) return null;
    const target: MessageTarget = { platformChannelId: message.from, replyThreadId: null };
    this.#state.remember({
      id: message.id,
      authorName: this.#state.names.get(message.from) ?? "WhatsApp user",
      text: text || files.map((file) => file.name).join(", "),
      sentAt: new Date(sentAt).toISOString(),
      ...(files.length ? { files } : {}),
    });
    const approve = APPROVE_TEXT.test(text.trim());
    if (files.length === 0 && (approve || DECLINE_TEXT.test(text.trim()))) {
      const menu = this.#state.latestMenu(message.from);
      const button = menu?.menu.buttons.find((candidate) => candidate.action === (approve ? "accept" : "decline"));
      if (menu && button)
        return {
          type: "action",
          action: {
            type: "approval",
            decision: approve ? "accept" : "decline",
            token: button.token,
            actorId: message.from,
            target,
            platformMessageId: menu.messageId,
          },
        };
    }
    return {
      type: "message",
      message: {
        dedupKey: `${message.from}:${message.id}`,
        platformChannelId: message.from,
        threadKey: WHATSAPP_AGENT_THREAD,
        target,
        platformMessageId: message.id,
        isDirect: true,
        requiresLink: false,
        authorId: message.from,
        text,
        mentionedUserIds: [],
        files,
      },
    };
  }

  #report(state: MessagingConnectionState, detail?: { retryAt?: string }): void {
    if (this.#reported === state && !detail) return;
    this.#reported = state;
    this.#sink?.state(state, detail);
  }
}

type MediaType = "image" | "audio" | "video" | "document" | "sticker";

function mediaOf(message: WhatsAppAgentMessage): { type: MediaType; payload: WhatsAppAgentMediaPayload } | null {
  for (const type of ["image", "audio", "video", "document", "sticker"] as const) {
    const payload = message[type];
    if (payload) return { type, payload };
  }
  return null;
}

function inboundFile(type: MediaType, payload: WhatsAppAgentMediaPayload): InboundFile {
  const mimeType = payload.mime_type?.split(";")[0]?.trim() || "application/octet-stream";
  const base = payload.voice ? "voice-message" : type;
  return {
    id: payload.id,
    name: payload.filename?.trim() || `${base}${MEDIA_EXTENSIONS[mimeType] ?? ""}`,
    mimeType,
    size: 0,
    url: payload.id,
  };
}

export interface WhatsAppAgentDriverOptions {
  runtime: WhatsAppAgentRuntime;
}

export function whatsAppAgentDriver(options: WhatsAppAgentDriverOptions): MessagingDriver {
  const { runtime } = options;
  return {
    platform: "whatsapp-agent",
    requiredCredential: WHATSAPP_AGENT_CREDENTIAL,
    createAdapter(credentials) {
      const token = credentials[WHATSAPP_AGENT_CREDENTIAL] ?? "";
      const workspaceId = credentials.whatsappAgentWorkspaceId || whatsAppAgentWorkspaceId(token);
      return new WhatsAppAgentAdapter(
        runtime.api(token),
        runtime.state(workspaceId, credentials),
        workspaceId,
        credentials.chatTitle || "WhatsApp",
        runtime.locale,
      );
    },
    createTransport(credentials, identity) {
      const token = credentials[WHATSAPP_AGENT_CREDENTIAL] ?? "";
      return new WhatsAppAgentTransport({
        api: runtime.api(token),
        runtime,
        state: runtime.state(identity.workspaceId, credentials),
        workspaceId: identity.workspaceId,
      });
    },
  };
}
