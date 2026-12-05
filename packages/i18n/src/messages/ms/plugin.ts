import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/plugin";

export const messages = {
  "plugin.link.website": "Laman web",
  "plugin.link.privacyPolicy": "Dasar Privasi",
  "plugin.link.terms": "Terma Perkhidmatan",
  "plugin.copyLink": "Salin pautan",
  "plugin.askPrompt": "Tanya {name}: {prompt}",
  "plugin.section.skills": "Kemahiran",
  "plugin.section.information": "Maklumat",
  "plugin.info.developer": "Pembangun",
  "plugin.info.category": "Kategori",
  "plugin.info.version": "Versi",

  "plugin.uninstallDialog.title": "Putuskan sambungan {name}?",
  "plugin.uninstallDialog.description":
    "Ini membuang apa yang dipasang oleh {name} pada komputer ini. Tiada perkara lain pada hos ini atau pada ejen ini berubah.",
  "plugin.uninstallDialog.confirm": "Putuskan sambungan",
  "plugin.uninstallDialog.appsLabel": "Aplikasi untuk dibuang, {number}",
  "plugin.uninstallDialog.appsTitle": "Aplikasi dibuang daripada hos ini",
  "plugin.uninstallDialog.appsNote":
    "Alatnya tidak lagi tersedia, dan sebarang log masuk yang disimpan oleh OpenBot untuknya akan dilupakan.",
  "plugin.uninstallDialog.skillsLabel": "Kemahiran untuk dibuang, {number}",
  "plugin.uninstallDialog.skillsTitle": "Kemahiran dibuang daripada {agentName}",
} as const satisfies PartialTranslation<typeof source>;
