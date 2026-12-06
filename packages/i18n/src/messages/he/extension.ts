import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/extension";

export const messages = {
  "extension.home.settings": "הגדרות",
  "extension.chat.queued": "בתור",
  "extension.chat.sendNowFailed": "לא ניתן לשלוח את ההודעה עכשיו. הסוכן יקבל אותה כשיסיים.",
  "extension.browser.shareTabs": "שיתוף לשוניות דפדפן",
  "extension.browser.shareTabsDescription":
    "אפשר לסוכנים לראות כותרות וכתובות של לשוניות פתוחות ללא פרמטרים של שאילתה, ולבקש אישור לפני שימוש בלשונית.",
  "extension.signIn.withApp": "שליחה לאפליקציות OpenBot שלי",
  "extension.signIn.appDescription": "נשלח בקשת התחברות ל-OpenBot במחשב ובטלפון שלך.",
  "extension.signIn.email": "אימייל",
  "extension.signIn.approveTitle": "אישור במכשיר שלך",
  "extension.signIn.approveBody": "יש לפתוח את OpenBot באחד המכשירים שלך ולבחור את המספר הזה.",
  "extension.signIn.number": "מספר {value}",
  "extension.signIn.deniedTitle": "הבקשה נדחתה",
  "extension.signIn.deniedBody": "מישהו דחה אותה באפליקציית OpenBot. אף אחד לא התחבר.",
  "extension.signIn.blockedTitle": "מספר שגוי",
  "extension.signIn.blockedBody": "מישהו בחר מספר אחר באפליקציית OpenBot. אף אחד לא התחבר.",
  "extension.signIn.expiredTitle": "תוקף הבקשה פג",
  "extension.signIn.expiredBody": "אף אחד לא השיב תוך 5 דקות. אף אחד לא התחבר.",
  "extension.signIn.rateLimited": "יותר מדי בקשות התחברות. יש לנסות שוב בעוד {minutes} דק׳.",
} as const satisfies PartialTranslation<typeof source>;
