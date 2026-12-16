import { createHash, createHmac } from "node:crypto";
import {
  STANDARD_WEBHOOK_HEADER_SETS,
  WEBHOOK_DELIVERY_ID_HEADER,
  WEBHOOK_SIGNATURE_HEADER,
  WEBHOOK_TIMESTAMP_HEADER,
} from "@openbot/contracts/signal-protocol/webhook-route";
import { Effect, Option } from "effect";
import type { IngressHome } from "./ingress-queue";
import { sameSecret } from "./same-secret";

const INGRESS_FORWARD_TIME_HEADER = "OpenBot-Signal-Forward-Time";
const INGRESS_FORWARD_ADDRESS_HEADER = "OpenBot-Signal-Forward-Address";
const INGRESS_FORWARD_SIGNATURE_HEADER = "OpenBot-Signal-Forward-Signature";
const INGRESS_FORWARD_HOME_HEADER = "OpenBot-Signal-Forward-Home";
const ENTRY_HOME = "@entry";
const INGRESS_FORWARD_REFUSED_HEADER = "OpenBot-Signal-Forward";
const INGRESS_FORWARD_REFUSED = "refused";

const KEY_DOMAIN = "openbot-signal-ingress-forward-key-v1";
const SIGNATURE_DOMAIN = "openbot-signal-ingress-forward-v1";
const MAXIMUM_SKEW_SECONDS = 60;
const FORWARD_DEADLINE_MILLISECONDS = 10_000;
const RELAYED_BODY_BYTES_LIMIT = 64 * 1024;
const TIME_PATTERN = /^[0-9]{1,12}$/u;
const ADDRESS_PATTERN = /^(?:[0-9A-Fa-f:.]{1,64}|unknown)$/u;
const SIGNATURE_PATTERN = /^[A-Za-z0-9_-]{43}$/u;
const HOME_PATTERN = /^(?:@entry|[a-z0-9-]{1,32})$/u;
const LOOPBACK_ORIGIN_PATTERN = /^http:\/\/127\.0\.0\.1:[0-9]{1,5}$/u;
const FORWARDED_HEADERS: readonly string[] = [
  "content-type",
  WEBHOOK_DELIVERY_ID_HEADER,
  WEBHOOK_TIMESTAMP_HEADER,
  WEBHOOK_SIGNATURE_HEADER,
  ...STANDARD_WEBHOOK_HEADER_SETS.flatMap((names) => [names.deliveryId, names.timestamp, names.signature]),
  "authorization",
  "x-slack-signature",
  "x-slack-request-timestamp",
  "x-slack-retry-num",
  "x-slack-retry-reason",
  "x-telegram-bot-api-secret-token",
].map((name) => name.toLowerCase());
const RELAYED_HEADERS = ["content-type", "cache-control"];

export type ForwardCheck = { readonly kind: "direct" } | { readonly kind: "refused" } | ForwardedRequest;

interface ForwardedRequest {
  readonly kind: "forwarded";
  readonly address: string;
  readonly home: string | null;
}

export interface IngressForwardMetrics {
  forwarded: number;
  failed: number;
  refused: number;
  received: number;
}

export class IngressForward {
  readonly metrics: IngressForwardMetrics = { forwarded: 0, failed: 0, refused: 0, received: 0 };
  readonly #key: Buffer;
  readonly #allowLoopback: boolean;
  readonly #now: () => number;

  constructor(sessionSecret: string, allowLoopback: boolean, now: () => number = Date.now) {
    this.#key = createHmac("sha256", sessionSecret).update(KEY_DOMAIN).digest();
    this.#allowLoopback = allowLoopback;
    this.#now = now;
  }

  check(request: Request, body: Uint8Array): ForwardCheck {
    const time = request.headers.get(INGRESS_FORWARD_TIME_HEADER);
    const address = request.headers.get(INGRESS_FORWARD_ADDRESS_HEADER);
    const signature = request.headers.get(INGRESS_FORWARD_SIGNATURE_HEADER);
    const home = request.headers.get(INGRESS_FORWARD_HOME_HEADER);
    if (time === null && address === null && signature === null && home === null) return { kind: "direct" };
    if (!this.#valid(request, body, time, address, home, signature) || address === null || home === null) {
      this.metrics.refused += 1;
      return { kind: "refused" };
    }
    this.metrics.received += 1;
    return { kind: "forwarded", address, home: home === ENTRY_HOME ? null : home };
  }

  marked(request: Request): boolean {
    return (
      request.headers.has(INGRESS_FORWARD_TIME_HEADER) ||
      request.headers.has(INGRESS_FORWARD_ADDRESS_HEADER) ||
      request.headers.has(INGRESS_FORWARD_SIGNATURE_HEADER) ||
      request.headers.has(INGRESS_FORWARD_HOME_HEADER)
    );
  }

  origin(home: IngressHome): string | null {
    const url = parsedUrl(home.url);
    if (!url || url.username || url.password) return null;
    if (url.protocol === "https:") return url.origin;
    return this.#allowLoopback && LOOPBACK_ORIGIN_PATTERN.test(url.origin) ? url.origin : null;
  }

  readonly forward = Effect.fn("IngressForward.forward")(function* (
    this: IngressForward,
    origin: string,
    home: IngressHome,
    request: Request,
    body: Uint8Array<ArrayBuffer>,
    address: string,
  ): Effect.fn.Return<Response | null> {
    const path = pathOf(request);
    const time = String(Math.floor(this.#now() / 1_000));
    const target = home.id ?? ENTRY_HOME;
    const headers = new Headers();
    for (const name of FORWARDED_HEADERS) {
      const value = request.headers.get(name);
      if (value !== null) headers.set(name, value);
    }
    headers.set(INGRESS_FORWARD_TIME_HEADER, time);
    headers.set(INGRESS_FORWARD_ADDRESS_HEADER, address);
    headers.set(INGRESS_FORWARD_HOME_HEADER, target);
    headers.set(INGRESS_FORWARD_SIGNATURE_HEADER, this.#sign(time, path, address, target, body));
    const relayed = yield* Effect.tryPromise({
      try: (signal) => relay(`${origin}${path}`, headers, body, signal),
      catch: () => "failed" as const,
    }).pipe(
      Effect.timeoutOption(FORWARD_DEADLINE_MILLISECONDS),
      Effect.map(Option.getOrNull),
      Effect.orElseSucceed(() => null),
    );
    if (relayed) this.metrics.forwarded += 1;
    else this.metrics.failed += 1;
    return relayed;
  });

  #valid(
    request: Request,
    body: Uint8Array,
    time: string | null,
    address: string | null,
    home: string | null,
    signature: string | null,
  ): boolean {
    if (!time || !address || !home || !signature) return false;
    if (!TIME_PATTERN.test(time) || !ADDRESS_PATTERN.test(address) || !SIGNATURE_PATTERN.test(signature)) return false;
    if (!HOME_PATTERN.test(home)) return false;
    if (Math.abs(Math.floor(this.#now() / 1_000) - Number(time)) > MAXIMUM_SKEW_SECONDS) return false;
    return sameSecret(signature, this.#sign(time, pathOf(request), address, home, body));
  }

  #sign(time: string, path: string, address: string, home: string, body: Uint8Array): string {
    const bodyHash = createHash("sha256").update(body).digest("hex");
    return createHmac("sha256", this.#key)
      .update([SIGNATURE_DOMAIN, time, "POST", path, address, home, bodyHash].join("\n"))
      .digest("base64url");
  }
}

export function forwardRefusedResponse(): Response {
  return new Response(null, {
    status: 401,
    headers: { "Cache-Control": "no-store", [INGRESS_FORWARD_REFUSED_HEADER]: INGRESS_FORWARD_REFUSED },
  });
}

function parsedUrl(value: string): URL | null {
  try {
    return new URL(value);
  } catch {
    return null;
  }
}

function pathOf(request: Request): string {
  const url = new URL(request.url);
  return `${url.pathname}${url.search}`;
}

async function relay(
  url: string,
  headers: Headers,
  body: Uint8Array<ArrayBuffer>,
  signal: AbortSignal,
): Promise<Response | null> {
  const response = await fetch(url, { method: "POST", headers, body, redirect: "manual", signal });
  if (response.headers.get(INGRESS_FORWARD_REFUSED_HEADER) === INGRESS_FORWARD_REFUSED) {
    await response.body?.cancel();
    return null;
  }
  if (response.status >= 300 && response.status < 400) {
    await response.body?.cancel();
    return null;
  }
  const relayedBody = await readBoundedStream(response.body, RELAYED_BODY_BYTES_LIMIT);
  if (!relayedBody) return null;
  const relayedHeaders = new Headers({ "Cache-Control": "no-store" });
  for (const name of RELAYED_HEADERS) {
    const value = response.headers.get(name);
    if (value !== null) relayedHeaders.set(name, value);
  }
  return new Response(relayedBody.byteLength > 0 ? relayedBody : null, {
    status: response.status,
    headers: relayedHeaders,
  });
}

async function readBoundedStream(
  stream: ReadableStream<Uint8Array> | null,
  limit: number,
): Promise<Uint8Array<ArrayBuffer> | null> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of stream ?? []) {
    size += chunk.byteLength;
    if (size > limit) {
      await stream?.cancel();
      return null;
    }
    chunks.push(chunk);
  }
  const body = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}
