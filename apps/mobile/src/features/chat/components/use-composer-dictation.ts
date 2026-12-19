import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { router } from "expo-router";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { AppState, BackHandler, Keyboard } from "react-native";
import { Easing, ReduceMotion, type SharedValue, useSharedValue, withTiming } from "react-native-reanimated";
import { speechNative } from "@/features/voice/model/speech-native";
import { type DictationPhase, noWordsNotice } from "../model/voice-dictation";
import { modelCaptureAvailable, showNotice } from "./use-model-dictation";
import { useVoiceDictation } from "./use-voice-dictation";

export interface ComposerDictation {
  available: boolean;
  active: boolean;
  busy: boolean;
  phase: DictationPhase;
  level: SharedValue<number>;
  presence: SharedValue<number>;
  start: () => boolean;
  finish: () => Promise<boolean>;
  finishDraft: () => Promise<string | null>;
}

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
const PRESENCE_MS = 220;

export function useComposerDictation({
  enabled,
  focused,
  readDraft,
  onDraft,
}: {
  enabled: boolean;
  focused: boolean;
  readDraft: () => string;
  onDraft: (text: string) => void;
}): ComposerDictation {
  const [active, setActive] = useState(false);
  const activeRef = useRef(false);
  const readDraftRef = useRef(readDraft);
  useEffect(() => {
    readDraftRef.current = readDraft;
  });
  const dictatedRef = useRef<string | null>(null);
  const sendWaits = useRef(false);
  const presence = useSharedValue(0);
  const dictation = useVoiceDictation({
    enabled,
    onDraft: (text) => {
      dictatedRef.current = text;
      onDraft(text);
    },
  });
  const { start: listen, finish: stop, phase } = dictation;

  const moveTo = useCallback(
    (next: boolean) => {
      activeRef.current = next;
      setActive(next);
      presence.set(
        withTiming(next ? 1 : 0, { duration: PRESENCE_MS, easing: EASE_OUT, reduceMotion: ReduceMotion.System }),
      );
    },
    [presence],
  );

  const start = useCallback(() => {
    const draft = readDraftRef.current();
    if (activeRef.current || !listen(draft)) return false;
    dictatedRef.current = draft;
    moveTo(true);
    return true;
  }, [listen, moveTo]);

  const finish = useCallback(async () => {
    if (!activeRef.current) return true;
    moveTo(false);
    if ((await stop()) !== "empty" || sendWaits.current || AppState.currentState !== "active") return true;
    showNotice(noWordsNotice);
    return false;
  }, [moveTo, stop]);

  const finishDraft = useCallback(async () => {
    if (activeRef.current) moveTo(false);
    sendWaits.current = true;
    const end = await stop().finally(() => {
      sendWaits.current = false;
    });
    return end === "incomplete" ? null : (dictatedRef.current ?? readDraftRef.current());
  }, [moveTo, stop]);

  const previousPhase = useRef(phase);
  useEffect(() => {
    const ended = previousPhase.current !== "idle" && phase === "idle";
    previousPhase.current = phase;
    if (ended && activeRef.current) moveTo(false);
  }, [phase, moveTo]);

  const keepAwakeTag = useId();
  useEffect(() => {
    if (!active) return;
    activateKeepAwakeAsync(keepAwakeTag).catch(() => {});
    return () => {
      deactivateKeepAwake(keepAwakeTag).catch(() => {});
    };
  }, [active, keepAwakeTag]);

  useEffect(() => {
    if (!active || !focused) return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      void finish();
      return true;
    });
    return () => subscription.remove();
  }, [active, focused, finish]);

  const { available, level } = dictation;
  return useMemo(
    () => ({
      available,
      active,
      busy: active || phase === "stopping",
      phase,
      level,
      presence,
      start,
      finish,
      finishDraft,
    }),
    [available, active, phase, level, presence, start, finish, finishDraft],
  );
}

export function openDictationSettings(): void {
  Keyboard.dismiss();
  if (modelCaptureAvailable()) router.push({ pathname: "/settings/voice-models", params: { kind: "listen" } });
  else router.push("/settings/voice");
}

export function useComposerDictationWithSettings(dictation: ComposerDictation): ComposerDictation {
  return useMemo(
    () =>
      !dictation.available && (!speechNative || modelCaptureAvailable())
        ? {
            ...dictation,
            available: true,
            start: () => {
              openDictationSettings();
              return false;
            },
          }
        : dictation,
    [dictation],
  );
}
