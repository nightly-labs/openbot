import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/attachment";

export const messages = {
  "attachment.openFile": "Dosyayı aç",
  "attachment.preview": "{name} dosyasını önizle",
  "attachment.notFound": "Dosya bulunamıyor",
  "attachment.download": "{name} dosyasını indir",
  "attachment.downloadProgress": "{received} / {total}",
  "attachment.stopDownload": "{name} indirmesini durdur, %{percent}",
  "attachment.downloadFailed": "İndirme başarısız",
  "attachment.retryDownload": "{name} indirmesini yeniden dene",
  "attachment.open": "{name} dosyasını aç",
  "attachment.loadMedia": "{name} dosyasını oynat",
  "attachment.showPicture": "{name} görselini göster",
  "attachment.previewUnavailable": "Önizleme mevcut değil.",
  "attachment.error.preview": "{name} için önizleme oluşturulamadı. Yeniden deneyin.",
  "attachment.error.download": "Ekleri indirme başarısız oldu. Yeniden deneyin.",
  "attachment.error.open": "Bu ek ne açılabildi ne de kaydedilebildi. Yeniden deneyin.",
  "attachment.error.openFile": "Dosya açılamadı. Yeniden deneyin.",
  "attachment.error.fileFallback": "Dosya",
  "attachment.error.fileNotFound": "“{name}” bu konumda bulunamadı. Taşınmış veya silinmiş olabilir.",
  "attachment.error.linkBesideOriginal":
    "Bu bağlantı orijinal dosyaya göre yazılmış ve bir ek, dosyanın klasörünü saklamaz. Aracıdan bağlantılı dosyayı da göndermesini iste ya da orijinal dosyayı aracının klasöründen aç.",
  "attachment.error.previewFile": "“{name}” için önizleme oluşturulamadı. Yeniden deneyin.",
} as const satisfies PartialTranslation<typeof source>;
