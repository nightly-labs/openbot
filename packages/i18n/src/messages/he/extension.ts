import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/extension";

export const messages = {
  "extension.home.settings": "הגדרות",
  "extension.browser.shareTabs": "שיתוף לשוניות דפדפן",
  "extension.browser.shareTabsDescription":
    "אפשר לסוכנים לראות כותרות וכתובות של לשוניות פתוחות ללא פרמטרים של שאילתה, ולבקש אישור לפני שימוש בלשונית.",
} as const satisfies PartialTranslation<typeof source>;
