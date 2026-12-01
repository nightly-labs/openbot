import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/extension";

export const messages = {
  "extension.home.settings": "Réglages",
  "extension.browser.shareTabs": "Partager les onglets du navigateur",
  "extension.browser.shareTabsDescription":
    "Permettez aux agents de voir les titres et adresses de vos onglets ouverts sans paramètres de requête, et de demander avant d’utiliser un onglet.",
} as const satisfies PartialTranslation<typeof source>;
