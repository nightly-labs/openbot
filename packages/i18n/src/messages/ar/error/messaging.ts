import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/messaging";

export const messages = {
  "error.messaging.notConnected": "مساحة عمل Slack هذه غير متصلة.",
  "error.messaging.unsupported": "لا يمكن لهذا الحاسوب الاتصال بـ Slack.",
  "error.messaging.relayUnavailable":
    "لا يمكن لـ OpenBot استلام أحداث Slack على هذا الحاسوب. سجّل الدخول، وأعطِ هذا الحاسوب اسمًا، ثم أعد المحاولة.",
  "error.messaging.discordNotConnected": "خادم Discord هذا غير متصل.",
  "error.messaging.discordUnsupported": "لا يمكن لهذا الحاسوب الاتصال بـ Discord.",
  "error.messaging.discordRelayUnavailable":
    "لا يمكن لـ OpenBot استلام أحداث Discord على هذا الحاسوب. سجّل الدخول، وأعطِ هذا الحاسوب اسمًا، ثم أعد المحاولة.",
  "error.messaging.discordRolesUnsupported": "لا يمكن لـ OpenBot عرض أدوار Discord بعد. أعد المحاولة لاحقًا.",
  "error.messaging.telegramNotConnected": "دردشة Telegram هذه غير متصلة.",
  "error.messaging.telegramUnsupported": "لا يمكن لهذا الحاسوب الاتصال بـ Telegram.",
  "error.messaging.telegramRelayUnavailable":
    "لا يمكن لـ OpenBot الوصول إلى Telegram على هذا الحاسوب. سجّل الدخول، وأعطِ هذا الحاسوب اسمًا، ثم أعد المحاولة.",
  "error.messaging.telegramRelayUnreachable":
    "لا يستطيع OpenBot الاتصال بخدمته من هذا الكمبيوتر. تحقق من الاتصال بالإنترنت أو الشبكة الافتراضية الخاصة (VPN) أو الوكيل أو جدار الحماية، ثم حاول مرة أخرى.",
  "error.messaging.telegramRelayCertificate":
    "لا يستطيع OpenBot إنشاء اتصال آمن بخدمته من هذا الكمبيوتر. قد يسبب ذلك برنامج أمان يفحص حركة HTTPS، أو تاريخ ووقت غير صحيحين على هذا الكمبيوتر. تحقق منهما، ثم حاول مرة أخرى.",
  "error.messaging.telegramServiceUnavailable": "لا يمكن لـ OpenBot ربط Telegram الآن. أعد المحاولة لاحقًا.",
  "error.messaging.whatsappNotConnected": "رقم WhatsApp هذا غير متصل.",
  "error.messaging.wechatNotConnected": "هذا البوت في WeChat غير متصل.",
  "error.messaging.whatsappUnsupported": "لا يمكن لهذا الحاسوب الاتصال بـ WhatsApp.",
  "error.messaging.whatsappTooManySenders": "يمكن لرقم WhatsApp أن يسمح بما يصل إلى 200 من جهات الاتصال والمجموعات.",
  "error.messaging.whatsappNumberNotFound": "لا يوجد حساب واتساب لهذا الرقم. اكتبه مع رمز الدولة، مثل +44 7700 900123.",
  "error.messaging.whatsappSenderNotFound": "جهة الاتصال أو المجموعة هذه لم تعد في القائمة.",
  "error.messaging.whatsappRequestEnded": "انتهى هذا الطلب. اطلب من الشخص أن يكتب مرة أخرى للحصول على رمز جديد.",
  "error.messaging.memoryLimit": "يمكن أن تحتوي مساحة العمل المتصلة على {limit} ذكريات كحد أقصى. احذف واحدة أولًا.",
} as const satisfies PartialTranslation<typeof source>;
