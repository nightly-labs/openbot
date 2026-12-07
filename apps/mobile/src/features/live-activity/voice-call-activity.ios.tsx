import { requireOptionalNativeModule } from "expo";
import type { VoiceCallActivityLoader } from "./voice-call-activity.types";

export const voiceCallActivity: VoiceCallActivityLoader = () => {
  if (!requireOptionalNativeModule("ExpoWidgets")) return null;
  const widgets: typeof import("./voice-call-activity-widgets.ios") = require("./voice-call-activity-widgets.ios");
  return widgets.voiceCallActivity();
};
