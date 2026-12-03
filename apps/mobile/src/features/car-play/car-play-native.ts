import { type NativeModule, requireOptionalNativeModule } from "expo";
import { useSyncExternalStore } from "react";
import { AppRegistry } from "react-native";
import { isAndroid } from "@/shared/lib/platform";
import { resetCarPictures } from "./model/car-pictures";
import {
  type CarAlert,
  type CarCommand,
  type CarScreen,
  type CarSnapshot,
  decodeCarCommand,
} from "./model/car-protocol";

declare class CarPlayModule extends NativeModule<{
  onCarPlayCommand: (event: { command: string }) => void;
  onCarPlayState: (event: { connected: boolean }) => void;
  onCarPlaySpeech: (event: { token: string; done: boolean }) => void;
}> {
  connected(): boolean;
  update(snapshot: string): void;
  show(screen: string | null): void;
  alert(alert: string): void;
  speak(token: string, text: string, language: string): void;
  stopSpeaking(): void;
  ready?(): void;
}

const CAR_SESSION_TASK = "OpenBotCarSession";

export const CAR_NAME_KEY = isAndroid
  ? "mobile.settings.voice.carPlay.androidTitle"
  : "mobile.settings.voice.carPlay.title";

const native = requireOptionalNativeModule<CarPlayModule>(isAndroid ? "OpenBotAndroidAuto" : "OpenBotCarPlay");

export const carPlaySupported = native !== null;

export type CarCommandHandler = (command: CarCommand) => void;

let installed = false;
let connected = false;
let handler: CarCommandHandler | null = null;
let speechSequence = 0;
let sentSnapshot: string | null = null;
let sentScreen: string | null = null;
const waiting: CarCommand[] = [];
const listeners = new Set<() => void>();
const speeches = new Map<string, (done: boolean) => void>();

function setConnected(next: boolean) {
  if (next === connected) return;
  connected = next;
  if (!next) {
    sentScreen = null;
    for (const finish of speeches.values()) finish(false);
    speeches.clear();
  }
  for (const listener of listeners) listener();
}

export function installCarPlay(): void {
  if (installed || !native) return;
  installed = true;
  native.addListener("onCarPlayCommand", ({ command }) => {
    const decoded = decodeCarCommand(command);
    if (!decoded) return;
    if (handler) handler(decoded);
    else waiting.push(decoded);
  });
  native.addListener("onCarPlayState", (event) => setConnected(event.connected));
  native.addListener("onCarPlaySpeech", ({ token, done }) => {
    const finish = speeches.get(token);
    if (!finish) return;
    speeches.delete(token);
    finish(done);
  });
  setConnected(native.connected());
  if (isAndroid) {
    AppRegistry.registerHeadlessTask(CAR_SESSION_TASK, () => untilCarDisconnects);
    native.ready?.();
  }
}

function untilCarDisconnects(): Promise<void> {
  if (native) setConnected(native.connected());
  return new Promise((resolve) => {
    const check = () => {
      if (connected) return;
      listeners.delete(check);
      resolve();
    };
    listeners.add(check);
    check();
  });
}

export function setCarPlayCommandHandler(next: CarCommandHandler): () => void {
  handler = next;
  for (const command of waiting.splice(0)) next(command);
  return () => {
    if (handler === next) handler = null;
  };
}

function subscribeConnected(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useCarPlayConnected(): boolean {
  return useSyncExternalStore(subscribeConnected, () => connected);
}

export function onCarPlayConnected(listener: () => void): () => void {
  const check = () => {
    if (connected) listener();
  };
  check();
  return subscribeConnected(check);
}

export function sendCarSnapshot(snapshot: CarSnapshot): void {
  if (!native) return;
  const text = JSON.stringify(snapshot);
  if (text === sentSnapshot) return;
  sentSnapshot = text;
  native.update(text);
}

export function showCarScreen(screen: CarScreen | null): void {
  if (!native) return;
  const text = screen ? JSON.stringify(screen) : null;
  if (text === sentScreen) return;
  sentScreen = text;
  native.show(text);
}

export function showCarAlert(alert: CarAlert): void {
  native?.alert(JSON.stringify(alert));
}

export function speakInCar(text: string, language: string): Promise<boolean> {
  if (!native || !connected) return Promise.resolve(false);
  speechSequence += 1;
  const token = `speech-${speechSequence}`;
  const link = native;
  return new Promise((resolve) => {
    speeches.set(token, resolve);
    link.speak(token, text, language);
  });
}

export function stopCarSpeech(): void {
  native?.stopSpeaking();
}

export function resetCarPlay(signedOut: CarSnapshot): void {
  resetCarPictures();
  if (!native) return;
  handler = null;
  waiting.splice(0);
  sentScreen = null;
  native.show(null);
  sentSnapshot = null;
  sendCarSnapshot(signedOut);
}
