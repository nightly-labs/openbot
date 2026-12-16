import type { McpServerConfig } from "@openbot/contracts/ipc";
import { MASKED_VALUE } from "@openbot/contracts/masked-text";
import {
  isSecretName,
  type LogValue,
  longestSpacedSecretLength,
  longestSpacedValue,
  redactPostText,
  redactText,
  registerSecretValue,
  toSecretSafeValue,
  wholeTokenMask,
} from "@openbot/logging";
import { mcpEnvironment } from "./mcp-provider-shapes";

const MASK = MASKED_VALUE;

export function redactMcpSecrets(text: string, config: McpServerConfig): string {
  return redactMcpValues(text, mcpSecretValues([config]));
}

export function redactMcpValues(text: string, values: Iterable<string>, rules = redactText): string {
  return rules(maskValues(text, values));
}

export function redactMcpRecord(record: unknown, values: Iterable<string>): LogValue {
  const known = [...values];
  const mask = (value: LogValue): LogValue => {
    if (typeof value === "string") return maskValues(value, known);
    if (typeof value === "number") {
      const masked = maskValues(String(value), known);
      return masked === String(value) ? value : masked;
    }
    if (Array.isArray(value)) return value.map(mask);
    if (value === null || typeof value !== "object") return value;
    return Object.fromEntries(Object.entries(value).map(([key, entry]) => [maskValues(key, known), mask(entry)]));
  };
  return mask(toSecretSafeValue(record));
}

export function redactMcpModelText(text: string, values: Iterable<string>): string {
  return wholeValueMask(values)(redactPostText(text));
}

export interface ModelTextMask {
  mask(text: string): string;
  holdBack: number;
}

export function modelTextMask(values: readonly string[]): ModelTextMask {
  const maskWholeValues = wholeValueMask(values);
  return {
    mask: (text) => maskWholeValues(redactPostText(text)),
    holdBack: Math.max(longestSpacedSecretLength(), longestSpacedValue(values)),
  };
}

const CONFIG_LITERALS = new Set(["true", "false", "null", "none"]);

function isMaskedValue(value: string): boolean {
  return value.length >= 4 && !CONFIG_LITERALS.has(value.toLowerCase());
}

function wholeValueMask(values: Iterable<string>): (text: string) => string {
  return wholeTokenMask([...values].filter(isMaskedValue), MASK);
}

function maskValues(text: string, values: Iterable<string>): string {
  let result = text;
  for (const value of values) {
    if (!isMaskedValue(value)) continue;
    result = result.split(value).join(MASK);
  }
  return result;
}

export function registerMcpSecretValues(config: McpServerConfig): void {
  for (const [name, value] of Object.entries(mcpEnvironment(config))) {
    if (isSecretName(name)) registerSecretValue(value);
  }
  for (const pair of config.headers) {
    if (isSecretName(pair.key)) registerSecretValue(pair.value);
  }
}

export function mcpSecretValues(configs: readonly McpServerConfig[]): string[] {
  const values = new Set<string>();
  for (const config of configs) {
    for (const [name, value] of Object.entries(mcpEnvironment(config))) {
      if (!isInheritedProfileValue(name, value)) values.add(value);
    }
    for (const pair of config.headers) values.add(pair.value);
    for (const value of urlQueryValues(config.url)) values.add(value);
  }
  return [...values].filter((value) => value.length >= 4);
}

export function mcpModelTextValues(configs: readonly McpServerConfig[]): string[] {
  const shown = mcpShownServerOrigins(configs);
  return mcpSecretValues(configs).filter((value) => !shown.has(value));
}

export function mcpShownServerOrigins(configs: readonly McpServerConfig[]): Set<string> {
  const origins = new Set<string>();
  const masked = new Set<string>();
  for (const config of configs) {
    const named: [string, string][] = [
      ...Object.entries(mcpEnvironment(config)),
      ...config.headers.map((pair): [string, string] => [pair.key, pair.value]),
    ];
    for (const [name, value] of named) {
      if (!isSecretName(name) && isServerOrigin(value)) origins.add(value);
      else masked.add(value);
    }
    for (const value of urlQueryValues(config.url)) masked.add(value);
  }
  for (const value of masked) origins.delete(value);
  return origins;
}

function isServerOrigin(value: string): boolean {
  if (!URL.canParse(value)) return false;
  const { origin, protocol } = new URL(value);
  return (protocol === "https:" || protocol === "http:") && (value === origin || value === `${origin}/`);
}

const USER_PROFILE_VARIABLES = new Set([
  "HOME",
  "USER",
  "LOGNAME",
  "TMPDIR",
  "PATH",
  "SHELL",
  "USERNAME",
  "USERPROFILE",
  "APPDATA",
  "LOCALAPPDATA",
  "TEMP",
  "TMP",
  "SYSTEMROOT",
  "WINDIR",
]);

export function isInheritedProfileValue(name: string, value: string): boolean {
  return USER_PROFILE_VARIABLES.has(name.toUpperCase()) && process.env[name] === value;
}

function urlQueryValues(url: string): string[] {
  if (!url) return [];
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return [];
  }
  if (!parsed.search) return [];
  return [parsed.search.slice(1)];
}
