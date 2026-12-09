import type { MobileAgent } from "./workspace-types";

type Listener = () => void;

export class AgentRecordStore {
  #records = new Map<string, MobileAgent>();
  readonly #listeners = new Map<string, Set<Listener>>();

  get = (agentId: string): MobileAgent | undefined => this.#records.get(agentId);

  subscribe(agentId: string, listener: Listener): () => void {
    let listeners = this.#listeners.get(agentId);
    if (!listeners) {
      listeners = new Set();
      this.#listeners.set(agentId, listeners);
    }
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
      if (listeners.size === 0 && this.#listeners.get(agentId) === listeners) this.#listeners.delete(agentId);
    };
  }

  replace(agents: readonly MobileAgent[]): void {
    const previous = this.#records;
    const next = new Map<string, MobileAgent>();
    for (const agent of agents) next.set(agent.id, agent);
    this.#records = next;
    const changed: string[] = [];
    for (const [agentId, agent] of next) if (previous.get(agentId) !== agent) changed.push(agentId);
    for (const agentId of previous.keys()) if (!next.has(agentId)) changed.push(agentId);
    for (const agentId of changed) {
      const listeners = this.#listeners.get(agentId);
      if (listeners) for (const listener of [...listeners]) listener();
    }
  }
}
