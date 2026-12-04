import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/host";

export const messages = {
  "error.host.iceServersMissing": "Remote Signal belum membekalkan pelayan ICE.",
  "error.host.keyRotationUnavailable": "Pelayan ini tidak dapat menukar kuncinya tanpa perkhidmatan akaun.",
  "error.host.keyRotationRefused":
    "Perkhidmatan akaun tidak menerima kunci pelayan baharu. Kunci semasa kekal digunakan.",
  "error.host.webRtcNotConfigured": "Perkhidmatan hos WebRTC tidak dikonfigurasikan.",
  "error.host.runtimeNotInstalled": "Masa jalan desktop jauh belum dipasang.",
  "error.host.setupUnavailable": "Persediaan kebenaran tidak tersedia.",
  "error.host.accountChangedDuringUpdate": "Akaun yang dilog masuk bertukar semasa pelayan ini sedang dikemas kini.",
  "error.host.nameBeforePublish": "Namakan OpenBot ini sebelum menerbitkannya.",
  "error.host.memberNotFound": "Ahli jauh tidak wujud.",
  "error.host.publishBeforeInvite": "Jadikan OpenBot ini awam sebelum mencipta jemputan.",
  "error.host.teamAccessUnavailable": "Akses pasukan anda tidak tersedia.",
  "error.host.ownerIdentityUnavailable": "Identiti pemilik hos tidak tersedia.",
  "error.host.reserveAddressFailed": "Tidak dapat menempah alamat awam.",
  "error.host.publishFailed": "OpenBot ini tidak dapat diterbitkan.",
  "error.host.mobileConnectPublishFailed": "OpenBot ini tidak dapat diterbitkan untuk Mobile Connect.",
  "error.host.mobileConnectHostChanged": "Hos Mobile Connect telah bertukar. Cuba lagi.",
  "error.host.mobileConnectHostMismatch": "Akaun anda mempunyai kunci yang berbeza untuk pelayan ini. Cuba lagi.",
  "error.host.noServer": "Komputer ini tiada pelayan untuk ditukar.",
  "error.host.identityLocalOnly": "Nama dan logo pelayan hanya boleh ditukar pada komputer yang menjalankannya.",
  "error.host.timezoneInvalid": "Zon waktu ini tidak dikenali.",
  "error.host.signalHomeUnknown": "Pelayan Signal ini tidak tersedia.",
  "error.host.turnLimitInvalid": "Had bebenang ini tidak sah.",
  "error.host.agentLimitInvalid": "Had ejen ini tidak sah.",
  "error.host.maintenanceInterrupted":
    "Penyelenggaraan hos terganggu. Sahkan aplikasi dan tetapkan semula keadaan hos sebelum mencuba lagi.",
  "error.host.updateFailed":
    "Kemas kini hos gagal semasa {phase}. Sahkan pemilikan berkas, tandatangan, status penyewa dan ruang cakera kosong sebelum menetapkan semula keadaan.",
  "error.host.tenantsNotIdle": "Penyewa tidak kekal melahu selama lima minit dalam tempoh dua jam.",
  "error.host.tenantShutdownTimeout": "Penutupan penyewa tamat masa. Tiada penggantian aplikasi dimulakan.",
  "error.host.tenantHealthMissing":
    "Laporan kesihatan penyewa tiada atau tidak sihat selepas mula semula. Periksa sesi penyewa sebelum kemas kini lain.",
  "error.host.personalityInvalid": "Gaya respons ini tidak dikenali.",
} as const satisfies PartialTranslation<typeof source>;
