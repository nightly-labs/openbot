import type { UpdateStatus } from "@openbot/contracts/ipc";
import { classifyFailure } from "@openbot/telemetry";
import { toast } from "@openbot/ui";
import { currentText } from "@openbot/ui/text";
import { type Accessor, createEffect, onCleanup } from "solid-js";
import { actionToast } from "../../action-toast";

const TOAST_ID = "scheduled-app-update";

export function createScheduledUpdateToast(options: {
  status: Accessor<UpdateStatus>;
  cancel: () => Promise<void>;
}): void {
  let shownSchedule: string | null = null;
  let closedSchedule: string | null = null;
  createEffect(
    () => {
      const restart = options.status().scheduledRestart;
      return restart && options.status().phase !== "installing"
        ? { requestedBy: restart.requestedBy, mode: restart.mode }
        : null;
    },
    (restart) => {
      if (!restart) {
        shownSchedule = null;
        closedSchedule = null;
        toast.dismiss(TOAST_ID);
        return;
      }
      const schedule = `${restart.mode}:${restart.requestedBy ?? ""}`;
      if (schedule === closedSchedule) return;
      closedSchedule = null;
      shownSchedule = schedule;
      const { t } = currentText();
      const title =
        restart.requestedBy === null
          ? t("update.scheduled.automaticTitle")
          : t("update.scheduled.title", { name: restart.requestedBy });
      toast(title, {
        id: TOAST_ID,
        description: restart.mode === "now" ? t("update.scheduled.now") : t("update.scheduled.whenIdle"),
        duration: Number.POSITIVE_INFINITY,
        onDismiss: () => {
          if (shownSchedule === schedule) closedSchedule = schedule;
        },
        action: {
          label: t("update.scheduled.cancel"),
          onClick: () => {
            options.cancel().catch((error: unknown) => {
              const text = currentText();
              actionToast.error(text.errorMessage(error, text.t("update.scheduled.cancelFailed")), {
                report: { operation: "update", source: "action", cause_code: classifyFailure(error) },
              });
            });
          },
        },
      });
    },
  );
  onCleanup(() => {
    shownSchedule = null;
    toast.dismiss(TOAST_ID);
  });
}
