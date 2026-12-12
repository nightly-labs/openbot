import { type CrossChannelReadPreference, DEFAULT_CROSS_CHANNEL_READ_PREFERENCE } from "@openbot/contracts/ipc";
import { isBoolean, isDynamicRecord } from "@openbot/contracts/runtime-values";
import { PreferenceStore } from "./preference-file";

export class CrossChannelReadPreferenceStore extends PreferenceStore<CrossChannelReadPreference> {
  constructor(path: string) {
    super({
      path,
      defaultValue: DEFAULT_CROSS_CHANNEL_READ_PREFERENCE,
      decode: (parsed) =>
        isDynamicRecord(parsed) && parsed.version === 1 && isBoolean(parsed.enabled)
          ? { enabled: parsed.enabled }
          : null,
    });
  }
}
