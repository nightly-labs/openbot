import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/computerUse";

export const messages = {
  "error.computerUse.noAppToDrag": "OpenBot'un bu derlemesinde sürüklenecek uygulama yok.",
  "error.computerUse.helpWindowChanged": "Sürükleme başlamadan önce izin yardım penceresi değişti.",
  "error.computerUse.noAppToShow": "OpenBot'un bu derlemesinde gösterilecek uygulama yok.",
  "error.computerUse.noDriver": "Bu bilgisayarda Bilgisayar Kullanımı sürücüsü yok.",
  "error.computerUse.socketPathTooLong":
    "Bilgisayar Kullanımı soket yolu {length} karakter, bu sistem ise {limit} karaktere izin veriyor.",
  "error.computerUse.socketDirectoryNotDirectory": "Bilgisayar Kullanımı soket dizini {path} bir dizin değil.",
  "error.computerUse.socketDirectoryOtherOwner": "Bilgisayar Kullanımı soket dizini {path} başka bir kullanıcıya ait.",
  "error.computerUse.socketDirectoryShared": "Bilgisayar Kullanımı soket dizini {path} diğer kullanıcılara açık.",
  "error.computerUse.socketNotReady": "{seconds} saniye içinde bağlantı kabul etmedi. {reason}",
  "error.computerUse.stoppedByUser":
    "Kullanıcı bu ajan için Bilgisayar Kullanımını durdurdu. Bu turda Bilgisayar Kullanımını yeniden kullanma.",
  "error.computerUse.pressUnconfirmed":
    "{detail}. Uygulama bu basmayı onaylamadı, bu yüzden işlem zaten gerçekleşmiş olabilir. Yeniden basmadan önce pencereyi oku ve sonucu, örneğin yazdırma kuyruğunu, kontrol et.",
} as const satisfies PartialTranslation<typeof source>;
