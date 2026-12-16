import { emailDomainOf, isEmailAddress, type SentMessageStats } from "@openbot/contracts/ipc";
import { Option, Schema } from "effect";

const DAY_MS = 86_400_000;
const COMMON_DOMAINS = new Set([
  "126.com",
  "163.com",
  "aol.com",
  "email.com",
  "fastmail.com",
  "gmail.com",
  "googlemail.com",
  "gmx.com",
  "gmx.de",
  "hey.com",
  "icloud.com",
  "interia.pl",
  "mac.com",
  "mail.com",
  "mail.ru",
  "me.com",
  "msn.com",
  "naver.com",
  "o2.pl",
  "onet.pl",
  "pm.me",
  "privaterelay.appleid.com",
  "proton.me",
  "protonmail.com",
  "qq.com",
  "tuta.com",
  "tutanota.com",
  "web.de",
  "wp.pl",
  "ya.ru",
  "yandex.com",
  "yandex.ru",
  "ymail.com",
  "zoho.com",
]);
const REGIONAL_PROVIDERS = /^(?:hotmail|live|outlook|yahoo)\.(?:com|[a-z]{2}|(?:com|co)\.[a-z]{2})$/u;
const COMMON_USAGE = { days: 14, messages: 100 };
const OTHER_USAGE = { days: 7, messages: 20 };

const decodeUsage = Schema.decodeUnknownOption(
  Schema.fromJsonString(
    Schema.Struct({
      firstSentAt: Schema.Finite,
      sent: Schema.Int,
      servers: Schema.optional(
        Schema.Record(Schema.String, Schema.Struct({ sent: Schema.Int, included: Schema.Boolean })),
      ),
    }),
  ),
);

function storageKey(accountId: string): string {
  return `openbot:license-reminder:v1:${accountId}`;
}

function usage(accountId: string) {
  const saved = window.localStorage.getItem(storageKey(accountId));
  if (saved === null) return { firstSentAt: 0, sent: 0, servers: undefined };
  if (saved === "shown") return null;
  return Option.getOrNull(decodeUsage(saved));
}

function updateUsage(accountId: string, serverId: string, history?: SentMessageStats) {
  const current = usage(accountId);
  if (!current) return;
  const previous = current.servers?.[serverId];
  const counted = previous?.sent ?? (current.servers ? 0 : current.sent);
  const added = history ? Math.max(0, history.sentCount - counted) : 1;
  const first = history ? (history.firstSentAt ? Date.parse(history.firstSentAt) : 0) : Date.now();
  if (!Number.isFinite(first) || first < 0 || first > Date.now()) return;
  const firstSentAt =
    first && current.firstSentAt ? Math.min(first, current.firstSentAt) : first || current.firstSentAt;
  const sent = Math.min(COMMON_USAGE.messages, current.sent + added);
  if (!history && sent === current.sent) return;
  const server = { sent: counted + added, included: !!history || previous?.included === true };
  window.localStorage.setItem(
    storageKey(accountId),
    JSON.stringify({
      firstSentAt,
      sent,
      servers: { ...current.servers, [serverId]: server },
    }),
  );
}

export async function includeLicenseReminderHistory(
  accountId: string,
  serverId: string,
  read: (serverId: string) => Promise<SentMessageStats | null>,
): Promise<void> {
  try {
    const current = usage(accountId);
    if (!current || current.servers?.[serverId]?.included) return;
    const history = await read(serverId);
    if (!history) return;
    const latest = usage(accountId);
    if (!latest || latest.servers?.[serverId]?.included) return;
    if (latest.servers?.[serverId]?.sent !== current.servers?.[serverId]?.sent) return;
    updateUsage(accountId, serverId, history);
  } catch {
    return;
  }
}

export function noteLicenseReminderSend(accountId: string | null, serverId: string): void {
  if (!accountId) return;
  try {
    updateUsage(accountId, serverId);
  } catch {
    return;
  }
}

export function licenseReminderDue(accountId: string, email: string): boolean {
  const domain = emailDomainOf(email);
  const threshold =
    !isEmailAddress(email) || COMMON_DOMAINS.has(domain) || REGIONAL_PROVIDERS.test(domain)
      ? COMMON_USAGE
      : OTHER_USAGE;
  try {
    const current = usage(accountId);
    return (
      current !== null &&
      current.sent >= threshold.messages &&
      current.firstSentAt > 0 &&
      Date.now() - current.firstSentAt >= threshold.days * DAY_MS
    );
  } catch {
    return false;
  }
}

export function claimLicenseReminder(accountId: string, email: string): boolean {
  if (!licenseReminderDue(accountId, email)) return false;
  try {
    window.localStorage.setItem(storageKey(accountId), "shown");
    return true;
  } catch {
    return false;
  }
}
