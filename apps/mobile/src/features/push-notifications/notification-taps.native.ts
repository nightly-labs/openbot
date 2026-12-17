import { isString } from "@openbot/contracts/runtime-values";
import type { PushNotificationKind } from "@openbot/team-client/push-notification-seal";
import * as Notifications from "expo-notifications";
import { useEffect, useRef } from "react";
import { type NotificationTarget, SOUND_PREVIEW_KEY, type WorkflowTarget } from "./push-notifications-native.types";

export function installNotificationHandler(): void {
  Notifications.setNotificationHandler(null);
}

const FOLLOW_UP_KIND: PushNotificationKind = "follow-up";
const WORKFLOW_KIND: PushNotificationKind = "workflow";

let handled: string | null = null;

export function useNotificationTaps(
  open: (target: NotificationTarget) => void,
  onScreen: (target: NotificationTarget) => boolean,
  openWorkflow: (target: WorkflowTarget) => void,
  openFollowUps: (serverId: string) => void,
): void {
  const response = Notifications.useLastNotificationResponse();
  const openRef = useRef(open);
  openRef.current = open;
  const openFollowUpsRef = useRef(openFollowUps);
  openFollowUpsRef.current = openFollowUps;
  const openWorkflowRef = useRef(openWorkflow);
  openWorkflowRef.current = openWorkflow;
  const onScreenRef = useRef(onScreen);
  onScreenRef.current = onScreen;

  useEffect(() => {
    Notifications.setNotificationHandler({
      handleNotification: async (notification) => {
        if (notification.request.content.data?.[SOUND_PREVIEW_KEY] === true) {
          return { shouldShowBanner: false, shouldShowList: false, shouldPlaySound: true, shouldSetBadge: false };
        }
        const target = notificationTarget(notification);
        const shown = target !== null && onScreenRef.current(target);
        return { shouldShowBanner: !shown, shouldShowList: !shown, shouldPlaySound: !shown, shouldSetBadge: false };
      },
    });
    return () => Notifications.setNotificationHandler(null);
  }, []);

  useEffect(() => {
    if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const identifier = response.notification.request.identifier;
    if (handled === identifier) return;
    handled = identifier;
    const data = response.notification.request.content.data;
    if (data?.kind === FOLLOW_UP_KIND) {
      if (isString(data.serverId) && data.serverId) openFollowUpsRef.current(data.serverId);
      return;
    }
    const workflow = workflowTarget(response.notification);
    if (workflow) {
      openWorkflowRef.current(workflow);
      return;
    }
    const target = notificationTarget(response.notification);
    if (target) openRef.current(target);
  }, [response]);
}

export function dismissChatNotifications(chat: NotificationTarget): void {
  void Notifications.getPresentedNotificationsAsync()
    .then((presented) =>
      Promise.all(
        presented
          .filter((notification) => belongsToChat(notificationTarget(notification), chat))
          .map((notification) => Notifications.dismissNotificationAsync(notification.request.identifier)),
      ),
    )
    .catch(() => undefined);
}

function belongsToChat(target: NotificationTarget | null, chat: NotificationTarget): boolean {
  if (target?.agentId !== chat.agentId) return false;
  if (target.serverId !== null && target.serverId !== chat.serverId) return false;
  return target.threadId === null || target.threadId === chat.threadId;
}

function workflowTarget(notification: Notifications.Notification): WorkflowTarget | null {
  const data = notification.request.content.data;
  const serverId = data?.serverId;
  const workflowId = data?.agentId;
  if (data?.kind !== WORKFLOW_KIND || !isString(serverId) || !serverId) return null;
  return isString(workflowId) && workflowId ? { serverId, workflowId } : null;
}

function notificationTarget(notification: Notifications.Notification): NotificationTarget | null {
  const data = notification.request.content.data;
  if (data?.kind === WORKFLOW_KIND || data?.kind === FOLLOW_UP_KIND) return null;
  const agentId = data?.agentId;
  if (!isString(agentId) || !agentId) return null;
  const serverId = data?.serverId;
  const threadId = data?.threadId;
  return {
    agentId,
    serverId: isString(serverId) && serverId ? serverId : null,
    threadId: isString(threadId) && threadId ? threadId : null,
  };
}
