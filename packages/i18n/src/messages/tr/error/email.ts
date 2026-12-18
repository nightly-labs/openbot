import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/email";

export const messages = {
  "error.email.serverTooOld":
    "Bu sunucu e-postayı desteklemiyor. OpenBot'u, sunucuyu çalıştıran bilgisayarda güncelleyin.",
  "error.email.tooLargeToSend": "Bu e-posta, bu istemciye gönderilemeyecek kadar büyük.",
  "error.email.auth": "Posta sunucusu bu kullanıcı adını ve şifreyi kabul etmiyor.",
  "error.email.appPassword":
    "Bu sağlayıcı normal şifrenizi değil, bir uygulama şifresi istiyor. Hesap ayarlarınızda bir uygulama şifresi oluşturun ve burada kullanın.",
  "error.email.oauthOnly":
    "Bu sağlayıcı şifre değil, yalnızca kendi oturum açma yöntemini kabul ediyor. OpenBot henüz ona bağlanamıyor.",
  "error.email.network":
    "OpenBot posta sunucusuna bağlanamıyor. Sunucu adını, bağlantı noktasını ve internet bağlantısını kontrol edin.",
  "error.email.tls":
    "Posta sunucusu geçerli bir güvenli bağlantı sağlamadı. Sunucu adını ve güvenlik ayarını kontrol edin.",
  "error.email.timeout": "Posta sunucusu zamanında yanıt vermedi. Tekrar deneyin.",
  "error.email.server": "Posta sunucusu isteği reddetti. Daha sonra tekrar deneyin.",
  "error.email.senderRefused":
    "Posta sunucusu bu posta kutusunun bu adresten göndermesine izin vermiyor. Başka bir Gönderen adresi seçin.",
  "error.email.recipientRefused":
    "Posta sunucusu bir alıcıyı reddetti. Alıcı, Bilgi ve Gizli adreslerini kontrol edin.",
  "error.email.messageRefused":
    "Posta sunucusu bu e-postayı reddetti ve göndermedi. E-postayı değiştirin veya nedenini posta sağlayıcınıza sorun.",
  "error.email.busy":
    "Posta sunucusu bu e-postayı şu anda alamıyor, bu yüzden gönderilmedi. Daha sonra tekrar deneyin.",
  "error.email.maybeSent":
    "Posta sunucusu bu e-postayı onaylamadı, bu yüzden zaten gönderilmiş olabilir. Tekrar göndermeden önce bir alıcıya sorun.",
  "error.email.keywords": "Bu posta sunucusu iletilerde etiket tutamıyor.",
  "error.email.duplicate": "Bu zaten var.",
  "error.email.limit":
    "Bu sunucuda en fazla posta kutusu sayısına ulaşıldı. Başka bir tane eklemeden önce birini kaldırın.",
  "error.email.missing": "Bu artık yok. E-postaları yeniden yükleyin.",
  "error.email.tooLarge": "Dosyalar çok büyük. Daha az veya daha küçük dosya gönderin.",
  "error.email.filesGone": "Eklenen dosyalar artık sunucuda değil. Onları kaldırıp yeniden ekleyin.",
  "error.email.secretStorage": "OpenBot posta şifresini bu bilgisayara kaydedemiyor.",
  "error.email.saveFailed": "OpenBot e-posta ayarlarını bu bilgisayara kaydedemiyor.",
  "error.email.noReply": "Model bir yanıt yazmadı. Tekrar dene.",
} as const satisfies PartialTranslation<typeof source>;
