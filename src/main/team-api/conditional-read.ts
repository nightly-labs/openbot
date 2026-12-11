import { createHash } from "node:crypto";

export function conditionalReadRevision(body: string): string {
  return createHash("sha256").update(body).digest("base64url").slice(0, 16);
}
