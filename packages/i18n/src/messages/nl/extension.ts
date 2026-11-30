import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/extension";

export const messages = {
  "extension.home.settings": "Instellingen",
  "extension.browser.shareTabs": "Browsertabbladen delen",
  "extension.browser.shareTabsDescription":
    "Laat agents titels en pagina-adressen van geopende tabbladen zonder queryparameters zien, en vraag eerst voordat een tabblad wordt gebruikt.",
} as const satisfies PartialTranslation<typeof source>;
