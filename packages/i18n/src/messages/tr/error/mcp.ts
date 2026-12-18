import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/mcp";

export const messages = {
  "error.mcp.managementFailed":
    "OpenBot, MCP erişimini güncelleyemedi. Bağlantı adını, izinleri ve sınırları kontrol edip tekrar deneyin.",
  "error.mcp.linkUnavailable": "Bu sunucu diğer sunucularla bağlanamaz. Önce sunucuyu hesabınızda yayımlayın.",
  "error.mcp.redirectByName": "Bu adrese ada göre ulaşılamıyor.",
  "error.mcp.redirectNotSignIn": "Bu adres bir giriş işleminin parçası değil.",
  "error.mcp.redirectRefused": "Oturum açma reddedildi. OpenBot'a dönüp tekrar deneyin.",
  "error.mcp.redirectNoSignIn":
    "Bu oturum açma işlemi artık etkin değil. OpenBot'a dönün ve oturum açmayı yeniden başlatın.",
  "error.mcp.redirectNotWaiting":
    "Bu bilgisayardaki OpenBot bu oturum açma işlemini beklemiyor. İşlemi OpenBot web uygulamasında, telefon uygulamasında veya başka bir bilgisayarda başlattıysanız, bu sayfanın tam adresini adres çubuğundan kopyalayın ve oradaki oturum açma penceresine yapıştırın. İşlemi bu bilgisayarda başlattıysanız, OpenBot'a dönün ve oturum açmayı yeniden başlatın.",
  "error.mcp.redirectSignedIn": "OpenBot'ta oturum açıldı. Bu pencereyi kapatabilirsiniz.",
  "error.mcp.redirectNotSaved": "Oturum açma tamamlanmadı. Nedenini görmek için OpenBot'a dönün.",
  "error.mcp.signInFileUnreadable": "MCP giriş dosyası okunamadı.",
  "error.mcp.signInFileTooLarge": "MCP giriş dosyası fazla büyük.",
  "error.mcp.unsupported": "Bu sunucu MCP sunucularını desteklemiyor.",
  "error.mcp.signInOnHost": "Bir MCP sunucusunda oturum açma yalnızca ana makinedeki OpenBot'ta çalışır.",
  "error.mcp.signInPageOnServer":
    "Bu oturum açma sayfası yalnızca sunucuda açılır. Sunucunun sahibinden veya yöneticisinden oturum açmasını isteyin.",
  "error.mcp.signInPageOnServerSwitch":
    "Bu oturum açma sayfası yalnızca sunucuda açılır. Bu sunucuya geçin, ardından yeniden Oturum aç'ı seçin.",
  "error.mcp.signInAppUnsupported":
    "Bu sunucu oturum açma uygulamalarını desteklemiyor. Ana makinedeki OpenBot'u güncelleyin.",
  "error.mcp.redirectRelayed": "OpenBot oturum açmayı sunucuya gönderdi. Bu pencereyi kapatabilirsiniz.",
  "error.mcp.relayEnded": "Bu oturum açma sona erdi. Yeniden başlatın.",
  "error.mcp.signInLinkNotReady": "Giriş sayfası henüz açılmadı. Biraz sonra yeniden dene.",
  "error.mcp.relayNoState":
    "Sunucunun oturum açma sayfası dönüş adresini korumuyor, bu yüzden OpenBot onu bu bilgisayarda açmaz.",
  "error.mcp.relayAddressInvalid": "Bu, bu oturum açmanın sonundaki adres değil. Tarayıcıdan tam adresi kopyalayın.",
} as const satisfies PartialTranslation<typeof source>;
