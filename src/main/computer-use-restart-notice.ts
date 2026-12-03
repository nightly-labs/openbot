import type { ComputerUseState } from "@openbot/contracts/ipc";

export interface ComputerUseThread {
  agentId: string;
  threadId: string;
  turnId: string;
}

export interface ComputerUseRestartDriver {
  readonly lastState: ComputerUseState;
  running(): boolean;
  onStateChanged(listener: (state: ComputerUseState) => void): () => void;
}

export interface ComputerUseRestartAgents {
  computerUseThreads(): ComputerUseThread[];
  noteComputerUseRestarted(threads: readonly ComputerUseThread[]): void;
}

export function noteComputerUseRestarts(
  driver: ComputerUseRestartDriver,
  agents: ComputerUseRestartAgents,
): () => void {
  let status = driver.lastState.status;
  let interrupted: ComputerUseThread[] = [];
  let noted = new Set<string>();
  return driver.onStateChanged((state) => {
    if (status === "ready" && state.status === "error" && !driver.running()) {
      const running = agents.computerUseThreads();
      noted = new Set(running.filter((thread) => noted.has(thread.turnId)).map((thread) => thread.turnId));
      interrupted = running.filter((thread) => !noted.has(thread.turnId));
    } else if (state.status === "ready" && interrupted.length > 0) {
      const stillRunning = new Set(agents.computerUseThreads().map((thread) => thread.turnId));
      const current = interrupted.filter((thread) => stillRunning.has(thread.turnId));
      if (current.length > 0) agents.noteComputerUseRestarted(current);
      for (const thread of current) noted.add(thread.turnId);
      interrupted = [];
    } else if (state.status !== "error") interrupted = [];
    status = state.status;
  });
}
