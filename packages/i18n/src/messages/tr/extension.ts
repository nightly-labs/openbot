import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/extension";

export const messages = {
  "extension.signIn.title": "OpenBot'ta oturum açın",
  "extension.signIn.withWeb": "openbot.run ile oturum açın",
  "extension.signIn.waiting": "openbot.run penceresinde tamamlayın…",
  "extension.signIn.withCode": "Bunun yerine e-posta kodu kullanın",
  "extension.signIn.cancelled": "Oturum açma iptal edildi.",
  "extension.signIn.failed": "Oturum açılamadı.",
  "extension.signIn.sessionFailed": "Bu oturum denetlenemedi.",
  "extension.signIn.unreachable":
    "OpenBot bu tarayıcıdan {host} adresine bağlanamıyor. Uzantının Site erişimi ayarlarında {host} adresine erişebildiğinden ve hiçbir güvenlik duvarı, VPN veya şirket politikasının bunu engellemediğinden emin olun. Sonra tekrar deneyin.",
  "extension.signIn.accessOff": "Chrome OpenBot'u engelliyor",
  "extension.signIn.accessOffDetail": "{host} erişimi kapalı.",
  "extension.signIn.allow": "İzin ver",
  "extension.signIn.cannotReach": "OpenBot'a ulaşılamıyor",
  "extension.signIn.tipVpn": "VPN'inizi veya proxy'nizi kapatın.",
  "extension.signIn.tipIt": "BT ekibinden {host} için izin isteyin.",
  "extension.signIn.tipFirewall": "Güvenlik duvarınızda Chrome'a izin verin.",
  "extension.signIn.connected": "OpenBot'a bağlanıldı",
  "extension.signIn.companyUnsupported":
    "Bu e-posta şirketiniz üzerinden oturum açar. Geri dönün ve “openbot.run ile oturum açın” seçeneğini kullanın.",
  "extension.home.settings": "Ayarlar",
  "extension.browser.shareTabs": "Tarayıcı sekmelerini paylaş",
  "extension.browser.shareTabsDescription":
    "Ajanların açık sekme başlıklarını ve sorgu parametreleri olmadan sayfa adreslerini görmesine ve sekme kullanmadan önce sormasına izin verir.",
  "extension.signIn.withApp": "OpenBot uygulamalarıma gönder",
  "extension.signIn.appDescription":
    "Bilgisayarınızdaki ve telefonunuzdaki OpenBot'a bir oturum açma isteği göndeririz.",
  "extension.signIn.email": "E-posta",
  "extension.signIn.approveTitle": "Cihazınızda onaylayın",
  "extension.signIn.approveBody": "Cihazlarınızdan birinde OpenBot'u açın ve bu sayıyı seçin.",
  "extension.signIn.number": "Sayı {value}",
  "extension.signIn.deniedTitle": "İstek reddedildi",
  "extension.signIn.deniedBody": "Biri OpenBot uygulamasında reddetti. Kimse oturum açmadı.",
  "extension.signIn.blockedTitle": "Yanlış sayı",
  "extension.signIn.blockedBody": "Biri OpenBot uygulamasında başka bir sayı seçti. Kimse oturum açmadı.",
  "extension.signIn.expiredTitle": "İsteğin süresi doldu",
  "extension.signIn.expiredBody": "5 dakika içinde kimse yanıt vermedi. Kimse oturum açmadı.",
  "extension.signIn.rateLimited": "Çok fazla oturum açma isteği. {minutes} dk sonra tekrar deneyin.",
} as const satisfies PartialTranslation<typeof source>;
