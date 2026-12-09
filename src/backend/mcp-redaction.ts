import type { McpServerConfig } from "@openbot/contracts/ipc";
import {
  containsSecret,
  isSecretName,
  type LogValue,
  longestSpacedSecretLength,
  longestSpacedValue,
  redactPostText,
  redactText,
  registerSecretValue,
  toSecretSafeValue,
} from "@openbot/logging";
import { mcpEnvironment } from "./mcp-provider-shapes";

const MASK = "•••";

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
  return maskValues(redactPostText(text), values);
}

export interface ModelTextMask {
  mask(text: string): string;
  holdBack: number;
}

export function modelTextMask(values: readonly string[]): ModelTextMask {
  return {
    mask: (text) => redactMcpModelText(text, values),
    holdBack: Math.max(longestSpacedSecretLength(), longestSpacedValue(values)),
  };
}

const CONFIG_LITERALS = new Set(["true", "false", "null", "none"]);

function maskValues(text: string, values: Iterable<string>): string {
  let result = text;
  for (const value of values) {
    if (value.length < 4 || CONFIG_LITERALS.has(value.toLowerCase())) continue;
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
  return mcpValues(configs, () => true);
}

export function mcpReplyValues(configs: readonly McpServerConfig[]): string[] {
  return mcpValues(configs, (name, value) => !isPlainMcpSetting(name, value));
}

const SECRET_NAME_ENDING = /(?:pass|pwd|key)$/iu;
const PLAIN_SETTING =
  /^(?:\p{Lu}?\p{Ll}+|\p{Lu}+|\d+(?:\.\d+)?|(?:[a-z0-9-]+\.)+[a-z]{2,}|(?:~|\.{1,2})?(?:\/[\w.@-]+)+\/?|[A-Za-z]:(?:\\[\w.@ -]+)+\\?|(?:application|audio|font|image|message|model|multipart|text|video)\/[a-z0-9.+-]+)$/u;

export function isPlainMcpSetting(name: string, value: string): boolean {
  return !isSecretName(name) && !SECRET_NAME_ENDING.test(name) && PLAIN_SETTING.test(value) && !containsSecret(value);
}

function mcpValues(configs: readonly McpServerConfig[], keep: (name: string, value: string) => boolean): string[] {
  const values = new Set<string>();
  for (const config of configs) {
    for (const [name, value] of Object.entries(mcpEnvironment(config))) {
      if (!isInheritedProfileValue(name, value) && keep(name, value)) values.add(value);
    }
    for (const pair of config.headers) if (keep(pair.key, pair.value)) values.add(pair.value);
    for (const value of urlQueryValues(config.url)) values.add(value);
  }
  return [...values].filter((value) => value.length >= 4);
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
