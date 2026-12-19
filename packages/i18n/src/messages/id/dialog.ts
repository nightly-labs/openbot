import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/dialog";

export const messages = {
  "dialog.chooseSiteDirectory": "Pilih direktori situs statis",
  "dialog.chooseAgentFolder": "Pilih folder untuk {agent}",
  "dialog.chooseChannelFolder": "Pilih folder untuk {channel}",
  "dialog.chooseAgentExclusion": "Pilih folder yang tidak boleh diubah {agent}",
  "dialog.chooseSkill": "Pilih folder skill atau ZIP",
  "dialog.filter.skillPackages": "Paket skill",
  "dialog.filter.images": "Gambar",
  "dialog.filter.supportedFiles": "File yang didukung",
  "dialog.filter.attachment": "Lampiran",
  "dialog.filter.zipArchive": "Arsip ZIP",
  "dialog.filter.jsonDocument": "Dokumen JSON",
  "dialog.chooseAgentExport": "Pilih ekspor agen",
  "dialog.chooseHermesFolder": "Pilih folder Hermes",
  "dialog.filter.agentExports": "Ekspor agen",
  "dialog.chooseVaultCsv": "Pilih ekspor kata sandi",
  "dialog.filter.csv": "File CSV",
  "dialog.saveExportSkill": "Simpan skill ekspor",
  "dialog.saveTransfer": "Simpan file transfer",
  "dialog.chooseTransfer": "Pilih file transfer",
  "dialog.filter.transfer": "File transfer OpenBot",
  "dialog.saveWorkflow": "Simpan file alur kerja",
  "dialog.filter.workflow": "File alur kerja OpenBot",
  "dialog.chooseExternalLinkApp": "Pilih browser",
  "dialog.filter.applications": "Aplikasi",
} as const satisfies PartialTranslation<typeof source>;
