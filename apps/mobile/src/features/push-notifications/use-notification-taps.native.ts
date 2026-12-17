import { expoGoOnAndroid } from "@/shared/lib/expo-go";

import type { NotificationTarget, WorkflowTarget } from "./push-notifications-native.types";

type UseNotificationTaps = (
  open: (target: NotificationTarget) => void,
  onScreen: (target: NotificationTarget) => boolean,
  openWorkflow: (target: WorkflowTarget) => void,
  openFollowUps: (serverId: string) => void,
) => void;

function load(): {
  dismissChatNotifications: (chat: NotificationTarget) => void;
  installNotificationHandler: () => void;
  useNotificationTaps: UseNotificationTaps;
} {
  if (expoGoOnAndroid())
    return {
      dismissChatNotifications: () => undefined,
      installNotificationHandler: () => undefined,
      useNotificationTaps: () => undefined,
    };
  const taps: typeof import("./notification-taps.native") = require("./notification-taps.native");
  return taps;
}

export const { dismissChatNotifications, installNotificationHandler, useNotificationTaps } = load();
