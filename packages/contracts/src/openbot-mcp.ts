import { integerInRange, isBoundedString, isFiniteNumber, isIdentifier } from "./ipc-bounded-values";
import { type DynamicRecord, isBoolean, isDynamicRecord, isValueArray } from "./runtime-values";

export type McpGrantSettings = {
  name: string;
  agentIds: string[];
  actions: string[];
  resourceIds: string[];
  expiresAt: string;
  runsPerHour: number;
  maxConcurrent?: number;
  budgetUsd?: number;
};

export type McpManagementInput =
  | { action: "list" }
  | ({ action: "create"; redirectUri?: string; remoteKey?: boolean } & McpGrantSettings)
  | { action: "renew"; name: string; expiresAt: string }
  | { action: "revoke" | "test" | "invite"; name: string }
  | { action: "redeem"; invite: string };

export type McpManagementState = {
  grants: (McpGrantSettings & { used: number; costUsd?: number; remote?: boolean })[];
  agents: { id: string; name: string }[];
  resources?: { id: string; name: string; action: string }[];
  actions: string[];
  activity: { at: string; name: string; action: string; outcome: string }[];
  connection?: { url: string; apiKey: string };
  invite?: string;
  config?: string;
  publicOrigin?: string;
  test?: boolean;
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

function ids(value: unknown): string[] {
  if (!isValueArray(value) || value.length > 1000 || !value.every(isIdentifier)) invalid();
  return value;
}

function settings(value: DynamicRecord): McpGrantSettings {
  const { runsPerHour, maxConcurrent, budgetUsd } = value;
  if (!integerInRange(runsPerHour, 1, 1000)) invalid();
  if (maxConcurrent !== undefined && !integerInRange(maxConcurrent, 1, 1000)) invalid();
  if (budgetUsd !== undefined && (!isFiniteNumber(budgetUsd) || budgetUsd <= 0)) invalid();
  return {
    name: text(value.name, 48),
    agentIds: ids(value.agentIds),
    actions: ids(value.actions),
    resourceIds: ids(value.resourceIds),
    expiresAt: date(value.expiresAt),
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
      if (value.remoteKey !== undefined && !isBoolean(value.remoteKey)) invalid();
      return {
        ...(value.remoteKey ? { remoteKey: true } : {}),
        action,
        ...settings(value),
        ...(value.redirectUri === undefined ? {} : { redirectUri: text(value.redirectUri, 2048) }),
      };
    case "renew":
      return { action, name: text(value.name, 48), expiresAt: date(value.expiresAt) };
    case "revoke":
    case "test":
    case "invite":
      return { action, name: text(value.name, 48) };
    case "redeem":
      return { action, invite: text(value.invite, 16384) };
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
  if (value.test !== undefined && !isBoolean(value.test)) invalid();
  return {
    grants: rows(value.grants, (row) => ({
      ...settings(row),
      ...(row.remote === undefined ? {} : { remote: isBoolean(row.remote) ? row.remote : invalid() }),
      ...(row.costUsd === undefined
        ? {}
        : { costUsd: isFiniteNumber(row.costUsd) && row.costUsd >= 0 ? row.costUsd : invalid() }),
      used: integerInRange(row.used, 0, Number.MAX_SAFE_INTEGER) ? row.used : invalid(),
    })),
    resources:
      value.resources === undefined
        ? []
        : rows(value.resources, (row) => ({ id: text(row.id), name: text(row.name, 1024), action: text(row.action) })),
    agents: rows(value.agents, (row) => ({ id: text(row.id), name: text(row.name, 1024) })),
    actions: ids(value.actions),
    activity: rows(value.activity, (row) => ({
      at: date(row.at),
      name: text(row.name),
      action: text(row.action),
      outcome: text(row.outcome, 1024),
    })),
    ...(value.test === undefined ? {} : { test: value.test }),
    ...(value.connection === undefined ? {} : { connection: connection(value.connection) }),
    ...(value.invite === undefined ? {} : { invite: text(value.invite, 16384) }),
    ...(value.config === undefined ? {} : { config: text(value.config, 65536) }),
    ...(value.publicOrigin === undefined ? {} : { publicOrigin: text(value.publicOrigin, 2048) }),
  };
}
