import {
  isScreenAskReplies,
  isScreenAskSnapshot,
  isScreenAskTarget,
  type ScreenAskReplies,
  type ScreenAskSnapshot,
  type ScreenAskTarget,
} from "@openbot/contracts/ipc";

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
