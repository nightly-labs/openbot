import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/provider";

export const messages = {
  "error.provider.mcpConfig":
    "OpenBot לא הצליח לרשום שרתי MCP בהגדרות של Codex. יש לוודא שהקובץ config.toml של Codex תקין וניתן לכתיבה, ואז להפעיל מחדש את OpenBot.",
  "error.provider.computerUseConfig":
    "OpenBot לא הצליח לרשום את שליטה במחשב בהגדרות של Codex. יש לוודא שהקובץ config.toml של Codex תקין וניתן לכתיבה, ואז להפעיל מחדש את OpenBot. אפשר לכבות את שליטה במחשב בהגדרות הסוכן כדי להמשיך בלעדיה.",
  "error.provider.codexUnresponsive": "Codex הפסיק להגיב, ולכן OpenBot סיים את התהליך שלו.",
  "error.provider.acpUnresponsive": "{provider} לא הגיב בזמן, ולכן OpenBot סיים את התהליך שלו.",
  "error.provider.acpSignInLost":
    "ההתחברות של {provider} אבדה, ולכן OpenBot סיים את התהליך שלו. יש לשלוח את ההודעה שוב.",
  "error.provider.acpRefusedUntilRestart":
    "{provider} דחה הודעה, ולכן OpenBot סיים את התהליך שלו. יש לשלוח את ההודעה שוב.",
  "error.provider.acpServerLost": "{provider} איבד את החיבור שלו. יש לשלוח את ההודעה שוב.",
  "error.provider.acpServerLostEnded": "{provider} איבד את החיבור שלו, ולכן OpenBot סיים את התהליך שלו.",
  "error.provider.acpSettingsTimedOut": "{provider} לא הגיב בזמן. יש לנסות שוב בעוד רגע.",
  "error.provider.acpPlanUsedUp":
    "{provider} מדווח שהתוכנית שלך נוצלה במלואה. יש לבחור מודל אחר או לשדרג את התוכנית של {provider}.",
  "error.provider.acpMcpNotLoaded":
    "{provider} לא טען את הכלים של OpenBot, ולכן הסוכן הזה לא יכול להשתמש בהם או להגיע לחברי הצוות שלו. מדיניות צוות של {provider} יכולה לחסום שרתי MCP מקומיים. יש לבקש ממנהל הצוות לאפשר אותם, ואז לנסות שוב.",
  "error.provider.acpToolsNotLoaded":
    "{provider} הריץ את ההודעה הזו בלי הכלים של OpenBot, ולכן הסוכן לא יכול היה להגיע לחברי הצוות שלו, להשתמש בדפדפן או לצרף קבצים. יש לנסות שוב.",
  "error.provider.acpOwnMcpServerFailed":
    "{provider} לא הצליח להפעיל את שרת ה-MCP {name}, ולכן התשובה נעצרה. השרת הזה נמצא בהגדרות {provider} שלך, ולא ב-OpenBot. הסר את השרת משם או תקן אותו, ואז התחל צ׳אט חדש.",
  "error.provider.endpointsReadOnly":
    "נקודות הקצה השמורות נכתבו בגרסה חדשה יותר של OpenBot, או שלא ניתן לקרוא את הקובץ. יש לעדכן את OpenBot כדי לשנות אותן.",
  "error.provider.endpointNoSecureStorage":
    "במחשב הזה אין אחסון מאובטח, ולכן לא ניתן לשמור מפתח API או כותרת. יש להסיר אותם, או להשתמש בנקודת קצה שלא דורשת פרטי הזדהות.",
  "error.provider.endpointDuplicate": "כבר נשמרה נקודת קצה עם מזהה הספק הזה. יש להסיר אותה קודם, או להשתמש במזהה אחר.",
  "error.provider.endpointNotSaved": "נקודת הקצה הזו לא נשמרה. יש לרענן את הרשימה ולנסות שוב.",
  "error.provider.endpointKeyForNewAddress":
    "בכתובת יש מארח או פורט חדשים. יש להזין שוב את מפתח ה-API ואת הכותרות, כדי שהשמורים לא יישלחו אליה.",
  "error.provider.endpointSecretUnreadable":
    "המחשב הזה לא יכול לקרוא את מפתח ה-API והכותרות השמורים. יש להזין שוב את מפתח ה-API ואת הכותרות, כדי שאף אחד מהם לא יאבד.",
  "error.provider.discoveryTimeout": "{host} לא הגיב בזמן.",
  "error.provider.discoveryUnreachable": "OpenBot לא הצליח להתחבר אל {host}.",
  "error.provider.discoveryRedirect": "{host} שלח הפניה. יש להזין את הכתובת הסופית של השרת.",
  "error.provider.discoveryRefused": "{host} דחה את הבקשה. יש לבדוק את מפתח ה-API ואת הכותרות.",
  "error.provider.discoveryHttp": "{host} השיב עם HTTP {status}.",
  "error.provider.discoveryTooLarge": "רשימת המודלים מ-{host} גדולה מדי.",
  "error.provider.discoveryInvalid": "{host} לא שלח רשימת מודלים תואמת OpenAI.",
  "error.provider.detectionSettingsReadOnly":
    "הגדרות הזיהוי נכתבו בגרסה חדשה יותר של OpenBot, או שלא ניתן לקרוא את הקובץ. יש לעדכן את OpenBot כדי לשנות אותן.",
  "error.provider.detectionEntryInvalid":
    "כתובת חייבת להיות URL מסוג http:// או https:// בלי סיסמה, ותיקייה חייבת להיות נתיב מוחלט.",
  "error.provider.detectionEntriesTooMany": "יש יותר מדי כתובות או תיקיות.",
  "error.provider.credentialFileUnreadable": "לא ניתן לקרוא את קובץ פרטי ההזדהות של הספק.",
  "error.provider.credentialFileTooLarge": "קובץ פרטי ההזדהות של הספק גדול מדי.",
  "error.provider.environmentNameInvalid": "{name} אינו שם משתנה תקין. השתמשו באותיות, ספרות ו-_, ואל תתחילו בספרה.",
  "error.provider.environmentNameReserved": "OpenBot מגדיר את {name} לספק הזה. הסירו את המשתנה הזה.",
  "error.provider.environmentNameDuplicate": "{name} מופיע ברשימה יותר מפעם אחת.",
  "error.provider.environmentValueTooLong": "הערך של {name} ארוך מדי.",
  "error.provider.environmentTooMany": "לספק יכולים להיות עד {limit} משתנים.",
  "error.provider.environmentSecretsTooLarge": "הערכים הרגישים ארוכים מדי ביחד. שמרו ערכים קצרים יותר או פחות ערכים.",
  "error.provider.archiveSpecialFile": "ארכיון סביבת ההרצה מכיל קישור או קובץ מיוחד.",
  "error.provider.archiveUnsafePath": "ארכיון סביבת ההרצה מכיל נתיב לא בטוח.",
  "error.provider.runtimeSpecialFile": "סביבת ההרצה מכילה קישור או קובץ מיוחד.",
  "error.provider.codexArchivePath": "בארכיון של Codex יש נתיב לא צפוי.",
  "error.provider.codexVersionUnexpected": "גרסה לא צפויה של סביבת ההרצה של Codex.",
  "error.provider.claudeArchivePath": "בארכיון של Claude יש נתיב לא צפוי.",
  "error.provider.claudePackageMismatch": "החבילה של Claude אינה תואמת לקטלוג סביבות ההרצה.",
  "error.provider.claudeChecksum": "סכום הביקורת של סביבת ההרצה של Claude אינו תואם.",
  "error.provider.claudeLicenseChecksum": "סכום הביקורת של הרישיון של Claude אינו תואם.",
  "error.provider.opencodeArchivePath": "בארכיון של OpenCode יש נתיב לא צפוי.",
  "error.provider.opencodePackageMismatch": "החבילה של OpenCode אינה תואמת לקטלוג סביבות ההרצה.",
  "error.provider.opencodeChecksum": "סכום הביקורת של סביבת ההרצה של OpenCode אינו תואם.",
  "error.provider.opencodeLicenseChecksum": "סכום הביקורת של הרישיון של OpenCode אינו תואם.",
  "error.provider.grokChecksum": "סכום הביקורת של סביבת ההרצה של Grok אינו תואם.",
  "error.provider.grokLicenseChecksum": "סכום הביקורת של הרישיון של Grok אינו תואם.",
  "error.provider.grokNoticesChecksum": "סכום הביקורת של ההודעות של Grok אינו תואם.",
  "error.provider.bunArchivePath": "בארכיון של Bun יש נתיב לא צפוי.",
  "error.provider.bunPackageMismatch": "החבילה של Bun אינה תואמת לקטלוג סביבות ההרצה.",
  "error.provider.bunChecksum": "סכום הביקורת של סביבת ההרצה של Bun אינו תואם.",
  "error.provider.bunLicenseChecksum": "סכום הביקורת של הרישיון של Bun אינו תואם.",
  "error.provider.bunxDamaged": "מריץ מנהל החבילות של Bun חסר או פגום.",
  "error.provider.releaseSourcesUnreachable":
    "OpenBot לא הצליח להגיע למקורות הגרסאות של הספק. יש לבדוק את החיבור ולנסות שוב.",
  "error.provider.runtimesUnsupported": "סביבות הרצה של ספקים אינן זמינות בפלטפורמה הזו.",
  "error.provider.closing": "OpenBot נסגר.",
  "error.provider.removeWhileOn": "יש לכבות את הספק לפני הסרת ההורדה שלו.",
  "error.provider.removeWhileDownloading": "יש להמתין לסיום ההורדה ואז להסיר אותה.",
  "error.provider.removeIncomplete": "תוכנה משתמשת בחלק מהקבצים של ה-CLI הזה. יש לסגור אותה ואז לנסות שוב.",
  "error.provider.removeDownloadsFailed": "לא ניתן להסיר את הורדות ה-CLI של {providers}.",
  "error.provider.cliOverride": "יש להסיר את עקיפת הנתיב המפורשת של ה-CLI לפני עדכון ב-OpenBot.",
  "error.provider.runtimeUpdateIncomplete": "עדכון סביבת ההרצה לא הושלם.",
  "error.provider.downloadHttp": "הורדת סביבת ההרצה נכשלה עם HTTP {status}.",
  "error.provider.downloadNoData": "הורדת סביבת ההרצה לא החזירה נתונים.",
  "error.provider.downloadStalled":
    "ההורדה נעצרה כי לא הגיעו נתונים במשך דקה. יש לבדוק את החיבור לאינטרנט ואז לנסות שוב.",
  "error.provider.downloadUnreachable":
    "OpenBot לא הצליח להוריד קובץ של סביבת ההרצה. יש לבדוק את החיבור לאינטרנט ואז לנסות שוב.",
  "error.provider.downloadSize": "לקובץ שהורד של סביבת ההרצה יש גודל לא צפוי.",
  "error.provider.downloadIntegrity": "הורדת סביבת ההרצה נכשלה בבדיקת השלמות.",
  "error.provider.runtimeReplacing": "לא ניתן להתקין את סביבת ההרצה כי מופע אחר מחליף אותה.",
  "error.provider.runtimeFilesInUse":
    "לא ניתן להתקין את סביבת ההרצה כי תוכנה אחרת מחזיקה את הקבצים שלה פתוחים. יש לסגור אותה ולנסות שוב.",
  "error.provider.runtimeInstallFailed":
    "ההורדה הסתיימה, אבל OpenBot לא הצליח להתקין את הקבצים. תוכנת אנטי-וירוס או תוכנה אחרת יכולה לחסום אותם. אפשר לנסות שוב.",
  "error.provider.runtimeSetupFailed": "OpenBot לא הצליח לסיים את ההגדרה. אפשר לנסות שוב.",
  "error.provider.metadataHttp": "הורדת המטא-נתונים של סביבת ההרצה נכשלה עם HTTP {status}.",
  "error.provider.metadataIntegrity": "המטא-נתונים של סביבת ההרצה נכשלו בבדיקת השלמות.",
  "error.provider.diskSpace": "אין מספיק שטח דיסק פנוי בשביל הספק הזה.",
  "error.provider.unexpectedVersion": "סביבת ההרצה של הספק החזירה גרסה לא צפויה.",
  "error.provider.metadataNoData": "הורדת המטא-נתונים של סביבת ההרצה לא החזירה נתונים.",
  "error.provider.metadataTooLarge": "המטא-נתונים של סביבת ההרצה גדולים מדי.",
  "error.provider.requestFailed": "OpenBot לא הצליח להוריד את {url}. {reason}",
  "error.provider.installRecordMismatch": "רשומת ההתקנה של סביבת ההרצה אינה תואמת.",
  "error.provider.runtimeChecksum": "סכום הביקורת של סביבת ההרצה של הספק אינו תואם.",
  "error.provider.codexReleaseShape": "לגרסה של Codex יש מבנה לא צפוי.",
  "error.provider.codexReleaseNoDownload": "לגרסה של Codex אין הורדה שניתן לאמת עבור המחשב הזה.",
  "error.provider.claudeReleaseShape": "לגרסה של Claude יש מבנה לא צפוי.",
  "error.provider.grokReleaseVersion": "לגרסה של Grok יש מספר גרסה לא צפוי.",
  "error.provider.blockedListShape": "לרשימת הגרסאות החסומות יש מבנה לא צפוי.",
  "error.provider.releaseNoDownload": "לגרסה של {name} אין הורדה שניתן לאמת.",
  "error.provider.releaseSizeUnknown": "גודל ההורדה של הגרסה אינו ידוע.",
  "error.provider.releaseMetadataNotObject": "המטא-נתונים של הגרסה אינם אובייקט JSON.",
  "error.provider.releaseCheckHttp": "בדיקת הגרסה נכשלה עם HTTP {status}.",
  "error.provider.releaseMetadataTooLarge": "המטא-נתונים של הגרסה גדולים מדי.",
  "error.provider.idInvalid": "מזהה ספק חייב להכיל אותיות קטנות באנגלית, ספרות, `-` או `_`.",
  "error.provider.baseUrlInvalid": "כתובת הבסיס אינה URL.",
  "error.provider.baseUrlProtocol": "כתובת הבסיס חייבת להתחיל ב-http:// או ב-https://.",
  "error.provider.baseUrlCredentials": "כתובת הבסיס לא יכולה להכיל שם משתמש או סיסמה. יש לשים את פרטי ההזדהות בכותרת.",
  "error.provider.modelsRequired": "נדרש לפחות מודל אחד.",
  "error.provider.modelsTooMany": "יש יותר מדי מודלים.",
  "error.provider.modelIdCharacter": "במזהה מודל יש תו שאי אפשר להשתמש בו.",
  "error.provider.modelIdDuplicate": "לשני מודלים יש אותו מזהה.",
  "error.provider.contextWindowInvalid": "חלון ההקשר של מודל חייב להיות מספר שלם של טוקנים בין {min} ל-{max}.",
  "error.provider.maxOutputInvalid": "הפלט המרבי של מודל חייב להיות מספר שלם של טוקנים בין {min} ל-{max}.",
  "error.provider.maxOutputAboveWindow": "הפלט המרבי של מודל חייב להיות קטן מחלון ההקשר שלו.",
  "error.provider.reasoningEffortsInvalid": "רמות החשיבה של מודל אינן תקינות.",
  "error.provider.inputsInvalid": "סוגי הקלט של מודל אינם תקינים.",
  "error.provider.headersTooMany": "יש יותר מדי כותרות.",
  "error.provider.headerNameCharacter": "בשם של כותרת יש תו ש-HTTP לא מאפשר.",
  "error.provider.headerNameTooLong": "שם של כותרת ארוך מדי.",
  "error.provider.headerNameDuplicate": "לשתי כותרות יש אותו שם.",
  "error.provider.headerValueInvalid": "ערך של כותרת חסר או ארוך מדי.",
  "error.provider.headerValueMissing": "הכותרת {name} דורשת ערך.",
  "error.provider.apiKeyTooLong": "מפתח ה-API ארוך מדי.",
  "error.provider.localOnly": "אפשר לשנות ספקים רק במחשב שמריץ את הסוכנים.",
  "error.provider.keyRequired": "נדרש מפתח ספק.",
  "error.provider.keyTooLong": "מפתח הספק ארוך מדי.",
  "error.provider.keyInvalidCharacters": "מפתח הספק מכיל רווח או תו שאסור שיופיע במפתח.",
  "error.provider.noModel": "לספק שנבחר אין מודל זמין.",
  "error.provider.noModelNamed": "ל-{provider} אין מודל זמין.",
  "error.provider.acpModelsNotLoaded": "{provider} לא הצליח לטעון את המודלים שלו. יש לשלוח שוב את ההודעה.",
  "error.provider.acpNoModels": "ה-CLI של ACP לא פרסם אף מודל ACP. OpenBot לא ינחש מודל חלופי.",
  "error.provider.endpointRemoveBusy": "יש להמתין לסיום הפעולה הפעילה והתור לפני הסרת נקודת הקצה הזו.",
  "error.provider.codexOutdated": "Codex CLI {version} ישן מדי. OpenBot דורש גרסה 0.156.0 ומעלה.",
  "error.provider.codexNotStarted": "Codex CLI נמצא אך לא ניתן להפעיל אותו.",
  "error.provider.codexNotStartedHint":
    "Codex CLI נמצא אך לא ניתן להפעיל אותו. יש להריץ `codex --version` בטרמינל חדש.",
  "error.provider.codexManagedNotStarted": "ChatGPT הורד אך לא ניתן להפעיל אותו. יש להוריד אותו שוב ב-OpenBot.",
  "error.provider.codexMissing": "ChatGPT לא הורד. יש להוריד אותו ב-OpenBot כדי להמשיך.",
  "error.provider.claudeOutdated": "Claude Code {version} ישן מדי. OpenBot דורש גרסה 2.1.232 ומעלה.",
  "error.provider.claudeNotStarted": "Claude CLI נמצא אך לא ניתן להפעיל אותו.",
  "error.provider.claudeNotStartedHint":
    "Claude CLI נמצא אך לא ניתן להפעיל אותו. יש להריץ `claude --version` בטרמינל חדש.",
  "error.provider.claudeManagedNotStarted": "Claude הורד אך לא ניתן להפעיל אותו. יש להוריד אותו שוב ב-OpenBot.",
  "error.provider.claudeMissing": "Claude לא הורד. יש להוריד אותו ב-OpenBot כדי להמשיך.",
  "error.provider.grokOutdated": "Grok CLI {version} ישן מדי. OpenBot דורש גרסה 1.0.5 ומעלה.",
  "error.provider.grokNotStarted": "Grok CLI נמצא אך לא ניתן להפעיל אותו.",
  "error.provider.grokNotStartedHint": "Grok CLI נמצא אך לא ניתן להפעיל אותו. יש להריץ `grok --version` בטרמינל חדש.",
  "error.provider.grokMissing": "Grok לא הורד. יש להוריד אותו ב-OpenBot כדי להמשיך.",
  "error.provider.opencodeNotStarted": "OpenCode לא הצליח לפעול. יש להריץ `opencode --version` בטרמינל.",
  "error.provider.opencodeMissing": "OpenCode לא הורד. יש להוריד אותו ב-OpenBot כדי להמשיך.",
  "error.provider.codexVersionUnreadable": "לא ניתן לקרוא את הגרסה של Codex CLI.",
  "error.provider.claudeVersionUnreadable": "לא ניתן לקרוא את הגרסה של Claude CLI.",
  "error.provider.grokVersionUnreadable": "לא ניתן לקרוא את הגרסה של Grok CLI.",
  "error.provider.opencodeVersionUnreadable": "לא ניתן לקרוא את הגרסה של OpenCode CLI.",
  "error.provider.bunVersionUnreadable": "לא ניתן לקרוא את הגרסה של סביבת ההרצה Bun.",
  "error.provider.connectBeforeProfile": "יש לחבר את הספק שנבחר לפני יצירת פרופיל.",
  "error.provider.cliNotReady": "ה-CLI של {provider} אינו מוכן או שאינו מחובר.",
  "error.provider.cliTimedOut": "{provider} לא הגיב בזמן. ייתכן שהמחשב עמוס. OpenBot ינסה שוב.",
  "error.provider.cliTimedOutRefresh": "{provider} לא הגיב בזמן. ייתכן שהמחשב עמוס. יש לרענן את הספקים כדי לנסות שוב.",
  "error.provider.stoppedBeforeStart": "{provider} נעצר לפני שההודעה הזו התחילה. יש לשלוח את ההודעה שוב.",
  "error.provider.sessionStartTimedOut":
    "{provider} לא פתח צ׳אט חדש בזמן, ולכן ההודעה הזו לא התחילה. במחשב שמריץ את OpenBot, יש לפתוח את ספקים, לבחור את {provider} וללחוץ על הפעלה מחדש. אחר כך יש לנסות שוב.",
  "error.provider.sessionResumeTimedOut":
    "{provider} לא פתח את הצ׳אט הזה בזמן, ולכן ההודעה הזו לא התחילה. במחשב שמריץ את OpenBot, יש לפתוח את ספקים, לבחור את {provider} וללחוץ על הפעלה מחדש. אחר כך יש לנסות שוב.",
  "error.provider.acpSessionOpenTimedOut":
    "{provider} לא פתח את הצ׳אט הזה בזמן, ולכן ההודעה הזו לא התחילה. יש לשלוח את ההודעה שוב.",
  "error.provider.serviceUnreachable":
    "{provider} לא מצליח להתחבר לשירות שלו. יש לבדוק את החיבור לאינטרנט. OpenBot ינסה שוב.",
  "error.provider.serviceUnreachableRefresh":
    "{provider} לא מצליח להתחבר לשירות שלו. יש לבדוק את החיבור לאינטרנט ואז לרענן את הספקים.",
  "error.provider.serviceUnreachableTryAgain":
    "{provider} לא מצליח להתחבר לשירות שלו. יש לבדוק את החיבור לאינטרנט ואז לנסות שוב.",
  "error.provider.acpStartTimedOut": "{provider} לא סיים להתחיל תוך {seconds} שניות. ייתכן שהמחשב עמוס.",
  "error.provider.acpModelsTimedOut": "{provider} לא הציג את המודלים שלו תוך {seconds} שניות. ייתכן שהמחשב עמוס.",
  "error.provider.startStopped":
    "{provider} לא התחיל כמה פעמים ברצף, ולכן OpenBot הפסיק לנסות. יש לרענן את הספקים כדי לנסות שוב.",
  "error.provider.startPaused":
    "{provider} לא הופעל כמה פעמים ברציפות. OpenBot ינסה שוב בהודעה או בשגרה הבאה. כדי לנסות עכשיו, רענן את הספקים.",
  "error.provider.tempDiskSpace":
    "{provider} צריך לפחות 1 GB של שטח דיסק פנוי כדי להתחיל. יש לפנות מקום ואז לרענן את הספקים.",
  "error.provider.noCodeSignIn": "לא ניתן להתחבר אל {provider} באמצעות קוד.",
  "error.provider.codeLoginNoLink": "הספק לא הציג קישור התחברות. יש לנסות שוב.",
  "error.provider.hostSignInEnded": "{provider} לא סיים להתחבר. יש לנסות שוב.",
  "error.provider.codeLoginNotWaiting": "אין התחברות שממתינה לקוד. יש להתחיל את ההתחברות מחדש.",
  "error.provider.codeLoginBadCode": "יש להדביק את הקוד שדף ההתחברות מציג.",
  "error.provider.codeLoginRefused": "הספק לא קיבל את הקוד. יש להתחיל את ההתחברות מחדש.",
  "error.provider.codeLoginUnsupported": "השרת הזה לא יכול להתחבר עם קוד מודבק. יש להתחבר במחשב השרת, בדפדפן שלו.",
  "error.provider.claudeLoginNotSaved":
    "Claude לא הצליח לשמור את ההתחברות ב-Mac. יש להפעיל מחדש את ה-Mac שמריץ את OpenBot, ואז לחבר שוב את Claude.",
  "error.provider.cliBusyRetry": "ה-CLI של {provider} עובד על פעולה. יש להמתין לסיומה ואז לנסות שוב.",
  "error.provider.cliSigningIn": "ה-CLI של {provider} מתחבר. יש לסיים או לבטל את ההתחברות ואז לעדכן.",
  "error.provider.cliBusyUpdate": "ה-CLI של {provider} עובד על פעולה. יש להמתין לסיומה ואז לעדכן.",
  "error.provider.cliSelectFailed": "OpenBot לא הצליח לבחור את ה-CLI המנוהל שהותקן.",
  "error.provider.noAuthenticatedAccount": "{provider} לא החזיר חשבון מאומת.",
  "error.provider.codexModelProvider":
    "Codex במחשב הזה משתמש בספק מודלים אחר, והספק הזה לא משתמש בהתחברות ל-ChatGPT או במפתח API של OpenAI. סוכני ChatGPT יכולים להשתמש בספק הזה כבר עכשיו. כדי להשתמש בחשבון ChatGPT שלך, יש להחזיר את ספק המודלים של Codex ל-OpenAI.",
  "error.provider.signInExpired": "ההתחברות שלך אל {provider} פגה. יש להתחבר שוב כדי להמשיך.",
  "error.provider.cliActivateFailed": "OpenBot לא הצליח להפעיל את ה-CLI המנוהל.",
  "error.provider.noMainlandChinaSignIn": "ל-{provider} אין התחברות עבור סין היבשתית.",
  "error.provider.cliNewVersionNotStarted": "הגרסה החדשה לא התחילה.",
  "error.provider.cliBusyReconnect": "ה-CLI של {provider} עובד על פעולה. יש להמתין לסיומה ואז להתחבר מחדש.",
  "error.provider.cliBusySignOut": "ה-CLI של {provider} עובד על פעולה. יש להמתין לסיומה ואז להתנתק.",
  "error.provider.opencodeCredentialsRejected":
    "ספק המודלים דחה את מפתח ה-API. יש לתקן את מפתח OpenCode בהגדרות, או את מפתח הספק באמצעות `opencode auth login`. לאחר מכן אפשר לנסות שוב או לבחור מודל אחר.\n{detail}",
  "error.provider.opencodeAuthRequired":
    "ל-OpenCode אין התחברות לספק המודלים ״{provider}״. יש לבחור מודל עם התווית Free, או לחבר את הספק: להדביק מפתח OpenCode Go בהגדרות OpenCode, או להריץ `opencode auth login` בטרמינל. לאחר מכן יש לנסות שוב.",
  "error.provider.opencodeAuthRequiredUnknown":
    "ל-OpenCode אין התחברות לספק של המודל הזה. יש לבחור מודל עם התווית Free, או לחבר את הספק: להדביק מפתח OpenCode Go בהגדרות OpenCode, או להריץ `opencode auth login` בטרמינל. לאחר מכן יש לנסות שוב.",
  "error.provider.opencodeProviderRefused":
    'ספק המודל "{provider}" דחה את הבקשה. ל-OpenCode יש מפתח לספק הזה, ולכן ייתכן שהרשת היא הסיבה: חלק מהספקים חוסמים VPN, שרתי proxy או מדינות מסוימות. יש לכבות את ה-VPN או להשתמש ברשת אחרת, ואז לנסות שוב. אם השגיאה נמשכת, ייתכן שהמפתח שגוי: יש להריץ `opencode auth login` בטרמינל ולהזין את המפתח שוב.',
  "error.provider.opencodeProviderKeyRefused":
    'ספק המודל "{provider}" דחה את מפתח ה-API ש-OpenCode שומר עבורו. יש להריץ `opencode auth login` בטרמינל ולהזין את המפתח הנכון לספק הזה. ואז לנסות שוב.',
  "error.provider.opencodeFreeModelRefused":
    "OpenCode דחה את המודל החינמי הזה. חלק מהמודלים החינמיים אינם זמינים בכל מדינה. יש לבחור מודל אחר עם התווית Free, או להדביק מפתח OpenCode Go בהגדרות OpenCode ולבחור מודל של OpenCode Go.",
  "error.provider.customEndpointKeyRefused":
    "נקודת הקצה ״{provider}״ דחתה את מפתח ה-API או את הכותרות שלה. יש להזין אותם שוב בהגדרות שרת ← ספקים, ואז לנסות שוב.",
  "error.provider.customEndpointAccessRefused":
    "נקודת הקצה ״{provider}״ דחתה את הבקשה. ייתכן שמפתח ה-API או הכותרות שלה שגויים, או שהחשבון שלה לא יכול להשתמש במודל הזה. יש לבדוק אותם בהגדרות שרת ← ספקים, או לבחור מודל אחר. ואז לנסות שוב.",
  "error.provider.customEndpointKeyMissing":
    "נקודת הקצה ״{provider}״ דורשת מפתח API. יש להוסיף את המפתח בהגדרות שרת ← ספקים, ואז לנסות שוב.",
  "error.provider.customEndpointEffortRefused":
    "נקודת הקצה ״{provider}״ דחתה את רמת המאמץ של המודל הזה. בהגדרות שרת ← ספקים, יש לערוך את ״{provider}״. תחת רמות מאמץ, יש להשאיר רק את הרמות שהמודל מקבל, או לבחור ללא הנמקה. ואז לנסות שוב.",
  "error.provider.customEndpointNotFound":
    "OpenBot לא מוצא את {host}, הכתובת של נקודת הקצה ״{provider}״. יש לבדוק את כתובת הבסיס שלה בהגדרות שרת ← ספקים. אם הכתובת נכונה, יש לבדוק את חיבור הרשת של המחשב שמריץ את OpenBot. ואז לנסות שוב.\n{detail}",
  "error.provider.customEndpointRefused":
    "נקודת הקצה ״{provider}״ בכתובת {host} לא קיבלה את החיבור, או סגרה אותו. יש לוודא שהשרת שלה פועל ושחומת אש או פרוקסי לא חוסמים אותה. ואז לנסות שוב.\n{detail}",
  "error.provider.customEndpointCertificate":
    "המחשב שמריץ את OpenBot לא סומך על אישור האבטחה של נקודת הקצה ״{provider}״ בכתובת {host}. בהגדרות שרת ← ספקים, יש להשתמש בכתובת עם אישור מהימן, או להוסיף את האישור למחשב הזה. ואז לנסות שוב.\n{detail}",
  "error.provider.customEndpointUnreachable":
    "OpenBot לא הצליח להתחבר לנקודת הקצה ״{provider}״ בכתובת {host}. יש לבדוק את כתובת הבסיס שלה בהגדרות שרת ← ספקים, ואת חיבור הרשת של המחשב שמריץ את OpenBot. ואז לנסות שוב.\n{detail}",
  "error.provider.opencodeKeyExpired":
    "תוקף מפתח ה-API של OpenCode פג. יש ליצור מפתח חדש ב-OpenCode Console, להדביק אותו בהגדרות OpenCode ואז לנסות שוב.",
  "error.provider.opencodeKeyRefused":
    "OpenCode Go דחה את מפתח ה-API השמור. ייתכן שתוקף המפתח פג. יש ליצור מפתח חדש ב-OpenCode Console, להדביק אותו בהגדרות OpenCode ואז לנסות שוב.",
  "error.provider.opencodeOwnGoKeyRefused":
    "OpenCode לא השתמש במפתח ששמרת ב-OpenBot. הוא השתמש במפתח OpenCode Go אחר ש-OpenCode שומר בעצמו, ו-OpenCode Go דחה את המפתח הזה. כדי להסיר את המפתח הזה, הרץ את `opencode auth logout opencode-go` בטרמינל במחשב שמריץ את הסוכן, ובחר את המפתח. לאחר מכן נסה שוב.",
  "error.provider.opencodeGoRequestRefused":
    "OpenCode Go דחה את הבקשה. מפתח API חדש לא יפתור את זה. ייתכן שהתוכנית שלך ב-OpenCode Go לא פעילה, או ש-OpenCode Go חוסם את הרשת שלך: חלק מהשירותים חוסמים VPN, שרתי Proxy או מדינות מסוימות. ודא ב-OpenCode Console שהתוכנית פעילה, או כבה את ה-VPN, ואז נסה שוב. אפשר גם לבחור מודל אחר.",
  "error.provider.opencodeServiceFailure":
    "OpenCode לא הצליח להשלים את הפעולה הזו כי השירות המקומי שלו נכשל. יש לנסות שוב. אם השגיאה נמשכת, יש לחבר מחדש את OpenCode בהגדרות.",
  "error.provider.opencodeStorageFailure":
    "OpenCode לא הצליח לשמור את הפעולה הזו באחסון שלו, ולכן היא נעצרה. יש לשלוח את ההודעה שוב. אם זה קורה לעיתים קרובות, יש להפעיל פחות סוכני OpenCode בו־זמנית ולוודא שיש מקום פנוי בדיסק.",
  "error.provider.opencodeEventTooLarge":
    "OpenCode נעצר כי סוכן פתח קובץ גדול מדי עבורו. זה עצר את העבודה של כל סוכני OpenCode באותו זמן. יש לשלוח את ההודעה שוב. יש לבקש מהסוכנים לא לפתוח קבצים גדולים מכ-7 MB.",
  "error.provider.opencodeStillStarting": "OpenCode לא סיים להיטען בזמן. OpenBot ינסה שוב.",
  "error.provider.opencodeRateLimited":
    "ספק המודלים דחה את הבקשה בגלל מגבלת הקצב שלו. יש להמתין כמה דקות או לבחור מודל אחר, ואז לנסות שוב.\n{detail}",
  "error.provider.opencodeBilling":
    "ספק המודלים דחה את הבקשה בגלל החיוב בחשבון. המתנה לא תפתור זאת. יש להוסיף אמצעי תשלום או כספים בחשבון הספק, או לבחור מודל אחר.\n{detail}",
  "error.provider.opencodeInvalidUpload":
    "ספק המודלים של OpenCode דיווח על בקשת העלאה לא תקינה. יש לבחור מודל אחר ולהמשיך. כדאי לבדוק שגרות שמורות לפני שיוצרים אותן שוב.\n{detail}",
  "error.provider.opencodeUnreadableContent":
    'המודל הזה לא יכול לקרוא קובץ או תמונה בצ\'אט הזה. OpenBot התחיל סשן OpenCode חדש עם היסטוריית הצ\'אט. יש לשלוח את ההודעה שוב בלי הקובץ, או לבחור מודל שיכול לקרוא קבצים. אם הוספת את המודל הזה לספק מותאם אישית, יש לבטל את הסימון של "תמונות" ב"מקבל" בהגדרות שלו.',
  "error.provider.opencodeOutOfMemory":
    "לשרת המודל נגמר הזיכרון עבור השיחה הזו. התחל שיחה חדשה, או טען את המודל עם אורך הקשר קטן יותר והזן את אותו חלון בהגדרות הספק שלו ב-OpenBot.",
  "error.provider.opencodeContextTooSmall":
    "השיחה הזו לא נכנסת בחלון ההקשר של המודל. ב-Ollama או ב-LM Studio, טען את המודל עם אורך הקשר גדול יותר, והזן את אותו חלון בהגדרות הספק שלו ב-OpenBot. או בחר מודל גדול יותר.",
  "error.provider.opencodeTokensPerMinuteTooSmall":
    "התוכנית של ספק המודלים מקבלת רק {limit} טוקנים בדקה. ההודעה הזו צריכה {requested} טוקנים, כי היא כוללת גם את ההוראות והכלים של הסוכן. המתנה או הודעה קצרה יותר לא יפתרו זאת. יש לבחור מודל אחר, או תוכנית גדולה יותר בחשבון הספק.",
  "error.provider.opencodeFreeLimit":
    "מודלי OpenCode החינמיים הגיעו למגבלת השימוש. כל המודלים החינמיים חולקים את המגבלה הזו. כדי להמשיך, יש להדביק מפתח OpenCode Go בהגדרות OpenCode, או לבחור מודל מספק אחר.",
  "error.provider.opencodeFreeLimitResetMinutes": {
    one: "מודלי OpenCode החינמיים הגיעו למגבלת השימוש. כל המודלים החינמיים חולקים את המגבלה הזו, והיא אינה קשורה לחשבון. היא תתאפס בעוד כדקה. כדי להמשיך עכשיו, יש להדביק מפתח OpenCode Go בהגדרות OpenCode, או לבחור מודל מספק אחר.",
    two: "מודלי OpenCode החינמיים הגיעו למגבלת השימוש. כל המודלים החינמיים חולקים את המגבלה הזו, והיא אינה קשורה לחשבון. היא תתאפס בעוד כשתי דקות. כדי להמשיך עכשיו, יש להדביק מפתח OpenCode Go בהגדרות OpenCode, או לבחור מודל מספק אחר.",
    other:
      "מודלי OpenCode החינמיים הגיעו למגבלת השימוש. כל המודלים החינמיים חולקים את המגבלה הזו, והיא אינה קשורה לחשבון. היא תתאפס בעוד כ־{count} דקות. כדי להמשיך עכשיו, יש להדביק מפתח OpenCode Go בהגדרות OpenCode, או לבחור מודל מספק אחר.",
  },
  "error.provider.opencodeFreeLimitResetHours": {
    one: "מודלי OpenCode החינמיים הגיעו למגבלת השימוש. כל המודלים החינמיים חולקים את המגבלה הזו, והיא אינה קשורה לחשבון. היא תתאפס בעוד כשעה. כדי להמשיך עכשיו, יש להדביק מפתח OpenCode Go בהגדרות OpenCode, או לבחור מודל מספק אחר.",
    two: "מודלי OpenCode החינמיים הגיעו למגבלת השימוש. כל המודלים החינמיים חולקים את המגבלה הזו, והיא אינה קשורה לחשבון. היא תתאפס בעוד כשעתיים. כדי להמשיך עכשיו, יש להדביק מפתח OpenCode Go בהגדרות OpenCode, או לבחור מודל מספק אחר.",
    other:
      "מודלי OpenCode החינמיים הגיעו למגבלת השימוש. כל המודלים החינמיים חולקים את המגבלה הזו, והיא אינה קשורה לחשבון. היא תתאפס בעוד כ־{count} שעות. כדי להמשיך עכשיו, יש להדביק מפתח OpenCode Go בהגדרות OpenCode, או לבחור מודל מספק אחר.",
  },
  "error.provider.opencodeProviderFailed":
    "ספק המודלים נכשל מצדו. החיבור שלך אינו הסיבה. יש לנסות שוב מאוחר יותר או לבחור מודל אחר.\n{detail}",
  "error.provider.opencodeModelUnavailable": "המודל הזה אינו זמין עבורך. יש לבחור מודל אחר לסוכן הזה.\n{detail}",
  "error.provider.opencodeIncompleteReply":
    "התשובה של המודל נקטעה או שלא הייתה תקינה. יש לשלוח את ההודעה שוב או לבחור מודל אחר.\n{detail}",
  "error.provider.opencodeOutputLimit":
    "התשובה של המודל ארוכה ממגבלת הפלט שלו שלוש פעמים, ולכן התור נעצר. בחרו מאמץ נמוך יותר או מודל אחר, ואז שלחו את ההודעה שוב.",
  "error.provider.opencodeOutputLimitEndpoint":
    "התשובה של המודל ארוכה ממגבלת הפלט שלו שלוש פעמים, ולכן התור נעצר. בהגדרות, פתחו את ספק מותאם אישית, לחצו על עריכה בנקודת הקצה הזו והגדירו פלט מרבי גדול יותר למודל הזה. או בחרו מאמץ נמוך יותר או מודל אחר.",
  "error.provider.opencodeReasoningOverlap":
    "OpenCode לא הצליח לקרוא את החשיבה של המודל הזה ברמת המאמץ הזו. יש לבחור רמת מאמץ נמוכה יותר או מודל אחר, ואז לשלוח את ההודעה שוב.",
  "error.provider.opencodeModelNotServed":
    "ספק המודל לא מציע כרגע את המודל הזה לחשבון שלך. יש לבחור מודל אחר ולשלוח את ההודעה שוב.",
  "error.provider.opencodeSafetyBlocked":
    "ספק המודל חסם את ההודעה הזאת בגלל כללי הבטיחות שלו. יש לשלוח את הבקשה שוב במילים אחרות. אם הוא חוסם גם את ההודעות הבאות, יש להתחיל צ'אט חדש או לבחור מודל אחר.",
  "error.provider.opencodeNetwork":
    "OpenCode לא הצליח להתחבר לספק המודלים. יש לבדוק את חיבור הרשת של המחשב שמריץ את OpenBot ואז לנסות שוב.\n{detail}",
  "error.provider.codexStateBusy":
    "ChatGPT עדיין מכין את ההיסטוריה המקומית שלו אחרי הפעלה קודמת. יש להמתין כמה דקות ואז לנסות שוב.",
  "error.provider.codexWorkspaceMissing":
    "{provider} לא קיבל את סביבת העבודה שבחרת. יש להתחבר שוב ולבחור בחשבון האישי שלך או בסביבת עבודה אחרת.",
  "error.provider.codexThreadInUse":
    "אפליקציית Codex אחרת פתחה את הצ'אט הזה, למשל אפליקציית Codex למחשב, Codex CLI או תוסף IDE. רק אפליקציה אחת בכל פעם יכולה לכתוב לצ'אט של Codex. יש לסגור את הצ'אט באותה אפליקציה ואז לשלוח את ההודעה שוב.",
  "error.provider.realtimeLimitZero":
    "Linux עצר את הספק כי ל-OpenBot יש מגבלת מעבד בזמן אמת של 0. המגבלה מגיעה מהמערכת שלך. יש להתקין ולהפעיל את rtkit (`rtkit-daemon`), להריץ `systemctl --user restart xdg-desktop-portal`, ואז להפעיל מחדש את OpenBot. הפעלה מחדש של xdg-desktop-portal בלבד לא תעזור כל עוד rtkit חסר.",
  "error.provider.cpuUnsupported": "המעבד של המחשב הזה לא יכול להריץ את הספק הזה. השתמש בספק אחר.",
  "error.provider.largeMemoryPages":
    "הספק הזה לא יכול לרוץ על ליבת Linux הזו, כי הליבה משתמשת בדפי זיכרון גדולים מ-4 KiB, כמו ב-Raspberry Pi 5 או ב-Asahi Linux. השתמש בליבה עם דפים של 4 KiB או בספק אחר.",
  "error.provider.ipv6Missing":
    "הספק הזה צריך IPv6, ו-IPv6 כבוי במחשב הזה. הפעל IPv6 ונסה שוב. ב-WSL, הסר את ipv6.disable=1 מ-.wslconfig והרץ wsl --shutdown.",
  "error.provider.windowsBlocked":
    "הגדרות האבטחה של Windows, כמו Smart App Control, מנעו מהספק הזה להתחיל. השתמש בספק אחר.",
  "error.provider.opencodeDatabaseNewer":
    "OpenCode לא הצליח לפתוח את מסד הנתונים שלו כי גרסה חדשה יותר של OpenCode שינתה אותו. יש לעדכן את OpenCode לגרסה 2 ומעלה ואז לנסות שוב.",
  "error.provider.grokDefaultModelNotAllowed":
    "Grok לא הופעל כי ההגדרה allowed_models בקובץ התצורה שלו לא כוללת את מודל ברירת המחדל שלו. הוסיפו את מודל ברירת המחדל ל-allowed_models, או הסירו את allowed_models, ואז נסו שוב.",
  "error.provider.opencodeNoAnswer": "מודל OpenCode סיים את הפעולה בלי תשובה. יש לנסות שוב, או לבחור מודל אחר.",
  "error.provider.opencodeReasoningWithoutAnswer":
    "מודל OpenCode סיים את הפעולה אחרי החשיבה שלו, בלי תשובה. יש לנסות שוב, או לבחור מודל אחר.",
  "error.provider.opencodeToolCallsAsText":
    "מודל OpenCode כתב את הפעולות שלו כטקסט ולא ביצע אותן. יש לנסות שוב, או לבחור מודל אחר.",
  "error.provider.acpNoAnswer": "{provider} סיים את התור בלי תשובה. יש לשלוח את ההודעה שוב, או להתחיל צ'אט חדש.",
  "error.provider.teammateResultsNoAnswer":
    "{provider} קיבל את התוצאות מחברי הצוות, ואז סיים את התור בלי תשובה. יש לבקש מהסוכן להמשיך.",
  "error.provider.noAnswerAfterSteps":
    "{provider} ביצע כמה צעדים ואז סיים את התור בלי תשובה. יש לשאול את הסוכן מה הוא עשה לפני שליחת אותה בקשה שוב.",
  "error.provider.stepsWithoutAnswer":
    "{provider} ביצע כמה צעדים אבל לא ענה. יש לשאול את הסוכן מה הוא עשה לפני שמנסים שוב.",
  "error.provider.acpRefusedNoReason": "{provider} עצר בלי תשובה. יש לשלוח את ההודעה שוב.",
  "error.provider.channelNoAnswer":
    "{provider} סיים את התור בלי תשובה. בערוץ, יש ללחוץ על המשך כדי להריץ את המשימה שוב, או על הקצאה מחדש כדי לתת אותה לחבר אחר.",
  "error.provider.acpProcessStopped": "{provider} נעצר לפני שענה. יש לשלוח את ההודעה שוב.",
  "error.provider.acpProcessStoppedWithOutput": "{provider} נעצר לפני שענה. יש לשלוח את ההודעה שוב. הוא כתב: {detail}",
  "error.provider.lowMemoryStopped":
    "{provider} נעצר כשבשרת הזה היה חסר זיכרון. יש להפעיל פחות סוכנים בו־זמנית, ואז לשלוח את ההודעה שוב.",
  "error.provider.lowMemoryStoppedHosted":
    "{provider} נעצר כשבשרת הזה היה חסר זיכרון. יש להפעיל פחות סוכנים בו־זמנית, ואז לשלוח את ההודעה שוב. תוכנית גדולה יותר נותנת לשרת יותר זיכרון.",
  "error.provider.chatgptPageFailed": "OpenBot לא הצליח לפתוח את דף החיבור של ChatGPT.",
  "error.provider.noneReady": "אין ספק סוכנים מוכן.",
  "error.provider.claudeTurnActive": "יש להמתין לפעולה הפעילה של Claude לפני רענון ההקשר שלו.",
  "error.provider.codexLoginRequired": "Codex דורש התחברות עם מנוי ChatGPT. יש להריץ `codex login`.",
  "error.provider.cliUpdateFailed": "OpenBot לא הצליח לעדכן את ה-CLI של {provider}. {reason}",
  "error.provider.tryAgain": "יש לנסות שוב.",
  "error.provider.noAgentProcess": "ל-{provider} אין תהליך שרץ עבור הסוכן הזה.",
  "error.provider.stoppedBeforeAgentProcess": "{provider} נעצר לפני שהתהליך של הסוכן התחיל.",
  "error.provider.archiveUnreadable": "לא ניתן לקרוא את ארכיון סביבת ההרצה או שהוא בפורמט שאינו נתמך.",
  "error.provider.antigravityMissing": "Gemini לא הורד. יש להוריד אותו ב-OpenBot כדי להמשיך.",
  "error.provider.antigravityNotStarted": "שרת Gemini נמצא, אך לא ניתן לקרוא את הגרסה שלו.",
  "error.provider.antigravityOverrideInvalid":
    "שרת Gemini ב-OPENBOT_ANTIGRAVITY_PATH חסר או שאינו ניתן להרצה. יש לתקן את הנתיב או להסיר את המשתנה, ואז להפעיל מחדש את OpenBot.",
  "error.provider.antigravityVersionUnreadable": "לא ניתן לקרוא את הגרסה של שרת Gemini.",
  "error.provider.antigravitySignIn": "יש להתחבר עם Google כדי להשתמש ב-Gemini.",
  "error.provider.antigravityModelAtCapacity":
    "ל-Google אין כרגע קיבולת פנויה למודל Gemini הזה. מכסת התוכנית שלך אינה הסיבה. יש לנסות שוב בעוד כמה דקות, או לבחור מודל אחר.\n{detail}",
  "error.provider.antigravityRateLimited":
    "Gemini דחה את הבקשה כי הושגה מגבלת קצב או מכסת התוכנית. יש להמתין כמה דקות או לבחור מודל אחר, ואז לנסות שוב.\n{detail}",
  "error.provider.antigravityQuotaReached":
    "Google מדווחת שהושגה מגבלת שימוש של Gemini. המגבלה יכולה לחול על מודל אחד, ולכן דף השימוש של התוכנית שלך יכול להראות שנשאר עוד. יש לבחור מודל Gemini אחר, או להמתין לאיפוס.\n{detail}",
  "error.provider.antigravityQuotaLocked":
    "Google עצרה קבוצת מודלים בתוכנית שלך עד לאיפוס המגבלה. למודל Gemini אחר יכולה להיות אותה מגבלה. יש להמתין לאיפוס, או לבחור מודל של ספק אחר.\n{detail}",
  "error.provider.antigravityModelUnavailable":
    "Gemini לא יכול להשתמש במודל הזה כרגע. יש לבחור מודל אחר ואז לנסות שוב.\n{detail}",
  "error.provider.antigravityServiceFailure":
    "השירות Gemini של Google לא השלים את הבקשה. יש לנסות שוב בעוד כמה דקות.\n{detail}",
  "error.provider.antigravitySignInRefused":
    "Google לא קיבלה את ההתחברות ל-Gemini עבור הבקשה הזו. יש לשלוח את ההודעה שוב. אם השגיאה נמשכת, יש לחבר מחדש את Gemini בהגדרות.\n{detail}",
  "error.provider.antigravityToolFormatRefused":
    "Gemini לא יכול לקרוא את פורמט הקלט של כלי מאחת האפליקציות שלך, ולכן הסוכן הזה לא ענה. בחנות, אפליקציות, יש לכבות אפליקציה אחת בכל פעם ולשלוח את ההודעה שוב, או לבחור מודל מספק אחר.",
  "error.provider.antigravityRequestRejected":
    "Gemini דחה את הבקשה הזו. יש לבחור מודל אחר ולשלוח את ההודעה שוב. אם זה נכשל שוב, יש להתחיל צ'אט חדש.\n{detail}",
  "error.provider.antigravityNetwork": "Gemini איבד את החיבור ל-Google. יש לשלוח שוב את ההודעה. ({cause})",
  "error.provider.antigravitySessionRejected":
    "Gemini דחה את הבקשה הזו ולא מסר את הסיבה. פריט בהיסטוריית הצ'אט יכול לגרום לכך, למשל תמונה שהסוכן פתח. OpenBot התחיל סשן חדש של Gemini עם היסטוריית הצ'אט. יש לנסות שוב. אם השגיאה נמשכת, יש לבחור מודל אחר.",
  "error.provider.antigravityHistoryUnreadable":
    "Gemini לא הצליח לקרוא את ההיסטוריה השמורה של הצ'אט הזה. OpenBot התחיל סשן חדש של Gemini עם היסטוריית הצ'אט. יש לשלוח את ההודעה שוב.",
  "error.provider.acpTurnStuck":
    "{provider} לא סיים את התור הקודם שלו, ולכן לא קיבל את ההודעה הזו. OpenBot התחיל סשן {provider} חדש עם היסטוריית הצ'אט. יש לשלוח את ההודעה שוב.",
  "error.provider.antigravityLicenseRefused":
    "Google מציינת שלחשבון שלך אין רישיון להשתמש במודל הזה. יש לבחור מודל אחר ולשלוח את ההודעה שוב.\n{detail}",
  "error.provider.antigravityLocationUnsupported":
    "חברת Google לא מאפשרת ל-Gemini לפעול ממיקום הרשת של המחשב שמריץ את הסוכן הזה. יש להשתמש ב-Gemini במחשב אחר, או לבחור ספק אחר לסוכן הזה.\n{detail}",
  "error.provider.antigravityTurnStopped":
    "Gemini נעצר בגלל שגיאה. יש לשלוח את ההודעה שוב. אם הוא נעצר שוב, יש לבחור מודל או ספק אחר.",
  "error.provider.antigravityConnectionLost": "Gemini איבד את החיבור לסוכן שלו ונעצר. יש לשלוח הודעה כדי להמשיך.",
  "error.provider.grokServiceFailure":
    "השירות של Grok עמוס או שיש בו שגיאה. יש לנסות שוב בעוד כמה דקות, או לבחור מודל אחר.",
  "error.provider.grokConnectionFailed":
    "Grok לא מצליח להתחבר לשירות שלו. יש לבדוק את החיבור לאינטרנט ואז לשלוח את ההודעה שוב.",
  "error.provider.grokRefused":
    "מודל Grok סירב לבקשה הזאת. יש לשנות את הבקשה או לבחור מודל אחר לסוכן הזה, ואז לנסות שוב.\n{detail}",
  "error.provider.antigravityRemoteWindowsSignIn":
    "במארח Windows, ‏Gemini פותח את דף Google במארח עצמו. יש לחבר את Gemini במחשב המארח.",
  "error.provider.cursorArchivePath": "בארכיון של Cursor יש קובץ לא צפוי.",
  "error.provider.cursorChecksum": "סכום הביקורת של סביבת ההרצה של Cursor אינו תואם.",
  "error.provider.cursorReleaseShape": "לגרסה של Cursor יש מבנה לא צפוי.",
  "error.provider.cursorMissing": "Cursor לא הורד. יש להוריד אותו ב-OpenBot כדי להמשיך.",
  "error.provider.cursorNotStarted": "סוכן Cursor נמצא, אך לא ניתן לקרוא את הגרסה שלו.",
  "error.provider.cursorVersionUnreadable": "לא ניתן לקרוא את הגרסה של סוכן Cursor.",
  "error.provider.cursorSignIn": "יש להתחבר עם Cursor או להגדיר CURSOR_API_KEY כדי להשתמש ב-Cursor.",
  "error.provider.cursorSignInUnusable":
    "Cursor לא הצליח להתחבר לשרת שלו עם פרטי ההתחברות שלך. יש לבדוק את החיבור לאינטרנט ואז להתחבר שוב ל-Cursor.",
  "error.provider.copilotAccountRefused":
    "GitHub לא מאפשר לחשבון הזה להשתמש ב-Copilot CLI. התחברות מחדש לא תעזור. יש לבקש ממנהל הארגון שלך ב-GitHub להפעיל את המדיניות של Copilot CLI, או לבדוק את תוכנית Copilot שלך.",
  "error.provider.cursorNoModels":
    'Cursor לא שלח את רשימת המודלים שלו. בחרו "חיבור" כדי להתחבר שוב ל-Cursor. אם ההודעה הזו נשארת, בדקו שהתוכנית שלכם ב-Cursor כוללת מודלים.',
  "error.provider.geminiNoModels":
    'Gemini לא שלח את רשימת המודלים שלו. בחרו "חיבור" כדי להתחבר שוב עם Google. אם ההודעה הזו נשארת, בדקו שחשבון Google שלכם יכול להשתמש ב-Gemini.',
  "error.provider.clineArchivePath": "בארכיון של Cline יש נתיב לא צפוי.",
  "error.provider.clinePackageMismatch": "החבילה של Cline אינה תואמת לקטלוג סביבות ההרצה.",
  "error.provider.clineChecksum": "סכום הביקורת של סביבת ההרצה של Cline אינו תואם.",
  "error.provider.clineLicenseChecksum": "סכום הביקורת של הרישיון של Cline אינו תואם.",
  "error.provider.clineMissing": "Cline לא הורד. יש להוריד אותו ב-OpenBot כדי להמשיך.",
  "error.provider.clineOutdated": "Cline CLI {version} ישן מדי. OpenBot דורש גרסה 3.0.68 ומעלה.",
  "error.provider.clineNotStarted": "Cline לא הצליח לפעול. יש להריץ `cline --version` בטרמינל.",
  "error.provider.clineVersionUnreadable": "לא ניתן לקרוא את הגרסה של Cline CLI.",
  "error.provider.clineSignIn": "יש להתחבר עם Cline או להגדיר CLINE_API_KEY כדי להשתמש ב-Cline.",
  "error.provider.kimiArchivePath": "בארכיון של Kimi יש נתיב לא צפוי.",
  "error.provider.kimiChecksum": "סכום הביקורת של סביבת ההרצה של Kimi אינו תואם.",
  "error.provider.kimiLicenseChecksum": "סכום הביקורת של הרישיון של Kimi אינו תואם.",
  "error.provider.kimiMissing": "Kimi לא הורד. יש להוריד אותו ב-OpenBot כדי להמשיך.",
  "error.provider.kimiOutdated": "Kimi CLI {version} ישן מדי. OpenBot דורש גרסה 1.52.0 ומעלה.",
  "error.provider.kimiNotStarted": "Kimi לא הצליח לפעול. יש להריץ `kimi --version` בטרמינל.",
  "error.provider.kimiVersionUnreadable": "לא ניתן לקרוא את הגרסה של Kimi CLI.",
  "error.provider.kimiSignIn": "יש להתחבר עם Kimi Code כדי להשתמש ב-Kimi.",
  "error.provider.devinSignIn": "יש להתחבר עם Devin כדי להשתמש ב-Devin.",
  "error.provider.copilotSignIn": "יש להתחבר עם GitHub או להגדיר COPILOT_GITHUB_TOKEN כדי להשתמש ב-GitHub Copilot.",
  "error.provider.mistralSignIn": "יש להתחבר עם Mistral או להגדיר MISTRAL_API_KEY כדי להשתמש ב-Mistral.",
  "error.provider.hermesMissing": "Hermes Agent אינו מותקן. יש להתקין אותו ואז לנסות שוב.",
  "error.provider.hermesNotStarted": "Hermes Agent לא הצליח לפעול. יש להריץ `hermes --version` בטרמינל.",
  "error.provider.hermesVersionUnreadable": "לא ניתן לקרוא את הגרסה של Hermes Agent.",
  "error.provider.hermesSignIn": "יש להתחבר עם Nous Portal, או להריץ `hermes setup` בטרמינל, כדי להשתמש ב-Hermes.",
  "error.provider.hermesTurnFailed":
    "Hermes לא הצליח לסיים את התור הזה. אם התשובה שלו מציינת סיבה, פעל לפיה. אם לא, ייתכן ששרת MCP של הסוכן הזה אינו זמין: בדוק אותו בחנות, אפליקציות, ואז שלח את ההודעה שוב.",
  "error.provider.hermesProviderFailed":
    "Hermes לא הצליח לסיים את התור הזה כי ספק המודל שלו החזיר שגיאה. פעל לפי הודעת הספק שלמטה, או בחר מודל אחר לסוכן הזה, ואז שלח את ההודעה שוב.\n{detail}",
  "error.provider.hermesRefused":
    "Hermes דחה את ההודעה הזו לפני שהתחילה. שלח אותה שוב. אם Hermes דוחה כל הודעה, הפעל מחדש את OpenBot במחשב שמריץ את הסוכן הזה.",
  "error.provider.hermesConnectionLost":
    "Hermes איבד את החיבור שלו במהלך ההודעה הזו, ולכן הוא לא יודע אם העבודה הסתיימה. יש לבדוק מה הסוכן עשה לפני שליחת ההודעה שוב.",
  "error.provider.hermesModelSwitchFailed":
    "Hermes לא הצליח לעבור למודל הזה. יש לבדוק את שם המודל ואת שם הספק בהודעה, או לבחור מודל לסוכן הזה בבורר המודלים.",
  "error.provider.copilotThinkingRejected":
    "GitHub Copilot לא הצליח להשתמש במודל הזה: המודל לא קיבל את הגדרת החשיבה שלו. בחרו מודל אחר לסוכן הזה ושלחו שוב את ההודעה.",
  "error.provider.copilotAnswerIncomplete":
    "המודל עצר לפני שהתשובה שלו הושלמה. שלחו שוב את ההודעה, או בחרו מודל אחר לסוכן הזה.",
  "error.provider.usageLimitReached": "החשבון הגיע למגבלת השימוש שלו.",
  "error.provider.claudeContextFull":
    "הצ'אט הזה נעשה ארוך מדי עבור Claude. OpenBot התחיל סשן חדש של Claude Code עם היסטוריית הצ'אט. יש לנסות שוב.",
  "error.provider.codexContextFull":
    "הצ'אט הזה נעשה ארוך מדי עבור {provider}. OpenBot התחיל סשן {provider} חדש עם היסטוריית הצ'אט האחרונה. שלח את ההודעה שלך שוב. אם ההודעה הזו מופיעה שוב, פתח את הגדרות הסוכן והתחל צ'אט חדש.",
  "error.provider.codexContextRestarted":
    "הצ'אט הזה נעשה ארוך מדי עבור {provider}. OpenBot התחיל סשן {provider} חדש עם היסטוריית הצ'אט האחרונה ושלח את ההודעה שלך שוב.",
  "error.provider.claudeApiKeyNoCredit":
    "אין קרדיט API במפתח Anthropic API. מינוי Claude לא משלם על בקשות עם מפתח API. אפשר להוסיף קרדיט ב-Anthropic Console, או להתחבר ל-Claude בהגדרות ולבחור את חשבון Claude בתפריט המודל של הסוכן.",
  "error.provider.claudeAccountNoCredit":
    "יתרת הקרדיט בחשבון Claude שלך נמוכה מדי. חלק מהבקשות, כמו המצב המהיר, משתמשות בקרדיטים לשימוש גם כשנשאר שימוש במינוי Claude. אפשר להוסיף קרדיטים לשימוש בחשבון Claude, או לבחור מודל אחר בתפריט המודל של הסוכן.",
  "error.provider.claudeExternalApiKeyRefused":
    "Claude Code משתמש במפתח API של Anthropic שאינו תקף במקום בתוכנית Claude שלך. הסר את המפתח מההגדרות של Claude Code או ממשתני הסביבה, ואז הפעל מחדש את OpenBot.",
  "error.provider.claudeCustomEndpointBilling":
    "Claude Code שולח בקשות אל {host}, לא אל Anthropic: ההגדרות של Claude Code או משתני הסביבה קובעים את כתובת ה-API הזו. {host} דחה את הבקשה בגלל יתרת החשבון, לא בגלל מינוי Claude שלך. אפשר להוסיף כסף לחשבון {host} שלך, או לבחור מודל אחר בתפריט המודל של הסוכן.\n{detail}",
  "error.provider.claudeServiceBlocked":
    "השירות של Claude חסם את הבקשה הזו. בדרך כלל זו תקלה קצרה אצל Claude, ולא בעיה בחשבון שלך. אפשר לשלוח את ההודעה שוב בעוד כמה דקות.",
  "error.provider.foreignReasoning":
    "{provider} לא קיבל את החשיבה הקודמת בצ'אט הזה, כי חשבון או מפתח API אחר קיבל אותה. OpenBot התחיל סשן חדש של {provider} עם היסטוריית הצ'אט. יש לנסות שוב.",
  "error.provider.blankHistoryText":
    "המודל לא קיבל את הצ'אט הזה, כי בהיסטוריה השמורה שלו יש הודעה ריקה. OpenBot התחיל סשן חדש של {provider} עם היסטוריית הצ'אט. יש לנסות שוב.",
  "error.provider.codexHistoryItemMissing":
    "Codex לא הצליח להמשיך את הצ'אט הזה, כי פריט בהיסטוריה השמורה שלו חסר. OpenBot התחיל סשן חדש של Codex עם היסטוריית הצ'אט. יש לנסות שוב.",
  "error.provider.codexRequestRefused":
    "{provider} דחה את הבקשה של הצ'אט הזה ולא מסר את הסיבה. זה יכול לקרות בצ'אט ארוך עם הרבה תמונות. OpenBot התחיל סשן {provider} חדש עם היסטוריית הצ'אט. נסה שוב.",
  "error.provider.codexSafetyBlocked":
    "{provider} חסם את ההודעה הזאת בגלל כללי הבטיחות שלו: {reason} הסוכן כבר לא רואה את ההודעה הזאת, ולכן היא לא עוצרת את ההודעות הבאות שלך. שלח את הבקשה שוב במילים אחרות.",
  "error.provider.codexSafetyBlockedKept":
    "{provider} חסם את ההודעה הזאת בגלל כללי הבטיחות שלו: {reason} אם {provider} חוסם גם את ההודעות הבאות שלך, התחל צ'אט חדש.",
  "error.provider.claudeSafetyBlocked":
    "{provider} חסם את ההודעה הזאת בגלל כללי הבטיחות שלו. הסוכן כבר לא רואה את ההודעה הזאת, ולכן היא לא עוצרת את ההודעות הבאות שלך. שלח את הבקשה שוב במילים אחרות.",
  "error.provider.claudeSafetyBlockedKept":
    "{provider} חסם את ההודעה הזאת בגלל כללי הבטיחות שלו. אם {provider} חוסם גם את ההודעות הבאות שלך, התחל צ'אט חדש.",
  "error.provider.codexAudioRefused":
    "המודל הזה לא יכול להאזין לאודיו, ולכן הוא לא קיבל את הצליל בצ'אט הזה. OpenBot התחיל סשן Codex חדש עם היסטוריית הצ'אט. כדי להמשיך, שלח שוב את הבקשה ובקש מהסוכן לעבוד בלי הצליל. כדי לבדוק צליל, בחר בתפריט המודל של הסוכן מודל שיכול להאזין לאודיו.",
  "error.provider.codexAudioUnreadable":
    "המודל לא הצליח לקרוא את הצליל בצ'אט הזה. OpenBot התחיל סשן Codex חדש עם היסטוריית הצ'אט. נסה שוב. אם שלחת קובץ שמע, שלח קובץ אחר.",
  "error.provider.codexAccountSettingsUnreadable":
    "Codex לא הצליח לטעון את ההגדרות של חשבון ChatGPT, ולכן הסוכן נעצר. יש לנסות שוב. אם הוא נעצר שוב, יש לבחור חיבור מחדש עבור ChatGPT בהגדרות שרת ← ספקים.",
  "error.provider.imageTooSmall":
    "המודל לא קיבל תמונה בצ'אט הזה כי התמונה קטנה מדי. OpenBot התחיל סשן {provider} חדש עם היסטוריית הצ'אט. נסה שוב.",
  "error.provider.imageTooLarge":
    "המודל לא קיבל תמונה בצ'אט הזה כי התמונה גדולה מדי. OpenBot התחיל סשן {provider} חדש עם היסטוריית הצ'אט. נסה שוב.",
  "error.provider.imageCountLimit":
    "המודל לא קיבל את הצ'אט הזה כי יש בו יותר מדי תמונות. OpenBot התחיל סשן {provider} חדש עם היסטוריית הצ'אט. נסה שוב.",
  "error.provider.imageCountLimitRepeated":
    "המודל שוב לא קיבל את הצ'אט הזה: יש בו יותר מדי תמונות. משימה אחת פותחת יותר תמונות ממה שהמודל הזה מקבל, ולכן סשן חדש לא עוזר. בחר צ'אט חדש ובקש מהסוכן לפתוח פחות תמונות בכל שלב, או בחר מודל שמקבל יותר תמונות.",
  "error.provider.imageUnreadable":
    "המודל לא הצליח לקרוא תמונה בצ'אט הזה. OpenBot התחיל סשן {provider} חדש עם היסטוריית הצ'אט. נסה שוב. אם שלחת תמונה, שלח תמונה אחרת.",
  "error.provider.requestTooLarge":
    "הצ'אט הזה נעשה גדול מדי לשליחה למודל. תמונות בצ'אט גורמות לכך לעיתים קרובות. OpenBot התחיל סשן {provider} חדש עם היסטוריית הצ'אט. נסה שוב.",
  "error.provider.opencodeSessionRejected":
    "OpenCode דחה את הבקשה ולא מסר את הסיבה. זה יכול לקרות בצ'אט ארוך או אחרי החלפת מודל. OpenBot התחיל סשן חדש של OpenCode עם היסטוריית הצ'אט. יש לנסות שוב. אם השגיאה נמשכת, יש לבחור מודל אחר או רמת מאמץ נמוכה יותר.",
  "error.provider.opencodeInputRefused":
    "המודל דחה את התוכן של הצ'אט הזה ולא מסר את הסיבה. קובץ בצ'אט, כמו PDF או תמונה, יכול לגרום לזה. OpenBot התחיל סשן חדש של OpenCode עם היסטוריית הצ'אט. יש לשלוח את ההודעה שוב בלי הקובץ, או לבחור מודל אחר.",
  "error.provider.opencodeCompactionFailed":
    "המודל לא הצליח לסכם את הצ'אט הארוך הזה כדי לפנות מקום בחלון ההקשר. OpenBot התחיל סשן חדש של OpenCode עם היסטוריית הצ'אט. יש לנסות שוב. אם השגיאה נמשכת, יש לבחור מודל חזק יותר.",
  "error.provider.museMcpStartupFault":
    "Muse לא הצליח להפעיל שרת MCP וחסם MCP בסשן הזה. OpenBot התחיל סשן חדש של Muse עם היסטוריית הצ'אט. יש לנסות שוב. אם השגיאה נמשכת, יש לכבות את שליטה במחשב או את שרת ה-MCP שנכשל עבור הסוכן הזה.",
  "error.provider.claudeSessionMissing":
    "Claude Code לא מצא את הסשן השמור של הצ'אט הזה. OpenBot התחיל סשן חדש של Claude Code עם היסטוריית הצ'אט. יש לנסות שוב.",
  "error.provider.claudeMcpHistoryRefused":
    "המודל לא הצליח לקרוא קריאה קודמת לכלי בצ'אט הזה. OpenBot התחיל סשן Claude Code חדש עם היסטוריית הצ'אט. נסה שוב. אם השגיאה ממשיכה, בחר מודל אחר.",
  "error.provider.opencodeSessionMissing":
    "OpenCode לא מצא את הסשן השמור של הצ'אט הזה. OpenBot התחיל סשן חדש של OpenCode עם היסטוריית הצ'אט. יש לנסות שוב.",
  "error.provider.sessionTurnLimit":
    "שירות המודל מאפשר רק מספר קבוע של תורות בסשן אחד, והצ'אט הזה הגיע אליו. OpenBot התחיל סשן חדש של {provider} עם היסטוריית הצ'אט. יש לנסות שוב.",
  "error.provider.grokSignIn": "יש להריץ `grok login` או להגדיר XAI_API_KEY כדי להשתמש ב-Grok.",
  "error.provider.acpSignInNoStart": "הספק לא הופעל, ולכן ההתחברות לא יכלה להתחיל. נסה שוב או הפעל מחדש את OpenBot.",
  "error.provider.acpSignInTimedOut": "זמן ההתחברות אזל.",
  "error.provider.acpSignInStopped": "ההתחברות נעצרה לפני שהושלמה.",
  "error.provider.geminiNoBrowserUseCode":
    "למחשב הזה אין דפדפן להתחברות ל-Google. בחר „התחברות עם קוד”, פתח את הקישור בכל מכשיר ואז הדבק את הקוד.",
  "error.provider.geminiOtherDeviceUseCode":
    "Gemini יכול להציג את דף ההתחברות שלו רק במחשב שמריץ אותו. בחר „התחברות עם קוד”, פתח את הקישור בכל מכשיר ואז הדבק את הקוד.",
  "error.provider.geminiOtherDeviceAccount":
    "Gemini יכול להציג את דף ההתחברות שלו רק במחשב שמריץ אותו. בחר „הוספת חשבון עם קוד”, פתח את הקישור בכל מכשיר ואז הדבק את הקוד.",
  "error.provider.geminiBrowserUnavailable":
    "Gemini לא הצליח לפתוח את דף ההתחברות. יש להתקין דפדפן ו-xdg-utils, ואז להתחבר מסשן שולחן עבודה במארח הזה. שרת בלי שולחן עבודה לא יכול להשלים את ההתחברות הזו.",
  "error.provider.geminiBrowserOpenFailed":
    "Gemini לא הצליח לפתוח את דף ההתחברות בדפדפן שלך. יש לבדוק את דפדפן ברירת המחדל ואז להתחבר שוב.",
  "error.provider.acpSignInFailed": "ההתחברות לא הושלמה.",
  "error.provider.acpSignInFailedReason": "ההתחברות לא הושלמה: {reason}",
  "error.provider.acpSignInNetwork":
    "ההתחברות לא הצליחה להגיע לשרת של הספק. בדקו את חיבור הרשת ואת הגדרות ה-DNS של המחשב שמריץ את OpenBot, ואז נסו שוב.",
  "error.provider.acpSignOutFailed": "ההתנתקות לא הושלמה.",
  "error.provider.acpSignOutFailedReason": "ההתנתקות לא הושלמה: {reason}",
  "error.provider.acpSignInMethodMissing":
    "הספק הזה לא מציע את ההתחברות הזו במחשב הזה. יש לעדכן את הספק ואז לנסות שוב.",
  "error.provider.httpsSignInLinkOnly": "רק קישורי התחברות מסוג HTTPS יכולים להיפתח בדפדפן.",
  "error.provider.geminiKeyRefused":
    "Gemini דחה את מפתח ה-API השמור. יש להחליף או להסיר את המפתח בהגדרות, ואז להתחבר שוב.",
  "error.provider.geminiKeyRateLimited":
    "Gemini דחה את הבקשה כי מפתח ה-API השמור של Gemini הגיע למגבלת קצב או למכסה שלו. המפתח משמש במקום תוכנית Google שלך. יש להמתין כמה דקות או לבחור מודל אחר, ואז לנסות שוב. כדי להשתמש בתוכנית Google, יש להסיר את המפתח בהגדרות.\n{detail}",
  "error.provider.geminiKeyQuotaZero":
    "למפתח ה-API השמור של Gemini אין מכסה למודל הזה. המפתח משמש במקום תוכנית Google שלך. יש לבחור מודל אחר, או להסיר את המפתח בהגדרות כדי להשתמש בתוכנית Google.\n{detail}",
  "error.provider.geminiAccountSettingsUnreadable":
    "Gemini לא יכול לפתוח את קובץ ההגדרות של החשבון הזה, ולכן אינו יכול להתחבר. יש להסיר את החשבון ולהוסיף אותו שוב.",
  "error.provider.geminiSettingsUnreadable":
    "Gemini לא יכול לפתוח את קובץ ההגדרות שלו במחשב הזה, ולכן אינו יכול להתחבר. יש לסגור את האפליקציות האחרות שמשתמשות ב-Gemini, ואז לסגור ולפתוח שוב את OpenBot.",
  "error.provider.geminiVerificationRequired":
    "נדרש אימות של החשבון שלך ב-Google לפני ש-Gemini יוכל לענות. יש לאמת את חשבון Google בדפדפן, ואז לשלוח את ההודעה שוב.",
  "error.provider.keyProviderRefused":
    "{provider} דחה את מפתח ה-API השמור. יש להחליף או להסיר את המפתח בהגדרות, ואז לנסות שוב.",
  "error.provider.keyProviderNoBalance":
    "בחשבון {provider} של מפתח ה-API השמור אין יתרה. יש להוסיף קרדיט לחשבון ואז לנסות שוב.",
  "error.provider.keyProviderLowCredit":
    "בחשבון {provider} של מפתח ה-API השמור אין מספיק קרדיט לתשובה מהמודל הזה. יש להוסיף קרדיט לחשבון או לבחור מודל אחר, ואז לנסות שוב.",
  "error.provider.modelServiceRefused":
    "שירות המודל דחה את הבקשה. יש לבחור מודל אחר, או לבדוק את הגישה שלך למודל הזה בשירות.",
  "error.provider.modelServiceRefusedReason":
    "שירות המודל דחה את הבקשה: {reason}. יש לבחור מודל אחר, או לבדוק את הגישה שלך למודל הזה בשירות.",
  "error.provider.messageTooLarge": "OpenBot עצר את {provider} כי הוא שלח הודעה גדולה מ-{limit} MB.",
  "error.provider.customAgentIdInvalid":
    "מזהה סוכן חייב להכיל אותיות קטנות באנגלית, ספרות או `-`, ולא יכול להיות המזהה של ספק מובנה.",
  "error.provider.customAgentEnvInvalid":
    "שם משתנה חייב להכיל אותיות, ספרות או `_`, ולא להתחיל בספרה. יש להשתמש בכל שם פעם אחת, עד 16 שמות.",
  "error.provider.customAgentUsagePromptInvalid": "פקודת שימוש חייבת להיות שורה אחת של עד 256 תווים.",
  "error.provider.customAgentCommandInvalid": "הפקודה חייבת להיות נתיב מלא, נתיב שמתחיל ב-~/, או שם פקודה בלי רווחים.",
  "error.provider.customAgentArgsInvalid": "ארגומנט לא יכול להכיל מעבר שורה. אפשר להשתמש בעד 32 ארגומנטים.",
  "error.provider.customAgentWindowsScript":
    "פקודת .cmd או .bat יכולה לקבל בארגומנטים שלה רק אותיות, מספרים והתווים - _ . , : = @ + / \\",
  "error.provider.customAgentNotFound": "OpenBot לא מוצא את {command}. יש להזין את הנתיב המלא של הפקודה.",
  "error.provider.customAgentCheckTimedOut": "הסוכן לא השיב תוך 20 שניות.",
  "error.provider.customAgentCheckStopped": "הסוכן נעצר לפני שהשיב.",
  "error.provider.customAgentProtocolVersion": "הסוכן משתמש ב-ACP גרסה {version}. OpenBot משתמש בגרסה 1.",
  "error.provider.customAgentCheckFailed": "הסוכן לא השיב כסוכן ACP.",
  "error.provider.customAgentRemoveBusy": "יש להמתין לסיום הפעולה הפעילה והתור לפני הסרת הסוכן המותאם הזה.",
  "error.provider.customAgentNone": "לא נשמר סוכן מותאם.",
  "error.provider.customAgentsUnavailable": "השרת הזה לא יכול לשנות את הסוכנים המותאמים שלו. יש לעדכן בו את OpenBot.",
  "error.provider.customAgentMissing": "הסוכן המותאם הזה אינו שמור כעת. יש לבחור מודל אחר.",
  "error.provider.customAgentSignIn": "יש להתחבר באמצעות הפקודה של הסוכן עצמו, ואז לנסות שוב.",
  "error.provider.customAgentsReadOnly":
    "הסוכנים המותאמים השמורים נכתבו בגרסה חדשה יותר של OpenBot, או שלא ניתן לקרוא את הקובץ. יש לעדכן את OpenBot כדי לשנות אותם.",
  "error.provider.customAgentNoSecureStorage":
    "במחשב הזה אין אחסון מאובטח, ולכן לא ניתן לשמור ערכי סביבה. יש להסיר אותם ולנסות שוב.",
  "error.provider.customAgentNotSaved": "הסוכן המותאם הזה לא נשמר. יש לרענן את הרשימה ולנסות שוב.",
  "error.provider.customAgentWorkspaceOnly": "{reason}. מצב סביבת עבודה בלבד חוסם זאת. אפשר לנסות גישה מלאה.",
  "error.provider.customAgentModelsNotListed": "{agent} לא הציג את המודלים שלו. {reason}",
  "error.provider.customAgentTooMany": "אפשר לשמור עד {count} סוכנים מותאמים.",
  "error.provider.customAgentEnvValueMissing": "יש להזין ערך עבור {name}.",
  "error.provider.off": "{provider} כבוי ב-OpenBot. יש להפעיל אותו קודם בהגדרות הספקים.",
  "error.provider.inUse": "סוכן משתמש ב-{provider}. יש לשנות את המודל שלו לפני כיבוי הספק הזה.",
  "error.provider.useBusy": "יש להמתין לסיום בדיקת הספק או ההתחברות, ואז לנסות שוב.",
  "error.provider.useSettingsReadOnly": "לא ניתן לקרוא את הגדרות הספקים השמורות. יש לעדכן את OpenBot לפני שינוי שלהן.",
  "error.provider.useChangeFailed": "OpenBot לא הצליח לשנות את הגדרת הספק.",
  "error.provider.accountsUnsupported": "{provider} יכול להחזיק חשבון אחד בלבד.",
  "error.provider.accountPoolUnsupported": "{provider} לא יכול לחלק סוכנים בין חשבונות. בחר את החשבון של כל סוכן.",
  "error.provider.accountNeedsConnection": "יש לחבר את {provider} לפני הוספת חשבון נוסף.",
  "error.provider.usageResetUnsupported": "{provider} לא יכול לאפס מגבלות שימוש.",
  "error.provider.signOutUnsupported": "OpenBot לא יכול לנתק את ההתחברות אל {provider}.",
  "error.provider.usageResetNotConnected": "יש להתחבר שוב אל חשבון {provider} הזה לפני איפוס השימוש שלו.",
  "error.provider.accountLimit": "{provider} יכול להחזיק עד {limit} חשבונות.",
  "error.provider.accountNotFound": "חשבון {provider} הזה אינו במחשב הזה. יש לרענן ולנסות שוב.",
  "error.provider.accountAlreadyAdded": "חשבון {provider} הזה כבר מחובר.",
  "error.provider.accountAlreadyAddedFromBrowser":
    "Google התחבר עם חשבון {provider} שכבר מחובר. Google משתמש בחשבון שמחובר בדפדפן האינטרנט. כדי להוסיף חשבון אחר, יש לבחור הוספת חשבון עם קוד ואז לבחור את החשבון בדף של Google.",
  "error.provider.accountDefault": "לא ניתן להסיר את חשבון {provider} הראשון.",
  "error.provider.accountUsesKey":
    "חשבון {provider} הזה משתמש במפתח ה-API השמור ואין לו התחברות. יש לשנות את המפתח בהגדרות שרת ← ספקים.",
  "error.provider.accountNeedsKey":
    "חשבון {provider} חדש צריך מפתח API. יש לעדכן את OpenBot במכשיר הזה ואז להוסיף את החשבון שוב.",
  "error.provider.accountKeyRefused": "{provider} לא קיבל את מפתח ה-API הזה. יש לבדוק את המפתח ולנסות שוב.",
  "error.provider.accountKeyUnreachable":
    "OpenBot לא הצליח להגיע אל {provider} כדי לבדוק את מפתח ה-API. יש לבדוק את החיבור לאינטרנט ולנסות שוב.",
  "error.provider.accountKeySignedOut": "{provider} כבר לא מקבל את מפתח ה-API של החשבון הזה. יש לתת לחשבון מפתח חדש.",
  "error.provider.accountInUse": "סוכן בחשבון הזה עובד. יש לנסות שוב כשהסוכן יעצור.",
  "error.provider.accountsReadOnly": "לא ניתן לקרוא את חשבונות הספקים השמורים. יש לעדכן את OpenBot לפני שינוי שלהם.",
  "error.provider.accountSignedOut": "חשבון {provider} הזה מנותק. יש להתחבר שוב.",
  "error.provider.sessionSettingUnavailable": "ההגדרה הזו אינה זמינה בסשן הנוכחי של הספק.",
  "error.provider.sessionSettingInvalid": "הערך הזה אינו זמין עבור ההגדרה.",
  "error.provider.sessionSettingsBusy": "יש להמתין לסיום הפעולה הנוכחית לפני שינוי הגדרת סשן.",
  "error.provider.sessionSettingsTimedOut": "הסשן של הסוכן לא הגיב בזמן. יש לנסות שוב.",
  "error.provider.piOutdated": "Pi {version} ישן מדי. יש להתקין Pi 1.1.0 ומעלה לתמיכה מקורית ב-RPC וב-MCP.",
  "error.provider.nativeMissing": "ה-CLI של {provider} אינו מותקן. יש להוריד אותו בהגדרות.",
  "error.provider.nativeNotStarted":
    "OpenBot מצא את {provider} שהתקנת, אבל הוא לא הופעל. יש לעדכן או להתקין מחדש את {provider}, ואז לנסות שוב.",
  "error.provider.nativeManagedNotStarted":
    "{provider} לא הופעל במחשב שמריץ את השרת הזה. יש להפעיל מחדש את OpenBot באותו מחשב. אם הוא עדיין לא מופעל, יש לבחור עזרה > דיווח על בעיה.",
  "error.provider.nativeVersionUnreadable": "לא ניתן לקרוא את הגרסה של ה-CLI של {provider}.",
  "error.provider.piSessionBusy": "יש להמתין לסיום הפעולה הנוכחית של Pi.",
  "error.provider.acpSessionBusy": "{provider} עדיין מסיים פעולה שנעצרה. יש לנסות שוב בעוד רגע.",
  "error.provider.acpSettingsConflict":
    "{provider} שינה את הצ'אט הזה בזמן ש-OpenBot החיל את ההגדרות שלו. יש לנסות שוב.",
  "error.provider.acpSessionStale": "{provider} לא הצליח לטעון את הגרסה האחרונה של הצ'אט הזה. יש לשלוח את ההודעה שוב.",
  "error.provider.acpModelNotOffered": "{provider} לא מציע כעת את {model}. בחרו מודל אחר לסוכן הזה ונסו שוב.",
  "error.provider.piStopped": "Pi אינו פועל. יש לחבר את Pi ולנסות שוב.",
  "error.provider.piStartTimeout": "ההפעלה של {provider} נמשכה זמן רב מדי. יש להפעיל מחדש את {provider} כדי לנסות שוב.",
  "error.provider.piSessionMissing": "קובץ הסשן של Pi אינו זמין במחשב הזה.",
  "error.provider.piResumeCancelled": "Pi ביטל את חידוש הסשן. יש לנסות שוב.",
  "error.provider.piSessionIdentity": "Pi החזיר סשן אחר. הסשן השמור לא הוחלף.",
  "error.provider.piExtensionFailed":
    "Pi נעצר כי לא הצליח לטעון הרחבה. יש להסיר או לעדכן את ההרחבה הזו ולנסות שוב. {detail}",
  "error.provider.piThreadStopped": "Pi נעצר באופן בלתי צפוי לפני שסיים את התור הזה. שלחו הודעה כדי להמשיך.",
  "error.provider.piModelInvalid": "יש לבחור מודל Pi שכולל את הספק שלו.",
  "error.provider.piToolInvalid": "הכלי החזיר תוצאה לא תקינה.",
  "error.provider.piSignIn": "יש להשתמש ב-/login ב-Pi במחשב המארח. יש לסגור את Pi כשההתחברות הושלמה.",
  "error.provider.museBusy": "סשן Muse עסוק.",
  "error.provider.museStopped": "לקוח Muse אינו פועל.",
  "error.provider.museUnexpectedProvider": "Muse החזיר ספק מודלים לא צפוי.",
  "error.provider.museNoActiveTurn": "ל-Muse אין פעולה פעילה להכוונה.",
  "error.provider.museInvalidProtocol": "Muse החזיר תשובת פרוטוקול לא תקינה.",
  "error.provider.museNotStarted": "Muse לא התחיל.",
  "error.provider.museNativeWindows": "Muse דורש קובץ הרצה מקורי ב-Windows.",
  "error.provider.museStartTimeout": "זמן האתחול של Muse אזל.",
  "error.provider.museStartStopped": "Muse נעצר במהלך האתחול.",
  "error.provider.museProtocolVersion": "גרסת פרוטוקול Muse אינה נתמכת.",
  "error.provider.museHistoryRequired": "Muse חייב לשמור את היסטוריית הסשן.",
  "error.provider.museRequestUnsupported": "בקשת שרת Muse אינה נתמכת.",
  "error.provider.museConnectionFailed": "החיבור אל Muse נכשל. יש לחדש את השיחה כדי לשחזר את ההיסטוריה השמורה שלה.",
  "error.provider.museChatStopped": "Muse נעצר במהלך התשובה הזו. יש לשלוח את ההודעה שוב.",
  "error.provider.museUnknownSession": "סשן Muse לא מוכר.",
  "error.provider.museInvalidToolResult": "תוצאת כלי OpenBot לא תקינה.",
  "error.provider.museMcpRequired": "Muse חייב לתמוך בשרתי MCP של סשן.",
  "error.provider.museSessionMismatch": "Muse החזיר סשן אחר.",
  "error.provider.museCompactRejected": "Muse לא קיבל את הכיווץ.",
  "error.provider.museTurnMismatch": "Muse החזיר פעולה אחרת.",
  "error.provider.museHistoryMismatch": "היסטוריית Muse חצתה סשנים.",
  "error.provider.museRecoveryFailed": "Muse לא הצליח לשחזר את האירועים החסרים.",
  "error.provider.museHistoryStalled": "מצביע ההיסטוריה של Muse לא התקדם.",
  "error.provider.museApprovalUnavailable": "Muse לא הציע את תשובת האישור הזו.",
  "error.provider.museHistoryOwner": "היסטוריית Muse שייכת לסשן אחר.",
  "error.provider.museHistoryMissing": "Muse לא החזיר היסטוריית סשן.",
  "error.provider.museEmptyInput": "Muse צריך טקסט או תמונה.",
  "error.provider.museMethodUnsupported": "Muse לא תומך ב-{method}.",
  "error.provider.museTurnFailed": "הפעולה של Muse נכשלה.",
  "error.provider.museModelUnavailable":
    "Muse לא יכול להשתמש במודל הזה. ייתכן ש-Muse אינו זמין במדינה שבה הסוכן הזה פועל, או שלחשבון הזה אין גישה למודל. בחר מודל אחר ונסה שוב.\n{detail}",
  "error.provider.museSavedKeyFailed":
    "Muse לא הצליח להשלים את הבקשה. Muse משתמש במפתח Meta API השמור, לא בהתחברות שלך. יש להחליף את המפתח, או להסיר אותו בהגדרות כדי להשתמש בהתחברות.\n{detail}",
  "error.provider.museProfileUnsupported":
    "Muse לא יכול ליצור פרופיל בלי גישה לכלים חיצוניים. יש להשתמש בספק אחר כדי ליצור את הפרופיל, ואז לבחור ב-Muse עבור הסוכן.",
  "error.provider.museAuthUnverified": "האימות של Muse לא אומת. יש להתחבר במחשב המארח, או להגדיר מפתח API של Meta.",
  "error.provider.museSignIn": "יש להתחבר אל Muse במחשב המארח כדי להמשיך.",
  "error.provider.inceptionSignIn": "יש להוסיף מפתח API של Inception כדי להמשיך.",
  "error.provider.deepseekSignIn": "יש להוסיף מפתח API של DeepSeek כדי להמשיך.",
  "error.provider.openrouterKeyLimit":
    "הבקשה הזו חורגת ממגבלת ההוצאה של מפתח ה־API השמור של OpenRouter. יש לבדוק את המגבלה בדף Keys ב־OpenRouter.",
  "error.provider.openrouterInFlightBudget":
    "הבקשות הפעילות שלך הגיעו למגבלת ההוצאה הזמנית של OpenRouter. יש להמתין רגע ולנסות שוב.",
  "error.provider.openrouterCreditLimit":
    "OpenRouter דחה את הבקשה הזו. ב־OpenRouter יש לבדוק את מגבלת מפתח ה־API תחת Keys ואת היתרה תחת Credits. אפשר גם לנסות מודל זול יותר.",
  "error.provider.openrouterSignIn": "יש להוסיף מפתח API של OpenRouter כדי להמשיך.",
  "error.provider.terminalLoginFailed":
    "לא ניתן לפתוח את טרמינל ההתחברות. יש לפתוח את ה-CLI של הספק במארח הזה, להתחבר שם, ואז לרענן את הספקים.",
  "error.provider.nativeArchiveInvalid": "ההורדה של הספק אינה מכילה התקנה תקינה.",
  "error.provider.nativeChecksum": "התקנת הספק לא עברה את בדיקת השלמות.",
  "error.provider.registryUnavailable": "רישום ACP אינו זמין. יש לנסות שוב.",
  "error.provider.registryInvalid": "רישום ACP החזיר נתונים לא תקינים.",
  "error.provider.registryMissing": "הסוכן הזה אינו ברישום ACP.",
  "error.provider.registryBusy": "כבר מתבצעת התקנה עבור הסוכן הזה.",
  "error.provider.registryCancelled": "התקנת הסוכן בוטלה.",
  "error.provider.registryPrerequisite": "יש להתקין את {tool} במארח לפני התקנת הסוכן הזה.",
  "error.provider.registryBindingChanged": "הסוכן המותאם השתנה במהלך ההתקנה. יש לנסות שוב.",
  "error.provider.registryInstallFailed": "התקנת הסוכן נכשלה. ההתקנה הקודמת לא השתנתה.",
  "error.provider.hermesInstallFailed": "Hermes Agent לא הותקן. יש לנסות שוב, או להשתמש במדריך ההתקנה.",
  "error.provider.hermesNeedsGitCurl": "Hermes Agent צריך את git ואת curl. יש להתקין אותם ואז לנסות שוב.",
  "error.provider.registryRemoveBusy": "יש להמתין לסיום התקנת הסוכן והעבודה הפעילה של ACP לפני הסרתו.",
} as const satisfies PartialTranslation<typeof source>;
