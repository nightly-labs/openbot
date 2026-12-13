import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/email";

export const messages = {
  "error.email.serverTooOld": "لا يدعم هذا الخادم البريد. حدّث OpenBot على الحاسوب الذي يشغّله.",
  "error.email.tooLargeToSend": "هذه الرسالة أكبر من أن تُرسل إلى هذا العميل.",
  "error.email.auth": "لا يقبل خادم البريد اسم المستخدم وكلمة المرور هذين.",
  "error.email.appPassword":
    "يحتاج هذا المزوّد إلى كلمة مرور للتطبيق، لا إلى كلمة مرورك العادية. أنشئ كلمة مرور للتطبيق في إعدادات حسابك واستخدمها هنا.",
  "error.email.oauthOnly":
    "لا يقبل هذا المزوّد إلا تسجيل الدخول الخاص به، لا كلمة مرور. لا يمكن لـ OpenBot الاتصال به بعد.",
  "error.email.network": "لا يمكن لـ OpenBot الاتصال بخادم البريد. تحقّق من اسم الخادم والمنفذ والاتصال بالإنترنت.",
  "error.email.tls": "لم يقدّم خادم البريد اتصالًا آمنًا صالحًا. تحقّق من اسم الخادم وإعداد الأمان.",
  "error.email.timeout": "لم يُجب خادم البريد في الوقت المحدد. حاول مرة أخرى.",
  "error.email.server": "رفض خادم البريد الطلب. حاول مرة أخرى لاحقًا.",
  "error.email.keywords": "لا يمكن لخادم البريد هذا حفظ الوسوم على الرسائل.",
  "error.email.duplicate": "هذا موجود بالفعل.",
  "error.email.limit": "يحتوي هذا الخادم على الحد الأقصى من صناديق البريد. أزل واحدًا قبل إضافة آخر.",
  "error.email.missing": "لم يعد هذا موجودًا. حمّل البريد مرة أخرى.",
  "error.email.tooLarge": "الملفات كبيرة جدًا. أرسل ملفات أقل أو أصغر.",
  "error.email.filesGone": "لم تعد الملفات المرفقة موجودة على الخادم. أزلها ثم أرفقها مرة أخرى.",
  "error.email.secretStorage": "لا يمكن لـ OpenBot حفظ كلمة مرور البريد على هذا الحاسوب.",
  "error.email.saveFailed": "لا يمكن لـ OpenBot حفظ إعدادات البريد الإلكتروني على هذا الحاسوب.",
  "error.email.noReply": "لم يكتب النموذج ردًا. حاول مرة أخرى.",
} as const satisfies PartialTranslation<typeof source>;
