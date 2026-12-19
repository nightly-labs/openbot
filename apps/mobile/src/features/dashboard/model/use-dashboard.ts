import {
  applyDashboardChange,
  type DashboardAction,
  type DashboardCard,
  DashboardRefusal,
  type DashboardSnapshot,
  withRefreshedDashboardCard,
} from "@openbot/contracts/ipc";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useCallback } from "react";
import { Alert } from "react-native";
import { showFailureAlert } from "@/features/analytics/failure-reports";
import { useQueryScope } from "@/features/auth/context/mobile-session-context";
import { appendComposerDraft } from "@/features/chat/model/composer-drafts";
import {
  useMobileWorkspaceActions,
  useMobileWorkspaceSelector,
} from "@/features/workspace/context/mobile-workspace-context";
import { queryKeys } from "@/features/workspace/model/query-keys";
import { showsOnline } from "@/features/workspace/model/server-status";
import { currentText } from "@/shared/lib/text";

export type DashboardRow =
  | { kind: "pair"; key: string; cards: readonly [DashboardCard, DashboardCard] }
  | { kind: "card"; key: string; card: DashboardCard };

function pairable(card: DashboardCard): boolean {
  return card.body.kind === "stat" && card.body.trend === undefined;
}

export function dashboardRows(cards: readonly DashboardCard[]): DashboardRow[] {
  const rows: DashboardRow[] = [];
  let index = 0;
  while (index < cards.length) {
    const card = cards[index];
    const next = cards[index + 1];
    if (!card) break;
    if (next && pairable(card) && pairable(next)) {
      rows.push({ kind: "pair", key: `${card.id}+${next.id}`, cards: [card, next] });
      index += 2;
      continue;
    }
    rows.push({ kind: "card", key: card.id, card });
    index += 1;
  }
  return rows;
}

export function cardsInOrder(cards: readonly DashboardCard[], order: readonly string[] | null): DashboardCard[] {
  if (!order) return [...cards];
  const byId = new Map(cards.map((card) => [card.id, card]));
  const listed = order.flatMap((id) => byId.get(id) ?? []);
  const listedIds = new Set(order);
  return [...listed, ...cards.filter((card) => !listedIds.has(card.id))];
}

export function movedCardIds(ids: readonly string[], id: string, targetId: string, after: boolean): string[] {
  const rest = ids.filter((candidate) => candidate !== id);
  const at = rest.indexOf(targetId);
  if (at < 0) return [...ids];
  rest.splice(at + (after ? 1 : 0), 0, id);
  return rest;
}

export function beforeCardId(ids: readonly string[], id: string): string | null {
  const at = ids.indexOf(id);
  return at < 0 ? null : (ids[at + 1] ?? null);
}

function dashboardUpdatePrompt(card: DashboardCard): string {
  return currentText().t("mobile.server.dashboard.askUpdatePrompt", { title: card.title, id: card.id });
}

export function useDashboard(serverId: string) {
  const queryScope = useQueryScope();
  const queryClient = useQueryClient();
  const { loadDashboard, changeDashboard, refreshDashboardCard } = useMobileWorkspaceActions();
  const server = useMobileWorkspaceSelector((workspace) => workspace.servers.find((item) => item.id === serverId));
  const supported = useMobileWorkspaceSelector((workspace) => workspace.canUseDashboard(serverId));
  const canRefresh = useMobileWorkspaceSelector((workspace) => workspace.canRefreshDashboardCard(serverId));
  const online = showsOnline(server);
  const queryKey = queryKeys.serverDashboard(queryScope, serverId);
  const query = useQuery({
    queryKey,
    queryFn: () => loadDashboard(serverId),
    enabled: online && supported,
    retry: false,
    staleTime: 0,
  });

  const change = useCallback(
    async (action: DashboardAction) => {
      const key = queryKeys.serverDashboard(queryScope, serverId);
      await queryClient.cancelQueries({ queryKey: key, exact: true });
      const before = queryClient.getQueryData<DashboardSnapshot>(key);
      if (before) {
        try {
          queryClient.setQueryData(key, applyDashboardChange(before, action, new Date().toISOString()));
        } catch (error) {
          if (!(error instanceof DashboardRefusal)) throw error;
        }
      }
      try {
        queryClient.setQueryData(key, await changeDashboard(action, serverId));
      } catch (error) {
        void queryClient.invalidateQueries({ queryKey: key, exact: true });
        const { t, errorMessage } = currentText();
        showFailureAlert(
          error,
          "other",
          t("mobile.server.dashboard.changeFailed"),
          errorMessage(error, t("mobile.server.dashboard.tryAgain")),
        );
      }
    },
    [queryClient, queryScope, serverId, changeDashboard],
  );

  const remove = useCallback((card: DashboardCard) => change({ type: "remove", cardId: card.id }), [change]);

  const move = useCallback(
    (cardId: string, before: string | null) => change({ type: "move", cardId, beforeCardId: before }),
    [change],
  );

  const askUpdate = useCallback(
    (card: DashboardCard) => {
      appendComposerDraft({ kind: "agent", serverId, id: card.agentId }, dashboardUpdatePrompt(card));
      router.push({ pathname: "/chat/[agentId]", params: { agentId: card.agentId, serverId } });
    },
    [serverId],
  );

  const refreshCard = useCallback(
    async (card: DashboardCard) => {
      const { t, errorMessage } = currentText();
      try {
        const { ok, card: saved } = await refreshDashboardCard(card.id, serverId);
        if (saved) {
          queryClient.setQueryData<DashboardSnapshot>(queryKeys.serverDashboard(queryScope, serverId), (snapshot) =>
            snapshot ? withRefreshedDashboardCard(snapshot, card, saved) : undefined,
          );
        }
        if (!ok) Alert.alert(t("common.refreshFailed"), card.title);
        return ok;
      } catch (error) {
        showFailureAlert(
          error,
          "other",
          t("common.refreshFailed"),
          errorMessage(error, t("mobile.server.dashboard.tryAgain")),
        );
        return false;
      }
    },
    [serverId, refreshDashboardCard, queryClient, queryScope],
  );

  return { server, online, supported, query, remove, move, askUpdate, canRefresh, refreshCard };
}
