import { STILL_ICONS_ATTRIBUTE } from "@openbot/ui/document-rendering";
import { createSignal } from "solid-js";

const KEY = "openbot.icon-animations.v1";
const [enabled, setEnabled] = createSignal(true);

export { enabled as iconAnimations };

function apply(on: boolean) {
  document.documentElement.toggleAttribute(STILL_ICONS_ATTRIBUTE, !on);
  setEnabled(on);
}

export function syncIconAnimations() {
  const changed = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
    if (area === "local" && KEY in changes) apply(changes[KEY]?.newValue !== false);
  };
  chrome.storage.onChanged.addListener(changed);
  void chrome.storage.local.get(KEY).then(
    (values) => apply(values[KEY] !== false),
    () => undefined,
  );
  import.meta.hot?.dispose(() => chrome.storage.onChanged.removeListener(changed));
}

export function setIconAnimations(on: boolean) {
  apply(on);
  void chrome.storage.local.set({ [KEY]: on }).catch(() => undefined);
}
