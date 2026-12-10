import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  type AgentSummary,
  type Channel,
  type ChannelTask,
  type ConversationSnapshot,
  ROUTINE_QUIET_ANSWER_ITEM_TYPE,
} from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ChannelImages } from "./channel-images";
import { ChannelService } from "./channel-service";
import type { ChannelAssignment } from "./channel-store";
import { MailboxStore } from "./mailbox-store";
import { OpenBotDatabase } from "./openbot-database";

const AGENT_ID = "agent-1";
const CHANNEL_ID = "channel-1";
const TASK_ID = "task-1";
const ASSIGNMENT_ID = "assignment-1";
const TURN_ID = "turn-1";

function createAgent(): AgentSummary {
  return {
    id: AGENT_ID,
    name: "Routine Owner",
    title: "Routine Owner",
    description: "",
    notifications: true,
    provider: "antigravity",
    model: "gemini-2.5-pro",
    reasoningEffort: "medium",
    threadId: null,
    workspacePath: "/tmp/workspace",
    preview: "",
    updatedAt: "2026-11-29T00:00:00.000Z",
    avatarSeed: AGENT_ID,
    avatarHue: null,
    avatarUrl: null,
  };
}

async function createHarness() {
  const root = mkdtempSync(join(tmpdir(), "openbot-channel-quiet-"));
  const database = new OpenBotDatabase(root);
  await Effect.runPromise(database.initialize());
  const mailbox = new MailboxStore(join(root, "mailbox"), join(root, "shared"), database);
  const images = new ChannelImages(join(root, "channel-images"));
  const quietTurns = new Set<string>();
  const changed = vi.fn();
  const service = new ChannelService(database, mailbox, images, {
    agents: () => [createAgent()],
    generate: () => Effect.die("unused"),
    schedule: () => undefined,
    interrupt: () => Effect.void,
    busy: () => false,
    quietTurn: (turnId) => quietTurns.has(turnId),
    changed,
    error: () => undefined,
  });
  const now = "2026-11-29T00:00:00.000Z";
  const channel: Channel = {
    id: CHANNEL_ID,
    name: "Ops",
    title: "Ops",
    instructions: "",
    leadAgentId: AGENT_ID,
    members: [{ agentId: AGENT_ID }],
    archived: false,
    revision: 0,
    createdAt: now,
  };
  const task: ChannelTask = {
    id: TASK_ID,
    channelId: CHANNEL_ID,
    rootTaskId: TASK_ID,
    parentTaskId: null,
    dependencies: [],
    requestMessageId: "req-1",
    attachmentDraftIds: [],
    instruction: "Check updates.",
    sourceMessageIds: ["req-1"],
    ownerAgentId: AGENT_ID,
    expectedResult: "Report if needed.",
    resources: [],
    state: "running",
    revision: 1,
    assignmentCount: 1,
    error: null,
  };
  service.store.commit("seed-channel", {
    channel,
    messages: [],
    tasks: [],
    assignments: [],
  });
  const threadId = service.store.context(CHANNEL_ID, AGENT_ID).threadId;
  const assignment: ChannelAssignment = {
    id: ASSIGNMENT_ID,
    channelId: CHANNEL_ID,
    taskId: TASK_ID,
    taskRevision: 1,
    agentId: AGENT_ID,
    requestMessageId: "req-1",
    resources: ["host"],
    awaitedTaskIds: [],
    pendingRevision: null,
    pendingOutcome: null,
    throughSequence: 0,
    summaryVersion: 0,
    deliveryId: "delivery-1",
    turnId: TURN_ID,
    state: "running",
  };
  service.store.commit("seed-assignment", {
    channel: service.store.get(CHANNEL_ID),
    messages: [],
    tasks: [task],
    assignments: [assignment],
  });
  return { root, database, service, threadId, quietTurns, changed };
}

function createSnapshot(
  threadId: string,
  messages: ConversationSnapshot["messages"],
  activeTurnId: string | null = TURN_ID,
): ConversationSnapshot {
  return {
    agentId: AGENT_ID,
    threadId,
    activeTurnId,
    revision: 1,
    messages,
  };
}

describe("ChannelService quiet routine turns", () => {
  const roots: string[] = [];
  const dbs: OpenBotDatabase[] = [];

  afterEach(() => {
    for (const db of dbs.splice(0)) db.close();
    for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
  });

  it("does not copy a quiet turn answer or settled routine_quiet_answer into the channel", async () => {
    const { root, database, service, threadId, quietTurns, changed } = await createHarness();
    roots.push(root);
    dbs.push(database);
    quietTurns.add(TURN_ID);

    service.event({
      type: "conversation",
      snapshot: createSnapshot(threadId, [
        {
          id: "msg-1",
          turnId: TURN_ID,
          author: "assistant",
          itemType: "agentMessage",
          text: "No update.",
          createdAt: "2026-11-29T00:00:01.000Z",
          status: "streaming",
        },
      ]),
    });

    service.event({
      type: "conversation",
      snapshot: createSnapshot(
        threadId,
        [
          {
            id: "msg-1",
            turnId: TURN_ID,
            author: "assistant",
            itemType: ROUTINE_QUIET_ANSWER_ITEM_TYPE,
            text: "No update.",
            createdAt: "2026-11-29T00:00:01.000Z",
            status: "completed",
          },
        ],
        null,
      ),
    });

    expect(service.store.messages(CHANNEL_ID)).toEqual([]);
    expect(changed).not.toHaveBeenCalled();
  });

  it("removes a previously captured streamed answer once the turn settles quietly", async () => {
    const { root, database, service, threadId, quietTurns, changed } = await createHarness();
    roots.push(root);
    dbs.push(database);

    service.event({
      type: "conversation",
      snapshot: createSnapshot(threadId, [
        {
          id: "msg-2",
          turnId: TURN_ID,
          author: "assistant",
          itemType: "agentMessage",
          text: "No update.",
          createdAt: "2026-11-29T00:00:01.000Z",
          status: "streaming",
        },
      ]),
    });
    expect(service.store.messages(CHANNEL_ID).map((entry) => entry.id)).toEqual(["msg-2"]);

    quietTurns.add(TURN_ID);
    changed.mockClear();

    service.event({
      type: "conversation",
      snapshot: createSnapshot(
        threadId,
        [
          {
            id: "msg-2",
            turnId: TURN_ID,
            author: "assistant",
            itemType: ROUTINE_QUIET_ANSWER_ITEM_TYPE,
            text: "No update.",
            createdAt: "2026-11-29T00:00:01.000Z",
            status: "completed",
          },
        ],
        null,
      ),
    });

    expect(service.store.messages(CHANNEL_ID)).toEqual([]);
    expect(changed).toHaveBeenCalledTimes(1);
  });
});
