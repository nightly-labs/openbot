import { INPUT_LIMITS } from "./input-limits";
import {
  AGENT_DOCK_LIMITS,
  AGENT_DOCK_WAIT_REASONS,
  type AgentDockAgent,
  type AgentDockMessage,
  type AgentDockWaitReason,
  isAgentDockAgent,
  isAgentDockMessage,
} from "./ipc-agent-dock";
import type { ChatWindowTarget } from "./ipc-app-auth";
import { integerInRange, isBoundedString, isIdentifier } from "./ipc-bounded-values";
import { isBoolean, isDynamicRecord, isOneOf, isValueArray } from "./runtime-values";

export const SCREEN_ASK_FILE = "screen-selection.png";
export const SCREEN_ASK_MAX_BYTES = 20 * 1024 * 1024;
export const SCREEN_ASK_STATUS = ["on", "foreground", "off", "taken", "unavailable"] as const;
export type ScreenAskStatus = (typeof SCREEN_ASK_STATUS)[number];
export const SCREEN_ASK_COMMAND_ARGUMENT = "--ask-screen";
const SYSTEM_SHORTCUT_COMMAND_LIMIT = 4096;

export function screenAskShortcutActive(status: ScreenAskStatus): boolean {
  return status === "on" || status === "foreground";
}

export interface ScreenAskSystemShortcut {
  command: string;
  settings: boolean;
}

export function isScreenAskSystemShortcut(value: unknown): value is ScreenAskSystemShortcut {
  return (
    isDynamicRecord(value) &&
    isBoundedString(value.command, SYSTEM_SHORTCUT_COMMAND_LIMIT) &&
    value.command.length > 0 &&
    isBoolean(value.settings)
  );
}

export interface ScreenAskShortcut {
  readonly code: string;
  readonly ctrl: boolean;
  readonly alt: boolean;
  readonly shift: boolean;
  readonly meta: boolean;
}

const SCREEN_KEYS = new Map([
  ["Space", "Space"],
  ["Escape", "Escape"],
  ["Tab", "Tab"],
  ["ArrowUp", "Up"],
  ["ArrowDown", "Down"],
  ["ArrowLeft", "Left"],
  ["ArrowRight", "Right"],
  ["BracketLeft", "["],
  ["BracketRight", "]"],
  ["Backslash", "\\"],
  ["Backquote", "`"],
  ["Comma", ","],
  ["Period", "."],
  ["Semicolon", ";"],
  ["Quote", "'"],
  ["Slash", "/"],
  ["Minus", "-"],
  ["Equal", "="],
]);

export function screenAskKey(code: string): string | undefined {
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit[0-9]$/.test(code)) return code.slice(5);
  if (/^F(?:[1-9]|1\d|2[0-4])$/.test(code)) return code;
  return SCREEN_KEYS.get(code);
}

export function isScreenAskShortcut(value: unknown): value is ScreenAskShortcut {
  return (
    isDynamicRecord(value) &&
    isBoolean(value.ctrl) &&
    isBoolean(value.alt) &&
    isBoolean(value.shift) &&
    isBoolean(value.meta) &&
    typeof value.code === "string" &&
    screenAskKey(value.code) !== undefined &&
    (value.ctrl || value.alt || value.meta || value.code.startsWith("F"))
  );
}

export interface ScreenAskWorkspace extends ChatWindowTarget {
  serverName: string;
  agents: (AgentDockAgent & { mainChat?: boolean })[];
  shortcut: ScreenAskShortcut | null;
}

export interface ScreenAskRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ScreenAskDraft extends ChatWindowTarget {
  text: string;
}

export function isScreenAskDraft(value: unknown): value is ScreenAskDraft {
  return (
    isDynamicRecord(value) &&
    isIdentifier(value.serverId) &&
    isIdentifier(value.agentId) &&
    isBoundedString(value.text, INPUT_LIMITS.messageText)
  );
}

export interface ScreenAskSnapshot {
  draft?: string;
  workspace: ScreenAskWorkspace;
  png: Uint8Array;
  workArea: ScreenAskRect;
  cursor: { x: number; y: number };
}

export interface ScreenAskTarget extends ChatWindowTarget {
  messageId: string;
}

export interface ScreenAskChat extends ScreenAskTarget {
  selection: ScreenAskRect;
}

const REPLY_STATES = ["working", "queued", "failed", "unavailable", "idle"] as const;

export interface ScreenAskReplies extends ScreenAskTarget {
  messages: AgentDockMessage[];
  state: (typeof REPLY_STATES)[number];
  wait: AgentDockWaitReason | null;
}

export function isScreenAskWorkspace(value: unknown): value is ScreenAskWorkspace {
  return (
    isDynamicRecord(value) &&
    isIdentifier(value.serverId) &&
    isBoundedString(value.serverName, AGENT_DOCK_LIMITS.displayLabel) &&
    isIdentifier(value.agentId) &&
    (value.shortcut === null || isScreenAskShortcut(value.shortcut)) &&
    isValueArray(value.agents) &&
    value.agents.length <= INPUT_LIMITS.hostAgents &&
    value.agents.every(
      (agent): agent is ScreenAskWorkspace["agents"][number] =>
        isDynamicRecord(agent) &&
        (agent.mainChat === undefined || isBoolean(agent.mainChat)) &&
        isAgentDockAgent(agent),
    ) &&
    value.agents.some((agent) => agent.id === value.agentId)
  );
}

function isScreenAskRect(value: unknown): value is ScreenAskRect {
  const max = AGENT_DOCK_LIMITS.inputExtent;
  return (
    isDynamicRecord(value) &&
    integerInRange(value.x, 0, max) &&
    integerInRange(value.y, 0, max) &&
    integerInRange(value.width, 1, max) &&
    integerInRange(value.height, 1, max)
  );
}

export function isScreenAskSnapshot(value: unknown): value is ScreenAskSnapshot {
  return (
    isDynamicRecord(value) &&
    isScreenAskWorkspace(value.workspace) &&
    (value.draft === undefined || isBoundedString(value.draft, INPUT_LIMITS.messageText)) &&
    value.png instanceof Uint8Array &&
    value.png.length > 0 &&
    value.png.length <= SCREEN_ASK_MAX_BYTES &&
    isScreenAskRect(value.workArea) &&
    isDynamicRecord(value.cursor) &&
    integerInRange(value.cursor.x, 0, AGENT_DOCK_LIMITS.inputExtent) &&
    integerInRange(value.cursor.y, 0, AGENT_DOCK_LIMITS.inputExtent)
  );
}

export function isScreenAskTarget(value: unknown): value is ScreenAskTarget {
  return (
    isDynamicRecord(value) &&
    isIdentifier(value.serverId) &&
    isIdentifier(value.agentId) &&
    isIdentifier(value.messageId)
  );
}

export function isScreenAskChat(value: unknown): value is ScreenAskChat {
  return isDynamicRecord(value) && isScreenAskRect(value.selection) && isScreenAskTarget(value);
}

export function isScreenAskReplies(value: unknown): value is ScreenAskReplies {
  return (
    isDynamicRecord(value) &&
    isOneOf(REPLY_STATES, value.state) &&
    (value.wait === null || isOneOf(AGENT_DOCK_WAIT_REASONS, value.wait)) &&
    Array.isArray(value.messages) &&
    value.messages.length <= AGENT_DOCK_LIMITS.messages &&
    value.messages.every(isAgentDockMessage) &&
    isScreenAskTarget(value)
  );
}

export function screenAskPanel(
  area: ScreenAskRect,
  selection: ScreenAskRect,
  size: { width: number; height: number },
): ScreenAskRect {
  const gap = 12;
  const left = area.x + gap;
  const top = area.y + gap;
  const right = area.x + area.width - gap;
  const bottom = area.y + area.height - gap;
  const width = Math.max(1, Math.min(size.width, right - left));
  const height = Math.max(1, Math.min(size.height, bottom - top));
  const center = selection.x + Math.round((selection.width - width) / 2);
  const x = Math.max(left, Math.min(center, right - width));
  const below = selection.y + selection.height + gap;
  const above = selection.y - height - gap;
  if (below + height <= bottom) return { x, y: below, width, height };
  if (above >= top) return { x, y: above, width, height };
  const y = Math.max(top, Math.min(selection.y, bottom - height));
  const after = selection.x + selection.width + gap;
  const before = selection.x - width - gap;
  if (after + width <= right) return { x: after, y, width, height };
  if (before >= left) return { x: before, y, width, height };
  return { x, y: bottom - below >= selection.y - top ? bottom - height : top, width, height };
}
