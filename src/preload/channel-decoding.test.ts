// @vitest-environment node

import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import { decodeChannel, parseChannelCommand } from "@openbot/contracts/ipc";
import { describe, expect, it } from "vitest";

const CHANNEL = {
  id: "channel-1",
  name: "Prospectacao",
  title: "",
  instructions: "",
  members: [{ agentId: "agent-1" }],
  leadAgentId: "agent-1",
  archived: false,
  revision: 3,
  createdAt: "2026-11-09T00:00:00.000Z",
};

const save = (instructions: string) => ({
  type: "save",
  operationId: "operation-1",
  channelId: "channel-1",
  update: true,
  draft: { name: "Renamed", title: "", instructions, members: [{ agentId: "agent-1" }], leadAgentId: "agent-1" },
});

describe("stored channel instructions over the limit", () => {
  const long = "y".repeat(INPUT_LIMITS.agentDescription + 66);

  it("decodes the channel with its full instructions", () => {
    expect(decodeChannel({ ...CHANNEL, instructions: long }).instructions).toBe(long);
  });

  it("passes a save that sends the stored instructions with the other fields", () => {
    const command = parseChannelCommand(save(long));
    expect(command.type === "save" && command.draft.instructions).toBe(long);
  });

  it("still refuses instructions over the stored bound", () => {
    const tooLong = "y".repeat(INPUT_LIMITS.storedChannelInstructions + 1);
    expect(() => decodeChannel({ ...CHANNEL, instructions: tooLong })).toThrow("Invalid channel response.");
    expect(() => parseChannelCommand(save(tooLong))).toThrow();
  });
});

describe("stored channel lead that is not a member", () => {
  const members = [{ agentId: "agent-1" }, { agentId: "agent-3" }];

  it("reads the lead as the first member", () => {
    expect(decodeChannel({ ...CHANNEL, members, leadAgentId: "agent-2" }).leadAgentId).toBe("agent-1");
  });

  it("reads no lead when the channel has no members", () => {
    expect(decodeChannel({ ...CHANNEL, members: [], leadAgentId: "agent-2" }).leadAgentId).toBeNull();
  });

  it("keeps a lead that is a member", () => {
    expect(decodeChannel({ ...CHANNEL, members, leadAgentId: "agent-3" }).leadAgentId).toBe("agent-3");
  });

  it("still refuses a save with that lead", () => {
    expect(() => parseChannelCommand({ ...save(""), draft: { ...save("").draft, leadAgentId: "agent-2" } })).toThrow();
  });
});

describe("stored channel name and title over the limit", () => {
  const name = `🏭${"x".repeat(INPUT_LIMITS.agentName - 1)}`;
  const title = `${"t".repeat(INPUT_LIMITS.agentTitle - 1)}🏭`;

  it("cuts them to the limit at a code point border", () => {
    const channel = decodeChannel({ ...CHANNEL, name, title });
    expect(channel.name).toBe(name.slice(0, INPUT_LIMITS.agentName));
    expect(channel.title).toBe(title.slice(0, INPUT_LIMITS.agentTitle - 1));
  });

  it("keeps a name and title inside the limit", () => {
    const fits = `🏭${"x".repeat(INPUT_LIMITS.agentName - 2)}`;
    expect(decodeChannel({ ...CHANNEL, name: fits, title: "" }).name).toBe(fits);
  });
});
