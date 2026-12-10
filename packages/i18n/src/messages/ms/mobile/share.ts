import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/mobile/share";

export const messages = {
  "mobile.share.signInTitle": "Log masuk untuk berkongsi",
  "mobile.share.signInDescription":
    "Imbas kod QR dalam OpenBot pada komputer anda. Kemudian anda boleh memilih ejen yang menerima perkara yang anda kongsi.",
  "mobile.share.reading": "Membaca perkara yang anda kongsi…",
  "mobile.share.readFailed": "OpenBot tidak dapat membaca perkara yang anda kongsi. Kongsi semula.",
  "mobile.share.content": "Untuk dikongsi",
  "mobile.share.footer": "Sembang dibuka dengan ini dalam medan mesej. Tiada apa yang dihantar sehingga anda menghantarnya.",
  "mobile.share.sendFooter": "OpenBot menghantar ini kepada ejen, kemudian membuka sembang.",
  "mobile.share.lastUsed": "Terakhir digunakan",
  "mobile.share.noAgents": "Tiada ejen",
  "mobile.share.chooseAgent": "Pilih ejen",
  "mobile.share.action": "Kongsi dengan {name}",
  "mobile.share.extension.send": "Hantar",
  "mobile.share.extension.footer": "OpenBot menghantar ini kepada ejen sekarang. Aplikasi tidak dibuka.",
  "mobile.share.extension.message": "Tambah mesej",
  "mobile.share.extension.sending": "Menghantar kepada {name}…",
  "mobile.share.extension.sent": "Dihantar kepada {name}",
  "mobile.share.extension.failed": "OpenBot tidak dapat menghantar ini. Buka aplikasi untuk menghantarnya dari sana.",
  "mobile.share.extension.unconfirmed":
    "Pelayan tidak mengesahkan mesej tersebut. Lihat dalam sembang sebelum anda menghantarnya semula.",
  "mobile.share.extension.openApp": "Buka OpenBot",
} as const satisfies PartialTranslation<typeof source>;
