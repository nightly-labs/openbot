import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/mobile/share";

export const messages = {
  "mobile.share.signInTitle": "Masuk untuk berbagi",
  "mobile.share.signInDescription":
    "Pindai kode QR di OpenBot pada komputer Anda. Lalu Anda dapat memilih agen atau kanal yang menerima apa yang Anda bagikan.",
  "mobile.share.reading": "Membaca yang Anda bagikan…",
  "mobile.share.readFailedTitle": "Tidak dapat membaca kiriman",
  "mobile.share.readFailed": "OpenBot tidak dapat membaca yang Anda bagikan. Bagikan lagi.",
  "mobile.share.content": "Untuk dibagikan",
  "mobile.share.footer":
    "Chat terbuka dengan konten ini di kolom pesan. Tidak ada yang terkirim sampai Anda mengirimnya.",
  "mobile.share.sendFooter": "OpenBot mengirim ini, lalu membuka chat.",
  "mobile.share.lastUsed": "Terakhir dipakai",
  "mobile.share.noAgents": "Tidak ada agen atau kanal",
  "mobile.share.chooseAgent": "Pilih chat",
  "mobile.share.action": "Bagikan ke {name}",
  "mobile.share.extension.send": "Kirim",
  "mobile.share.extension.footer": "OpenBot mengirim ini sekarang. Aplikasi tidak terbuka.",
  "mobile.share.extension.message": "Tambahkan pesan",
  "mobile.share.extension.sending": "Mengirim ke {name}…",
  "mobile.share.extension.sent": "Terkirim ke {name}",
  "mobile.share.extension.failed": "OpenBot tidak dapat mengirim ini. Buka aplikasi untuk mengirimnya dari sana.",
  "mobile.share.extension.unconfirmed": "Server tidak mengonfirmasi pesan. Periksa chat sebelum mengirimnya lagi.",
  "mobile.share.extension.openApp": "Buka OpenBot",
} as const satisfies PartialTranslation<typeof source>;
