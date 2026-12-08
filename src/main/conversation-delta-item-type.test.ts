import type { AgentEvent } from "@openbot/contracts/ipc";
import { optionalTeamEvent } from "@openbot/contracts/team-protocol/optional-events";
import {
  decodeTeamProtocolV8BaseCurrentEvent,
  encodeTeamProtocolV8BaseCurrentEvent,
} from "@openbot/contracts/team-protocol/v8-base-adapter";
import { describe, expect, it } from "vitest";

const deltaEvent: Extract<AgentEvent, { type: "conversation-delta" }> = {
  type: "conversation-delta",
  agentId: "agent-1",
  threadId: "thread-1",
  turnId: "turn-1",
  messageId: "turn-1:reasoning",
  delta: "First check the tag.",
  createdAt: "2026-12-07T10:00:00.000Z",
  revision: 4,
  itemType: "commentary",
};

const taskDeltaEvent: Extract<AgentEvent, { type: "agent-task-conversation-delta" }> = {
  type: "agent-task-conversation-delta",
  taskId: "task-1",
  agentId: "agent-1",
  threadId: "thread-1",
  turnId: "turn-1",
  messageId: "turn-1:reasoning",
  delta: "First check the tag.",
  createdAt: "2026-12-07T10:00:00.000Z",
  revision: 4,
  itemType: "commentary",
};

describe("conversation-delta itemType wire compatibility", () => {
  it("sends and decodes itemType when deltaItemType is enabled", () => {
    const encoded = encodeTeamProtocolV8BaseCurrentEvent(deltaEvent, { deltaItemType: true });
    expect(encoded).not.toBeNull();
    const wire = JSON.parse(encoded ?? "");
    expect(wire.itemType).toBe("commentary");
    const decoded = decodeTeamProtocolV8BaseCurrentEvent(wire);
    expect(decoded).toEqual({ kind: "known", event: deltaEvent });
  });

  it("omits itemType for peers without deltaItemType capability", () => {
    const encoded = encodeTeamProtocolV8BaseCurrentEvent(deltaEvent);
    expect(encoded).not.toBeNull();
    const wire = JSON.parse(encoded ?? "");
    expect("itemType" in wire).toBe(false);
    const decoded = decodeTeamProtocolV8BaseCurrentEvent(wire);
    const { itemType: _, ...legacy } = deltaEvent;
    expect(decoded).toEqual({ kind: "known", event: legacy });
  });

  it("keeps itemType on agent-task-conversation-delta only when enabled", () => {
    expect(optionalTeamEvent(taskDeltaEvent, { deltaItemType: true })).toEqual(taskDeltaEvent);
    const { itemType: _, ...legacy } = taskDeltaEvent;
    expect(optionalTeamEvent(taskDeltaEvent)).toEqual(legacy);
  });
});
