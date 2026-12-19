import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/host";

export const messages = {
  "status.host.sessionRecovery":
    "אין אפשרות לקרוא את ההפעלה השמורה ב־OpenBot. ייתכן שצרור המפתחות המקורי נעול או חסר. יש לשחזר את הגישה אליו ולהפעיל מחדש את השרת לפני כניסה חוזרת או איפוס הכספת.",
  "status.host.registered": "ה-OpenBot הזה נרשם לגישת WebRTC.",
  "status.host.keyRotated": "מפתח השרת השתנה. המכשירים המותאמים נשארים מותאמים.",
  "status.host.identityUpdated": "זהות השרת עודכנה.",
  "status.host.starting": "מפעיל את מארח ה-WebRTC…",
  "status.host.ready": "ה-OpenBot הזה מוכן לחיבורי WebRTC.",
  "status.host.readyEmailSubject": "שרת OpenBot שלך מוכן",
  "status.host.readyEmailTitle": "השרת שלך מוכן",
  "status.host.readyEmailInstructions":
    "יש להיכנס ל-OpenBot עם כתובת האימייל הזו. לאחר מכן יש לבחור את {name} ברשימת השרתים שלך.",
  "status.host.readyEmailOpen": "מעבר ל-OpenBot",
  "status.host.readyEmailHelp": "צריך עזרה? אפשר להשיב להודעה הזו.",
  "status.host.readyEmailFooter": "הודעה זו נשלחה אליך כי הזמנת שרת בהתאמה אישית.",
  "status.host.signalLost": "מכשירים אחרים לא יכולים להגיע ל-OpenBot הזה כרגע. הוא מתחבר שוב.",
  "status.host.stopping": "הופך את ה-OpenBot הזה לפרטי…",
  "status.host.private": "ה-OpenBot הזה פרטי.",
  "status.host.removed": "ה-OpenBot הזה הוסר מהחשבון שלך. יש לפרסם אותו שוב כדי לשתף אותו.",
} as const satisfies PartialTranslation<typeof source>;
