import type { ChannelSummary } from "@openbot/contracts/ipc";
import type { MobileAgent } from "@/features/workspace/model/workspace-types";
import { type ShareTarget, sameShareTarget } from "./last-share-target";

export type ShareChannels = ReadonlyMap<string, readonly ChannelSummary[]>;

export type ShareChoice =
  | { kind: "agent"; target: ShareTarget; name: string; agent: MobileAgent }
  | { kind: "channel"; target: ShareTarget; name: string; serverId: string; channel: ChannelSummary };

export function shareChoice(
  target: ShareTarget | null,
  agents: readonly MobileAgent[],
  channels: ShareChannels,
): ShareChoice | null {
  if (!target) return null;
  if ("agentId" in target) {
    const agent = agents.find((item) => item.serverId === target.serverId && item.id === target.agentId);
    return agent ? { kind: "agent", target, name: agent.name, agent } : null;
  }
  const channel = channels.get(target.serverId)?.find((item) => item.id === target.channelId);
  return channel ? { kind: "channel", target, name: channel.name, serverId: target.serverId, channel } : null;
}

export function serverAgentMaps(agents: readonly MobileAgent[]): ReadonlyMap<string, ReadonlyMap<string, MobileAgent>> {
  const maps = new Map<string, Map<string, MobileAgent>>();
  for (const agent of agents) {
    const map = maps.get(agent.serverId) ?? new Map<string, MobileAgent>();
    map.set(agent.id, agent);
    maps.set(agent.serverId, map);
  }
  return maps;
}

export function serverShareChoices(
  serverId: string,
  agents: readonly MobileAgent[],
  channels: ShareChannels,
  lastUsed: ShareChoice | null,
): ShareChoice[] {
  const choices: ShareChoice[] = [
    ...agents
      .filter((agent) => agent.serverId === serverId)
      .map(
        (agent): ShareChoice => ({ kind: "agent", target: { serverId, agentId: agent.id }, name: agent.name, agent }),
      ),
    ...(channels.get(serverId) ?? []).map(
      (channel): ShareChoice => ({
        kind: "channel",
        target: { serverId, channelId: channel.id },
        name: channel.name,
        serverId,
        channel,
      }),
    ),
  ];
  return lastUsed ? choices.filter((choice) => !sameShareTarget(lastUsed.target, choice.target)) : choices;
}
