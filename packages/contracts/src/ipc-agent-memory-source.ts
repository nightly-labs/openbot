import { isBoundedString, isIdentifier } from "./ipc-bounded-values";
import type { McpServerConfig } from "./ipc-mcp-servers";
import { mcpAccountFragment, mcpAccountUrl, withoutMcpAccountFragment } from "./mcp-accounts";
import { isBoolean, isDynamicRecord, isOneOf } from "./runtime-values";

export const AGENT_MEMORY_APPS = ["hindsight", "mem0"] as const;
export type AgentMemoryApp = (typeof AGENT_MEMORY_APPS)[number];

export const AGENT_MEMORY_CHOICES = ["openbot", "off", ...AGENT_MEMORY_APPS] as const;
export type AgentMemoryChoice = (typeof AGENT_MEMORY_CHOICES)[number];

export const AGENT_MEMORY_APP_URLS: Readonly<Record<AgentMemoryApp, string>> = {
  hindsight: "https://api.hindsight.ai/mcp",
  mem0: "https://mcp.mem0.ai/mcp/",
};

export const AGENT_MEMORY_APP_NAMES: Readonly<Record<AgentMemoryApp, string>> = {
  hindsight: "Hindsight",
  mem0: "Mem0",
};

export type AgentMemorySource = {
  app: AgentMemoryApp;
  mcpServerId: string;
};

export interface AgentMemorySourceAccount {
  mcpServerId: string;
  name: string;
  signedIn: boolean;
}

export interface AgentMemorySourceSettings {
  memory: AgentMemoryChoice;
  account: AgentMemorySourceAccount | null;
}

export interface UpdateAgentMemorySourceInput {
  agentId: string;
  memory: AgentMemoryChoice;
  mcpServerId?: string;
}

const ACCOUNT_NAME_LIMIT = 200;

export function isAgentMemoryApp(value: unknown): value is AgentMemoryApp {
  return isOneOf(AGENT_MEMORY_APPS, value);
}

export function isAgentMemoryChoice(value: unknown): value is AgentMemoryChoice {
  return isOneOf(AGENT_MEMORY_CHOICES, value);
}

export function isAgentMemorySource(value: unknown): value is AgentMemorySource {
  return (
    isDynamicRecord(value) &&
    Object.keys(value).every((key) => key === "app" || key === "mcpServerId") &&
    isAgentMemoryApp(value.app) &&
    isIdentifier(value.mcpServerId)
  );
}

export function agentMemoryChoice(agent: {
  memory?: boolean | undefined;
  memorySource?: AgentMemorySource | undefined;
}): AgentMemoryChoice {
  if (agent.memory === false) return "off";
  return agent.memorySource?.app ?? "openbot";
}

export function agentExternalMemory(agent: {
  memory?: boolean | undefined;
  memorySource?: AgentMemorySource | undefined;
}): AgentMemorySource | null {
  return agent.memory === false ? null : (agent.memorySource ?? null);
}

export function agentOpenBotMemoryActive(agent: {
  memory?: boolean | undefined;
  memorySource?: AgentMemorySource | undefined;
}): boolean {
  return agentMemoryChoice(agent) === "openbot";
}

export function agentMemoryAppServerId(app: AgentMemoryApp, agentId: string): string {
  return `memory-${app}-${agentId}`;
}

export function isAgentMemoryAppServerId(mcpServerId: string): boolean {
  return AGENT_MEMORY_APPS.some((app) => mcpServerId.startsWith(`memory-${app}-`));
}

export function agentMemoryAppAccountId(agentId: string): string {
  const safe = agentId.replace(/[^A-Za-z0-9-]/g, "-").slice(0, 48);
  return `memory-${safe || "agent"}`;
}

export function agentMemoryAppConfig(app: AgentMemoryApp, agentId: string): McpServerConfig {
  return {
    id: agentMemoryAppServerId(app, agentId),
    name: `${AGENT_MEMORY_APP_NAMES[app]} ${agentMemoryAppAccountId(agentId)}`,
    transport: "http",
    enabled: true,
    command: "",
    args: [],
    env: [],
    envPassthrough: [],
    workingDirectory: "",
    url: mcpAccountUrl(AGENT_MEMORY_APP_URLS[app], agentMemoryAppAccountId(agentId)),
    headers: [],
  };
}

export function agentMemoryAppOwnsUrl(app: AgentMemoryApp, url: string): boolean {
  return mcpAccountFragment(url) !== null && withoutMcpAccountFragment(url) === AGENT_MEMORY_APP_URLS[app];
}

function isAccount(value: unknown): value is AgentMemorySourceAccount {
  return (
    isDynamicRecord(value) &&
    isIdentifier(value.mcpServerId) &&
    isBoundedString(value.name, ACCOUNT_NAME_LIMIT) &&
    isBoolean(value.signedIn)
  );
}

export function decodeAgentMemorySourceSettings(value: unknown): AgentMemorySourceSettings {
  if (
    !isDynamicRecord(value) ||
    !isAgentMemoryChoice(value.memory) ||
    (value.account !== null && !isAccount(value.account))
  )
    throw new Error("Invalid memory source.");
  return {
    memory: value.memory,
    account:
      value.account === null
        ? null
        : { mcpServerId: value.account.mcpServerId, name: value.account.name, signedIn: value.account.signedIn },
  };
}

export function parseUpdateAgentMemorySourceInput(value: unknown): UpdateAgentMemorySourceInput {
  if (
    !isDynamicRecord(value) ||
    !isIdentifier(value.agentId) ||
    !isAgentMemoryChoice(value.memory) ||
    (value.mcpServerId !== undefined && !isIdentifier(value.mcpServerId)) ||
    isAgentMemoryApp(value.memory) !== (value.mcpServerId !== undefined)
  )
    throw new Error("Invalid memory source.");
  return {
    agentId: value.agentId,
    memory: value.memory,
    ...(value.mcpServerId === undefined ? {} : { mcpServerId: value.mcpServerId }),
  };
}
