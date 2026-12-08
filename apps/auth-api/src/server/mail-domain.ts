import { Effect, Option, Schema } from "effect";

export type MailDomainCheck = (email: string) => Effect.Effect<boolean>;

export const acceptEveryMailDomain: MailDomainCheck = () => Effect.succeed(true);

const DNS_OVER_HTTPS_URL = "https://cloudflare-dns.com/dns-query";
const LOOKUP_TIMEOUT_MS = 2_000;
const RESULT_TTL_MS = 60 * 60_000;
const MAX_CACHED_DOMAINS = 2_000;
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

export const dnsOverHttpsLookup: DnsLookup = (domain, type) =>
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

export function createMailDomainCheck(lookup: DnsLookup = dnsOverHttpsLookup): MailDomainCheck {
  const cache = new Map<string, { receives: boolean; until: number }>();
  return Effect.fn("MailDomain.check")(function* (email: string) {
    const domain = email.slice(email.lastIndexOf("@") + 1).toLowerCase();
    if (MISTYPED_DOMAINS.has(domain)) return false;
    if (KNOWN_MAIL_DOMAINS.has(domain)) return true;
    const cached = cache.get(domain);
    if (cached && cached.until > Date.now()) return cached.receives;
    const verdict = yield* domainVerdict(lookup, domain);
    if (verdict === "unknown") return true;
    const receives = verdict === "receives";
    if (cache.size >= MAX_CACHED_DOMAINS) cache.clear();
    cache.set(domain, { receives, until: Date.now() + RESULT_TTL_MS });
    return receives;
  });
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
  for (const [type, answerType] of [
    ["A", DNS_TYPE_A],
    ["AAAA", DNS_TYPE_AAAA],
  ] as const) {
    const address = yield* lookup(domain, type);
    if (Option.isNone(address) || address.value.Status !== DNS_STATUS_NO_ERROR)
      return "unknown" satisfies DomainVerdict;
    if (answersOf(address.value, answerType).length > 0) return "receives" satisfies DomainVerdict;
  }
  return "refuses" satisfies DomainVerdict;
});

function answersOf(response: DnsResponse, type: number) {
  return (response.Answer ?? []).filter((answer) => answer.type === type);
}

function mailExchange(answer: { data: string }): string {
  return answer.data.trim().split(/\s+/u).at(-1) ?? "";
}
