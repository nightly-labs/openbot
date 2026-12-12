import type { ClientAgentSummary, ConversationMessage } from "@openbot/contracts/ipc";
import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import {
  AGENTS_SYNC_COLLECTION,
  QUEUE_SYNC_COLLECTION,
  ROUTINES_SYNC_COLLECTION,
  SYNC_SNAPSHOT_KEY,
} from "@openbot/contracts/team-protocol/sync-collections";
import { SYNC_LOG_META_CAPABILITY } from "@openbot/contracts/team-protocol/sync-log-meta-v1";
import { AGENT_MESSAGES_SYNC_LOG, type ConversationPageMeta } from "@openbot/contracts/team-protocol/sync-logs";
import { SYNC_CAPABILITY, type SyncClientMessage, syncName } from "@openbot/contracts/team-protocol/sync-v1";
import { createClientSync } from "@openbot/team-client/client-sync";
import { describe, expect, it } from "vitest";

function message(id: string): ConversationMessage {
  return {
    id,
    turnId: `turn-${id}`,
    author: "assistant",
    source: "assistant",
    text: `hello ${id}`,
    createdAt: "2026-12-01T10:00:00.000Z",
    status: "completed",
  };
}

function meta(agentId: string, revision = 1): ConversationPageMeta {
  return {
    agentId,
    threadId: `thread-${agentId}`,
    activeTurnId: null,
    revision,
    messageCount: 1,
    oldestAt: "2026-12-01T10:00:00.000Z",
    historyExtent: true,
  };
}

function agentSummary(id: string): ClientAgentSummary {
  return {
    id,
    name: id,
    title: id,
    description: "",
    notifications: true,
    avatarSeed: id,
    avatarHue: null,
    avatarUrl: null,
    provider: "codex",
    model: "gpt-5",
    reasoningEffort: "medium",
    threadId: `thread-${id}`,
    workspacePath: `/tmp/${id}`,
    preview: "",
    updatedAt: "2026-12-01T00:00:00.000Z",
  };
}

function createHarness() {
  const sent: SyncClientMessage[] = [];
  const emitted: unknown[] = [];
  const sync = createClientSync({
    capabilities: [SYNC_CAPABILITY, "conversation-pagination", SYNC_LOG_META_CAPABILITY],
    role: "owner",
    focusedAgentId: null,
    focusedChannelId: null,
    send: async (msg) => {
      sent.push(msg);
    },
    emit: (event) => emitted.push(event),
    channelsChanged: () => undefined,
    readsChanged: () => undefined,
  });
  if (!sync) throw new Error("Expected ClientSync to initialize.");
  return { sync, sent, emitted };
}

function syncAgentScope(sync: ReturnType<typeof createHarness>["sync"], agentId: string, revision = 1) {
  const msg = message(`m-${agentId}`);
  sync.receive({
    type: "sync-log-changes",
    log: syncName(AGENT_MESSAGES_SYNC_LOG.name, agentId),
    rows: [{ key: msg.id, order: "0001", value: msg }],
    deletes: [],
    cursor: `c-${agentId}`,
    reset: true,
    olderCursor: null,
    synced: true,
    meta: meta(agentId, revision),
  });
  sync.receive({
    type: "sync-changes",
    collection: syncName(QUEUE_SYNC_COLLECTION.name, agentId),
    upserts: [{ key: SYNC_SNAPSHOT_KEY, version: "1", value: { agentId, deliveries: [] } }],
    deletes: [],
    synced: true,
  });
  sync.receive({
    type: "sync-changes",
    collection: syncName(ROUTINES_SYNC_COLLECTION.name, agentId),
    upserts: [],
    deletes: [],
    synced: true,
  });
}

describe("createClientSync agent scope LRU", () => {
  it("keeps recently focused agents synced so switching back serves immediately with zero re-subscribes", async () => {
    const { sync, sent } = createHarness();
    sync.focus("a1");
    syncAgentScope(sync, "a1", 3);

    sync.focus("a2");
    syncAgentScope(sync, "a2", 5);

    const beforeSwitchBack = sent.length;
    sync.focus("a1");

    expect(sent.slice(beforeSwitchBack)).toEqual([]);
    const page = await sync.conversationPage("a1");
    expect(page?.agentId).toBe("a1");
    expect(page?.revision).toBe(3);
    expect(page?.messages.map((item) => item.id)).toEqual(["m-a1"]);
    expect(sync.queue("a1")).toEqual({ agentId: "a1", deliveries: [] });
    expect(sync.routinesFor(TEAM_API_ROUTES.agent.routines("a1"))).toEqual([]);
  });

  it("evicts the least recently used agent scope after 8 agents", () => {
    const { sync, sent } = createHarness();
    for (let index = 1; index <= 8; index += 1) {
      const id = `a${index}`;
      sync.focus(id);
      syncAgentScope(sync, id);
    }
    sync.focus("a1");
    sent.length = 0;

    sync.focus("a9");

    const unsubscribed = sent
      .filter(
        (item): item is Extract<SyncClientMessage, { type: "sync-unsubscribe" }> => item.type === "sync-unsubscribe",
      )
      .map((item) => item.collection);
    expect(unsubscribed).toContain(syncName(AGENT_MESSAGES_SYNC_LOG.name, "a2"));
    expect(unsubscribed).toContain(syncName(QUEUE_SYNC_COLLECTION.name, "a2"));
    expect(unsubscribed).toContain(syncName(ROUTINES_SYNC_COLLECTION.name, "a2"));
    expect(unsubscribed).not.toContain(syncName(AGENT_MESSAGES_SYNC_LOG.name, "a1"));
  });

  it("releases cached scopes for agents removed from the agents collection", () => {
    const { sync, sent } = createHarness();
    const a1 = agentSummary("a1");
    const a2 = agentSummary("a2");
    sync.receive({
      type: "sync-changes",
      collection: AGENTS_SYNC_COLLECTION.name,
      upserts: [
        { key: a1.id, version: "1", value: a1 },
        { key: a2.id, version: "1", value: a2 },
      ],
      deletes: [],
      synced: true,
    });
    sync.focus("a1");
    syncAgentScope(sync, "a1");
    sync.focus("a2");
    syncAgentScope(sync, "a2");
    sent.length = 0;

    sync.receive({
      type: "sync-changes",
      collection: AGENTS_SYNC_COLLECTION.name,
      upserts: [],
      deletes: ["a1"],
      synced: true,
    });

    const unsubscribed = sent
      .filter(
        (item): item is Extract<SyncClientMessage, { type: "sync-unsubscribe" }> => item.type === "sync-unsubscribe",
      )
      .map((item) => item.collection);
    expect(unsubscribed).toContain(syncName(AGENT_MESSAGES_SYNC_LOG.name, "a1"));
    expect(sync.queue("a1")).toBeNull();
    expect(sync.queue("a2")).toEqual({ agentId: "a2", deliveries: [] });
  });
});
