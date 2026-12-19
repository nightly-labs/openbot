import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/remote";

export const messages = {
  "status.remote.setupMacOnly": "Penyiapan izin tersedia di macOS.",
  "status.remote.setupInstallHost": "Instal komponen host desktop jarak jauh, lalu periksa lagi.",
  "status.remote.setupUpdateRuntime": "Perbarui runtime desktop jarak jauh untuk memeriksa izin macOS.",
  "status.remote.setupCheckFailed":
    "Sunshine tidak dapat menyelesaikan pemeriksaan izin. Periksa sesi host, lalu coba lagi.",
  "status.remote.setupServiceFailed":
    "Layanan desktop jarak jauh tidak dapat dimulai. Pastikan pengguna macOS ini memiliki sesi GUI yang aktif.",
  "status.remote.connectingSunshine": "Menghubungkan melalui Sunshine…",
  "status.remote.switchingMonitor": "Mengganti monitor yang dibagikan…",
  "status.remote.controlConnected": "Kontrol jarak jauh terhubung.",
  "status.remote.controlFailed": "Kontrol jarak jauh gagal.",
  "status.remote.stagePreferences": "Memuat preferensi chat lokal: {reason}",
  "status.remote.stageConnection": "Menghubungkan ke desktop: {reason}",
  "status.remote.stageCompatibility": "Memeriksa kompatibilitas desktop: {reason}",
  "status.remote.stageAgents": "Memuat agen: {reason}",
  "status.remote.stageReads": "Memuat status baca: {reason}",
  "status.remote.suspendedDetail": "Perbarui OpenBot Mobile atau aplikasi desktop sebelum menghubungkan.\n{detail}",
  "status.remote.cooldownDetail":
    "Koneksi gagal setelah {limit} percobaan. Mencoba lagi dalam {minutes}:{seconds}.\n{detail}",
  "status.remote.cooldown": "Koneksi gagal setelah {limit} percobaan. Mencoba lagi dalam {minutes}:{seconds}.",
  "status.remote.connectionLostDetail": { other: "Koneksi terputus. Mencoba lagi dalam {count} dtk.\n{detail}" },
  "status.remote.connectionLost": { other: "Koneksi terputus. Mencoba lagi dalam {count} dtk." },
  "status.remote.attemptFailedDetail": { other: "Percobaan koneksi gagal. Mencoba lagi dalam {count} dtk.\n{detail}" },
  "status.remote.attemptFailed": { other: "Percobaan koneksi gagal. Mencoba lagi dalam {count} dtk." },
  "status.remote.reconnectingDetail": { other: "Menghubungkan ulang {attempt}/{count}\n{detail}" },
  "status.remote.reconnecting": { other: "Menghubungkan ulang {attempt}/{count}" },
  "status.remote.messageCut":
    "[{size} MB dari pesan ini tidak ditampilkan di perangkat ini. Buka di komputer yang menjalankan server untuk membaca seluruhnya.]",
} as const satisfies PartialTranslation<typeof source>;
