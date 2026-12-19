import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import type { ConversationMessage } from "@openbot/contracts/ipc";
import { createFormat, mobileTranslateFor } from "@openbot/i18n/mobile";
import { chatListView } from "../apps/mobile/src/features/chat/model/chat-list-view";
import { projectChatMessages } from "../apps/mobile/src/features/chat/model/chat-messages";

const previousZone = process.env.TZ;
const output = resolve(import.meta.dirname, "../.openbot-build/mobile-chat-timezone-e2e");
const now = new Date("2026-12-19T12:00:00.000Z");
const inputMessages: ConversationMessage[] = [
  { id: "earlier", author: "user", text: "First", createdAt: "2026-07-01T05:30:00Z", status: "completed" },
  { id: "later", author: "assistant", text: "Second", createdAt: "2026-07-01T06:30:00Z", status: "completed" },
];
const input = {
  messages: projectChatMessages(inputMessages),
  shown: () => true,
  focusMessageId: null,
  focusUnread: false,
  unreadMessageIds: null,
  branchRowId: undefined,
  text: { t: mobileTranslateFor("en"), format: createFormat("en", "en-US") },
  hasOlder: false,
  viewableImage: () => false,
};
const cases: string[] = [];
let passed = false;

try {
  process.env.TZ = "America/Phoenix";
  const phoenixOffset = now.getTimezoneOffset();
  const phoenix = chatListView(input, now);
  assert.equal(phoenix.dayLabels.size, 1);
  assert.strictEqual(chatListView(input, now), phoenix);
  cases.push("Phoenix has one July day group and reuses an unchanged view.");

  process.env.TZ = "America/Denver";
  assert.equal(now.getTimezoneOffset(), phoenixOffset, "The offsets match today.");
  const denver = chatListView(input, now);
  assert.equal(denver.dayLabels.size, 2, "Denver's historical offset splits the messages across midnight.");
  assert.match(denver.dayLabels.get("earlier") ?? "", /Jun 30.*11:30/);
  assert.match(denver.dayLabels.get("later") ?? "", /Jul 1.*12:30/);
  cases.push("A same-offset zone change recalculates historical date groups and times.");

  process.env.TZ = "America/New_York";
  assert.notEqual(now.getTimezoneOffset(), phoenixOffset);
  assert.equal(chatListView(input, now).dayLabels.size, 1);
  cases.push("A different-offset zone change still recomputes markers.");

  process.env.TZ = "America/Phoenix";
  assert.equal(chatListView(input, now).dayLabels.size, 1);
  cases.push("Returning to Phoenix restores a single day group.");
  passed = true;
} finally {
  if (previousZone === undefined) delete process.env.TZ;
  else process.env.TZ = previousZone;
  mkdirSync(output, { recursive: true });
  writeFileSync(resolve(output, "report.json"), `${JSON.stringify({ passed, cases }, null, 2)}\n`);
}
