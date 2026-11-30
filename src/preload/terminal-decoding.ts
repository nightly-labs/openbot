// The terminal of a local agent, as main sends it. See `src/main/agent-terminals.ts`.

import {
  isTerminalExit,
  isTerminalOutput,
  isTerminalSnapshot,
  type TerminalExit,
  type TerminalOutput,
  type TerminalSnapshot,
} from "@openbot/contracts/ipc";

export function decodeTerminalSnapshot(value: unknown): TerminalSnapshot {
  if (!isTerminalSnapshot(value)) throw new Error("Invalid terminal snapshot.");
  const { agentId, cwd, data, seq, running } = value;
  return { agentId, cwd, data, seq, running };
}

export function decodeTerminalOutput(value: unknown): TerminalOutput | null {
  if (!isTerminalOutput(value)) return null;
  return { agentId: value.agentId, data: value.data, seq: value.seq };
}

export function decodeTerminalExit(value: unknown): TerminalExit | null {
  if (!isTerminalExit(value)) return null;
  return { agentId: value.agentId, exitCode: value.exitCode };
}
