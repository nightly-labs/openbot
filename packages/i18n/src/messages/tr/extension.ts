import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/extension";

export const messages = {
  "extension.signIn.unreachable":
    "OpenBot bu tarayıcıdan {host} adresine bağlanamıyor. Uzantının Site erişimi ayarlarında {host} adresine erişebildiğinden ve hiçbir güvenlik duvarı, VPN veya şirket politikasının bunu engellemediğinden emin olun. Sonra tekrar deneyin.",
  "extension.signIn.allowAccess": "{host} erişimine izin ver",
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
