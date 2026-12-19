import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/voice";

export const messages = {
  "error.voice.downloadFailed": "تعذّر تنزيل نموذج الصوت. أعد المحاولة.",
  "error.voice.downloadUnreachable":
    "تعذّر على OpenBot الاتصال بـ huggingface.co لتنزيل نموذج الصوت. تحقق من اتصال الإنترنت وإعدادات الوكيل (proxy)، ثم حاول مرة أخرى.",
  "error.voice.downloadDiskSpace": "لا توجد مساحة قرص فارغة كافية لنموذج الصوت. أفرغ بعض المساحة، ثم حاول مرة أخرى.",
  "error.voice.downloadDamaged": "تلف تنزيل نموذج الصوت. أعد المحاولة.",
  "error.voice.downloadUnavailable": "لا يستطيع huggingface.co إرسال نموذج الصوت الآن. حاول مرة أخرى لاحقًا.",
  "error.voice.downloadStopped": "تم إيقاف تنزيل نموذج الصوت.",
  "error.voice.removeBusy": "انتظر حتى ينتهي التفريغ الصوتي، ثم أزل النموذج.",
  "error.voice.removeFailed": "تعذّرت إزالة نموذج الصوت. أعد المحاولة.",
  "error.voice.runtimeUnavailable": "التفريغ الصوتي المحلي غير متاح على هذا النظام.",
  "error.voice.modelUnavailable": "نموذج الصوت غير متاح.",
  "error.voice.transcriptionTimedOut": "انتهت مهلة التفريغ الصوتي.",
  "error.voice.prepareRequired": "التفريغ الصوتي المحلي غير متاح. شغّل `bun run voice:prepare` وأعد تشغيل OpenBot.",
  "error.voice.runtimeLoadFailed":
    "تعذّر بدء التفريغ الصوتي المحلي. حدّث OpenBot، أو اختر نموذج إملاء سحابيًا أو خادم صوت في الإعدادات → الصوت.",
  "error.voice.transcriptionFailed": "تعذّر على OpenBot تفريغ هذا التسجيل.",
  "error.voice.notUnderstood":
    "تعذّر على OpenBot فهم هذا التسجيل. تحدّث مرة أخرى، أو تحقّق من اللغة ونموذج التعرّف على الكلام في الإعدادات → الصوت.",
  "error.voice.videoModelMissing": "لم يتم إعداد نموذج للتعرّف على الكلام في التسجيلات في الإعدادات → الصوت.",
  "error.voice.videoModelMissingServer":
    "لم يتم إعداد نموذج للتعرّف على الكلام على هذا الخادم. يمكن للمالك أو المسؤول إعداد نموذج في إعدادات الخادم، في قسم التعرّف على الكلام.",
  "error.voice.videoModelLiveOnly":
    "يعمل ElevenLabs مع الإملاء المباشر فقط، لذلك لا يمكنه تفريغ صوت مقاطع الفيديو. في الإعدادات → الصوت → التعرّف على الكلام، اختر نموذجًا على هذا الحاسوب، أو نموذج Groq مع مفتاح Groq API الخاص بك.",
  "error.voice.videoModelLiveOnlyServer":
    "يستخدم هذا الخادم ElevenLabs للتعرّف على الكلام. يعمل ElevenLabs مع الإملاء المباشر فقط، لذلك لا يمكنه تفريغ صوت مقاطع الفيديو. يمكن للمالك أو المسؤول اختيار نموذج في إعدادات الخادم، في قسم التعرّف على الكلام.",
  "error.voice.cloud.keyRequired": "أضف مفتاح {provider} API في الإعدادات → الصوت.",
  "error.voice.cloud.keyRejected": "لم يقبل {provider} مفتاح API. تحقّق من المفتاح في الإعدادات → الصوت.",
  "error.voice.cloud.quotaExceeded": "استُنفدت حصتك في {provider}.",
  "error.voice.cloud.rateLimited": "{provider} مشغول. أعد المحاولة بعد قليل.",
  "error.voice.cloud.termsRequired": "اقبل شروط ElevenLabs في حسابك على ElevenLabs، ثم أعد المحاولة.",
  "error.voice.cloud.streamEnded": "انتهى بث الإملاء. سجّل مرة أخرى.",
  "error.voice.cloud.tooLong": "التسجيل طويل جدًا.",
  "error.voice.cloud.keySaveFailed": "تعذّر حفظ مفتاح {provider} API.",
  "error.voice.speech.runtimeUnavailable": "النطق المحلي غير متاح على هذا النظام.",
  "error.voice.speech.modelRequired": "نزّل نموذج النطق في الإعدادات → الصوت.",
  "error.voice.speech.timedOut": "انتهت مهلة قراءة الرد بصوت عالٍ.",
  "error.voice.speech.failed": "تعذّر على OpenBot قراءة الرد بصوت عالٍ.",
  "error.voice.speech.providerRefused": "رفضت {provider} إنشاء الصوت: {reason}",
  "error.voice.recordingNotKept": "تعذّر على OpenBot الاحتفاظ بالتسجيل الصوتي.",
  "error.voice.live.timedOut": "لم يبدأ صوت Codex المباشر في الوقت المحدد. حاول مرة أخرى.",
  "error.voice.live.failed": "توقف الصوت المباشر: {reason}",
  "error.voice.live.disconnected": "انقطع اتصال الصوت المباشر.",
  "error.voice.live.connectionLost": "انقطع اتصال الصوت المباشر. ألغِ كتم الميكروفون لبدئه مرة أخرى.",
  "error.voice.live.startFailed":
    "تعذّر بدء الصوت المباشر. حاول مرة أخرى لاحقًا، أو أوقف الصوت المباشر من الإعدادات للتحدث بالصوت. السبب: {reason}",
  "error.voice.live.hostFailed":
    "لم يتمكن الخادم من بدء الصوت المباشر. إذا كان يشغّل إصدارًا قديمًا من OpenBot، فاطلب من مالكه تحديث OpenBot على ذلك الكمبيوتر، ثم حاول مرة أخرى. أو أوقف الصوت المباشر من الإعدادات للتحدث بالصوت.",
  "error.voice.live.signIn": "سجّل الدخول إلى Codex بحساب ChatGPT لاستخدام الصوت المباشر.",
  "error.voice.live.chooseAccount":
    "لا يمكن لحساب ChatGPT هذا استخدام الصوت المباشر. في الإعدادات ← الصوت، اختر حسابًا تتضمن خطته الصوت.",
  "error.voice.live.unavailable": "تعذّر على OpenAI بدء الصوت المباشر. المشكلة من جهة OpenAI. حاول مرة أخرى لاحقًا.",
  "error.voice.live.refused":
    "رفضت OpenAI بدء الصوت المباشر. حاول مرة أخرى لاحقًا، أو أوقف الصوت المباشر من الإعدادات للتحدث بالصوت.",
  "error.voice.live.off": "صوت Codex المباشر متوقف. شغّله من الإعدادات ← الصوت.",
  "error.voice.geminiLive.off": "صوت Gemini المباشر متوقف. شغّله من الإعدادات ← الصوت.",
  "error.voice.geminiLive.serverKeyRequired":
    "لا يوجد مفتاح Gemini API على هذا الخادم. يضيفه المالك أو مسؤول في إعدادات الخادم ← الإعدادات الافتراضية للوكلاء.",
  "error.voice.geminiLive.serverKeyRejected":
    "لم يقبل Google مفتاح Gemini API لهذا الخادم. يغيّره المالك أو مسؤول في إعدادات الخادم ← الإعدادات الافتراضية للوكلاء.",
  "error.voice.geminiLive.unavailable": "لا يمكن لمفتاح Gemini API هذا استخدام Gemini 4 Live.",
  "error.voice.geminiLive.failed": "تعذّر بدء صوت Gemini المباشر: {reason}",
  "error.voice.geminiLive.badAnswer": "أرسلت Google إجابة لا يستطيع OpenBot قراءتها. حاول مرة أخرى.",
  "error.voice.geminiLive.connectionLost": "انقطع اتصال صوت Gemini المباشر. ألغِ كتم الميكروفون لبدئه مرة أخرى.",
  "error.voice.server.routeOff": "خادم الصوت غير مُعدّ لهذا. تحقّق من الإعدادات → الصوت.",
  "error.voice.server.keyRefused": "رفض {host} مفتاح API.",
  "error.voice.server.invalidAnswer": "لم يرسل {host} ردًا متوافقًا مع OpenAI.",
  "error.voice.server.invalidAudio": "أرسل {host} صوتًا لا يمكن لـ OpenBot تشغيله. استخدم خادمًا يرسل WAV.",
  "error.voice.server.tooLarge": "الرد من {host} كبير جدًا.",
  "error.voice.server.modelUnsupported":
    "لا يستطيع {host} التفريغ النصي باستخدام {model}. في الإعدادات ← الصوت، اختر نموذج إملاء آخر لخادم الصوت.",
} as const satisfies PartialTranslation<typeof source>;
