import { CHAT_VISUAL_ITEM_TYPE_PREFIX } from "./chat-visual";
import { GOOGLE_APPS_STOP_ITEM_TYPE_PREFIX } from "./google-apps-stop-events";
import { AGENT_INSTRUCTIONS_CHANGE_ITEM_TYPE } from "./ipc-agent-instructions";
import {
  AGENT_EXCHANGE_ITEM_TYPE,
  CHANNEL_CHANGE_ITEM_TYPE,
  CHANNEL_ROUTING_EVENT_ITEM_TYPE_PREFIX,
  CONTEXT_RESET_ITEM_TYPE,
  HOSTED_SITE_EVENT_ITEM_TYPE_PREFIX,
  MODEL_SWITCH_ITEM_TYPE_PREFIX,
  NO_ANSWER_NOTICE_ITEM_TYPE,
  PLAN_CONTINUATION_ITEM_TYPE,
  ROUTINE_EVENT_ITEM_TYPE_PREFIX,
  ROUTINE_RUN_EVENT_ITEM_TYPE_PREFIX,
  SIGN_IN_FAILURE_ITEM_TYPE_PREFIX,
  TURN_FAILURE_NOTICE_ITEM_TYPE,
} from "./ipc-conversation-events";
import { CONVERSATION_MEMORY_CHANGES_ITEM_TYPE } from "./ipc-conversation-memory-changes";
import { ROUTINE_QUIET_ANSWER_ITEM_TYPE } from "./ipc-conversation-messages";
import { CONVERSATION_PLAN_ITEM_TYPE } from "./ipc-conversation-plan";
import { CONVERSATION_SUBAGENTS_ITEM_TYPE } from "./ipc-conversation-subagents";
import { DASHBOARD_PAGE_EVENT_ITEM_TYPE_PREFIX } from "./ipc-dashboard-pages";
import { MARKETPLACE_SUGGESTION_ITEM_TYPE_PREFIX } from "./marketplace-suggestion-events";
import { MCP_SIGN_IN_ITEM_TYPE_PREFIX } from "./mcp-sign-in-events";
import { SETTING_LINK_ITEM_TYPE_PREFIX } from "./setting-links";
import { SKILL_EVENT_ITEM_TYPE_PREFIX } from "./skill-conversation-events";

export const READ_EXCLUDED_ITEM_TYPES = [
  "commentary",
  CONVERSATION_PLAN_ITEM_TYPE,
  CONVERSATION_SUBAGENTS_ITEM_TYPE,
  CONVERSATION_MEMORY_CHANGES_ITEM_TYPE,
  PLAN_CONTINUATION_ITEM_TYPE,
  NO_ANSWER_NOTICE_ITEM_TYPE,
  TURN_FAILURE_NOTICE_ITEM_TYPE,
  AGENT_INSTRUCTIONS_CHANGE_ITEM_TYPE,
  ROUTINE_QUIET_ANSWER_ITEM_TYPE,
  "agent_attachment",
  AGENT_EXCHANGE_ITEM_TYPE,
  CONTEXT_RESET_ITEM_TYPE,
] as const;

export const READ_EXCLUDED_ITEM_TYPE_PREFIXES = [
  CHAT_VISUAL_ITEM_TYPE_PREFIX,
  SKILL_EVENT_ITEM_TYPE_PREFIX,
  ROUTINE_EVENT_ITEM_TYPE_PREFIX,
  ROUTINE_RUN_EVENT_ITEM_TYPE_PREFIX,
  HOSTED_SITE_EVENT_ITEM_TYPE_PREFIX,
  MARKETPLACE_SUGGESTION_ITEM_TYPE_PREFIX,
  SETTING_LINK_ITEM_TYPE_PREFIX,
  GOOGLE_APPS_STOP_ITEM_TYPE_PREFIX,
  DASHBOARD_PAGE_EVENT_ITEM_TYPE_PREFIX,
  MODEL_SWITCH_ITEM_TYPE_PREFIX,
  SIGN_IN_FAILURE_ITEM_TYPE_PREFIX,
] as const;

const excludedItemTypes: ReadonlySet<string> = new Set(READ_EXCLUDED_ITEM_TYPES);

export function itemTypeCountsAsUnread(itemType: string | undefined): boolean {
  if (itemType === undefined) return true;
  if (excludedItemTypes.has(itemType)) return false;
  for (const prefix of READ_EXCLUDED_ITEM_TYPE_PREFIXES) {
    if (itemType.startsWith(prefix)) return false;
  }
  return true;
}

export const CHANNEL_READ_EXCLUDED_ITEM_TYPES = [
  CONVERSATION_PLAN_ITEM_TYPE,
  CONVERSATION_SUBAGENTS_ITEM_TYPE,
  CHANNEL_CHANGE_ITEM_TYPE,
  CONTEXT_RESET_ITEM_TYPE,
  "commentary",
] as const;

export const CHANNEL_READ_EXCLUDED_ITEM_TYPE_PREFIXES = [
  CHANNEL_ROUTING_EVENT_ITEM_TYPE_PREFIX,
  MCP_SIGN_IN_ITEM_TYPE_PREFIX,
  SETTING_LINK_ITEM_TYPE_PREFIX,
] as const;

const channelExcludedItemTypes: ReadonlySet<string> = new Set(CHANNEL_READ_EXCLUDED_ITEM_TYPES);

export function channelItemTypeCountsAsUnread(itemType: string | undefined): boolean {
  const value = itemType ?? "";
  if (channelExcludedItemTypes.has(value)) return false;
  return !CHANNEL_READ_EXCLUDED_ITEM_TYPE_PREFIXES.some((prefix) => value.startsWith(prefix));
}
