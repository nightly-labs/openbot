import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/mobile/link";

export const messages = {
  "mobile.link.connectFailed": "OpenBot tidak dapat terhubung. Coba lagi.",
  "mobile.link.invite.signInTitle": "Masuk untuk bergabung ke server ini",
  "mobile.link.invite.signInDescription":
    "Pindai kode QR di OpenBot pada komputer Anda. Lalu Anda dapat meninjau undangan.",
  "mobile.link.invite.cancel": "Batalkan undangan",
  "mobile.link.pairing.title": "Hubungkan ponsel ini",
  "mobile.link.pairing.alreadySignedIn": "Anda sudah masuk. Keluar di Pengaturan sebelum menghubungkan akun lain.",
  "mobile.link.pairing.description": "Lanjutkan hanya jika Anda meminta tautan Mobile Connect ini dari desktop Anda.",
  "mobile.link.pairing.accountService":
    "Tautan ini terhubung ke layanan akun di {origin}, bukan ke layanan akun OpenBot.",
  "mobile.link.pairing.connect": "Hubungkan",
  "mobile.link.plugin.title": "Buka halaman plugin",
  "mobile.link.plugin.description": "Lihat plugin ini di situs web OpenBot.",
  "mobile.link.plugin.openFailed": "Tidak dapat membuka halaman plugin.",
  "mobile.link.plugin.view": "Lihat plugin",
  "mobile.link.unavailable.title": "Tautan tidak tersedia",
  "mobile.link.unavailable.description":
    "Tautan ini tidak valid, sudah tidak tersedia, atau tidak didukung di perangkat seluler.",
  "mobile.link.unavailable.home": "Ke beranda",
  "mobile.link.template.signInTitle": "Masuk untuk menambahkan agen ini",
  "mobile.link.template.signInDescription":
    "Pindai kode QR di OpenBot pada komputer Anda. Lalu Anda dapat meninjau agen sebelum menambahkannya.",
  "mobile.link.template.loading": "Memuat agen…",
  "mobile.link.template.creator": "Oleh {name}",
  "mobile.link.template.section.instructions": "Instruksi",
  "mobile.link.template.section.skills": "Skill",
  "mobile.link.template.section.noSkills": "Tidak ada skill.",
  "mobile.link.template.section.routines": "Rutinitas",
  "mobile.link.template.section.noRoutines": "Tidak ada rutinitas.",
  "mobile.link.template.skill.local": "Skill lokal (hanya SKILL.md)",
  "mobile.link.template.skill.marketplace": "Skill Marketplace, versi {version}",
  "mobile.link.template.server.title": "Tambahkan ke server",
  "mobile.link.template.server.footer": "Hanya server tempat Anda menjadi pemilik atau admin yang ditampilkan.",
  "mobile.link.template.server.updateRequired": "Perbarui OpenBot di server ini untuk menambahkan agen bersama.",
  "mobile.link.template.server.none": "Anda harus menjadi pemilik atau admin server untuk menambahkan agen bersama.",
  "mobile.link.template.install.action": "Tambah agen",
  "mobile.link.template.install.pending": "Menambahkan…",
  "mobile.link.template.install.failed": "Tidak dapat menambahkan agen.",
  "mobile.link.template.notFound.title": "Agen tidak ditemukan",
  "mobile.link.template.notFound.description":
    "Agen bersama ini tidak ada, atau pembuatnya telah membatalkan publikasinya.",
  "mobile.link.template.error.title": "Tidak dapat memuat agen",
  "mobile.link.template.error.loadFailed": "Tidak dapat membaca agen bersama. Coba lagi.",
  "mobile.link.template.error.unsupported":
    "Server ini tidak dapat menambahkan agen bersama. Perbarui OpenBot di komputer yang menjalankan server.",
} as const satisfies PartialTranslation<typeof source>;
