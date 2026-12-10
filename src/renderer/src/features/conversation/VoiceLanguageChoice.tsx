import { AUTOMATIC_VOICE_LANGUAGE, type VoiceLanguage, WHISPER_LANGUAGES } from "@openbot/contracts/ipc";
import { SearchSelect } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { defaultPreferredLanguages, VOICE_LANGUAGE_NAME } from "../settings/voice-model-catalog";

export function VoiceLanguageChoice(props: { onChoose: (language: VoiceLanguage) => void }) {
  const { t, format } = useText();
  const name = (language: VoiceLanguage) =>
    language === AUTOMATIC_VOICE_LANGUAGE ? t("settings.voice.language.automatic") : t(VOICE_LANGUAGE_NAME[language]);
  const computerLanguages = defaultPreferredLanguages([format.locale, ...navigator.languages]);
  const collator = new Intl.Collator(format.locale);
  const otherLanguages = WHISPER_LANGUAGES.filter((language) => !computerLanguages.includes(language)).sort(
    (left, right) => collator.compare(name(left), name(right)),
  );
  const options: VoiceLanguage[] = [...computerLanguages, AUTOMATIC_VOICE_LANGUAGE, ...otherLanguages];
  return (
    <SearchSelect<VoiceLanguage>
      options={options}
      value={null}
      label={name}
      optionTextValue={(language) => `${name(language)} ${language}`}
      placement="top-end"
      size="sm"
      aria-label={t("composer.voice.languageNotice.action")}
      onChange={props.onChoose}
    >
      <span class="ui-select-value" data-slot="select-value">
        {t("composer.voice.languageNotice.action")}
      </span>
    </SearchSelect>
  );
}
