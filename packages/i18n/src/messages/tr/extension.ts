import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/extension";

export const messages = {
  "extension.home.settings": "Ayarlar",
  "extension.browser.shareTabs": "Tarayıcı sekmelerini paylaş",
  "extension.browser.shareTabsDescription":
    "Ajanların açık sekme başlıklarını ve sorgu parametreleri olmadan sayfa adreslerini görmesine ve sekme kullanmadan önce sormasına izin verir.",
} as const satisfies PartialTranslation<typeof source>;
