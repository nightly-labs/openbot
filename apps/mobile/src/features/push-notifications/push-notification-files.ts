import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { type NativeModule, requireOptionalNativeModule } from "expo";
import type { File } from "expo-file-system";
import type { UnopenedNotification } from "./push-notifications-native.types";

declare class PushKeysModule extends NativeModule {
  writeAtomically(uri: string, text: string): void;
}

const native = requireOptionalNativeModule<PushKeysModule>("OpenBotPushKeys");

export const KEYS_FILE = "push-notifications.json";
export const UNOPENED_FILE = "push-notification-failures.json";

export function writeKeysFile(file: File, text: string): void {
  if (file.exists && file.textSync() === text) return;
  if (native) native.writeAtomically(file.uri, text);
  else file.writeSync(text);
}

export function takeUnopened(file: File | null): readonly UnopenedNotification[] {
  if (!file?.exists) return [];
  const text = file.textSync();
  file.delete();
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return [];
  }
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) =>
    isDynamicRecord(entry) &&
    typeof entry.time === "number" &&
    typeof entry.reason === "string" &&
    typeof entry.servers === "number"
      ? [{ time: entry.time, reason: entry.reason, servers: entry.servers }]
      : [],
  );
}
