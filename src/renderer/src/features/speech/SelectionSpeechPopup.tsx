import {
  SELECTION_POPUP_BUTTON_SIZE,
  SELECTION_POPUP_GROWTH,
  type SelectionPopupAction,
  type SelectionPopupState,
} from "@openbot/contracts/ipc";
import { Button, Settings, Volume2, X } from "@openbot/ui";
import { StopIcon } from "@openbot/ui/features/conversation/ConversationIcons";
import { VoiceWaveform } from "@openbot/ui/features/conversation/VoiceRecordingMorph";
import { createMotion, LIQUID_CLOSE, LIQUID_OPEN, stagedCurve } from "@openbot/ui/liquid";
import { useText } from "@openbot/ui/text";
import { clamp } from "@openbot/ui/utils";
import { createSignal, onSettled } from "solid-js";
import { speechPort } from "./speech-port";

const SILENCE: readonly number[] = Array.from({ length: 34 }, () => 0);

function playerMotion(popup: HTMLDivElement, onClosed: (id: number) => void) {
  const width = popup.offsetWidth;
  const height = popup.offsetHeight;
  const motion = createMotion(render);
  const open = motion.spring(0, LIQUID_OPEN);
  let origin: SelectionPopupState["origin"];
  let closing: number | undefined;

  function render() {
    const progress = Math.max(0, open.value);
    const stretch = stagedCurve(progress, 0, 0.12, 1);
    const across = stretch <= 1 ? stretch : 1 + (stretch - 1) * 0.24;
    const up = stagedCurve(progress, 0, 0.7, 1);
    popup.style.width = `${width + SELECTION_POPUP_GROWTH.width * across}px`;
    popup.style.height = `${height + SELECTION_POPUP_GROWTH.height * up}px`;
    popup.style.transform = origin ? `translate(${origin.x * (1 - across)}px, ${origin.y * (1 - up)}px)` : "none";
    popup.style.setProperty("--player-open", String(clamp(progress, 0, 1)));
    popup.style.setProperty("--player-width", String(clamp(across, 0, 1)));
    popup.style.opacity = origin && !open.target ? String(clamp((progress - 0.28) / 0.45, 0, 1)) : "1";
    if (closing !== undefined && progress <= 0.28) {
      const id = closing;
      closing = undefined;
      open.jump(0);
      onClosed(id);
    }
  }

  function show(next: SelectionPopupState) {
    if (next.closing) {
      closing = next.id;
      open.to(0, undefined, LIQUID_CLOSE);
    } else {
      closing = undefined;
      origin = next.origin;
      if (next.reading) open.to(1, undefined, LIQUID_OPEN);
      else open.jump(0);
    }
    render();
    if (open.value !== open.target) motion.kick();
  }

  return { width, show, stop: motion.stop };
}

export function SelectionSpeechPopup() {
  const { t } = useText();
  const port = speechPort().selectionSpeech;
  const [state, setState] = createSignal<SelectionPopupState | null>(null);
  const [levels, setLevels] = createSignal(SILENCE);
  const reading = () => state()?.reading === true;
  const label = () => t(reading() ? "chat.actions.stopReading" : "chat.actions.readAloud");
  let popup!: HTMLDivElement;

  onSettled(() => {
    let lastId: number | undefined;
    const player = playerMotion(popup, (id) => act("dismiss", id));
    const off = port.onPopup((next) => {
      const level = next.level;
      if (level !== undefined) {
        if (next.id === lastId) setLevels((previous) => [...previous.slice(1), level]);
        return;
      }
      if (lastId !== next.id && !next.closing) setLevels(SILENCE);
      lastId = next.id;
      setState(next);
      player.show(next);
    });
    void port.popupReady(player.width).catch(() => undefined);
    return () => {
      off();
      player.stop();
    };
  });

  function act(action: SelectionPopupAction["action"], id = state()?.id) {
    if (id !== undefined) void port.popupAction({ id, action }).catch(() => undefined);
  }

  return (
    <div
      class="selection-speech-popup"
      ref={popup}
      style={{ "--player-button-size": `${SELECTION_POPUP_BUTTON_SIZE}px` }}
      data-reading={reading() ? "true" : "false"}
    >
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={label()}
        title={label()}
        onClick={() => act(reading() ? "stop" : "read")}
      >
        <span class="selection-speech-start" aria-hidden="true">
          <Volume2 />
        </span>
        <span class="selection-speech-stop" aria-hidden="true">
          <StopIcon />
        </span>
      </Button>
      <span class="selection-speech-wave" aria-hidden="true" data-preparing={levels() === SILENCE ? "" : undefined}>
        <VoiceWaveform levels={levels()} />
      </span>
      <Button
        type="button"
        size="icon-sm"
        variant="ghost"
        aria-label={t("app.rail.settings")}
        title={t("app.rail.settings")}
        onClick={() => act("settings")}
      >
        <Settings aria-hidden="true" />
      </Button>
      <Button
        type="button"
        size="icon-sm"
        variant="ghost"
        aria-label={t("common.close")}
        title={t("common.close")}
        onClick={() => act("dismiss")}
      >
        <X aria-hidden="true" />
      </Button>
    </div>
  );
}
