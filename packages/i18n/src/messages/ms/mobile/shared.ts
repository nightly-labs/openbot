import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/mobile/shared";

export const messages = {
  "mobile.shared.crop.choose": "Pilih",
  "mobile.shared.crop.label": "Pangkas foto",
  "mobile.shared.crop.hint": "Seret untuk mengalihkan foto. Cubit untuk menskalakannya.",
  "mobile.shared.splash.loading": "Memuatkan akaun",
  "mobile.shared.photo.openFailed": "Tidak dapat membuka foto ini. Cuba lagi.",
  "mobile.shared.photo.tooLarge": "OpenBot tidak dapat mengecilkan foto ini secukupnya. Pilih foto yang lebih ringkas.",
  "mobile.shared.save.changes": "Simpan perubahan",
} as const satisfies PartialTranslation<typeof source>;
