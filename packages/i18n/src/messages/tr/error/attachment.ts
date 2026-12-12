import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/attachment";

export const messages = {
  "error.attachment.notFound": "Böyle bir ek bulunamadı.",
  "error.attachment.fileTooLarge": "Dosyalardan biri 100 MB sınırını aşıyor.",
  "error.attachment.namedFileTooLarge": "{name} 100 MB sınırını aşıyor.",
  "error.attachment.emptyFile":
    "{name} boş veya OpenBot onu okuyamıyor. Dosyayı yeniden kaydedin, sonra yeniden ekleyin.",
  "error.attachment.totalTooLarge": "Eklerin toplam boyutu 250 MB sınırını aşıyor.",
  "error.attachment.unavailable": "Bu dosyaya artık ulaşılamıyor.",
  "error.attachment.noApp":
    "Bu bilgisayardaki hiçbir uygulama bu dosyayı açmadı. Dosyayı indirin, ardından dosya yöneticinizden açın.",
  "error.attachment.tooMany": "{limit} dosyadan fazlasını seçemezsiniz.",
  "error.attachment.mediaUnsupported":
    "Bu sunucu MP3 veya MOV eklerini desteklemiyor. Ana makinede OpenBot'u güncelleyip tekrar deneyin.",
  "error.attachment.emlUnsupported":
    "Bu sunucu EML eklerini desteklemiyor. Ana makinede OpenBot'u güncelleyip tekrar deneyin.",
  "error.attachment.zipUnsupported":
    "Bu sunucu ZIP eklerini desteklemiyor. Ana makinedeki OpenBot'u güncelleyin ve tekrar deneyin.",
  "error.attachment.mp4Unsupported":
    "Bu sunucu MP4 eklerini desteklemiyor. Ana makinedeki OpenBot'u güncelleyin ve tekrar deneyin.",
  "error.attachment.svgUnsupported":
    "Bu sunucu SVG eklerini desteklemiyor. Ana makinedeki OpenBot'u güncelleyin ve tekrar deneyin.",
  "error.attachment.previewTooLarge": "Dosya boyutu 100 MB sınırının üzerinde.",
} as const satisfies PartialTranslation<typeof source>;
