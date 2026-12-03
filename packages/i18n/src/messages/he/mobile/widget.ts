import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/mobile/widget";

export const messages = {
  "mobile.widget.needsYou.title": "ממתינים לך",
  "mobile.widget.needsYou.inline": "ממתינים לך: {number}",
  "mobile.widget.needsYou.clear": "אין המתנות",
  "mobile.widget.needsYou.clearDetail": "אף סוכן לא ממתין לך כעת.",
  "mobile.widget.state.approval": "אישור",
  "mobile.widget.state.question": "שאלה",
  "mobile.widget.state.takeover": "דפדפן",
  "mobile.widget.state.working": "עובד",
  "mobile.widget.state.idle": "פנוי",
  "mobile.widget.updated": "עודכן ב־{time}",
  "mobile.widget.agents.title": "סוכנים",
  "mobile.widget.agents.empty": "אין עדיין סוכנים. הוסיפו סוכן ב־OpenBot.",
  "mobile.widget.agents.first": "הסוכן הראשון המוצמד",
  "mobile.widget.agents.waiting": "ממתינים לך: {names}",
  "mobile.widget.chats.title": "צ׳אטים אחרונים",
  "mobile.widget.chats.noReply": "אין עדיין תשובה.",
  "mobile.widget.routines.title": "שגרות",
  "mobile.widget.routines.next": "השגרה הבאה",
  "mobile.widget.routines.empty": "אין שגרות מתוכננות.",
  "mobile.widget.routines.failed": "ההרצה האחרונה נכשלה: {name}",
  "mobile.widget.locked.title": "OpenBot נעול",
  "mobile.widget.locked.detail": "פתחו את OpenBot ובטלו את הנעילה כדי לראות את הסוכנים.",
  "mobile.widget.signedOut.title": "התחברו ל־OpenBot",
  "mobile.widget.signedOut.detail": "התחברו כדי לראות כאן את הסוכנים שלכם.",
} as const satisfies PartialTranslation<typeof source>;
