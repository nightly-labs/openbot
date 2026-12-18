import type { AgentEvent, TeamRealtimeEvent } from "@openbot/contracts/ipc";
import { type PlanLimits, withUsageEvent } from "@openbot/team-client/plan-limits";
import { reconcilePendingRequests } from "@openbot/team-client/runtime-attention";
import { type QueryClient, replaceEqualDeep } from "@tanstack/react-query";
import { decodeMobileBrowserTabs, mobileHttpSignIns } from "@/features/browser/model/browser-tabs";
import { forgetRoutineReads } from "@/features/workspace/model/routine-read-cache";
import type { LiveWorkspaceStore } from "./live-workspace-store";
import { AGENT_SETTINGS_PARTS, type QueryScope, queryKeys, syncedFollowUps } from "./query-keys";
import { applyMobileQueueEvent } from "./queue-cache";
import { applyTaskEvent } from "./task-cache";

export type WorkspaceTeamEvent = AgentEvent | TeamRealtimeEvent;

export function applyBrowserEvent(liveState: LiveWorkspaceStore, serverId: string, event: WorkspaceTeamEvent): void {
  if (event.type === "runtime-snapshot") {
    liveState.update("browserRequests", (current) => {
      const next = replaceEqualDeep(
        current[serverId],
        reconcilePendingRequests(
          current[serverId] ?? [],
          event.snapshot.pendingBrowserTakeovers,
          event.snapshot.attentionComplete,
        ),
      );
      return next === current[serverId] ? current : { ...current, [serverId]: next };
    });
  } else if (event.type === "browser-takeover-requested") {
    liveState.update("browserRequests", (current) => ({
      ...current,
      [serverId]: [
        ...(current[serverId] ?? []).filter((item) => item.requestId !== event.request.requestId),
        event.request,
      ],
    }));
  } else if (event.type === "browser-takeover-resolved") {
    liveState.update("browserRequests", (current) => ({
      ...current,
      [serverId]: (current[serverId] ?? []).filter((item) => item.requestId !== event.requestId),
    }));
  } else if (event.type === "browser-changed") {
    const tabs = decodeMobileBrowserTabs(event.tabs);
    liveState.update("browserTabs", (current) => ({
      ...current,
      [serverId]: { tabs, activeTabId: event.activeTabId },
    }));
  } else if (event.type === "browser-permissions-changed") {
    liveState.update("browserPermissions", (current) => ({ ...current, [serverId]: event.requests }));
  } else if (event.type === "browser-http-sign-in-changed") {
    liveState.update("browserHttpSignIns", (current) => ({ ...current, [serverId]: mobileHttpSignIns(event.tabs) }));
  }
}

export function applyAgentError(liveState: LiveWorkspaceStore, serverId: string, event: WorkspaceTeamEvent): void {
  if (event.type !== "error" || !event.agentId) return;
  const { agentId, message, link, retry } = event;
  liveState.update("agentErrors", (current) => {
    const errors = current[serverId];
    if (link || retry)
      return {
        ...current,
        [serverId]: { ...errors, [agentId]: { message, ...(link ? { link } : {}), ...(retry ? { retry } : {}) } },
      };
    if (!errors?.[agentId]) return current;
    const { [agentId]: _replaced, ...kept } = errors;
    return { ...current, [serverId]: kept };
  });
}

async function refreshAgentUsageLimits(queryClient: QueryClient, scope: QueryScope, serverId: string): Promise<void> {
  const filters = { queryKey: queryKeys.agentUsageLimits(scope, serverId), exact: true };
  const readInProgress = queryClient.isFetching(filters) > 0;
  await queryClient.invalidateQueries(filters, { cancelRefetch: false });
  if (readInProgress) await queryClient.invalidateQueries(filters, { cancelRefetch: false });
}

export function syncEventQueries(
  queryClient: QueryClient,
  scope: QueryScope,
  serverId: string,
  event: WorkspaceTeamEvent,
): void {
  if (event.type === "queue-changed" || event.type === "queue-invalidated") {
    void applyMobileQueueEvent(queryClient, serverId, event);
  }
  if (event.type === "agent-access-changed") {
    void queryClient.resetQueries({ queryKey: queryKeys.assistance(scope, serverId), exact: true });
    void queryClient.resetQueries({ queryKey: queryKeys.followUps(scope, serverId), exact: true });
    void queryClient.resetQueries({ queryKey: queryKeys.followUpServer(scope, serverId), exact: true });
    void queryClient.resetQueries({ queryKey: queryKeys.followUpsReady(scope, serverId) });
  }
  if (event.type === "agents-changed" || event.type === "follow-ups-changed") {
    const assistance = { queryKey: queryKeys.assistance(scope, serverId), exact: true };
    if (!queryClient.getQueryData(assistance.queryKey) && queryClient.isFetching(assistance))
      void queryClient.resetQueries(assistance);
    else void queryClient.invalidateQueries(assistance);
  }
  if (event.type === "follow-ups-changed") {
    const server = { queryKey: queryKeys.followUpServer(scope, serverId), exact: true };
    if (!queryClient.getQueryData(server.queryKey) && queryClient.isFetching(server))
      void queryClient.resetQueries(server);
    else void queryClient.invalidateQueries(server);
    const list = { queryKey: queryKeys.followUps(scope, serverId), exact: true };
    queryClient.setQueriesData(syncedFollowUps(scope, serverId), event.ready);
    if (!queryClient.getQueryData(list.queryKey) && queryClient.isFetching(list)) void queryClient.resetQueries(list);
    else void queryClient.invalidateQueries(list);
    return;
  }
  applyTaskEvent(queryClient, scope, serverId, event);
  if (event.type === "runtime-snapshot") void refreshAgentUsageLimits(queryClient, scope, serverId);
  if (event.type === "agent-voices-changed") {
    queryClient.setQueryData(queryKeys.agentVoices(scope, serverId), event.agents);
    return;
  }
  if (event.type === "usage-changed") {
    queryClient.setQueryData<PlanLimits>(queryKeys.planLimits(scope, serverId), (current) =>
      current ? { ...current, usage: withUsageEvent(current.usage, event.usage) } : current,
    );
    return;
  }
  if (
    event.type === "routines-changed" ||
    event.type === "channel-routines-changed" ||
    (event.type === "turn-completed" && event.origin === "routine")
  ) {
    forgetRoutineReads(serverId);
    void queryClient.invalidateQueries({ queryKey: queryKeys.serverRoutines(scope, serverId) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.routineWebhooks(serverId) });
  }
  if (
    event.type === "channels-changed" ||
    event.type === "channel-memories-changed" ||
    event.type === "channel-routines-changed"
  ) {
    const part =
      event.type === "channel-memories-changed"
        ? "memories"
        : event.type === "channel-routines-changed"
          ? "routines"
          : null;
    void queryClient.invalidateQueries({
      queryKey: part
        ? queryKeys.channelInfo(scope, serverId, event.channelId, part)
        : queryKeys.channelInfo(scope, serverId, event.channelId),
      refetchType: event.type === "channels-changed" ? "none" : "active",
    });
    return;
  }
  if (
    event.type === "memories-changed" ||
    event.type === "routines-changed" ||
    event.type === "skills-changed" ||
    event.type === "turn-completed"
  ) {
    void queryClient.invalidateQueries({ queryKey: queryKeys.agentInfo(scope, serverId, event.agentId) });
  }
  if (event.type === "agent-session-settings-changed") {
    void queryClient.invalidateQueries({
      queryKey: queryKeys.agentInfo(scope, serverId, event.agentId),
      predicate: (query) => query.queryKey.at(-1) === "session-settings",
    });
  }
  if (event.type === "library-folders-changed") {
    void queryClient.invalidateQueries({ queryKey: queryKeys.serverLibraryFolders(scope, serverId) });
  }
  if (event.type === "dashboard-changed") {
    void queryClient.invalidateQueries({ queryKey: queryKeys.serverDashboard(scope, serverId) });
  }
  if (event.type === "custom-widgets-changed") {
    void queryClient.invalidateQueries({ queryKey: queryKeys.customWidgets(scope, serverId) });
  }
  if (event.type === "host-turn-limits-changed") {
    void queryClient.invalidateQueries({ queryKey: queryKeys.serverTurnLimits(scope, serverId) });
    return;
  }
  if (event.type === "usage-credits-changed") {
    void queryClient.invalidateQueries({ queryKey: queryKeys.planLimits(scope, serverId) });
    return;
  }
  if (event.type === "browser-profiles-changed") {
    void queryClient.invalidateQueries({ queryKey: queryKeys.serverBrowserProfiles(scope, serverId) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.serverBrowserProxies(scope, serverId) });
    void queryClient.invalidateQueries({
      queryKey: queryKeys.agentInfo(scope, serverId),
      predicate: (query) => query.queryKey.at(-1) === "browser-profile",
    });
  }
  if (event.type === "status") {
    for (const queryKey of [
      queryKeys.providerStatus(scope, serverId),
      queryKeys.providerModels(scope, serverId),
      queryKeys.providerPromptCache(scope, serverId),
      queryKeys.providerCacheExpiryCompaction(scope, serverId),
      queryKeys.providerBackgroundCompaction(scope, serverId),
      queryKeys.providerPromptSuggestions(scope, serverId),
      queryKeys.providerCompactWindow(scope, serverId),
      queryKeys.agentModels(scope, serverId),
    ])
      void queryClient.invalidateQueries({ queryKey });
    void queryClient.invalidateQueries({ queryKey: queryKeys.providerEnvironment(scope, serverId, "").slice(0, -1) });
  }
  if (event.type === "message-pins-changed") {
    void queryClient.invalidateQueries({ queryKey: queryKeys.messagePins(scope, serverId, event.agentId) });
  }
  if (event.type === "workflows-changed") {
    void queryClient.invalidateQueries({ queryKey: queryKeys.workflowList(scope, serverId) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.workflow(scope, serverId, event.workflowId) });
  }
  if (event.type === "agents-changed") scheduleAgentsChangedQueries(queryClient, scope, serverId);
}

const AGENTS_CHANGED_QUERIES_MS = 250;
const scheduledAgentsChanged = new WeakMap<QueryClient, Set<string>>();

function scheduleAgentsChangedQueries(queryClient: QueryClient, scope: QueryScope, serverId: string): void {
  const scheduled = scheduledAgentsChanged.get(queryClient) ?? new Set<string>();
  scheduledAgentsChanged.set(queryClient, scheduled);
  const id = JSON.stringify([...scope, serverId]);
  if (scheduled.has(id)) return;
  scheduled.add(id);
  setTimeout(() => {
    scheduled.delete(id);
    invalidateAgentsChangedQueries(queryClient, scope, serverId);
  }, AGENTS_CHANGED_QUERIES_MS);
}

export function invalidateAgentsChangedQueries(queryClient: QueryClient, scope: QueryScope, serverId: string): void {
  forgetRoutineReads(serverId);
  void queryClient.invalidateQueries({ queryKey: queryKeys.serverRoutines(scope, serverId) });
  void queryClient.invalidateQueries({ queryKey: queryKeys.routineWebhooks(serverId) });
  void queryClient.invalidateQueries({ queryKey: queryKeys.serverWorkflows(scope, serverId) });
  void queryClient.invalidateQueries({ queryKey: queryKeys.serverRoles(scope, serverId) });
  void queryClient.invalidateQueries({
    queryKey: queryKeys.agentInfo(scope, serverId),
    predicate: (query) => AGENT_SETTINGS_PARTS.includes(String(query.queryKey.at(-1))),
  });
}
