import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/extension";

export const messages = {
  "extension.signIn.unreachable":
    "لا يستطيع OpenBot الاتصال بـ {host} من هذا المتصفح. تأكد من أن الإضافة يمكنها الوصول إلى {host} في إعدادات الوصول إلى المواقع، وأنه لا يوجد جدار حماية أو VPN أو سياسة شركة تحظره. ثم حاول مرة أخرى.",
  "extension.signIn.allowAccess": "السماح بالوصول إلى {host}",
  "extension.home.settings": "الإعدادات",
  "extension.browser.shareTabs": "مشاركة علامات تبويب المتصفح",
  "extension.browser.shareTabsDescription":
    "اسمح للوكلاء برؤية عناوين علامات التبويب المفتوحة وعناوين الصفحات دون معاملات الاستعلام، والاستئذان قبل استخدام أي علامة تبويب.",
  "extension.signIn.withApp": "إرسال إلى تطبيقات OpenBot الخاصة بي",
  "extension.signIn.appDescription": "نرسل طلب تسجيل دخول إلى OpenBot على حاسوبك وهاتفك.",
  "extension.signIn.email": "البريد الإلكتروني",
  "extension.signIn.approveTitle": "وافق على جهازك",
  "extension.signIn.approveBody": "افتح OpenBot على أحد أجهزتك واختر هذا الرقم.",
  "extension.signIn.number": "الرقم {value}",
  "extension.signIn.deniedTitle": "تم رفض الطلب",
  "extension.signIn.deniedBody": "رفضه شخص ما في تطبيق OpenBot. لم يسجّل أحد الدخول.",
  "extension.signIn.blockedTitle": "رقم خاطئ",
  "extension.signIn.blockedBody": "اختار شخص ما رقمًا آخر في تطبيق OpenBot. لم يسجّل أحد الدخول.",
  "extension.signIn.expiredTitle": "انتهت صلاحية الطلب",
  "extension.signIn.expiredBody": "لم يرد أحد خلال 5 دقائق. لم يسجّل أحد الدخول.",
  "extension.signIn.rateLimited": "طلبات تسجيل دخول كثيرة جدًا. حاول مرة أخرى بعد {minutes} دقيقة.",
} as const satisfies PartialTranslation<typeof source>;
