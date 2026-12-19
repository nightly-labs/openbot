import { type AgentTask, type AgentTasksSnapshot, agentAccessRank } from "@openbot/contracts/ipc";
import type { MobileTextKey } from "@openbot/i18n/mobile";
import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useCallback, useMemo, useRef, useState } from "react";
import { showFailureAlert } from "@/features/analytics/failure-reports";
import { useQueryScope } from "@/features/auth/context/mobile-session-context";
import { useAgentAccessLevels } from "@/features/servers/model/use-server-roles";
import {
  useMobileWorkspaceActions,
  useMobileWorkspaceSelector,
} from "@/features/workspace/context/mobile-workspace-context";
import { queryKeys } from "@/features/workspace/model/query-keys";
import type { MenuAction } from "@/shared/components/menu-view";
import { haptics } from "@/shared/lib/haptics";
import { showConfirmSheet } from "@/shared/lib/state-feedback";
import { currentText, useText } from "@/shared/lib/text";

type ControlAction = "stop" | "close" | "reopen";
export type ThreadAction = ControlAction | "rename" | "delete";

const CONTROL_TEXT = {
  stop: { label: "mobile.server.threads.stop", error: "mobile.server.threads.error.stop", icon: "stop.circle" },
  close: { label: "mobile.server.threads.close", error: "mobile.server.threads.error.close", icon: "archivebox" },
  reopen: {
    label: "mobile.server.threads.reopen",
    error: "mobile.server.threads.error.reopen",
    icon: "arrow.clockwise",
  },
} as const satisfies Record<ControlAction, { label: MobileTextKey; error: MobileTextKey; icon: string }>;

const threadBusy = (task: AgentTask) => task.state === "running" || task.state === "queued";

function controlAction(task: AgentTask): ControlAction {
  if (threadBusy(task)) return "stop";
  return task.state === "closed" ? "reopen" : "close";
}

const isThreadAction = (id: string): id is ThreadAction =>
  id === "stop" || id === "close" || id === "reopen" || id === "rename" || id === "delete";

export function confirmThreadDeletion(remove: () => void) {
  const { t } = currentText();
  showConfirmSheet(t("mobile.chat.threads.delete.title"), t("mobile.chat.threads.delete.body"), [
    { text: t("common.cancel"), style: "cancel" },
    { text: t("mobile.chat.threads.delete.action"), style: "destructive", onPress: remove },
  ]);
}

export function useThreadChatAccess(serverId: string) {
  const { limited, level } = useAgentAccessLevels(serverId);
  return useCallback(
    (agentId: string) => !limited || agentAccessRank(level(agentId) ?? "none") >= agentAccessRank("chat"),
    [limited, level],
  );
}

export function useThreadActions(serverId: string, onDeleted?: (task: AgentTask, serverId: string) => void) {
  const { t } = useText();
  const queryScope = useQueryScope();
  const queryClient = useQueryClient();
  const { controlAgentTask, archiveIdleThread, deleteIdleThread } = useMobileWorkspaceActions();
  const [acting, setActing] = useState<ReadonlySet<string>>(() => new Set());
  const canChat = useThreadChatAccess(serverId);
  const editable = useMobileWorkspaceSelector((workspace) => workspace.canEditThreads(serverId));
  const safeActions = useMobileWorkspaceSelector((workspace) => workspace.canManageIdleThreads(serverId));

  const pending = useRef(new Set<string>());
  const track = useCallback(async (task: AgentTask, error: MobileTextKey, run: () => Promise<void>) => {
    if (pending.current.has(task.id)) return false;
    pending.current.add(task.id);
    setActing(new Set(pending.current));
    try {
      await run();
      return true;
    } catch (cause) {
      const text = currentText();
      const title = text.t(error);
      showFailureAlert(cause, "team", title, text.errorMessage(cause, title));
      return false;
    } finally {
      pending.current.delete(task.id);
      setActing(new Set(pending.current));
    }
  }, []);

  const remove = useCallback(
    async (task: AgentTask) => {
      const deleted = await track(task, "mobile.chat.threads.error.delete", () =>
        deleteIdleThread({ agentId: task.agentId, taskId: task.id, closedAt: task.closedAt }, serverId),
      );
      if (!deleted) return;
      queryClient.setQueryData<AgentTasksSnapshot>(
        queryKeys.agentTasks(queryScope, serverId, task.agentId),
        (stored) => (stored ? { ...stored, tasks: stored.tasks.filter((entry) => entry.id !== task.id) } : stored),
      );
      void haptics.notification("success");
      onDeleted?.(task, serverId);
    },
    [track, deleteIdleThread, serverId, queryClient, queryScope, onDeleted],
  );

  const menu = useCallback(
    (task: AgentTask): MenuAction[] => {
      if (!canChat(task.agentId)) return [];
      const control = controlAction(task);
      const busy = acting.has(task.id);
      const awaiting = Boolean(task.awaitedReplies?.length);
      return [
        ...(control !== "close" || safeActions
          ? [
              {
                id: control,
                title: t(CONTROL_TEXT[control].label),
                image: CONTROL_TEXT[control].icon,
                attributes: {
                  disabled: busy || (control === "close" && (awaiting || task.liveMeeting === true)),
                  destructive: control === "stop",
                },
              } satisfies MenuAction,
            ]
          : []),
        ...(editable
          ? [
              {
                id: "edit",
                title: "",
                displayInline: true,
                subactions: [
                  {
                    id: "rename",
                    title: t("mobile.chat.threads.rename"),
                    image: "pencil",
                    attributes: { disabled: busy },
                  },
                  ...(safeActions
                    ? [
                        {
                          id: "delete",
                          title: t("mobile.chat.threads.delete.action"),
                          image: "trash",
                          attributes: {
                            disabled: busy || threadBusy(task) || awaiting || task.liveMeeting === true,
                            destructive: true,
                          },
                        } satisfies MenuAction,
                      ]
                    : []),
                ],
              } satisfies MenuAction,
            ]
          : []),
      ];
    },
    [acting, editable, safeActions, t, canChat],
  );

  const run = useCallback(
    (task: AgentTask, id: string) => {
      if (
        !isThreadAction(id) ||
        !canChat(task.agentId) ||
        (task.liveMeeting === true && (id === "close" || id === "delete"))
      )
        return;
      if (id === "rename") {
        router.push({ pathname: "/thread-rename", params: { serverId, agentId: task.agentId, taskId: task.id } });
        return;
      }
      if (id === "delete") {
        confirmThreadDeletion(() => void remove(task));
        return;
      }
      void haptics.impact("light");
      void track(task, CONTROL_TEXT[id].error, () =>
        id === "close"
          ? archiveIdleThread({ agentId: task.agentId, taskId: task.id }, serverId)
          : controlAgentTask(id, { agentId: task.agentId, taskId: task.id }, serverId),
      );
    },
    [track, remove, controlAgentTask, archiveIdleThread, serverId, canChat],
  );

  return useMemo(() => ({ menu, run, acting: (task: AgentTask) => acting.has(task.id) }), [menu, run, acting]);
}
