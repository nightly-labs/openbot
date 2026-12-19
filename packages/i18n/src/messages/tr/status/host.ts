import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/host";

export const messages = {
  "status.host.sessionRecovery":
    "OpenBot kayıtlı oturumu okuyamıyor. İlk kullandığınız anahtarlık kilitli veya eksik olabilir. Yeniden oturum açmadan veya Kasayı sıfırlamadan önce anahtarlığa erişimi geri yükleyin ve sunucuyu yeniden başlatın.",
  "status.host.registered": "Bu OpenBot, WebRTC üzerinden erişim için kaydedildi.",
  "status.host.keyRotated": "Sunucu anahtarı değiştirildi. Eşlenmiş cihazlar eşli kalır.",
  "status.host.identityUpdated": "Sunucunun kimliği yenilendi.",
  "status.host.starting": "WebRTC ana makinesi açılıyor…",
  "status.host.ready": "Bu OpenBot, WebRTC bağlantılarını kabul etmeye hazır.",
  "status.host.readyEmailSubject": "OpenBot sunucunuz hazır",
  "status.host.readyEmailTitle": "Sunucunuz hazır",
  "status.host.readyEmailInstructions":
    "Bu e-posta adresiyle OpenBot’a giriş yapın. Ardından sunucu listenizden {name} adlı sunucuyu seçin.",
  "status.host.readyEmailOpen": "OpenBot’a git",
  "status.host.readyEmailHelp": "Yardıma mı ihtiyacınız var? Bu e-postayı yanıtlayın.",
  "status.host.readyEmailFooter": "Özel bir sunucu sipariş ettiğiniz için bu e-postayı aldınız.",
  "status.host.signalLost": "Diğer cihazlar şu anda bu OpenBot'a ulaşamıyor. Yeniden bağlanıyor.",
  "status.host.stopping": "Bu OpenBot özel yapılıyor…",
  "status.host.private": "Bu OpenBot özel.",
  "status.host.removed": "Bu OpenBot hesabınızdan kaldırıldı. Paylaşmak için yeniden yayımlayın.",
} as const satisfies PartialTranslation<typeof source>;
