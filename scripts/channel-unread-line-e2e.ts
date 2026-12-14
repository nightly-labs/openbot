import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  type AgentSummary,
  type ChannelMessage,
  MCP_SIGN_IN_ITEM_TYPE_PREFIX,
  MODEL_SWITCH_ITEM_TYPES,
} from "@openbot/contracts/ipc";
import { firstUnreadChannelMessageId as phoneFirstUnread } from "../apps/mobile/src/features/channels/model/channel-unread";
import { ChannelStore } from "../src/backend/channel-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { firstUnreadChannelMessageId } from "../src/renderer/src/features/channels/channel-unread-line";

const READER_ID = "reader";
const REPORT_DIR = resolve(".openbot-build/channel-unread-line");

const agent: AgentSummary = {
  id: "chief",
  provider: "codex",
  name: "Chief",
  title: "Coordinator",
  description: "",
  notifications: true,
  model: "gpt-5.6-luna",
  reasoningEffort: "medium",
  threadId: "openbot-thread-chief",
  workspacePath: "/tmp/openbot-chief",
  preview: "",
  updatedAt: "2026-12-10T10:00:00.000Z",
  avatarSeed: "chief",
  avatarHue: null,
  avatarUrl: null,
};

interface Row {
  id: string;
  text: string;
  itemType?: string;
  system?: boolean;
  fromReader?: boolean;
}

function channelEntry(channelId: string, row: Row): ChannelMessage {
  const author = row.fromReader
    ? { kind: "member" as const, id: READER_ID, name: "Reader" }
    : { kind: "agent" as const, id: agent.id, name: agent.name };
  return {
    id: row.id,
    channelId,
    taskId: null,
    author,
    sequence: 0,
    superseded: false,
    message: {
      id: row.id,
      text: row.text,
      author: row.fromReader ? "user" : row.system ? "system" : "assistant",
      createdAt: new Date().toISOString(),
      status: "completed",
      ...(row.system ? { source: "system" as const } : {}),
      ...(row.itemType ? { itemType: row.itemType } : {}),
    },
  };
}

function hasShownContent(entry: ChannelMessage): boolean {
  return Boolean(entry.message.text.trim() || entry.message.attachments?.length || entry.message.questionPrompt);
}

async function openChannel(name: string, readRows: Row[], newRows: Row[]) {
  const root = await mkdtemp(join(tmpdir(), "openbot-channel-unread-line-"));
  const database = new OpenBotDatabase(root);
  try {
    await runCauseEffect(database.initialize());
    database.replaceAgents("agents-import", [agent], "agents.imported");
    const channels = new ChannelStore(database);
    const created = channels.create(`channel-${name}`, {
      name,
      title: name,
      instructions: "",
      members: [{ agentId: agent.id }],
      leadAgentId: agent.id,
    });
    channels.commit(`create-${name}`, { channel: created, messages: [], tasks: [], assignments: [] });
    const channelId = created.id;
    channels.update(channels.get(channelId), { messages: readRows.map((row) => channelEntry(channelId, row)) });
    channels.markRead(channelId, READER_ID, channels.page(channelId).messages.at(-1)?.sequence ?? 0, `read-${name}`);
    channels.update(channels.get(channelId), { messages: newRows.map((row) => channelEntry(channelId, row)) });
    const unreadCount = channels.list(READER_ID).find((summary) => summary.id === channelId)?.unreadCount ?? 0;
    const entries = channels.page(channelId).messages;
    const shownIds = new Set(entries.filter(hasShownContent).map((entry) => entry.id));
    return {
      name,
      unreadCount,
      desktopLine: firstUnreadChannelMessageId(entries, shownIds, unreadCount, (memberId) => memberId === READER_ID),
      phoneLine: phoneFirstUnread(entries, unreadCount, READER_ID),
    };
  } finally {
    database.close();
    await rm(root, { recursive: true, force: true });
  }
}

const readRows: Row[] = [
  { id: "read-1", text: "First old reply" },
  { id: "read-2", text: "Second old reply" },
  { id: "read-3", text: "Third old reply" },
];

const results = [
  await openChannel("status-notes", readRows, [
    { id: "new-1", text: "First new reply" },
    { id: "model-switch", text: "Switched model", itemType: MODEL_SWITCH_ITEM_TYPES["usage-limit"], system: true },
    { id: "new-2", text: "Second new reply" },
    { id: "mcp-sign-in", text: "Sign in", itemType: `${MCP_SIGN_IN_ITEM_TYPE_PREFIX}server`, system: true },
    { id: "new-3", text: "Third new reply" },
  ]),
  await openChannel("empty-first-row", readRows, [
    { id: "empty", text: "" },
    { id: "new-1", text: "First new reply" },
    { id: "own", text: "My message", fromReader: true },
    { id: "new-2", text: "Second new reply" },
  ]),
];

const [statusNotes, emptyFirstRow] = results;
assert.ok(statusNotes && emptyFirstRow);
assert.equal(statusNotes.unreadCount, 4);
assert.equal(statusNotes.desktopLine, "new-1");
assert.equal(statusNotes.phoneLine, "new-1");
assert.equal(emptyFirstRow.unreadCount, 3);
assert.equal(emptyFirstRow.desktopLine, "new-1");

mkdirSync(REPORT_DIR, { recursive: true });
const report = { passed: true, results };
writeFileSync(join(REPORT_DIR, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`${JSON.stringify(report)}\n`);
