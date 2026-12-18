import { createSignal } from "solid-js";

const SHOW_ACP_NOTES_STORAGE_KEY = "openbot:show-acp-notes";

let unsavedPreference: boolean | undefined;

function readShowAcpNotes(): boolean {
  if (unsavedPreference !== undefined) return unsavedPreference;
  try {
    return window.localStorage.getItem(SHOW_ACP_NOTES_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

const [showAcpNotes, setShowAcpNotesSignal] = createSignal(readShowAcpNotes());

function readStorageIntoSignal(event: StorageEvent): void {
  if (event.key !== null && event.key !== SHOW_ACP_NOTES_STORAGE_KEY) return;
  setShowAcpNotesSignal(readShowAcpNotes());
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", readStorageIntoSignal);
  import.meta.hot?.dispose(() => {
    window.removeEventListener("storage", readStorageIntoSignal);
  });
}

export function useShowAcpNotes(): () => boolean {
  return showAcpNotes;
}

export function setShowAcpNotes(show: boolean): void {
  try {
    window.localStorage.setItem(SHOW_ACP_NOTES_STORAGE_KEY, String(show));
    unsavedPreference = undefined;
  } catch {
    unsavedPreference = show;
  }
  setShowAcpNotesSignal(show);
}
