import type { DynamicRecord } from "@openbot/contracts/runtime-values";
import { Effect } from "effect";
import type {
  ConnectionIdentity,
  IngressAnswer,
  IngressDelivery,
  IngressState,
  MessagingIngress,
  MessagingTransport,
  TransportSink,
} from "../messaging-types";
import type { TelegramChatState } from "./telegram-chats";
import { parseTelegramUpdate, telegramAlbumEvent, telegramAlbumId, telegramUpdateEvent } from "./telegram-updates";

const RECENT_UPDATES = 2_000;
const ALBUM_WAIT_MS = 1_500;
const OK: IngressAnswer = { status: 200 };

export interface TelegramTransportOptions {
  identity: ConnectionIdentity;
  ingress: MessagingIngress;
  state: TelegramChatState;
  chatId: string;
}

export class TelegramTransport implements MessagingTransport {
  readonly #identity: ConnectionIdentity;
  readonly #ingress: MessagingIngress;
  readonly #state: TelegramChatState;
  readonly #chatId: string;
  readonly #seen = new Set<number>();
  readonly #albums = new Map<string, { updates: DynamicRecord[]; timer: ReturnType<typeof setTimeout> }>();
  #sink: TransportSink | null = null;
  #release: (() => void) | null = null;
  #unsubscribe: (() => void) | null = null;
  #unsubscribeRoutes: (() => void) | null = null;
  #linked = true;

  constructor(options: TelegramTransportOptions) {
    this.#identity = options.identity;
    this.#ingress = options.ingress;
    this.#state = options.state;
    this.#chatId = options.chatId;
  }

  start(sink: TransportSink): void {
    this.#sink = sink;
    this.#unsubscribeRoutes ??= this.#ingress.onLinkedRoutes("telegram", (ids) => {
      this.#linked = ids === null || ids.has(this.#chatId);
      this.#report(this.#ingress.state());
    });
    this.#release ??= this.#ingress.acquire("telegram");
    this.#unsubscribe ??= this.#ingress.onState((state) => this.#report(state));
    this.#report(this.#ingress.state());
  }

  reconnect(): void {}

  readonly stop = Effect.fn("TelegramTransport.stop")(() =>
    Effect.sync(() => {
      for (const albumId of [...this.#albums.keys()]) this.#flushAlbum(albumId);
      this.#sink = null;
      this.#unsubscribe?.();
      this.#unsubscribe = null;
      this.#unsubscribeRoutes?.();
      this.#unsubscribeRoutes = null;
      this.#linked = true;
      this.#release?.();
      this.#release = null;
    }),
  );

  readonly deliver = Effect.fn("TelegramTransport.deliver")(function* (
    this: TelegramTransport,
    delivery: IngressDelivery,
  ) {
    const sink = this.#sink;
    if (!sink || delivery.platform !== "telegram") return { status: 503 } satisfies IngressAnswer;
    const update = parseTelegramUpdate(delivery.body);
    if (!update) return { status: 400 } satisfies IngressAnswer;
    const updateId = update.update_id;
    if (typeof updateId === "number" && this.#remember(updateId)) return OK;
    const albumId = telegramAlbumId(update, this.#chatId);
    if (albumId) {
      this.#collectAlbum(albumId, update);
      return OK;
    }
    const event = telegramUpdateEvent(update, this.#identity.botUserId, this.#chatId, this.#state);
    if (!event) return OK;
    if (event.type === "removed")
      sink.state("removed", event.migratedTo ? { migratedTo: event.migratedTo } : undefined);
    else if (event.type === "renamed") sink.renamed?.(event.title);
    else if (event.type === "message") sink.message(event.message);
    else {
      yield* this.#ingress.telegram
        .call(this.#identity.botUserId, "answerCallbackQuery", { callback_query_id: event.callbackQueryId })
        .pipe(Effect.catch(() => Effect.void));
      if (event.action) sink.action(event.action);
    }
    return OK;
  });

  #collectAlbum(albumId: string, update: DynamicRecord): void {
    const album = this.#albums.get(albumId);
    if (album) clearTimeout(album.timer);
    const timer = setTimeout(() => this.#flushAlbum(albumId), ALBUM_WAIT_MS);
    this.#albums.set(albumId, { updates: [...(album?.updates ?? []), update], timer });
  }

  #flushAlbum(albumId: string): void {
    const album = this.#albums.get(albumId);
    if (!album) return;
    clearTimeout(album.timer);
    this.#albums.delete(albumId);
    const event = telegramAlbumEvent(album.updates, this.#identity.botUserId, this.#chatId, this.#state);
    if (event?.type === "message") this.#sink?.message(event.message);
  }

  #report(state: IngressState): void {
    this.#sink?.state(
      state === "online" && this.#ingress.telegram.available()
        ? this.#linked
          ? "connected"
          : "not_linked"
        : state === "connecting"
          ? "connecting"
          : "relay_unavailable",
    );
  }

  #remember(updateId: number): boolean {
    if (this.#seen.has(updateId)) return true;
    this.#seen.add(updateId);
    if (this.#seen.size > RECENT_UPDATES) {
      const oldest = this.#seen.values().next().value;
      if (oldest !== undefined) this.#seen.delete(oldest);
    }
    return false;
  }
}
