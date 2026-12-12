import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/messaging";

export const messages = {
  "error.messaging.notConnected": "Ruang kerja Slack ini tidak terhubung.",
  "error.messaging.unsupported": "Komputer ini tidak dapat terhubung ke Slack.",
  "error.messaging.relayUnavailable":
    "OpenBot tidak dapat menerima peristiwa Slack di komputer ini. Masuk, beri nama komputer ini, lalu coba lagi.",
  "error.messaging.discordNotConnected": "Server Discord ini tidak terhubung.",
  "error.messaging.discordUnsupported": "Komputer ini tidak dapat terhubung ke Discord.",
  "error.messaging.discordRelayUnavailable":
    "OpenBot tidak dapat menerima peristiwa Discord di komputer ini. Masuk, beri nama komputer ini, lalu coba lagi.",
  "error.messaging.discordRolesUnsupported": "OpenBot belum dapat menampilkan daftar peran Discord. Coba lagi nanti.",
  "error.messaging.telegramNotConnected": "Chat Telegram ini tidak terhubung.",
  "error.messaging.telegramUnsupported": "Komputer ini tidak dapat terhubung ke Telegram.",
  "error.messaging.telegramRelayUnavailable":
    "OpenBot tidak dapat menjangkau Telegram di komputer ini. Masuk, beri nama komputer ini, lalu coba lagi.",
  "error.messaging.telegramRelayUnreachable":
    "OpenBot tidak dapat terhubung ke layanannya dari komputer ini. Periksa koneksi internet, VPN, proxy, atau firewall, lalu coba lagi.",
  "error.messaging.telegramRelayCertificate":
    "OpenBot tidak dapat membuat koneksi aman ke layanannya dari komputer ini. Hal ini dapat disebabkan oleh software keamanan yang memindai lalu lintas HTTPS, atau tanggal dan waktu yang salah di komputer ini. Periksa keduanya, lalu coba lagi.",
  "error.messaging.telegramServiceUnavailable": "OpenBot tidak dapat menghubungkan Telegram sekarang. Coba lagi nanti.",
  "error.messaging.whatsappNotConnected": "Nomor WhatsApp ini tidak terhubung.",
  "error.messaging.whatsappUnsupported": "Komputer ini tidak dapat terhubung ke WhatsApp.",
  "error.messaging.whatsappTooManySenders": "Satu nomor WhatsApp dapat mengizinkan hingga 200 kontak dan grup.",
  "error.messaging.whatsappNumberNotFound":
    "Nomor ini tidak memiliki akun WhatsApp. Ketik nomor beserta kode negaranya, misalnya +44 7700 900123.",
  "error.messaging.whatsappSenderNotFound": "Kontak atau grup ini tidak ada di daftar sekarang.",
  "error.messaging.whatsappRequestEnded":
    "Permintaan ini telah berakhir. Minta orang tersebut menulis lagi untuk mendapatkan kode baru.",
  "error.messaging.whatsappAgentUnsupported": "Komputer ini tidak dapat menghubungkan agen WhatsApp.",
  "error.messaging.whatsappAgentAgentMissing": "Agen ini sudah tidak ada. Pilih agen lain.",
  "error.messaging.whatsappAgentTokenRefused":
    "WhatsApp tidak menerima kunci API ini. Salin lagi kunci dari WhatsApp → Settings → Agents, atau buat kunci baru.",
  "error.messaging.whatsappAgentUnreachable":
    "OpenBot tidak dapat menjangkau WhatsApp sekarang. Periksa koneksi internet, lalu coba lagi.",
  "error.messaging.whatsappAgentLimit":
    "WhatsApp mengizinkan hingga 5 agen. Putuskan satu di sini, lalu hubungkan kunci yang baru.",
  "error.messaging.memoryLimit":
    "Ruang kerja yang terhubung dapat memiliki hingga {limit} memori. Hapus satu terlebih dahulu.",
} as const satisfies PartialTranslation<typeof source>;
