import { integerInRange, isBoundedString, isIdentifier } from "./ipc-bounded-values";
import { isBoolean, isDynamicRecord } from "./runtime-values";

/**
 * The terminal of a local agent: a shell in the agent's workspace. It stays on this computer; the
 * Team API does not send it.
 */

/** The most text that main keeps of the shell's output, for a pane that opens again. */
export const TERMINAL_SCROLLBACK_LIMIT = 512 * 1024;
/** The most text of one keystroke or paste. */
export const TERMINAL_INPUT_LIMIT = 64 * 1024;
/** The most text of one output event. */
export const TERMINAL_OUTPUT_LIMIT = 256 * 1024;
const COLUMNS_LIMIT = 1_000;
const ROWS_LIMIT = 500;
const PATH_LIMIT = 4_096;

export interface TerminalSize {
  cols: number;
  rows: number;
}

export interface TerminalOpenInput extends TerminalSize {
  agentId: string;
}

export interface TerminalWriteInput {
  agentId: string;
  data: string;
}

export interface TerminalResizeInput extends TerminalSize {
  agentId: string;
}

export interface TerminalSnapshot {
  agentId: string;
  /** The folder that the shell started in, with `~` for the home folder. */
  cwd: string;
  /** The end of the shell's output, at most `TERMINAL_SCROLLBACK_LIMIT` characters. */
  data: string;
  /** The number of the last output event that `data` contains. A later event has a larger number. */
  seq: number;
  /** False after the shell exited. `open` starts a new one. */
  running: boolean;
}

export interface TerminalOutput {
  agentId: string;
  data: string;
  seq: number;
}

export interface TerminalExit {
  agentId: string;
  exitCode: number;
}

function isSize(value: { cols?: unknown; rows?: unknown }): boolean {
  return integerInRange(value.cols, 2, COLUMNS_LIMIT) && integerInRange(value.rows, 1, ROWS_LIMIT);
}

export function isTerminalOpenInput(value: unknown): value is TerminalOpenInput {
  return isDynamicRecord(value) && isIdentifier(value.agentId) && isSize(value);
}

export function isTerminalResizeInput(value: unknown): value is TerminalResizeInput {
  return isTerminalOpenInput(value);
}

export function isTerminalWriteInput(value: unknown): value is TerminalWriteInput {
  return isDynamicRecord(value) && isIdentifier(value.agentId) && isBoundedString(value.data, TERMINAL_INPUT_LIMIT);
}

function isSeq(value: unknown): value is number {
  return integerInRange(value, 0, Number.MAX_SAFE_INTEGER);
}

export function isTerminalSnapshot(value: unknown): value is TerminalSnapshot {
  return (
    isDynamicRecord(value) &&
    isIdentifier(value.agentId) &&
    isBoundedString(value.cwd, PATH_LIMIT) &&
    isBoundedString(value.data, TERMINAL_SCROLLBACK_LIMIT) &&
    isSeq(value.seq) &&
    isBoolean(value.running)
  );
}

export function isTerminalOutput(value: unknown): value is TerminalOutput {
  return (
    isDynamicRecord(value) &&
    isIdentifier(value.agentId) &&
    isBoundedString(value.data, TERMINAL_OUTPUT_LIMIT) &&
    isSeq(value.seq)
  );
}

export function isTerminalExit(value: unknown): value is TerminalExit {
  return isDynamicRecord(value) && isIdentifier(value.agentId) && integerInRange(value.exitCode, -1_000, 1_000);
}
