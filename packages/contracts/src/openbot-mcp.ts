import { integerInRange, isBoundedString, isFiniteNumber, isIdentifier } from "./ipc-bounded-values";
import { type DynamicRecord, isBoolean, isDynamicRecord, isValueArray } from "./runtime-values";

export const MCP_GRANT_AGENT_LIMIT = 100;

export type McpGrantSettings = {
  name: string;
  agentIds: string[];
  actions: string[];
  resourceIds: string[];
  runsPerHour: number;
  maxConcurrent?: number;
  budgetUsd?: number;
};

export type McpServerLink = { hostId: string; name: string };

export type McpManagementInput =
  | { action: "list" }
  | ({ action: "create"; redirectUri?: string; remoteKey?: boolean } & McpGrantSettings)
  | { action: "revoke" | "invite"; name: string }
  | { action: "redeem"; invite: string }
  | { action: "link"; peerHostId: string; peerName: string }
  | { action: "unlink"; peerHostId: string };

const HOST_ID_PATTERN = /^[A-Za-z0-9-]{1,64}$/;

export const MCP_LINK_REQUEST_LIMIT = 512 * 1024;
export const MCP_LINK_RESPONSE_LIMIT = 1536 * 1024;

export type McpLinkRequest = { body: string };
export type McpLinkResult = { status: number; body: string };

export function isMcpPeerHostId(value: unknown): value is string {
  return typeof value === "string" && HOST_ID_PATTERN.test(value);
}

function hostId(value: unknown): string {
  return isMcpPeerHostId(value) ? value : invalid();
}

export type McpManagementState = {
  grants: (McpGrantSettings & {
    expiresAt: string | null;
    used: number;
    costUsd?: number;
    remote?: boolean;
    url?: string;
    config?: string;
  })[];
  agents: { id: string; name: string }[];
  resources?: { id: string; name: string; action: string; agentIds?: string[] }[];
  actions: string[];
  activity: { at: string; name: string; action: string; outcome: string }[];
  connection?: { url: string; apiKey: string };
  invite?: string;
  config?: string;
  publicOrigin?: string;
  hostId?: string;
  links?: McpServerLink[];
};

function invalid(): never {
  throw new Error("Invalid OpenBot MCP data.");
}

function text(value: unknown, maximum = 128): string {
  return isBoundedString(value, maximum) && value.length ? value : invalid();
}

function date(value: unknown): string {
  const iso = text(value, 40);
  return Number.isFinite(Date.parse(iso)) ? iso : invalid();
}

function rows<T>(value: unknown, read: (item: DynamicRecord) => T): T[] {
  if (!isValueArray(value) || value.length > 2000) invalid();
  return value.map((item) => (isDynamicRecord(item) ? read(item) : invalid()));
}

function ids(value: unknown, maximum = 1000): string[] {
  if (!isValueArray(value) || value.length > maximum || !value.every(isIdentifier)) invalid();
  return value;
}

function settings(value: DynamicRecord): McpGrantSettings {
  const { runsPerHour, maxConcurrent, budgetUsd } = value;
  if (!integerInRange(runsPerHour, 1, 1000)) invalid();
  if (maxConcurrent !== undefined && !integerInRange(maxConcurrent, 1, 1000)) invalid();
  if (budgetUsd !== undefined && (!isFiniteNumber(budgetUsd) || budgetUsd <= 0)) invalid();
  return {
    name: text(value.name, 48),
    agentIds: ids(value.agentIds, MCP_GRANT_AGENT_LIMIT),
    actions: ids(value.actions),
    resourceIds: ids(value.resourceIds),
    runsPerHour,
    ...(maxConcurrent === undefined ? {} : { maxConcurrent }),
    ...(budgetUsd === undefined ? {} : { budgetUsd }),
  };
}

export function parseMcpManagementInput(value: unknown): McpManagementInput {
  if (!isDynamicRecord(value)) invalid();
  const { action } = value;
  switch (action) {
    case "list":
      return { action };
    case "create":
      if (value.expiresAt !== undefined) invalid();
      if (value.remoteKey !== undefined && !isBoolean(value.remoteKey)) invalid();
      return {
        ...(value.remoteKey ? { remoteKey: true } : {}),
        action,
        ...settings(value),
        ...(value.redirectUri === undefined ? {} : { redirectUri: text(value.redirectUri, 2048) }),
      };
    case "revoke":
    case "invite":
      return { action, name: text(value.name, 48) };
    case "redeem":
      return { action, invite: text(value.invite, 16384) };
    case "link":
      return { action, peerHostId: hostId(value.peerHostId), peerName: text(value.peerName, 256) };
    case "unlink":
      return { action, peerHostId: hostId(value.peerHostId) };
    default:
      return invalid();
  }
}

function connection(value: unknown) {
  if (!isDynamicRecord(value)) invalid();
  const url = text(value.url, 2048);
  const apiKey = text(value.apiKey, 43);
  if (!/^[A-Za-z0-9_-]{43}$/.test(apiKey)) invalid();
  return { url, apiKey };
}

export function decodeMcpManagementState(value: unknown): McpManagementState {
  if (!isDynamicRecord(value)) invalid();
  return {
    grants: rows(value.grants, (row) => ({
      ...settings(row),
      expiresAt: row.expiresAt === null ? null : date(row.expiresAt),
      ...(row.remote === undefined ? {} : { remote: isBoolean(row.remote) ? row.remote : invalid() }),
      ...(row.costUsd === undefined
        ? {}
        : { costUsd: isFiniteNumber(row.costUsd) && row.costUsd >= 0 ? row.costUsd : invalid() }),
      used: integerInRange(row.used, 0, Number.MAX_SAFE_INTEGER) ? row.used : invalid(),
      ...(row.url === undefined ? {} : { url: text(row.url, 2048) }),
      ...(row.config === undefined ? {} : { config: text(row.config, 65536) }),
    })),
    resources:
      value.resources === undefined
        ? []
        : rows(value.resources, (row) => ({
            id: text(row.id),
            name: text(row.name, 1024),
            action: text(row.action),
            ...(row.agentIds === undefined ? {} : { agentIds: ids(row.agentIds) }),
          })),
    agents: rows(value.agents, (row) => ({ id: text(row.id), name: text(row.name, 1024) })),
    actions: ids(value.actions),
    activity: rows(value.activity, (row) => ({
      at: date(row.at),
      name: text(row.name),
      action: text(row.action),
      outcome: text(row.outcome, 1024),
    })),
    ...(value.connection === undefined ? {} : { connection: connection(value.connection) }),
    ...(value.invite === undefined ? {} : { invite: text(value.invite, 16384) }),
    ...(value.config === undefined ? {} : { config: text(value.config, 65536) }),
    ...(value.publicOrigin === undefined ? {} : { publicOrigin: text(value.publicOrigin, 2048) }),
    ...(value.hostId === undefined ? {} : { hostId: hostId(value.hostId) }),
    ...(value.links === undefined
      ? {}
      : { links: rows(value.links, (row) => ({ hostId: hostId(row.hostId), name: text(row.name, 256) })) }),
  };
}

export function parseMcpLinkRequest(value: unknown): McpLinkRequest {
  if (!isDynamicRecord(value) || !isBoundedString(value.body, MCP_LINK_REQUEST_LIMIT)) invalid();
  return { body: value.body };
}

export function decodeMcpLinkResult(value: unknown): McpLinkResult {
  if (!isDynamicRecord(value) || !integerInRange(value.status, 100, 599)) invalid();
  if (!isBoundedString(value.body, MCP_LINK_RESPONSE_LIMIT)) invalid();
  return { status: value.status, body: value.body };
}
