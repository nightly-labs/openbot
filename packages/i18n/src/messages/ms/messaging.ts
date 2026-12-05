import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/messaging";

export const messages = {
  "messaging.help.invalid_token":
    "Slack tidak lagi menerima OpenBot dalam ruang kerja ini. Ia mungkin telah dinyahpasang. Sambungkan ruang kerja semula.",
  "messaging.help.secret_storage_unavailable":
    "OpenBot tidak dapat membaca token yang disimpan pada komputer ini. Putuskan sambungan ruang kerja, kemudian sambungkannya semula.",
  "messaging.help.relay_unavailable":
    "OpenBot tidak dapat menerima acara Slack pada komputer ini. Log masuk, berikan nama kepada komputer ini dalam Tetapan pelayan, dan biarkan OpenBot terbuka.",
  "messaging.help.not_linked": "Ruang kerja ini tidak dipautkan ke pelayan ini. Pilih Sambung semula untuk memautkannya.",
  "messaging.discordHelp.invalid_token":
    "Discord tidak lagi menerima OpenBot dalam pelayan Discord ini. Ia mungkin telah dibuang. Sambungkan pelayan Discord semula.",
  "messaging.discordHelp.secret_storage_unavailable":
    "OpenBot tidak dapat membaca token yang disimpan pada komputer ini. Putuskan sambungan pelayan Discord, kemudian sambungkannya semula.",
  "messaging.discordHelp.relay_unavailable":
    "OpenBot tidak dapat menerima acara Discord pada komputer ini. Log masuk, berikan nama kepada komputer ini dalam Tetapan pelayan, dan biarkan OpenBot terbuka.",
  "messaging.discordHelp.not_linked":
    "Pelayan Discord ini tidak dipautkan ke pelayan OpenBot ini. Pilih Sambung semula untuk memautkannya.",
} as const satisfies PartialTranslation<typeof source>;
