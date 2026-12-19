import { AGENT_MEMORY_CONTEXT_BUDGET_BYTES } from "@openbot/contracts/agent-memory-context";
import { redactSecrets, replaceSecretValueGroup } from "@openbot/logging";
import { afterEach, expect, it } from "vitest";
import type { AgentMemoryListPage } from "../agent-memory-store";
import { redactMcpValues } from "../mcp-redaction";
import { MemoryToolReferences } from "./memory-tool-references";

const group = "memory-tool-redaction";
const id = "12345678-9abc-4abc-8def-123456789abc";
const memory: AgentMemoryListPage["memories"][number] = {
  id,
  agentId: "owner",
  text: "Sample privatephrase",
  origin: "automatic",
  sourceTurnId: null,
  createdAt: "2026-12-19T00:00:00.000Z",
  updatedAt: "2026-12-19T00:00:00.000Z",
  inclusion: "searchable",
  userControlled: false,
  revision: 1,
};

afterEach(() => replaceSecretValueGroup(group, []));

it("keeps memory text masked and issues a different reference if a saved value masks the first one", () => {
  const references = new MemoryToolReferences();
  const redact = (value: string) => redactMcpValues(value, ["9abc"], redactSecrets);
  replaceSecretValueGroup(group, [{ values: ["privatephrase"] }]);
  const first = references.show("turn", "owner", id, redact);
  expect(first).not.toBe(id);
  replaceSecretValueGroup(group, [{ values: ["privatephrase", first] }]);
  const page = { memories: [{ ...memory }], hasMore: true, nextCursor: id };
  const result = references.recall("turn", "owner", page, redact);
  const text = result.response.contentItems[0]?.text ?? "";
  expect(text).not.toContain(first);
  expect(text).not.toContain("9abc");
  expect(text).not.toContain("privatephrase");
  const shown = JSON.parse(text);
  expect(shown.memories[0].text).toBe("Sample [redacted]");
  expect(shown.memories[0].id).toBe(shown.nextCursor);
  expect(references.resolve("turn", "owner", shown.nextCursor)).toBe(id);
});

it("keeps the cursor usable when masking expands the last memory past the byte limit", () => {
  const references = new MemoryToolReferences();
  replaceSecretValueGroup(group, [{ values: ["9abc", "xyz"], allowShort: true }]);
  const entries = Array.from({ length: 10 }, (_, i) => ({
    ...memory,
    id: id.slice(0, -1) + i,
    text: "xyz ".repeat(100),
  }));
  const page = { memories: entries.map((entry) => ({ ...entry })), hasMore: false, nextCursor: null };
  expect(Buffer.byteLength(JSON.stringify(page))).toBeLessThan(AGENT_MEMORY_CONTEXT_BUDGET_BYTES);
  const result = references.recall("turn", "owner", page, redactSecrets);
  const text = result.response.contentItems[0]?.text ?? "";
  expect(Buffer.byteLength(text)).toBeLessThanOrEqual(AGENT_MEMORY_CONTEXT_BUDGET_BYTES);
  const shown = JSON.parse(text);
  expect(shown.hasMore).toBe(true);
  expect(shown.nextCursor).toBe(shown.memories.at(-1).id);
  expect(references.resolve("turn", "owner", shown.nextCursor)).toBe(entries[result.count - 1]?.id);
});
