import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/email";

export const messages = {
  "error.email.serverTooOld": "השרת הזה אינו תומך בדואר. יש לעדכן את OpenBot במחשב שמפעיל אותו.",
  "error.email.tooLargeToSend": "האימייל הזה גדול מכדי לשלוח אותו ללקוח הזה.",
  "error.email.auth": "שרת הדואר לא מקבל את שם המשתמש והסיסמה האלה.",
  "error.email.appPassword":
    "הספק הזה צריך סיסמת אפליקציה, לא את הסיסמה הרגילה שלך. יש ליצור סיסמת אפליקציה בהגדרות החשבון ולהשתמש בה כאן.",
  "error.email.oauthOnly": "הספק הזה מקבל רק את הכניסה שלו, לא סיסמה. OpenBot עדיין לא יכול להתחבר אליו.",
  "error.email.network": "OpenBot לא יכול להתחבר לשרת הדואר. יש לבדוק את שם השרת, את הפורט ואת החיבור לאינטרנט.",
  "error.email.tls": "שרת הדואר לא סיפק חיבור מאובטח תקין. יש לבדוק את שם השרת ואת הגדרת האבטחה.",
  "error.email.timeout": "שרת הדואר לא ענה בזמן. יש לנסות שוב.",
  "error.email.server": "שרת הדואר דחה את הבקשה. יש לנסות שוב מאוחר יותר.",
  "error.email.senderRefused": "שרת הדואר לא מאפשר לתיבת הדואר הזו לשלוח מהכתובת הזו. יש לבחור כתובת אחרת בשדה „מאת”.",
  "error.email.recipientRefused": "שרת הדואר דחה נמען. יש לבדוק את הכתובות בשדות „אל”, „עותק” ו„עותק מוסתר”.",
  "error.email.messageRefused":
    "שרת הדואר דחה את ההודעה הזו ולא שלח אותה. יש לשנות את ההודעה, או לשאול את ספק הדואר מה הסיבה.",
  "error.email.busy": "שרת הדואר לא יכול לקבל את ההודעה הזו עכשיו, ולכן היא לא נשלחה. יש לנסות שוב מאוחר יותר.",
  "error.email.maybeSent":
    "שרת הדואר לא אישר את ההודעה הזו, ולכן ייתכן שהיא כבר נשלחה. יש לשאול נמען לפני ששולחים אותה שוב.",
  "error.email.keywords": "שרת הדואר הזה לא יכול לשמור תגיות על הודעות.",
  "error.email.duplicate": "זה כבר קיים.",
  "error.email.limit": "בשרת הזה יש את המספר המרבי של תיבות דואר. הסר אחת לפני הוספת אחרת.",
  "error.email.missing": "זה כבר לא קיים. יש לטעון את הדואר שוב.",
  "error.email.tooLarge": "הקבצים גדולים מדי. יש לשלוח פחות קבצים או קבצים קטנים יותר.",
  "error.email.filesGone": "הקבצים המצורפים כבר לא נמצאים בשרת. הסר אותם וצרף אותם שוב.",
  "error.email.secretStorage": "OpenBot לא יכול לשמור את סיסמת הדואר במחשב הזה.",
  "error.email.saveFailed": "OpenBot לא יכול לשמור את הגדרות האימייל במחשב הזה.",
  "error.email.noReply": "המודל לא כתב תשובה. נסה שוב.",
} as const satisfies PartialTranslation<typeof source>;
