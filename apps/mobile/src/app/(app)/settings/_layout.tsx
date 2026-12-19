import { Stack } from "expo-router/stack";
import { useCSSVariable } from "uniwind";
import { CAR_NAME_KEY } from "@/features/car-play/car-play-native";
import { sheetStackOptions } from "@/shared/components/sheet-page-stack";
import { sheetBackHaptics } from "@/shared/lib/sheet-back-haptics";
import { useText } from "@/shared/lib/text";

export const unstable_settings = { anchor: "index" };

export default function SettingsLayout() {
  const { t } = useText();
  const background = String(useCSSVariable("--openbot-bg-sheet"));
  return (
    <Stack screenListeners={sheetBackHaptics} screenOptions={sheetStackOptions(background)}>
      <Stack.Screen name="index" options={{ title: t("mobile.app.route.settings") }} />
      <Stack.Screen name="proactivity" options={{ title: t("followUps.title") }} />
      <Stack.Screen name="proactivity-options" options={{ title: t("followUps.data") }} />
      <Stack.Screen name="proactivity-primary" options={{ title: t("followUps.primary") }} />
      <Stack.Screen name="proactivity-sources" options={{ title: t("followUps.sources") }} />
      <Stack.Screen name="proactivity-edit" options={{ title: t("common.edit") }} />
      <Stack.Screen name="profile" options={{ title: t("mobile.app.route.profile") }} />
      <Stack.Screen name="appearance" options={{ title: t("mobile.settings.appearance.title") }} />
      <Stack.Screen name="app-icon" options={{ title: t("mobile.settings.appearance.appIcon") }} />
      <Stack.Screen name="animations" options={{ title: t("mobile.settings.animations.title") }} />
      <Stack.Screen name="language" options={{ title: t("mobile.settings.language.title") }} />
      <Stack.Screen name="voice" options={{ title: t("mobile.settings.voice.title") }} />
      <Stack.Screen name="voice-models" options={{ title: t("mobile.settings.voice.recognition.title") }} />
      <Stack.Screen name="voice-languages" options={{ title: t("mobile.settings.voice.languages.title") }} />
      <Stack.Screen name="voice-choice" options={{ title: t("mobile.settings.voice.voice") }} />
      <Stack.Screen name="elevenlabs" options={{ title: t("mobile.settings.voice.elevenLabs.title") }} />
      <Stack.Screen name="groq" options={{ title: t("mobile.settings.voice.groq.title") }} />
      <Stack.Screen name="voice-model-setup" options={{ title: t("mobile.settings.voice.title") }} />
      <Stack.Screen name="voice-profile" options={{ title: t("mobile.settings.voice.profile.title") }} />
      <Stack.Screen name="voice-carplay" options={{ title: t(CAR_NAME_KEY) }} />
      <Stack.Screen name="elevenlabs-key" options={{ title: t("mobile.settings.voice.elevenLabs.key") }} />
      <Stack.Screen name="voice-server" options={{ title: t("mobile.settings.voice.server.title") }} />
      <Stack.Screen name="quick-actions" options={{ title: t("mobile.settings.quickActions.title") }} />
      <Stack.Screen name="shortcuts" options={{ title: t("mobile.settings.shortcuts.title") }} />
      <Stack.Screen name="shortcut-agent" options={{ title: t("mobile.settings.shortcuts.agent") }} />
      <Stack.Screen name="widgets" options={{ title: t("mobile.widget.custom.settings.title") }} />
      <Stack.Screen name="widget" options={{ title: t("mobile.widget.custom.settings.detailTitle") }} />
      <Stack.Screen name="widget-sizes" options={{ title: t("mobile.widget.custom.settings.sizesTitle") }} />
      <Stack.Screen name="widget-rename" options={{ title: t("mobile.widget.custom.settings.renameTitle") }} />
      <Stack.Screen name="widget-template" options={{ title: t("mobile.widget.custom.settings.templates") }} />
      <Stack.Screen name="haptics" options={{ title: t("mobile.settings.feedback.haptics") }} />
      <Stack.Screen name="notifications" options={{ title: t("mobile.settings.notifications.title") }} />
      <Stack.Screen name="notification-exception" options={{ title: t("mobile.settings.notifications.title") }} />
      <Stack.Screen name="notification-sound" options={{ title: t("mobile.settings.notifications.sound") }} />
      <Stack.Screen name="privacy" options={{ title: t("mobile.settings.privacy.title") }} />
      <Stack.Screen name="app-lock" options={{ title: t("mobile.appLock.title") }} />
      <Stack.Screen name="app-lock-pin" options={{ title: t("mobile.appLock.pinSetup.title") }} />
      <Stack.Screen name="sessions" options={{ title: t("mobile.app.route.accountSessions") }} />
      <Stack.Screen name="billing" options={{ title: t("mobile.settings.billing.title") }} />
      <Stack.Screen name="server-plans" options={{ title: t("mobile.settings.offers.serverTitle") }} />
      <Stack.Screen name="credits" options={{ title: t("mobile.settings.credits.title") }} />
      <Stack.Screen name="credits-balances" options={{ title: t("mobile.settings.credits.balances") }} />
      <Stack.Screen name="credits-buy" options={{ title: t("mobile.settings.offers.creditsTitle") }} />
      <Stack.Screen name="credits-move" options={{ title: t("mobile.settings.credits.move.title") }} />
      <Stack.Screen name="credits-limit" options={{ title: t("mobile.settings.credits.title") }} />
      <Stack.Screen name="credits-activity" options={{ title: t("mobile.settings.credits.history") }} />
      <Stack.Screen name="invite" options={{ title: t("mobile.settings.invite.title") }} />
      <Stack.Screen name="about" options={{ title: t("mobile.app.route.about") }} />
      <Stack.Screen name="support" options={{ title: t("mobile.app.route.support") }} />
      <Stack.Screen name="support-log" options={{ title: t("mobile.app.route.supportLog") }} />
      <Stack.Screen name="conversations" options={{ title: t("mobile.settings.conversations.title") }} />
      <Stack.Screen name="hidden-chats" options={{ title: t("mobile.app.route.hiddenChats") }} />
      <Stack.Screen name="crop-photo" options={{ title: t("mobile.app.route.cropPhoto") }} />
    </Stack>
  );
}
