import type { AgentEmailSendSettings } from "@openbot/contracts/ipc";
import { createEffect, createSignal } from "solid-js";
import { conversationPort } from "./conversation-port";
import type { AgentEmailSendCalls } from "./conversation-runtime";

export interface AgentEmailSendTarget {
  calls: AgentEmailSendCalls;
  agentId: string;
}

export interface AgentEmailSend {
  settings: () => AgentEmailSendSettings | undefined;
  set: (sendWithoutAsking: boolean) => Promise<void>;
}

export function desktopAgentEmailSendCalls(serverId: string | undefined): AgentEmailSendCalls {
  const api = conversationPort().agent;
  return {
    read: (agentId) => api.getAgentEmailSend(agentId, serverId),
    update: (input) => api.updateAgentEmailSend(input, serverId),
    subscribe: (listener) =>
      api.onScopedEvent((scoped) => {
        if (scoped.serverId === serverId && scoped.event.type === "email-changed") listener();
      }),
  };
}

export function createAgentEmailSend(target: () => AgentEmailSendTarget | undefined): AgentEmailSend {
  const [settings, setSettings] = createSignal<AgentEmailSendSettings | undefined>(undefined);
  let generation = 0;
  createEffect(target, (current) => {
    generation += 1;
    setSettings(undefined);
    if (!current) return;
    const read = () => {
      const request = generation;
      current.calls.read(current.agentId).then(
        (next) => {
          if (request === generation) setSettings(next);
        },
        () => undefined,
      );
    };
    read();
    const stop = current.calls.subscribe(read);
    return () => {
      generation += 1;
      stop();
    };
  });
  return {
    settings,
    async set(sendWithoutAsking) {
      const current = target();
      if (!current) return;
      const request = ++generation;
      const previous = settings();
      if (previous) setSettings({ ...previous, sendWithoutAsking });
      try {
        const saved = await current.calls.update({ agentId: current.agentId, sendWithoutAsking });
        if (request === generation) setSettings(saved);
      } catch (error) {
        if (request === generation) setSettings(previous);
        throw error;
      }
    },
  };
}
