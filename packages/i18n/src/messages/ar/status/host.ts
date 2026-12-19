import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/host";

export const messages = {
  "status.host.sessionRecovery":
    "يتعذر على OpenBot قراءة الجلسة المحفوظة. قد تكون حلقة المفاتيح الأصلية مقفلة أو مفقودة. استعد الوصول إليها وأعد تشغيل الخادم قبل تسجيل الدخول مجددًا أو إعادة تعيين الخزنة.",
  "status.host.registered": "تم تسجيل OpenBot هذا للوصول عبر WebRTC.",
  "status.host.keyRotated": "تغيّر مفتاح الخادم. تبقى الأجهزة المقترنة مقترنة.",
  "status.host.identityUpdated": "تم تحديث هوية الخادم.",
  "status.host.starting": "جارٍ تشغيل مضيف WebRTC…",
  "status.host.ready": "OpenBot هذا جاهز لاتصالات WebRTC.",
  "status.host.readyEmailSubject": "خادم OpenBot الخاص بك جاهز",
  "status.host.readyEmailTitle": "خادمك جاهز",
  "status.host.readyEmailInstructions":
    "سجّل الدخول إلى OpenBot باستخدام عنوان البريد الإلكتروني هذا. ثم اختر {name} من قائمة خوادمك.",
  "status.host.readyEmailOpen": "الانتقال إلى OpenBot",
  "status.host.readyEmailHelp": "هل تحتاج إلى مساعدة؟ ردّ على هذه الرسالة.",
  "status.host.readyEmailFooter": "تلقيت هذه الرسالة لأنك طلبت خادمًا مخصصًا.",
  "status.host.signalLost": "لا يمكن للأجهزة الأخرى الوصول إلى OpenBot هذا الآن. سيتصل مرة أخرى.",
  "status.host.stopping": "جارٍ جعل OpenBot هذا خاصًا…",
  "status.host.private": "OpenBot هذا خاص.",
  "status.host.removed": "أُزيل OpenBot هذا من حسابك. انشره مرة أخرى لمشاركته.",
} as const satisfies PartialTranslation<typeof source>;
