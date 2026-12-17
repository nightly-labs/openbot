import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/mobile/shared";

export const messages = {
  "mobile.shared.crop.choose": "Tamam",
  "mobile.shared.crop.label": "Fotoğrafı kes",
  "mobile.shared.crop.hint": "Fotoğrafı taşımak için sürükleyin. Ölçeklemek için çimdikleyin.",
  "mobile.shared.splash.loading": "Hesabınız getiriliyor",
  "mobile.shared.photo.openFailed": "Bu fotoğraf açılamıyor. Yeniden deneyin.",
  "mobile.shared.photo.tooLarge": "OpenBot bu fotoğrafı yeterince küçültemedi. Daha sade bir fotoğraf seçin.",
  "mobile.shared.save.changes": "Değişiklikleri sakla",
  "mobile.shared.permission.openSettings": "Ayarlar'ı aç",
  "mobile.shared.permission.notNow": "Şimdi değil",
  "mobile.shared.permission.camera.title": "Kamera erişimi kapalı",
  "mobile.shared.permission.camera.body": "Kod taramak ve fotoğraf çekmek için Ayarlar'da OpenBot'a kamera izni verin.",
  "mobile.shared.permission.microphone.title": "Mikrofon kapalı",
  "mobile.shared.permission.microphone.body": "Dikte etmek ve konuşmak için Ayarlar'da OpenBot'a mikrofon izni verin.",
  "mobile.shared.permission.photos.title": "Fotoğraf erişimi kapalı",
  "mobile.shared.permission.photos.body":
    "Fotoğraf kaydetmek ve eklemek için Ayarlar'da OpenBot'a fotoğraf izni verin.",
  "mobile.shared.permission.notifications.title": "Bildirimler kapalı",
  "mobile.shared.permission.notifications.body":
    "Yanıtları ve istekleri almak için Ayarlar'da OpenBot bildirimlerini açın.",
  "mobile.shared.permission.location.title": "Konum erişimi kapalı",
  "mobile.shared.permission.location.body": "Konumunuzu paylaşmak için Ayarlar'da OpenBot'a konum izni verin.",
  "mobile.shared.unavailable.permissionTitle": "Rolünüz için kullanılamıyor",
  "mobile.shared.unavailable.permissionBody": "Bu sunucunun bir sahibine veya yöneticisine sorun.",
  "mobile.shared.unavailable.updateTitle": "Bu sunucunun güncellenmesi gerekiyor",
  "mobile.shared.unavailable.updateBody": "Bunu telefonunuzda kullanmak için bu sunucudaki OpenBot'u güncelleyin.",
  "mobile.shared.unavailable.offlineTitle": "Bu sunucu çevrimdışı",
  "mobile.shared.unavailable.offlineBody": "Sunucu bağlandığında bu görünür.",
} as const satisfies PartialTranslation<typeof source>;
