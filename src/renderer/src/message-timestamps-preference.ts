import { createSignal } from "solid-js";

const SHOW_MESSAGE_TIMESTAMPS_STORAGE_KEY = "openbot:show-message-timestamps";
const SHOW_MESSAGE_TIMESTAMPS_ATTRIBUTE = "data-openbot-show-timestamps";

let unsavedPreference: boolean | undefined;

export function readShowMessageTimestamps(): boolean {
  if (unsavedPreference !== undefined) return unsavedPreference;
  try {
    return window.localStorage.getItem(SHOW_MESSAGE_TIMESTAMPS_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

function writeShowMessageTimestamps(show: boolean): void {
  try {
    window.localStorage.setItem(SHOW_MESSAGE_TIMESTAMPS_STORAGE_KEY, String(show));
    unsavedPreference = undefined;
  } catch {
    unsavedPreference = show;
  }
}

function applyShowMessageTimestampsAttribute(show: boolean): void {
  if (typeof document === "undefined") return;
  document.documentElement.toggleAttribute(SHOW_MESSAGE_TIMESTAMPS_ATTRIBUTE, show);
}

const initialShowMessageTimestamps = readShowMessageTimestamps();
applyShowMessageTimestampsAttribute(initialShowMessageTimestamps);

const [showMessageTimestamps, setShowMessageTimestampsSignal] = createSignal(initialShowMessageTimestamps);

function readStorageIntoSignal(event: StorageEvent): void {
  if (event.key !== null && event.key !== SHOW_MESSAGE_TIMESTAMPS_STORAGE_KEY) return;
  const next = readShowMessageTimestamps();
  applyShowMessageTimestampsAttribute(next);
  setShowMessageTimestampsSignal(next);
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", readStorageIntoSignal);
  import.meta.hot?.dispose(() => {
    window.removeEventListener("storage", readStorageIntoSignal);
  });
}

export function useShowMessageTimestamps(): () => boolean {
  return showMessageTimestamps;
}

export function setShowMessageTimestamps(show: boolean): void {
  writeShowMessageTimestamps(show);
  applyShowMessageTimestampsAttribute(show);
  setShowMessageTimestampsSignal(show);
}
