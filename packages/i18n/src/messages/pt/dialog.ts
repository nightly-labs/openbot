import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/dialog";

export const messages = {
  "dialog.chooseSiteDirectory": "Escolher o diretório de um site estático",
  "dialog.chooseAgentFolder": "Escolha uma pasta para {agent}",
  "dialog.chooseChannelFolder": "Escolha uma pasta para {channel}",
  "dialog.chooseAgentExclusion": "Escolha uma pasta que {agent} não deve alterar",
  "dialog.chooseSkill": "Escolher uma pasta de habilidade ou ZIP",
  "dialog.filter.skillPackages": "Pacotes de habilidade",
  "dialog.filter.images": "Imagens",
  "dialog.filter.supportedFiles": "Arquivos aceitos",
  "dialog.filter.attachment": "Anexo",
  "dialog.filter.zipArchive": "Arquivo compactado ZIP",
  "dialog.filter.jsonDocument": "Arquivo JSON",
  "dialog.chooseAgentExport": "Escolher uma exportação de agente",
  "dialog.filter.agentExports": "Exportações de agente",
  "dialog.saveExportSkill": "Salvar habilidade de exportação",
  "dialog.saveTransfer": "Salvar o arquivo de transferência",
  "dialog.chooseTransfer": "Escolher um arquivo de transferência",
  "dialog.filter.transfer": "Arquivos de transferência do OpenBot",
  "dialog.saveWorkflow": "Salvar o arquivo do fluxo de trabalho",
  "dialog.filter.workflow": "Arquivos de fluxo de trabalho do OpenBot",
  "dialog.chooseExternalLinkApp": "Escolha um navegador",
  "dialog.filter.applications": "Aplicativos",
} as const satisfies PartialTranslation<typeof source>;
