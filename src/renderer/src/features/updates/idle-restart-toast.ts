import type { UpdateStatus } from "@openbot/contracts/ipc";
import { classifyFailure } from "@openbot/telemetry";
import { toast } from "@openbot/ui";
import { restartReasonKey } from "@openbot/ui/features/updates/restart-reasons";
import { currentText } from "@openbot/ui/text";
import { type Accessor, createEffect, onCleanup } from "solid-js";

const TOAST_ID = "idle-app-restart";

export function createIdleRestartToast(options: {
  status: Accessor<UpdateStatus>;
  cancel: () => Promise<void>;
  openSettings: () => void;
}): { showAfterNextRequest: () => void } {
  let shownWait: string | null = null;
  let closedWait: string | null = null;
  createEffect(
    () => {
      const restart = options.status().idleRestart;
      if (!restart || options.status().phase === "installing") return null;
      const { t, format, errorMessage } = currentText();
      if (restart.error !== undefined) {
        return {
          failed: true,
          wait: null,
          title: t("update.idleRestart.failedTitle"),
          description: errorMessage(restart.error, t("update.idleRestart.failedTitle")),
          action: t("common.close"),
        };
      }
      const waiting =
        restart.waitingFor.length === 0
          ? ""
          : ` ${t("update.idleRestart.waitingFor", {
              reasons: format.list(restart.waitingFor.map((reason) => t(restartReasonKey(reason)))),
            })}`;
      return {
        failed: false,
        wait: restart.target,
        title:
          restart.target === "update" ? t("update.idleRestart.updateTitle") : t("update.idleRestart.relaunchTitle"),
        description: `${t("update.idleRestart.description")}${waiting}`,
        action: t("update.idleRestart.openSettings"),
      };
    },
    (view) => {
      if (!view) {
        shownWait = null;
        closedWait = null;
        toast.dismiss(TOAST_ID);
        return;
      }
      const wait = view.wait;
      if (wait !== null && wait === closedWait) return;
      closedWait = null;
      shownWait = wait;
      const show = view.failed ? toast.error : toast;
      show(view.title, {
        report: { operation: "update", source: "system", cause_code: "unknown" },
        id: TOAST_ID,
        description: view.description,
        duration: Number.POSITIVE_INFINITY,
        dismissible: wait !== null,
        onDismiss: () => {
          if (wait !== null && shownWait === wait) closedWait = wait;
        },
        action: {
          label: view.action,
          onClick: (event: MouseEvent) => {
            if (!view.failed) {
              event.preventDefault();
              options.openSettings();
              return;
            }
            options.cancel().catch((error: unknown) => {
              const text = currentText();
              toast.error(text.errorMessage(error, text.t("update.idleRestart.cancelFailed")), {
                report: { operation: "update", source: "system", cause_code: classifyFailure(error) },
              });
            });
          },
        },
      });
    },
  );
  onCleanup(() => {
    shownWait = null;
    toast.dismiss(TOAST_ID);
  });
  return {
    showAfterNextRequest: () => {
      closedWait = null;
    },
  };
}
