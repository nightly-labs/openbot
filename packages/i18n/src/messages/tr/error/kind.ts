import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/kind";

export const messages = {
  "error.kind.network": "Bağlanılamadı. Bağlantınızı kontrol edip tekrar deneyin.",
  "error.kind.timeout": "İstek çok uzun sürdü. Tekrar denemeden önce işlemin tamamlanıp tamamlanmadığını kontrol edin.",
  "error.kind.storage": "Depolama alanı yetersiz. OpenBot'u çalıştıran bilgisayarda yer açıp tekrar deneyin.",
  "error.kind.filePermission":
    "OpenBot'un bu işlemi tamamlama izni yok. Dosya veya klasör izinlerini kontrol edip tekrar deneyin.",
  "error.kind.notFound":
    "Gerekli bir dosya veya klasör bulunamadı. Onu geri yükleyin veya başkasını seçip tekrar deneyin.",
  "error.kind.readOnly": "Bu klasör salt okunur. Yazabileceğiniz bir klasör seçip tekrar deneyin.",
  "error.kind.conflict": "Bu ada sahip bir öğe zaten var. Farklı bir ad seçin, ardından tekrar deneyin.",
  "error.kind.auth":
    "Kimlik doğrulama başarısız oldu. Hesabınızı veya sunucu bağlantınızı kontrol edip tekrar deneyin.",
  "error.kind.permission": "Bu işlemi tamamlama izniniz yok. Sahipten erişim isteyin.",
  "error.kind.rateLimit": "Çok fazla istek. Biraz bekleyip tekrar deneyin.",
  "error.kind.service": "Hizmet kullanılamıyor. Biraz bekleyip tekrar deneyin.",
  "error.kind.clock":
    "OpenBot'u çalıştıran bilgisayarın tarihi veya saati muhtemelen yanlış olduğu için güvenli bağlantı kurulamadı. Tarihi ve saati düzeltin, ardından tekrar deneyin.",
  "error.kind.interrupted": "Yanıt bitmeden bağlantı kapandı. Mesajınızı yeniden gönderin.",
} as const satisfies PartialTranslation<typeof source>;
