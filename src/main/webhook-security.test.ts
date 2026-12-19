import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { verifyStandardWebhookSignature, type WebhookSignatureInput } from "./webhook-security";

const KEY = Buffer.alloc(32, 0xfb);
const NOW_MS = 1_800_000_000_000;
const INPUT: WebhookSignatureInput = {
  timestamp: String(NOW_MS / 1000),
  deliveryId: "msg_2b7a",
  body: new TextEncoder().encode('{"type":"wake"}'),
  nowMs: NOW_MS,
};

function signature(key: Buffer): string {
  const digest = createHmac("sha256", key)
    .update(`${INPUT.deliveryId}.${INPUT.timestamp}.`)
    .update(INPUT.body)
    .digest("base64");
  return `v1,${digest}`;
}

function accepts(secret: string, key: Buffer): boolean {
  try {
    verifyStandardWebhookSignature(secret, INPUT, signature(key));
    return true;
  } catch {
    return false;
  }
}

describe("verifyStandardWebhookSignature", () => {
  it.each([
    ["padded base64", `whsec_${KEY.toString("base64")}`],
    ["base64 without padding", `whsec_${KEY.toString("base64").replace(/=+$/u, "")}`],
    ["base64url", `whsec_${KEY.toString("base64url")}`],
    ["padded base64url", `whsec_${KEY.toString("base64url")}=`],
  ])("accepts a whsec_ secret in %s", (_encoding, secret) => {
    expect(secret).toMatch(/[+/_-]/u);
    expect(accepts(secret, KEY)).toBe(true);
  });

  it("refuses a whsec_ value that is not base64 as a short key", () => {
    const malformed = "whsec_!!!!!!!!!!!!!!!!AA==";
    expect(accepts(malformed, Buffer.from(malformed.slice(6), "base64"))).toBe(false);
  });

  it("refuses a whsec_ key shorter than 16 bytes", () => {
    const short = Buffer.alloc(12, 0xfb);
    expect(accepts(`whsec_${short.toString("base64")}`, short)).toBe(false);
  });
});
