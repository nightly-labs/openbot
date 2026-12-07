import {
  type AddMessagingOrchestratorResult,
  type DiscordAccess,
  type DiscordRoleList,
  isAddMessagingOrchestratorResult,
  isDiscordAccess,
  isDiscordRoleList,
  isMessagingOverview,
  isTelegramOverview,
  isWhatsAppGroupList,
  isWhatsAppLinkState,
  isWhatsAppOverview,
  type MessagingOverview,
  messagingPage,
  type TelegramOverview,
  type WhatsAppGroupList,
  type WhatsAppLinkState,
  type WhatsAppOverview,
} from "@openbot/contracts/ipc";

export function decodeAddOrchestratorReply(value: unknown): AddMessagingOrchestratorResult {
  if (!isAddMessagingOrchestratorResult(value)) throw new Error("Invalid messaging orchestrator response.");
  return value;
}

export function decodeMessagingOverviewReply(value: unknown): MessagingOverview {
  if (!isMessagingOverview(value)) throw new Error("Invalid messaging overview response.");
  return value;
}

export function decodeTelegramOverviewReply(value: unknown): TelegramOverview {
  if (!isTelegramOverview(value)) throw new Error("Invalid Telegram overview response.");
  return value;
}

export function decodeTelegramLinkReply(value: unknown): string | null {
  if (value === null) return null;
  const address = typeof value === "string" ? messagingPage("telegram", value) : null;
  if (address === null) throw new Error("Invalid Telegram link response.");
  return address;
}

export function decodeDiscordAccessReply(value: unknown): DiscordAccess {
  if (!isDiscordAccess(value)) throw new Error("Invalid Discord access response.");
  return value;
}

export function decodeDiscordRolesReply(value: unknown): DiscordRoleList {
  if (!isDiscordRoleList(value)) throw new Error("Invalid Discord roles response.");
  return value;
}

export function decodeWhatsAppOverviewReply(value: unknown): WhatsAppOverview {
  if (!isWhatsAppOverview(value)) throw new Error("Invalid WhatsApp overview response.");
  return value;
}

export function decodeWhatsAppLinkStateReply(value: unknown): WhatsAppLinkState {
  if (!isWhatsAppLinkState(value)) throw new Error("Invalid WhatsApp link response.");
  return value;
}

export function decodeWhatsAppGroupsReply(value: unknown): WhatsAppGroupList {
  if (!isWhatsAppGroupList(value)) throw new Error("Invalid WhatsApp groups response.");
  return value;
}
