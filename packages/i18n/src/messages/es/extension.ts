import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/extension";

export const messages = {
  "extension.home.settings": "Ajustes",
  "extension.browser.shareTabs": "Compartir pestañas del navegador",
  "extension.browser.shareTabsDescription":
    "Permite a los agentes ver los títulos y direcciones de tus pestañas abiertas sin parámetros de consulta, y preguntar antes de usar una pestaña.",
} as const satisfies PartialTranslation<typeof source>;
