import type { TeamMemberSummary } from "@openbot/contracts/ipc";

const SHARED_MAIL_SITES = new Set([
  "163.com",
  "aol.com",
  "fastmail.com",
  "gmail.com",
  "gmx.com",
  "gmx.de",
  "gmx.net",
  "googlemail.com",
  "hey.com",
  "hotmail.com",
  "icloud.com",
  "interia.pl",
  "live.com",
  "mac.com",
  "mail.com",
  "me.com",
  "msn.com",
  "o2.pl",
  "onet.pl",
  "outlook.com",
  "pm.me",
  "proton.me",
  "protonmail.com",
  "qq.com",
  "tutanota.com",
  "web.de",
  "wp.pl",
  "yahoo.com",
  "yandex.com",
  "yandex.ru",
  "ymail.com",
  "zoho.com",
]);

function siteOf(domain: string): string {
  return domain.split(".").slice(-2).join(".");
}

function siteIcons(address: string): string[] {
  const domain = address.slice(address.lastIndexOf("@") + 1);
  if (!domain.includes(".") || SHARED_MAIL_SITES.has(siteOf(domain))) return [];
  return [...new Set([siteOf(domain), domain])].flatMap((host) => [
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
