import type { TeamMemberSummary } from "@openbot/contracts/ipc";

const SHARED_MAIL_NAMES = new Set([
  "126",
  "163",
  "aol",
  "btinternet",
  "fastmail",
  "gmail",
  "gmx",
  "googlemail",
  "hey",
  "hotmail",
  "icloud",
  "interia",
  "laposte",
  "libero",
  "live",
  "mac",
  "mail",
  "me",
  "msn",
  "naver",
  "o2",
  "onet",
  "outlook",
  "pm",
  "posteo",
  "proton",
  "protonmail",
  "qq",
  "rambler",
  "rocketmail",
  "seznam",
  "t-online",
  "tuta",
  "tutanota",
  "web",
  "wp",
  "yahoo",
  "yandex",
  "ymail",
  "zoho",
]);

const PRIVATE_TOP_LEVELS = new Set([
  "arpa",
  "corp",
  "example",
  "home",
  "internal",
  "intranet",
  "invalid",
  "lan",
  "local",
  "localdomain",
  "localhost",
  "test",
]);

const REGIONAL_SECOND_LEVELS = new Set(["ac", "co", "com", "edu", "gov", "ne", "net", "or", "org"]);

const HOST_LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const TOP_LEVEL = /^[a-z]{2,63}$/;

function publicLabels(domain: string): string[] | null {
  const labels = domain.split(".");
  const top = labels.at(-1) ?? "";
  if (labels.length < 2 || !labels.every((label) => HOST_LABEL.test(label))) return null;
  return TOP_LEVEL.test(top) && !PRIVATE_TOP_LEVELS.has(top) ? labels : null;
}

function siteLabels(labels: string[]): string[] | null {
  const regional = (labels.at(-1) ?? "").length === 2 && REGIONAL_SECOND_LEVELS.has(labels.at(-2) ?? "");
  if (regional && labels.length < 3) return null;
  return labels.slice(regional ? -3 : -2);
}

function siteIcons(address: string): string[] {
  const labels = publicLabels(address.slice(address.lastIndexOf("@") + 1));
  const site = labels ? siteLabels(labels) : null;
  if (!labels || !site || SHARED_MAIL_NAMES.has(site[0] ?? "")) return [];
  return [...new Set([site.join("."), labels.join(".")])].flatMap((host) => [
    `https://${host}/apple-touch-icon.png`,
    `https://${host}/favicon.ico`,
  ]);
}

export function senderPictures(input: {
  people: () => readonly Pick<TeamMemberSummary, "email" | "avatarUrl">[];
  remoteContent: () => boolean;
}): (address: string) => readonly string[] {
  return (address) => {
    const wanted = address.trim().toLowerCase();
    const avatar = input.people().find((person) => person.email?.trim().toLowerCase() === wanted)?.avatarUrl;
    const own = avatar ? [avatar] : [];
    return input.remoteContent() ? [...own, ...siteIcons(wanted)] : own;
  };
}
