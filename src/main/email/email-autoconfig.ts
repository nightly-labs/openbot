import type { EmailSecurity, EmailServer } from "@openbot/contracts/ipc";
import { isEmailServer } from "@openbot/contracts/ipc";
import { Effect, Schema } from "effect";
import { readLimitedBody } from "../../backend/limited-body";
import { decodeEntities } from "./email-text";

const AUTOCONFIG_BODY_LIMIT = 64 * 1024;
const AUTOCONFIG_TIMEOUT_MS = 5_000;
const AUTOCONFIG_REDIRECTS = 3;

export interface DetectedServers {
  imap: EmailServer;
  smtp: EmailServer;
}

class AutoconfigUnavailable extends Schema.TaggedError<AutoconfigUnavailable>()("AutoconfigUnavailable", {}) {}

function security(socketType: string): EmailSecurity | null {
  const normalized = socketType.trim().toUpperCase();
  if (normalized === "SSL" || normalized === "TLS") return "tls";
  if (normalized === "STARTTLS") return "starttls";
  return null;
}

function elementText(block: string, name: string): string {
  const match = new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)</${name}\\s*>`, "iu").exec(block);
  return match?.[1] ? decodeEntities(match[1]).trim() : "";
}

function fillPlaceholders(value: string, address: string): string {
  const separator = address.lastIndexOf("@");
  return value
    .replaceAll("%EMAILADDRESS%", address)
    .replaceAll("%EMAILLOCALPART%", address.slice(0, separator))
    .replaceAll("%EMAILDOMAIN%", address.slice(separator + 1));
}

function firstServer(xml: string, element: string, type: string, address: string): EmailServer | null {
  const pattern = new RegExp(`<${element}\\b([^>]*)>([\\s\\S]*?)</${element}\\s*>`, "giu");
  for (const match of xml.matchAll(pattern)) {
    const attributes = match[1] ?? "";
    const typeMatch = /\btype\s*=\s*["']([^"']*)["']/iu.exec(attributes);
    if (typeMatch?.[1]?.toLowerCase() !== type) continue;
    const block = match[2] ?? "";
    const server = {
      host: fillPlaceholders(elementText(block, "hostname"), address).toLowerCase(),
      port: Number(elementText(block, "port")),
      security: security(elementText(block, "socketType")),
    };
    if (isEmailServer(server)) return server;
  }
  return null;
}

export function parseAutoconfig(xml: string, address: string): DetectedServers | null {
  const imap = firstServer(xml, "incomingServer", "imap", address);
  const smtp = firstServer(xml, "outgoingServer", "smtp", address);
  return imap && smtp ? { imap, smtp } : null;
}

function requestOnce(url: URL, signal: AbortSignal) {
  return Effect.tryPromise({
    try: () =>
      fetch(url, { method: "GET", headers: { Accept: "application/xml, text/xml" }, redirect: "manual", signal }),
    catch: () => new AutoconfigUnavailable(),
  });
}

const fetchText = Effect.fn("EmailAutoconfig.fetchText")(function* (start: URL, signal: AbortSignal) {
  let url = start;
  for (let step = 0; step <= AUTOCONFIG_REDIRECTS; step += 1) {
    if (url.protocol !== "https:") return yield* new AutoconfigUnavailable();
    const response = yield* requestOnce(url, signal);
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) return yield* new AutoconfigUnavailable();
      url = yield* Effect.try({ try: () => new URL(location, url), catch: () => new AutoconfigUnavailable() });
      continue;
    }
    if (!response.ok) return yield* new AutoconfigUnavailable();
    const body = yield* readLimitedBody(response, AUTOCONFIG_BODY_LIMIT, () => new AutoconfigUnavailable());
    return body.toString("utf8");
  }
  return yield* new AutoconfigUnavailable();
});

export const fetchAutoconfig = Effect.fn("EmailAutoconfig.fetch")(function* (url: string, address: string) {
  const text = yield* Effect.acquireUseRelease(
    Effect.sync(() => new AbortController()),
    (controller) =>
      Effect.try({ try: () => new URL(url), catch: () => new AutoconfigUnavailable() }).pipe(
        Effect.flatMap((start) => fetchText(start, controller.signal)),
        Effect.timeoutOrElse({
          duration: AUTOCONFIG_TIMEOUT_MS,
          orElse: () => Effect.fail(new AutoconfigUnavailable()),
        }),
      ),
    (controller) => Effect.sync(() => controller.abort()),
  ).pipe(Effect.orElseSucceed(() => null));
  return text === null ? null : parseAutoconfig(text, address);
});
