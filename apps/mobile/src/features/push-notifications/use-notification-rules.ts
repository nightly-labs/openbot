import type {
  ChannelSummary,
  NotificationDefaults,
  NotificationException,
  NotificationScope,
} from "@openbot/contracts/ipc";
import {
  putNotificationException,
  removeNotificationException as withoutNotificationException,
} from "@openbot/team-client/notification-rules";
import { useCallback, useEffect, useRef, useState } from "react";
import { showFailureAlert } from "@/features/analytics/failure-reports";
import { loadNotificationRules, writeNotificationRules } from "@/features/settings/model/notification-rules";
import { useMobileWorkspaceActions } from "@/features/workspace/context/mobile-workspace-context";
import type { MobileServer } from "@/features/workspace/model/workspace-types";
import { haptics } from "@/shared/lib/haptics";
import { currentText } from "@/shared/lib/text";

export function useNotificationRulesLoader(servers: readonly Pick<MobileServer, "id" | "state">[]) {
  const { loadNotificationRules: load } = useMobileWorkspaceActions();
  const loadRef = useRef(load);
  loadRef.current = load;
  const read = useRef(new Set<string>());
  const [loading, setLoading] = useState<ReadonlySet<string>>(() => new Set());

  const start = useCallback((serverId: string) => {
    read.current.add(serverId);
    setLoading((current) => new Set(current).add(serverId));
    void loadNotificationRules(serverId, () => loadRef.current(serverId))
      .catch(() => undefined)
      .finally(() =>
        setLoading((current) => {
          const next = new Set(current);
          next.delete(serverId);
          return next;
        }),
      );
  }, []);

  useEffect(() => {
    for (const server of servers) {
      if (server.state !== "online") {
        read.current.delete(server.id);
        continue;
      }
      if (!read.current.has(server.id)) start(server.id);
    }
  }, [servers, start]);

  return { loading, retry: start };
}

function failed(cause: unknown): void {
  void haptics.notification("error");
  const text = currentText();
  showFailureAlert(
    cause,
    "settings",
    text.t("mobile.settings.notificationRules.saveFailed"),
    text.errorMessage(cause, text.t("mobile.settings.notificationRules.saveFailedBody")),
  );
}

export function useNotificationRuleWrites() {
  const actions = useMobileWorkspaceActions();
  const actionsRef = useRef(actions);
  actionsRef.current = actions;

  const writeDefaults = useCallback(
    (serverId: string, defaults: NotificationDefaults) =>
      writeNotificationRules(
        serverId,
        (rules) => ({ ...rules, saved: true, defaults }),
        () => actionsRef.current.setNotificationDefaults({ defaults }, serverId),
      ),
    [],
  );

  const saveDefaults = useCallback(
    (serverIds: readonly string[], defaults: NotificationDefaults) => {
      void Promise.allSettled(serverIds.map((serverId) => writeDefaults(serverId, defaults))).then((results) => {
        const rejected = results.find((result) => result.status === "rejected");
        if (rejected) failed(rejected.reason);
      });
    },
    [writeDefaults],
  );

  const saveException = useCallback((serverId: string, exception: NotificationException) => {
    void writeNotificationRules(
      serverId,
      (rules) => putNotificationException(rules, exception),
      () => actionsRef.current.setNotificationException({ exception }, serverId),
    ).catch(failed);
  }, []);

  const removeException = useCallback((serverId: string, scope: NotificationScope, id: string) => {
    void writeNotificationRules(
      serverId,
      (rules) => withoutNotificationException(rules, scope, id),
      () => actionsRef.current.removeNotificationException({ scope, id }, serverId),
    ).catch(failed);
  }, []);

  return { writeDefaults, saveDefaults, saveException, removeException };
}

export function useServerChannels(serverIds: readonly string[]): ReadonlyMap<string, readonly ChannelSummary[]> {
  const { channelStore } = useMobileWorkspaceActions();
  const key = serverIds.join("\n");
  const [lists, setLists] = useState<ReadonlyMap<string, readonly ChannelSummary[]>>(() => new Map());
  useEffect(() => {
    const ids = key ? key.split("\n") : [];
    const read = () =>
      setLists(
        new Map(ids.map((serverId) => [serverId, channelStore.get(serverId).channels.filter((c) => !c.archived)])),
      );
    const releases = ids.map((serverId) => channelStore.subscribe(serverId, read));
    for (const serverId of ids)
      if (!channelStore.get(serverId).listed) void channelStore.refresh(serverId).catch(() => undefined);
    read();
    return () => {
      for (const release of releases) release();
    };
  }, [channelStore, key]);
  return lists;
}
