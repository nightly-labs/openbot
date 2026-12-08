import type { WebhookDomainSettings } from "@openbot/contracts/ipc-events";
import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { WEBHOOK_EVENTS_PATH } from "@openbot/contracts/signal-protocol/webhook-route";
import { WEBHOOK_DOMAIN_MAX_LENGTH } from "@openbot/contracts/team-protocol/webhook-domain-v1";
import { sourceText } from "@openbot/i18n/source";
import { Duration, Effect } from "effect";
import { HostEventsFailure } from "./host-events-api";
import type { HostWebhookDomain } from "./host-events-service";
import { PreferenceStore } from "./preference-file";

export const WEBHOOK_DOMAIN_PREFERENCE_FILE = "openbot-webhook-domain-v1.json";

const DOMAIN_LABEL = /^(?!-)[a-z0-9-]{1,63}(?<!-)$/u;
const TOP_LABEL = /^(?:[a-z]{2,63}|xn--[a-z0-9-]{1,59})$/u;
const PRIVATE_TOP_LABELS = new Set(["localhost", "local", "internal", "test", "invalid", "onion"]);
const CHECK_ROUTE_ID = "openbot-domain-check";
const CHECK_TIMEOUT = Duration.seconds(10);
const SIGNAL_UNSUPPORTED_MEDIA_TYPE = 415;
const SIGNAL_UNSIGNED = 401;

export type WebhookDomainFetch = (url: string, init: RequestInit) => Promise<Response>;

export function normalizeWebhookDomain(value: string): string | null {
  const text = value
    .trim()
    .toLowerCase()
    .replace(/^https:\/\//u, "")
    .replace(/\/+$/u, "");
  if (text === "" || /[/:@?#\s\\]/u.test(text)) return null;
  let host: string;
  try {
    host = new URL(`https://${text}`).hostname;
  } catch {
    return null;
  }
  if (host.length > WEBHOOK_DOMAIN_MAX_LENGTH) return null;
  const labels = host.split(".");
  const top = labels.at(-1) ?? "";
  if (labels.length < 2 || !labels.every((label) => DOMAIN_LABEL.test(label))) return null;
  return TOP_LABEL.test(top) && !PRIVATE_TOP_LABELS.has(top) ? host : null;
}

export function webhookDomainUrl(domain: string, routeId: string): string {
  return `https://${domain}${WEBHOOK_EVENTS_PATH}/${encodeURIComponent(routeId)}`;
}

function decodeWebhookDomainFile(parsed: unknown): WebhookDomainSettings | null {
  if (!isDynamicRecord(parsed) || parsed.version !== 1) return null;
  if (parsed.domain === null) return { domain: null };
  return isString(parsed.domain) && normalizeWebhookDomain(parsed.domain) === parsed.domain
    ? { domain: parsed.domain }
    : null;
}

function domainFailure(key: "error.backend.webhookDomainUnreachable" | "error.backend.webhookDomainNotForwarded") {
  return (domain: string) => new HostEventsFailure({ cause: new Error(sourceText(key, { domain })) });
}

const unreachable = domainFailure("error.backend.webhookDomainUnreachable");
const notForwarded = domainFailure("error.backend.webhookDomainNotForwarded");

function probeStatus(fetch: WebhookDomainFetch, domain: string, contentType: string) {
  return Effect.tryPromise({
    try: (signal) =>
      fetch(webhookDomainUrl(domain, CHECK_ROUTE_ID), {
        method: "POST",
        headers: { "Content-Type": contentType },
        body: "{}",
        redirect: "manual",
        signal,
      }).then(async (response) => {
        await response.body?.cancel();
        return response.status;
      }),
    catch: () => unreachable(domain),
  }).pipe(Effect.timeoutOrElse({ duration: CHECK_TIMEOUT, orElse: () => Effect.fail(unreachable(domain)) }));
}

export const checkWebhookDomain = Effect.fn("WebhookDomain.check")(function* (
  fetch: WebhookDomainFetch,
  domain: string,
) {
  const [unsupported, unsigned] = yield* Effect.all(
    [probeStatus(fetch, domain, "text/plain"), probeStatus(fetch, domain, "application/json")],
    { concurrency: 2 },
  );
  if (unsupported !== SIGNAL_UNSUPPORTED_MEDIA_TYPE || unsigned !== SIGNAL_UNSIGNED) return yield* notForwarded(domain);
});

export function hostWebhookDomain(path: string, fetch: WebhookDomainFetch) {
  const store = new PreferenceStore<WebhookDomainSettings>({
    path,
    defaultValue: { domain: null },
    decode: decodeWebhookDomainFile,
  });
  const domain: HostWebhookDomain = {
    get: () => store.get().domain,
    save: (value) => store.set({ domain: value }).pipe(Effect.asVoid),
    check: (value) => checkWebhookDomain(fetch, value),
  };
  return { load: () => store.load(), domain };
}
