import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/host";

export const messages = {
  "error.host.iceServersMissing": "Remote Signal belum menyediakan server ICE.",
  "error.host.keyRotationUnavailable": "Server ini tidak dapat mengganti kuncinya tanpa layanan akun.",
  "error.host.keyRotationRefused":
    "Layanan akun tidak menerima kunci server yang baru. Kunci saat ini tetap digunakan.",
  "error.host.webRtcNotConfigured": "Layanan host WebRTC belum dikonfigurasi.",
  "error.host.runtimeNotInstalled": "Runtime desktop jarak jauh belum diinstal.",
  "error.host.setupUnavailable": "Penyiapan izin tidak tersedia.",
  "error.host.accountChangedDuringUpdate": "Akun yang masuk berubah saat server ini sedang diperbarui.",
  "error.host.nameBeforePublish": "Beri nama OpenBot ini sebelum memublikasikannya.",
  "error.host.memberNotFound": "Anggota jarak jauh tidak ada.",
  "error.host.publishBeforeInvite": "Jadikan OpenBot ini publik sebelum membuat undangan.",
  "error.host.teamAccessUnavailable": "Akses tim Anda tidak tersedia.",
  "error.host.ownerIdentityUnavailable": "Identitas pemilik host tidak tersedia.",
  "error.host.reserveAddressFailed": "Tidak dapat memesan alamat publik.",
  "error.host.publishFailed": "OpenBot ini tidak dapat dipublikasikan.",
  "error.host.mobileConnectPublishFailed": "OpenBot ini tidak dapat dipublikasikan untuk Mobile Connect.",
  "error.host.mobileConnectHostChanged": "Host Mobile Connect berubah. Coba lagi.",
  "error.host.mobileConnectHostMismatch": "Akun Anda memiliki kunci lain untuk server ini. Coba lagi.",
  "error.host.noServer": "Komputer ini tidak memiliki server untuk diubah.",
  "error.host.identityLocalOnly": "Nama dan logo server hanya dapat diubah di komputer yang menjalankannya.",
  "error.host.timezoneInvalid": "Zona waktu ini tidak dikenal.",
  "error.host.signalHomeUnknown": "Server Signal ini tidak tersedia.",
  "error.host.turnLimitInvalid": "Batas utas ini tidak valid.",
  "error.host.agentLimitInvalid": "Batas agen ini tidak valid.",
  "error.host.maintenanceInterrupted":
    "Pemeliharaan host terhenti. Verifikasi aplikasi dan reset status host sebelum mencoba lagi.",
  "error.host.updateFailed":
    "Pembaruan host gagal saat {phase}. Verifikasi kepemilikan bundle, penandatanganan, status tenant, dan ruang disk kosong sebelum mereset status.",
  "error.host.tenantsNotIdle": "Tenant tidak pernah tidak aktif selama lima menit dalam dua jam.",
  "error.host.tenantShutdownTimeout": "Waktu penghentian tenant habis. Penggantian aplikasi tidak dimulai.",
  "error.host.tenantHealthMissing":
    "Laporan kesehatan tenant tidak ada atau tidak sehat setelah dimulai ulang. Periksa sesi tenant sebelum pembaruan berikutnya.",
  "error.host.sharedInstructionsInvalid": "Teks ini tidak valid atau terlalu panjang.",
  "error.host.personalityInvalid": "Gaya respons ini tidak dikenal.",
} as const satisfies PartialTranslation<typeof source>;
