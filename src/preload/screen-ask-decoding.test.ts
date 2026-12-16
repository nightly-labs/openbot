import { AGENT_DOCK_LIMITS, type ScreenAskSnapshot } from "@openbot/contracts/ipc";
import { describe, expect, it } from "vitest";
import {
  decodeScreenAskReplies,
  decodeScreenAskSnapshot,
  decodeScreenAskStatus,
  decodeScreenAskTarget,
  decodeScreenChat,
} from "./screen-ask-decoding";

const agent = {
  id: "agent-1",
  name: "Ada",
  title: "Researcher",
  description: "",
  avatarSeed: "agent-1",
  avatarHue: null,
  avatarColor: null,
  avatarUrl: null,
};
const snapshot: ScreenAskSnapshot = {
  workspace: { serverId: "local", serverName: "Local", agentId: agent.id, agents: [agent], shortcut: null },
  image: { bgra: new Uint8Array(2 * 3 * 4), width: 2, height: 3 },
  workArea: { x: 0, y: 30, width: 1440, height: 900 },
  cursor: { x: 100, y: 200 },
};
const target = { agentId: agent.id, serverId: "local", messageId: "message-1" };

describe("screen selection bridge", () => {
  it("only exposes bounded image data and valid display coordinates", () => {
    expect(decodeScreenAskSnapshot(snapshot)).toBe(snapshot);
    for (const patch of [
      { image: { bgra: [], width: 0, height: 0 } },
      { image: { ...snapshot.image, bgra: new Uint8Array(2 * 3 * 4 - 1) } },
      { image: { ...snapshot.image, bgra: Array.from(snapshot.image.bgra) } },
      { image: { ...snapshot.image, width: 2.5 } },
      { image: { bgra: new Uint8Array(4), width: 4097, height: 2161 } },
      { draft: "a".repeat(100_001) },
      { draft: 1 },
      { workArea: { ...snapshot.workArea, x: -1 } },
      { workArea: { ...snapshot.workArea, height: 0 } },
      { cursor: { x: NaN, y: 0 } },
      { cursor: { x: 1, y: AGENT_DOCK_LIMITS.inputExtent + 1 } },
    ]) {
      expect(() => decodeScreenAskSnapshot({ ...snapshot, ...patch })).toThrow();
    }
  });

  it("does not accept an invalid agent list or a selection outside that list", () => {
    for (const patch of [
      { agentId: "other" },
      { agents: [{ ...agent, avatarUrl: {} }] },
      { agents: [{ ...agent, mainChat: "yes" }] },
      { shortcut: "true" },
    ]) {
      expect(() => decodeScreenAskSnapshot({ ...snapshot, workspace: { ...snapshot.workspace, ...patch } })).toThrow();
    }
  });

  it("keeps the subscription scoped to a server, an agent, and a message", () => {
    expect(decodeScreenChat(target)).toEqual(target);
    expect(() => decodeScreenChat(null)).toThrow();
    expect(decodeScreenAskTarget(target)).toEqual(target);
    expect(decodeScreenAskTarget(null)).toBeNull();
    for (const patch of [{ agentId: "" }, { serverId: undefined }, { messageId: 1 }]) {
      expect(() => decodeScreenAskTarget({ ...target, ...patch })).toThrow();
    }
    const replies = { ...target, messages: [], state: "idle", wait: "approval" };
    expect(decodeScreenAskReplies(replies)).toEqual(replies);
    for (const patch of [{ state: "other" }, { wait: "other" }, { messages: [null] }, { messageId: "" }]) {
      expect(() => decodeScreenAskReplies({ ...replies, ...patch })).toThrow();
    }
  });

  it("refuses an unknown shortcut status", () => {
    expect(decodeScreenAskStatus("taken")).toBe("taken");
    expect(() => decodeScreenAskStatus("invalid")).toThrow();
  });
});
