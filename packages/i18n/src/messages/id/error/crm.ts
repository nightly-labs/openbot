import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/crm";

export const messages = {
  "error.crm.serverTooOld": "Server ini tidak mendukung CRM. Perbarui OpenBot di komputer yang menjalankannya.",
  "error.crm.tooLargeToSend": "Halaman CRM ini terlalu besar untuk dikirim ke klien ini.",
  "error.crm.customerMissing": "Pelanggan ini sudah tidak ada.",
  "error.crm.planMissing": "Paket ini sudah tidak ada.",
  "error.crm.paymentMissing": "Pembayaran ini sudah tidak ada.",
  "error.crm.tagMissing": "Tag ini sudah tidak ada.",
  "error.crm.statusMissing": "Status ini sudah tidak ada.",
  "error.crm.proposalMissing": "Saran ini sudah tidak ada atau sudah diputuskan.",
  "error.crm.tagExists": "Tag dengan nama ini sudah ada.",
  "error.crm.statusExists": "Status dengan nama ini sudah ada.",
  "error.crm.builtinStatus": "Status bawaan tidak dapat diganti namanya atau dihapus.",
  "error.crm.tooManyStatuses": "CRM sudah mencapai jumlah maksimum status. Hapus satu status terlebih dahulu.",
  "error.crm.tooManyTags": "CRM sudah mencapai jumlah maksimum tag. Hapus satu tag terlebih dahulu.",
  "error.crm.tooManyPlans": "Pelanggan ini sudah mencapai jumlah maksimum paket. Hapus satu paket terlebih dahulu.",
  "error.crm.paymentPaid": "Pembayaran ini sudah lunas. Tandai sebagai belum dibayar terlebih dahulu.",
  "error.crm.splitTotal": "Jumlah semua bagian harus sama dengan nominal pembayaran.",
  "error.crm.planEndsBeforeStart": "Paket tidak dapat berakhir sebelum dimulai.",
  "error.crm.currencyInUse": "Mata uang pelanggan yang memiliki paket atau pembayaran tidak dapat diubah.",
  "error.crm.badCursor": "Halaman ini sudah tidak valid. Muat ulang daftarnya.",
  "error.crm.invalidChange": "Perubahan ini tidak valid.",
  "error.crm.agentNotAllowed":
    "Agen ini tidak dapat menggunakan CRM. Pemilik atau admin dapat memberinya akses: buka halaman CRM, klik Saran, klik tombol dengan jumlah agen, lalu aktifkan agen ini.",
  "error.crm.tooManyProposals": "Terlalu banyak saran yang menunggu keputusan. Tunggu hingga seseorang memutuskannya.",
  "error.crm.amountInvalid": "Tulis nominal sebagai angka, misalnya 129.00.",
  "error.crm.amountDecimals": "Nominal memiliki terlalu banyak angka desimal untuk {currency}.",
  "error.crm.fieldPrivate":
    "Kolom ini bersifat pribadi. Agen tidak dapat membacanya atau memfilter berdasarkan kolom ini.",
  "error.crm.sourceOwned":
    "Baris ini dikelola oleh Stripe. Ubah di Stripe; CRM akan menerima perubahannya pada sinkronisasi berikutnya.",
  "error.crm.sourceConnected": "Stripe sudah terhubung ke CRM ini.",
  "error.crm.sourceMissing": "Koneksi Stripe ini sudah tidak ada.",
  "error.crm.sourceSecretKey":
    "Ini adalah secret key yang dapat mengubah akun Stripe Anda. Buat restricted key dengan akses baca saja.",
  "error.crm.sourceInvalidKey": "Stripe tidak menerima kunci ini. Salin ulang restricted key.",
  "error.crm.sourcePermission":
    "Kunci ini tidak dapat membaca pelanggan, faktur, langganan, peristiwa, dan produk. Beri kunci ini akses baca ke data tersebut.",
  "error.crm.sourceRateLimited": "Stripe menerima terlalu banyak permintaan. Coba lagi dalam satu menit.",
  "error.crm.sourceNetwork": "OpenBot tidak dapat terhubung ke Stripe. Periksa koneksi internet.",
  "error.crm.sourceFailed": "Stripe mengirim jawaban yang tidak dapat dibaca OpenBot. Coba lagi nanti.",
  "error.crm.sourceKeySaveFailed": "OpenBot tidak dapat menyimpan kunci Stripe di komputer ini.",
  "error.crm.off": "CRM nonaktif. Pemilik atau admin dapat mengaktifkannya di Pengaturan Server > Eksperimental.",
  "error.crm.settingsSaveFailed": "OpenBot tidak dapat menyimpan pengaturan CRM di server ini.",
} as const satisfies PartialTranslation<typeof source>;
