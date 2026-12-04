import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/connector";

export const messages = {
  "error.connector.githubUnavailable": "Binaan OpenBot ini tiada GitHub App.",
  "error.connector.githubDenied": "Log masuk GitHub telah ditolak.",
  "error.connector.githubCodeExpired": "Kod GitHub telah tamat tempoh. Sambungkan GitHub semula.",
  "error.connector.githubDeviceFlowDisabled": "GitHub App tidak membenarkan log masuk peranti.",
  "error.connector.githubClientUnknown": "GitHub tidak mengenali ID Klien GitHub App ini.",
  "error.connector.githubUnexpected": "GitHub menghantar jawapan yang tidak dijangka: {detail}",
  "error.connector.githubUnreachable": "OpenBot tidak dapat menghubungi GitHub: {detail}",
  "error.connector.githubOffline":
    "OpenBot tidak dapat menghubungi GitHub. Semak sambungan internet dan tetapan DNS komputer atau pelayan yang menjalankan OpenBot, kemudian cuba lagi.",
  "error.connector.githubExpired": "Sambungan GitHub telah tamat tempoh. Sambungkan GitHub semula.",
  "error.connector.githubFileUnreadable": "Fail sambungan GitHub tidak dapat dibaca.",
  "error.connector.githubFileTooLarge": "Fail sambungan GitHub terlalu besar.",
  "error.connector.linkDenied": "Log masuk Link telah ditolak.",
  "error.connector.linkCodeExpired": "Log masuk Link telah tamat tempoh. Sambungkan Link semula.",
  "error.connector.linkUnexpected": "Link menghantar jawapan yang tidak dijangka: {detail}",
  "error.connector.linkUnreachable": "OpenBot tidak dapat menghubungi Link: {detail}",
  "error.connector.linkExpired": "Sambungan Link telah tamat tempoh. Sambungkan Link semula.",
  "error.connector.linkNotConnected": "Link tidak disambungkan. Sambungkannya dalam Tetapan pelayan > Bilik Kebal > Kad.",
  "error.connector.linkNoCard": "Akaun Link tiada kad. Tambahkan kad dalam Link.",
  "error.connector.linkFileUnreadable": "Fail sambungan Link tidak dapat dibaca.",
  "error.connector.linkFileTooLarge": "Fail sambungan Link terlalu besar.",
  "error.connector.nearSignIn": "Log masuk ke OpenBot untuk menggunakan dompet kripto.",
  "error.connector.nearServiceUnavailable": "Perkhidmatan dompet kripto tidak tersedia. Cuba lagi nanti.",
  "error.connector.nearWalletNotFound": "Dompet ini bukan milik akaun atau pelayan OpenBot ini.",
  "error.connector.nearWalletLimit": "Terlalu banyak dompet baharu hari ini. Cuba lagi esok.",
  "error.connector.nearProviderBusy": "NEAR Intents tidak menjawab buat masa ini. Cuba lagi dalam beberapa minit.",
  "error.connector.nearNoWallet": "Tiada dompet kripto disediakan. Sediakannya dalam Tetapan pelayan > Bilik Kebal > Kripto.",
  "error.connector.nearWalletExists": "Dompet kripto sudah disediakan.",
  "error.connector.nearFrozen":
    "Pembayaran daripada dompet kripto dijeda. Sambung semula dalam Tetapan pelayan > Bilik Kebal > Kripto.",
  "error.connector.nearAgentNotAllowed":
    "Ejen ini tidak boleh membayar daripada dompet kripto. Hidupkannya dalam Tetapan pelayan > Bilik Kebal > Kripto.",
  "error.connector.nearGrantExpired":
    "OpenBot tiada geran pembayaran untuk dompet kripto. Perbaharuinya dalam Tetapan pelayan > Bilik Kebal > Kripto.",
  "error.connector.nearUnknownAsset": "Dompet kripto tiada aset {asset}.",
  "error.connector.nearAmountInvalid": "{amount} bukan amaun yang sah bagi {asset}.",
  "error.connector.nearRecipientInvalid": "{recipient} bukan akaun NEAR atau chain:address.",
  "error.connector.nearRefused": "NEAR Intents Agent API menolak permintaan: {detail}",
  "error.connector.nearUnexpected": "NEAR Intents Agent API menghantar jawapan yang tidak dijangka: {detail}",
  "error.connector.nearUnreachable": "OpenBot tidak dapat menghubungi NEAR Intents Agent API: {detail}",
  "error.connector.nearFileUnreadable": "Fail dompet kripto tidak dapat dibaca.",
  "error.connector.nearFileTooLarge": "Fail dompet kripto terlalu besar.",
  "error.connector.nearSigningCanceled": "Tandatangan telah dibatalkan.",
  "error.connector.nearSigningExpired": "Tandatangan tidak tiba tepat pada masanya. Cuba lagi.",
  "error.connector.nearSigningInvalid": "Tandatangan daripada pelayar tidak sah.",
  "error.connector.nearSigningBusy": "Tandatangan lain sedang menunggu dalam pelayar. Selesaikan atau batalkannya dahulu.",
  "error.connector.nearPolicyCooldown": "Anda boleh menukar peraturan dompet lagi pada {time}.",
  "error.connector.nearPolicyPending": "Perubahan dasar tidak selesai. Cuba lagi dalam beberapa minit.",
  "error.connector.nearDeclined": "Pemilik menolak pembayaran tersebut.",
  "error.connector.nearUncertain":
    "OpenBot tidak tahu sama ada pembayaran telah dihantar. Jangan bayar lagi. Pemilik boleh menyemak sejarah dompet.",
  "error.connector.nearPaymentFailed": "Pembayaran gagal: {detail}",
  "error.connector.nearPaymentUnknown": "Pembayaran ini tidak lagi menunggu jawapan.",
  "error.connector.nearRuleFull": "Peraturan pembayaran boleh mempunyai paling banyak {limit} penerima.",
  "error.connector.nearRulesFull": "Dompet boleh mempunyai paling banyak {limit} peraturan pembayaran.",
  "error.connector.onePasswordCliMissing":
    "OpenBot tidak dapat mencari 1Password CLI. Pasangkannya dan hidupkan penyepaduannya dalam aplikasi 1Password, atau gunakan token akaun perkhidmatan.",
  "error.connector.onePasswordCliInstallFailed":
    "OpenBot tidak dapat memasang 1Password CLI. Semak sambungan ke internet, kemudian cuba lagi.",
  "error.connector.onePasswordCliSignedOut":
    "1Password CLI belum dilog masuk. Hidupkan penyepaduannya dalam aplikasi 1Password, kemudian sambung semula.",
  "error.connector.onePasswordAppUnreachable":
    "OpenBot tidak dapat menghubungi aplikasi 1Password. Buka 1Password dan nyahkuncinya. Dalam Tetapan > Pembangun, pastikan “Sepadukan dengan 1Password CLI” dihidupkan. Kemudian cuba lagi.",
  "error.connector.onePasswordCliFailed": "1Password CLI gagal: {detail}",
  "error.connector.onePasswordCliForbidden":
    "Akaun 1Password anda tidak membenarkan anda membuat bilik kebal kongsi atau akaun perkhidmatan. Minta kebenaran ini daripada pemilik atau pentadbir akaun, atau minta token akaun perkhidmatan daripada mereka dan klik “Guna token”.",
  "error.connector.onePasswordUnexpected": "1Password menghantar jawapan yang tidak dijangka: {detail}",
  "error.connector.onePasswordTokenRejected": "1Password tidak menerima token akaun perkhidmatan tersebut.",
  "error.connector.onePasswordUnreachable":
    "OpenBot tidak dapat menghubungi 1Password. Semak sambungan internet, kemudian cuba lagi.",
  "error.connector.onePasswordRateLimited": "1Password menerima terlalu banyak permintaan. Tunggu beberapa minit, kemudian cuba lagi.",
  "error.connector.onePasswordRequestLimit":
    "1Password menerima terlalu banyak permintaan daripada akaun perkhidmatan. Cuba lagi dalam 1 jam. Jika masih gagal, akaun 1Password anda telah mencapai had hariannya: cuba lagi dalam 24 jam. Semua akaun perkhidmatan bagi akaun anda dikira terhadap had ini.",
  "error.connector.onePasswordNoVault":
    "Akaun perkhidmatan tidak dapat membaca bilik kebal. Berikannya akses kepada bilik kebal, kemudian cuba lagi.",
  "error.connector.onePasswordReadFailed":
    "OpenBot tidak dapat membaca log masuk anda dalam 1Password. Putuskan sambungan 1Password, kemudian sambungkannya semula.",
  "error.connector.onePasswordFileUnreadable": "Fail sambungan 1Password tidak dapat dibaca.",
  "error.connector.onePasswordFileTooLarge": "Fail sambungan 1Password terlalu besar.",
  "error.connector.bitwardenFailed":
    "Tidak dapat membaca Bitwarden. Pasang CLI bw, log masuk, nyahkuncinya, dan buat satu folder bernama Shared with OpenBot. Sambung dengan kunci sesi baharu.",
  "error.connector.bitwardenCliMissing":
    "OpenBot tidak dapat mencari Bitwarden CLI. Pasang bw, pastikan ia berfungsi dalam terminal baharu, kemudian sambung semula.",
  "error.connector.bitwardenFolderMissing":
    "Bitwarden mesti mempunyai tepat satu folder bernama Shared with OpenBot. Buat folder tersebut atau buang folder tambahan, kemudian sambung semula.",
  "error.connector.bitwardenHostInput":
    "Masukkan alamat pelayan HTTPS, client_id dan client_secret kunci API, serta kata laluan induk.",
  "error.connector.bitwardenHostFailed":
    "Tidak dapat membuka Bitwarden pada pelayan ini. Semak alamat pelayan, kunci API dan kata laluan induk, dan pastikan satu folder dinamakan Shared with OpenBot. Kemudian sambung semula.",
  "error.connector.bitwardenHostSignInFailed":
    "Tidak dapat log masuk ke Bitwarden pada pelayan ini. Semak alamat pelayan dan kunci API, kemudian sambung semula.",
  "error.connector.bitwardenHostUnlockFailed":
    "Tidak dapat menyahkunci Bitwarden pada pelayan ini. Semak kata laluan induk, kemudian sambung semula.",
  "error.connector.bitwardenCliInstallFailed":
    "Tidak dapat memasang Bitwarden CLI pada pelayan ini. Semak sambungan rangkaiannya, kemudian sambung semula.",
  "error.connector.bitwardenCliCannotStart":
    "Bitwarden CLI tidak bermula pada pelayan ini. Sambung semula. Jika ia masih tidak bermula, pilih Bantuan > Laporkan masalah.",
  "error.connector.bitwardenFileUnreadable": "Fail sambungan Bitwarden tidak dapat dibaca.",
  "error.connector.passwordManagerUnknown": "OpenBot tidak mengenali pengurus kata laluan ini.",
  "error.connector.passwordManagerMethod": "Pengurus kata laluan ini tidak dapat disambungkan dengan cara ini.",
  "error.connector.passwordManagerNoSignIn": "Tiada halaman log masuk terbuka. Sambung semula.",
  "error.connector.protonPassFailed": "Tidak dapat menyambungkan Proton Pass. Sambung semula.",
  "error.connector.protonPassCliInstallFailed":
    "Tidak dapat memasang Proton Pass CLI. Semak sambungan rangkaian, kemudian sambung semula.",
  "error.connector.protonPassPlan":
    "Pelan Proton anda tidak membenarkan Proton Pass CLI. Tukar pelan, kemudian sambung semula.",
  "error.connector.protonPassPlanMissing":
    "Pelan Proton anda tidak menyertakan Proton Pass CLI. Ia memerlukan pelan Proton yang menyertakan Pass Plus. Tukar pelan, kemudian sambung semula.",
  "error.connector.protonPassExpired": "Akses Proton Pass telah tamat. Sambung semula.",
  "error.connector.protonPassKeyInvalid": "Masukkan kunci akses Proton Pass yang bermula dengan pst_.",
  "error.connector.protonPassExtraPassword": "Kata laluan tambahan tidak betul. Masukkannya semula.",
  "error.connector.protonPassExtraPasswordNotAsked": "Proton Pass tidak meminta kata laluan tambahan.",
  "error.connector.protonPassFileUnreadable": "Fail sambungan Proton Pass tidak dapat dibaca.",
  "error.connector.protonPassSignInTimeout": "Log masuk Proton mengambil masa terlalu lama. Sambung semula.",
  "error.connector.protonPassSetupFailed":
    "Tidak dapat membuat bilik kebal Shared with OpenBot atau kunci aksesnya dalam Proton Pass. Sambung semula.",
} as const satisfies PartialTranslation<typeof source>;
