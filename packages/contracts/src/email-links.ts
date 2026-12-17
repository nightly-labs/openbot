import { agentTemplateShareOrigin, OPENBOT_AGENT_TEMPLATE_ORIGIN } from "./agent-template-links";

export const OPENBOT_EMAIL_LINK_HOST = "email";
export const WEB_APP_EMAIL_SERVER_PARAM = "email";
export const WEB_APP_EMAIL_ACCOUNT_PARAM = "emailAccount";
export const WEB_APP_EMAIL_MESSAGE_PARAM = "emailMessage";
const APP_MESSAGE_PARAM = "message";
const WEB_APP_PATH = "/app";

export interface EmailLink {
  serverId: string;
  accountId: string;
  messageId: string;
}

const LINK_ID_PATTERN = /^[A-Za-z0-9._:-]{1,128}$/u;
const BARE_MESSAGE_ID_PATTERN = /^[^<>\s]{1,998}$/u;

function isLinkId(value: string): boolean {
  return LINK_ID_PATTERN.test(value);
}

function bareMessageId(messageId: string): string | null {
  const bare = messageId.startsWith("<") && messageId.endsWith(">") ? messageId.slice(1, -1) : null;
  return bare !== null && BARE_MESSAGE_ID_PATTERN.test(bare) ? bare : null;
}

function emailLinkOf(serverId: string, accountId: string, bare: string | null): EmailLink | null {
  if (!isLinkId(serverId) || !isLinkId(accountId) || bare === null || !BARE_MESSAGE_ID_PATTERN.test(bare)) return null;
  return { serverId, accountId, messageId: `<${bare}>` };
}

export function emailLinkFromParts(serverId: string, accountId: string, messageId: string): EmailLink | null {
  return emailLinkOf(serverId, accountId, bareMessageId(messageId));
}

function assertedBare(link: EmailLink): string {
  const bare = bareMessageId(link.messageId);
  if (!isLinkId(link.serverId) || !isLinkId(link.accountId) || bare === null)
    throw new Error("The OpenBot email link is invalid.");
  return bare;
}

export function emailLinkWebOrigin(apiOrigin: string): string {
  return agentTemplateShareOrigin(apiOrigin);
}

export function createWebAppEmailUrl(link: EmailLink, origin: string = OPENBOT_AGENT_TEMPLATE_ORIGIN): string {
  const params = new URLSearchParams({
    [WEB_APP_EMAIL_SERVER_PARAM]: link.serverId,
    [WEB_APP_EMAIL_ACCOUNT_PARAM]: link.accountId,
    [WEB_APP_EMAIL_MESSAGE_PARAM]: assertedBare(link),
  });
  return `${origin}${WEB_APP_PATH}?${params.toString()}`;
}

export function createOpenBotEmailUrl(link: EmailLink): string {
  const params = new URLSearchParams({ [APP_MESSAGE_PARAM]: assertedBare(link) });
  return `openbot://${OPENBOT_EMAIL_LINK_HOST}/${link.serverId}/${link.accountId}?${params.toString()}`;
}

export function emailLinkFromWebAppSearch(search: string): EmailLink | null {
  const params = new URLSearchParams(search);
  const serverId = params.get(WEB_APP_EMAIL_SERVER_PARAM);
  const accountId = params.get(WEB_APP_EMAIL_ACCOUNT_PARAM);
  const message = params.get(WEB_APP_EMAIL_MESSAGE_PARAM);
  if (serverId === null || accountId === null || message === null) return null;
  return emailLinkOf(serverId, accountId, message);
}

export function withoutEmailLinkParams(url: URL): URL {
  const next = new URL(url);
  next.searchParams.delete(WEB_APP_EMAIL_SERVER_PARAM);
  next.searchParams.delete(WEB_APP_EMAIL_ACCOUNT_PARAM);
  next.searchParams.delete(WEB_APP_EMAIL_MESSAGE_PARAM);
  return next;
}

function isWebAppOrigin(url: URL): boolean {
  if (url.protocol === "https:") return url.origin === OPENBOT_AGENT_TEMPLATE_ORIGIN;
  return url.protocol === "http:" && (url.hostname === "127.0.0.1" || url.hostname === "localhost");
}

export function parseWebAppEmailUrl(value: string): EmailLink | null {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (!isWebAppOrigin(url) || url.pathname !== WEB_APP_PATH || url.username !== "" || url.password !== "") return null;
  return emailLinkFromWebAppSearch(url.search);
}

export function parseOpenBotEmailUrl(value: string): EmailLink | null {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== "openbot:" || url.hostname !== OPENBOT_EMAIL_LINK_HOST || url.hash !== "") return null;
  const [serverId, accountId, ...extra] = url.pathname.replace(/^\//u, "").split("/");
  if (serverId === undefined || accountId === undefined || extra.length > 0) return null;
  return emailLinkOf(serverId, accountId, url.searchParams.get(APP_MESSAGE_PARAM));
}

export function parseEmailLink(value: string): EmailLink | null {
  return parseOpenBotEmailUrl(value) ?? parseWebAppEmailUrl(value);
}
