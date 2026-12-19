import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/plugin";

export const messages = {
  "plugin.link.website": "Situs web",
  "plugin.link.privacyPolicy": "Kebijakan Privasi",
  "plugin.link.terms": "Ketentuan Layanan",
  "plugin.copyLink": "Salin tautan",
  "plugin.askPrompt": "Tanya {name}: {prompt}",
  "plugin.section.skills": "Skill",
  "plugin.section.information": "Informasi",
  "plugin.info.developer": "Developer",
  "plugin.info.category": "Kategori",
  "plugin.info.version": "Versi",
  "plugin.uninstallDialog.title": "Putuskan {name}?",
  "plugin.uninstallDialog.description":
    "Ini menghapus apa yang diinstal {name} di komputer ini. Tidak ada hal lain di host ini atau di agen ini yang berubah.",
  "plugin.uninstallDialog.confirm": "Putuskan",
  "plugin.uninstallDialog.appsLabel": "Aplikasi yang akan dihapus, {number}",
  "plugin.uninstallDialog.appsTitle": "Aplikasi yang dihapus dari host ini",
  "plugin.uninstallDialog.appsNote":
    "Alatnya tidak lagi tersedia, dan login apa pun yang disimpan OpenBot untuknya akan dilupakan.",
  "plugin.uninstallDialog.skillsLabel": "Skill yang akan dihapus, {number}",
  "plugin.uninstallDialog.skillsTitle": "Skill yang dihapus dari {agentName}",
} as const satisfies PartialTranslation<typeof source>;
