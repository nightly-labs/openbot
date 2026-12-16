import type { NotificationSound } from "@openbot/contracts/notification-relay";
import type { NotificationPermission } from "@/features/settings/model/push-notifications";
import type { OutsideTarget } from "@/features/workspace/model/outside-target";

export const SOUND_PREVIEW_KEY = "openbotSoundPreview";

export interface UnopenedNotification {
  time: number;
  reason: string;
  servers: number;
}

export interface PushNotificationsNative {
  permission(asked?: (answer: NotificationPermission) => void): Promise<NotificationPermission>;
  deviceToken(): Promise<string | null>;
  onDeviceToken(listener: (token: string | null) => void): () => void;
  writeKeys(
    servers: readonly { serverId: string; name: string; seal: string; tag: string }[],
    unreadable: string,
  ): void;
  takeUnopened(): readonly UnopenedNotification[];
  removeKeys(): void;
  setBadge?(count: number): Promise<void>;
  previewSound(sound: NotificationSound): Promise<void>;
}

export type NotificationTarget = OutsideTarget;

export interface WorkflowTarget {
  serverId: string;
  workflowId: string;
}
