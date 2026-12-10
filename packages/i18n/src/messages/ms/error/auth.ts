import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/auth";

export const messages = {
  "error.auth.serviceUnavailable":
    "OpenBot tidak dapat menghubungi perkhidmatan akaun. Pastikan API sedang berjalan, kemudian cuba lagi.",
  "error.auth.sessionTimeout": "OpenBot tidak menjawab dalam masa yang ditetapkan. Semak sambungan internet anda, kemudian cuba lagi.",
  "error.auth.networkBlocked":
    "Tembok api atau proksi pada rangkaian ini menghalang OpenBot daripada menghubungi {host}. Minta pentadbir rangkaian anda membenarkan {host}, kemudian cuba lagi.",
  "error.auth.signInFirst": "Log masuk ke OpenBot terlebih dahulu.",
  "error.auth.signInRequired": "Log masuk diperlukan.",
  "error.auth.chatColorUnavailable": "Perkhidmatan akaun belum menyokong warna sembang lagi. Cuba lagi nanti.",
  "error.auth.accountChangedDuringRegister": "Akaun yang dilog masuk bertukar semasa pelayan ini sedang didaftarkan.",
  "error.auth.hostCredentialUnavailable": "Kelayakan hos jauh tidak tersedia. Daftarkan hos itu semula.",
  "error.auth.codeNotVerified": "Kod log masuk tidak dapat disahkan.",
  "error.auth.serviceError": "Perkhidmatan akaun mengembalikan ralat.",
  "error.auth.serviceUnreachable":
    "OpenBot tidak dapat menghubungi perkhidmatan akaun. Semak sambungan anda, kemudian cuba lagi.",
  "error.auth.serviceTimeout": "Perkhidmatan akaun tidak menjawab dalam masa yang ditetapkan. Cuba lagi.",
  "error.auth.serviceStatus": "Perkhidmatan akaun mengembalikan ralat ({status}). Cuba lagi nanti.",
  "error.auth.invalidHostedServer": "Perkhidmatan akaun mengembalikan pelayan terhos yang tidak sah.",
  "error.auth.invalidServerClaim": "Perkhidmatan akaun mengembalikan tuntutan pelayan yang tidak sah.",
  "error.auth.codeNotSent": "OpenBot tidak dapat menghantar kod log masuk.",
  "error.auth.deliveryTimeout":
    "OpenBot tidak dapat mengesahkan penghantaran tepat pada masanya. Kod mungkin masih tiba; semak penghantaran sebelum menghantar semula.",
  "error.auth.deliveryInterrupted":
    "Sambungan terputus sebelum OpenBot mengesahkan penghantaran. Semak penghantaran untuk mengelakkan penghantaran kod lain.",
  "error.auth.deliveryUnknown":
    "OpenBot tidak dapat mengesahkan sama ada kod log masuk telah dihantar. Semak penghantaran sebelum menghantar semula.",
  "error.auth.companySignInFailed": "Log masuk syarikat tidak selesai. Cuba lagi.",
  "error.auth.companySignInCancelled": "Log masuk syarikat telah dibatalkan.",
  "error.auth.companySignInTimeout": "Log masuk syarikat mengambil masa terlalu lama. Buka halaman log masuk semula.",
  "error.auth.companySignInRefused": "Log masuk di syarikat anda telah dibatalkan atau ditolak.",
  "error.auth.companySignInDomainMismatch": "Akaun syarikat mempunyai e-mel pada domain yang tiada dalam persediaan.",
  "error.auth.companySignInAccountDisabled": "Syarikat anda mematikan akaun ini. Tanya pentadbir anda.",
  "error.auth.companySignInOff": "Log masuk syarikat dimatikan untuk e-mel ini.",
  "error.auth.companySignInEmailMissing": "Akaun syarikat anda tidak memberikan alamat e-mel yang disahkan.",
  "error.auth.companySignInUnavailable": "OpenBot ini tidak dapat membuka pelayar untuk log masuk syarikat.",
  "error.auth.companySignInProviderRejected": "Penyedia tidak menerima ID klien atau rahsia tersebut.",
  "error.auth.companySignInTokenInvalid": "Penyedia memberikan log masuk yang tidak dapat disemak oleh OpenBot.",
  "error.auth.companySignInProviderUnreachable": "Penyedia log masuk syarikat tidak menjawab.",
  "error.auth.companySignInDomainTaken": "Salah satu domain ini sudah log masuk melalui pelayan lain.",
  "error.auth.companySignInNoServer": "Mulakan pelayan ini sebelum anda menyediakan log masuk syarikat.",
} as const satisfies PartialTranslation<typeof source>;
