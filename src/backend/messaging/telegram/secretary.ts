import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import type { DynamicRecord } from "@openbot/contracts/runtime-values";
import { isDynamicRecord, isNumber, isString } from "@openbot/contracts/runtime-values";

export type SecretaryConfig = {
  enabled: boolean;
  triggerWords: string[];
  allowFrom: Set<string>;
  autoReply: boolean;
  directory: string;
};

export function loadSecretaryConfig(env: NodeJS.ProcessEnv = process.env): SecretaryConfig {
  const enabled = (env.OPENBOT_SECRETARY_ENABLED ?? "false").toLowerCase() === "true";
  const triggers = (env.OPENBOT_SECRETARY_TRIGGER_WORDS ?? "")
    .split(",")
    .map((word) => word.trim())
    .filter(Boolean);
  const allowFrom = new Set(
    (env.OPENBOT_SECRETARY_ALLOW_FROM ?? "")
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean),
  );
  return {
    enabled,
    triggerWords: triggers,
    allowFrom,
    autoReply: (env.OPENBOT_SECRETARY_AUTO_REPLY ?? "false").toLowerCase() === "true",
    directory: env.OPENBOT_SECRETARY_DIR ?? join(homedir(), "OpenBot", "memory", "secretary"),
  };
}

export type BusinessInbound = {
  businessConnectionId: string | null;
  chatId: string;
  authorId: string;
  authorName: string;
  text: string;
  messageId: number | null;
  replyToBot: boolean;
  replyToMessageId: number | null;
  forwardFrom: string | null;
  botUserId: string | null;
  isEchoToBot: boolean;
};

export function parseBusinessUpdate(update: DynamicRecord, botId: string): BusinessInbound | null {
  const businessMessage =
    (isDynamicRecord(update.business_message) && update.business_message) ||
    (isDynamicRecord(update.edited_business_message) && update.edited_business_message) ||
    null;
  if (!businessMessage || !isDynamicRecord(businessMessage.chat)) return null;
  const chat = businessMessage.chat;
  const chatId = String(chat.id);
  const from = isDynamicRecord(businessMessage.from) ? businessMessage.from : null;
  const authorId = from ? String(from.id) : chatId;
  const authorName = personName(from ?? chat);
  const text = isString(businessMessage.text)
    ? businessMessage.text
    : isString(businessMessage.caption)
      ? businessMessage.caption
      : "";
  const businessConnectionId = isString(businessMessage.business_connection_id)
    ? businessMessage.business_connection_id
    : isDynamicRecord(update.business_connection) && isString(update.business_connection.id)
      ? update.business_connection.id
      : null;
  const reply = isDynamicRecord(businessMessage.reply_to_message) ? businessMessage.reply_to_message : null;
  const replyFrom = reply && isDynamicRecord(reply.from) ? reply.from : null;
  const replyToBot = replyFrom !== null && String(replyFrom.id) === botId;
  const forwardFrom = forwardLabel(businessMessage);
  const botUserId = botId;
  const isEchoToBot = chatId === botId;
  return {
    businessConnectionId,
    chatId,
    authorId,
    authorName,
    text,
    messageId: isNumber(businessMessage.message_id) ? businessMessage.message_id : null,
    replyToBot,
    replyToMessageId: reply && isNumber(reply.message_id) ? reply.message_id : null,
    forwardFrom,
    botUserId,
    isEchoToBot,
  };
}

function personName(person: DynamicRecord): string {
  const first = isString(person.first_name) ? person.first_name.trim() : "";
  const last = isString(person.last_name) ? person.last_name.trim() : "";
  const username = isString(person.username) ? person.username.trim() : "";
  const title = isString(person.title) ? person.title.trim() : "";
  return [first, last].filter(Boolean).join(" ") || title || (username ? `@${username}` : "unknown");
}

function forwardLabel(message: DynamicRecord): string | null {
  const origin = isDynamicRecord(message.forward_origin) ? message.forward_origin : null;
  if (!origin) {
    if (isDynamicRecord(message.forward_from)) return personName(message.forward_from);
    if (isDynamicRecord(message.forward_from_chat) && isString(message.forward_from_chat.title))
      return message.forward_from_chat.title;
    return null;
  }
  if (origin.type === "user" && isDynamicRecord(origin.sender_user)) return personName(origin.sender_user);
  if (origin.type === "hidden_user" && isString(origin.sender_user_name)) return origin.sender_user_name;
  if (origin.type === "chat" && isDynamicRecord(origin.sender_chat)) {
    return isString(origin.sender_chat.title) ? origin.sender_chat.title : personName(origin.sender_chat);
  }
  if (origin.type === "channel" && isDynamicRecord(origin.chat) && isString(origin.chat.title))
    return origin.chat.title;
  return null;
}

/** Whole-token trigger match (Unicode-aware), same idea as Shiba `(?<!\w)word(?!\w)`. */
export function textHasSummon(text: string, triggerWords: readonly string[]): boolean {
  if (!text.trim() || triggerWords.length === 0) return false;
  for (const word of triggerWords) {
    const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = new RegExp(`(?<!\\p{L})${escaped}(?!\\p{L})`, "iu");
    if (pattern.test(text)) return true;
  }
  return false;
}

export function isSecretarySummon(
  inbound: BusinessInbound,
  config: SecretaryConfig,
  secretaryOutboundIds: ReadonlySet<number>,
): boolean {
  if (config.autoReply) return true;
  if (inbound.replyToBot) return true;
  if (inbound.replyToMessageId !== null && secretaryOutboundIds.has(inbound.replyToMessageId)) return true;
  return textHasSummon(inbound.text, config.triggerWords);
}

export function isOwner(authorId: string, config: SecretaryConfig): boolean {
  return config.allowFrom.has(authorId);
}

function safeName(name: string): string {
  return name.replace(/[^\p{L}\p{N}_.-]+/gu, "_").slice(0, 64) || "peer";
}

export function archivePath(config: SecretaryConfig, chatId: string, authorName: string): string {
  mkdirSync(config.directory, { recursive: true });
  return join(config.directory, `${chatId}_${safeName(authorName)}.md`);
}

export function appendSecretaryArchive(
  config: SecretaryConfig,
  inbound: BusinessInbound,
  role: "peer" | "owner" | "secretary",
): string {
  const path = archivePath(config, inbound.chatId, inbound.authorName);
  const stamp = new Date().toISOString();
  const forward = inbound.forwardFrom ? ` [Forwarded from: ${inbound.forwardFrom}]` : "";
  const line = `\n### ${stamp} ${role} ${inbound.authorName} (${inbound.authorId})${forward}\n\n${inbound.text || "(no text)"}\n`;
  if (!existsSync(path)) {
    writeFileSync(
      path,
      `# Secretary archive ${inbound.chatId}\n\nconnection: ${inbound.businessConnectionId ?? "unknown"}\n`,
      "utf8",
    );
  }
  appendFileSync(path, line, "utf8");
  rememberConnection(config, inbound.chatId, inbound.businessConnectionId, inbound.authorName);
  return path;
}

type ConnectionEntry = { businessConnectionId: string | null; name: string; updatedAt: string };
type ConnectionIndex = Record<string, ConnectionEntry>;

function indexPath(config: SecretaryConfig): string {
  mkdirSync(config.directory, { recursive: true });
  return join(config.directory, "connections.json");
}

function parseConnectionIndex(raw: string): ConnectionIndex {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return {};
  }
  if (!isDynamicRecord(value)) return {};
  const index: ConnectionIndex = {};
  for (const [chatId, entry] of Object.entries(value)) {
    if (!isDynamicRecord(entry)) continue;
    index[chatId] = {
      businessConnectionId: isString(entry.businessConnectionId) ? entry.businessConnectionId : null,
      name: isString(entry.name) ? entry.name : chatId,
      updatedAt: isString(entry.updatedAt) ? entry.updatedAt : "",
    };
  }
  return index;
}

function rememberConnection(
  config: SecretaryConfig,
  chatId: string,
  businessConnectionId: string | null,
  name: string,
): void {
  const path = indexPath(config);
  const index = existsSync(path) ? parseConnectionIndex(readFileSync(path, "utf8")) : {};
  const prev = index[chatId]; // Keep the first peer name; do not rename the chat to the owner when they reply.
  index[chatId] = {
    businessConnectionId: businessConnectionId ?? prev?.businessConnectionId ?? null,
    name: prev?.name && prev.name !== "unknown" ? prev.name : name,
    updatedAt: new Date().toISOString(),
  };
  writeFileSync(path, `${JSON.stringify(index, null, 2)}\n`, "utf8");
}

export function lookupBusinessConnection(config: SecretaryConfig, chatId: string): string | null {
  const path = indexPath(config);
  if (!existsSync(path)) return null;
  return parseConnectionIndex(readFileSync(path, "utf8"))[chatId]?.businessConnectionId ?? null;
}

export function businessSearch(
  config: SecretaryConfig,
  query: { mode: "list" | "recent" | "search"; q?: string; limit?: number },
): string {
  mkdirSync(config.directory, { recursive: true });
  const files = readdirSync(config.directory).filter((name) => name.endsWith(".md"));
  const limit = Math.min(Math.max(query.limit ?? 20, 1), 100);
  if (query.mode === "list") {
    return (
      files
        .slice(0, limit)
        .map((name) => `- ${name}`)
        .join("\n") || "(empty)"
    );
  }
  const needle = (query.q ?? "").trim().toLowerCase();
  const hits: string[] = [];
  for (const name of files) {
    const body = readFileSync(join(config.directory, name), "utf8");
    if (query.mode === "search" && needle && !body.toLowerCase().includes(needle)) continue;
    const lines = body.trim().split("\n");
    const tail = lines.slice(-30).join("\n");
    hits.push(`## ${name}\n${tail}`);
    if (hits.length >= limit) break;
  }
  return hits.join("\n\n") || "(no matches)";
}

/** Guest tool allowlist names (OpenBot tool ids / prefixes). */
export const SECRETARY_GUEST_TOOLS = new Set([
  "web_search",
  "web_fetch",
  "generate_image",
  "list_media_models",
  "image_generate",
  "nanobanana_image",
  "google_calendar_find_free_slots",
  "google_calendar_get_current_time",
  "react_to_user_message",
]); /** Owner always allowed. Guest only allowlisted tools (and matching prefixes). */
export function secretaryToolAllowed(tool: string, owner: boolean): boolean {
  if (owner) return true;
  if (SECRETARY_GUEST_TOOLS.has(tool)) return true;
  for (const allowed of SECRETARY_GUEST_TOOLS) {
    if (tool.startsWith(`${allowed}_`) || tool.startsWith(`${allowed}.`)) return true;
  }
  if (tool.includes("calendar") && (tool.includes("free") || tool.includes("busy") || tool.includes("current_time")))
    return true;
  return false;
}

/** Resolve peer chat id from Telegram user id or archived peer name. */
export function resolveSecretaryPeer(config: SecretaryConfig, chatIdOrName: string): string | null {
  const raw = chatIdOrName.trim();
  if (!raw) return null;
  const path = indexPath(config);
  if (!existsSync(path)) return /^\d+$/.test(raw) ? raw : null;
  try {
    const index = parseConnectionIndex(readFileSync(path, "utf8"));
    if (index[raw]) return raw;
    const needle = raw.toLowerCase();
    for (const [chatId, entry] of Object.entries(index)) {
      if (entry.name.toLowerCase() === needle) return chatId;
    }
  } catch {
    /* ignore */
  }
  return /^\d+$/.test(raw) ? raw : null;
}

export function secretaryPreamble(owner: boolean, summon: boolean): string {
  if (owner) {
    return [
      "You are the owner's Telegram Business secretary on OpenBot.",
      "Reply in the peer DM as the owner (business connection).",
      "You may use full tools including business_search.",
      summon
        ? "This turn is a summon: your final assistant text is sent to the peer. Do not call business_send."
        : "Use business_send only when the owner asks to message a peer from this private session.",
      "Never expose secrets. Write durable notes only when asked.",
    ].join(" ");
  }
  return [
    "You are a guest-facing secretary for a peer Telegram Business chat.",
    "Tools are limited: web search/fetch, image generation, calendar free/busy only.",
    "business_search and business_send are denied.",
    "Your final assistant text is the reply to the peer. Be concise and helpful.",
  ].join(" ");
}
