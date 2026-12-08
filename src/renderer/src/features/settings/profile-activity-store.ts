import {
  analyticsRange,
  type ClientAgentSummary,
  type HostAnalytics,
  LOCAL_SERVER_ID,
  type ServerSummary,
} from "@openbot/contracts/ipc";
import type { ProfileActivityPhase } from "@openbot/ui/features/settings/ProfileActivity";
import type { ProfileActivityState } from "@openbot/ui/features/settings/SettingsProfileTab";
import { errorReference } from "@openbot/user-errors";
import { createEffect, createStore, untrack } from "solid-js";
import { createBackgroundRefresh } from "../usage/background-refresh";
import { type UsagePort, usagePort } from "../usage/usage-port";

const PROFILE_DAYS = 365;

export function createProfileActivityStore(
  isActive: () => boolean,
  server: () => ServerSummary | undefined,
  createShareImage: NonNullable<ProfileActivityState["onCreateShareImage"]>,
  port: () => UsagePort = usagePort,
): ProfileActivityState {
  const [state, setState] = createStore<{
    phase: ProfileActivityPhase;
    serverId: string | null;
    report: HostAnalytics | null;
    agents: ClientAgentSummary[];
    errorReference: string | null;
  }>({ phase: "loading", serverId: null, report: null, agents: [], errorReference: null });
  let generation = 0;
  const serverId = () => server()?.id ?? LOCAL_SERVER_ID;

  async function load(): Promise<void> {
    const request = ++generation;
    const target = untrack(serverId);
    const background = untrack(() => state.report !== null && state.serverId === target);
    if (!background)
      setState((draft) => {
        draft.phase = "loading";
        draft.errorReference = null;
        if (draft.serverId !== target) {
          draft.serverId = target;
          draft.report = null;
          draft.agents = [];
        }
      });
    const { startDate, endDate, timeZone } = analyticsRange("profile", PROFILE_DAYS);
    try {
      const [report, agents] = await Promise.all([
        port().agent.getHostAnalytics({ startDate, endDate, timeZone }, target),
        port().agent.listAgents(target),
      ]);
      if (request !== generation) return;
      setState((draft) => {
        draft.report = report;
        draft.agents = agents;
        draft.phase = report ? "ready" : "unsupported";
      });
    } catch (error) {
      if (request !== generation || background) return;
      setState((draft) => {
        draft.phase = "error";
        draft.errorReference = errorReference(error);
      });
    }
  }

  createEffect(
    () => (isActive() ? serverId() : null),
    (target) => {
      if (target === null) {
        generation++;
        return;
      }
      void load();
      const refresh = createBackgroundRefresh(load);
      const unsubscribe = port().agent.onScopedEvent(({ serverId: eventServerId, event }) => {
        if (eventServerId === target && event.type === "turn-completed") refresh.request();
      });
      const reconnect = port().servers.onEvent((servers) => {
        if (servers.some((item) => item.id === target && item.state === "online")) void load();
      });
      return () => {
        refresh.dispose();
        unsubscribe();
        reconnect();
      };
    },
  );

  return {
    get phase() {
      return state.phase;
    },
    get report() {
      return state.report;
    },
    get agents() {
      return state.agents;
    },
    get errorReference() {
      return state.errorReference;
    },
    get serverName() {
      const current = server();
      return current && current.kind !== "local" ? current.name : null;
    },
    onRetry: () => void load(),
    onCreateShareImage: createShareImage,
  };
}
