import type { ComputerUseState } from "@openbot/contracts/ipc";

export interface ComputerUseThread {
  agentId: string;
  threadId: string;
  turnId: string;
}

export interface ComputerUseRestartDriver {
  readonly lastState: ComputerUseState;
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
    if (status === "ready" && state.status === "error") {
      const running = agents.computerUseThreads();
      noted = new Set(running.filter((thread) => noted.has(thread.turnId)).map((thread) => thread.turnId));
      interrupted = running.filter((thread) => !noted.has(thread.turnId));
    } else if (state.status === "ready" && interrupted.length > 0) {
      agents.noteComputerUseRestarted(interrupted);
      for (const thread of interrupted) noted.add(thread.turnId);
      interrupted = [];
    } else if (state.status !== "error") interrupted = [];
    status = state.status;
  });
}
