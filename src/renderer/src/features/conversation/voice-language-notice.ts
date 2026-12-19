import { currentText } from "@openbot/ui/text";
import { defaultPreferredLanguages } from "../settings/voice-model-catalog";

const STORAGE_KEY = "openbot:voice-language-notice";
const OTHER_LANGUAGE_STORAGE_KEY = "openbot:voice-language-notice:other-language";

function computerSpeaksOtherLanguage(): boolean {
  return defaultPreferredLanguages([currentText().format.locale, ...navigator.languages]).some(
    (language) => language !== "en",
  );
}

export function claimVoiceLanguageNotice(): boolean {
  const key = computerSpeaksOtherLanguage() ? OTHER_LANGUAGE_STORAGE_KEY : STORAGE_KEY;
  try {
    if (window.localStorage.getItem(key) !== null) return false;
    window.localStorage.setItem(STORAGE_KEY, "shown");
    window.localStorage.setItem(key, "shown");
    return true;
  } catch {
    return false;
  }
}
