import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/messaging";

export const messages = {
  "error.messaging.notConnected": "Ruang kerja Slack ini tidak disambungkan.",
  "error.messaging.unsupported": "Komputer ini tidak dapat menyambung ke Slack.",
  "error.messaging.relayUnavailable":
    "OpenBot tidak dapat menerima acara Slack pada komputer ini. Log masuk, berikan nama pada komputer ini, dan cuba lagi.",
  "error.messaging.discordNotConnected": "Pelayan Discord ini tidak disambungkan.",
  "error.messaging.discordUnsupported": "Komputer ini tidak dapat menyambung ke Discord.",
  "error.messaging.discordRelayUnavailable":
    "OpenBot tidak dapat menerima acara Discord pada komputer ini. Log masuk, berikan nama pada komputer ini, dan cuba lagi.",
  "error.messaging.discordRolesUnsupported": "OpenBot belum dapat menyenaraikan peranan Discord lagi. Cuba lagi nanti.",
  "error.messaging.telegramNotConnected": "Sembang Telegram ini tidak disambungkan.",
  "error.messaging.telegramUnsupported": "Komputer ini tidak dapat menyambung ke Telegram.",
  "error.messaging.telegramRelayUnavailable":
    "OpenBot tidak dapat menghubungi Telegram pada komputer ini. Log masuk, berikan nama pada komputer ini, dan cuba lagi.",
  "error.messaging.telegramRelayUnreachable":
    "OpenBot tidak dapat menyambung ke perkhidmatannya daripada komputer ini. Semak sambungan internet, VPN, proksi atau tembok api, dan cuba lagi.",
  "error.messaging.telegramRelayCertificate":
    "OpenBot tidak dapat membuat sambungan selamat ke perkhidmatannya daripada komputer ini. Perisian keselamatan yang mengimbas trafik HTTPS, atau tarikh dan masa yang salah pada komputer ini, boleh menyebabkan perkara ini. Semak semua itu, dan cuba lagi.",
  "error.messaging.telegramServiceUnavailable": "OpenBot tidak dapat menyambungkan Telegram sekarang. Cuba lagi nanti.",
  "error.messaging.whatsappNotConnected": "Nombor WhatsApp ini tidak disambungkan.",
  "error.messaging.whatsappUnsupported": "Komputer ini tidak dapat menyambung ke WhatsApp.",
  "error.messaging.whatsappTooManySenders": "Satu nombor WhatsApp boleh membenarkan sehingga 200 kenalan dan kumpulan.",
  "error.messaging.whatsappNumberNotFound":
    "Nombor ini tiada akaun WhatsApp. Taipkannya dengan kod negaranya, seperti +44 7700 900123.",
  "error.messaging.whatsappSenderNotFound": "Kenalan atau kumpulan ini tiada dalam senarai sekarang.",
  "error.messaging.whatsappRequestEnded": "Permintaan ini telah tamat. Minta orang itu menulis semula untuk kod baharu.",
  "error.messaging.memoryLimit": "Ruang kerja yang disambungkan boleh mempunyai sehingga {limit} ingatan. Padam satu dahulu.",
} as const satisfies PartialTranslation<typeof source>;
