import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { type NativeModule, requireOptionalNativeModule } from "expo";
import { type SupportLogLevel, supportLog } from "@/features/support/model/support-log";
import { pendingNavigation } from "@/shared/lib/pending-navigation";
import type { ShortcutOpenTarget } from "./model/shortcut-target";

export type ShortcutSendAnswer = "sent" | "failed" | "unconfirmed" | "declined";
export type ShortcutVoiceAnswer =
  | "started"
  | "declined"
  | "no-voice"
  | "not-ready"
  | "view-only"
  | "not-listening"
  | "no-handler";

const VOICE_HANDLER_WAIT_MS = 4_000;

export interface ShortcutSendRequest {
  serverId: string;
  agentId: string;
  text: string;
  clientMessageId: string;
}

export interface ShortcutVoiceRequest {
  serverId: string;
  agentId: string;
}

type ShortcutRequest = { kind: "send"; send: ShortcutSendRequest } | { kind: "voice"; voice: ShortcutVoiceRequest };

type ShortcutSendHandler = (request: ShortcutSendRequest) => Promise<ShortcutSendAnswer>;
type ShortcutVoiceHandler = (request: ShortcutVoiceRequest) => Promise<ShortcutVoiceAnswer>;

declare class ShortcutsModule extends NativeModule<{
  onShortcutOpen: (event: { payload: string }) => void;
  onShortcutSend: (event: { id: string; payload: string }) => void;
}> {
  readonly supported: boolean;
  listenForSends(listening: boolean): void;
  answerSend(id: string, outcome: ShortcutSendAnswer | ShortcutVoiceAnswer): void;
  log?(message: string): void;
  releaseMicrophoneHold?(): void;
  protectedDataAvailable?(): Promise<boolean>;
}

const native = requireOptionalNativeModule<ShortcutsModule>("OpenBotShortcuts");

export const shortcutsSupported = native?.supported === true;

export function logShortcutVoice(message: string, level: SupportLogLevel = "info"): void {
  native?.log?.(message);
  supportLog.add(level, "app", message);
}

function logVoiceLaunch(payload: string): void {
  let value: unknown;
  try {
    value = JSON.parse(payload);
  } catch {
    return;
  }
  if (!isDynamicRecord(value)) return;
  const activity = isString(value.activity) ? value.activity : "unknown";
  const microphone = isString(value.microphone) ? value.microphone : "unknown";
  const level = activity === "started" && microphone === "started" ? "info" : "warn";
  logShortcutVoice(`Shortcut voice launch: Live Activity ${activity}, microphone ${microphone}`, level);
}

export function releaseShortcutMicrophoneHold(): void {
  native?.releaseMicrophoneHold?.();
}

export function shortcutDataReadable(): Promise<boolean> {
  const check = native?.protectedDataAvailable;
  if (!native || !check) return Promise.resolve(false);
  return check.call(native).catch(() => false);
}

let voiceLaunched = false;
const voiceLaunchListeners = new Set<() => void>();

function noteVoiceLaunch(): void {
  if (voiceLaunched) return;
  voiceLaunched = true;
  for (const listener of voiceLaunchListeners) listener();
  voiceLaunchListeners.clear();
}

export function whenShortcutVoiceLaunch(listener: () => void): () => void {
  if (voiceLaunched) {
    listener();
    return () => undefined;
  }
  voiceLaunchListeners.add(listener);
  return () => {
    voiceLaunchListeners.delete(listener);
  };
}

function decodeOpenTarget(payload: string): ShortcutOpenTarget | null {
  let value: unknown;
  try {
    value = JSON.parse(payload);
  } catch {
    return null;
  }
  if (!isDynamicRecord(value)) return null;
  if (value.screen === "chat" && isString(value.agentId)) {
    const draft =
      isString(value.serverId) && isString(value.text) && value.text
        ? { serverId: value.serverId, text: value.text }
        : null;
    return { screen: "chat", agentId: value.agentId, draft };
  }
  if (value.screen === "voice" && isString(value.agentId) && isString(value.serverId))
    return { screen: "voice", agentId: value.agentId, serverId: value.serverId };
  return { screen: value.screen === "settings" ? "settings" : "home" };
}

function decodeRequest(payload: string): ShortcutRequest | null {
  let value: unknown;
  try {
    value = JSON.parse(payload);
  } catch {
    return null;
  }
  if (!isDynamicRecord(value)) return null;
  const { serverId, agentId, text, clientMessageId } = value;
  if (!isString(serverId) || !isString(agentId)) return null;
  if (value.kind === "voice") return { kind: "voice", voice: { serverId, agentId } };
  if (!isString(text) || !isString(clientMessageId)) return null;
  return { kind: "send", send: { serverId, agentId, text, clientMessageId } };
}

let voiceHandler: ShortcutVoiceHandler | null = null;
const voiceHandlerWaits = new Set<(handler: ShortcutVoiceHandler) => void>();

export function setShortcutVoiceHandler(handler: ShortcutVoiceHandler): () => void {
  voiceHandler = handler;
  for (const wait of [...voiceHandlerWaits]) wait(handler);
  return () => {
    if (voiceHandler === handler) voiceHandler = null;
  };
}

function nextVoiceHandler(): Promise<ShortcutVoiceHandler | null> {
  if (voiceHandler) return Promise.resolve(voiceHandler);
  return new Promise((resolve) => {
    const settle = (handler: ShortcutVoiceHandler | null) => {
      clearTimeout(timer);
      voiceHandlerWaits.delete(settle);
      resolve(handler);
    };
    const timer = setTimeout(() => settle(null), VOICE_HANDLER_WAIT_MS);
    voiceHandlerWaits.add(settle);
  });
}

function answerRequest(
  request: ShortcutRequest | null,
  send: ShortcutSendHandler,
): Promise<ShortcutSendAnswer | ShortcutVoiceAnswer> {
  if (!request) return Promise.resolve("declined");
  if (request.kind === "send") return send(request.send).catch((): "unconfirmed" => "unconfirmed");
  const voice = request.voice;
  return nextVoiceHandler()
    .then((handler): Promise<ShortcutVoiceAnswer> | ShortcutVoiceAnswer => {
      if (handler) return handler(voice);
      logShortcutVoice("Shortcut voice answer: no-handler", "warn");
      return "no-handler";
    })
    .catch((): "declined" => "declined");
}

let listening = false;
const opener = pendingNavigation<ShortcutOpenTarget>();

export function installShortcuts(): void {
  if (listening || !native) return;
  listening = true;
  native.addListener("onShortcutOpen", ({ payload }) => {
    const target = decodeOpenTarget(payload);
    if (target?.screen === "voice") {
      logVoiceLaunch(payload);
      noteVoiceLaunch();
    }
    opener.receive(target);
  });
}

export function setShortcutNavigator(open: (target: ShortcutOpenTarget) => void): () => void {
  return opener.setNavigator(open);
}

export function resetShortcuts(): void {
  opener.reset();
}

export function handleShortcutSends(send: ShortcutSendHandler): () => void {
  if (!native) return () => undefined;
  const module = native;
  const subscription = module.addListener("onShortcutSend", ({ id, payload }) => {
    void answerRequest(decodeRequest(payload), send).then((outcome) => module.answerSend(id, outcome));
  });
  module.listenForSends(true);
  return () => {
    module.listenForSends(false);
    subscription.remove();
  };
}
