// @vitest-environment node

import { TERMINAL_OUTPUT_LIMIT, TERMINAL_SCROLLBACK_LIMIT } from "@openbot/contracts/ipc";
import { describe, expect, it } from "vitest";
import { decodeTerminalExit, decodeTerminalOutput, decodeTerminalSnapshot } from "./terminal-decoding";

describe("terminal decoding", () => {
  it("keeps only the known snapshot fields and rejects one out of bounds", () => {
    const snapshot = { agentId: "agent-1", cwd: "~/OpenBot", data: "$ ", seq: 3, running: true };
    expect(decodeTerminalSnapshot({ ...snapshot, extra: "x" })).toEqual(snapshot);
    for (const invalid of [
      { ...snapshot, data: "x".repeat(TERMINAL_SCROLLBACK_LIMIT + 1) },
      { ...snapshot, seq: -1 },
      { ...snapshot, seq: 1.5 },
      { ...snapshot, running: "yes" },
      { ...snapshot, cwd: 7 },
      null,
    ]) {
      expect(() => decodeTerminalSnapshot(invalid)).toThrow("Invalid terminal snapshot");
    }
  });

  it("drops an output or exit event that is not valid", () => {
    expect(decodeTerminalOutput({ agentId: "agent-1", data: "ok", seq: 1, extra: true })).toEqual({
      agentId: "agent-1",
      data: "ok",
      seq: 1,
    });
    expect(decodeTerminalOutput({ agentId: "agent-1", data: "x".repeat(TERMINAL_OUTPUT_LIMIT + 1), seq: 1 })).toBe(
      null,
    );
    expect(decodeTerminalOutput({ agentId: "agent-1", data: "ok" })).toBe(null);
    expect(decodeTerminalExit({ agentId: "agent-1", exitCode: 130 })).toEqual({ agentId: "agent-1", exitCode: 130 });
    expect(decodeTerminalExit({ agentId: "agent-1", exitCode: 3_221_225_786 })).toEqual({
      agentId: "agent-1",
      exitCode: 3_221_225_786,
    });
    expect(decodeTerminalExit({ agentId: "agent-1", exitCode: 1.5 })).toBe(null);
  });
});
