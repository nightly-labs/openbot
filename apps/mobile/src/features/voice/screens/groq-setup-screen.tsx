import { Stack } from "expo-router";
import { usePreventRemove } from "expo-router/react-navigation";
import { Typography } from "heroui-native";
import Trash2 from "lucide-react-native/icons/trash-2";
import { useState } from "react";
import { Linking, View } from "react-native";
import { SettingsContent, SettingsRow, SettingsSection } from "@/features/settings/components/settings-content";
import { RowIcon } from "@/features/settings/components/settings-row-icon";
import { SaveError } from "@/shared/components/save-error";
import { SheetFormField } from "@/shared/components/sheet-form-field";
import { SheetSaveAction } from "@/shared/components/sheet-save-action";
import { haptics } from "@/shared/lib/haptics";
import { showConfirmSheet } from "@/shared/lib/state-feedback";
import { currentText, useText } from "@/shared/lib/text";
import { checkGroqKey, GroqError } from "../model/groq";
import { removeGroqKey, saveGroqKey, useVoiceSettings } from "../model/voice-settings";

const KEY_MAX_LENGTH = 512;
const KEYS_PAGE = "https://console.groq.com/keys";

const FAILURES = {
  "invalid-key": "mobile.settings.voice.groq.keyRefused",
  network: "mobile.settings.voice.groq.network",
  failed: "mobile.settings.voice.groq.failed",
} as const;

export function GroqSetupScreen() {
  const { t } = useText();
  const hasKey = useVoiceSettings((state) => state.hasGroqKey);
  const [key, setKey] = useState("");
  const [state, setState] = useState<{
    phase: "idle" | "saving";
    error: { text: string; cause: unknown } | null;
  }>({
    phase: "idle",
    error: null,
  });
  const saving = state.phase === "saving";
  usePreventRemove(saving, () => undefined);
  const trimmed = key.trim();

  const save = async () => {
    setState({ phase: "saving", error: null });
    try {
      await checkGroqKey(trimmed);
      await saveGroqKey(trimmed);
      void haptics.notification("success");
      setKey("");
      setState({ phase: "idle", error: null });
    } catch (error) {
      void haptics.notification("error");
      setState({
        phase: "idle",
        error: {
          text: t(error instanceof GroqError ? FAILURES[error.code] : "mobile.settings.saveFailed"),
          cause: error,
        },
      });
    }
  };

  const remove = () =>
    showConfirmSheet(t("mobile.settings.voice.groq.removeTitle"), t("mobile.settings.voice.groq.removeBody"), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("mobile.settings.voice.groq.removeKey"),
        style: "destructive",
        onPress: () => {
          void removeGroqKey().catch((cause: unknown) =>
            setState({ phase: "idle", error: { text: currentText().t("mobile.settings.voice.removeFailed"), cause } }),
          );
        },
      },
    ]);

  return (
    <SettingsContent>
      <Stack.Screen options={{ title: t("mobile.settings.voice.groq.title") }} />
      {hasKey ? (
        <>
          <SettingsSection footer={t("mobile.settings.voice.groq.footer")}>
            <SettingsRow supportingText={t("mobile.settings.voice.groq.keySaved")}>
              <Typography.Paragraph>{t("mobile.settings.voice.groq.key")}</Typography.Paragraph>
            </SettingsRow>
          </SettingsSection>
          <SettingsSection>
            <SettingsRow leading={<RowIcon icon={Trash2} tone="danger" />} disclosure={false} onPress={remove}>
              <Typography.Paragraph className="text-danger-text">
                {t("mobile.settings.voice.groq.removeKey")}
              </Typography.Paragraph>
            </SettingsRow>
          </SettingsSection>
        </>
      ) : (
        <>
          <SheetSaveAction
            dirty={Boolean(trimmed)}
            canSave={trimmed.length > 0 && trimmed.length <= KEY_MAX_LENGTH}
            pending={saving}
            label={t("mobile.settings.voice.groq.saveKey")}
            pendingLabel={t("mobile.settings.voice.groq.testing")}
            onSave={() => void save()}
          />
          <View className="gap-2">
            <SheetFormField
              label={t("mobile.settings.voice.groq.key")}
              placeholder={t("mobile.settings.voice.groq.keyPlaceholder")}
              value={key}
              editable={!saving}
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry
              maxLength={KEY_MAX_LENGTH}
              hint={t("mobile.settings.voice.groq.keyHint")}
              onChangeText={setKey}
              onSubmitEditing={() => {
                if (trimmed && !saving) void save();
              }}
              returnKeyType="done"
            />
          </View>
          <SettingsSection footer={t("mobile.settings.voice.groq.footer")}>
            <SettingsRow onPress={() => void Linking.openURL(KEYS_PAGE).catch(() => undefined)}>
              <Typography.Paragraph>{t("mobile.settings.voice.groq.getKey")}</Typography.Paragraph>
            </SettingsRow>
          </SettingsSection>
        </>
      )}
      <SaveError error={state.error?.text ?? null} cause={state.error?.cause} className="px-4" />
    </SettingsContent>
  );
}
