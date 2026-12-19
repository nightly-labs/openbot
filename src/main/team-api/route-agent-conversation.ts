import { FEEDBACK_CHECK_CAPABILITY } from "@openbot/contracts/feedback";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import { canAdministerServer, isMessageReaction, type SendMessageInput } from "@openbot/contracts/ipc";
import { type DynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { AGENT_MEET_CAPABILITY, TEAM_HISTORY_EXTENT_CAPABILITY } from "@openbot/contracts/team-protocol/current";
import { CONVERSATION_READS_SYNC_COLLECTION } from "@openbot/contracts/team-protocol/sync-collections";
import { AGENT_MESSAGES_SYNC_LOG } from "@openbot/contracts/team-protocol/sync-logs";
import { syncName } from "@openbot/contracts/team-protocol/sync-v1";
import { TEAM_PROTOCOL_V3 } from "@openbot/contracts/team-protocol/v3";
import { sourceText } from "@openbot/i18n/source";
import { meetActionSupported, meetCommand } from "@openbot/team-client/meet-transcript";
import { runCauseEffect } from "../../backend/effect-boundary";
import type { TeamApiAgents } from "./dependencies";
import { HttpError } from "./http-error";
import {
  type AgentRouteTarget,
  countSentMessage,
  type RouteOutcome,
  type TeamApiRequestContext,
} from "./request-context";
import {
  conversationForCapabilities,
  markerExclusionsForCapabilities,
  memberSender,
  messageTextCut,
  nullableString,
  pageAnchor,
  pageLimit,
  readJson,
  requireListedAgent,
  stringArray,
  stringField,
  WEBRTC_FRAME_BODY_BUDGET,
} from "./request-helpers";

export interface AgentConversationRouteDependencies {
  agents: Pick<
    TeamApiAgents,
    | "meetEnabled"
    | "listAgents"
    | "readConversationFor"
    | "readConversationPageFor"
    | "markConversationRead"
    | "markConversationUnread"
    | "sendMessage"
    | "setMessageReaction"
  >;
}

export async function routeAgentConversation(
  context: TeamApiRequestContext,
  { agentId, action }: AgentRouteTarget,
  { agents }: AgentConversationRouteDependencies,
): Promise<RouteOutcome> {
  const { method, url, request, member, protocol, capabilities, json, empty } = context;

  if (method === "GET" && action === "conversation") {
    requireListedAgent(agents, agentId);
    const conversation = await runCauseEffect(agents.readConversationFor(agentId, member.id));
    return json(200, conversationForCapabilities(conversation, capabilities));
  }
  if (method === "GET" && action === "conversation-page") {
    requireListedAgent(agents, agentId);
    const anchor = pageAnchor(url);
    const exclusions = markerExclusionsForCapabilities(capabilities);
    for (let limit = pageLimit(url); ; limit = Math.floor(limit / 2)) {
      const page = await runCauseEffect(
        agents.readConversationPageFor(
          agentId,
          member.id,
          anchor,
          limit,
          { ...exclusions, history: capabilities.has(TEAM_HISTORY_EXTENT_CAPABILITY) ? "exact" : "cursor" },
          capabilities.has(FEEDBACK_CHECK_CAPABILITY) && url.searchParams.get("chat") === "1" ? "chat" : "background",
        ),
      );
      const bytes = Buffer.byteLength(JSON.stringify(page));
      if (bytes <= WEBRTC_FRAME_BODY_BUDGET) return json(200, page);
      if (limit === 1) {
        const references = Object.entries(page.references);
        const cut = messageTextCut(
          [...page.messages, ...references.map(([, message]) => message)],
          bytes - WEBRTC_FRAME_BODY_BUDGET,
        );
        const fitted = {
          ...page,
          messages: page.messages.map(cut),
          references: Object.fromEntries(references.map(([id, message]) => [id, cut(message)])),
        };
        if (Buffer.byteLength(JSON.stringify(fitted)) <= WEBRTC_FRAME_BODY_BUDGET) return json(200, fitted);
        throw new HttpError(413, sourceText("error.team.conversationPageTooLarge"));
      }
    }
  }
  if (method === "POST" && action === "conversation/unread") {
    if (protocol < TEAM_PROTOCOL_V3 || !capabilities.has("conversation-unread")) {
      throw new HttpError(400, sourceText("error.team.markUnreadUnsupported"));
    }
    await readJson(request);
    requireListedAgent(agents, agentId);
    const state = await runCauseEffect(agents.markConversationUnread(agentId, member.id));
    conversationReadChanged(context, agentId);
    return json(200, state);
  }
  if (method === "POST" && action === "conversation/read") {
    const body = await readJson(request);
    requireListedAgent(agents, agentId);
    const state = await runCauseEffect(
      agents.markConversationRead(
        agentId,
        member.id,
        nullableString(body, "throughMessageId"),
        markerExclusionsForCapabilities(capabilities),
      ),
    );
    conversationReadChanged(context, agentId);
    return json(200, state);
  }
  if (method === "POST" && action === "messages") {
    const body = await readJson(request);
    return sendConversationMessage(context, agents, body, {
      agentId,
      text: stringField(body, "text", true, INPUT_LIMITS.messageText),
      replyToMessageId: nullableString(body, "replyToMessageId"),
      attachmentDraftIds: stringArray(body, "attachmentDraftIds"),
    });
  }

  if (method === "POST" && action === "reactions") {
    const body = await readJson(request);
    const emoji = body.emoji;
    if (emoji !== null && !isMessageReaction(emoji)) throw new HttpError(400, "Invalid emoji.");
    requireListedAgent(agents, agentId);
    await runCauseEffect(
      agents.setMessageReaction(
        {
          agentId,
          messageId: stringField(body, "messageId"),
          emoji,
        },
        memberSender(member),
        canAdministerServer(member.role),
      ),
    );
    return empty(204);
  }
  return "unmatched";
}

export async function sendConversationMessage(
  context: TeamApiRequestContext,
  agents: Pick<TeamApiAgents, "meetEnabled" | "sendMessage">,
  body: DynamicRecord,
  input: SendMessageInput,
): Promise<RouteOutcome> {
  const { capabilities, member, fromChrome } = context;
  const privileged = canAdministerServer(member.role);
  if (agents.meetEnabled && meetCommand(input)) {
    if (fromChrome || !privileged) throw new HttpError(403, sourceText("status.agent.meetUnavailable"));
    if (!meetActionSupported(input.text, (capability) => capabilities.has(capability)))
      throw new HttpError(403, sourceText("status.agent.meetDisabled"));
  }
  const receipt = await runCauseEffect(
    agents.sendMessage(
      isString(body.clientMessageId) ? { ...input, clientMessageId: body.clientMessageId } : input,
      memberSender(member),
      isString(body.timezone) ? body.timezone : undefined,
      fromChrome,
      privileged,
      capabilities.has(AGENT_MEET_CAPABILITY),
    ),
  );
  return context.json(202, countSentMessage(context, body, receipt));
}

function conversationReadChanged(context: TeamApiRequestContext, agentId: string): void {
  context.syncChanged?.(CONVERSATION_READS_SYNC_COLLECTION.name, [agentId]);
  context.syncLogChanged?.(syncName(AGENT_MESSAGES_SYNC_LOG.name, agentId));
}
