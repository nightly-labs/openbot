import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/host";

export const messages = {
  "status.host.registered": "OpenBot ini terdaftar untuk akses WebRTC.",
  "status.host.keyRotated": "Kunci server diubah. Perangkat yang tersambung tetap tersambung.",
  "status.host.identityUpdated": "Identitas server diperbarui.",
  "status.host.starting": "Memulai host WebRTC…",
  "status.host.ready": "OpenBot ini siap untuk koneksi WebRTC.",
  "status.host.signalLost": "Perangkat lain tidak dapat menjangkau OpenBot ini sekarang. OpenBot akan terhubung lagi.",
  "status.host.stopping": "Menjadikan OpenBot ini privat…",
  "status.host.private": "OpenBot ini privat.",
  "status.host.removed": "OpenBot ini telah dihapus dari akun Anda. Publikasikan lagi untuk membagikannya.",
} as const satisfies PartialTranslation<typeof source>;
