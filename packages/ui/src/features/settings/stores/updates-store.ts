import type { AppInfo, UpdateStatus } from "@openbot/contracts/ipc";
import { isUpdateActivePhase } from "@openbot/contracts/ipc";
import { type AppTextKey, sourceTextValues } from "@openbot/i18n";
import { createMemo, createSignal } from "solid-js";
import { currentText } from "../../../text";
import { presentUpdateStatus } from "../../updates/update-status";
import type { GeneralSettingsValue } from "../app-settings";

interface UpdatesStoreProps {
  appInfo: AppInfo | null;
  updateStatus: UpdateStatus;
  value?: Pick<GeneralSettingsValue, "earlyAccessUpdates"> | undefined;
  onUpdateAction: () => Promise<void>;
  onCancelScheduledRestart?: () => Promise<void>;
  onRestartWhenIdle?: () => Promise<void>;
  onCancelIdleRestart?: () => Promise<void>;
  onRestartNow?: () => Promise<void>;
  onOpenDownloadPage?: () => void;
}

export function createSettingsUpdatesStore(props: UpdatesStoreProps) {
  const [error, setError] = createSignal<string | null>(null);

  const presentation = createMemo(() => presentUpdateStatus(props.updateStatus));
  const reinstallOffered = createMemo(
    () =>
      Boolean(props.onOpenDownloadPage) &&
      props.updateStatus.phase === "unsupported" &&
      props.updateStatus.message !== null &&
      sourceTextValues(props.updateStatus.message, "error.update.reinstallToUpdate") !== null,
  );
  const earlyAccess = () => props.value?.earlyAccessUpdates === true;
  const installedVersion = () =>
    props.updateStatus.currentVersion || props.appInfo?.version || currentText().t("settings.updates.versionUnknown");
  const targetUpdate = () =>
    props.updateStatus.availableVersion
      ? `OpenBot v${props.updateStatus.availableVersion}`
      : currentText().t("settings.updates.target.latest");
  const hostMessage = () => {
    const { t, errorMessage } = currentText();
    switch (props.updateStatus.phase) {
      case "idle":
      case "up-to-date":
        return t("settings.updates.host.upToDate");
      case "ready":
        return t("settings.updates.host.ready", { target: targetUpdate() });
      case "installing":
        return t("settings.updates.host.installing", { target: targetUpdate() });
      case "error":
        return errorMessage(props.updateStatus.message, t("settings.updates.host.failed"));
      default:
        return null;
    }
  };
  const message = () => {
    if (error()) return error();
    const { t, format, errorMessage, sourceText } = currentText();
    if (presentation().managed) {
      const managedMessage = hostMessage();
      if (managedMessage) return managedMessage;
    }
    switch (props.updateStatus.phase) {
      case "idle":
        return earlyAccess() ? t("settings.updates.status.idleEarlyAccess") : t("settings.updates.status.idle");
      case "checking":
        return earlyAccess() ? t("settings.updates.status.checkingEarlyAccess") : t("settings.updates.status.checking");
      case "available":
        return t("settings.updates.status.available", { target: targetUpdate() });
      case "downloading":
        return props.updateStatus.progress === null
          ? t("settings.updates.status.downloading", { target: targetUpdate() })
          : t("settings.updates.status.downloadingProgress", {
              target: targetUpdate(),
              progress: format.percent(Math.round(props.updateStatus.progress) / 100),
            });
      case "ready":
        return errorMessage(props.updateStatus.message, t("settings.updates.status.ready", { target: targetUpdate() }));
      case "installing":
        return t("settings.updates.status.installing", { target: targetUpdate() });
      case "up-to-date":
        return props.updateStatus.stagedVersion
          ? t("settings.updates.status.staged", { target: `OpenBot v${props.updateStatus.stagedVersion}` })
          : earlyAccess()
            ? t("settings.updates.status.upToDateEarlyAccess")
            : t("settings.updates.status.upToDate");
      case "error":
        return errorMessage(props.updateStatus.message, t("settings.updates.status.checkFailed"));
      case "unsupported":
        return props.updateStatus.message !== null
          ? sourceText(props.updateStatus.message)
          : t("settings.updates.status.unsupported");
    }
  };
  const messageClass = () => {
    if (error() || props.updateStatus.phase === "error") return "settings-modal-update-status settings-modal-error";
    if (isUpdateActivePhase(props.updateStatus.phase)) {
      return "settings-modal-update-status settings-modal-update-status-active";
    }
    return "settings-modal-update-status";
  };

  async function runAction(): Promise<void> {
    if (presentation().busy || !presentation().supported) return;
    setError(null);
    try {
      await props.onUpdateAction();
    } catch (failure) {
      const text = currentText();
      setError(text.errorMessage(failure, text.t("settings.updates.actionFailed")));
    }
  }

  const [cancelling, setCancelling] = createSignal(false);
  const scheduledRestart = () =>
    props.updateStatus.phase === "installing" ? undefined : props.updateStatus.scheduledRestart;

  async function cancelScheduledRestart(): Promise<void> {
    if (cancelling() || !props.onCancelScheduledRestart) return;
    setError(null);
    setCancelling(true);
    try {
      await props.onCancelScheduledRestart();
    } catch (failure) {
      const text = currentText();
      setError(text.errorMessage(failure, text.t("update.scheduled.cancelFailed")));
    } finally {
      setCancelling(false);
    }
  }

  const [idleRestartBusy, setIdleRestartBusy] = createSignal(false);
  const idleRestart = () => (props.updateStatus.phase === "installing" ? undefined : props.updateStatus.idleRestart);
  const idleRestartInstalls = () => props.updateStatus.phase === "ready" && !presentation().managed;
  const idleRestartOffered = () => Boolean(props.onRestartWhenIdle) && props.updateStatus.phase !== "installing";

  async function changeIdleRestart(action: (() => Promise<void>) | undefined, fallback: AppTextKey): Promise<void> {
    if (idleRestartBusy() || !action) return;
    setError(null);
    setIdleRestartBusy(true);
    try {
      await action();
    } catch (failure) {
      const text = currentText();
      setError(text.errorMessage(failure, text.t(fallback)));
    } finally {
      setIdleRestartBusy(false);
    }
  }

  return {
    installedVersion,
    message,
    messageClass,
    presentation,
    reinstallOffered,
    openDownloadPage: () => props.onOpenDownloadPage?.(),
    runAction,
    scheduledRestart,
    cancelling,
    cancelScheduledRestart,
    idleRestart,
    idleRestartInstalls,
    idleRestartOffered,
    idleRestartBusy,
    targetUpdate,
    restartWhenIdle: () => changeIdleRestart(props.onRestartWhenIdle, "update.idleRestart.requestFailed"),
    cancelIdleRestart: () => changeIdleRestart(props.onCancelIdleRestart, "update.idleRestart.cancelFailed"),
    restartNowOffered: () => Boolean(props.onRestartNow),
    restartNow: () => changeIdleRestart(props.onRestartNow, "update.idleRestart.failedTitle"),
  };
}

export type SettingsUpdatesStore = ReturnType<typeof createSettingsUpdatesStore>;
