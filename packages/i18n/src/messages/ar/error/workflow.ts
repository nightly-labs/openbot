import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/workflow";

export const messages = {
  "error.workflow.missing": "لم يعد سير العمل هذا موجودًا.",
  "error.workflow.versionMissing": "لم يعد هذا الإصدار من سير العمل موجودًا.",
  "error.workflow.annotation": "لا يمكن أن تكون للنصوص والملاحظات والأشكال اتصالات.",
  "error.workflow.port": "لا يمكن للخطوة أن تأخذ هذا النوع من المدخلات.",
  "error.workflow.unknownValue": "لا يعرف OpenBot هذا أحد إعدادات خطوة. حدّث OpenBot، ثم أعد المحاولة.",
  "error.workflow.branch": "الشرط وحده يمكن أن تكون له اتصالات «نعم» و«لا».",
  "error.workflow.conditionBranch": "يجب أن يكون كل اتصال من شرط «نعم» أو «لا».",
  "error.workflow.duplicateEdge": "لهاتين الخطوتين هذا الاتصال بالفعل.",
  "error.workflow.serverTooOld": "لا يدعم هذا الخادم مسارات العمل. حدّث OpenBot على الحاسوب الذي يشغّله.",
  "error.workflow.newerSteps": "يحتوي سير العمل هذا على خطوات من إصدار أحدث من OpenBot. حدّث OpenBot لتغييره.",
  "error.workflow.nodeUnsupported": "لا يستطيع هذا الإصدار من OpenBot تشغيل خطوات الصور والملفات والرسائل بعد.",
  "error.workflow.approvalAlone": "لا يمكن تشغيل خطوة الموافقة وحدها. شغّل سير العمل، أو شغّله من هذه الخطوة.",
  "error.workflow.interrupted": "توقف OpenBot أثناء تشغيل هذه الخطوة. شغّلها مرة أخرى.",
  "error.workflow.agentMissing": "اختر وكيلًا لهذه الخطوة.",
  "error.workflow.handoffFailed": "تعذّر على OpenBot إرسال هذه الخطوة إلى وكيلها.",
  "error.workflow.agentStepEnded": "أُزيلت رسالة الوكيل لهذه الخطوة قبل أن يجيب.",
  "error.workflow.agentStepStopped": "توقّف الوكيل قبل أن يجيب عن هذه الخطوة. شغّل الخطوة مرة أخرى.",
  "error.workflow.conditionUnclear": "لم يجب النموذج بـ «نعم» أو «لا».",
  "error.workflow.answerInvalid": "لم تتضمن الإجابة الحقول التي تطلبها هذه الخطوة: {fields}. شغّل الخطوة مرة أخرى.",
  "error.workflow.answerSetup":
    "توجد مشكلة في حقول الإجابة لسير العمل هذا هنا: {fields}. صحّح سير العمل، ثم شغّل الخطوة مرة أخرى.",
  "error.workflow.answerSourceEnded":
    "لا توجد قيمة لهذه الحقول لأن الخطوة التي تعطيها لم تكتمل: {fields}. شغّل تلك الخطوة مرة أخرى أولًا.",
  "error.workflow.runInputInvalid":
    "مدخلات التشغيل لا تطابق حقول الإجابة للمشغّل: {fields}. أرسل كائن JSON واحدًا بهذه الحقول.",
  "error.workflow.sourceNotDone": "فشلت خطوة سابقة أو توقفت في آخر مرة تم تشغيلها. شغّل تلك الخطوة مرة أخرى أولًا.",
  "error.workflow.checkInvalid": "شرط التحقق في هذه الخطوة غير صالح. صحّحه ثم شغّل الخطوة مرة أخرى.",
  "error.workflow.modelFailed": "تعذّر على النموذج الإجابة. شغّل الخطوة مرة أخرى.",
  "error.workflow.modelTimedOut":
    "لم يُجب النموذج في الوقت المحدد. اختر جهدًا أقل أو نموذجًا أسرع لهذه الخطوة، ثم شغّلها مرة أخرى.",
  "error.workflow.modelToolUse":
    "حاول النموذج استخدام أداة، لكن هذه الخطوة لا تجيب إلا بنص. شغّل الخطوة مرة أخرى، أو اختر نموذجًا آخر لها.",
  "error.workflow.modelImageUnsupported":
    "لا يستطيع نموذج هذه الخطوة قراءة الصور. اختر نموذجًا يستطيع ذلك، أو أزل اتصال الصورة.",
  "error.workflow.modelImageType": "يمكن لخطوة النموذج قراءة صور PNG وJPEG وGIF وWebP فقط. صِل صورة من أحد هذه الأنواع.",
  "error.workflow.modelUnavailable": "نموذج هذه الخطوة غير متاح. اختر نموذجًا آخر لهذه الخطوة.",
  "error.workflow.providerBusy": "المزوّد مشغول. انتظر بضع دقائق، ثم شغّل الخطوة مرة أخرى.",
  "error.workflow.providerOffline":
    "تعذّر على OpenBot الوصول إلى المزوّد. تحقّق من الاتصال بالإنترنت، ثم شغّل الخطوة مرة أخرى.",
  "error.workflow.providerBilling":
    "لا يوجد رصيد في الحساب، أو أن خطته لا تشمل هذا النموذج. تحقّق من الخطة، أو اختر نموذجًا آخر.",
  "error.workflow.modelRefused": "لا يسمح المزوّد بهذا النموذج لهذا الحساب. اختر نموذجًا آخر.",
  "error.workflow.modelRefusedReason": 'اختر نموذجًا آخر. لا يسمح المزوّد بهذا النموذج لهذا الحساب: "{reason}"',
  "error.workflow.contentBlocked": "حظر المزوّد المُدخل. غيّر المُدخل أو الطلب، ثم شغّل الخطوة مرة أخرى.",
  "error.workflow.inputTooLong": "المُدخل طويل جدًا على هذا النموذج. اجعله أقصر، أو اختر نموذجًا آخر.",
  "error.workflow.requestRefused": "لم يقبل المزوّد هذه الخطوة. اختر نموذجًا آخر.",
  "error.workflow.requestRefusedReason": 'اختر نموذجًا آخر. لم يقبل المزوّد هذه الخطوة: "{reason}"',
  "error.workflow.providerRefused": 'اختر نموذجًا آخر، أو شغّل الخطوة مرة أخرى. قال المزوّد: "{reason}"',
  "error.workflow.modelBusy": "يجري تنفيذ طلب نموذج آخر. شغّل الخطوة مرة أخرى بعد قليل.",
  "error.workflow.mediaFailed": "تعذّر على النموذج إنشاء الصورة أو الفيديو. شغّل الخطوة مرة أخرى.",
  "error.workflow.mediaNotMade": "لم يُنشئ النموذج الصورة أو الفيديو. قال: {answer}",
  "error.workflow.pictureMissing": "الصورة لم تعد على الخادم. أرسلها مرة أخرى.",
  "error.workflow.pictureType": "استخدم صورة بتنسيق PNG أو JPEG أو WebP.",
  "error.workflow.assetType":
    "استخدم صورة PNG أو JPEG أو WebP، أو فيديو MP4 أو MOV، أو ملف صوت MP3 أو M4A أو WAV أو AAC أو OGG أو FLAC.",
  "error.workflow.mediaInputMissing": "صورة من خطوة سابقة غير متاحة. شغّل تلك الخطوة مرة أخرى.",
  "error.workflow.mediaEmptyRequest": "اكتب وصفًا، أو شغّل الخطوات التي قبل هذه الخطوة حتى يصل نص أو صورة.",
  "error.workflow.mediaInputNotImage": "تقبل هذه الخطوة الصور فقط، لا مقاطع الفيديو. أزل الاتصال من الفيديو.",
  "error.workflow.mediaInputNotClip": "يقبل هذا الإدخال مقاطع الفيديو والملفات الصوتية فقط. أزل الاتصال من الملف.",
  "error.workflow.stepMissing": "لم تعد هذه الخطوة موجودة.",
  "error.workflow.nodeMissing": "هذه الخطوة ليست في سير العمل.",
  "error.workflow.runMissing": "لم يعد هذا التشغيل موجودًا.",
  "error.workflow.queuedMissing": "لم يعد هذا الحدث المنتظر موجودًا.",
  "error.workflow.githubItemBusy":
    "لا يزال تشغيل لهذه المشكلة أو طلب السحب مفتوحًا. يبدأ هذا الحدث عندما ينتهي ذلك التشغيل.",
  "error.workflow.notRetryable": "لا يمكن إعادة تشغيل إلا خطوة أخفقت أو توقفت.",
  "error.workflow.noDecision": "لا تنتظر هذه الخطوة قرارًا.",
  "error.workflow.outputPlaceMissing": "اختر مكان مراسلة لهذا المُخرَج.",
  "error.workflow.outputChannelMissing": "اختر قناة لهذا المُخرَج.",
  "error.workflow.outputChannelFailed": "لم يتمكن OpenBot من نشر النتيجة في القناة. شغّل الخطوة مرة أخرى.",
  "error.workflow.discordNoMessage":
    "يعمل هذا المُخرَج على رسالة Discord التي بدأت التشغيل. ابدأ التشغيل من إشارة في Discord، أو اختر «النشر في القناة».",
  "error.workflow.slackNoMessage":
    "يعمل هذا المُخرَج على رسالة Slack التي بدأت التشغيل. ابدأ التشغيل من إشارة في Slack، أو اختر «النشر في القناة».",
  "error.workflow.telegramNoMessage":
    "يعمل هذا المُخرَج على رسالة Telegram التي بدأت التشغيل. ابدأ التشغيل من إشارة في Telegram، أو اختر «نشر في الدردشة».",
  "error.workflow.emailNoMessage":
    "يرد هذا المُخرَج على الرسالة التي بدأت التشغيل. ابدأ التشغيل من رسالة جديدة في صندوق البريد هذا، أو اختر «بريد جديد».",
  "error.workflow.emailNoRecipient": "أضف عنوانًا في «إلى».",
  "error.workflow.emailNoSubject": "أضف موضوعًا للرسالة.",
  "error.workflow.emailMailboxGone": "صندوق البريد لهذا المُخرَج محذوف. اختر صندوق بريد مرة أخرى.",
  "error.workflow.emailOff":
    "لا يستطيع OpenBot الاتصال بصندوق البريد الآن. تحقّق من صندوق البريد في «البريد»، ثم أعد المحاولة.",
  "error.workflow.emailRefused": "رفض خادم البريد الرسالة. تحقّق من العناوين وحجم الرسالة.",
  "error.workflow.emailUncertain": "توقفت الرسالة في الطريق. ربما أُرسلت. تحقّق من مجلد «المرسلة» قبل أن تعيد المحاولة.",
  "error.workflow.emailDisabled":
    "البريد الإلكتروني متوقف على هذا الخادم. يمكن للمالك أو المسؤول تشغيله في إعدادات الخادم.",
  "error.workflow.outputConnectionOff": "اتصال المراسلة لهذا المُخرَج متوقف أو محذوف. اختر مكانًا مرة أخرى.",
  "error.workflow.outputNotRunning": "اتصال المراسلة لا يعمل الآن. أعد المحاولة عندما يعمل.",
  "error.workflow.outputRefused": "رفض المكان المنشور. تأكد من أن OpenBot يستطيع النشر هناك.",
  "error.workflow.outputUncertain":
    "توقف المنشور في الطريق. قد يكون جزء منه في المكان. تحقق هناك قبل أن تعيد المحاولة.",
  "error.workflow.tooLarge": "سير العمل هذا أكبر من أن يُحفَظ. أزل بعض الرسومات أو النصوص الطويلة، ثم أعد المحاولة.",
  "error.workflow.tooLargeToSend": "سير العمل هذا أكبر من أن يُرسَل إلى حاسوب آخر. افتحه على الحاسوب الذي يشغّل الخادم.",
  "error.workflow.webhookMissing": "هذه الخطوة ليست مشغّل webhook. احفظ سير العمل، ثم أعد المحاولة.",
  "error.workflow.githubActionMissing": "اختر ما يفعله هذا المُخرَج على GitHub.",
  "error.workflow.githubRepositoryMissing": "اختر مستودعًا لهذا المُخرَج.",
  "error.workflow.githubItemMissing":
    "ليس لهذا المُخرَج مشكلة (issue) أو طلب سحب. ابدأ التشغيل من حدث GitHub، أو ضع الرقم في مدخلاته.",
  "error.workflow.githubPullRequestOnly": "يعمل هذا الإجراء على طلبات السحب فقط.",
  "error.workflow.githubTextMissing": "ليس لهذا المُخرَج نص لإرساله. اربط خطوة تكتبه.",
  "error.workflow.githubEventText": "لا يستطيع هذا المُخرَج إرسال الحدث الخام للمشغّل. ضع وكيلًا بين المشغّل وهذا المُخرَج.",
  "error.workflow.githubChoiceMissing": "اختر التسميات أو الشخص لهذا المُخرَج.",
  "error.workflow.githubChoseNothing": "لم يختر النموذج أي تسمية أو شخص من هذا المستودع.",
  "error.workflow.githubNotConnected": "اربط GitHub على الحاسوب الذي يشغّل سير العمل هذا.",
  "error.workflow.githubNoAccess":
    "لا يستطيع تطبيق OpenBot على GitHub رؤية هذا المستودع أو العنصر. افتح GitHub وامنحه الوصول.",
  "error.workflow.githubNoWrite": "لا يستطيع تطبيق OpenBot على GitHub تغيير هذا المستودع. افتح GitHub وامنحه الوصول.",
  "error.workflow.githubLocked": "هذه المحادثة مقفلة على GitHub.",
  "error.workflow.githubRefused": "رفض GitHub التغيير: {detail}",
  "error.workflow.githubUnreachable": "تعذّر على OpenBot الوصول إلى GitHub. شغّل الخطوة مرة أخرى.",
  "error.workflow.githubUncertain":
    "توقف التغيير في الطريق. قد يكون على GitHub. تحقق هناك قبل أن تشغّل الخطوة مرة أخرى.",
  "error.workflow.githubNoEvent": "لا توجد على GitHub مشكلة أو طلب سحب يبدأ عليه هذا المشغّل.",
  "error.workflow.sunraSignIn": "سجّل الدخول إلى Sunra في التطبيقات لاستخدام نماذج Sunra.",
  "error.workflow.sunraNoCredits":
    "لا يحتوي حسابك في Sunra على أرصدة كافية. أضف أرصدة من sunra.ai/pricing، ثم شغّل الخطوة مرة أخرى.",
  "error.workflow.sunraNeedsPlan":
    "يحتاج نموذج Sunra هذا إلى خطة Sunra. اختر خطة من sunra.ai/pricing أو اختر نموذجًا آخر.",
  "error.workflow.sunraTeamInputs":
    "يستخدم Sunra صور الإدخال مع الحساب الشخصي فقط. اختر حسابك الشخصي في Sunra أو أزل اتصالات الصور.",
  "error.workflow.sunraFailed": "تعذّر على Sunra إنشاء الملف: {reason}",
  "error.workflow.sunraTimeout":
    "لم يُنهِ Sunra الملف في الوقت المحدد. راجع مشروع OpenBot على sunra.ai قبل تشغيل الخطوة مرة أخرى.",
  "error.workflow.higgsfieldSignIn": "سجّل الدخول إلى Higgsfield في «التطبيقات» لاستخدام نماذج Higgsfield.",
  "error.workflow.higgsfieldNoCredits":
    "لا يحتوي حسابك في Higgsfield على أرصدة كافية. أضف أرصدة من higgsfield.ai/pricing، ثم شغّل الخطوة مرة أخرى.",
  "error.workflow.higgsfieldNeedsPlan":
    "يحتاج نموذج Higgsfield هذا إلى خطة Higgsfield. اختر خطة من higgsfield.ai/pricing، أو اختر نموذجًا آخر.",
  "error.workflow.higgsfieldBlocked":
    "لم ينشئ Higgsfield الملف لأن فحص المحتوى أوقفه. غيّر الموجّه أو صور الإدخال، ثم شغّل الخطوة مرة أخرى.",
  "error.workflow.higgsfieldFramesWithReferences":
    "لا يمكن لنموذج Higgsfield هذا استخدام إطار البداية أو النهاية مع وسائط مرجعية معًا. أزِل الإطارات أو المراجع، ثم شغّل الخطوة مرة أخرى.",
  "error.workflow.higgsfieldFailed": "تعذّر على Higgsfield إنشاء الملف: {reason}",
  "error.workflow.higgsfieldTimeout":
    "لم ينهِ Higgsfield الملف في الوقت المحدد. راجع سجلّك على higgsfield.ai قبل أن تشغّل الخطوة مرة أخرى.",
} as const satisfies PartialTranslation<typeof source>;
