import {
  isScreenAskReplies,
  isScreenAskSnapshot,
  isScreenAskSystemShortcut,
  isScreenAskTarget,
  SCREEN_ASK_STATUS,
  type ScreenAskReplies,
  type ScreenAskSnapshot,
  type ScreenAskStatus,
  type ScreenAskSystemShortcut,
  type ScreenAskTarget,
} from "@openbot/contracts/ipc";
import { isOneOf } from "@openbot/contracts/runtime-values";

export function decodeScreenAskStatus(value: unknown): ScreenAskStatus {
  if (isOneOf(SCREEN_ASK_STATUS, value)) return value;
  throw new Error("Invalid screen shortcut status.");
}

export function decodeScreenAskSystemShortcut(value: unknown): ScreenAskSystemShortcut | null {
  if (value === null || isScreenAskSystemShortcut(value)) return value;
  throw new Error("Invalid system shortcut.");
}

export function decodeScreenAskSnapshot(value: unknown): ScreenAskSnapshot {
  if (isScreenAskSnapshot(value)) return value;
  throw new Error("Invalid screen selection image.");
}

export function decodeScreenAskTarget(value: unknown): ScreenAskTarget | null {
  return value === null ? null : decodeScreenChat(value);
}

export function decodeScreenChat(value: unknown): ScreenAskTarget {
  if (isScreenAskTarget(value)) return value;
  throw new Error("Invalid screen question target.");
}

export function decodeScreenAskReplies(value: unknown): ScreenAskReplies {
  if (isScreenAskReplies(value)) return value;
  throw new Error("Invalid screen question replies.");
}
