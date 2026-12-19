import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { redactSecrets, replaceSecretValueGroup } from "@openbot/logging";
import { z } from "zod";
import { AgentMemories } from "../src/backend/agent/agent-memories";
import { ConversationRuntime } from "../src/backend/agent/conversation-runtime";
import { AgentMemoryStore } from "../src/backend/agent-memory-store";
import { AgentStore } from "../src/backend/agent-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { redactMcpValues } from "../src/backend/mcp-redaction";
import { OpenBotDatabase } from "../src/backend/openbot-database";

const out = resolve(".openbot-build/agent-memory-references");
mkdirSync(out, { recursive: true });
const root = mkdtempSync(join(out, "run-"));
const database = new OpenBotDatabase(root);
const store = new AgentStore(root, join(root, "home"), database);
const rows = new AgentMemoryStore(database);
const conversation = new ConversationRuntime(
  store,
  () => {},
  () => store.list(),
);
const memories = new AgentMemories({
  store,
  conversation,
  emit: () => {},
  emitError: (_, error) => {
    throw error;
  },
});
const page = z.object({
  memories: z.array(z.object({ id: z.string(), text: z.string(), revision: z.number() })),
  nextCursor: z.string().nullable().optional(),
});
const checks: string[] = [];
let callIndex = 0;
const group = "memory-reference-check";

try {
  await runCauseEffect(store.initialize());
  const owner = await runCauseEffect(
    store.createAgent({ name: "Reader", description: "Memory check", avatarSeed: "reader", avatarHue: null }),
  );
  const agentId = owner.id;
  const threadId = store.ensureThreadIdNow(agentId);
  const target = rows.saveAutomatic({ agentId, text: "Tulip fixture privatephrase", sourceTurnId: "seed" });
  assert(target);
  const secret = target.id.slice(0, 8);
  replaceSecretValueGroup(group, [{ values: [secret, "privatephrase"] }]);
  const redact = (value: string) => redactMcpValues(value, [], redactSecrets);
  assert.equal(redact(target.id), "[redacted]");
  function call(turnId: string, tool: string, args: unknown, success = true, running = true, sender = agentId) {
    const response = memories.handleTool(
      { threadId, turnId, callId: String(++callIndex), namespace: "openbot", tool, arguments: args },
      sender,
      redact,
      running,
    );
    assert(response);
    const text = response.contentItems[0]?.text;
    assert(text && !text.includes(secret) && !text.includes("privatephrase"));
    assert.equal(response.success, success, `${turnId} ${tool} ${callIndex}`);
    return JSON.parse(text);
  }
  function lookup(turn: string) {
    const match = page.parse(call(turn, "search_memories", { query: "Tulip" })).memories[0];
    assert(match && match.id !== "[redacted]" && match.text.includes("[redacted]"));
    const listed = page.parse(call(turn, "list_memories", {})).memories.find((entry) => entry.text === match.text);
    assert.deepEqual(listed, match);
    return match;
  }
  const first = lookup("fail");
  const forget = { memoryId: first.id };
  assert.match(call("other", "forget_memory", forget, false).error, /list_memories/);
  assert.match(call("fail", "forget_memory", forget, false, true, "another-owner").error, /list_memories/);
  assert.equal(call("fail", "forget_memory", forget).memoryId, first.id);
  memories.finishTurn("fail", "failed");
  assert(rows.get(agentId, target.id));
  assert.match(call("fail", "forget_memory", forget, false).error, /list_memories/);
  assert.match(call("fail", "forget_memory", forget, false, false).error, /list_memories/);
  checks.push("Search and list agree. Other owners, other turns and late calls cannot use the reference.");

  assert(rows.archive(agentId, target.id));
  const lateSearch = page.parse(call("fail", "search_memories", { query: "Tulip" }, true, false));
  assert.equal(rows.isArchived(agentId, target.id), false);
  assert.equal(lateSearch.memories[0]?.id, "[redacted]");
  assert.equal(lateSearch.memories[0]?.text, "Tulip fixture [redacted]");
  const lateList = page.parse(call("fail", "list_memories", {}, true, false));
  assert.deepEqual(lateList.memories, lateSearch.memories);
  checks.push("After a turn ends, search restores archived memories and both lookups return masked results.");

  const edit = lookup("edit");
  assert.notEqual(edit.id, first.id);
  const selection = { memoryId: edit.id, inclusion: "essential", expectedRevision: edit.revision };
  call("edit", "set_memory_inclusion", { changes: [{ ...selection, expectedRevision: edit.revision + 1 }] }, false);
  call("edit", "set_memory_inclusion", { changes: [selection, { ...selection, memoryId: target.id }] }, false);
  call("edit", "set_memory_inclusion", { changes: [selection] });
  const updated = call("edit", "remember", { memoryId: edit.id, text: "Tulip updated privatephrase" });
  assert.equal(updated.memoryId, edit.id);
  memories.finishTurn("edit", "completed");
  assert.equal(rows.getSelection(agentId, target.id)?.inclusion, "essential");
  assert.equal(rows.get(agentId, target.id)?.text, "Tulip updated privatephrase");
  call("edit", "forget_memory", { memoryId: edit.id }, false);
  checks.push("Edits and selection use stored IDs and reject duplicate and stale revisions.");

  const reset = lookup("reset");
  memories.clearPending();
  call("reset", "forget_memory", { memoryId: reset.id }, false);
  const stale = lookup("stale");
  call("stale", "forget_memory", { memoryId: stale.id });
  const changed = rows.saveAutomatic({
    agentId,
    memoryId: target.id,
    text: "Tulip revised privatephrase",
    sourceTurnId: "concurrent",
  });
  assert(changed);
  memories.finishTurn("stale", "completed");
  assert.equal(rows.get(agentId, target.id)?.text, changed.text);
  checks.push("A change to the memory after staging prevents deletion.");

  const remove = lookup("remove");
  const receipt = call("remove", "forget_memory", { memoryId: remove.id });
  assert.equal(receipt.status, "staged");
  assert.equal(receipt.memoryId, remove.id);
  assert(rows.get(agentId, target.id));
  const changes = memories.finishTurn("remove", "completed").get(agentId);
  assert.equal(changes?.[0]?.memoryId, target.id);
  assert.equal(rows.get(agentId, target.id), null);
  checks.push("Reset clears references. Only completion deletes the selected memory.");

  for (let index = 0; index < 30; index++) rows.createManual(agentId, `Page item ${index}`);
  const original = rows.listPage(agentId);
  const cursor = original.nextCursor;
  assert(cursor);
  const selected = rows.getSelection(agentId, cursor);
  assert(selected);
  rows.setInclusions(
    agentId,
    [{ memoryId: cursor, inclusion: "searchable", expectedRevision: selected.revision }],
    "user",
  );
  replaceSecretValueGroup(group, [{ values: [secret, cursor] }]);
  const listed = page.parse(call("page", "list_memories", {}));
  assert.equal(listed.memories[0]?.id, original.memories[0]?.id);
  assert(listed.nextCursor && listed.nextCursor !== cursor && listed.nextCursor !== "[redacted]");
  assert.equal(listed.memories.at(-1)?.id, listed.nextCursor);
  assert.match(call("page", "forget_memory", { memoryId: listed.nextCursor }, false).error, /user controls/);
  const duplicate = call("page", "remember", { text: listed.memories.at(-1)?.text });
  assert.equal(duplicate.memoryId, listed.nextCursor);
  assert(rows.delete(agentId, cursor));
  const next = page.parse(call("page", "list_memories", { after: listed.nextCursor }));
  assert.deepEqual(
    next.memories.map((item) => item.id),
    rows.listPage(agentId, cursor).memories.map((item) => item.id),
  );
  memories.finishTurn("page", "completed");
  call("page", "list_memories", { after: listed.nextCursor }, false);
  checks.push("Unmasked IDs stay usable. The cursor works after deletion and expires with the turn.");
  writeFileSync(join(out, "report.json"), JSON.stringify({ passed: true, checks }, null, 2));
  for (const check of checks) process.stdout.write(`PASS ${check}\n`);
} finally {
  replaceSecretValueGroup(group, []);
  conversation.dispose();
  database.close();
}
