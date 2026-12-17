import { type DynamicRecord, isBoolean, isDynamicRecord, isNumber, isOneOf, isString } from "../runtime-values";
import { adminRoute, empty, type OptionalRouteCodec } from "./admin-wire";

export const CLIENT_COMPUTER_CAPABILITY = "client-computer-v1";
export const CLIENT_COMPUTER_USE_CAPABILITY = "client-computer-use-v1";
export const CLIENT_COMPUTER_DELEGATION_CAPABILITY = "client-computer-delegation-v1";

export const CLIENT_COMPUTER_ROUTES = {
  presence: "/v1/client-computer/presence",
  result: "/v1/client-computer/result",
} as const;

export const CLIENT_COMPUTER_EVENT = "client-computer-command";

export const CLIENT_COMPUTER_PRESENCE_TTL_MS = 75_000;
export const CLIENT_COMPUTER_APPROVAL_MS = 120_000;
export const CLIENT_COMPUTER_ANSWER_MARGIN_MS = 15_000;

export const CLIENT_COMPUTER_LIMITS = {
  computerId: 128,
  name: 80,
  path: 4_096,
  shell: 200,
  agentName: 200,
  agentId: 128,
  delegatedAgents: 500,
  commandId: 128,
  command: 20_000,
  runMinMs: 1_000,
  runDefaultMs: 120_000,
  runMaxMs: 600_000,
  writeText: 500_000,
  target: 8_192,
  resultText: 200_000,
  image: 700_000,
  error: 2_000,
  toolName: 64,
  toolArguments: 200_000,
} as const;

export const CLIENT_COMPUTER_PLATFORMS = ["darwin", "win32", "linux"] as const;
export type ClientComputerPlatform = (typeof CLIENT_COMPUTER_PLATFORMS)[number];

export const CLIENT_COMPUTER_ACCESS = ["ask", "full"] as const;
export type ClientComputerAccess = (typeof CLIENT_COMPUTER_ACCESS)[number];

export type ClientComputerDelegation = { agents: "all" } | { agents: string[] };

export type ClientComputerInfo = {
  id: string;
  name: string;
  platform: ClientComputerPlatform;
  home: string;
  shell: string;
  access: ClientComputerAccess;
  computerUse?: true;
  delegation?: ClientComputerDelegation;
};

export type ClientComputerPresence = { sharing: false } | { sharing: true; computer: ClientComputerInfo };

export type ClientComputerCommand =
  | { kind: "run"; command: string; cwd: string | null; timeoutMs: number }
  | { kind: "read_file"; path: string }
  | { kind: "write_file"; path: string; text: string; append: boolean }
  | { kind: "list_directory"; path: string }
  | { kind: "open"; target: string }
  | { kind: "screenshot" }
  | { kind: "rename"; name: string }
  | { kind: "computer_use"; tool: string; arguments: DynamicRecord }
  | { kind: "computer_tools"; tool: string | null };

export type ClientComputerCommandKind = ClientComputerCommand["kind"];

export type ClientComputerCommandEvent = {
  type: typeof CLIENT_COMPUTER_EVENT;
  id: string;
  agentId: string;
  agentName: string;
  agentColor: string | null;
  command: ClientComputerCommand;
  delegated?: true;
};

export type ClientComputerCancelEvent = {
  type: typeof CLIENT_COMPUTER_EVENT;
  id: string;
  cancel: true;
};

export type ClientComputerEvent = ClientComputerCommandEvent | ClientComputerCancelEvent;

export type ClientComputerResult = { text: string; image: string | null };

export const CLIENT_COMPUTER_FAILURE_CODES = ["denied", "not-shared", "not-found", "timeout", "failed"] as const;
export type ClientComputerFailureCode = (typeof CLIENT_COMPUTER_FAILURE_CODES)[number];

export type ClientComputerAnswer =
  | { id: string; ok: true; result: ClientComputerResult }
  | { id: string; ok: false; error: string; code: ClientComputerFailureCode };

export function clientComputerWaitMs(command: ClientComputerCommand): number {
  return (
    CLIENT_COMPUTER_APPROVAL_MS +
    CLIENT_COMPUTER_ANSWER_MARGIN_MS +
    (command.kind === "run" ? command.timeoutMs : command.kind === "computer_use" ? 90_000 : 60_000)
  );
}

export function clientComputerNeedsComputerUse(command: ClientComputerCommand): boolean {
  return command.kind === "computer_use" || command.kind === "computer_tools";
}

function invalid(): never {
  throw new Error("Invalid client computer value.");
}

function text(value: unknown, maximum: number, minimum = 0): string {
  return isString(value) && value.length >= minimum && value.length <= maximum ? value : invalid();
}

export function clientComputerName(value: unknown): string {
  if (!isString(value)) return invalid();
  const name = value
    .replace(/\p{Cf}/gu, "")
    .replace(/[\s\p{Cc}]+/gu, " ")
    .trim();
  return name.length >= 1 && name.length <= CLIENT_COMPUTER_LIMITS.name ? name : invalid();
}

function visibleText(value: unknown, maximum: number): string {
  const result = text(value, maximum, 1);
  return /[\0\p{Cf}]/u.test(result) ? invalid() : result;
}

function writtenText(value: unknown): string {
  const result = text(value, CLIENT_COMPUTER_LIMITS.writeText);
  return result.includes("\0") ? invalid() : result;
}

function whole(value: unknown, minimum: number, maximum: number): number {
  return isNumber(value) && Number.isInteger(value) && value >= minimum && value <= maximum ? value : invalid();
}

function openTarget(value: unknown): string {
  const target = visibleText(value, CLIENT_COMPUTER_LIMITS.target);
  if (!URL.canParse(target)) return target;
  const protocol = new URL(target).protocol;
  if (protocol === "http:" || protocol === "https:" || protocol === "mailto:") return target;
  return /^[A-Za-z]:[\\/]/u.test(target) ? target : invalid();
}

export function clientComputerDelegates(
  delegation: ClientComputerDelegation | null | undefined,
  agentId: string,
): boolean {
  if (!delegation) return false;
  return delegation.agents === "all" || delegation.agents.includes(agentId);
}

export function decodeClientComputerDelegation(value: unknown): ClientComputerDelegation {
  if (!isDynamicRecord(value)) return invalid();
  if (value.agents === "all") return { agents: "all" };
  if (!Array.isArray(value.agents) || value.agents.length < 1) return invalid();
  if (value.agents.length > CLIENT_COMPUTER_LIMITS.delegatedAgents) return invalid();
  const agents = value.agents.map((agentId) => text(agentId, CLIENT_COMPUTER_LIMITS.agentId, 1));
  return { agents: [...new Set(agents)] };
}

export function decodeClientComputerInfo(value: unknown): ClientComputerInfo {
  if (!isDynamicRecord(value) || !isOneOf(CLIENT_COMPUTER_PLATFORMS, value.platform)) return invalid();
  if (!isOneOf(CLIENT_COMPUTER_ACCESS, value.access)) return invalid();
  return {
    id: text(value.id, CLIENT_COMPUTER_LIMITS.computerId, 1),
    name: clientComputerName(value.name),
    platform: value.platform,
    home: text(value.home, CLIENT_COMPUTER_LIMITS.path),
    shell: text(value.shell, CLIENT_COMPUTER_LIMITS.shell),
    access: value.access,
    ...(value.computerUse === true ? { computerUse: true as const } : {}),
    ...(value.delegation === undefined ? {} : { delegation: decodeClientComputerDelegation(value.delegation) }),
  };
}

export function decodeClientComputerPresence(value: unknown): ClientComputerPresence {
  if (!isDynamicRecord(value) || !isBoolean(value.sharing)) return invalid();
  return value.sharing ? { sharing: true, computer: decodeClientComputerInfo(value.computer) } : { sharing: false };
}

export function decodeClientComputerResult(value: unknown): ClientComputerResult {
  if (!isDynamicRecord(value)) return invalid();
  const image = value.image === null ? null : text(value.image, CLIENT_COMPUTER_LIMITS.image, 1);
  if (image !== null && !/^[A-Za-z0-9+/]+={0,2}$/u.test(image)) return invalid();
  return { text: text(value.text, CLIENT_COMPUTER_LIMITS.resultText), image };
}

export function decodeClientComputerAnswer(value: unknown): ClientComputerAnswer {
  if (!isDynamicRecord(value)) return invalid();
  const id = text(value.id, CLIENT_COMPUTER_LIMITS.commandId, 1);
  if (value.ok === true) return { id, ok: true, result: decodeClientComputerResult(value.result) };
  if (value.ok !== false || !isOneOf(CLIENT_COMPUTER_FAILURE_CODES, value.code)) return invalid();
  return { id, ok: false, error: text(value.error, CLIENT_COMPUTER_LIMITS.error), code: value.code };
}

function toolName(value: unknown): string {
  return isString(value) && new RegExp(`^[a-z][a-z0-9_]{0,${CLIENT_COMPUTER_LIMITS.toolName - 1}}$`, "u").test(value)
    ? value
    : invalid();
}

function toolArguments(value: unknown): DynamicRecord {
  if (!isDynamicRecord(value)) return invalid();
  return JSON.stringify(value).length <= CLIENT_COMPUTER_LIMITS.toolArguments ? value : invalid();
}

export function clientComputerAgentColor(value: unknown): string | null {
  return isString(value) && /^#[0-9a-f]{6}$/iu.test(value) ? value.toLowerCase() : null;
}

export function decodeClientComputerCommand(value: unknown): ClientComputerCommand {
  if (!isDynamicRecord(value)) return invalid();
  switch (value.kind) {
    case "run":
      return {
        kind: "run",
        command: visibleText(value.command, CLIENT_COMPUTER_LIMITS.command),
        cwd: value.cwd === null ? null : visibleText(value.cwd, CLIENT_COMPUTER_LIMITS.path),
        timeoutMs: whole(value.timeoutMs, CLIENT_COMPUTER_LIMITS.runMinMs, CLIENT_COMPUTER_LIMITS.runMaxMs),
      };
    case "read_file":
    case "list_directory":
      return { kind: value.kind, path: visibleText(value.path, CLIENT_COMPUTER_LIMITS.path) };
    case "write_file":
      if (!isBoolean(value.append)) return invalid();
      return {
        kind: "write_file",
        path: visibleText(value.path, CLIENT_COMPUTER_LIMITS.path),
        text: writtenText(value.text),
        append: value.append,
      };
    case "open":
      return { kind: "open", target: openTarget(value.target) };
    case "screenshot":
      return { kind: "screenshot" };
    case "rename":
      return { kind: "rename", name: clientComputerName(value.name) };
    case "computer_use":
      return { kind: "computer_use", tool: toolName(value.tool), arguments: toolArguments(value.arguments) };
    case "computer_tools":
      return { kind: "computer_tools", tool: value.tool === null ? null : toolName(value.tool) };
    default:
      return invalid();
  }
}

export function clientComputerEvent(value: unknown): ClientComputerEvent | null {
  if (!isDynamicRecord(value) || value.type !== CLIENT_COMPUTER_EVENT) return null;
  if (value.cancel === true)
    return { type: CLIENT_COMPUTER_EVENT, id: text(value.id, CLIENT_COMPUTER_LIMITS.commandId, 1), cancel: true };
  return {
    type: CLIENT_COMPUTER_EVENT,
    id: text(value.id, CLIENT_COMPUTER_LIMITS.commandId, 1),
    agentId: text(value.agentId, CLIENT_COMPUTER_LIMITS.agentId, 1),
    agentName: text(value.agentName, CLIENT_COMPUTER_LIMITS.agentName),
    agentColor: clientComputerAgentColor(value.agentColor),
    command: decodeClientComputerCommand(value.command),
    ...(value.delegated === true ? { delegated: true as const } : {}),
  };
}

export const CLIENT_COMPUTER_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [CLIENT_COMPUTER_ROUTES.presence, adminRoute(decodeClientComputerPresence, empty)],
  [CLIENT_COMPUTER_ROUTES.result, adminRoute(decodeClientComputerAnswer, empty)],
]);
