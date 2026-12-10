import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/dialog";

export const messages = {
  "dialog.chooseSiteDirectory": "Pilih direktori laman statik",
  "dialog.chooseAgentFolder": "Pilih folder untuk {agent}",
  "dialog.chooseChannelFolder": "Pilih folder untuk {channel}",
  "dialog.chooseAgentExclusion": "Pilih folder yang tidak boleh diubah oleh {agent}",
  "dialog.chooseSkill": "Pilih folder atau ZIP kemahiran",
  "dialog.filter.skillPackages": "Pakej kemahiran",
  "dialog.filter.images": "Imej",
  "dialog.filter.supportedFiles": "Fail disokong",
  "dialog.filter.attachment": "Lampiran",
  "dialog.filter.zipArchive": "Arkib ZIP",
  "dialog.filter.jsonDocument": "Dokumen JSON",
  "dialog.chooseAgentExport": "Pilih eksport ejen",
  "dialog.chooseHermesFolder": "Pilih folder Hermes",
  "dialog.filter.agentExports": "Eksport ejen",
  "dialog.chooseVaultCsv": "Pilih eksport kata laluan",
  "dialog.filter.csv": "Fail CSV",
  "dialog.saveExportSkill": "Simpan kemahiran eksport",
  "dialog.saveTransfer": "Simpan fail pemindahan",
  "dialog.chooseTransfer": "Pilih fail pemindahan",
  "dialog.filter.transfer": "Fail pemindahan OpenBot",
  "dialog.saveWorkflow": "Simpan fail aliran kerja",
  "dialog.filter.workflow": "Fail aliran kerja OpenBot",
  "dialog.chooseExternalLinkApp": "Pilih pelayar",
  "dialog.filter.applications": "Aplikasi",
} as const satisfies PartialTranslation<typeof source>;
