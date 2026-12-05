import { replaceSecretValueGroup } from "@openbot/logging";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { redactMcpModelText } from "../mcp-redaction";
import { ReplyMask } from "./reply-mask";

const vaultPassword = "Sl0pe-Harbor-7731";
const shortPassword = "mint";
const appKey = "app-env-value-4410";

function stream(mask: ReplyMask, deltas: readonly string[]): string {
  let shown = "";
  for (const delta of deltas) shown = mask.append("turn-1", "message-1", shown, delta);
  return shown;
}

function chunks(text: string, size: number): string[] {
  const parts: string[] = [];
  for (let index = 0; index < text.length; index += size) parts.push(text.slice(index, index + size));
  return parts;
}

describe("ReplyMask", () => {
  beforeAll(() => {
    replaceSecretValueGroup("reply-mask-test", [{ values: [vaultPassword, shortPassword], allowShort: true }]);
  });

  afterAll(() => {
    replaceSecretValueGroup("reply-mask-test", []);
  });

  const mask = () => new ReplyMask((text) => redactMcpModelText(text, [appKey]));

  it("masks a Vault password that the provider streams in small parts", () => {
    const reply = `The ssh output shows the password ${vaultPassword} in the log.`;
    const shown = stream(mask(), chunks(reply, 3));
    expect(shown).toBe("The ssh output shows the password [redacted] in the log.");
  });

  it("does not show the end of a known key format after the start is masked", () => {
    const key = "sk-ant-api03-abcdefghijklmnopqrstuvwxyz0123456789";
    const shown = stream(mask(), chunks(`Key: ${key} done`, 4));
    expect(shown).not.toContain("0123456789");
    expect(shown).toBe("Key: [redacted] done");
  });

  it("masks the value of an app of the agent", () => {
    expect(stream(mask(), chunks(`env has ${appKey}`, 5))).toBe("env has •••");
  });

  it("keeps a normal word that contains a short Vault password", () => {
    expect(stream(mask(), chunks("The mint tea and peppermint are ready.", 2))).toBe(
      "The [redacted] tea and peppermint are ready.",
    );
  });

  it("masks a password at the end of a long reply", () => {
    const filler = "word ".repeat(1000);
    const shown = stream(mask(), chunks(`${filler}password ${vaultPassword}`, 7));
    expect(shown).toBe(`${filler}password [redacted]`);
  });

  it("masks a password that a long reply divides at the settled part", () => {
    const filler = "word ".repeat(300);
    const reply = `${filler}${vaultPassword} ${"tail ".repeat(400)}`;
    const shown = stream(mask(), chunks(reply, 1));
    expect(shown).not.toContain(vaultPassword);
    expect(shown).toBe(`${filler}[redacted] ${"tail ".repeat(400)}`);
  });

  it("masks the full text when the provider completes the message", () => {
    expect(mask().complete("message-1", `done: ${vaultPassword}`, true)).toBe("done: [redacted]");
  });
});
