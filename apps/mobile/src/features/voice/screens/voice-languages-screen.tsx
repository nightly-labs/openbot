import type { MobileTranslate } from "@openbot/i18n/mobile";
import { Stack } from "expo-router";
import { Typography } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import Check from "lucide-react-native/icons/check";
import { useState } from "react";
import { localeName } from "@/features/chat/model/language-names";
import {
  SettingsContent,
  SettingsNote,
  SettingsRow,
  SettingsSection,
} from "@/features/settings/components/settings-content";
import { SaveError } from "@/shared/components/save-error";
import { SheetFormField } from "@/shared/components/sheet-form-field";
import { haptics } from "@/shared/lib/haptics";
import { isIOS } from "@/shared/lib/platform";
import { useText } from "@/shared/lib/text";
import { PREFERENCE_LANGUAGES, usePreferredLanguages } from "../model/voice-models";
import { saveVoiceSettings } from "../model/voice-settings";

export function languageListText(codes: readonly string[], t: MobileTranslate): string {
  const names = codes.map((code) => localeName(code, t) ?? code);
  const [first = "", second] = names;
  if (second === undefined) return first;
  if (names.length === 2) return t("mobile.settings.voice.languages.two", { first, second });
  return t("mobile.settings.voice.languages.more", { first, second, count: names.length - 2 });
}

export function useLanguageListText(codes: readonly string[]): string {
  const { t } = useText();
  return languageListText(codes, t);
}

export function VoiceLanguagesScreen() {
  const { t } = useText();
  const ink = String(useThemeColor("foreground"));
  const languages = usePreferredLanguages();
  const [search, setSearch] = useState("");
  const [error, setError] = useState<{ text: string; cause: unknown } | null>(null);
  const words = search.trim().toLocaleLowerCase().split(/\s+/u).filter(Boolean);
  const named = PREFERENCE_LANGUAGES.flatMap((code) => {
    const name = localeName(code, t);
    return name ? [{ code, name }] : [];
  }).sort((left, right) => left.name.localeCompare(right.name));
  const matches = named.filter((language) =>
    words.every((word) => `${language.name} ${language.code}`.toLocaleLowerCase().includes(word)),
  );
  const chosen = languages.flatMap((code) => matches.filter((language) => language.code === code));
  const rest = matches.filter((language) => !languages.includes(language.code));
  const toggle = (code: string) => {
    const next = languages.includes(code) ? languages.filter((language) => language !== code) : [...languages, code];
    if (next.length === 0) return;
    void haptics.selection();
    setError(null);
    void saveVoiceSettings({ preferredLanguages: next }).catch((cause: unknown) => {
      setError({ text: t("mobile.settings.saveFailed"), cause });
      void haptics.notification("error");
    });
  };
  const row = ({ code, name }: { code: string; name: string }) => {
    const checked = languages.includes(code);
    return (
      <SettingsRow
        key={code}
        checked={checked}
        multiple
        disclosure={false}
        disabled={checked && languages.length === 1}
        trailing={checked ? <Check size={18} color={ink} /> : null}
        onPress={() => toggle(code)}
      >
        <Typography.Paragraph>{name}</Typography.Paragraph>
      </SettingsRow>
    );
  };
  const placeholder = t("mobile.settings.voice.languages.search");
  return (
    <SettingsContent>
      <Stack.Screen options={{ title: t("mobile.settings.voice.languages.title") }} />
      {isIOS ? (
        <Stack.SearchBar
          placeholder={placeholder}
          autoCapitalize="none"
          hideWhenScrolling={false}
          hideNavigationBar={false}
          onChangeText={(event) => setSearch(event.nativeEvent.text)}
          onCancelButtonPress={() => setSearch("")}
        />
      ) : (
        <SheetFormField
          label={placeholder}
          hideLabel
          appearance="soft"
          placeholder={placeholder}
          autoCapitalize="none"
          autoCorrect={false}
          value={search}
          onChangeText={setSearch}
        />
      )}
      <SaveError error={error?.text ?? null} cause={error?.cause} className="px-4" />
      {chosen.length > 0 ? (
        <SettingsSection
          title={t("mobile.settings.voice.languages.chosen")}
          footer={t("mobile.settings.voice.languages.footer")}
        >
          {chosen.map(row)}
        </SettingsSection>
      ) : null}
      {rest.length > 0 ? (
        <SettingsSection title={t("mobile.settings.voice.languages.all")}>{rest.map(row)}</SettingsSection>
      ) : null}
      {matches.length === 0 ? <SettingsNote>{t("mobile.settings.voice.languages.noMatches")}</SettingsNote> : null}
    </SettingsContent>
  );
}
