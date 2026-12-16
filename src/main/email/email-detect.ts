import { resolveMx, resolveSrv } from "node:dns/promises";
import type { EmailDetectInput, EmailDetectResult, EmailSecurity, EmailServer } from "@openbot/contracts/ipc";
import { EMAIL_LIMITS, isEmailServer } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { type DetectedServers, fetchAutoconfig } from "./email-autoconfig";
import {
  domainOf,
  type EmailPreset,
  FASTMAIL,
  GMAIL,
  ICLOUD,
  OUTLOOK,
  PRIVATE_EMAIL,
  presetForDomain,
  presetForHost,
  YAHOO,
  ZOHO,
  ZOHO_EU,
} from "./email-presets";

const DNS_TIMEOUT_MS = 5_000;

const MX_PRESETS: readonly (readonly [string, EmailPreset])[] = [
  ["google.com", GMAIL],
  ["googlemail.com", GMAIL],
  ["privateemail.com", PRIVATE_EMAIL],
  ["mail.protection.outlook.com", OUTLOOK],
  ["messagingengine.com", FASTMAIL],
  ["zoho.com", ZOHO],
  ["zoho.eu", ZOHO_EU],
  ["icloud.com", ICLOUD],
  ["yahoodns.net", YAHOO],
];

function googleAccountUrl(page: string, address: string): string {
  const target = new URL(page);
  target.searchParams.set("authuser", address);
  const chooser = new URL("https://accounts.google.com/AccountChooser");
  chooser.searchParams.set("Email", address);
  chooser.searchParams.set("continue", target.href);
  return chooser.href.length <= EMAIL_LIMITS.url ? chooser.href : page;
}

function helpUrlFor(preset: EmailPreset | null, address: string): string | null {
  if (!preset?.helpUrl) return null;
  return preset.providerId === GMAIL.providerId ? googleAccountUrl(preset.helpUrl, address) : preset.helpUrl;
}

function fromPreset(preset: EmailPreset, address: string): EmailDetectResult {
  return {
    providerId: preset.providerId,
    auth: preset.auth,
    imap: { ...preset.imap },
    smtp: { ...preset.smtp },
    helpUrl: helpUrlFor(preset, address),
  };
}

function fromServers(servers: DetectedServers, address: string): EmailDetectResult {
  const preset = presetForHost(servers.imap.host);
  return {
    providerId: preset?.providerId ?? null,
    auth: preset?.auth ?? "password",
    imap: servers.imap,
    smtp: servers.smtp,
    helpUrl: helpUrlFor(preset, address),
  };
}

const NOTHING_FOUND: EmailDetectResult = { providerId: null, auth: "password", imap: null, smtp: null, helpUrl: null };

function dnsLookup<A>(lookup: () => Promise<A[]>) {
  return Effect.tryPromise({ try: lookup, catch: () => null }).pipe(
    Effect.timeoutOrElse({ duration: DNS_TIMEOUT_MS, orElse: () => Effect.succeed<A[]>([]) }),
    Effect.orElseSucceed((): A[] => []),
  );
}

function hostMatches(host: string, suffix: string): boolean {
  return host === suffix || host.endsWith(`.${suffix}`);
}

function baseDomain(host: string): string {
  const labels = host.toLowerCase().replace(/\.$/u, "").split(".");
  const country = labels.at(-1)?.length === 2;
  const short = (labels.at(-2)?.length ?? 0) <= 3;
  const size = labels.length >= 3 && country && short ? 3 : 2;
  return labels.slice(-size).join(".");
}

const autoconfigUrls = (domain: string, address: string) => [
  `https://autoconfig.${domain}/mail/config-v1.1.xml?emailaddress=${encodeURIComponent(address)}`,
  `https://${domain}/.well-known/autoconfig/mail/config-v1.1.xml`,
  `https://autoconfig.thunderbird.net/v1.1/${domain}`,
];

const fromMx = Effect.fn("EmailDetect.fromMx")(function* (domain: string, address: string) {
  const records = yield* dnsLookup(() => resolveMx(domain));
  const lowest = Math.min(...records.map((record) => record.priority));
  const hosts = records
    .filter((record) => record.priority === lowest)
    .map((record) => record.exchange.toLowerCase().replace(/\.$/u, ""));
  const host = hosts[0];
  if (!host) return null;
  const preset = hosts.flatMap((entry) => MX_PRESETS.find(([suffix]) => hostMatches(entry, suffix))?.[1] ?? [])[0];
  if (preset) return fromPreset(preset, address);
  const base = baseDomain(host);
  if (base === domain) return null;
  const servers = yield* fetchAutoconfig(`https://autoconfig.thunderbird.net/v1.1/${base}`, address);
  return servers ? fromServers(servers, address) : null;
});

const srvServer = Effect.fn("EmailDetect.srvServer")(function* (name: string, security: EmailSecurity) {
  const records = yield* dnsLookup(() => resolveSrv(name));
  const first = [...records].sort((left, right) => left.priority - right.priority)[0];
  if (!first || first.name === "." || first.name === "") return null;
  const server: EmailServer = { host: first.name.toLowerCase().replace(/\.$/u, ""), port: first.port, security };
  return isEmailServer(server) ? server : null;
});

const fromSrv = Effect.fn("EmailDetect.fromSrv")(function* (domain: string, address: string) {
  const [imaps, imap, submissions, submission] = yield* Effect.all(
    [
      srvServer(`_imaps._tcp.${domain}`, "tls"),
      srvServer(`_imap._tcp.${domain}`, "starttls"),
      srvServer(`_submissions._tcp.${domain}`, "tls"),
      srvServer(`_submission._tcp.${domain}`, "starttls"),
    ],
    { concurrency: "unbounded" },
  );
  const incoming = imaps ?? imap;
  const outgoing = submissions ?? submission;
  return incoming && outgoing ? fromServers({ imap: incoming, smtp: outgoing }, address) : null;
});

export const detectEmailSettings = Effect.fn("EmailDetect.detect")(function* (input: EmailDetectInput) {
  const address = input.address.trim();
  const domain = domainOf(address);
  const preset = presetForDomain(domain);
  if (preset) return fromPreset(preset, address);
  const configs = yield* Effect.all(
    autoconfigUrls(domain, address).map((url) => fetchAutoconfig(url, address)),
    { concurrency: "unbounded" },
  );
  const config = configs.find((servers) => servers !== null);
  if (config) return fromServers(config, address);
  const mx = yield* fromMx(domain, address);
  if (mx) return mx;
  return (yield* fromSrv(domain, address)) ?? NOTHING_FOUND;
});
