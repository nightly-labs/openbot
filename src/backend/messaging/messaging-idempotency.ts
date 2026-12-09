import { createHash } from "node:crypto";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";

export function messagingIdempotencyKey(connectionId: string, dedupKey: string): string {
  const key = `messaging:${connectionId}:${dedupKey}`;
  if (key.length <= INPUT_LIMITS.identifier) return key;
  return `messaging:${connectionId}:${createHash("sha256").update(dedupKey).digest("hex")}`;
}
