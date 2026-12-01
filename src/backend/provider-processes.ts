import { type AgentProviderId, isAgentProvider } from "@openbot/contracts/agent-providers";
import type { RunningProcess } from "./process-launch";

const processes = new Map<number, AgentProviderId>();

export function registerProviderProcess(child: RunningProcess, provider: string): void {
  const pid = child.pid;
  if (pid === undefined) return;
  processes.set(pid, isAgentProvider(provider) ? provider : "acp");
  child.once("exit", () => {
    processes.delete(pid);
  });
}

export function providerProcessIds(): ReadonlyMap<number, AgentProviderId> {
  return processes;
}
