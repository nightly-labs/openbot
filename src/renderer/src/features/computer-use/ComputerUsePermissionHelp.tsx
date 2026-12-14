import { type ComputerUsePermissionApp, LOCAL_SERVER_ID, type MacPermissionId } from "@openbot/contracts/ipc";
import type { AppTextKey } from "@openbot/i18n";
import { Button, Check, GripVertical, IconButton, Monitor, MousePointer2, Settings, X } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createEffect, createSignal, onCleanup, onSettled, Show } from "solid-js";
import { shortcutLabel } from "../../keyboard-shortcut-preference";
import { computerUsePort } from "./computer-use-port";

const PERMISSION_HELP: Record<MacPermissionId, { title: AppTextKey; pane: AppTextKey; icon: typeof Monitor }> = {
  "screen-recording": {
    title: "computerUse.permission.screenRecording.title",
    pane: "computerUse.permission.screenRecording.pane",
    icon: Monitor,
  },
  accessibility: {
    title: "computerUse.permission.accessibility.title",
    pane: "computerUse.permission.accessibility.pane",
    icon: MousePointer2,
  },
};

const SUNSHINE_APP_NAME = "Sunshine";
const OPENBOT_APP_NAME = "OpenBot";

const POLL_INTERVAL_MS = 1_000;

export function permissionFromQuery(search: string): MacPermissionId {
  return new URLSearchParams(search).get("permission") === "accessibility" ? "accessibility" : "screen-recording";
}

export function ComputerUsePermissionHelp(props: {
  permission: MacPermissionId;
  sunshine?: boolean | undefined;
  screenAsk?: boolean | undefined;
}) {
  const { t, errorMessage } = useText();
  const permission = props.permission;
  const help = PERMISSION_HELP[permission];
  const PermissionIcon = help.icon;
  const [granted, setGranted] = createSignal<boolean | null>(null);
  const [app, setApp] = createSignal<ComputerUsePermissionApp | null>(null);
  const [opening, setOpening] = createSignal(false);
  const name = () => app()?.name ?? (props.sunshine ? SUNSHINE_APP_NAME : OPENBOT_APP_NAME);
  const [error, setError] = createSignal<string | null>(null);
  let disposed = false;
  let reading = false;
  let dragged = false;

  function close(): void {
    void computerUsePort().computerUse.closePermissionHelp();
  }

  async function read(): Promise<void> {
    if (reading || disposed) return;
    reading = true;
    try {
      if (props.sunshine) {
        const state = await computerUsePort().remoteDesktop.checkSetup(LOCAL_SERVER_ID);
        if (!disposed)
          setGranted(state[permission === "screen-recording" ? "screenRecording" : "accessibility"] === "allowed");
      } else if (permission === "screen-recording") {
        const access = await computerUsePort().computerUse.hasScreenRecordingAccess();
        if (!disposed) setGranted(access);
      } else {
        const state = await computerUsePort().computerUse.getState();
        if (!disposed) setGranted(state.permissions.some((entry) => entry.id === permission && entry.granted));
      }
    } catch {
      if (!disposed) setGranted(false);
    } finally {
      reading = false;
    }
  }

  async function readApp(): Promise<void> {
    try {
      const next = await computerUsePort().computerUse.getPermissionApp();
      if (!disposed) setApp(next);
    } catch {}
  }

  async function reveal(): Promise<void> {
    setError(null);
    try {
      await computerUsePort().computerUse.revealPermissionApp();
    } catch (cause) {
      setError(errorMessage(cause, t("computerUse.help.revealFailed")));
    }
  }

  const needsGuide = () => granted() === false && app() !== null;

  function setGuideVisible(visible: boolean): void {
    void computerUsePort()
      .computerUse.setPermissionGuideVisible(visible)
      .catch(() => undefined);
  }

  createEffect(needsGuide, setGuideVisible);

  async function openSettings(): Promise<void> {
    setError(null);
    setOpening(true);
    try {
      await computerUsePort().computerUse.reopenPermissionPane(permission);
      if (!disposed && needsGuide()) setGuideVisible(true);
    } catch (cause) {
      setError(errorMessage(cause, t("computerUse.error.openSettings")));
    } finally {
      setOpening(false);
    }
  }

  function startDrag(event: DragEvent): void {
    event.preventDefault();
    dragged = true;
    setError(null);
    void computerUsePort()
      .computerUse.startPermissionAppDrag()
      .catch((cause) => setError(errorMessage(cause, t("computerUse.help.dragFailed"))));
  }

  const closeOnEscape = (event: KeyboardEvent) => {
    if (event.key === "Escape") close();
  };

  window.addEventListener("keydown", closeOnEscape);
  const refreshOnFocus = () => void read();
  const timer = props.sunshine ? undefined : setInterval(() => void read(), POLL_INTERVAL_MS);
  window.addEventListener("focus", refreshOnFocus);

  onSettled(() => {
    void read();
    void readApp();
  });
  onCleanup(() => {
    disposed = true;
    clearInterval(timer);
    window.removeEventListener("focus", refreshOnFocus);
    window.removeEventListener("keydown", closeOnEscape);
  });

  return (
    <main class="computer-use-help" aria-labelledby="computer-use-help-title">
      <div class="computer-use-help-actions">
        <IconButton
          variant="ghost"
          label={t("settings.testNotification.openSettings")}
          tooltip={t(help.pane)}
          loading={opening()}
          onClick={() => void openSettings()}
        >
          <Settings />
        </IconButton>
        <Show
          when={needsGuide()}
          fallback={
            <Show
              when={granted()}
              fallback={
                <span class="computer-use-result-icon">
                  <PermissionIcon aria-hidden="true" />
                </span>
              }
            >
              <Button class="computer-use-result-icon" type="button" variant="ghost" onClick={close}>
                <Check aria-hidden="true" />
                {t("common.done")}
              </Button>
            </Show>
          }
        >
          <Button
            type="button"
            variant="ghost"
            class="computer-use-drag-card"
            draggable="true"
            aria-label={t("computerUse.help.dragLabel", { name: name() })}
            title={t("computerUse.help.showInFinder")}
            onPointerDown={() => {
              dragged = false;
            }}
            onClick={(event) => {
              if (!dragged || event.detail === 0) void reveal();
            }}
            onDragStart={startDrag}
          >
            <Show when={app()?.iconDataUrl} fallback={<PermissionIcon aria-hidden="true" />}>
              {(source) => <img src={source()} alt="" draggable="false" />}
            </Show>
            <strong>
              <bdi>{name()}</bdi>
            </strong>
            <GripVertical aria-hidden="true" />
          </Button>
        </Show>
        <IconButton variant="ghost" label={t("common.close")} onClick={close}>
          <X />
        </IconButton>
      </div>
      <div class="computer-use-help-body">
        <h1 id="computer-use-help-title" aria-live="polite">
          {granted()
            ? t("computerUse.help.enabled", { permission: t(help.title) })
            : t("computerUse.help.title", { permission: t(help.title) })}
        </h1>
        <Show when={error()}>{(message) => <p role="alert">{message()}</p>}</Show>
        <Show
          when={!granted()}
          fallback={
            <Show when={permission === "screen-recording" && !props.sunshine}>
              <Show when={props.screenAsk}>
                <p>{t("computerUse.help.select", { shortcut: shortcutLabel("askScreen", t) })}</p>
              </Show>
              <p>{t("computerUse.help.reopen", { name: name() })}</p>
            </Show>
          }
        >
          <p>{t("computerUse.help.enableApp", { name: name() })}</p>
          <Show when={app()}>
            <p>{t("computerUse.help.ifMissing")}</p>
          </Show>
        </Show>
      </div>
    </main>
  );
}
