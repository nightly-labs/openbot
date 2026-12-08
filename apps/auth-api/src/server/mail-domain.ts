import { Effect, Option, Schema } from "effect";

export type MailDomainCheck = (email: string) => Effect.Effect<boolean>;

export const acceptEveryMailDomain: MailDomainCheck = () => Effect.succeed(true);

const DNS_OVER_HTTPS_URL = "https://cloudflare-dns.com/dns-query";
const LOOKUP_TIMEOUT_MS = 2_000;
const CHECK_DEADLINE_MS = 2_500;
const RECEIVING_TTL_MS = 60 * 60_000;
const REFUSING_TTL_MS = 5 * 60_000;
const MAX_CACHED_DOMAINS = 2_000;
const MEMORY_AFTER_EDGE_HIT_MS = 60_000;
const EDGE_CACHE_NAME = "mail-domains";
const EDGE_CACHE_URL = "https://openbot.run/__openbot/mail-domains/v1/";
const RECEIVES = "receives";
const REFUSES = "refuses";
const DNS_STATUS_NO_ERROR = 0;
const DNS_STATUS_NO_SUCH_DOMAIN = 3;
const DNS_TYPE_A = 1;
const DNS_TYPE_MX = 15;
const DNS_TYPE_AAAA = 28;

const MISTYPED_DOMAINS: ReadonlySet<string> = new Set([
  "gmial.com",
  "gamil.com",
  "gmai.com",
  "gmal.com",
  "gmil.com",
  "gmaill.com",
  "gmali.com",
  "gmeil.com",
  "gmsil.com",
  "gnail.com",
  "gmail.co",
  "gmail.con",
  "gmail.cm",
  "gmail.om",
  "gmail.comm",
  "gmail.cpm",
  "gmail.vom",
  "gmail.xom",
  "gmail.ocm",
  "googlemail.co",
  "hotmial.com",
  "hotmal.com",
  "hotmai.com",
  "hotmil.com",
  "hotmaill.com",
  "homail.com",
  "hotmail.co",
  "hotmail.con",
  "outlok.com",
  "outllok.com",
  "outloo.com",
  "outlook.co",
  "outlook.con",
  "yaho.com",
  "yahooo.com",
  "yhaoo.com",
  "yahoo.co",
  "yahoo.con",
  "iclod.com",
  "icoud.com",
  "iclould.com",
  "icloud.co",
  "icloud.con",
  "protonmail.co",
  "proton.co",
]);

const KNOWN_MAIL_DOMAINS: ReadonlySet<string> = new Set([
  "gmail.com",
  "googlemail.com",
  "outlook.com",
  "hotmail.com",
  "live.com",
  "msn.com",
  "yahoo.com",
  "icloud.com",
  "me.com",
  "mac.com",
  "proton.me",
  "protonmail.com",
  "aol.com",
  "gmx.com",
  "gmx.de",
  "web.de",
  "qq.com",
  "163.com",
  "yandex.ru",
  "mail.ru",
  "zoho.com",
  "fastmail.com",
]);

const DnsAnswer = Schema.Struct({ type: Schema.Number, data: Schema.String });
const DnsResponse = Schema.Struct({ Status: Schema.Number, Answer: Schema.optional(Schema.Array(DnsAnswer)) });
type DnsResponse = typeof DnsResponse.Type;
const decodeDnsResponse = Schema.decodeUnknownOption(DnsResponse);

export type DnsLookup = (domain: string, type: "MX" | "A" | "AAAA") => Effect.Effect<Option.Option<DnsResponse>>;

const dnsOverHttpsLookup: DnsLookup = (domain, type) =>
  Effect.tryPromise({
    try: async (signal) => {
      const url = new URL(DNS_OVER_HTTPS_URL);
      url.searchParams.set("name", domain);
      url.searchParams.set("type", type);
      const response = await fetch(url, {
        headers: { accept: "application/dns-json" },
        signal: AbortSignal.any([signal, AbortSignal.timeout(LOOKUP_TIMEOUT_MS)]),
      });
      return response.ok ? decodeDnsResponse(await response.json()) : Option.none();
    },
    catch: () => "lookup_failed" as const,
  }).pipe(Effect.orElseSucceed(() => Option.none<DnsResponse>()));

type DomainVerdict = "receives" | "refuses" | "unknown";

interface MailDomainCache {
  readonly get: (domain: string) => Effect.Effect<Option.Option<boolean>>;
  readonly put: (domain: string, receives: boolean) => Effect.Effect<void>;
}

export function createMailDomainCheck(
  lookup: DnsLookup = dnsOverHttpsLookup,
  cache: MailDomainCache = edgeMailDomainCache(),
): MailDomainCheck {
  return Effect.fn("MailDomain.check")(function* (email: string) {
    const domain = email.slice(email.lastIndexOf("@") + 1).toLowerCase();
    if (MISTYPED_DOMAINS.has(domain)) return false;
    if (KNOWN_MAIL_DOMAINS.has(domain)) return true;
    const cached = yield* cache.get(domain);
    if (Option.isSome(cached)) return cached.value;
    const verdict = yield* domainVerdict(lookup, domain).pipe(
      Effect.timeoutOption(CHECK_DEADLINE_MS),
      Effect.map(Option.getOrElse(() => "unknown" as const)),
    );
    if (verdict === "unknown") return true;
    const receives = verdict === "receives";
    yield* cache.put(domain, receives);
    return receives;
  });
}

function edgeMailDomainCache(): MailDomainCache {
  const memory = new Map<string, { receives: boolean; until: number }>();
  const remember = (domain: string, receives: boolean, ttlMs: number) => {
    if (memory.size >= MAX_CACHED_DOMAINS) memory.clear();
    memory.set(domain, { receives, until: Date.now() + ttlMs });
  };
  const request = (domain: string) => new Request(`${EDGE_CACHE_URL}${encodeURIComponent(domain)}`);

  const get = Effect.fn("MailDomainCache.get")(
    function* (domain: string) {
      const known = memory.get(domain);
      if (known && known.until > Date.now()) return Option.some(known.receives);
      const edge = yield* openEdgeCache();
      if (!edge) return Option.none<boolean>();
      const response = yield* Effect.tryPromise(() => edge.match(request(domain)));
      if (!response) return Option.none<boolean>();
      const body = yield* Effect.tryPromise(() => response.text());
      if (body !== RECEIVES && body !== REFUSES) return Option.none<boolean>();
      const receives = body === RECEIVES;
      remember(domain, receives, MEMORY_AFTER_EDGE_HIT_MS);
      return Option.some(receives);
    },
    Effect.orElseSucceed(() => Option.none<boolean>()),
  );

  const put = Effect.fn("MailDomainCache.put")(
    function* (domain: string, receives: boolean) {
      const ttlMs = receives ? RECEIVING_TTL_MS : REFUSING_TTL_MS;
      remember(domain, receives, ttlMs);
      const edge = yield* openEdgeCache();
      if (!edge) return;
      const response = new Response(receives ? RECEIVES : REFUSES, {
        headers: { "Cache-Control": `public, max-age=${ttlMs / 1_000}`, "Content-Type": "text/plain" },
      });
      yield* Effect.tryPromise(() => edge.put(request(domain), response));
    },
    (operation) => Effect.ignore(operation),
  );

  return { get, put };
}

function openEdgeCache(): Effect.Effect<Cache | null> {
  if (typeof caches === "undefined") return Effect.succeed(null);
  return Effect.tryPromise(() => caches.open(EDGE_CACHE_NAME)).pipe(Effect.orElseSucceed(() => null));
}

const domainVerdict = Effect.fn("MailDomain.verdict")(function* (lookup: DnsLookup, domain: string) {
  const mx = yield* lookup(domain, "MX");
  if (Option.isNone(mx)) return "unknown" satisfies DomainVerdict;
  if (mx.value.Status === DNS_STATUS_NO_SUCH_DOMAIN) return "refuses" satisfies DomainVerdict;
  if (mx.value.Status !== DNS_STATUS_NO_ERROR) return "unknown" satisfies DomainVerdict;
  const exchanges = answersOf(mx.value, DNS_TYPE_MX).map(mailExchange);
  if (exchanges.length > 0) {
    return exchanges.some((exchange) => exchange !== ".") ? "receives" : ("refuses" satisfies DomainVerdict);
  }
  const addresses = yield* Effect.all(
    [
      lookup(domain, "A").pipe(Effect.map(Option.map((response) => ({ response, answerType: DNS_TYPE_A })))),
      lookup(domain, "AAAA").pipe(Effect.map(Option.map((response) => ({ response, answerType: DNS_TYPE_AAAA })))),
    ],
    { concurrency: 2 },
  );
  if (
    addresses.some(
      (address) => Option.isSome(address) && answersOf(address.value.response, address.value.answerType).length > 0,
    )
  )
    return "receives" satisfies DomainVerdict;
  if (addresses.some((address) => Option.isNone(address) || address.value.response.Status !== DNS_STATUS_NO_ERROR))
    return "unknown" satisfies DomainVerdict;
  return "refuses" satisfies DomainVerdict;
});

function answersOf(response: DnsResponse, type: number) {
  return (response.Answer ?? []).filter((answer) => answer.type === type);
}

function mailExchange(answer: { data: string }): string {
  return answer.data.trim().split(/\s+/u).at(-1) ?? "";
}
