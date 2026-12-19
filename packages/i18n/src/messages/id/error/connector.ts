import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/connector";

export const messages = {
  "error.connector.githubUnavailable": "Build OpenBot ini tidak memiliki GitHub App.",
  "error.connector.githubDenied": "Proses masuk GitHub ditolak.",
  "error.connector.githubCodeExpired": "Kode GitHub kedaluwarsa. Hubungkan GitHub lagi.",
  "error.connector.githubDeviceFlowDisabled": "GitHub App tidak mengizinkan masuk melalui perangkat.",
  "error.connector.githubClientUnknown": "GitHub tidak mengenali Client ID GitHub App ini.",
  "error.connector.githubUnexpected": "GitHub mengirim respons yang tidak terduga: {detail}",
  "error.connector.githubUnreachable": "OpenBot tidak dapat menjangkau GitHub: {detail}",
  "error.connector.githubOffline":
    "OpenBot tidak dapat menjangkau GitHub. Periksa koneksi internet dan pengaturan DNS komputer atau server yang menjalankan OpenBot, lalu coba lagi.",
  "error.connector.githubExpired": "Koneksi GitHub kedaluwarsa. Hubungkan GitHub lagi.",
  "error.connector.githubFileUnreadable": "File koneksi GitHub tidak dapat dibaca.",
  "error.connector.githubFileTooLarge": "File koneksi GitHub terlalu besar.",
  "error.connector.linkDenied": "Proses masuk Link ditolak.",
  "error.connector.linkCodeExpired": "Proses masuk Link kedaluwarsa. Hubungkan Link lagi.",
  "error.connector.linkUnexpected": "Link mengirim respons yang tidak terduga: {detail}",
  "error.connector.linkUnreachable": "OpenBot tidak dapat menjangkau Link: {detail}",
  "error.connector.linkExpired": "Koneksi Link kedaluwarsa. Hubungkan Link lagi.",
  "error.connector.linkNotConnected": "Link belum terhubung. Hubungkan di Pengaturan server > Brankas > Kartu.",
  "error.connector.linkNoCard": "Akun Link tidak memiliki kartu. Tambahkan kartu di Link.",
  "error.connector.linkFileUnreadable": "File koneksi Link tidak dapat dibaca.",
  "error.connector.linkFileTooLarge": "File koneksi Link terlalu besar.",
  "error.connector.nearSignIn": "Masuk ke OpenBot untuk menggunakan dompet kripto.",
  "error.connector.nearServiceUnavailable": "Layanan dompet kripto tidak tersedia. Coba lagi nanti.",
  "error.connector.nearWalletNotFound": "Dompet ini bukan milik akun atau server OpenBot ini.",
  "error.connector.nearWalletLimit": "Terlalu banyak dompet baru hari ini. Coba lagi besok.",
  "error.connector.nearProviderBusy": "NEAR Intents sedang tidak merespons. Coba lagi dalam beberapa menit.",
  "error.connector.nearNoWallet":
    "Belum ada dompet kripto yang disiapkan. Siapkan di Pengaturan server > Brankas > Kripto.",
  "error.connector.nearWalletExists": "Dompet kripto sudah disiapkan.",
  "error.connector.nearFrozen":
    "Pembayaran dari dompet kripto dijeda. Lanjutkan di Pengaturan server > Brankas > Kripto.",
  "error.connector.nearAgentNotAllowed":
    "Agen ini tidak dapat membayar dari dompet kripto. Aktifkan di Pengaturan server > Brankas > Kripto.",
  "error.connector.nearGrantExpired":
    "OpenBot tidak memiliki izin pembayaran untuk dompet kripto. Perpanjang di Pengaturan server > Brankas > Kripto.",
  "error.connector.nearUnknownAsset": "Dompet kripto tidak memiliki aset {asset}.",
  "error.connector.nearAmountInvalid": "{amount} bukan jumlah {asset} yang valid.",
  "error.connector.nearRecipientInvalid": "{recipient} bukan akun NEAR atau chain:address.",
  "error.connector.nearRefused": "NEAR Intents Agent API menolak permintaan: {detail}",
  "error.connector.nearUnexpected": "NEAR Intents Agent API mengirim respons yang tidak terduga: {detail}",
  "error.connector.nearUnreachable": "OpenBot tidak dapat menjangkau NEAR Intents Agent API: {detail}",
  "error.connector.nearFileUnreadable": "File dompet kripto tidak dapat dibaca.",
  "error.connector.nearFileTooLarge": "File dompet kripto terlalu besar.",
  "error.connector.nearSigningCanceled": "Tanda tangan dibatalkan.",
  "error.connector.nearSigningExpired": "Tanda tangan tidak tiba tepat waktu. Coba lagi.",
  "error.connector.nearSigningInvalid": "Tanda tangan dari browser tidak valid.",
  "error.connector.nearSigningBusy":
    "Ada tanda tangan lain yang menunggu di browser. Selesaikan atau batalkan terlebih dahulu.",
  "error.connector.nearPolicyCooldown": "Anda dapat mengubah aturan dompet lagi pada {time}.",
  "error.connector.nearPolicyPending": "Perubahan kebijakan tidak selesai. Coba lagi dalam beberapa menit.",
  "error.connector.nearDeclined": "Pemilik menolak pembayaran.",
  "error.connector.nearUncertain":
    "OpenBot tidak tahu apakah pembayaran sudah terkirim. Jangan bayar lagi. Pemilik dapat memeriksa riwayat dompet.",
  "error.connector.nearPaymentFailed": "Pembayaran gagal: {detail}",
  "error.connector.nearPaymentUnknown": "Pembayaran ini tidak lagi menunggu jawaban.",
  "error.connector.nearRuleFull": "Aturan pembayaran dapat memiliki paling banyak {limit} penerima.",
  "error.connector.nearRulesFull": "Dompet dapat memiliki paling banyak {limit} aturan pembayaran.",
  "error.connector.onePasswordCliMissing":
    "OpenBot tidak dapat menemukan 1Password CLI. Instal CLI tersebut dan aktifkan integrasinya di aplikasi 1Password, atau gunakan token service account.",
  "error.connector.onePasswordCliInstallFailed":
    "OpenBot tidak dapat menginstal 1Password CLI. Periksa koneksi internet, lalu coba lagi.",
  "error.connector.onePasswordCliSignedOut":
    "1Password CLI belum masuk. Aktifkan integrasinya di aplikasi 1Password, lalu hubungkan lagi.",
  "error.connector.onePasswordAppUnreachable":
    "OpenBot tidak dapat menjangkau aplikasi 1Password. Buka 1Password dan buka kuncinya. Di Settings > Developer, pastikan “Integrate with 1Password CLI” aktif. Lalu coba lagi.",
  "error.connector.onePasswordCliFailed": "1Password CLI gagal: {detail}",
  "error.connector.onePasswordCliForbidden":
    "Akun 1Password Anda tidak mengizinkan Anda membuat vault bersama atau service account. Minta izin ini kepada pemilik atau administrator akun, atau minta token service account lalu klik “Gunakan token”.",
  "error.connector.onePasswordUnexpected": "1Password mengirim respons yang tidak terduga: {detail}",
  "error.connector.onePasswordTokenRejected": "1Password tidak menerima token service account.",
  "error.connector.onePasswordUnreachable":
    "OpenBot tidak dapat menjangkau 1Password. Periksa koneksi internet, lalu coba lagi.",
  "error.connector.onePasswordRateLimited":
    "1Password menerima terlalu banyak permintaan. Tunggu beberapa menit, lalu coba lagi.",
  "error.connector.onePasswordRequestLimit":
    "1Password menerima terlalu banyak permintaan dari service account. Coba lagi dalam 1 jam. Jika masih gagal, akun 1Password Anda telah mencapai batas hariannya: coba lagi dalam 24 jam. Semua service account di akun Anda dihitung dalam batas ini.",
  "error.connector.onePasswordNoVault":
    "Service account tidak dapat membaca vault. Beri akses ke vault, lalu coba lagi.",
  "error.connector.onePasswordReadFailed":
    "OpenBot tidak dapat membaca login Anda di 1Password. Putuskan 1Password, lalu hubungkan lagi.",
  "error.connector.onePasswordFileUnreadable": "File koneksi 1Password tidak dapat dibaca.",
  "error.connector.onePasswordFileTooLarge": "File koneksi 1Password terlalu besar.",
  "error.connector.bitwardenFailed":
    "Tidak dapat membaca Bitwarden. Instal bw CLI, masuk, buka kuncinya, dan buat satu folder bernama Shared with OpenBot. Hubungkan dengan session key baru.",
  "error.connector.bitwardenCliMissing":
    "OpenBot tidak dapat menemukan Bitwarden CLI. Instal bw, pastikan bw berfungsi di terminal baru, lalu hubungkan lagi.",
  "error.connector.bitwardenFolderMissing":
    "Bitwarden harus memiliki tepat satu folder bernama Shared with OpenBot. Buat folder tersebut atau hapus folder yang berlebih, lalu hubungkan lagi.",
  "error.connector.bitwardenHostInput":
    "Masukkan alamat server HTTPS, client_id dan client_secret kunci API, serta master password.",
  "error.connector.bitwardenHostFailed":
    "Tidak dapat membuka Bitwarden di server ini. Periksa alamat server, kunci API, dan master password, serta pastikan ada satu folder bernama Shared with OpenBot. Lalu hubungkan lagi.",
  "error.connector.bitwardenHostSignInFailed":
    "Tidak dapat masuk ke Bitwarden di server ini. Periksa alamat server dan kunci API, lalu hubungkan lagi.",
  "error.connector.bitwardenHostUnlockFailed":
    "Tidak dapat membuka kunci Bitwarden di server ini. Periksa master password, lalu hubungkan lagi.",
  "error.connector.bitwardenCliInstallFailed":
    "Tidak dapat menginstal Bitwarden CLI di server ini. Periksa koneksi jaringannya, lalu hubungkan lagi.",
  "error.connector.bitwardenCliCannotStart":
    "Bitwarden CLI tidak dapat dimulai di server ini. Hubungkan lagi. Jika masih tidak dapat dimulai, pilih Bantuan > Laporkan masalah.",
  "error.connector.bitwardenCliOutdated":
    "Bitwarden menolak Bitwarden CLI di server ini karena versinya terlalu lama. Perbarui OpenBot di server ini, lalu hubungkan lagi. Jika Anda menginstal bw sendiri di server ini, perbarui juga.",
  "error.connector.bitwardenFileUnreadable": "File koneksi Bitwarden tidak dapat dibaca.",
  "error.connector.passwordManagerUnknown": "OpenBot tidak mengenali pengelola kata sandi ini.",
  "error.connector.passwordManagerMethod": "Pengelola kata sandi ini tidak dapat terhubung dengan cara ini.",
  "error.connector.passwordManagerNoSignIn": "Tidak ada halaman masuk yang terbuka. Hubungkan lagi.",
  "error.connector.protonPassFailed": "Tidak dapat menghubungkan Proton Pass. Hubungkan lagi.",
  "error.connector.protonPassCliInstallFailed":
    "Tidak dapat menginstal Proton Pass CLI. Periksa koneksi jaringan, lalu hubungkan lagi.",
  "error.connector.protonPassPlan":
    "Paket Proton Anda tidak mengizinkan Proton Pass CLI. Ubah paket, lalu hubungkan lagi.",
  "error.connector.protonPassPlanMissing":
    "Paket Proton Anda tidak mencakup Proton Pass CLI. Diperlukan paket Proton yang mencakup Pass Plus. Ubah paket, lalu hubungkan lagi.",
  "error.connector.protonPassExpired": "Akses Proton Pass berakhir. Hubungkan lagi.",
  "error.connector.protonPassKeyInvalid": "Masukkan kunci akses Proton Pass yang diawali pst_.",
  "error.connector.protonPassExtraPassword": "Kata sandi tambahan salah. Masukkan lagi.",
  "error.connector.protonPassExtraPasswordNotAsked": "Proton Pass tidak meminta kata sandi tambahan.",
  "error.connector.protonPassFileUnreadable": "File koneksi Proton Pass tidak dapat dibaca.",
  "error.connector.protonPassSignInTimeout": "Proses masuk Proton terlalu lama. Hubungkan lagi.",
  "error.connector.protonPassSetupFailed":
    "Tidak dapat membuat vault Shared with OpenBot atau kunci aksesnya di Proton Pass. Hubungkan lagi.",
} as const satisfies PartialTranslation<typeof source>;
