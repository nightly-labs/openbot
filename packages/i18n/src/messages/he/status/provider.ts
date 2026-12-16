import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/provider";

export const messages = {
  "status.provider.downloadStopped": "ההורדה נעצרה. יש לנסות שוב.",
  "status.provider.downloadFailed": "ההורדה נכשלה. יש לנסות שוב.",
  "status.provider.updateWaiting": "העדכון יתחיל כשהפעולה הנוכחית תסתיים.",
  "status.provider.confirmContinue": "המשך",
  "status.provider.confirmCancel": "ביטול",
  "status.provider.retryUnreachable": "{provider} לא מצליח להתחבר לשרת שלו. ניסיון {attempt} מתוך {maxAttempts}.",
  "status.provider.retryServerError": "השרת של {provider} עמוס או שיש בו שגיאה. ניסיון {attempt} מתוך {maxAttempts}.",
  "status.provider.retryUnreachableAgain": "{provider} לא מצליח להתחבר לשרת שלו ומנסה שוב.",
  "status.provider.retryServerErrorAgain": "השרת של {provider} עמוס או שיש בו שגיאה. {provider} מנסה שוב.",
  "status.provider.retryEmptyAnswer": "המודל שלח ל-{provider} תשובה ריקה. ניסיון {attempt} מתוך {maxAttempts}.",
  "status.provider.retryEmptyAnswerAgain": "המודל שלח ל-{provider} תשובה ריקה. {provider} מנסה שוב.",
  "status.provider.modelRetryUnreachable": "{provider} לא מצליח להתחבר לספק המודל. מנסה שוב: ניסיון {attempt}.",
  "status.provider.modelRetryServerError": "ספק המודל עמוס או שיש בו שגיאה. {provider} מנסה שוב: ניסיון {attempt}.",
  "status.provider.modelRetryOutOfMemory":
    "לשרת המודל נגמר הזיכרון עבור השיחה הזו. {provider} מנסה שוב: ניסיון {attempt}. שיחה חדשה צריכה פחות זיכרון.",
  "status.provider.modelRetryRateLimited": "ספק המודל מגביל את מספר הבקשות. {provider} מנסה שוב: ניסיון {attempt}.",
  "status.provider.endpointRetryNotFound":
    "OpenBot לא מוצא את {host}, הכתובת של ״{provider}״. מנסה שוב: ניסיון {attempt}.",
  "status.provider.endpointRetryRefused":
    "״{provider}״ בכתובת {host} לא מקבל את החיבור. OpenBot מנסה שוב: ניסיון {attempt}.",
  "status.provider.endpointRetryCertificate":
    "אישור האבטחה של ״{provider}״ בכתובת {host} אינו מהימן. OpenBot מנסה שוב: ניסיון {attempt}.",
  "status.provider.endpointRetryUnreachable":
    "OpenBot לא מצליח להתחבר אל ״{provider}״ בכתובת {host}. מנסה שוב: ניסיון {attempt}.",
  "status.provider.modelRetryRecovered": "ספק המודל עונה שוב.",
  "status.provider.modelAttemptRetried": "המודל נעצר לפני שסיים. {provider} ניסה שוב.",
  "status.provider.retryRecovered": "{provider} מקבל שוב תשובות מהשרת שלו.",
  "status.provider.claudeFastModeNeedsUsageCredits":
    "Claude ענה במהירות הרגילה. עם מינוי Claude, המצב המהיר משתמש בקרדיטים לשימוש. יש להפעיל אותם בחשבון Claude.",
  "status.provider.claudeFastModeNotOnPlan": "Claude ענה במהירות הרגילה. תוכנית Claude שלך לא כוללת את המצב המהיר.",
  "status.provider.claudeFastModeNotFirstParty":
    "Claude ענה במהירות הרגילה. המצב המהיר פועל רק עם מפתח API של Anthropic או מינוי Claude, לא עם Bedrock,‏ Vertex,‏ Foundry או שער.",
  "status.provider.claudeFastModeModelNotAllowed":
    "Claude ענה במהירות הרגילה. המודל הזה לא יכול להשתמש במצב המהיר בחשבון שלך.",
  "status.provider.claudeFastModeTurnedOff":
    "Claude ענה במהירות הרגילה. המצב המהיר כבוי בהגדרות Claude Code או על ידי הארגון שלך.",
  "status.provider.claudeFastModeUnavailable":
    "Claude ענה במהירות הרגילה. Claude Code לא הצליח להשתמש במצב המהיר בתור הזה.",
  "status.provider.claudeOwnApiKey":
    "Claude Code מוגדר להשתמש במפתח API של Anthropic. Anthropic מחייבת כל בקשה מקרדיט ה-API של המפתח, ולא מתוכנית Claude שלך. כדי להשתמש בתוכנית שלך, הסר את המפתח מההגדרות של Claude Code או ממשתני הסביבה, ואז הפעל מחדש את OpenBot.",
  "status.provider.accountRemovesAfterTurn":
    "OpenBot מסיר את החשבון הזה כשהתורות הפעילים מסתיימים. אז הסוכנים שלו משתמשים בחשבונות אחרים.",
} as const satisfies PartialTranslation<typeof source>;
