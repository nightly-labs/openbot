import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/plugin";

export const messages = {
  "plugin.link.website": "Sito internet",
  "plugin.link.privacyPolicy": "Informativa privacy",
  "plugin.link.terms": "Condizioni del servizio",
  "plugin.copyLink": "Copia il link",
  "plugin.askPrompt": "Chiedi a {name}: {prompt}",
  "plugin.section.skills": "Skill",
  "plugin.section.information": "Dettagli",
  "plugin.info.developer": "Autore",
  "plugin.info.category": "Categoria",
  "plugin.info.version": "Versione",
  "plugin.uninstallDialog.title": "Vuoi scollegare {name}?",
  "plugin.uninstallDialog.description":
    "Questo rimuove ciò che {name} ha installato su questo computer. Nient’altro su questo host o su questo agente cambia.",
  "plugin.uninstallDialog.confirm": "Scollega",
  "plugin.uninstallDialog.appsLabel": "App da eliminare, {number}",
  "plugin.uninstallDialog.appsTitle": "App eliminate da questo host",
  "plugin.uninstallDialog.appsNote":
    "I loro strumenti non saranno più disponibili e ogni accesso che OpenBot aveva salvato per loro viene dimenticato.",
  "plugin.uninstallDialog.skillsLabel": "Skill da eliminare, {number}",
  "plugin.uninstallDialog.skillsTitle": "Skill eliminate da {agentName}",
} as const satisfies PartialTranslation<typeof source>;
