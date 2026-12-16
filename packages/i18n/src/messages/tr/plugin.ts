import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/plugin";

export const messages = {
  "plugin.link.website": "İnternet sitesi",
  "plugin.link.privacyPolicy": "Gizlilik Bildirimi",
  "plugin.link.terms": "Kullanım Koşulları",
  "plugin.copyLink": "Linki kopyala",
  "plugin.askPrompt": "{name} adlı ajana sor: {prompt}",
  "plugin.section.skills": "Becerileri",
  "plugin.section.information": "Bilgi",
  "plugin.info.developer": "Yapımcı",
  "plugin.info.category": "Kategorisi",
  "plugin.info.version": "Sürümü",

  "plugin.uninstallDialog.title": "{name} bağlantısı kesilsin mi?",
  "plugin.uninstallDialog.description":
    "Bu işlem, {name} uygulamasının bu bilgisayara kurduklarını kaldırır. Bu ana makinede veya bu ajanda başka hiçbir şey değişmez.",
  "plugin.uninstallDialog.confirm": "Bağlantıyı kes",
  "plugin.uninstallDialog.appsLabel": "Silinecek uygulamalar, {number}",
  "plugin.uninstallDialog.appsTitle": "Bu ana makineden çıkarılan uygulamalar",
  "plugin.uninstallDialog.appsNote":
    "Araçları kullanılamaz olur ve OpenBot'un onlar için sakladığı oturum bilgileri unutulur.",
  "plugin.uninstallDialog.skillsLabel": "Silinecek beceriler, {number}",
  "plugin.uninstallDialog.skillsTitle": "{agentName} ajanından çıkarılan beceriler",
} as const satisfies PartialTranslation<typeof source>;
