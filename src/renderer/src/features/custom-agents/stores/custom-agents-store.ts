import type {
  CheckCustomAgentInput,
  CustomAgentCheckResult,
  CustomAgentResult,
  CustomAgentSummary,
  CustomAgentUsage,
  CustomProviderRestart,
  SaveCustomAgentInput,
} from "@openbot/contracts/ipc";
import { currentText } from "@openbot/ui/text";
import { createStore } from "solid-js";
import type { CustomAgentsEndpointApi } from "../custom-agents-port";

interface CustomAgentsState {
  agents: CustomAgentSummary[];
  loaded: boolean;
  usage: CustomAgentUsage[];
}

export interface CustomAgentUsageRow {
  id: string;
  name: string;
  text: string;
}

export function createCustomAgentsStore(api: () => CustomAgentsEndpointApi | undefined) {
  const [state, setState] = createStore<CustomAgentsState>({ agents: [], loaded: false, usage: [] });
  let generation = 0;
  let changesStarted = 0;
  let changesRunning = 0;

  function apply(agents: CustomAgentSummary[], from: number): void {
    if (from !== generation) return;
    setState((current) => {
      current.agents = agents;
      current.loaded = true;
    });
  }

  function customAgents(): CustomAgentSummary[] {
    return state.agents;
  }

  function customAgentsLoaded(): boolean {
    return state.loaded;
  }

  async function refreshCustomAgents(): Promise<void> {
    const group = api();
    if (!group) return;
    const from = generation;
    const changesBefore = changesStarted;
    const changeRunning = changesRunning > 0;
    const agents = await group.list();
    if (changeRunning || changesBefore !== changesStarted) return;
    apply(agents, from);
  }

  async function change(run: () => Promise<CustomAgentResult>): Promise<CustomProviderRestart> {
    const from = generation;
    changesStarted += 1;
    changesRunning += 1;
    try {
      const result = await run();
      apply(result.agents, from);
      return result.restart;
    } finally {
      if (from === generation) changesRunning -= 1;
    }
  }

  function resetCustomAgents(): void {
    generation += 1;
    changesStarted = 0;
    changesRunning = 0;
    setState((current) => {
      current.agents = [];
      current.loaded = false;
      current.usage = [];
    });
  }

  function customAgentUsage(): CustomAgentUsageRow[] {
    return state.agents.flatMap((agent) => {
      const answer = agent.usagePrompt ? state.usage.find((usage) => usage.id === agent.id) : undefined;
      return answer ? [{ id: agent.id, name: agent.name, text: answer.text }] : [];
    });
  }

  async function refreshCustomAgentUsage(): Promise<void> {
    const from = generation;
    const usage = await api()?.usage?.();
    if (!usage || from !== generation) return;
    setState((current) => {
      current.usage = usage;
    });
  }

  async function saveCustomAgent(input: SaveCustomAgentInput): Promise<CustomProviderRestart> {
    const group = api();
    if (!group) throw new Error(currentText().t("customProvider.saveUnavailable"));
    return change(() => group.save(input));
  }

  async function deleteCustomAgent(id: string): Promise<CustomProviderRestart> {
    const group = api();
    if (!group) throw new Error(currentText().t("customProvider.removeUnavailable"));
    return change(() => group.delete({ id }));
  }

  async function checkCustomAgent(input: CheckCustomAgentInput): Promise<CustomAgentCheckResult> {
    const check = api()?.check;
    if (!check) throw new Error(currentText().t("customProvider.saveUnavailable"));
    return check(input);
  }

  return {
    customAgents,
    customAgentsLoaded,
    refreshCustomAgents,
    resetCustomAgents,
    customAgentUsage,
    refreshCustomAgentUsage,
    saveCustomAgent,
    deleteCustomAgent,
    checkCustomAgent,
  };
}
