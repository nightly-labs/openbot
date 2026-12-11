import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/remote";

export const messages = {
  "status.remote.setupMacOnly": "İzin kurulumu macOS'ta kullanılabilir.",
  "status.remote.setupInstallHost": "Uzak masaüstü ana makine bileşenini kurun, ardından yeniden denetleyin.",
  "status.remote.setupUpdateRuntime": "macOS izinlerini denetlemek için uzak masaüstü çalışma zamanını güncelleyin.",
  "status.remote.setupCheckFailed":
    "Sunshine izin denetimini tamamlayamadı. Ana makine oturumunu denetleyin ve yeniden deneyin.",
  "status.remote.setupServiceFailed":
    "Uzak masaüstü hizmeti başlatılamadı. Bu macOS kullanıcısının etkin bir grafik arayüz oturumu olduğundan emin olun.",
  "status.remote.connectingSunshine": "Sunshine ile bağlantı kuruluyor…",
  "status.remote.switchingMonitor": "Paylaşılan ekran değiştiriliyor…",
  "status.remote.controlConnected": "Uzaktan denetim bağlandı.",
  "status.remote.controlFailed": "Uzaktan denetim başarısız oldu.",
  "status.remote.stagePreferences": "Yerel sohbet tercihleri getiriliyor: {reason}",
  "status.remote.stageConnection": "Masaüstüyle bağlantı kuruluyor: {reason}",
  "status.remote.stageCompatibility": "Masaüstü uyumluluğu denetleniyor: {reason}",
  "status.remote.stageAgents": "Ajanlar getiriliyor: {reason}",
  "status.remote.stageReads": "Okunma durumu yükleniyor: {reason}",
  "status.remote.suspendedDetail":
    "Bağlanmadan önce OpenBot Mobile'ı veya masaüstü uygulamasını güncelleyin.\n{detail}",
  "status.remote.cooldownDetail":
    "{limit} denemeden sonra bağlantı başarısız oldu. {minutes}:{seconds} sonra yeniden denenecek.\n{detail}",
  "status.remote.cooldown":
    "{limit} denemeden sonra bağlantı başarısız oldu. {minutes}:{seconds} sonra yeniden denenecek.",
  "status.remote.connectionLostDetail": {
    one: "Bağlantı koptu. {count} sn sonra yeniden denenecek.\n{detail}",
    other: "Bağlantı koptu. {count} sn sonra yeniden denenecek.\n{detail}",
  },
  "status.remote.connectionLost": {
    one: "Bağlantı koptu. {count} sn sonra yeniden denenecek.",
    other: "Bağlantı koptu. {count} sn sonra yeniden denenecek.",
  },
  "status.remote.attemptFailedDetail": {
    one: "Bağlantı denemesi başarısız oldu. {count} sn sonra yeniden denenecek.\n{detail}",
    other: "Bağlantı denemesi başarısız oldu. {count} sn sonra yeniden denenecek.\n{detail}",
  },
  "status.remote.attemptFailed": {
    one: "Bağlantı denemesi başarısız oldu. {count} sn sonra yeniden denenecek.",
    other: "Bağlantı denemesi başarısız oldu. {count} sn sonra yeniden denenecek.",
  },
  "status.remote.reconnectingDetail": {
    one: "Tekrar bağlanmayı deniyor {attempt}/{count}\n{detail}",
    other: "Tekrar bağlanmayı deniyor {attempt}/{count}\n{detail}",
  },
  "status.remote.reconnecting": {
    one: "Tekrar bağlanmayı deniyor {attempt}/{count}",
    other: "Tekrar bağlanmayı deniyor {attempt}/{count}",
  },
  "status.remote.messageCut":
    "[Bu mesajın {size} MB'lık kısmı bu cihazda gösterilmiyor. Tamamını okumak için sunucuyu çalıştıran bilgisayarda açın.]",
} as const satisfies PartialTranslation<typeof source>;
