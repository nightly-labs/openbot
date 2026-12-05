import { type AgentModelChoice, sameAgentModelChoice } from "@openbot/contracts/ipc";
import { guardedDecoder } from "@openbot/contracts/ipc-decoding";
import { AGENT_USAGE_LIMIT_BACKUPS_CAPABILITY } from "@openbot/contracts/team-protocol/agent-usage-limit-backups-v1";
import {
  AGENT_USAGE_LIMIT_CAPABILITY,
  AGENT_USAGE_LIMIT_ROUTES,
  type AgentUsageLimits,
  isAgentUsageLimits,
} from "@openbot/contracts/team-protocol/agent-usage-limit-v1";
import type { TeamApiRequest } from "@openbot/team-client/team-api-requests";
import { createEffect, createMemo, createSignal, onCleanup } from "solid-js";
import type { WebWorkspace } from "./web-client-context";

const decodeUsageLimits = guardedDecoder(isAgentUsageLimits, "agent usage limit response");

const NONE: AgentUsageLimits = { usageLimits: [], usageLimitedModels: [], failedModels: [] };

export function createWebUsageLimits(options: {
  workspace: Pick<WebWorkspace, "state" | "onHostEvent">;
  hostId: string;
  request: () => TeamApiRequest;
}) {
  const { workspace, hostId } = options;
  const [limits, setLimits] = createSignal<AgentUsageLimits>(NONE);
  const [waited, setWaited] = createSignal<Record<string, number | null>>({});
  let reading = false;
  let stale = false;
  let disposed = false;
  const read = async (): Promise<void> => {
    if (reading) {
      stale = true;
      return;
    }
    reading = true;
    try {
      do {
        stale = false;
        const next = workspace.state.capabilities.includes(AGENT_USAGE_LIMIT_CAPABILITY)
          ? await options.request()("POST", AGENT_USAGE_LIMIT_ROUTES.list, decodeUsageLimits, {})
          : NONE;
        if (disposed) break;
        setLimits(next);
        const held = new Set(next.usageLimits.map((limit) => limit.agentId));
        setWaited((current) => Object.fromEntries(Object.entries(current).filter(([agentId]) => held.has(agentId))));
      } while (stale && !disposed);
    } finally {
      reading = false;
    }
  };
  const refresh = () => void read().catch(() => undefined);
  onCleanup(() => {
    disposed = true;
  });
  onCleanup(
    workspace.onHostEvent((event) => {
      if (workspace.state.host?.hostId !== hostId) return;
      if (event.type === "runtime-snapshot") refresh();
    }),
  );
  const offered = createMemo(() =>
    [AGENT_USAGE_LIMIT_CAPABILITY, AGENT_USAGE_LIMIT_BACKUPS_CAPABILITY]
      .map((capability) => workspace.state.capabilities.includes(capability))
      .join(),
  );
  createEffect(offered, refresh);
  return {
    usageLimits: () => Object.fromEntries(limits().usageLimits.map((limit) => [limit.agentId, limit.resetsAt])),
    usageLimited: (choice: AgentModelChoice) =>
      limits().usageLimitedModels.some((limited) => sameAgentModelChoice(limited, choice)),
    providerFailed: (choice: AgentModelChoice) =>
      limits().failedModels.some((failed) => sameAgentModelChoice(failed, choice)),
    backupReady: (agentId: string) =>
      workspace.state.capabilities.includes(AGENT_USAGE_LIMIT_BACKUPS_CAPABILITY) &&
      (limits().usageLimitBackups ?? []).includes(agentId),
    waited,
    wait: (agentId: string, resetsAt: number | null) => setWaited((current) => ({ ...current, [agentId]: resetsAt })),
  };
}
