import type { OpenBotDesktopApi } from "@openbot/contracts/ipc";

export interface TerminalPort {
  terminal: OpenBotDesktopApi["terminal"];
}

export function terminalPort(): TerminalPort {
  return window.openbot;
}
