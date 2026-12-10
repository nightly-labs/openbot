import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/crm";

export const messages = {
  "error.crm.serverTooOld": "Pelayan ini tidak menyokong CRM. Kemas kini OpenBot pada komputer yang menjalankannya.",
  "error.crm.tooLargeToSend": "Halaman CRM ini terlalu besar untuk dihantar ke klien ini.",
  "error.crm.customerMissing": "Pelanggan ini tidak lagi wujud.",
  "error.crm.planMissing": "Pelan ini tidak lagi wujud.",
  "error.crm.paymentMissing": "Pembayaran ini tidak lagi wujud.",
  "error.crm.tagMissing": "Tag ini tidak lagi wujud.",
  "error.crm.statusMissing": "Status ini tidak lagi wujud.",
  "error.crm.proposalMissing": "Cadangan ini tidak lagi wujud atau telah diputuskan.",
  "error.crm.tagExists": "Tag dengan nama ini sudah wujud.",
  "error.crm.statusExists": "Status dengan nama ini sudah wujud.",
  "error.crm.builtinStatus": "Anda tidak boleh menamakan semula atau memadam status terbina dalam.",
  "error.crm.tooManyStatuses": "CRM mempunyai bilangan status maksimum. Padam satu status dahulu.",
  "error.crm.tooManyTags": "CRM mempunyai bilangan tag maksimum. Padam satu tag dahulu.",
  "error.crm.tooManyPlans": "Pelanggan ini mempunyai bilangan pelan maksimum. Padam satu pelan dahulu.",
  "error.crm.paymentPaid": "Pembayaran ini telah dibayar. Tandakannya sebagai belum dibayar dahulu.",
  "error.crm.splitTotal": "Bahagian-bahagian mesti berjumlah sama dengan amaun pembayaran.",
  "error.crm.planEndsBeforeStart": "Pelan tidak boleh tamat sebelum ia bermula.",
  "error.crm.currencyInUse": "Anda tidak boleh menukar mata wang pelanggan yang mempunyai pelan atau pembayaran.",
  "error.crm.badCursor": "Halaman ini tidak lagi sah. Muatkan senarai semula.",
  "error.crm.invalidChange": "Perubahan ini tidak sah.",
  "error.crm.agentNotAllowed":
    "Ejen ini tidak boleh menggunakan CRM. Pemilik atau pentadbir boleh membenarkannya: buka halaman CRM, klik Cadangan, klik butang dengan bilangan ejen, dan hidupkan ejen ini.",
  "error.crm.tooManyProposals":
    "Terdapat terlalu banyak cadangan yang menunggu keputusan. Tunggu sehingga seseorang memutuskannya.",
  "error.crm.amountInvalid": "Tulis amaun sebagai nombor, seperti 129.00.",
  "error.crm.amountDecimals": "Amaun mempunyai terlalu banyak tempat perpuluhan untuk {currency}.",
  "error.crm.fieldPrivate": "Medan ini peribadi. Ejen tidak boleh membacanya atau menapis mengikutnya.",
  "error.crm.sourceOwned": "Stripe menyimpan baris ini. Tukarnya dalam Stripe; CRM mendapat perubahan pada penyegerakan seterusnya.",
  "error.crm.sourceConnected": "Stripe sudah disambungkan ke CRM ini.",
  "error.crm.sourceMissing": "Sambungan Stripe ini tidak lagi wujud.",
  "error.crm.sourceSecretKey":
    "Ini ialah kunci rahsia, yang boleh mengubah akaun Stripe anda. Buat kunci terhad dengan akses baca sahaja.",
  "error.crm.sourceInvalidKey": "Stripe tidak menerima kunci ini. Salin kunci terhad itu semula.",
  "error.crm.sourcePermission":
    "Kunci ini tidak dapat membaca pelanggan, invois, langganan, acara dan produk. Berikannya akses baca kepada semua itu.",
  "error.crm.sourceRateLimited": "Stripe menerima terlalu banyak permintaan. Cuba lagi dalam seminit.",
  "error.crm.sourceNetwork": "OpenBot tidak dapat menyambung ke Stripe. Semak sambungan internet.",
  "error.crm.sourceFailed": "Stripe menghantar jawapan yang tidak dapat dibaca oleh OpenBot. Cuba lagi nanti.",
  "error.crm.sourceKeySaveFailed": "OpenBot tidak dapat menyimpan kunci Stripe pada komputer ini.",
  "error.crm.off": "CRM dimatikan. Pemilik atau pentadbir boleh menghidupkannya dalam Tetapan Pelayan > Eksperimen.",
  "error.crm.settingsSaveFailed": "OpenBot tidak dapat menyimpan tetapan CRM pada pelayan ini.",
} as const satisfies PartialTranslation<typeof source>;
