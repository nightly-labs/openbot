import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/extension";

export const messages = {
  "extension.home.settings": "Ustawienia",
  "extension.browser.shareTabs": "Udostępniaj karty przeglądarki",
  "extension.browser.shareTabsDescription":
    "Pozwól agentom widzieć tytuły otwartych kart i adresy stron bez parametrów zapytania oraz pytać przed użyciem karty.",
} as const satisfies PartialTranslation<typeof source>;
