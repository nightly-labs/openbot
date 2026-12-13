import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/preview";

export const messages = {
  "preview.panel.label": "Dosyanın önizlemesi",
  "preview.panel.resize": "Dosya önizlemesinin boyutunu ayarla",
  "preview.panel.copy": "Dosya metnini kopyala",
  "preview.panel.openExternally": "Dosyayı dışarıda aç",
  "preview.panel.download": "Dosyayı bilgisayara indir",
  "preview.panel.reveal": "Dosyayı Finder'da aç",
  "preview.panel.transfer.title": "Sunucudan indiriliyor",
  "preview.panel.transfer.speed": "{size}/sn",
  "preview.panel.transfer.timeLeft": "{time} kaldı",
  "preview.panel.close": "Dosya önizlemesini gizle",
  "preview.panel.back": "Geri",
  "preview.panel.rawMarkdown": "Markdown kaynağını göster",
  "preview.panel.rawHtml": "HTML kaynağını göster",
  "preview.panel.wrapLines": "Uzun satırları kaydır",
  "preview.folder.empty": "Bu klasör boş.",
  "preview.folder.truncated": "Yalnızca ilk {limit} öğe gösteriliyor.",
  "preview.truncated": "Önizleme, {limit} karakterde kesildi.",
  "preview.unavailable": "Önizleme yok.",
  "preview.unsupported.title": "Önizleme yok",
  "preview.unsupported.description": "Bu tür dosyalar kendi varsayılan uygulamasıyla açılabilir.",
  "preview.unsupported.openExternally": "Dışarıda aç",
  "preview.tooLarge.title": "Dosya önizleme için çok büyük",
  "preview.tooLarge.description": "Önizleme 100 MB'a kadar çalışır. Bu dosyayı varsayılan uygulamasında açabilirsiniz.",
  "preview.tooLarge.pageDescription":
    "HTML sayfaları burada en fazla {megabytes} MB gösterilir. Görmek için dosyayı OpenBot dışında açın.",
  "preview.opening": "{name} açılıyor…",
  "preview.spreadsheet.readFailed": "Bu hesap tablosu okunamadı.",
  "preview.spreadsheet.tooLarge":
    "Bu elektronik tablo önizleme için çok büyük. Tamamını görmek için dosyayı açın veya indirin.",
  "preview.spreadsheet.truncated": "Önizleme ilk {rows} satır ve {columns} sütunla sınırlı.",
  "preview.document.readFailed": "Bu belge okunamadı.",
  "preview.document.empty": "Bu belgede gösterilecek metin yok.",
  "preview.document.truncated": "Önizleme belgenin ilk bölümüyle sınırlandırıldı.",
} as const satisfies PartialTranslation<typeof source>;
