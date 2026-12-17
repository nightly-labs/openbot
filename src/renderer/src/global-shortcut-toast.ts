import { toast } from "@openbot/ui";
import { type ShortcutChord, shortcutText } from "@openbot/ui/features/settings/keyboard-shortcuts";
import { useText } from "@openbot/ui/text";
import { createEffect, onCleanup } from "solid-js";
import { screenShortcut, selectionShortcut } from "./global-shortcut-preference";
import { shortcutEnvironment } from "./keyboard-shortcut-preference";

function chordId(key: ShortcutChord): string {
  return [key.ctrl, key.alt, key.shift, key.meta, key.code].join(":");
}

function readShown(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeShown(key: string, id: string | null): void {
  try {
    if (id === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, id);
  } catch {}
}

export function createGlobalShortcutToasts(openSettings: () => void): void {
  createShortcutToast(screenShortcut, openSettings);
  createShortcutToast(selectionShortcut, openSettings);
}

function createShortcutToast(preference: typeof screenShortcut, openSettings: () => void): void {
  const { t } = useText();
  const screen = preference.command === "askScreen";
  const toastId = screen ? "screen-shortcut-taken" : "selection-shortcut-taken";
  const shownKey = screen ? "openbot:screen-ask-taken-shown" : "openbot:read-selection-taken-shown";
  createEffect(
    () => {
      const key = preference.blocked();
      if (!key) return preference.status() === "on" ? "resolved" : null;
      const shortcut = shortcutText(key, shortcutEnvironment().platform, t);
      return {
        id: chordId(key),
        title: screen
          ? t("agent.screenAsk.takenNotice.title", { shortcut })
          : t("settings.shortcuts.command.readSelection"),
        description: screen
          ? t("agent.screenAsk.takenNotice.description", { shortcut })
          : t("agent.screenAsk.taken", { shortcut }),
        label: t("agent.screenAsk.takenNotice.action"),
      };
    },
    (notice) => {
      if (!notice || notice === "resolved") {
        if (notice === "resolved") writeShown(shownKey, null);
        toast.dismiss(toastId);
        return;
      }
      if (readShown(shownKey) === notice.id) return;
      writeShown(shownKey, notice.id);
      toast(notice.title, {
        id: toastId,
        description: notice.description,
        duration: Number.POSITIVE_INFINITY,
        action: {
          label: notice.label,
          onClick: () => {
            toast.dismiss(toastId);
            openSettings();
          },
        },
      });
    },
  );
  onCleanup(() => toast.dismiss(toastId));
}
