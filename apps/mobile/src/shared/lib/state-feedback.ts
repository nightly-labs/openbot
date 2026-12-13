import { type AlertButton, type AlertOptions, Linking } from "react-native";
import {
  pushStateSheet,
  type StatePermission,
  type StateSheetActionInput,
  type StateSheetKind,
} from "@/shared/components/states/state-layer-store";
import { haptics } from "@/shared/lib/haptics";
import { currentText } from "@/shared/lib/text";

const PERMISSION_TEXT = {
  camera: { title: "mobile.shared.permission.camera.title", body: "mobile.shared.permission.camera.body" },
  microphone: { title: "mobile.shared.permission.microphone.title", body: "mobile.shared.permission.microphone.body" },
  photos: { title: "mobile.shared.permission.photos.title", body: "mobile.shared.permission.photos.body" },
  notifications: {
    title: "mobile.shared.permission.notifications.title",
    body: "mobile.shared.permission.notifications.body",
  },
  location: { title: "mobile.shared.permission.location.title", body: "mobile.shared.permission.location.body" },
} as const;

function sheetActions(buttons: readonly AlertButton[]): { actions: StateSheetActionInput[]; onDismiss?: () => void } {
  const cancel = buttons.find((button) => button.style === "cancel");
  let primaryTaken = false;
  const actions: StateSheetActionInput[] = buttons
    .filter((button) => button.style !== "cancel")
    .map((button) => {
      const tone = button.style === "destructive" ? "destructive" : primaryTaken ? "plain" : "primary";
      if (tone === "primary") primaryTaken = true;
      return { label: button.text ?? "", tone, onPress: button.onPress ? () => button.onPress?.() : undefined };
    });
  if (cancel)
    actions.push({
      label: cancel.text ?? currentText().t("common.cancel"),
      tone: "plain",
      onPress: cancel.onPress ? () => cancel.onPress?.() : undefined,
    });
  return { actions, onDismiss: cancel?.onPress ? () => cancel.onPress?.() : undefined };
}

export function presentFailureSheet({
  kind = "failure",
  title,
  message,
  reference,
  buttons,
  options,
}: {
  kind?: Extract<StateSheetKind, "failure" | "warning">;
  title: string;
  message?: string;
  reference?: string;
  buttons?: readonly AlertButton[];
  options?: AlertOptions;
}): void {
  const { t } = currentText();
  const given = buttons?.length ? sheetActions(buttons) : null;
  const actions = given?.actions.length ? given.actions : [{ label: t("common.close"), tone: "primary" as const }];
  void haptics.notification(kind === "failure" ? "error" : "warning");
  pushStateSheet({
    kind,
    title,
    message,
    reference,
    actions,
    onDismiss: given?.onDismiss ?? options?.onDismiss,
    dismissible: options?.cancelable === false ? false : undefined,
  });
}

export function showConfirmSheet(
  title: string,
  message?: string,
  buttons?: readonly AlertButton[],
  options?: AlertOptions,
): void {
  const { t } = currentText();
  const given = sheetActions(buttons?.length ? buttons : [{ text: t("common.close"), style: "cancel" }]);
  void haptics.selection();
  pushStateSheet({
    kind: "confirm",
    title,
    message,
    actions: given.actions,
    onDismiss: given.onDismiss ?? options?.onDismiss,
    dismissible: options?.cancelable === false ? false : undefined,
  });
}

export function showPermissionSheet(permission: StatePermission, message?: string): void {
  const { t } = currentText();
  const text = PERMISSION_TEXT[permission];
  void haptics.notification("warning");
  pushStateSheet({
    kind: "permission",
    permission,
    title: t(text.title),
    message: message ?? t(text.body),
    actions: [
      {
        label: t("mobile.shared.permission.openSettings"),
        tone: "primary",
        onPress: () => void Linking.openSettings(),
      },
      { label: t("mobile.shared.permission.notNow"), tone: "plain" },
    ],
  });
}
