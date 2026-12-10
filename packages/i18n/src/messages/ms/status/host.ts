import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/host";

export const messages = {
  "status.host.registered": "OpenBot ini didaftarkan untuk akses WebRTC.",
  "status.host.keyRotated": "Kunci pelayan ditukar. Peranti berpasangan kekal berpasangan.",
  "status.host.identityUpdated": "Identiti pelayan dikemas kini.",
  "status.host.starting": "Memulakan hos WebRTC…",
  "status.host.ready": "OpenBot ini sedia untuk sambungan WebRTC.",
  "status.host.signalLost": "Peranti lain tidak dapat menghubungi OpenBot ini sekarang. Ia menyambung semula.",
  "status.host.stopping": "Menjadikan OpenBot ini peribadi…",
  "status.host.private": "OpenBot ini adalah peribadi.",
  "status.host.removed": "OpenBot ini dibuang daripada akaun anda. Terbitkannya semula untuk berkongsinya.",
} as const satisfies PartialTranslation<typeof source>;
