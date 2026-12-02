import { registerSecretValue } from "@openbot/logging";
import { Effect } from "effect";
import { chunkMarkdown } from "../messaging-chunks";
import type { MessagingAnswerFile } from "../messaging-threads";
import {
  type ConnectionIdentity,
  type ContextEntry,
  type InboundFile,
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
import {
  getWeChatUpdates,
  notifyWeChatStart,
  notifyWeChatStop,
  safeWeChatBaseUrl,
  sendWeChatTextMessage,
  WECHAT_MESSAGE_ITEM_TYPE,
  WECHAT_MESSAGE_TYPE,
  WECHAT_STALE_TOKEN_ERRCODE,
  type WeChatInboundMessage,
} from "./wechat-ilink";

const WECHAT_CHUNK_LIMIT = 2_000;
const WECHAT_DIRECT_THREAD = "direct";
const DEFAULT_LONG_POLL_TIMEOUT_MS = 35_000;

export interface WeChatCredentials {
  botToken: string;
  baseUrl: string;
  botId: string;
  userId: string;
}

export function weChatCredentials(values: Record<string, string>): WeChatCredentials {
  const botToken = values.wechatBotToken ?? "";
  if (botToken) registerSecretValue(botToken);
  return {
    botToken,
    baseUrl: safeWeChatBaseUrl(values.wechatBaseUrl),
    botId: values.wechatBotId ?? "",
    userId: values.wechatUserId ?? "",
  };
}

function extractInboundText(message: WeChatInboundMessage): string {
  const parts: string[] = [];
  for (const item of message.item_list ?? []) {
    if (item.type === WECHAT_MESSAGE_ITEM_TYPE.TEXT && item.text_item?.text) {
      parts.push(item.text_item.text);
    } else if (item.type === WECHAT_MESSAGE_ITEM_TYPE.IMAGE) {
      parts.push("[Image]");
    } else if (item.type === WECHAT_MESSAGE_ITEM_TYPE.VOICE) {
      parts.push("[Voice]");
    } else if (item.type === WECHAT_MESSAGE_ITEM_TYPE.FILE) {
      parts.push("[File]");
    } else if (item.type === WECHAT_MESSAGE_ITEM_TYPE.VIDEO) {
      parts.push("[Video]");
    }
  }
  return parts.join("\n").trim();
}

class WeChatContextStore {
  readonly #tokens = new Map<string, string>();
  readonly #knownUsers = new Set<string>();

  remember(userId: string, contextToken: string | undefined): void {
    if (!userId) return;
    this.#knownUsers.add(userId);
    if (contextToken) this.#tokens.set(userId, contextToken);
  }

  tokenFor(userId: string): string | undefined {
    return this.#tokens.get(userId);
  }

  users(): string[] {
    return [...this.#knownUsers];
  }
}

class WeChatAdapter implements MessagingAdapter {
  readonly platform = "wechat" as const;
  readonly #credentials: WeChatCredentials;
  readonly #contexts: WeChatContextStore;

  constructor(credentials: WeChatCredentials, contexts: WeChatContextStore) {
    this.#credentials = credentials;
    this.#contexts = contexts;
  }

  identify(): Effect.Effect<ConnectionIdentity, MessagingAdapterError> {
    return Effect.suspend(() => {
      if (!this.#credentials.botToken || !this.#credentials.botId) {
        return Effect.fail(new MessagingAdapterError({ cause: new MessagingConnectionError("invalid_token") }));
      }
      return Effect.succeed({
        workspaceId: this.#credentials.botId,
        workspaceName: this.#credentials.botId,
        botUserId: this.#credentials.botId,
        appId: "wechat-ilink",
        missingScopes: [],
      });
    });
  }

  post(target: MessageTarget, body: MessageBody): Effect.Effect<string, MessagingAdapterError> {
    return this.#sendText(target.platformChannelId, body.text);
  }

  edit(target: MessageTarget, _messageId: string, body: MessageBody): Effect.Effect<string, MessagingAdapterError> {
    return this.#sendText(target.platformChannelId, body.text);
  }

  postPrivate(target: MessageTarget, _userId: string, text: string): Effect.Effect<void, MessagingAdapterError> {
    return this.#sendText(target.platformChannelId, text).pipe(Effect.asVoid);
  }

  react(_target: MessageTarget, _messageId: string, _reaction: StatusReaction, _on: boolean): Effect.Effect<void> {
    return Effect.void;
  }

  postAnswer(
    target: MessageTarget,
    markdown: string,
    _replaceMessageId: string | null,
  ): Effect.Effect<string, MessagingAdapterError> {
    const chunks = chunkMarkdown(markdown.trim(), WECHAT_CHUNK_LIMIT);
    return Effect.gen({ self: this }, function* () {
      let lastId = "";
      for (const chunk of chunks) {
        if (!chunk) continue;
        lastId = yield* this.#sendText(target.platformChannelId, chunk);
      }
      return lastId;
    });
  }

  upload(
    _target: MessageTarget,
    files: MessagingAnswerFile[],
  ): Effect.Effect<{ skipped: string[]; firstId: string | null }, MessagingAdapterError> {
    return Effect.succeed({ skipped: files.map((file) => file.name), firstId: null });
  }

  history(): Effect.Effect<ContextEntry[], MessagingAdapterError> {
    return Effect.succeed([]);
  }

  recent(): Effect.Effect<RecentMessages, MessagingAdapterError> {
    return Effect.succeed({
      messages: [],
      note: "WeChat iLink does not expose older chat history to OpenBot.",
    });
  }

  download(_file: InboundFile, _destination: string, _maxBytes: number): Effect.Effect<void, MessagingAdapterError> {
    return Effect.fail(new MessagingAdapterError({ cause: new Error("WeChat media download is not yet supported.") }));
  }

  authorName(userId: string): Effect.Effect<string, MessagingAdapterError> {
    return Effect.succeed(userId);
  }

  placeName(platformChannelId: string): Effect.Effect<string, MessagingAdapterError> {
    return Effect.succeed(platformChannelId);
  }

  places(): Effect.Effect<MessagingPlaces, MessagingAdapterError> {
    return Effect.succeed({
      places: this.#contexts.users().map((id) => ({ id, name: id, kind: "chat" })),
    });
  }

  mention(userId: string): string {
    return userId;
  }

  #sendText(toUserId: string, text: string): Effect.Effect<string, MessagingAdapterError> {
    return Effect.tryPromise({
      try: () =>
        sendWeChatTextMessage({
          baseUrl: this.#credentials.baseUrl,
          token: this.#credentials.botToken,
          toUserId,
          text,
          contextToken: this.#contexts.tokenFor(toUserId),
        }),
      catch: (cause) => new MessagingAdapterError({ cause }),
    });
  }
}

class WeChatTransport implements MessagingTransport {
  readonly #credentials: WeChatCredentials;
  readonly #contexts: WeChatContextStore;
  #controller: AbortController | null = null;
  #sink: TransportSink | null = null;
  #syncBuf = "";

  constructor(credentials: WeChatCredentials, contexts: WeChatContextStore) {
    this.#credentials = credentials;
    this.#contexts = contexts;
  }

  start(sink: TransportSink): void {
    this.#sink = sink;
    this.#restart();
  }

  reconnect(): void {
    if (!this.#sink) return;
    this.#restart();
  }

  stop(): Effect.Effect<void> {
    return Effect.sync(() => {
      this.#controller?.abort();
      this.#controller = null;
      this.#sink = null;
      void notifyWeChatStop(this.#credentials.baseUrl, this.#credentials.botToken);
    });
  }

  #restart(): void {
    this.#controller?.abort();
    const controller = new AbortController();
    this.#controller = controller;
    void this.#pollLoop(controller);
  }

  async #pollLoop(controller: AbortController): Promise<void> {
    const sink = this.#sink;
    if (!sink) return;
    sink.state("connecting");
    await notifyWeChatStart(this.#credentials.baseUrl, this.#credentials.botToken);
    if (controller.signal.aborted) return;
    sink.state("connected");

    let timeoutMs = DEFAULT_LONG_POLL_TIMEOUT_MS;
    let consecutiveFailures = 0;

    while (!controller.signal.aborted) {
      try {
        const resp = await getWeChatUpdates({
          baseUrl: this.#credentials.baseUrl,
          token: this.#credentials.botToken,
          getUpdatesBuf: this.#syncBuf,
          timeoutMs,
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;

        if (resp.longpolling_timeout_ms && resp.longpolling_timeout_ms > 0) {
          timeoutMs = resp.longpolling_timeout_ms;
        }
        const isApiError =
          (resp.ret !== undefined && resp.ret !== 0) || (resp.errcode !== undefined && resp.errcode !== 0);
        if (isApiError) {
          if (resp.errcode === WECHAT_STALE_TOKEN_ERRCODE || resp.ret === WECHAT_STALE_TOKEN_ERRCODE) {
            sink.state("invalid_token");
            return;
          }
          consecutiveFailures += 1;
          sink.state("reconnecting");
          await sleep(consecutiveFailures >= 3 ? 30_000 : 2_000, controller.signal);
          continue;
        }

        if (consecutiveFailures > 0) {
          consecutiveFailures = 0;
          sink.state("connected");
        }
        if (resp.get_updates_buf) {
          this.#syncBuf = resp.get_updates_buf;
        }
        for (const msg of resp.msgs ?? []) {
          if (msg.message_type !== WECHAT_MESSAGE_TYPE.USER) continue;
          const fromUserId = msg.from_user_id?.trim() ?? "";
          if (!fromUserId) continue;
          this.#contexts.remember(fromUserId, msg.context_token);
          const text = extractInboundText(msg);
          if (!text) continue;
          const rawId =
            msg.message_id !== undefined && msg.message_id !== ""
              ? msg.message_id
              : msg.msg_id !== undefined && msg.msg_id !== ""
                ? msg.msg_id
                : Date.now();
          const platformMessageId = String(rawId);
          sink.message({
            dedupKey: `wechat:${this.#credentials.botId}:${platformMessageId}`,
            platformChannelId: fromUserId,
            threadKey: WECHAT_DIRECT_THREAD,
            target: { platformChannelId: fromUserId, replyThreadId: null },
            platformMessageId,
            isDirect: true,
            requiresLink: false,
            authorId: fromUserId,
            text,
            mentionedUserIds: [],
            files: [],
          });
        }
      } catch {
        if (controller.signal.aborted) return;
        consecutiveFailures += 1;
        sink.state("reconnecting");
        await sleep(consecutiveFailures >= 3 ? 30_000 : 3_000, controller.signal);
      }
    }
  }
}

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    timer.unref?.();
    const onAbort = () => {
      clearTimeout(timer);
      resolve();
    };
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

export function weChatDriver(): MessagingDriver {
  const contextsByConnection = new Map<string, WeChatContextStore>();
  const getContexts = (key: string): WeChatContextStore => {
    let store = contextsByConnection.get(key);
    if (!store) {
      store = new WeChatContextStore();
      contextsByConnection.set(key, store);
    }
    return store;
  };
  return {
    platform: "wechat",
    requiredCredential: "wechatBotToken",
    createAdapter(credentials) {
      const parsed = weChatCredentials(credentials);
      return new WeChatAdapter(parsed, getContexts(parsed.botId));
    },
    createTransport(credentials, identity) {
      const parsed = weChatCredentials(credentials);
      return new WeChatTransport(parsed, getContexts(parsed.botId || identity.workspaceId));
    },
    forgetConnection(credentials) {
      const parsed = weChatCredentials(credentials);
      contextsByConnection.delete(parsed.botId);
    },
  };
}
