import { errorReference } from "@openbot/user-errors";
import { Button, Typography } from "heroui-native";
import type { LucideIcon } from "lucide-react-native";
import BellOff from "lucide-react-native/icons/bell-off";
import Camera from "lucide-react-native/icons/camera";
import CircleAlert from "lucide-react-native/icons/circle-alert";
import CircleArrowUp from "lucide-react-native/icons/circle-arrow-up";
import ImageOff from "lucide-react-native/icons/image-off";
import Lock from "lucide-react-native/icons/lock";
import MapPinOff from "lucide-react-native/icons/map-pin-off";
import MicOff from "lucide-react-native/icons/mic-off";
import WifiOff from "lucide-react-native/icons/wifi-off";
import type { ReactNode } from "react";
import { View } from "react-native";
import { useCSSVariable } from "uniwind";
import { ErrorReference } from "@/shared/components/error-reference";
import type { StatePermission } from "@/shared/components/states/state-layer-store";
import { useText } from "@/shared/lib/text";

export const PERMISSION_ICON: Record<StatePermission, LucideIcon> = {
  camera: Camera,
  microphone: MicOff,
  photos: ImageOff,
  notifications: BellOff,
  location: MapPinOff,
};

const PERMISSION_TITLE = {
  camera: "mobile.shared.permission.camera.title",
  microphone: "mobile.shared.permission.microphone.title",
  photos: "mobile.shared.permission.photos.title",
  notifications: "mobile.shared.permission.notifications.title",
  location: "mobile.shared.permission.location.title",
} as const satisfies Record<StatePermission, string>;

export type UnavailableCause = "permission" | "update" | "offline";

const CAUSE_ICON: Record<UnavailableCause, LucideIcon> = {
  permission: Lock,
  update: CircleArrowUp,
  offline: WifiOff,
};

const CAUSE_TEXT = {
  permission: { title: "mobile.shared.unavailable.permissionTitle", body: "mobile.shared.unavailable.permissionBody" },
  update: { title: "mobile.shared.unavailable.updateTitle", body: "mobile.shared.unavailable.updateBody" },
  offline: { title: "mobile.shared.unavailable.offlineTitle", body: "mobile.shared.unavailable.offlineBody" },
} as const;

export function InlineAction({
  label,
  onPress,
  disabled,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
}) {
  return (
    <Button
      variant="ghost"
      size="sm"
      className="h-auto min-h-7 px-0"
      isDisabled={disabled}
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
    >
      <Button.Label className="font-sans font-semibold">{label}</Button.Label>
    </Button>
  );
}

function StateTile({ icon: Icon }: { icon: LucideIcon }) {
  const muted = String(useCSSVariable("--openbot-text-muted") ?? "#979797");
  return (
    <View className="size-16 items-center justify-center rounded-3xl bg-control">
      <Icon color={muted} size={28} />
    </View>
  );
}

function CenteredState({
  icon,
  title,
  message,
  footer,
  action,
}: {
  icon: LucideIcon;
  title: string;
  message?: string | null;
  footer?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <View className="flex-1 items-center justify-center gap-5 px-8 py-16">
      <StateTile icon={icon} />
      <View className="items-center gap-1.5">
        <Typography.Heading type="h4" align="center" accessibilityRole="header">
          {title}
        </Typography.Heading>
        {message ? (
          <Typography.Paragraph align="center" className="text-text-secondary">
            {message}
          </Typography.Paragraph>
        ) : null}
        {footer}
      </View>
      {action}
    </View>
  );
}

export function LoadFailedView({
  title,
  message,
  error,
  onRetry,
  retrying = false,
  icon = CircleAlert,
}: {
  title: string;
  message?: string | null;
  error?: unknown;
  onRetry?: () => void;
  retrying?: boolean;
  icon?: LucideIcon;
}) {
  const { t } = useText();
  return (
    <CenteredState
      icon={icon}
      title={title}
      message={message}
      footer={<ErrorReference reference={error === undefined ? null : errorReference(error)} align="center" />}
      action={
        onRetry ? (
          <Button size="md" variant="secondary" isDisabled={retrying} onPress={onRetry}>
            <Button.Label>{t("common.tryAgain")}</Button.Label>
          </Button>
        ) : null
      }
    />
  );
}

export function RetryLine({
  message,
  onRetry,
  retrying = false,
}: {
  message: string;
  onRetry?: () => void;
  retrying?: boolean;
}) {
  const { t } = useText();
  return (
    <View className="flex-row items-center gap-3">
      <Typography.Paragraph type="body-sm" accessibilityRole="alert" className="flex-1 text-danger-text">
        {message}
      </Typography.Paragraph>
      {onRetry ? <InlineAction label={t("common.retry")} disabled={retrying} onPress={onRetry} /> : null}
    </View>
  );
}

export function UnavailableView({
  cause,
  title,
  message,
  actionLabel,
  onAction,
}: {
  cause: UnavailableCause;
  title?: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { t } = useText();
  const text = CAUSE_TEXT[cause];
  return (
    <CenteredState
      icon={CAUSE_ICON[cause]}
      title={title ?? t(text.title)}
      message={message ?? t(text.body)}
      action={
        actionLabel && onAction ? (
          <Button size="md" variant="secondary" onPress={onAction}>
            <Button.Label>{actionLabel}</Button.Label>
          </Button>
        ) : null
      }
    />
  );
}

export function PermissionNeededView({
  permission,
  message,
  canAskAgain,
  onAsk,
}: {
  permission: StatePermission;
  message: string;
  canAskAgain: boolean;
  onAsk: () => void;
}) {
  const { t } = useText();
  return (
    <CenteredState
      icon={PERMISSION_ICON[permission]}
      title={t(PERMISSION_TITLE[permission])}
      message={message}
      action={
        <Button size="md" variant="secondary" onPress={onAsk}>
          <Button.Label>{t(canAskAgain ? "common.continue" : "mobile.shared.permission.openSettings")}</Button.Label>
        </Button>
      }
    />
  );
}
