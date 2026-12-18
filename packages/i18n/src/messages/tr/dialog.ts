import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/dialog";

export const messages = {
  "dialog.chooseSiteDirectory": "Statik sitenin bulunduğu dizini seçin",
  "dialog.chooseAgentFolder": "{agent} için bir klasör seçin",
  "dialog.chooseChannelFolder": "{channel} için bir klasör seçin",
  "dialog.chooseAgentExclusion": "{agent} adlı ajanın değiştirmemesi gereken klasörü seç",
  "dialog.chooseSkill": "Beceri klasörü ya da ZIP seçin",
  "dialog.filter.skillPackages": "Beceri paketleri",
  "dialog.filter.images": "Resimler",
  "dialog.filter.supportedFiles": "Desteklenen dosya türleri",
  "dialog.filter.attachment": "Ek",
  "dialog.filter.zipArchive": "ZIP arşivi",
  "dialog.filter.jsonDocument": "JSON dokümanı",
  "dialog.chooseAgentExport": "Dışa aktarılmış bir ajan seçin",
  "dialog.chooseHermesFolder": "Hermes klasörünü seçin",
  "dialog.filter.agentExports": "Dışa aktarılan ajanlar",
  "dialog.chooseVaultCsv": "Bir şifre dışa aktarımı seçin",
  "dialog.filter.csv": "CSV dosyaları",
  "dialog.saveExportSkill": "Dışa aktarma becerisini kaydedin",
  "dialog.saveTransfer": "Aktarım dosyasını kaydet",
  "dialog.chooseTransfer": "Bir aktarım dosyası seçin",
  "dialog.filter.transfer": "OpenBot aktarım dosyaları",
  "dialog.saveWorkflow": "İş akışı dosyasını kaydet",
  "dialog.filter.workflow": "OpenBot iş akışı dosyaları",
  "dialog.chooseExternalLinkApp": "Tarayıcı seçin",
  "dialog.filter.applications": "Uygulamalar",
} as const satisfies PartialTranslation<typeof source>;
