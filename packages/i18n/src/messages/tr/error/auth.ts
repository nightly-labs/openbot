import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/auth";

export const messages = {
  "error.auth.serviceUnavailable":
    "OpenBot hesap hizmetine ulaşamadı. API'nin çalıştığını kontrol edin, ardından tekrar deneyin.",
  "error.auth.sessionTimeout":
    "OpenBot zamanında yanıt vermedi. İnternet bağlantınızı kontrol edin, ardından yeniden deneyin.",
  "error.auth.networkBlocked":
    "Bu ağdaki bir güvenlik duvarı veya proxy, OpenBot'un {host} adresine ulaşmasını engelledi. Ağ yöneticinizden {host} adresine izin vermesini isteyin, ardından tekrar deneyin.",
  "error.auth.signInFirst": "Önce OpenBot'ta oturum açın.",
  "error.auth.signInRequired": "Oturum açılması gerekiyor.",
  "error.auth.chatColorUnavailable": "Hesap hizmeti henüz sohbet renklerini desteklemiyor. Daha sonra yeniden deneyin.",
  "error.auth.accountChangedDuringRegister": "Bu sunucu kaydedilirken oturum açmış olan hesap değişti.",
  "error.auth.hostCredentialUnavailable":
    "Uzak ana makine kimlik bilgisi kullanılamıyor. Ana makineyi tekrar kaydedin.",
  "error.auth.codeNotVerified": "Giriş kodu doğrulanamadı.",
  "error.auth.serviceError": "Hesap hizmeti bir hata döndürdü.",
  "error.auth.serviceUnreachable":
    "OpenBot hesap hizmetine ulaşamadı. Bağlantınızı kontrol edin, ardından tekrar deneyin.",
  "error.auth.serviceTimeout": "Hesap hizmeti zamanında yanıt vermedi. Tekrar deneyin.",
  "error.auth.serviceStatus": "Hesap hizmeti bir hata döndürdü ({status}). Daha sonra tekrar deneyin.",
  "error.auth.invalidHostedServer": "Hesap hizmeti geçersiz bir barındırılan sunucu döndürdü.",
  "error.auth.invalidServerClaim": "Hesap hizmeti geçersiz bir sunucu kodu döndürdü.",
  "error.auth.invalidAccountDeletion": "Hesap hizmeti geçersiz bir hesap silme durumu döndürdü.",
  "error.auth.codeNotSent": "OpenBot giriş kodunu gönderemedi.",
  "error.auth.deliveryTimeout":
    "OpenBot teslimatı zamanında onaylayamadı. Kod yine de gelebilir; tekrar göndermeden önce teslimatı kontrol edin.",
  "error.auth.deliveryInterrupted":
    "OpenBot teslimatı onaylamadan önce bağlantı kesildi. Başka bir kod göndermekten kaçınmak için teslimatı kontrol edin.",
  "error.auth.deliveryUnknown":
    "OpenBot giriş kodunun gönderilip gönderilmediğini onaylayamadı. Tekrar göndermeden önce teslimatı kontrol edin.",
  "error.auth.companySignInFailed": "Şirket oturum açma işlemi tamamlanmadı. Tekrar deneyin.",
  "error.auth.companySignInCancelled": "Şirket oturum açma işlemi iptal edildi.",
  "error.auth.companySignInTimeout": "Şirket oturum açma işlemi çok uzun sürdü. Oturum açma sayfasını yeniden açın.",
  "error.auth.companySignInRefused": "Şirketinizdeki oturum açma işlemi iptal edildi veya reddedildi.",
  "error.auth.companySignInDomainMismatch":
    "Şirket hesabında, kurulumda yer almayan bir alan adına ait bir e-posta var.",
  "error.auth.companySignInAccountDisabled": "Şirketiniz bu hesabı kapattı. Yöneticinize başvurun.",
  "error.auth.companySignInOff": "Bu e-posta için şirket oturum açma özelliği kapalı.",
  "error.auth.companySignInEmailMissing": "Şirket hesabınız doğrulanmış bir e-posta adresi sağlamadı.",
  "error.auth.companySignInUnavailable": "Bu OpenBot, şirket oturum açma işlemi için tarayıcı açamıyor.",
  "error.auth.companySignInProviderRejected": "Sağlayıcı istemci kimliğini veya gizli anahtarını kabul etmedi.",
  "error.auth.companySignInTokenInvalid": "Sağlayıcı, OpenBot'un doğrulayamadığı bir oturum açma bilgisi döndürdü.",
  "error.auth.companySignInProviderUnreachable": "Şirket oturum açma sağlayıcısı yanıt vermedi.",
  "error.auth.companySignInDomainTaken": "Bu alan adlarından biri zaten başka bir sunucu üzerinden oturum açıyor.",
  "error.auth.companySignInNoServer": "Şirket oturum açma özelliğini ayarlamadan önce bu sunucuyu başlatın.",
} as const satisfies PartialTranslation<typeof source>;
