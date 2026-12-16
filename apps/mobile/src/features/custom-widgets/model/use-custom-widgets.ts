import type { CustomWidget, CustomWidgetAction, CustomWidgetSnapshot } from "@openbot/contracts/custom-widgets";
import { useQueries, useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import { useQueryScope } from "@/features/auth/context/mobile-session-context";
import { useSavedCustomWidgets, withHealthValues } from "@/features/widgets/model/custom-widget-cache";
import { useMobileWorkspaceActions, useMobileWorkspaceSelector } from "@/features/workspace/context/workspace-store";
import { queryKeys } from "@/features/workspace/model/query-keys";
import { showsOnline } from "@/features/workspace/model/server-status";
import type { MobileServer } from "@/features/workspace/model/workspace-types";

const CUSTOM_WIDGETS_FRESH_MS = 30_000;

export interface CustomWidgetServer {
  server: MobileServer;
  online: boolean;
  supported: boolean;
  loaded: readonly CustomWidget[] | null;
  widgets: readonly CustomWidget[] | null;
  saved: boolean;
  loading: boolean;
  error: unknown;
  refetch: () => void;
}

export function useCustomWidgetServers(enabled = true): CustomWidgetServer[] {
  const queryScope = useQueryScope();
  const { loadCustomWidgets } = useMobileWorkspaceActions();
  const servers = useMobileWorkspaceSelector((workspace) => workspace.servers);
  const supportedKey = useMobileWorkspaceSelector((workspace) =>
    workspace.servers
      .filter((server) => workspace.canUseCustomWidgets(server.id))
      .map((server) => server.id)
      .join("\n"),
  );
  const saved = useSavedCustomWidgets((state) => state.servers);
  const health = useSavedCustomWidgets((state) => state.health);
  const listed = useMemo(() => {
    const supported = new Set(supportedKey ? supportedKey.split("\n") : []);
    return servers
      .filter((server) => supported.has(server.id) || saved[server.id] !== undefined)
      .map((server) => ({ server, supported: supported.has(server.id), online: showsOnline(server) }));
  }, [servers, supportedKey, saved]);
  const results = useQueries({
    queries: listed.map(({ server, supported, online }) => ({
      queryKey: queryKeys.customWidgets(queryScope, server.id),
      queryFn: () => loadCustomWidgets(server.id),
      enabled: enabled && supported && online,
      retry: false,
      staleTime: CUSTOM_WIDGETS_FRESH_MS,
    })),
  });
  return listed.map(({ server, supported, online }, index) => {
    const result = results[index];
    const loaded = result?.data?.widgets ?? null;
    const kept = saved[server.id] ?? null;
    return {
      server,
      online,
      supported,
      loaded,
      widgets: (loaded ?? kept)?.map((widget) => withHealthValues(server.id, widget, health)) ?? null,
      saved: loaded === null && kept !== null,
      loading: Boolean(result?.isLoading),
      error: result?.error ?? null,
      refetch: () => void result?.refetch(),
    };
  });
}

export function useCustomWidgetChange(serverId: string) {
  const queryScope = useQueryScope();
  const queryClient = useQueryClient();
  const { changeCustomWidget } = useMobileWorkspaceActions();
  return useCallback(
    async (action: CustomWidgetAction) => {
      const key = queryKeys.customWidgets(queryScope, serverId);
      await queryClient.cancelQueries({ queryKey: key, exact: true });
      const snapshot = await changeCustomWidget(action, serverId);
      queryClient.setQueryData<CustomWidgetSnapshot>(key, snapshot);
      return snapshot;
    },
    [changeCustomWidget, queryClient, queryScope, serverId],
  );
}
