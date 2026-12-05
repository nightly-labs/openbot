import { registerPublicValues, registerSecretValue, replaceSecretValueGroup } from "@openbot/logging";
import { describe, expect, it } from "vitest";
import { redactMcpRecord } from "./mcp-redaction";
import { KeptSafeItems, redactionKey } from "./pi-kept-safe-items";

const toolResult = (text: string) => ({
  id: "call_1",
  type: "dynamicToolCall",
  status: "completed",
  contentItems: [{ type: "inputText", text }],
});

type ToolResult = ReturnType<typeof toolResult>;

function savedText(kept: KeptSafeItems<ToolResult, unknown>, item: ToolResult, values: readonly string[]): string {
  const safe = kept.take(item, redactionKey(values)) ?? redactMcpRecord(item, values);
  return JSON.stringify(safe);
}

describe("kept safe tool results", () => {
  it("reuses the scan of a tool result while the secrets stay the same", () => {
    const kept = new KeptSafeItems<ToolResult, unknown>();
    const item = toolResult("rows: 1, 2, 3");
    const marker = { reused: true };
    kept.keep(item, redactionKey([]), marker);
    expect(kept.take(item, redactionKey([]))).toBe(marker);
    expect(kept.take(item, redactionKey([]))).toBeUndefined();
  });

  it("masks a secret that is saved after the tool result arrived", () => {
    const secret = "late-saved-vault-value-7d1f";
    const kept = new KeptSafeItems<ToolResult, unknown>();
    const item = toolResult(`database dump ${secret} end`);
    const arrival = redactMcpRecord(item, []);
    expect(JSON.stringify(arrival)).toContain(secret);
    kept.keep(item, redactionKey([]), arrival);

    registerSecretValue(secret);

    const saved = savedText(kept, item, []);
    expect(saved).not.toContain(secret);
    expect(saved).toContain("[redacted]");
  });

  it("masks a provider secret value that is added after the tool result arrived", () => {
    const secret = "mcp-header-value-91c2";
    const kept = new KeptSafeItems<ToolResult, unknown>();
    const item = toolResult(`header ${secret}`);
    kept.keep(item, redactionKey([]), redactMcpRecord(item, []));

    const saved = savedText(kept, item, [secret]);
    expect(saved).not.toContain(secret);
  });

  it("keeps the scan when the same secrets are saved again", () => {
    registerSecretValue("repeat-saved-value-55aa");
    const kept = new KeptSafeItems<ToolResult, unknown>();
    const item = toolResult("plain rows");
    const marker = { reused: true };
    kept.keep(item, redactionKey([]), marker);

    replaceSecretValueGroup("smoke", [{ values: ["group-value-77bb"] }]);
    const afterGroup = redactionKey([]);
    replaceSecretValueGroup("smoke", [{ values: ["group-value-77bb"] }]);
    registerSecretValue("repeat-saved-value-55aa");

    expect(redactionKey([])).toBe(afterGroup);
    kept.keep(item, afterGroup, marker);
    expect(kept.take(item, redactionKey([]))).toBe(marker);
  });

  it("scans again when a public value changes the redaction state", () => {
    const kept = new KeptSafeItems<ToolResult, unknown>();
    const item = toolResult("plain rows");
    const before = redactionKey([]);
    kept.keep(item, before, { stale: true });

    registerPublicValues(["public-example-value-0042"]);

    expect(redactionKey([])).not.toBe(before);
    expect(kept.take(item, redactionKey([]))).toBeUndefined();
  });
});
