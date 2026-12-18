import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/messaging";

export const messages = {
  "error.messaging.notConnected": "Bu Slack çalışma alanıyla bağlantı yok.",
  "error.messaging.unsupported": "Bu bilgisayarın Slack ile bağlantı kurması mümkün değil.",
  "error.messaging.relayUnavailable":
    "OpenBot bu bilgisayarda Slack olaylarını alamıyor. Oturum açın, bu bilgisayara bir ad verin ve tekrar deneyin.",
  "error.messaging.discordNotConnected": "Bu Discord sunucusu bağlı değil.",
  "error.messaging.discordUnsupported": "Bu bilgisayar Discord'a bağlanamıyor.",
  "error.messaging.discordRelayUnavailable":
    "OpenBot bu bilgisayarda Discord etkinliklerini alamıyor. Oturum açın, bu bilgisayara bir ad verin ve tekrar deneyin.",
  "error.messaging.discordRolesUnsupported":
    "OpenBot henüz Discord rollerini listeleyemiyor. Daha sonra yeniden deneyin.",
  "error.messaging.telegramNotConnected": "Bu Telegram sohbeti bağlı değil.",
  "error.messaging.telegramUnsupported": "Bu bilgisayar Telegram'a bağlanamıyor.",
  "error.messaging.telegramRelayUnavailable":
    "OpenBot bu bilgisayarda Telegram'a ulaşamıyor. Oturum açın, bu bilgisayara bir ad verin ve tekrar deneyin.",
  "error.messaging.telegramRelayUnreachable":
    "OpenBot bu bilgisayardan hizmetine bağlanamıyor. İnternet bağlantısını, VPN'i, proxy'yi veya güvenlik duvarını kontrol edin ve tekrar deneyin.",
  "error.messaging.telegramRelayCertificate":
    "OpenBot bu bilgisayardan hizmetine güvenli bir bağlantı kuramıyor. HTTPS trafiğini tarayan bir güvenlik yazılımı veya bu bilgisayardaki yanlış tarih ve saat buna neden olabilir. Bunları kontrol edin ve yeniden deneyin.",
  "error.messaging.telegramServiceUnavailable": "OpenBot şu anda Telegram'ı bağlayamıyor. Daha sonra tekrar deneyin.",
  "error.messaging.whatsappNotConnected": "Bu WhatsApp numarası bağlı değil.",
  "error.messaging.whatsappUnsupported": "Bu bilgisayar WhatsApp'a bağlanamıyor.",
  "error.messaging.whatsappTooManySenders": "Bir WhatsApp numarası en fazla 200 kişiye ve gruba izin verebilir.",
  "error.messaging.whatsappNumberNotFound":
    "Bu numaranın WhatsApp hesabı yok. Numarayı ülke koduyla yazın, örneğin +44 7700 900123.",
  "error.messaging.whatsappSenderNotFound": "Bu kişi veya grup artık listede değil.",
  "error.messaging.whatsappRequestEnded": "Bu istek sona erdi. Yeni bir kod için kişiden tekrar yazmasını isteyin.",
  "error.messaging.whatsappAgentUnsupported": "Bu bilgisayar bir WhatsApp ajanı bağlayamıyor.",
  "error.messaging.whatsappAgentAgentMissing": "Bu ajan artık mevcut değil. Başka bir ajan seçin.",
  "error.messaging.whatsappAgentTokenRefused":
    "WhatsApp bu API anahtarını kabul etmedi. Anahtarı WhatsApp → Ayarlar → Ajanlar bölümünden tekrar kopyalayın veya yeni bir anahtar oluşturun.",
  "error.messaging.whatsappAgentUnreachable":
    "OpenBot şu anda WhatsApp'a ulaşamıyor. İnternet bağlantısını kontrol edin ve tekrar deneyin.",
  "error.messaging.whatsappAgentLimit":
    "WhatsApp en fazla 5 ajana izin verir. Buradan birinin bağlantısını kesin, ardından yeni anahtarı bağlayın.",
  "error.messaging.memoryLimit": "Bağlı bir çalışma alanı en fazla {limit} belleğe sahip olabilir. Önce birini silin.",
} as const satisfies PartialTranslation<typeof source>;
