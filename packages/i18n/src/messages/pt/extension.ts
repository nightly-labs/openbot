import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/extension";

export const messages = {
  "extension.home.settings": "Configurações",
  "extension.browser.shareTabs": "Compartilhar abas do navegador",
  "extension.browser.shareTabsDescription":
    "Permite que agentes vejam títulos e endereços das abas abertas sem parâmetros de consulta e perguntem antes de usar uma aba.",
} as const satisfies PartialTranslation<typeof source>;
