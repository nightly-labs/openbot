import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import { AGENT_HIDDEN_ROUTES } from "@openbot/contracts/team-protocol/agent-hidden-v1";
import { AGENT_NOTIFICATION_LEVELS_ROUTES } from "@openbot/contracts/team-protocol/agent-notification-levels-v1";
import { CHANNEL_ROUTES } from "@openbot/contracts/team-protocol/channels-v1";
import { CRM_ROUTES } from "@openbot/contracts/team-protocol/crm-v1";
import { FOCUS_USE_ROUTES } from "@openbot/contracts/team-protocol/focus-use-v1";
import { SIDEBAR_FOLDERS_ROUTES } from "@openbot/contracts/team-protocol/sidebar-folders-v1";
import { SIDEBAR_PINS_ROUTES } from "@openbot/contracts/team-protocol/sidebar-pins-v1";
import { WORKFLOWS_ROUTES } from "@openbot/contracts/team-protocol/workflows-v1";
import {
  classifySyncWriteScope,
  READ_POSTS,
  type SyncWriteScope,
  WriteBarrierTracker,
} from "@openbot/team-client/sync-write-scope";
import { describe, expect, it } from "vitest";

function deferred(): { promise: Promise<void>; resolve(): void } {
  let resolve = () => {};
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe("classifySyncWriteScope", () => {
  it("never makes a barrier for a read", () => {
    for (const path of READ_POSTS) expect(classifySyncWriteScope("POST", path)).toBeNull();
    expect(classifySyncWriteScope("GET", TEAM_API_ROUTES.agents.all)).toBeNull();
    expect(classifySyncWriteScope("POST", FOCUS_USE_ROUTES.ping)).toBeNull();
  });

  it("maps each write to the scope of the synced data that it changes", () => {
    const cases: [string, SyncWriteScope][] = [
      [WORKFLOWS_ROUTES.create, "workflows"],
      [CRM_ROUTES.apply, "crm"],
      [CHANNEL_ROUTES.command, "channels"],
      [CHANNEL_ROUTES.delete, "channels"],
      [TEAM_API_ROUTES.agent.reactions("agent-1"), "messages"],
      [TEAM_API_ROUTES.agent.conversation("agent-1"), "messages"],
      [TEAM_API_ROUTES.agent.queue("agent-1"), "messages"],
      [TEAM_API_ROUTES.agent.routines("agent-1"), "workspace"],
      [TEAM_API_ROUTES.agents.all, "workspace"],
      [AGENT_HIDDEN_ROUTES.set, "workspace"],
      [SIDEBAR_PINS_ROUTES.set, "workspace"],
      [SIDEBAR_FOLDERS_ROUTES.actions, "workspace"],
      [AGENT_NOTIFICATION_LEVELS_ROUTES.set, "workspace"],
    ];
    for (const [path, scope] of cases) expect([path, classifySyncWriteScope("POST", path)]).toEqual([path, scope]);
  });

  it("ignores the query string and the fragment", () => {
    expect(classifySyncWriteScope("POST", `${CHANNEL_ROUTES.read}?limit=10`)).toBeNull();
    expect(classifySyncWriteScope("DELETE", `${TEAM_API_ROUTES.agent.queue("agent-1")}?item=1#top`)).toBe("messages");
  });
});

describe("WriteBarrierTracker", () => {
  it("waits for one barrier per new write for each reader", async () => {
    const tracker = new WriteBarrierTracker();
    let barriers = 0;
    const barrier = async () => {
      barriers += 1;
    };
    expect(await tracker.settle("messages", "conversation", barrier)).toBe(true);
    expect(barriers).toBe(0);
    tracker.noteWrite("POST", TEAM_API_ROUTES.agent.reactions("agent-1"));
    expect(tracker.pending("messages", "conversation")).toBe(true);
    expect(await tracker.settle("messages", "conversation", barrier)).toBe(true);
    expect(await tracker.settle("messages", "conversation", barrier)).toBe(true);
    expect(barriers).toBe(1);
    expect(await tracker.settle("messages", "queue", barrier)).toBe(true);
    expect(barriers).toBe(2);
    tracker.noteWrite("POST", CHANNEL_ROUTES.read);
    expect(tracker.writes("channels")).toBe(0);
    expect(tracker.pending("messages", "conversation")).toBe(false);
  });

  it("shares one barrier between concurrent reads of one reader", async () => {
    const tracker = new WriteBarrierTracker();
    const gate = deferred();
    let barriers = 0;
    const barrier = () => {
      barriers += 1;
      return gate.promise;
    };
    tracker.noteWrite("POST", WORKFLOWS_ROUTES.create);
    const first = tracker.settle("workflows", "workflows", barrier);
    const second = tracker.settle("workflows", "workflows", barrier);
    gate.resolve();
    expect(await Promise.all([first, second])).toEqual([true, true]);
    expect(barriers).toBe(1);
  });

  it("returns false and stays pending when the barrier fails", async () => {
    const tracker = new WriteBarrierTracker();
    tracker.noteWrite("POST", CRM_ROUTES.apply);
    expect(await tracker.settle("crm", "crm", () => Promise.reject(new Error("closed")))).toBe(false);
    expect(
      await tracker.settle("crm", "crm", () => {
        throw new Error("closed");
      }),
    ).toBe(false);
    expect(tracker.pending("crm", "crm")).toBe(true);
  });

  it("does not mark a reader settled by a barrier that started before clear", async () => {
    const tracker = new WriteBarrierTracker();
    const gate = deferred();
    tracker.noteWrite("POST", WORKFLOWS_ROUTES.create);
    const running = tracker.settle("workflows", "workflows", () => gate.promise);
    tracker.clear();
    gate.resolve();
    expect(await running).toBe(false);
    tracker.noteWrite("POST", WORKFLOWS_ROUTES.create);
    expect(tracker.pending("workflows", "workflows")).toBe(true);
  });
});
