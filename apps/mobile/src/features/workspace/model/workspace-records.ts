import {
  type AgentSummary,
  type AvatarColor,
  type ClientAgentSummary,
  type ForeignProviderId,
  foreignProvider,
  isAgentMarketplaceSource,
  isAgentModel,
  isAgentPendingRuntime,
  isAgentProvider,
  isAgentProviderRef,
  isAvatarHue,
  isKnownAgentProvider,
  isReasoningEffort,
  isSidebarLayoutSnapshot,
  type SidebarLayoutSnapshot,
  type UpdateAgentInput,
} from "@openbot/contracts/ipc";
import { isBoolean, isDynamicRecord, isNumber, isString } from "@openbot/contracts/runtime-values";
import type { TeamProtocolV2Json } from "@openbot/contracts/team-protocol/v2";
import { cleanAgentMessageText } from "@openbot/team-client/agent-message-text";
import type { MobileAgent } from "@/features/workspace/model/workspace-types";
import { formatUpdatedAt } from "@/shared/lib/format-updated-at";
import { currentText } from "@/shared/lib/text";

export type RemoteAgent = Pick<
  AgentSummary,
  "id" | "name" | "title" | "description" | "preview" | "updatedAt" | "avatarSeed" | "avatarHue"
> &
  Partial<
    Pick<
      AgentSummary,
      | "provider"
      | "model"
      | "reasoningEffort"
      | "pendingRuntime"
      | "avatarUrl"
      | "notifications"
      | "workspacePath"
      | "marketplaceSource"
    >
  > & { foreignProvider?: ForeignProviderId | undefined };

export function projectAgent(serverId: string, agent: RemoteAgent, avatarColor: AvatarColor | null): MobileAgent {
  return {
    id: agent.id,
    serverId,
    name: agent.name,
    title: agent.title,
    description: agent.description,
    preview: cleanAgentMessageText(agent.preview),
    updatedLabel: formatUpdatedAt(agent.updatedAt),
    updatedAt: agent.updatedAt,
    provider: agent.provider,
    foreignProvider: agent.foreignProvider,
    model: agent.model,
    reasoningEffort: agent.reasoningEffort,
    pendingRuntime: agent.pendingRuntime,
    notifications: agent.notifications,
    workspacePath: agent.workspacePath,
    avatarUrl: agent.avatarUrl ?? null,
    avatarSeed: agent.avatarSeed,
    avatarHue: agent.avatarHue,
    avatarColor,
    marketplaceSource: agent.marketplaceSource
      ? { listingId: agent.marketplaceSource.listingId, version: agent.marketplaceSource.version }
      : undefined,
  };
}

interface KeptProjection {
  serverId: string;
  avatarColor: AvatarColor | null;
  day: string;
  format: object;
  agent: MobileAgent;
}

export function createAgentProjections() {
  const kept = new WeakMap<RemoteAgent, KeptProjection>();
  return {
    project(serverId: string, agent: RemoteAgent, avatarColor: AvatarColor | null): MobileAgent {
      const day = new Date().toDateString();
      const format = currentText().format;
      const found = kept.get(agent);
      if (
        found?.serverId === serverId &&
        found.avatarColor === avatarColor &&
        found.day === day &&
        found.format === format
      ) {
        return found.agent;
      }
      const projected = projectAgent(serverId, agent, avatarColor);
      kept.set(agent, { serverId, avatarColor, day, format, agent: projected });
      return projected;
    },
  };
}

export function withServerAgents(
  current: MobileAgent[],
  serverId: string,
  projected: readonly MobileAgent[],
): MobileAgent[] {
  const start = current.findIndex((agent) => agent.serverId === serverId);
  const others = current.filter((agent) => agent.serverId !== serverId);
  const at = start < 0 ? others.length : current.slice(0, start).filter((agent) => agent.serverId !== serverId).length;
  const next = [...others.slice(0, at), ...projected, ...others.slice(at)];
  return next.length === current.length && next.every((agent, index) => agent === current[index]) ? current : next;
}

export function remoteAgentOf(agent: ClientAgentSummary): RemoteAgent {
  const { provider, ...rest } = agent;
  return isKnownAgentProvider(provider)
    ? { ...rest, provider }
    : { ...rest, provider: undefined, foreignProvider: foreignProvider(provider) };
}

export function decodeAgent(value: unknown): RemoteAgent {
  if (
    !isDynamicRecord(value) ||
    !isString(value.id) ||
    !isString(value.name) ||
    !isString(value.title) ||
    !isString(value.description) ||
    !isString(value.preview) ||
    (value.updatedAt !== null && !isString(value.updatedAt)) ||
    !isString(value.avatarSeed) ||
    (value.avatarHue !== null && !isAvatarHue(value.avatarHue))
  ) {
    throw new Error("The server returned an invalid agent.");
  }
  return {
    id: value.id,
    name: value.name,
    title: value.title,
    description: value.description,
    preview: value.preview,
    updatedAt: value.updatedAt,
    provider: isAgentProvider(value.provider) ? value.provider : undefined,
    foreignProvider: isAgentProviderRef(value.provider) ? foreignProvider(value.provider) : undefined,
    model: isAgentModel(value.model) ? value.model : undefined,
    reasoningEffort: isReasoningEffort(value.reasoningEffort) ? value.reasoningEffort : undefined,
    pendingRuntime: isAgentPendingRuntime(value.pendingRuntime) ? value.pendingRuntime : undefined,
    notifications: isBoolean(value.notifications) ? value.notifications : undefined,
    workspacePath: isString(value.workspacePath) && value.workspacePath ? value.workspacePath : undefined,
    avatarUrl: isString(value.avatarUrl) ? value.avatarUrl : null,
    avatarSeed: value.avatarSeed,
    avatarHue: value.avatarHue,
    marketplaceSource: isAgentMarketplaceSource(value.marketplaceSource) ? value.marketplaceSource : undefined,
  };
}

export function decodeAgentSummaries(value: unknown): RemoteAgent[] {
  if (!Array.isArray(value)) throw new Error("The server returned an invalid agent list.");
  return value.map(decodeAgent);
}

export interface MobileConversationRead {
  unreadCount: number;
  firstUnreadMessageId: string | null;
}

export function decodeConversationReads(value: unknown): Record<string, MobileConversationRead> {
  if (!isDynamicRecord(value)) throw new Error("The server returned invalid read states.");
  const reads: Record<string, MobileConversationRead> = {};
  for (const [agentId, readState] of Object.entries(value)) {
    if (
      !isDynamicRecord(readState) ||
      !isNumber(readState.unreadCount) ||
      !Number.isSafeInteger(readState.unreadCount) ||
      readState.unreadCount < 0
    ) {
      throw new Error("The server returned an invalid read state.");
    }
    const firstUnreadMessageId = isString(readState.firstUnreadMessageId) ? readState.firstUnreadMessageId : null;
    reads[agentId] = { unreadCount: readState.unreadCount, firstUnreadMessageId };
  }
  return reads;
}

export function ignoreResponse(): void {}

export function updateAgentPayload(input: UpdateAgentInput): { [key: string]: TeamProtocolV2Json } {
  return {
    agentId: input.agentId,
    ...(input.name === undefined ? {} : { name: input.name }),
    ...(input.title === undefined ? {} : { title: input.title }),
    ...(input.description === undefined ? {} : { description: input.description }),
    ...(input.notifications === undefined ? {} : { notifications: input.notifications }),
    ...(input.provider === undefined ? {} : { provider: input.provider }),
    ...(input.model === undefined ? {} : { model: input.model }),
    ...(input.reasoningEffort === undefined ? {} : { reasoningEffort: input.reasoningEffort }),
    ...(input.avatarSeed === undefined ? {} : { avatarSeed: input.avatarSeed }),
    ...(input.avatarHue === undefined ? {} : { avatarHue: input.avatarHue }),
  };
}

export function decodeSidebarLayout(value: unknown): SidebarLayoutSnapshot {
  if (!isSidebarLayoutSnapshot(value)) throw new Error("The server returned an invalid section layout.");
  return value;
}
