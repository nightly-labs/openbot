import { createSignal } from "solid-js";

const SHOW_FILE_CHANGES_STORAGE_KEY = "openbot:show-file-changes";

let unsavedPreference: boolean | undefined;

export function readShowFileChanges(): boolean {
  if (unsavedPreference !== undefined) return unsavedPreference;
  try {
    const stored = window.localStorage.getItem(SHOW_FILE_CHANGES_STORAGE_KEY);
    return stored === null ? true : stored === "true";
  } catch {
    return true;
  }
}

function writeShowFileChanges(show: boolean): void {
  try {
    window.localStorage.setItem(SHOW_FILE_CHANGES_STORAGE_KEY, String(show));
    unsavedPreference = undefined;
  } catch {
    unsavedPreference = show;
  }
}

const [showFileChanges, setShowFileChangesSignal] = createSignal(readShowFileChanges());

function readStorageIntoSignal(event: StorageEvent): void {
  if (event.key !== null && event.key !== SHOW_FILE_CHANGES_STORAGE_KEY) return;
  setShowFileChangesSignal(readShowFileChanges());
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", readStorageIntoSignal);
  import.meta.hot?.dispose(() => {
    window.removeEventListener("storage", readStorageIntoSignal);
  });
}

export function useShowFileChanges(): () => boolean {
  return showFileChanges;
}

export function setShowFileChanges(show: boolean): void {
  writeShowFileChanges(show);
  setShowFileChangesSignal(show);
}
