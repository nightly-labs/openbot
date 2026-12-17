import { replaceSecretValueGroup } from "@openbot/logging";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { modelTextMask } from "../mcp-redaction";
import { ReplyMask } from "./reply-mask";

const vaultPassword = "Sl0pe-Harbor-7731";
const shortPassword = "mint";
const appKey = "app-env-value-4410";
const cardNumber = "4111 1111 1111 1111";
const appPhrase = "blue river quiet stone";
const after = "and then many more words in the reply ";
const owner = { agentId: "agent-1", threadId: "thread-1", turnId: "turn-1" };

function stream(mask: ReplyMask, deltas: readonly string[]): { shown: string; steps: string[] } {
  let shown = "";
  const steps: string[] = [];
  for (const delta of deltas) {
    shown = mask.append(owner, "message-1", shown, delta);
    steps.push(shown);
  }
  return { shown, steps };
}

function chunks(text: string, size: number): string[] {
  const parts: string[] = [];
  for (let index = 0; index < text.length; index += size) parts.push(text.slice(index, index + size));
  return parts;
}

function pemKey(lines: number): string {
  const body = Array.from(
    { length: lines },
    (_, index) => `MIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQC${String(index).padStart(4, "0")}`,
  );
  return ["-----BEGIN PRIVATE KEY-----", ...body, "-----END PRIVATE KEY-----"].join("\n");
}

describe("ReplyMask", () => {
  beforeAll(() => {
    replaceSecretValueGroup("reply-mask-test", [{ values: [vaultPassword, shortPassword], allowShort: true }]);
  });

  afterAll(() => {
    replaceSecretValueGroup("reply-mask-test", []);
  });

  const mask = () => new ReplyMask(() => modelTextMask([appKey]));

  it("never shows a part of a Vault password that the provider streams in small parts", () => {
    const reply = `The ssh output shows the password ${vaultPassword} in the log.`;
    const { shown, steps } = stream(mask(), chunks(reply, 3));
    expect(steps.some((step) => step.includes(vaultPassword.slice(0, 4)))).toBe(false);
    expect(shown).toBe("The ssh output shows the password [redacted] in the ");
  });

  it("never shows the start or the end of a known key format", () => {
    const key = "sk-ant-api03-abcdefghijklmnopqrstuvwxyz0123456789";
    const { shown, steps } = stream(mask(), chunks(`Key: ${key} done `, 4));
    expect(steps.some((step) => step.includes("sk-ant") || step.includes("0123456789"))).toBe(false);
    expect(shown).toBe("Key: [redacted] done ");
  });

  it("masks the value of an app of the agent", () => {
    expect(stream(mask(), chunks(`env has ${appKey} `, 5)).shown).toBe("env has ••• ");
  });

  it("keeps a normal word that contains a short Vault password", () => {
    const { shown, steps } = stream(mask(), chunks("The mint tea and peppermint are ready. ", 2));
    expect(shown).toBe("The [redacted] tea and peppermint are ready. ");
    expect(steps.some((step) => step.endsWith("mint"))).toBe(false);
  });

  it("masks a password at the end of a long reply when the reply is finished", () => {
    const filler = "word ".repeat(1000);
    const replies = mask();
    let shown = "";
    for (const delta of chunks(`${filler}password ${vaultPassword}`, 7))
      shown = replies.append(owner, "message-1", shown, delta);
    expect(shown).toBe(`${filler}password `);
    expect(replies.finish("message-1")?.text).toBe(`${filler}password [redacted]`);
  });

  it("masks a password that a long reply divides at the settled part", () => {
    const filler = "word ".repeat(300);
    const reply = `${filler}${vaultPassword} ${"tail ".repeat(400)}`;
    const { shown, steps } = stream(mask(), chunks(reply, 1));
    expect(steps.some((step) => step.includes(vaultPassword.slice(0, 4)))).toBe(false);
    expect(shown).toBe(`${filler}[redacted] ${"tail ".repeat(400)}`);
  });

  it("never shows a private key that is longer than the settled distance", () => {
    const key = pemKey(40);
    const { shown, steps } = stream(mask(), chunks(`Here is the key:\n${key}\nDone. `, 9));
    expect(key.length).toBeGreaterThan(2048);
    expect(steps.some((step) => step.includes("MIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQC"))).toBe(false);
    expect(shown).toBe("Here is the key:\n[redacted]\nDone. ");
  });

  it("gives the full masked text of each open message when the turn ends", () => {
    const replies = mask();
    replies.append(owner, "message-1", "", `thinking about ${vaultPassword}`);
    replies.append({ ...owner, turnId: "turn-2" }, "message-2", "", "other turn");
    expect(replies.finishTurn("turn-1")).toEqual([
      { ...owner, messageId: "message-1", text: "thinking about [redacted]" },
    ]);
    expect(replies.finish("message-1")).toBeUndefined();
    expect(replies.finish("message-2")?.text).toBe("other turn");
  });

  it("masks the full text when the provider completes the message", () => {
    expect(mask().complete("message-1", `done: ${vaultPassword}`)).toBe("done: [redacted]");
  });

  it("keeps a domain that holds an app value while the reply streams in small parts", () => {
    const replies = new ReplyMask(() => modelTextMask(["mystore"]));
    const { shown, steps } = stream(replies, chunks("Open https://mystore.sa or mystore now ", 2));
    expect(shown).toBe("Open https://mystore.sa or ••• now ");
    expect(steps.some((step) => step.includes("or mystore") || step.includes("•••.sa"))).toBe(false);
  });

  it("starts again from the provider text after an item update", () => {
    const replies = mask();
    replies.append(owner, "message-1", "", "old text that the update replaces ");
    const updated = replies.complete("message-1", "New text ");
    expect(replies.append(owner, "message-1", updated, `with ${vaultPassword} `)).toBe("New text with [redacted] ");
  });
});

describe("ReplyMask with saved values that have spaces", () => {
  beforeAll(() => {
    replaceSecretValueGroup("reply-mask-spaced-test", [{ values: [cardNumber] }]);
  });

  afterAll(() => {
    replaceSecretValueGroup("reply-mask-spaced-test", []);
  });

  const appValues = [appKey, appPhrase];
  const mask = () => new ReplyMask(() => modelTextMask(appValues));

  it("never shows the first groups of a saved card number", () => {
    const replies = mask();
    const { shown, steps } = stream(replies, chunks(`Card ${cardNumber} is saved, ${after}`, 2));
    expect(steps.some((step) => step.includes("4111"))).toBe(false);
    expect(shown.startsWith("Card [redacted] is saved, ")).toBe(true);
    expect(replies.finish("message-1")?.text).toBe(`Card [redacted] is saved, ${after}`);
  });

  it("never shows the first words of an app value with spaces", () => {
    const replies = mask();
    const { steps } = stream(replies, chunks(`Phrase ${appPhrase} ok ${after}`, 3));
    expect(steps.some((step) => step.includes("blue river"))).toBe(false);
    expect(replies.finish("message-1")?.text).toBe(`Phrase ••• ok ${after}`);
  });

  it("masks a card number that a long reply divides at the settled part", () => {
    const filler = "word ".repeat(300);
    const replies = mask();
    const { steps } = stream(replies, chunks(`${filler}${cardNumber} ${"tail ".repeat(400)}`, 1));
    expect(steps.some((step) => step.includes("4111"))).toBe(false);
    expect(replies.finish("message-1")?.text).toBe(`${filler}[redacted] ${"tail ".repeat(400)}`);
  });

  it("never shows a saved SSH key or one line of it", () => {
    const line = "QyNTUxOQAAACBq9xLm3Vt7Rk2Wc8Yh5Pz0aJfE1uNsTbG4dKoXyQmZ6wAAAJg8Fv1JPBb9";
    const sshKey = [
      "-----BEGIN OPENSSH PRIVATE KEY-----",
      "b3BlbnNzaC1rZXktdjEAAAAABG5vbmUAAAAEbm9uZQAAAAAAAAABAAAAMwAAAAtzc2gtZW",
      line,
      "-----END OPENSSH PRIVATE KEY-----",
    ].join("\n");
    replaceSecretValueGroup("reply-mask-ssh-key", [{ values: [sshKey], allowShort: true }]);
    try {
      for (const reply of [`The file holds:\n${sshKey}\n${after}`, `Line two is\n${line}\n${after}`]) {
        const replies = mask();
        const { steps } = stream(replies, chunks(reply, 5));
        expect(steps.some((step) => step.includes(line.slice(0, 12)))).toBe(false);
        expect(replies.finish("message-1")?.text).not.toContain(line);
        expect(mask().complete("message-2", reply)).not.toContain(line);
      }
    } finally {
      replaceSecretValueGroup("reply-mask-ssh-key", []);
    }
  });

  it("never shows the short last line of a saved SSH key", () => {
    const line = "QyNTUxOQAAACBq9xLm3Vt7Rk2Wc8Yh5Pz0aJfE1uNsTbG4dKoXyQmZ6wAAAJg8Fv1JPBb9";
    const shortLine = "AAAAAXQBAgME";
    const tinyLine = "Bw==";
    const end = "-----END OPENSSH PRIVATE KEY-----";
    const sshKey = ["-----BEGIN OPENSSH PRIVATE KEY-----", line, shortLine, tinyLine, end].join("\n");
    replaceSecretValueGroup("reply-mask-ssh-tail", [{ values: [sshKey], allowShort: true }]);
    try {
      for (const reply of [`Tail:\n${shortLine}\n${tinyLine}\n${end}\n${after}`, `Line ${shortLine} ${after}`]) {
        const replies = mask();
        const { steps } = stream(replies, chunks(reply, 3));
        expect(steps.some((step) => step.includes(shortLine) || step.includes(`${tinyLine}\n`))).toBe(false);
        expect(replies.finish("message-1")?.text).not.toMatch(/AAAAAXQBAgME|Bw==/u);
      }
      expect(mask().complete("message-2", `The hash ends in ${tinyLine} here.`)).toBe(
        `The hash ends in ${tinyLine} here.`,
      );
    } finally {
      replaceSecretValueGroup("reply-mask-ssh-tail", []);
    }
  });
});
