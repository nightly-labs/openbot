import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/plugin";

export const messages = {
  "plugin.link.website": "Website",
  "plugin.link.privacyPolicy": "Política de Privacidade",
  "plugin.link.terms": "Termos de Serviço",
  "plugin.copyLink": "Copiar o link",
  "plugin.askPrompt": "Perguntar a {name}: {prompt}",
  "plugin.section.skills": "Habilidades",
  "plugin.section.information": "Detalhes",
  "plugin.info.developer": "Desenvolvedor",
  "plugin.info.category": "Categoria",
  "plugin.info.version": "Versão",
  "plugin.uninstallDialog.title": "Quer desconectar {name}?",
  "plugin.uninstallDialog.description":
    "Isso remove o que {name} instalou neste computador. Nada mais neste anfitrião ou neste agente muda.",
  "plugin.uninstallDialog.confirm": "Desconectar",
  "plugin.uninstallDialog.appsLabel": "Apps a remover, {number}",
  "plugin.uninstallDialog.appsTitle": "Apps removidos deste anfitrião",
  "plugin.uninstallDialog.appsNote":
    "As ferramentas deles deixam de estar disponíveis, e qualquer login que o OpenBot guardou para eles é esquecido.",
  "plugin.uninstallDialog.skillsLabel": "Habilidades a remover, {number}",
  "plugin.uninstallDialog.skillsTitle": "Habilidades tiradas de {agentName}",
} as const satisfies PartialTranslation<typeof source>;
