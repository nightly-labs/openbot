const STORAGE_KEY = "openbot:voice-language-notice";

export function voiceLanguageNoticeShown(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) !== null;
  } catch {
    return true;
  }
}

export function markVoiceLanguageNoticeShown(): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, "shown");
  } catch {}
}

export function forgetVoiceLanguageNotice(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {}
}
