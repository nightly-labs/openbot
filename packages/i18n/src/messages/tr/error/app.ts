import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/app";

export const messages = {
  "error.app.externalLinkProtocol": "Yalnızca HTTP(S) bağlantıları harici tarayıcıda açılabilir.",
  "error.app.notificationsUnsupported": "Masaüstü bildirimleri bu sistemde desteklenmiyor.",
  "error.app.notificationSettingsMissing": "Bu sistemde bildirim ayarları sayfası yok.",
  "error.app.notReady": "OpenBot henüz hazır değil.",
  "error.app.macSecureStorageUnavailable": "macOS güvenli depolaması mevcut değil.",
  "error.app.secretStorageUnavailable": "Sistem sır depolaması kullanılamıyor.",
  "error.app.remoteIdentityUnavailable": "Uzak ana makinenin kimlik bilgisine ulaşılamıyor.",
  "error.app.iceServersMissing": "Uzak Signal ICE sunucularını henüz vermedi.",
  "error.app.finishLocalTest": "Ekran değiştirmeden önce yerel testi tamamlayın.",
  "error.app.windowBlockedBySecuritySoftware":
    "Bu bilgisayardaki güvenlik yazılımı muhtemelen OpenBot penceresini durdurdu. Güvenlik yazılımınızda, örneğin Kaspersky'de, OpenBot.exe dosyasını güvenilir uygulama olarak ekleyin. Ardından OpenBot'u yeniden başlatın.",
} as const satisfies PartialTranslation<typeof source>;
