import { type ScreenAskStatus, screenAskShortcutActive } from "@openbot/contracts/ipc";
import { Button, IconButton, Scan, X } from "@openbot/ui";
import { ScreenShortcutRecorder } from "@openbot/ui/features/settings/KeyboardShortcutsSettings";
import { defaultShortcut, resolveShortcut, type ShortcutChord } from "@openbot/ui/features/settings/keyboard-shortcuts";
import { useText } from "@openbot/ui/text";
import { createSignal, onSettled } from "solid-js";
import { setShortcut, shortcutEnvironment, useShortcutOverrides } from "../../keyboard-shortcut-preference";
import { screenAskPort } from "./screen-ask-port";

const SEEN = "openbot:screen-ask-welcome";

export function needsShortcutWelcome(): boolean {
  try {
    return shortcutEnvironment().platform === "darwin" && window.localStorage.getItem(SEEN) !== "seen";
  } catch {
    return false;
  }
}

export function markShortcutWelcomeSeen(): void {
  try {
    window.localStorage.setItem(SEEN, "seen");
  } catch {}
}

export function ScreenShortcutWelcome(props: { onDismiss: () => void }) {
  const { t } = useText();
  const environment = shortcutEnvironment();
  const overrides = useShortcutOverrides();
  const current = () => resolveShortcut("askScreen", overrides(), environment);
  const [unavailable, setUnavailable] = createSignal<ShortcutChord | null>(null);
  const { screenAsk } = screenAskPort();
  let request = 0;

  async function preview(key: ShortcutChord | null, save = false) {
    const id = ++request;
    const shortcut = save && !key ? defaultShortcut("askScreen", environment) : key;
    const status = await screenAsk.previewShortcut(shortcut).catch((): ScreenAskStatus => "unavailable");
    if (id !== request) return;
    const active = screenAskShortcutActive(status);
    setUnavailable(active ? null : shortcut);
    if (save && active) setShortcut("askScreen", key);
  }

  const control = {
    enabled: true,
    get unavailable() {
      return unavailable();
    },
    onRecordingChange(recording: boolean) {
      void preview(recording ? null : current());
    },
  };
  onSettled(() => {
    void preview(current());
  });

  return (
    <section class="screen-shortcut-welcome" aria-label={t("agent.screenAsk.title")}>
      <IconButton label={t("common.close")} variant="ghost" onClick={props.onDismiss}>
        <X aria-hidden="true" />
      </IconButton>
      <h1>{t("agent.screenAsk.title")}</h1>
      <p>{t("agent.screenAsk.welcome")}</p>
      <ScreenShortcutRecorder
        environment={environment}
        overrides={overrides()}
        screenAsk={control}
        onChange={(key) => void preview(key, true)}
      />
      <Button class="screen-shortcut-start" type="button" size="lg" onClick={props.onDismiss}>
        <Scan aria-hidden="true" />
        {t("agent.screenAsk.startSelection")}
      </Button>
    </section>
  );
}
