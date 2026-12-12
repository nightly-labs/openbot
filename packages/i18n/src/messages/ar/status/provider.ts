import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/provider";

export const messages = {
  "status.provider.downloadStopped": "توقّف التنزيل. أعد المحاولة.",
  "status.provider.downloadFailed": "فشل التنزيل. أعد المحاولة.",
  "status.provider.updateWaiting": "يبدأ التحديث عند انتهاء الدور الحالي.",
  "status.provider.confirmContinue": "متابعة",
  "status.provider.confirmCancel": "إلغاء",
  "status.provider.retryUnreachable": "لا يستطيع {provider} الاتصال بخادمه. المحاولة {attempt} من {maxAttempts}.",
  "status.provider.retryServerError": "خادم {provider} مشغول أو به خطأ. المحاولة {attempt} من {maxAttempts}.",
  "status.provider.retryUnreachableAgain": "لا يستطيع {provider} الاتصال بخادمه ويحاول مرة أخرى.",
  "status.provider.retryServerErrorAgain": "خادم {provider} مشغول أو به خطأ. يحاول {provider} مرة أخرى.",
  "status.provider.retryEmptyAnswer": "أرسل النموذج إلى {provider} ردًا فارغًا. المحاولة {attempt} من {maxAttempts}.",
  "status.provider.retryEmptyAnswerAgain": "أرسل النموذج إلى {provider} ردًا فارغًا. يحاول {provider} مرة أخرى.",
  "status.provider.modelRetryUnreachable":
    "لا يستطيع {provider} الاتصال بمزود النموذج. يحاول مرة أخرى: المحاولة {attempt}.",
  "status.provider.modelRetryServerError":
    "مزود النموذج مشغول أو به خطأ. يحاول {provider} مرة أخرى: المحاولة {attempt}.",
  "status.provider.modelRetryOutOfMemory":
    "نفدت ذاكرة خادم النموذج لهذه المحادثة. يحاول {provider} مرة أخرى: المحاولة {attempt}. المحادثة الجديدة تحتاج إلى ذاكرة أقل.",
  "status.provider.modelRetryRateLimited":
    "يحدّ مزوّد النموذج من عدد الطلبات. يحاول {provider} مرة أخرى: المحاولة {attempt}.",
  "status.provider.endpointRetryNotFound":
    "لا يجد OpenBot العنوان {host} الخاص بـ«{provider}». يحاول مرة أخرى: المحاولة {attempt}.",
  "status.provider.endpointRetryRefused":
    "لا يقبل «{provider}» على {host} الاتصال. يحاول OpenBot مرة أخرى: المحاولة {attempt}.",
  "status.provider.endpointRetryCertificate":
    "شهادة الأمان لـ«{provider}» على {host} غير موثوقة. يحاول OpenBot مرة أخرى: المحاولة {attempt}.",
  "status.provider.endpointRetryUnreachable":
    "لا يستطيع OpenBot الاتصال بـ«{provider}» على {host}. يحاول مرة أخرى: المحاولة {attempt}.",
  "status.provider.modelRetryRecovered": "يجيب مزود النموذج مجددًا.",
  "status.provider.modelAttemptRetried": "توقف النموذج قبل أن ينتهي. أعاد {provider} المحاولة.",
  "status.provider.retryRecovered": "يتلقى {provider} الإجابات من خادمه مجددًا.",
  "status.provider.claudeFastModeNeedsUsageCredits":
    "أجاب Claude بالسرعة العادية. مع اشتراك Claude، يستخدم الوضع السريع أرصدة الاستخدام. شغّلها في حسابك على Claude.",
  "status.provider.claudeFastModeNotOnPlan": "أجاب Claude بالسرعة العادية. لا تتضمن خطة Claude الخاصة بك الوضع السريع.",
  "status.provider.claudeFastModeNotFirstParty":
    "أجاب Claude بالسرعة العادية. يعمل الوضع السريع فقط مع مفتاح Anthropic API أو اشتراك Claude، وليس مع Bedrock أو Vertex أو Foundry أو بوابة.",
  "status.provider.claudeFastModeModelNotAllowed":
    "أجاب Claude بالسرعة العادية. لا يمكن لهذا النموذج استخدام الوضع السريع في حسابك.",
  "status.provider.claudeFastModeTurnedOff":
    "أجاب Claude بالسرعة العادية. الوضع السريع متوقف في إعدادات Claude Code أو من قِبل مؤسستك.",
  "status.provider.claudeFastModeUnavailable":
    "أجاب Claude بالسرعة العادية. تعذّر على Claude Code استخدام الوضع السريع في هذا الدور.",
  "status.provider.claudeOwnApiKey":
    "Claude Code مضبوط لاستخدام مفتاح Anthropic API. تحتسب Anthropic كل طلب من رصيد API للمفتاح، وليس من خطة Claude الخاصة بك. لاستخدام خطتك، أزل المفتاح من إعدادات Claude Code أو من متغيرات البيئة، ثم أعد تشغيل OpenBot.",
  "status.provider.accountRemovesAfterTurn":
    "يزيل OpenBot هذا الحساب عند انتهاء الأدوار الجارية. ثم يستخدم وكلاؤه حسابات أخرى.",
} as const satisfies PartialTranslation<typeof source>;
