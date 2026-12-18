import { defaultFollowUpPreferences, type FollowUpPreferences } from "@openbot/contracts/follow-up-preferences";
import type {
  FollowUpChange,
  FollowUpInclusion,
  FollowUpSnapshot,
} from "@openbot/contracts/team-protocol/follow-ups-v1";
import type { FollowUpGroup } from "@openbot/team-client/follow-ups";
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { useMobileSession, useQueryScope } from "@/features/auth/context/mobile-session-context";
import {
  useMobileWorkspaceActions,
  useMobileWorkspaceSelector,
} from "@/features/workspace/context/mobile-workspace-context";
import { queryKeys, syncedFollowUps } from "@/features/workspace/model/query-keys";
import { serverRowState } from "@/features/workspace/model/server-row-state";
import { useSaveFailure } from "@/shared/lib/save-failure";
import { useText } from "@/shared/lib/text";

export function useFollowUpServers() {
  return useMobileWorkspaceSelector(
    (current) =>
      current.servers.flatMap((server) => {
        const state = serverRowState(current, server.id, (checks) => checks.canUseFollowUps(server.id));
        return state === "hidden"
          ? []
          : [{ id: server.id, name: server.name, online: state === "enabled" && server.state === "online", server }];
      }),
    (before, after) =>
      before.length === after.length &&
      before.every((entry, i) => entry.server === after[i]?.server && entry.online === after[i]?.online),
  );
}

function useFollowUpSync(servers: ReturnType<typeof useFollowUpServers>) {
  const { session } = useMobileSession();
  const scope = useQueryScope();
  const { followUpStatus } = useMobileWorkspaceActions();
  const personal =
    session?.user.followUpPreferences ?? defaultFollowUpPreferences(Intl.DateTimeFormat().resolvedOptions().timeZone);
  const online = servers.filter((server) => server.online);
  const pending = useQueries({
    queries: online.map((server) => ({
      queryKey: [...queryKeys.followUpsReady(scope, server.id), personal.revision],
      queryFn: () => followUpStatus(server.id, personal),
      enabled: !!session,
      staleTime: Infinity,
      gcTime: 0,
      retry: 1,
    })),
  });
  return (id: string) => pending[online.findIndex((server) => server.id === id)];
}

export function FollowUpSync() {
  useFollowUpSync(useFollowUpServers());
  return null;
}

export function useFollowUpActions() {
  const { t, errorMessage } = useText();
  const scope = useQueryScope();
  const client = useQueryClient();
  const { followUpServer, followUps } = useMobileWorkspaceActions();
  const { session, updateProfile, refreshProfile } = useMobileSession();
  const { failure, fail, clear } = useSaveFailure();
  const [pending, setPending] = useState(false);
  const lock = useRef(false);
  async function write(run: () => Promise<boolean>) {
    if (lock.current) return false;
    lock.current = true;
    setPending(true);
    clear();
    try {
      return await run();
    } catch (error) {
      fail(error, errorMessage(error, t("error.agent.followUpsChange")));
      return false;
    } finally {
      lock.current = false;
      setPending(false);
    }
  }
  function include(serverId: string, choice: FollowUpInclusion) {
    return write(async () => {
      const queryKey = queryKeys.followUpServer(scope, serverId);
      const before = client.getQueryData(queryKey);
      const status = await followUpServer(serverId, choice).catch((error: unknown) => {
        void client.invalidateQueries({ queryKey, exact: true });
        throw error;
      });
      void client.invalidateQueries({ queryKey: queryKeys.followUps(scope, serverId), exact: true });
      void client.invalidateQueries({ queryKey: queryKeys.followUpsReady(scope, serverId) });
      if (!client.getQueryState(queryKey)) return true;
      if (!before || client.getQueryData(queryKey) !== before) {
        await client.invalidateQueries({ queryKey, exact: true });
        return true;
      }
      await client.cancelQueries({ queryKey, exact: true });
      if (client.getQueryData(queryKey) === before) client.setQueryData(queryKey, status);
      return true;
    });
  }
  function change(serverId: string, command: FollowUpChange) {
    return write(async () => {
      const queryKey = queryKeys.followUps(scope, serverId);
      const before = client.getQueryData(queryKey);
      const result = await followUps(serverId, command).catch((error: unknown) => {
        void client.invalidateQueries({ queryKey, exact: true });
        throw error;
      });
      void client.invalidateQueries({ queryKey: queryKeys.followUpServer(scope, serverId), exact: true });
      if (!client.getQueryState(queryKey)) return true;
      if (!before || client.getQueryData(queryKey) !== before) {
        await client.invalidateQueries({ queryKey, exact: true });
        return true;
      }
      await client.cancelQueries({ queryKey, exact: true });
      if (client.getQueryData(queryKey) !== before) return true;
      client.setQueryData(queryKey, result);
      client.setQueriesData(syncedFollowUps(scope, serverId), result.settings.enabled && result.today.length > 0);
      return true;
    });
  }
  function save(preferences: FollowUpPreferences) {
    return write(async () => {
      try {
        const result = await updateProfile({ followUpPreferences: preferences });
        if (!result.user.followUpPreferences || result.user.id !== session?.user.id)
          throw new Error(t("error.agent.followUpsChange"));
        return true;
      } catch (error) {
        await refreshProfile().catch(() => undefined);
        throw error;
      }
    });
  }
  const preferences =
    session?.user.followUpPreferences ?? defaultFollowUpPreferences(Intl.DateTimeFormat().resolvedOptions().timeZone);
  return { change, include, save, pending, failure, preferences, clear };
}

export function useFollowUpSelection() {
  const scope = useQueryScope();
  const { followUpServer } = useMobileWorkspaceActions();
  const servers = useFollowUpServers();
  const syncFor = useFollowUpSync(servers);
  const queries = useQueries({
    queries: servers.map(({ id, online }) => ({
      queryKey: queryKeys.followUpServer(scope, id),
      queryFn: () => followUpServer(id, null),
      enabled: online,
      retry: false,
      gcTime: 0,
    })),
  });
  return servers.map((entry, index) => {
    const query = queries[index];
    const sync = syncFor(entry.id);
    const syncFailed = !!sync?.isError;
    return {
      ...entry,
      status: entry.online && query?.isSuccess && !syncFailed ? query.data : null,
      failed: entry.online && (!!query?.isError || syncFailed),
      syncFailed,
      retry: () => {
        if (syncFailed) void sync?.refetch();
        if (query?.isError) void query.refetch();
      },
    };
  });
}

export function usePersonalFollowUps() {
  const servers = useFollowUpServers();
  const scope = useQueryScope();
  const actions = useFollowUpActions();
  const { followUps } = useMobileWorkspaceActions();
  const online = servers.filter((server) => server.online);
  const queries = useQueries({
    queries: online.map((server) => ({
      queryKey: queryKeys.followUps(scope, server.id),
      queryFn: () => followUps(server.id),
      retry: false,
      gcTime: 0,
    })),
  });
  const groups: FollowUpGroup[] = servers.map((server) => {
    const query = queries[online.findIndex((current) => current.id === server.id)];
    return { ...server, snapshot: query?.isSuccess ? query.data : null, failed: query?.isError ?? false };
  });
  const retry = () => {
    for (const query of queries) if (query.isError) void query.refetch();
  };
  return { ...actions, groups, retry };
}

export function useFollowUps(serverId: string) {
  const scope = useQueryScope();
  const { followUps } = useMobileWorkspaceActions();
  const { pending, failure, change, clear } = useFollowUpActions();
  const server = useFollowUpServers().find((entry) => entry.id === serverId);
  const query = useQuery({
    queryKey: queryKeys.followUps(scope, serverId),
    queryFn: () => followUps(serverId),
    enabled: !!server?.online,
    retry: false,
    gcTime: 0,
  });
  return {
    query,
    change: (command: FollowUpChange) => change(serverId, command),
    pending,
    failure,
    clear,
    agents: query.data?.agents ?? [],
    supported: !!server,
    online: !!server?.online,
    serverId,
    serverName: server?.name ?? "",
  };
}

export type FollowUpsScreenState = ReturnType<typeof useFollowUps> & { snapshot: FollowUpSnapshot };
