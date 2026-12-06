import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/mobile/shared";

export const messages = {
  "mobile.shared.crop.choose": "Seç",
  "mobile.shared.crop.label": "Fotoğraf kırpma",
  "mobile.shared.crop.hint": "Fotoğrafı taşımak için sürükleyin. Ölçeklendirmek için sıkıştırın.",
  "mobile.shared.splash.loading": "Hesap yükleniyor",
  "mobile.shared.photo.openFailed": "Bu fotoğraf açılamadı. Tekrar deneyin.",
  "mobile.shared.photo.tooLarge": "OpenBot bu fotoğrafı yeterince küçültemedi. Daha basit bir fotoğraf seçin.",
  "mobile.shared.filePicker.busy":
    "Dosya seçici hâlâ meşgul. Açık bir dosya seçici varsa kapatıp tekrar deneyin. Bu tekrar olursa OpenBot'u tamamen kapatıp yeniden açın.",
  "mobile.shared.save.changes": "Değişiklikleri kaydet",
} as const satisfies PartialTranslation<typeof source>;
