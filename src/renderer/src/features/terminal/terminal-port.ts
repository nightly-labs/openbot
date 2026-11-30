import type { OpenBotDesktopApi } from "@openbot/contracts/ipc";

/** What the terminal pane reaches in main: the agent's shell and the stream of its commands. */
export interface TerminalPort {
  terminal: OpenBotDesktopApi["terminal"];
}

/** Read on each call: tests and stories replace `window.openbot` per case. */
export function terminalPort(): TerminalPort {
  return window.openbot;
}
