import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/extension";

export const messages = {
  "extension.home.settings": "Impostazioni",
  "extension.browser.shareTabs": "Condividi le schede del browser",
  "extension.browser.shareTabsDescription":
    "Consenti agli agenti di vedere titoli e indirizzi delle schede aperte senza parametri di query e di chiedere prima di usare una scheda.",
} as const satisfies PartialTranslation<typeof source>;
