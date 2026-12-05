import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/app";

export const messages = {
  "error.app.externalLinkProtocol": "Hanya pautan HTTP(S) boleh dibuka dalam pelayar luaran.",
  "error.app.notificationsUnsupported": "Sistem ini tidak menyokong pemberitahuan desktop.",
  "error.app.notificationSettingsMissing": "Sistem ini tidak mempunyai halaman tetapan pemberitahuan.",
  "error.app.notReady": "OpenBot belum bersedia.",
  "error.app.macSecureStorageUnavailable": "Storan selamat macOS tidak tersedia.",
  "error.app.secretStorageUnavailable": "Storan rahsia sistem tidak tersedia.",
  "error.app.remoteIdentityUnavailable": "Identiti hos jauh tidak tersedia.",
  "error.app.iceServersMissing": "Remote Signal belum membekalkan pelayan ICE lagi.",
  "error.app.finishLocalTest": "Selesaikan ujian setempat sebelum menukar paparan.",
  "error.app.windowBlockedBySecuritySoftware":
    "Perisian keselamatan pada komputer ini mungkin telah menghalang tetingkap OpenBot. Dalam perisian keselamatan anda, contohnya Kaspersky, tambahkan OpenBot.exe sebagai aplikasi yang dipercayai. Kemudian mulakan OpenBot semula.",
} as const satisfies PartialTranslation<typeof source>;
