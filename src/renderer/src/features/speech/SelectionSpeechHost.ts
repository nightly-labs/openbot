import type { SelectionSpeechRequest, SelectionSpeechResult } from "@openbot/contracts/ipc";
import { toast } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createEffect, onSettled } from "solid-js";
import { selectionShortcut } from "../../global-shortcut-preference";
import { usePlatform } from "../../platform";
import { selectionSpeechControls } from "./selection-speech-preference";
import { readAloud, setSelectionPlaybackRate, stopSelectionSpeech } from "./speech-playback";
import { speechPort } from "./speech-port";
import { stopSpokenReply } from "./speech-replies";

const TOAST_ID = "selection-speech";

export function SelectionSpeechHost(props: { onOpenSettings: () => void }) {
  if (!window.openbot?.selectionSpeech) return null;
  const port = speechPort().selectionSpeech;
  const platform = usePlatform();
  const { t } = useText();
  let generation = 0;
  let active: SelectionSpeechRequest | null = null;
  const stop = () => {
    active = null;
    stopSelectionSpeech();
    toast.dismiss(TOAST_ID);
  };
  const finish = (id: number, outcome: SelectionSpeechResult["outcome"]) => {
    if (active?.id !== id) return;
    stop();
    void port.finish({ id, outcome }).catch(() => undefined);
  };
  const play = async (request: SelectionSpeechRequest) => {
    const { id, text, language, speed } = request;
    stopSpokenReply();
    const current = { ...request };
    active = current;
    toast(t("settings.shortcuts.command.readSelection"), {
      id: TOAST_ID,
      duration: Number.POSITIVE_INFINITY,
      action: { label: t("chat.actions.stopReading"), onClick: () => finish(id, "finished") },
    });
    await readAloud(text, language, {
      selectionId: id,
      speed,
      onPartComplete: (characters) => {
        current.text = current.text.slice(characters).trimStart();
      },
    });
    finish(id, "finished");
  };

  createEffect(
    () =>
      platform.appInfoLoadedFromHost()
        ? {
            key: selectionShortcut.shortcut(),
            change: selectionShortcut.pending(),
            controls: selectionSpeechControls(),
          }
        : undefined,
    (next) => {
      if (!next) return;
      const request = ++generation;
      void port.configure(next.key ? { shortcut: next.key, controls: next.controls } : null).then(
        (status) => {
          if (request === generation) selectionShortcut.configured(status, next.change);
        },
        () => {
          if (request === generation) selectionShortcut.configured("unavailable", next.change);
        },
      );
    },
  );

  onSettled(() => {
    const unsubscribeSettings = port.onOpenSettings(() => props.onOpenSettings());
    const unsubscribeControls = port.onControls(({ id, speed, voice }) => {
      if (!active) {
        void port.finish({ id, outcome: "finished" }).catch(() => undefined);
        return;
      }
      if (id === active.id) {
        setSelectionPlaybackRate(id, speed);
        return;
      }
      const next = { ...active, id, speed, voice };
      void play(next).catch(() => finish(id, "failed"));
    });
    const unsubscribe = port.onReading((request) => {
      stop();
      if (request) void play(request).catch(() => finish(request.id, "failed"));
    });
    return () => {
      generation++;
      unsubscribeSettings();
      unsubscribeControls();
      unsubscribe();
      stop();
      void port.configure(null).catch(() => undefined);
    };
  });

  return null;
}
