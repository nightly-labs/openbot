import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/site";

export const messages = {
  "error.site.absolutePath": "Sitenin dizini için mutlak bir yol seçin.",
  "error.site.rootSymlink": "Barındırılan sitelerde sembolik bağlantı kullanılamaz.",
  "error.site.notDirectory": "Site kaynağı bir dizin olmalı.",
  "error.site.outsideWorkspace": "Site, bu ajanın çalışma alanı veya OpenBot Shared içinde olmalı.",
  "error.site.packageJsonInvalid": "Sitenin package.json dosyası geçerli değil.",
  "error.site.astroServerOutput": "Astro statik çıktı kullanmalı.",
  "error.site.astroAdapter": "Astro sunucu bağdaştırıcıları ve React entegrasyonu kullanılamaz.",
  "error.site.astroApiRoutes": "Astro API rotaları ve sunucu eylemleri kullanılamaz.",
  "error.site.astroMiddleware": "Astro ara yazılımı ve sunucu kaynağı kullanılamaz.",
  "error.site.astroNotBuilt": "Önce Astro projesini derleyin. Mevcut dist/ dizini gerekli.",
  "error.site.astroDistNotDirectory": "Astro dist/ gerçek bir dizin olmalı.",
  "error.site.astroDistOutside": "Astro dist/ proje dizininin içinde kalmalı.",
  "error.site.directoryOutsideRoot": "Site dizinleri kaynak kökünün içinde kalmalı.",
  "error.site.siteTooLarge": "Sitenin boyutu 2 MB sınırını aşıyor.",
  "error.site.missingIndex": "Site kökü index.html içermeli.",
  "error.site.symlink": "Sembolik bağlantı kullanılamaz: {name}",
  "error.site.unsupportedEntry": "Site girdisi desteklenmiyor: {name}",
  "error.site.tooManyFiles": "Bir sitedeki dosya sayısı en çok {limit} olabilir.",
  "error.site.hiddenFile": "Gizli dosya kullanılamaz: {path}",
  "error.site.unsafePath": "Bu dosya yolu kabul edilmez: {path}",
  "error.site.secretFile": "Kimlik bilgilerine, özel anahtarlara ve sunucu kaynak koduna izin verilmez: {path}",
  "error.site.fileType": "Bu dosya türü kabul edilmez: {path}",
  "error.site.fileOutsideRoot": "Site dosyaları kaynak kökünün içinde kalmalı: {path}",
  "error.site.fileTooLarge": "Bir dosyanın boyutu 1 MB sınırının üzerinde: {path}",
  "error.site.serverLimit": {
    one: "Bu sunucu {count} etkin site sınırına ulaştı. Başka bir site yayımlamak için bir siteyi silin veya daha fazla site içeren bir plana sahip bulut sunucusu kullanın.",
    other:
      "Bu sunucu {count} etkin site sınırına ulaştı. Başka bir site yayımlamak için bir siteyi silin veya daha fazla site içeren bir plana sahip bulut sunucusu kullanın.",
  },
  "error.site.sharedLimit":
    "Hesabınızın planı olmayan sunucuları etkin sitelerini paylaşır ve hepsi kullanımda. Burada bir site yayımlamak için bu sunuculardan birindeki bir siteyi silin, lisansınıza kullanıcı ekleyin veya daha fazla site içeren bir plana sahip bir bulut sunucusu kullanın.",
  "error.site.accountLimit":
    "Hesabınız tüm sunucularında en fazla sayıda etkin siteye sahip: {count}. Başka bir site yayımlamak için bir siteyi silin.",
  "error.site.unlinkedLimit": {
    one: "Bu bilgisayar bir sunucu değil ve hesabı {count} etkin site sınırına ulaştı. Başka bir site yayımlamak için bir siteyi silin veya daha fazla site içeren bir plana sahip bulut sunucusu kullanın.",
    other:
      "Bu bilgisayar bir sunucu değil ve hesabı {count} etkin site sınırına ulaştı. Başka bir site yayımlamak için bir siteyi silin veya daha fazla site içeren bir plana sahip bulut sunucusu kullanın.",
  },
} as const satisfies PartialTranslation<typeof source>;
