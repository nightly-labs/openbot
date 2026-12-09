import type { MobileAgent } from "./workspace-types";

type Listener = () => void;

function recordKey(serverId: string, agentId: string): string {
  return `${serverId}\n${agentId}`;
}

export class AgentRecordStore {
  #records = new Map<string, MobileAgent>();
  readonly #listeners = new Map<string, Set<Listener>>();

  get = (serverId: string, agentId: string): MobileAgent | undefined => this.#records.get(recordKey(serverId, agentId));

  subscribe(serverId: string, agentId: string, listener: Listener): () => void {
    const key = recordKey(serverId, agentId);
    let listeners = this.#listeners.get(key);
    if (!listeners) {
      listeners = new Set();
      this.#listeners.set(key, listeners);
    }
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
      if (listeners.size === 0 && this.#listeners.get(key) === listeners) this.#listeners.delete(key);
    };
  }

  replace(agents: readonly MobileAgent[]): void {
    const previous = this.#records;
    const next = new Map<string, MobileAgent>();
    for (const agent of agents) next.set(recordKey(agent.serverId, agent.id), agent);
    this.#records = next;
    const changed: string[] = [];
    for (const [key, agent] of next) if (previous.get(key) !== agent) changed.push(key);
    for (const key of previous.keys()) if (!next.has(key)) changed.push(key);
    for (const key of changed) {
      const listeners = this.#listeners.get(key);
      if (listeners) for (const listener of [...listeners]) listener();
    }
  }
}
