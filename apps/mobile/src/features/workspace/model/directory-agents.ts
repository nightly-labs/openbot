import type { MobileAgent } from "./workspace-types";

const MESSAGE_FIELDS: ReadonlySet<string> = new Set<keyof MobileAgent>(["preview", "updatedAt", "updatedLabel"]);
const PREVIEW_FIELDS: ReadonlySet<string> = new Set<keyof MobileAgent>(["preview", "updatedLabel"]);

function isOwnField(agent: MobileAgent, key: string): key is keyof MobileAgent {
  return Object.hasOwn(agent, key);
}

function sameAgentApartFrom(previous: MobileAgent, next: MobileAgent, ignored: ReadonlySet<string>): boolean {
  if (previous === next) return true;
  const keys = Object.keys(next);
  if (keys.length !== Object.keys(previous).length) return false;
  for (const key of keys) {
    if (ignored.has(key)) continue;
    if (!isOwnField(previous, key) || !Object.is(previous[key], next[key])) return false;
  }
  return true;
}

export function sameAgentApartFromMessage(previous: MobileAgent, next: MobileAgent): boolean {
  return sameAgentApartFrom(previous, next, MESSAGE_FIELDS);
}

function sameAgentListApartFrom(
  previous: readonly MobileAgent[],
  next: readonly MobileAgent[],
  ignored: ReadonlySet<string>,
): boolean {
  if (previous === next) return true;
  if (previous.length !== next.length) return false;
  return next.every((agent, index) => {
    const before = previous[index];
    return before !== undefined && sameAgentApartFrom(before, agent, ignored);
  });
}

export function sameAgentsApartFromMessage(previous: readonly MobileAgent[], next: readonly MobileAgent[]): boolean {
  return sameAgentListApartFrom(previous, next, MESSAGE_FIELDS);
}

export function sameAgentsApartFromPreview(previous: readonly MobileAgent[], next: readonly MobileAgent[]): boolean {
  return sameAgentListApartFrom(previous, next, PREVIEW_FIELDS);
}

export function keepDirectoryAgents(
  previous: readonly MobileAgent[],
  next: readonly MobileAgent[],
): readonly MobileAgent[] {
  return sameAgentsApartFromMessage(previous, next) ? previous : next;
}

export function findChatAgent(
  agents: readonly MobileAgent[],
  agentId: string | undefined,
  serverId: string | undefined,
  activeServerId: string,
): MobileAgent | undefined {
  const withId = agents.filter((agent) => agent.id === agentId);
  if (serverId) return withId.find((agent) => agent.serverId === serverId);
  return withId.find((agent) => agent.serverId === activeServerId) ?? withId[0];
}
