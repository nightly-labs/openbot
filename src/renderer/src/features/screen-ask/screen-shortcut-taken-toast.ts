import { screenAskShortcutActive } from "@openbot/contracts/ipc";
import { toast } from "@openbot/ui";
import { type ShortcutChord, shortcutText } from "@openbot/ui/features/settings/keyboard-shortcuts";
import { useText } from "@openbot/ui/text";
import { createEffect, onCleanup } from "solid-js";
import { shortcutEnvironment } from "../../keyboard-shortcut-preference";
import { blockedScreenShortcut, screenShortcutStatus } from "./screen-ask-preference";

const TOAST_ID = "screen-shortcut-taken";
const SHOWN_KEY = "openbot:screen-ask-taken-shown";

function chordId(key: ShortcutChord): string {
  return [key.ctrl, key.alt, key.shift, key.meta, key.code].join(":");
}

function readShown(): string | null {
  try {
    return window.localStorage.getItem(SHOWN_KEY);
  } catch {
    return null;
  }
}

function writeShown(id: string | null): void {
  try {
    if (id === null) window.localStorage.removeItem(SHOWN_KEY);
    else window.localStorage.setItem(SHOWN_KEY, id);
  } catch {}
}

export function createScreenShortcutTakenToast(options: { openSettings: () => void }): void {
  const { t } = useText();
  createEffect(
    () => {
      const key = blockedScreenShortcut();
      if (!key) return screenAskShortcutActive(screenShortcutStatus()) ? "resolved" : null;
      const shortcut = shortcutText(key, shortcutEnvironment().platform, t);
      return {
        id: chordId(key),
        title: t("agent.screenAsk.takenNotice.title", { shortcut }),
        description: t("agent.screenAsk.takenNotice.description", { shortcut }),
        label: t("agent.screenAsk.takenNotice.action"),
      };
    },
    (notice) => {
      if (!notice || notice === "resolved") {
        if (notice === "resolved") writeShown(null);
        toast.dismiss(TOAST_ID);
        return;
      }
      if (readShown() === notice.id) return;
      writeShown(notice.id);
      toast(notice.title, {
        id: TOAST_ID,
        description: notice.description,
        duration: Number.POSITIVE_INFINITY,
        action: {
          label: notice.label,
          onClick: () => {
            toast.dismiss(TOAST_ID);
            options.openSettings();
          },
        },
      });
    },
  );
  onCleanup(() => toast.dismiss(TOAST_ID));
}
