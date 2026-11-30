import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/extension";

export const messages = {
  "extension.home.settings": "Настройки",
  "extension.browser.shareTabs": "Делиться вкладками браузера",
  "extension.browser.shareTabsDescription":
    "Разрешает агентам видеть заголовки открытых вкладок и адреса страниц без параметров запроса и спрашивать перед использованием вкладки.",
} as const satisfies PartialTranslation<typeof source>;
