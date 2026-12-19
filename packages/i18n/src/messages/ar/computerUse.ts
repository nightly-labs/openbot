import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/computerUse";

export const messages = {
  "computerUse.permission.screenRecording.title": "تسجيل الشاشة",
  "computerUse.permission.screenRecording.description": "يسمح لـ OpenBot برؤية نوافذ التطبيقات.",
  "computerUse.permission.screenRecording.stillMissing":
    "إذا كان المفتاح قيد التشغيل بالفعل، فأزل OpenBot من «تسجيل الشاشة وصوت النظام» باستخدام − ثم أضفه مرة أخرى. بعد ذلك، أعد تشغيل OpenBot.",
  "computerUse.permission.screenRecording.pane": "تسجيل الشاشة وصوت النظام",
  "computerUse.permission.accessibility.title": "إمكانية الوصول",
  "computerUse.permission.accessibility.description": "يسمح لـ OpenBot بالنقر والكتابة.",
  "computerUse.permission.accessibility.stillMissing":
    "إذا كان المفتاح قيد التشغيل بالفعل، فأزل OpenBot من «إمكانية الوصول» باستخدام − ثم أضفه مرة أخرى.",
  "computerUse.permission.accessibility.pane": "إمكانية الوصول",
  "computerUse.error.check": "تعذّر على OpenBot التحقق من التحكم في الحاسوب.",
  "computerUse.error.openSettings": "تعذّر على OpenBot فتح إعدادات النظام.",
  "computerUse.error.startDriver": "تعذّر على OpenBot بدء برنامج تشغيل التحكم في الحاسوب.",
  "computerUse.checkAgain": "التحقق مرة أخرى",
  "computerUse.checking": "جارٍ التحقق من التحكم في الحاسوب",
  "computerUse.unavailable.title": "التحكم في الحاسوب غير متاح بعد",
  "computerUse.permissions.title": "أذونات النظام",
  "computerUse.permissions.description": "يدير macOS الأذونات.",
  "computerUse.browserProfileAccess.title": "استخدام ملفات المتصفح المسجّل دخولها",
  "computerUse.browserProfileAccess.description":
    "يمكن لجميع الوكلاء الذين لديهم إذن استخدام هذا الكمبيوتر الوصول إلى حساباتك في Chrome والمتصفحات المدعومة الأخرى عبر تصحيح الأخطاء عن بُعد. يؤدي تغيير هذا الإعداد إلى إعادة تشغيل ميزة استخدام الكمبيوتر.",
  "computerUse.ready.title": "التحكم في الحاسوب جاهز",
  "computerUse.ready.description":
    "يمكن لـ OpenBot رؤية التطبيقات على هذا الحاسوب والتفاعل معها. لا يطلب هذا النظام أي إذن إضافي.",
  "computerUse.limited.title": "التحكم في الحاسوب محدود على سطح المكتب هذا",
  "computerUse.openSettingsFailed.title": "تعذّر فتح إعدادات النظام",
  "computerUse.restartRequired.title": "يلزم إعادة التشغيل",
  "computerUse.restartRequired.description":
    "لا يزال macOS يمنع النقر والكتابة. إذا تكرر ذلك بعد إعادة التشغيل، فأزل OpenBot من «إمكانية الوصول» ثم أضفه مرة أخرى.",
  "computerUse.restartRequired.action": "إعادة تشغيل OpenBot",
  "computerUse.compact.title": "تفعيل التحكم في الحاسوب",
  "computerUse.compact.description": "اسمح لـ OpenBot برؤية التطبيقات على هذا الحاسوب والتفاعل معها.",
  "computerUse.granted": "ممنوح",
  "computerUse.opening": "جارٍ الفتح…",
  "computerUse.manage": "إدارة",
  "computerUse.grant": "منح",
  "computerUse.manageLabel": "إدارة {permission}",
  "computerUse.grantLabel": "منح {permission}",
  "computerUse.help.title": "تشغيل {permission}",
  "computerUse.help.enabled": "تم تشغيل {permission}",
  "computerUse.help.enableApp": "شغّل المفتاح بجوار {name}.",
  "computerUse.help.ifMissing": "إذا لم يظهر التطبيق، اسحبه إلى القائمة.",
  "computerUse.help.select": "اضغط على {shortcut} لتحديد منطقة.",
  "computerUse.help.reopen": "إذا طلب macOS ذلك، أغلق {name} وافتحه من جديد.",
  "computerUse.help.dragLabel": "اسحب {name} إلى إعدادات النظام، أو اضغط لإظهاره في Finder",
  "computerUse.help.showInFinder": "إظهار في Finder",
  "computerUse.help.revealFailed": "تعذّر إظهار التطبيق في Finder.",
  "computerUse.help.dragFailed": "تعذّر سحب التطبيق.",
  "computerUse.highlight.working": "يعمل OpenBot في {title}",
} as const satisfies PartialTranslation<typeof source>;
