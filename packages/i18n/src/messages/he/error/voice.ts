import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/voice";

export const messages = {
  "error.voice.downloadFailed": "לא ניתן להוריד את מודל הקול. יש לנסות שוב.",
  "error.voice.downloadUnreachable":
    "OpenBot לא הצליח להתחבר ל-huggingface.co כדי להוריד את מודל הקול. יש לבדוק את חיבור האינטרנט ואת הגדרות ה-Proxy ולנסות שוב.",
  "error.voice.downloadDiskSpace": "אין מספיק שטח דיסק פנוי בשביל מודל הקול. יש לפנות מקום ולנסות שוב.",
  "error.voice.downloadDamaged": "ההורדה של מודל הקול פגומה. יש לנסות שוב.",
  "error.voice.downloadUnavailable": "huggingface.co לא יכול לשלוח את מודל הקול כרגע. יש לנסות שוב מאוחר יותר.",
  "error.voice.downloadStopped": "הורדת מודל הקול הופסקה.",
  "error.voice.removeBusy": "יש להמתין לסיום תמלול הקול ואז להסיר את המודל.",
  "error.voice.removeFailed": "לא ניתן להסיר את מודל הקול. יש לנסות שוב.",
  "error.voice.runtimeUnavailable": "תמלול קול מקומי אינו זמין בפלטפורמה הזו.",
  "error.voice.modelUnavailable": "מודל הקול אינו זמין.",
  "error.voice.transcriptionTimedOut": "תמלול הקול חרג מהזמן המותר.",
  "error.voice.prepareRequired": "תמלול קול מקומי אינו זמין. יש להריץ `bun run voice:prepare` ולהפעיל מחדש את OpenBot.",
  "error.voice.runtimeLoadFailed":
    "לא ניתן היה להפעיל תמלול קול מקומי. יש לעדכן את OpenBot, או לבחור מודל הכתבה בענן או שרת קול בהגדרות ← קול.",
  "error.voice.transcriptionFailed": "OpenBot לא הצליח לתמלל את ההקלטה הזו.",
  "error.voice.notUnderstood":
    "OpenBot לא הצליח להבין את ההקלטה הזו. יש לדבר שוב או לבדוק את השפה ואת מודל זיהוי הדיבור בהגדרות ← קול.",
  "error.voice.videoModelMissing": "לא הוגדר מודל זיהוי דיבור להקלטות בהגדרות ← קול.",
  "error.voice.videoModelMissingServer":
    "לא הוגדר מודל זיהוי דיבור בשרת הזה. בעלים או מנהל יכולים להגדיר מודל בהגדרות השרת, בזיהוי דיבור.",
  "error.voice.videoModelLiveOnly":
    "ElevenLabs פועל רק בהכתבה חיה, ולכן הוא לא יכול לתמלל סרטונים. יש לבחור בהגדרות ← קול ← זיהוי דיבור מודל במחשב הזה, או מודל Groq עם מפתח ה-API של Groq.",
  "error.voice.videoModelLiveOnlyServer":
    "השרת הזה משתמש ב-ElevenLabs לזיהוי דיבור. ElevenLabs פועל רק בהכתבה חיה, ולכן הוא לא יכול לתמלל סרטונים. בעלים או מנהל יכולים לבחור מודל בהגדרות השרת, בזיהוי דיבור.",
  "error.voice.cloud.keyRequired": "יש להוסיף מפתח API של {provider} בהגדרות ← קול.",
  "error.voice.cloud.keyRejected": "{provider} לא קיבל את מפתח ה-API. יש לבדוק את המפתח בהגדרות ← קול.",
  "error.voice.cloud.quotaExceeded": "המכסה שלך ב-{provider} נוצלה במלואה.",
  "error.voice.cloud.rateLimited": "{provider} עמוס. יש לנסות שוב בעוד רגע.",
  "error.voice.cloud.termsRequired": "יש לאשר את התנאים של ElevenLabs בחשבון ElevenLabs ולנסות שוב.",
  "error.voice.cloud.streamEnded": "זרם ההכתבה הסתיים. יש להקליט שוב.",
  "error.voice.cloud.tooLong": "ההקלטה ארוכה מדי.",
  "error.voice.cloud.keySaveFailed": "לא ניתן לשמור את מפתח ה-API של {provider}.",
  "error.voice.speech.runtimeUnavailable": "דיבור מקומי אינו זמין בפלטפורמה הזו.",
  "error.voice.speech.modelRequired": "יש להוריד את מודל הדיבור בהגדרות ← קול.",
  "error.voice.speech.timedOut": "הקראת התשובה חרגה מהזמן המותר.",
  "error.voice.speech.failed": "OpenBot לא הצליח להקריא את התשובה.",
  "error.voice.speech.providerRefused": "{provider} סירבה ליצור את השמע: {reason}",
  "error.voice.recordingNotKept": "OpenBot לא הצליח לשמור את הקלטת הקול.",
  "error.voice.live.timedOut": "הקול החי של Codex לא התחיל בזמן. יש לנסות שוב.",
  "error.voice.live.failed": "הקול החי נעצר: {reason}",
  "error.voice.live.disconnected": "הקול החי התנתק.",
  "error.voice.live.connectionLost": "הקול החי איבד את החיבור. בטלו את השתקת המיקרופון כדי להפעיל אותו שוב.",
  "error.voice.live.startFailed":
    "לא ניתן היה להפעיל את הקול החי. יש לנסות שוב מאוחר יותר, או לכבות את הקול החי בהגדרות כדי לדבר בקול. סיבה: {reason}",
  "error.voice.live.hostFailed":
    "השרת לא הצליח להפעיל את הקול החי. אם הוא מריץ גרסה ישנה של OpenBot, בקשו מהבעלים לעדכן את OpenBot במחשב הזה ואז נסו שוב. או כבו את הקול החי בהגדרות כדי לדבר בקול.",
  "error.voice.live.signIn": "יש להתחבר ל-Codex עם חשבון ChatGPT כדי להשתמש בקול חי.",
  "error.voice.live.chooseAccount":
    "חשבון ChatGPT זה לא יכול להשתמש בקול חי. בהגדרות ← קול יש לבחור חשבון שהמינוי שלו כולל קול.",
  "error.voice.live.unavailable": "OpenAI לא הצליחה להפעיל קול חי. הבעיה היא בצד של OpenAI. יש לנסות שוב מאוחר יותר.",
  "error.voice.live.refused":
    "OpenAI סירבה להפעיל קול חי. יש לנסות שוב מאוחר יותר, או לכבות את הקול החי בהגדרות כדי לדבר בקול.",
  "error.voice.live.off": "הקול החי של Codex כבוי. אפשר להפעיל אותו בהגדרות ← קול.",
  "error.voice.geminiLive.off": "הקול החי של Gemini כבוי. אפשר להפעיל אותו בהגדרות ← קול.",
  "error.voice.geminiLive.serverKeyRequired":
    "בשרת הזה אין מפתח Gemini API. הבעלים או מנהל יכולים להוסיף אותו בהגדרות השרת ← ברירות מחדל של סוכנים.",
  "error.voice.geminiLive.serverKeyRejected":
    "Google לא קיבל את מפתח Gemini API של השרת הזה. הבעלים או מנהל יכולים לשנות אותו בהגדרות השרת ← ברירות מחדל של סוכנים.",
  "error.voice.geminiLive.unavailable": "מפתח Gemini API הזה לא יכול להשתמש ב-Gemini 4 Live.",
  "error.voice.geminiLive.failed": "לא ניתן היה להפעיל את הקול החי של Gemini: {reason}",
  "error.voice.geminiLive.badAnswer": "Google שלחה תשובה ש-OpenBot לא יכול לקרוא. אפשר לנסות שוב.",
  "error.voice.geminiLive.connectionLost":
    "הקול החי של Gemini איבד את החיבור. יש לבטל את השתקת המיקרופון כדי להפעיל אותו שוב.",
  "error.voice.server.routeOff": "שרת הקול לא הוגדר לכך. יש לבדוק את הגדרות ← קול.",
  "error.voice.server.keyRefused": "{host} דחה את מפתח ה-API.",
  "error.voice.server.invalidAnswer": "{host} לא שלח תשובה תואמת OpenAI.",
  "error.voice.server.invalidAudio": "{host} שלח אודיו ש-OpenBot לא יכול להשמיע. יש להשתמש בשרת ששולח WAV.",
  "error.voice.server.tooLarge": "התשובה מ-{host} גדולה מדי.",
  "error.voice.server.modelUnsupported":
    "{host} לא יכול לתמלל עם {model}. יש לבחור מודל הכתבה אחר לשרת הקול בהגדרות ← קול.",
} as const satisfies PartialTranslation<typeof source>;
