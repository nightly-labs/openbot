import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/extension";

export const messages = {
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
  "extension.signIn.appHint":
    "İsteği yalnızca yazdığın e-postayı kullanan OpenBot uygulamaları alır. OpenBot'ta e-postayı Ayarlar → Profil bölümünde kontrol et. Oturum açma istekleri orada ertelendiyse Tekrar aç'a tıkla.",
} as const satisfies PartialTranslation<typeof source>;
