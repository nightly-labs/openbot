import { INPUT_LIMITS } from "./input-limits";
import { isBoundedString, isIdentifier } from "./ipc-bounded-values";
import type { McpServerConfig } from "./ipc-mcp-servers";
import { mcpAccountFragment, mcpAccountUrl, withoutMcpAccountFragment } from "./mcp-accounts";
import { isBoolean, isDynamicRecord, isOneOf, isString } from "./runtime-values";

export const AGENT_MEMORY_APPS = ["hindsight", "mem0"] as const;
export type AgentMemoryApp = (typeof AGENT_MEMORY_APPS)[number];

export const AGENT_MEMORY_CHOICES = ["openbot", "off", ...AGENT_MEMORY_APPS] as const;
export type AgentMemoryChoice = (typeof AGENT_MEMORY_CHOICES)[number];

export const AGENT_MEMORY_APP_URLS: Readonly<Record<AgentMemoryApp, string>> = {
  hindsight: "https://api.hindsight.ai/mcp",
  mem0: "https://mcp.mem0.ai/mcp/",
};

export const HINDSIGHT_LOCAL_DEFAULT_URL = "http://localhost:8888/mcp";

export const AGENT_MEMORY_APP_NAMES: Readonly<Record<AgentMemoryApp, string>> = {
  hindsight: "Hindsight",
  mem0: "Mem0",
};

export const AGENT_MEMORY_BANK_ID_LIMIT = 128;

export type AgentMemorySource = {
  app: AgentMemoryApp;
  mcpServerId: string;
  bankId?: string;
};

export interface AgentMemorySourceAccount {
  mcpServerId: string;
  name: string;
  signedIn: boolean;
  selfHosted?: boolean;
  url?: string;
  bankId?: string;
  hasApiKey?: boolean;
}

export interface AgentMemorySourceSettings {
  memory: AgentMemoryChoice;
  account: AgentMemorySourceAccount | null;
}

export interface UpdateAgentMemorySourceInput {
  agentId: string;
  memory: AgentMemoryChoice;
  mcpServerId?: string;
  bankId?: string;
}

const ACCOUNT_NAME_LIMIT = 200;
const MCP_ACCOUNT_FRAGMENT_MAX_LENGTH = 65;

export function isAgentMemoryApp(value: unknown): value is AgentMemoryApp {
  return isOneOf(AGENT_MEMORY_APPS, value);
}

export function isAgentMemoryChoice(value: unknown): value is AgentMemoryChoice {
  return isOneOf(AGENT_MEMORY_CHOICES, value);
}

function hasControlChar(value: string): boolean {
  for (let index = 0; index < value.length; index++) {
    const code = value.charCodeAt(index);
    if (code < 0x20 || code === 0x7f) return true;
  }
  return false;
}

export function isAgentMemoryBankId(value: unknown): value is string {
  return (
    isString(value) &&
    value.length > 0 &&
    value.length <= AGENT_MEMORY_BANK_ID_LIMIT &&
    value === value.trim() &&
    !hasControlChar(value)
  );
}

export function isAgentMemorySource(value: unknown): value is AgentMemorySource {
  return (
    isDynamicRecord(value) &&
    Object.keys(value).every((key) => key === "app" || key === "mcpServerId" || key === "bankId") &&
    isAgentMemoryApp(value.app) &&
    isIdentifier(value.mcpServerId) &&
    (value.bankId === undefined || (value.app === "hindsight" && isAgentMemoryBankId(value.bankId)))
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

export function agentMemoryAppSupportsSelfHosted(app: AgentMemoryApp): boolean {
  return app === "hindsight";
}

export function isValidMemoryAppUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > INPUT_LIMITS.mcpUrl - MCP_ACCOUNT_FRAGMENT_MAX_LENGTH || hasControlChar(trimmed))
    return false;
  const parsed = URL.parse(trimmed);
  return (
    parsed !== null &&
    (parsed.protocol === "http:" || parsed.protocol === "https:") &&
    parsed.hostname.length > 0 &&
    parsed.username === "" &&
    parsed.password === "" &&
    parsed.hash === ""
  );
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

export function agentMemoryAppConfig(
  app: AgentMemoryApp,
  agentId: string,
  options?: { url?: string | undefined; apiKey?: string | undefined },
): McpServerConfig {
  const baseUrl = options?.url?.trim() || AGENT_MEMORY_APP_URLS[app];
  const apiKey = options?.apiKey?.trim();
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
    url: mcpAccountUrl(baseUrl, agentMemoryAppAccountId(agentId)),
    headers: apiKey ? [{ key: "Authorization", value: `Bearer ${apiKey}` }] : [],
  };
}

export function agentMemoryAppOwnsUrl(app: AgentMemoryApp, url: string): boolean {
  return mcpAccountFragment(url) !== null && withoutMcpAccountFragment(url) === AGENT_MEMORY_APP_URLS[app];
}

export function agentMemoryAppHasAuthHeader(config: Pick<McpServerConfig, "headers">): boolean {
  return config.headers.some(
    (header) => header.key.trim().toLowerCase() === "authorization" && header.value.trim().length > 0,
  );
}

export function agentMemoryAppHasCustomUrl(app: AgentMemoryApp, url: string): boolean {
  if (!agentMemoryAppSupportsSelfHosted(app) || mcpAccountFragment(url) === null) return false;
  const base = withoutMcpAccountFragment(url);
  return base !== AGENT_MEMORY_APP_URLS[app] && isValidMemoryAppUrl(base);
}

export function agentMemoryAppUsesSelfHosted(
  app: AgentMemoryApp,
  config: Pick<McpServerConfig, "url" | "headers">,
): boolean {
  if (!agentMemoryAppSupportsSelfHosted(app)) return false;
  return (
    agentMemoryAppHasCustomUrl(app, config.url) ||
    (agentMemoryAppOwnsUrl(app, config.url) && agentMemoryAppHasAuthHeader(config))
  );
}

export function agentMemoryAppRequiresSignIn(
  app: AgentMemoryApp,
  config: Pick<McpServerConfig, "url" | "headers">,
): boolean {
  return !agentMemoryAppUsesSelfHosted(app, config);
}

export function hindsightSingleBankUrl(url: string): boolean {
  const parsed = URL.parse(withoutMcpAccountFragment(url).trim());
  return parsed !== null && /(?:^|\/)mcp\/[^/]+\/?$/iu.test(parsed.pathname);
}

export function agentMemoryServerHostLabel(url: string | undefined): string | null {
  if (!url) return null;
  const parsed = URL.parse(withoutMcpAccountFragment(url).trim());
  return parsed?.host || null;
}

function isAccount(value: unknown): value is AgentMemorySourceAccount {
  return (
    isDynamicRecord(value) &&
    isIdentifier(value.mcpServerId) &&
    isBoundedString(value.name, ACCOUNT_NAME_LIMIT) &&
    isBoolean(value.signedIn) &&
    (value.selfHosted === undefined || isBoolean(value.selfHosted)) &&
    (value.url === undefined || isBoundedString(value.url, INPUT_LIMITS.mcpUrl)) &&
    (value.bankId === undefined || isAgentMemoryBankId(value.bankId)) &&
    (value.hasApiKey === undefined || isBoolean(value.hasApiKey))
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
        : {
            mcpServerId: value.account.mcpServerId,
            name: value.account.name,
            signedIn: value.account.signedIn,
            ...(value.account.selfHosted === undefined ? {} : { selfHosted: value.account.selfHosted }),
            ...(value.account.url === undefined ? {} : { url: value.account.url }),
            ...(value.account.bankId === undefined ? {} : { bankId: value.account.bankId }),
            ...(value.account.hasApiKey === undefined ? {} : { hasApiKey: value.account.hasApiKey }),
          },
  };
}

export function parseUpdateAgentMemorySourceInput(value: unknown): UpdateAgentMemorySourceInput {
  if (
    !isDynamicRecord(value) ||
    !isIdentifier(value.agentId) ||
    !isAgentMemoryChoice(value.memory) ||
    (value.mcpServerId !== undefined && !isIdentifier(value.mcpServerId)) ||
    isAgentMemoryApp(value.memory) !== (value.mcpServerId !== undefined) ||
    (value.bankId !== undefined && (value.memory !== "hindsight" || !isAgentMemoryBankId(value.bankId)))
  )
    throw new Error("Invalid memory source.");
  return {
    agentId: value.agentId,
    memory: value.memory,
    ...(value.mcpServerId === undefined ? {} : { mcpServerId: value.mcpServerId }),
    ...(value.bankId === undefined ? {} : { bankId: value.bankId }),
  };
}
