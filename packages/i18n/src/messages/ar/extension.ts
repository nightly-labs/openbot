import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/extension";

export const messages = {
  "extension.signIn.unreachable":
    "لا يستطيع OpenBot الاتصال بـ {host} من هذا المتصفح. تأكد من أن الإضافة يمكنها الوصول إلى {host} في إعدادات الوصول إلى المواقع، وأنه لا يوجد جدار حماية أو VPN أو سياسة شركة تحظره. ثم حاول مرة أخرى.",
  "extension.signIn.accessOff": "Chrome يحظر OpenBot",
  "extension.signIn.accessOffDetail": "الوصول إلى {host} متوقف.",
  "extension.signIn.allow": "سماح",
  "extension.signIn.cannotReach": "تعذّر الوصول إلى OpenBot",
  "extension.signIn.tipVpn": "أوقف VPN أو الوكيل.",
  "extension.signIn.tipIt": "اطلب من فريق تقنية المعلومات السماح بـ {host}.",
  "extension.signIn.tipFirewall": "اسمح لـ Chrome في جدار الحماية.",
  "extension.signIn.connected": "تم الاتصال بـ OpenBot",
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
  "extension.signIn.appHint":
    "يصل الطلب فقط إلى تطبيقات OpenBot التي تستخدم البريد الإلكتروني الذي كتبته. في OpenBot، تحقق من البريد في الإعدادات ← الملف الشخصي. إذا كانت طلبات تسجيل الدخول مؤجلة هناك، فانقر على تفعيل مجددًا.",
} as const satisfies PartialTranslation<typeof source>;
