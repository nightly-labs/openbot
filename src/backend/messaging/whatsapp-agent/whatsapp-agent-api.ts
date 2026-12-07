import { openAsBlob } from "node:fs";
import { open, rm } from "node:fs/promises";
import { Effect, Schema } from "effect";
import { causeHelpers } from "../../effect-boundary";
import { MessagingAdapterError, MessagingConnectionError } from "../messaging-types";

const { io } = causeHelpers(MessagingAdapterError);

export const WHATSAPP_AGENT_API_ORIGIN = "https://api.whatsapp.com";

export const WHATSAPP_AGENT_LIMITS = {
  text: 4_096,
  caption: 1_024,
  imageBytes: 5 * 1024 * 1024,
  fileBytes: 16 * 1024 * 1024,
  pollSeconds: 25,
  pageSize: 100,
} as const;

const SEND_TIMEOUT_MS = 60_000;
const MEDIA_TIMEOUT_MS = 5 * 60_000;
const POLL_GRACE_MS = 15_000;
const MEDIA_HOSTS = ["fbsbx.com", "whatsapp.com", "whatsapp.net", "facebook.com", "fbcdn.net"];

export const WHATSAPP_AGENT_ERRORS = {
  invalidToken: 100,
  missingAuthorization: 190,
  rateLimited: 130_429,
  notCreator: 131_005,
  invalidRequest: 131_009,
  notAccepted: 131_016,
  mediaRefused: 131_053,
  pollReplaced: 1_752_041,
} as const;

export class WhatsAppAgentApiError extends Error {
  readonly code: string;
  constructor(
    readonly operation: string,
    readonly status: number,
    readonly errorCode: number | null,
  ) {
    super(`WhatsApp ${operation} failed: ${errorCode ?? `http_${status}`}`);
    this.name = "WhatsAppAgentApiError";
    this.code = errorCode === null ? `whatsapp_http_${status}` : `whatsapp_${errorCode}`;
  }

  get pollReplaced(): boolean {
    return this.status === 409 || this.errorCode === WHATSAPP_AGENT_ERRORS.pollReplaced;
  }

  get rateLimited(): boolean {
    return this.status === 429;
  }

  get notSent(): boolean {
    return (this.status >= 400 && this.status < 500) || this.errorCode === WHATSAPP_AGENT_ERRORS.notAccepted;
  }
}

const ErrorEnvelope = Schema.Struct({
  error: Schema.Struct({ code: Schema.optional(Schema.Finite) }),
});

const MediaPayload = Schema.Struct({
  id: Schema.String,
  mime_type: Schema.optional(Schema.String),
  caption: Schema.optional(Schema.String),
  filename: Schema.optional(Schema.String),
  voice: Schema.optional(Schema.Boolean),
});

const InboundMessage = Schema.Struct({
  from: Schema.String,
  id: Schema.String,
  timestamp: Schema.String,
  type: Schema.String,
  context: Schema.optional(Schema.Struct({ id: Schema.String, from: Schema.String })),
  text: Schema.optional(Schema.Struct({ body: Schema.String })),
  image: Schema.optional(MediaPayload),
  audio: Schema.optional(MediaPayload),
  video: Schema.optional(MediaPayload),
  document: Schema.optional(MediaPayload),
  sticker: Schema.optional(MediaPayload),
  reaction: Schema.optional(Schema.Struct({ message_id: Schema.String, emoji: Schema.String })),
});

const Contact = Schema.Struct({
  wa_id: Schema.String,
  profile: Schema.optional(Schema.Struct({ name: Schema.String })),
});

const UpdatesPage = Schema.Struct({
  entry: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      changes: Schema.Array(
        Schema.Struct({
          value: Schema.Struct({
            contacts: Schema.optional(Schema.Array(Contact)),
            messages: Schema.optional(Schema.Array(InboundMessage)),
          }),
        }),
      ),
    }),
  ),
  next_offset: Schema.Finite,
});

const SendResult = Schema.Struct({ messages: Schema.Array(Schema.Struct({ id: Schema.String })) });
const MediaUpload = Schema.Struct({ id: Schema.String });
const MediaInfo = Schema.Struct({ url: Schema.String, file_size: Schema.optional(Schema.Finite) });

export type WhatsAppAgentMessage = typeof InboundMessage.Type;
export type WhatsAppAgentMediaPayload = typeof MediaPayload.Type;

export interface WhatsAppAgentUpdates {
  agentId: string | null;
  messages: readonly WhatsAppAgentMessage[];
  names: ReadonlyMap<string, string>;
  nextOffset: number;
}

export type WhatsAppAgentOutbound =
  | { type: "text"; text: { body: string } }
  | { type: "image"; image: { id: string; caption?: string } }
  | { type: "audio"; audio: { id: string } }
  | { type: "video"; video: { id: string; caption?: string } }
  | { type: "document"; document: { id: string; caption?: string; filename?: string } };

export interface WhatsAppAgentApiOptions {
  token: string;
  origin?: string | undefined;
}

export class WhatsAppAgentApi {
  readonly #token: string;
  readonly #origin: string;

  constructor(options: WhatsAppAgentApiOptions) {
    this.#token = options.token;
    this.#origin = options.origin ?? WHATSAPP_AGENT_API_ORIGIN;
  }

  readonly updates = Effect.fnUntraced(function* (
    this: WhatsAppAgentApi,
    offset: number | null,
    timeoutSeconds: number,
  ) {
    const query = new URLSearchParams({
      limit: String(WHATSAPP_AGENT_LIMITS.pageSize),
      timeout: String(timeoutSeconds),
    });
    if (offset !== null) query.set("offset", String(offset));
    const response = yield* this.#fetch(
      "updates",
      `/agent/v1/updates?${query}`,
      { method: "GET" },
      timeoutSeconds * 1_000 + POLL_GRACE_MS,
    );
    if (response.status === 204) return null;
    const page = yield* decodeBody("updates", response, UpdatesPage);
    const names = new Map<string, string>();
    const messages: WhatsAppAgentMessage[] = [];
    for (const entry of page.entry)
      for (const change of entry.changes) {
        for (const contact of change.value.contacts ?? [])
          if (contact.profile?.name) names.set(contact.wa_id, contact.profile.name);
        messages.push(...(change.value.messages ?? []));
      }
    const updates: WhatsAppAgentUpdates = {
      agentId: page.entry[0]?.id ?? null,
      messages,
      names,
      nextOffset: page.next_offset,
    };
    return updates;
  });

  readonly send = Effect.fnUntraced(function* (
    this: WhatsAppAgentApi,
    to: string,
    message: WhatsAppAgentOutbound,
    quoteId: string | null,
  ) {
    const response = yield* this.#fetch(
      "messages",
      "/agent/v1/messages",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to,
          ...message,
          ...(quoteId ? { context: { message_id: quoteId } } : {}),
        }),
      },
      SEND_TIMEOUT_MS,
    );
    const result = yield* decodeBody("messages", response, SendResult);
    const id = result.messages[0]?.id;
    if (!id) return yield* new MessagingAdapterError({ cause: new WhatsAppAgentApiError("messages", 200, null) });
    return id;
  });

  readonly markRead = Effect.fnUntraced(function* (this: WhatsAppAgentApi, messageId: string, typing: boolean) {
    yield* this.#fetch(
      "statuses",
      "/agent/v1/statuses",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          status: "read",
          message_id: messageId,
          ...(typing ? { typing_indicator: { type: "text" } } : {}),
        }),
      },
      SEND_TIMEOUT_MS,
    );
  });

  readonly upload = Effect.fnUntraced(function* (this: WhatsAppAgentApi, path: string, name: string, mimeType: string) {
    const blob = yield* io(() => openAsBlob(path, { type: mimeType }));
    const form = new FormData();
    form.set("messaging_product", "whatsapp");
    form.set("type", mimeType);
    form.set("file", blob, name);
    const response = yield* this.#fetch("media", "/agent/v1/media", { method: "POST", body: form }, MEDIA_TIMEOUT_MS);
    return (yield* decodeBody("media", response, MediaUpload)).id;
  });

  readonly download = Effect.fnUntraced(function* (
    this: WhatsAppAgentApi,
    mediaId: string,
    destination: string,
    maxBytes: number,
  ) {
    const info = yield* decodeBody(
      "media",
      yield* this.#fetch("media", `/agent/v1/media/${encodeURIComponent(mediaId)}`, { method: "GET" }, SEND_TIMEOUT_MS),
      MediaInfo,
    );
    if ((info.file_size ?? 0) > maxBytes)
      return yield* new MessagingAdapterError({ cause: new Error("file_too_large") });
    if (!this.#trustedMediaUrl(info.url))
      return yield* new MessagingAdapterError({ cause: new Error("untrusted_file_url") });
    const response = yield* this.#request("media", info.url, { method: "GET", redirect: "error" }, MEDIA_TIMEOUT_MS);
    const body = response.body;
    if (!body) return yield* new MessagingAdapterError({ cause: new WhatsAppAgentApiError("media", 200, null) });
    yield* io(() => writeLimited(body, destination, maxBytes)).pipe(
      Effect.tapError(() => Effect.promise(() => rm(destination, { force: true }))),
    );
  });

  #trustedMediaUrl(url: string): boolean {
    const parsed = URL.canParse(url) ? new URL(url) : null;
    if (!parsed) return false;
    if (parsed.origin === new URL(this.#origin).origin) return true;
    return (
      parsed.protocol === "https:" &&
      MEDIA_HOSTS.some((host) => parsed.hostname === host || parsed.hostname.endsWith(`.${host}`))
    );
  }

  #fetch(
    operation: string,
    path: string,
    init: RequestInit,
    timeoutMs: number,
  ): Effect.Effect<Response, MessagingAdapterError> {
    return this.#request(operation, `${this.#origin}${path}`, init, timeoutMs);
  }

  #request(
    operation: string,
    url: string,
    init: RequestInit,
    timeoutMs: number,
  ): Effect.Effect<Response, MessagingAdapterError> {
    const headers = new Headers(init.headers);
    headers.set("authorization", `Bearer ${this.#token}`);
    return io((signal) =>
      fetch(url, { ...init, headers, signal: AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)]) }),
    ).pipe(Effect.flatMap((response) => (response.ok ? Effect.succeed(response) : apiFailure(operation, response))));
  }
}

const apiFailure = Effect.fnUntraced(function* (operation: string, response: Response) {
  const payload = yield* io(() => response.json()).pipe(
    Effect.flatMap(Schema.decodeUnknownEffect(ErrorEnvelope)),
    Effect.orElseSucceed(() => null),
  );
  const errorCode = payload?.error.code ?? null;
  const invalidToken =
    response.status === 401 ||
    (response.status === 400 && errorCode === WHATSAPP_AGENT_ERRORS.invalidToken && operation === "updates");
  return yield* new MessagingAdapterError({
    cause: invalidToken
      ? new MessagingConnectionError("invalid_token")
      : new WhatsAppAgentApiError(operation, response.status, errorCode),
  });
});

function decodeBody<T>(
  operation: string,
  response: Response,
  schema: Schema.Decoder<T>,
): Effect.Effect<T, MessagingAdapterError> {
  return io(() => response.json()).pipe(
    Effect.flatMap((value) => Schema.decodeUnknownEffect(schema)(value)),
    Effect.mapError(
      () => new MessagingAdapterError({ cause: new WhatsAppAgentApiError(operation, response.status, null) }),
    ),
  );
}

async function writeLimited(body: ReadableStream<Uint8Array>, destination: string, maxBytes: number): Promise<void> {
  const reader = body.getReader();
  const file = await open(destination, "w", 0o600);
  try {
    let received = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return;
      received += value.byteLength;
      if (received > maxBytes) throw new Error("file_too_large");
      await file.write(value);
    }
  } finally {
    await file.close();
    await reader.cancel().catch(() => undefined);
  }
}
