import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/computerUse";

export const messages = {
  "status.computerUse.driverNotStarted": "מנהל ההתקן של שליטה במחשב לא הופעל. {reason}",
  "status.computerUse.driverStoppedBeforeAnswer": "מנהל ההתקן של שליטה במחשב נעצר לפני שהספיק להשיב.",
  "status.computerUse.driverNoAnswer": "מנהל ההתקן של שליטה במחשב לא השיב. {reason}",
  "status.computerUse.driverStopped": "מנהל ההתקן של שליטה במחשב נעצר.",
  "status.computerUse.unsupported": "שליטה במחשב זמינה ב-macOS, ב-Windows וב-Linux.",
  "status.computerUse.driverMissing": "גרסת OpenBot הזו אינה כוללת מנהל התקן של שליטה במחשב.",
  "status.computerUse.inputRefused":
    "בשולחן העבודה הזה OpenBot לא יכול להקליד או ללחוץ באפליקציות אחרות. למשימות באתרים, אפשר לבקש מהסוכן להשתמש בדפדפן של OpenBot.",
  "status.computerUse.progressActing": "משתמש באפליקציה במחשב הזה…",
  "status.computerUse.progressDeciding": "מחליט על הצעד הבא באפליקציה…",
  "status.computerUse.restartedSendMessage": "שליטה במחשב הופעלה מחדש. כדי להמשיך, שלחו הודעה אחרי שהסוכן עוצר.",
} as const satisfies PartialTranslation<typeof source>;
