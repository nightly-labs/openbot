import { router } from "expo-router";
import { Alert } from "react-native";
import { currentText } from "@/shared/lib/text";
import { useVoiceSettings } from "./voice-settings";

function openReplyVoices(): void {
  router.push({ pathname: "/settings/voice-models", params: { kind: "speak" } });
}

export function showReplyVoiceMissing(): void {
  const { t } = currentText();
  const modelMissing = useVoiceSettings.getState().engine === "supertonic";
  Alert.alert(
    t("mobile.chat.liveVoice.voiceMissingTitle"),
    t(modelMissing ? "mobile.chat.liveVoice.voiceModelMissing" : "mobile.chat.liveVoice.voiceNotReady"),
    [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("mobile.chat.composer.voiceSettings"), onPress: openReplyVoices },
    ],
  );
}
