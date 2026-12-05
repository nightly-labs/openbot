import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/mobile/link";

export const messages = {
  "mobile.link.connectFailed": "OpenBot tidak dapat menyambung. Cuba lagi.",
  "mobile.link.invite.signInTitle": "Log masuk untuk menyertai pelayan ini",
  "mobile.link.invite.signInDescription":
    "Imbas kod QR dalam OpenBot pada komputer anda. Kemudian anda boleh menyemak jemputan.",
  "mobile.link.invite.cancel": "Batalkan jemputan",
  "mobile.link.pairing.title": "Sambungkan telefon ini",
  "mobile.link.pairing.alreadySignedIn":
    "Anda sudah log masuk. Log keluar dalam Tetapan sebelum menyambungkan akaun lain.",
  "mobile.link.pairing.description": "Teruskan hanya jika anda meminta pautan Mobile Connect ini daripada desktop anda.",
  "mobile.link.pairing.accountService":
    "Pautan ini bersambung ke perkhidmatan akaun di {origin}, bukan ke perkhidmatan akaun OpenBot.",
  "mobile.link.pairing.connect": "Sambung",
  "mobile.link.plugin.title": "Buka halaman pemalam",
  "mobile.link.plugin.description": "Lihat pemalam ini di laman web OpenBot.",
  "mobile.link.plugin.openFailed": "Tidak dapat membuka halaman pemalam.",
  "mobile.link.plugin.view": "Lihat pemalam",
  "mobile.link.unavailable.title": "Pautan tidak tersedia",
  "mobile.link.unavailable.description": "Pautan ini tidak sah, tidak lagi tersedia, atau tidak disokong pada mudah alih.",
  "mobile.link.template.signInTitle": "Log masuk untuk menambah ejen ini",
  "mobile.link.template.signInDescription":
    "Imbas kod QR dalam OpenBot pada komputer anda. Kemudian anda boleh menyemak ejen ini sebelum menambahnya.",
  "mobile.link.template.loading": "Memuatkan ejen…",
  "mobile.link.template.creator": "Oleh {name}",
  "mobile.link.template.section.instructions": "Arahan",
  "mobile.link.template.section.skills": "Kemahiran",
  "mobile.link.template.section.noSkills": "Tiada kemahiran.",
  "mobile.link.template.section.routines": "Rutin",
  "mobile.link.template.section.noRoutines": "Tiada rutin.",
  "mobile.link.template.skill.local": "Kemahiran tempatan (SKILL.md sahaja)",
  "mobile.link.template.skill.marketplace": "Kemahiran Marketplace, versi {version}",
  "mobile.link.template.server.title": "Tambah ke pelayan",
  "mobile.link.template.server.footer": "Hanya pelayan di mana anda pemilik atau pentadbir disenaraikan.",
  "mobile.link.template.server.updateRequired": "Kemas kini OpenBot pada pelayan ini untuk menambah ejen kongsi.",
  "mobile.link.template.server.none": "Anda mesti menjadi pemilik atau pentadbir pelayan untuk menambah ejen kongsi.",
  "mobile.link.template.install.action": "Tambah ejen",
  "mobile.link.template.install.pending": "Menambah…",
  "mobile.link.template.install.failed": "Tidak dapat menambah ejen.",
  "mobile.link.template.notFound.title": "Ejen tidak ditemui",
  "mobile.link.template.notFound.description": "Ejen kongsi ini tidak wujud, atau penciptanya telah menyahsiarkannya.",
  "mobile.link.template.error.title": "Tidak dapat memuatkan ejen",
  "mobile.link.template.error.loadFailed": "Tidak dapat membaca ejen kongsi. Cuba lagi.",
  "mobile.link.template.error.unsupported":
    "Pelayan ini tidak dapat menambah ejen kongsi. Kemas kini OpenBot pada komputer yang menjalankan pelayan.",
} as const satisfies PartialTranslation<typeof source>;
