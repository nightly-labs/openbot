import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/site";

export const messages = {
  "status.site.protectedTitle": "דף מוגן",
  "status.site.passwordPrompt": "הדף הזה דורש סיסמה.",
  "status.site.passwordLabel": "סיסמת הדף",
  "status.site.open": "פתיחה",
  "status.site.wrongPassword": "הסיסמה שגויה.",
  "status.site.unsupported": "הדפדפן הזה לא יכול לפתוח את הדף.",
  "status.site.showPassword": "הצגת הסיסמה",
  "status.site.hidePassword": "הסתרת הסיסמה",
  "status.site.encryptedNote": "הדף הזה מוצפן. רק הסיסמה יכולה לפתוח אותו.",
  "status.site.publishDashboard": "לפרסם את הגרסה האחרונה של ״{title}״ לכל מי שיש לו קישור?",
  "status.site.publishLockedDashboard": "לפרסם את הגרסה האחרונה של ״{title}״ עם סיסמה?",
  "status.site.stopDashboard": "להפסיק לפרסם את ״{title}״?",
  "status.site.deleteDashboard": "למחוק את ״{title}״ עבור כל החברים? לא ניתן לבטל פעולה זו.",
} as const satisfies PartialTranslation<typeof source>;
