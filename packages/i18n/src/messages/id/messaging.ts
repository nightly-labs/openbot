import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/messaging";

export const messages = {
  "messaging.help.invalid_token":
    "Slack tidak lagi menerima OpenBot di ruang kerja ini. Mungkin OpenBot telah dicopot. Hubungkan ruang kerja lagi.",
  "messaging.help.secret_storage_unavailable":
    "OpenBot tidak dapat membaca token tersimpan di komputer ini. Putuskan ruang kerja, lalu hubungkan lagi.",
  "messaging.help.relay_unavailable":
    "OpenBot tidak dapat menerima peristiwa Slack di komputer ini. Masuk, beri nama komputer ini di pengaturan Server, dan biarkan OpenBot tetap terbuka.",
  "messaging.help.not_linked": "Ruang kerja ini tidak tertaut ke server ini. Pilih Hubungkan ulang untuk menautkannya.",
  "messaging.discordHelp.invalid_token":
    "Discord tidak lagi menerima OpenBot di server Discord ini. Mungkin OpenBot telah dikeluarkan. Hubungkan server Discord lagi.",
  "messaging.discordHelp.secret_storage_unavailable":
    "OpenBot tidak dapat membaca token tersimpan di komputer ini. Putuskan server Discord, lalu hubungkan lagi.",
  "messaging.discordHelp.relay_unavailable":
    "OpenBot tidak dapat menerima peristiwa Discord di komputer ini. Masuk, beri nama komputer ini di pengaturan Server, dan biarkan OpenBot tetap terbuka.",
  "messaging.discordHelp.not_linked":
    "Server Discord ini tidak tertaut ke server OpenBot ini. Pilih Hubungkan ulang untuk menautkannya.",
} as const satisfies PartialTranslation<typeof source>;
