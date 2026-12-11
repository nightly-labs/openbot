import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/auth";

export const messages = {
  "error.auth.serviceUnavailable":
    "OpenBot tidak dapat menjangkau layanan akun. Pastikan API berjalan, lalu coba lagi.",
  "error.auth.sessionTimeout": "OpenBot tidak merespons tepat waktu. Periksa koneksi internet, lalu coba lagi.",
  "error.auth.networkBlocked":
    "Firewall atau proxy di jaringan ini memblokir OpenBot untuk menjangkau {host}. Minta administrator jaringan untuk mengizinkan {host}, lalu coba lagi.",
  "error.auth.signInFirst": "Masuk ke OpenBot terlebih dahulu.",
  "error.auth.signInRequired": "Anda harus masuk.",
  "error.auth.chatColorUnavailable": "Layanan akun belum mendukung warna chat. Coba lagi nanti.",
  "error.auth.accountChangedDuringRegister": "Akun yang masuk berubah saat server ini sedang didaftarkan.",
  "error.auth.hostCredentialUnavailable": "Kredensial host jarak jauh tidak tersedia. Daftarkan host lagi.",
  "error.auth.codeNotVerified": "Kode masuk tidak dapat diverifikasi.",
  "error.auth.serviceError": "Layanan akun mengembalikan error.",
  "error.auth.serviceUnreachable": "OpenBot tidak dapat menjangkau layanan akun. Periksa koneksi, lalu coba lagi.",
  "error.auth.serviceTimeout": "Layanan akun tidak merespons tepat waktu. Coba lagi.",
  "error.auth.serviceStatus": "Layanan akun mengembalikan error ({status}). Coba lagi nanti.",
  "error.auth.invalidHostedServer": "Layanan akun mengembalikan server hosted yang tidak valid.",
  "error.auth.invalidServerClaim": "Layanan akun mengembalikan klaim server yang tidak valid.",
  "error.auth.invalidAccountDeletion": "Layanan akun mengembalikan status penghapusan akun yang tidak valid.",
  "error.auth.codeNotSent": "OpenBot tidak dapat mengirim kode masuk.",
  "error.auth.emailUndeliverable": "Email ke alamat ini terpental. Periksa alamatnya atau gunakan email lain.",
  "error.auth.deliveryTimeout":
    "OpenBot tidak dapat mengonfirmasi pengiriman tepat waktu. Kode mungkin masih akan tiba; periksa kotak masuk sebelum mengirim lagi.",
  "error.auth.deliveryInterrupted":
    "Koneksi terputus sebelum OpenBot mengonfirmasi pengiriman. Periksa kotak masuk agar tidak mengirim kode lain.",
  "error.auth.deliveryUnknown":
    "OpenBot tidak dapat memastikan apakah kode masuk sudah terkirim. Periksa kotak masuk sebelum mengirim lagi.",
  "error.auth.companySignInFailed": "Proses masuk perusahaan tidak selesai. Coba lagi.",
  "error.auth.companySignInCancelled": "Proses masuk perusahaan dibatalkan.",
  "error.auth.companySignInTimeout": "Proses masuk perusahaan terlalu lama. Buka lagi halaman masuk.",
  "error.auth.companySignInRefused": "Proses masuk di perusahaan Anda dibatalkan atau ditolak.",
  "error.auth.companySignInDomainMismatch":
    "Akun perusahaan memiliki email dengan domain yang tidak ada dalam penyiapan.",
  "error.auth.companySignInAccountDisabled": "Perusahaan Anda menonaktifkan akun ini. Hubungi administrator Anda.",
  "error.auth.companySignInOff": "Masuk perusahaan nonaktif untuk email ini.",
  "error.auth.companySignInEmailMissing": "Akun perusahaan Anda tidak memberikan alamat email yang terverifikasi.",
  "error.auth.companySignInUnavailable": "OpenBot ini tidak dapat membuka browser untuk masuk perusahaan.",
  "error.auth.companySignInProviderRejected": "Penyedia tidak menerima client ID atau rahasia.",
  "error.auth.companySignInTokenInvalid": "Penyedia memberikan data masuk yang tidak dapat diperiksa OpenBot.",
  "error.auth.companySignInProviderUnreachable": "Penyedia masuk perusahaan tidak merespons.",
  "error.auth.companySignInDomainTaken": "Salah satu domain ini sudah masuk melalui server lain.",
  "error.auth.companySignInNoServer": "Mulai server ini sebelum menyiapkan masuk perusahaan.",
} as const satisfies PartialTranslation<typeof source>;
