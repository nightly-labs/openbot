import type { ComputerUseState } from "@openbot/contracts/ipc";

export interface ComputerUseThread {
  agentId: string;
  threadId: string;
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
  return driver.onStateChanged((state) => {
    if (status === "ready" && state.status === "error") interrupted = agents.computerUseThreads();
    else if (state.status === "ready" && interrupted.length > 0) {
      agents.noteComputerUseRestarted(interrupted);
      interrupted = [];
    } else if (state.status !== "error") interrupted = [];
    status = state.status;
  });
}
