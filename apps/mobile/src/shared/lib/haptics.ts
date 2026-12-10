import * as ExpoHaptics from "expo-haptics";
import { useHapticsPreference } from "../../features/settings/model/haptics";
import { isAndroid } from "./platform";

async function play(feedback: () => Promise<void>): Promise<void> {
  const { enabled, ready } = useHapticsPreference.getState();
  if (!ready || !enabled) return;
  try {
    await feedback();
  } catch {}
}

const IMPACT_STYLE = {
  light: ExpoHaptics.ImpactFeedbackStyle.Light,
  medium: ExpoHaptics.ImpactFeedbackStyle.Medium,
  heavy: ExpoHaptics.ImpactFeedbackStyle.Heavy,
  soft: ExpoHaptics.ImpactFeedbackStyle.Soft,
  rigid: ExpoHaptics.ImpactFeedbackStyle.Rigid,
} as const;

export type HoldTickStrength = "soft" | "light" | "medium" | "rigid";

export const haptics = {
  selection: (): Promise<void> => play(() => ExpoHaptics.selectionAsync()),
  impact: (style: keyof typeof IMPACT_STYLE = "light"): Promise<void> =>
    play(() => ExpoHaptics.impactAsync(IMPACT_STYLE[style])),
  holdTick: (strength: HoldTickStrength): Promise<void> =>
    play(() =>
      isAndroid
        ? ExpoHaptics.performAndroidHapticsAsync(
            strength === "soft" || strength === "light"
              ? ExpoHaptics.AndroidHaptics.Segment_Frequent_Tick
              : ExpoHaptics.AndroidHaptics.Segment_Tick,
          )
        : ExpoHaptics.impactAsync(IMPACT_STYLE[strength]),
    ),
  longPress: (): Promise<void> =>
    play(() =>
      isAndroid
        ? ExpoHaptics.performAndroidHapticsAsync(ExpoHaptics.AndroidHaptics.Long_Press)
        : ExpoHaptics.impactAsync(ExpoHaptics.ImpactFeedbackStyle.Medium),
    ),
  notification: (type: "success" | "warning" | "error" = "success"): Promise<void> =>
    play(() =>
      ExpoHaptics.notificationAsync(
        {
          success: ExpoHaptics.NotificationFeedbackType.Success,
          warning: ExpoHaptics.NotificationFeedbackType.Warning,
          error: ExpoHaptics.NotificationFeedbackType.Error,
        }[type],
      ),
    ),
};
