import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/billing";

export const messages = {
  "error.billing.lifecycleFailed": "Paket server tidak dapat diubah. Muat ulang Tagihan, lalu coba lagi.",
  "error.billing.confirmMismatch": "Ketik nama server untuk menghapusnya.",
  "error.billing.restartBusy": "Server tidak dapat dimulai ulang sekarang. Coba lagi dalam satu menit.",
  "error.billing.restartUnavailable": "Server ini tidak dapat dimulai ulang dari sini. Hubungi dukungan.",
  "error.billing.planRequired": "Paket server ini sudah berakhir. Perpanjang paket untuk memulai server.",
  "error.billing.planSoldOut": "Paket ini habis terjual. Pilih paket lain.",
  "error.billing.storageUnavailable": "Penyimpanan ini tidak tersedia untuk server ini.",
  "error.billing.storagePaymentFailed":
    "Pembayaran untuk penyimpanan gagal. Perbarui metode pembayaran, lalu coba lagi.",
  "error.billing.planChangeUnavailable": "Perubahan paket ini tidak tersedia untuk server ini.",
  "error.billing.planPaymentFailed": "Pembayaran untuk paket baru gagal. Perbarui metode pembayaran, lalu coba lagi.",
  "error.billing.planQuoteExpired": "Harga berubah. Periksa harga baru, lalu coba lagi.",
  "error.billing.licenseExists": "Akun ini sudah memiliki lisensi. Ubah jumlah penggunanya saja.",
  "error.billing.licenseCurrency": "Lisensi harus menggunakan mata uang yang sama dengan paket Anda yang lain.",
  "error.billing.planCurrency": "Paket baru harus menggunakan mata uang yang sama dengan paket Anda yang lain.",
  "error.billing.licenseUsersInUse":
    "Jumlah pengguna lisensi tidak boleh kurang dari jumlah orang yang memakainya saat ini.",
  "error.billing.licensePaymentFailed":
    "Pembayaran untuk pengguna tambahan gagal. Perbarui metode pembayaran, lalu coba lagi.",
  "error.billing.licenseUnavailable": "Lisensi tidak tersedia saat ini.",
  "error.billing.creditsUnavailable": "Kredit tidak tersedia saat ini.",
  "error.billing.creditsNotEnough": "Kredit tidak cukup untuk pemindahan ini.",
  "error.billing.creditsServerOwner": "Hanya pemilik server yang dapat memindahkan kreditnya.",
  "error.billing.creditsServerMember": "Anda hanya dapat membeli kredit untuk server tempat Anda menjadi anggota.",
  "error.billing.creditsCurrency": "Kredit harus menggunakan mata uang yang sama dengan paket Anda yang lain.",
  "error.billing.creditsSpendNotEnough": "Kredit tidak cukup untuk pembuatan ini.",
  "error.billing.creditsSpendMember": "Anda hanya dapat menggunakan kredit server tempat Anda menjadi anggota.",
  "error.billing.creditsJobConflict": "Pembuatan ini sudah menggunakan kredit lain.",
  "error.billing.googleAppsHostRequired": "Hanya server OpenBot yang dapat membeli panggilan aplikasi Google.",
  "error.billing.googleAppsRequestInvalid": "Permintaan panggilan aplikasi Google tidak valid.",
  "error.billing.googleAppsMonthInvalid":
    "Anda hanya dapat membeli panggilan aplikasi Google untuk bulan ini atau bulan lalu.",
  "error.billing.googleAppsBlockReleased":
    "Pembelian panggilan aplikasi Google ini dihentikan. Kirim lagi dengan ID permintaan baru.",
  "error.billing.creditCodeInvalid": "Kode ini tidak valid. Periksa kode, lalu coba lagi.",
  "error.billing.creditCodeRedeemed": "Anda sudah menukarkan kode ini.",
  "error.billing.creditCodeExpired": "Kode ini sudah kedaluwarsa.",
  "error.billing.creditCodeUsed": "Kode ini sudah digunakan.",
  "error.billing.creditCodeAttempts": "Terlalu banyak percobaan. Coba lagi dalam satu jam.",
  "error.billing.creditCodeServerMember": "Anda hanya dapat menukarkan kode untuk server tempat Anda menjadi anggota.",
  "error.billing.mediaUnavailable": "Pembuatan dengan kredit tidak tersedia saat ini. Coba lagi nanti.",
  "error.billing.mediaModelUnavailable": "Model ini tidak tersedia untuk pembuatan dengan kredit.",
  "error.billing.mediaRequestInvalid": "Pengaturan pembuatan tidak cocok dengan model ini.",
  "error.billing.mediaRequestRefused": "Model menolak pembuatan ini. Tidak ada kredit yang digunakan.",
  "error.billing.mediaContentRefused":
    "Pemeriksaan keamanan model menolak prompt atau gambar. Model sering menolak orang nyata, karakter terkenal, merek, kekerasan, dan konten dewasa. Ubah bagian tersebut, lalu coba lagi. Tidak ada kredit yang digunakan.",
  "error.billing.mediaBusy": "Pembuatan sedang sibuk. Coba lagi sebentar lagi.",
  "error.billing.mediaJobNotFound": "Pembuatan ini tidak ditemukan.",
  "error.billing.mediaResultUnavailable": "Hasil pembuatan ini tidak tersedia saat ini. Coba lagi nanti.",
  "error.billing.mediaSignInRequired": "Masuk atau gunakan server untuk membuat dengan kredit.",
  "error.billing.licenseOneUser": "Lisensi ini untuk 1 pengguna. Ubah ke Team untuk menambahkan pengguna.",
  "error.billing.licensePlanChange":
    "Lisensi ini tidak dapat diubah ke paket tersebut. Batalkan lisensi, lalu beli paket baru.",
  "error.billing.noLicense": "Akun ini tidak memiliki lisensi.",
  "error.billing.countryRequired":
    "Isi negara penagihan sebelum membayar. Perbarui OpenBot untuk melakukannya, lalu coba lagi.",
  "error.billing.detailsInvalid": "Periksa negara dan ID PPN. ID PPN harus berasal dari negara yang dipilih.",
  "error.billing.vatIdInvalid":
    "Sistem PPN Uni Eropa tidak mengenali ID PPN ini. Periksa nomornya, atau lanjutkan tanpa ID PPN.",
  "error.billing.vatUnavailable": "Pembayaran tidak tersedia saat ini. Coba lagi nanti.",
  "error.billing.invalidRequest": "Permintaan tagihan tidak valid.",
  "error.billing.invalidResponse": "Respons tagihan tidak valid.",
  "error.billing.notStripePage": "Halaman tagihan bukan halaman Stripe.",
  "error.billing.customServerOfferMissing": "Server ini tidak memiliki paket untuk dibayar.",
  "error.billing.checkoutUnavailable": "Pembayaran tidak dapat dimulai sekarang. Coba lagi dalam satu menit.",
} as const satisfies PartialTranslation<typeof source>;
