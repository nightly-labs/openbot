import type { EmailAuthKind, EmailServer } from "@openbot/contracts/ipc";

export interface EmailPreset {
  providerId: string;
  auth: EmailAuthKind;
  imap: EmailServer;
  smtp: EmailServer;
  helpUrl: string | null;
}

function tls(host: string, port: number): EmailServer {
  return { host, port, security: "tls" };
}

function starttls(host: string, port: number): EmailServer {
  return { host, port, security: "starttls" };
}

export const GMAIL: EmailPreset = {
  providerId: "gmail",
  auth: "app-password",
  imap: tls("imap.gmail.com", 993),
  smtp: tls("smtp.gmail.com", 465),
  helpUrl: "https://myaccount.google.com/apppasswords",
};

export const ICLOUD: EmailPreset = {
  providerId: "icloud",
  auth: "app-password",
  imap: tls("imap.mail.me.com", 993),
  smtp: starttls("smtp.mail.me.com", 587),
  helpUrl: "https://account.apple.com/account/manage",
};

export const YAHOO: EmailPreset = {
  providerId: "yahoo",
  auth: "app-password",
  imap: tls("imap.mail.yahoo.com", 993),
  smtp: tls("smtp.mail.yahoo.com", 465),
  helpUrl: "https://login.yahoo.com/account/security",
};

export const AOL: EmailPreset = {
  providerId: "aol",
  auth: "app-password",
  imap: tls("imap.aol.com", 993),
  smtp: tls("smtp.aol.com", 465),
  helpUrl: "https://login.aol.com/account/security",
};

export const FASTMAIL: EmailPreset = {
  providerId: "fastmail",
  auth: "app-password",
  imap: tls("imap.fastmail.com", 993),
  smtp: tls("smtp.fastmail.com", 465),
  helpUrl: "https://app.fastmail.com/settings/security/apps",
};

export const ZOHO: EmailPreset = {
  providerId: "zoho",
  auth: "password",
  imap: tls("imap.zoho.com", 993),
  smtp: tls("smtp.zoho.com", 465),
  helpUrl: null,
};

export const ZOHO_EU: EmailPreset = { ...ZOHO, imap: tls("imap.zoho.eu", 993), smtp: tls("smtp.zoho.eu", 465) };

const GMX_COM: EmailPreset = {
  providerId: "gmx",
  auth: "password",
  imap: tls("imap.gmx.com", 993),
  smtp: starttls("mail.gmx.com", 587),
  helpUrl: null,
};

const GMX_NET: EmailPreset = { ...GMX_COM, imap: tls("imap.gmx.net", 993), smtp: starttls("mail.gmx.net", 587) };

export const OUTLOOK: EmailPreset = {
  providerId: "outlook",
  auth: "oauth-only",
  imap: tls("outlook.office365.com", 993),
  smtp: starttls("smtp-mail.outlook.com", 587),
  helpUrl: null,
};

const PROTON: EmailPreset = {
  providerId: "proton",
  auth: "password",
  imap: starttls("127.0.0.1", 1143),
  smtp: starttls("127.0.0.1", 1025),
  helpUrl: "https://proton.me/mail/bridge",
};

export const PRIVATE_EMAIL: EmailPreset = {
  providerId: "privateemail",
  auth: "password",
  imap: tls("mail.privateemail.com", 993),
  smtp: tls("mail.privateemail.com", 465),
  helpUrl: null,
};

const ALL_PRESETS: readonly EmailPreset[] = [
  GMAIL,
  ICLOUD,
  YAHOO,
  AOL,
  FASTMAIL,
  ZOHO,
  GMX_COM,
  OUTLOOK,
  PROTON,
  PRIVATE_EMAIL,
];

const DOMAIN_PRESETS: ReadonlyMap<string, EmailPreset> = new Map([
  ["gmail.com", GMAIL],
  ["googlemail.com", GMAIL],
  ["icloud.com", ICLOUD],
  ["me.com", ICLOUD],
  ["mac.com", ICLOUD],
  ["ymail.com", YAHOO],
  ["rocketmail.com", YAHOO],
  ["aol.com", AOL],
  ["fastmail.com", FASTMAIL],
  ["fastmail.fm", FASTMAIL],
  ["zoho.com", ZOHO],
  ["zohomail.com", ZOHO],
  ["zoho.eu", ZOHO_EU],
  ["gmx.com", GMX_COM],
  ["gmx.us", GMX_COM],
  ["gmx.net", GMX_NET],
  ["gmx.de", GMX_NET],
  ["gmx.at", GMX_NET],
  ["gmx.ch", GMX_NET],
  ["outlook.com", OUTLOOK],
  ["hotmail.com", OUTLOOK],
  ["live.com", OUTLOOK],
  ["msn.com", OUTLOOK],
  ["proton.me", PROTON],
  ["protonmail.com", PROTON],
  ["protonmail.ch", PROTON],
  ["pm.me", PROTON],
  ["privateemail.com", PRIVATE_EMAIL],
]);

const YAHOO_DOMAIN_PATTERN = /^yahoo\.(?:com|[a-z]{2}|co\.[a-z]{2}|com\.[a-z]{2})$/u;
const OUTLOOK_DOMAIN_PATTERN = /^(?:outlook|hotmail|live)\.(?:[a-z]{2}|co\.[a-z]{2}|com\.[a-z]{2})$/u;

export function presetForDomain(domain: string): EmailPreset | null {
  const normalized = domain.toLowerCase();
  const direct = DOMAIN_PRESETS.get(normalized);
  if (direct) return direct;
  if (normalized !== "yahoo.co.jp" && YAHOO_DOMAIN_PATTERN.test(normalized)) return YAHOO;
  if (OUTLOOK_DOMAIN_PATTERN.test(normalized)) return OUTLOOK;
  return null;
}

export function presetById(providerId: string | null): EmailPreset | null {
  return ALL_PRESETS.find((preset) => preset.providerId === providerId) ?? null;
}

const HOST_SUFFIXES: readonly (readonly [string, EmailPreset])[] = [
  ["gmail.com", GMAIL],
  ["googlemail.com", GMAIL],
  ["mail.me.com", ICLOUD],
  ["mail.yahoo.com", YAHOO],
  ["aol.com", AOL],
  ["fastmail.com", FASTMAIL],
  ["messagingengine.com", FASTMAIL],
  ["zoho.com", ZOHO],
  ["zoho.eu", ZOHO_EU],
  ["gmx.com", GMX_COM],
  ["gmx.net", GMX_NET],
  ["office365.com", OUTLOOK],
  ["outlook.com", OUTLOOK],
  ["privateemail.com", PRIVATE_EMAIL],
];

function hostMatches(host: string, suffix: string): boolean {
  return host === suffix || host.endsWith(`.${suffix}`);
}

export function presetForHost(host: string): EmailPreset | null {
  const normalized = host.toLowerCase();
  return HOST_SUFFIXES.find(([suffix]) => hostMatches(normalized, suffix))?.[1] ?? null;
}

export function isMicrosoftHost(host: string): boolean {
  const normalized = host.toLowerCase();
  return hostMatches(normalized, "office365.com") || hostMatches(normalized, "outlook.com");
}

export function isLoopbackHost(host: string): boolean {
  const normalized = host.toLowerCase();
  return normalized === "127.0.0.1" || normalized === "::1" || normalized === "localhost";
}

export function domainOf(address: string): string {
  return address.slice(address.lastIndexOf("@") + 1).toLowerCase();
}
