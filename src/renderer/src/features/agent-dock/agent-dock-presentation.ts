import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import { type AgentDockAgent, type AgentDockMessage, isAttachmentSummary } from "@openbot/contracts/ipc";
import type { AgentMessage, ComposerAgent } from "@openbot/ui/data";
import { isDockVisualReply } from "@openbot/ui/features/agent-dock/AgentDockChat";

export function dockAgent(agent: ComposerAgent): AgentDockAgent {
  return {
    id: agent.id,
    name: agent.name.slice(0, INPUT_LIMITS.agentName),
    title: agent.title.slice(0, INPUT_LIMITS.agentTitle),
    description: agent.description.slice(0, INPUT_LIMITS.agentDescription),
    avatarSeed: agent.avatarSeed.slice(0, INPUT_LIMITS.identifier),
    avatarHue: agent.avatarHue ?? null,
    avatarColor: agent.avatarColor ?? null,
    avatarUrl: agent.avatarUrl && agent.avatarUrl.length <= INPUT_LIMITS.avatarUrl ? agent.avatarUrl : null,
    ...(agent.chatColor === undefined ? {} : { chatColor: agent.chatColor }),
  };
}

export function dockMessage(message: AgentMessage): AgentDockMessage {
  const attachments = (message.attachments ?? [])
    .filter(isAttachmentSummary)
    .slice(0, INPUT_LIMITS.attachments)
    .map((attachment) => ({
      id: attachment.id,
      name: attachment.name,
      size: attachment.size,
      kind: attachment.kind,
      mimeType: attachment.mimeType,
      previewKind: attachment.previewKind,
      previewUrl: attachment.previewUrl,
    }));
  return {
    id: message.id.slice(0, INPUT_LIMITS.identifier),
    author: message.author,
    senderAgentId: message.senderAgentId ? message.senderAgentId.slice(0, INPUT_LIMITS.identifier) : null,
    senderMember: message.senderMember ? { id: message.senderMember.id, name: message.senderMember.name } : null,
    kind: message.kind === "error" ? "error" : "text",
    body: message.body.slice(0, INPUT_LIMITS.messageText),
    attachments,
    ...(isDockVisualReply({ ...message, attachments }) ? { visual: true } : {}),
  };
}
