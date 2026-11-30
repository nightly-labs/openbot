import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/extension";

export const messages = {
  "extension.home.settings": "الإعدادات",
  "extension.browser.shareTabs": "مشاركة علامات تبويب المتصفح",
  "extension.browser.shareTabsDescription":
    "اسمح للوكلاء برؤية عناوين علامات التبويب المفتوحة وعناوين الصفحات دون معاملات الاستعلام، والاستئذان قبل استخدام أي علامة تبويب.",
} as const satisfies PartialTranslation<typeof source>;
