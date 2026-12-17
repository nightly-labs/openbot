import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/dialog";

export const messages = {
  "dialog.chooseSiteDirectory": "Seleziona la cartella di un sito statico",
  "dialog.chooseAgentFolder": "Scegli una cartella per {agent}",
  "dialog.chooseChannelFolder": "Scegli una cartella per {channel}",
  "dialog.chooseAgentExclusion": "Scegli una cartella che {agent} non deve modificare",
  "dialog.chooseSkill": "Scegli una cartella di skill o un file ZIP",
  "dialog.filter.skillPackages": "Pacchetti skill",
  "dialog.filter.images": "Immagini",
  "dialog.filter.supportedFiles": "File compatibili",
  "dialog.filter.attachment": "Allegato",
  "dialog.filter.zipArchive": "Archivio ZIP",
  "dialog.filter.jsonDocument": "Documento JSON",
  "dialog.chooseAgentExport": "Scegli un’esportazione di agente",
  "dialog.chooseHermesFolder": "Scegli la cartella Hermes",
  "dialog.filter.agentExports": "Esportazioni degli agenti",
  "dialog.chooseVaultCsv": "Scegli un'esportazione di password",
  "dialog.filter.csv": "File CSV",
  "dialog.saveExportSkill": "Salva la skill per l’esportazione",
  "dialog.saveTransfer": "Salva il file di trasferimento",
  "dialog.chooseTransfer": "Scegli un file di trasferimento",
  "dialog.filter.transfer": "File di trasferimento OpenBot",
  "dialog.saveWorkflow": "Salva il file del flusso di lavoro",
  "dialog.filter.workflow": "File dei flussi di lavoro OpenBot",
  "dialog.chooseExternalLinkApp": "Scegli un browser",
  "dialog.filter.applications": "Applicazioni",
} as const satisfies PartialTranslation<typeof source>;
