import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import { type AgentDockAgent, type AgentDockMessage, isAttachmentSummary } from "@openbot/contracts/ipc";
import type { AgentMessage, ComposerAgent } from "@openbot/ui/data";
import { isDockVisualReply } from "@openbot/ui/features/agent-dock/AgentDockChat";
import { useAuth } from "../account/account-context";
import { useServers } from "../servers/servers-context";
import { isReaderAuthor } from "../team/reader-identity";
import { usePresence } from "../team/team-context";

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

export function useDockReader() {
  const { readerMemberId } = usePresence();
  const auth = useAuth();
  const { activeServer } = useServers();
  const isOwnSender = (senderId: string) => {
    const state = auth.centralAuth();
    return isReaderAuthor(senderId, {
      memberId: readerMemberId(),
      accountUserId: state.status === "signed_in" ? state.user.id : null,
      onOwnComputer: activeServer()?.kind === "local",
    });
  };

  const ownCopies = new WeakMap<AgentMessage, AgentMessage>();
  const asOwn = (message: AgentMessage): AgentMessage => {
    if (message.author !== "you" || !message.senderMember || !isOwnSender(message.senderMember.id)) return message;
    const copy = ownCopies.get(message);
    if (copy && copy.body === message.body && copy.kind === message.kind && copy.attachments === message.attachments)
      return copy;
    const { senderMember: _own, ...own } = message;
    ownCopies.set(message, own);
    return own;
  };
  return { asOwn, isOwnSender };
}
