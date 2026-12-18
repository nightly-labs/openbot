import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/messaging";

export const messages = {
  "status.messaging.working": "جارٍ العمل على ذلك…",
  "status.messaging.queued": "في الانتظار حتى ينتهي طلب سابق. ستصل الإجابة هنا.",
  "status.messaging.busy": "هناك طلبات كثيرة جدًا في الانتظار. أعد المحاولة لاحقًا.",
  "status.messaging.requestRefused":
    "لم تصل رسالة من {name} إلى الوكيل لأن طلبات كثيرة جدًا كانت في الانتظار. أرسلها مرة أخرى عندما يصبح الوكيل متاحًا.",
  "status.messaging.failed": "تعذّر على OpenBot إنهاء هذا الطلب. التفاصيل لدى مضيف OpenBot.",
  "status.messaging.stalled": "لم يُظهر الوكيل أي تقدّم لمدة طويلة، لذا أنهى OpenBot هذا الطلب. أرسل الرسالة مرة أخرى.",
  "status.messaging.noAnswer": "انتهى OpenBot دون إجابة مكتوبة.",
  "status.messaging.answerNotPosted":
    "أنهى الوكيل عمله، لكن OpenBot لم يتمكن من التأكد من نشر الإجابة هنا. إذا لم ترها، أرسل رسالتك مرة أخرى.",
  "status.messaging.answerNotConfirmed":
    "لم يتمكن OpenBot من التأكد من نشر هذه الإجابة، لذا قد لا يكون الشخص قد استلمها.",
  "status.messaging.noAgent": "لا يوجد وكيل يستطيع الإجابة هنا بعد. أضف Slack Orchestrator في OpenBot.",
  "status.messaging.delegated": "يعمل زميل على ذلك. ستصل الإجابة هنا.",
  "status.messaging.delegatedBehindOtherWork": "سيبدأ زميل العمل على ذلك بعد إنهاء عمله الحالي. ستصل الإجابة هنا.",
  "status.messaging.delegatedTo": "يعمل زميل العمل {agent} على ذلك. ستصل الإجابة هنا.",
  "status.messaging.delegatedToBusy": "سيبدأ زميل العمل {agent} العمل على ذلك بعد إنهاء عمله الحالي. ستصل الإجابة هنا.",
  "status.messaging.stopped": "تم الإيقاف.",
  "status.messaging.stop": "إيقاف",
  "status.messaging.approvalTitle": "يطلب OpenBot الموافقة للمتابعة.",
  "status.messaging.approvalTitleTeammate": "يطلب الزميل {agent} الموافقة للمتابعة.",
  "status.messaging.approvalCommand": "تشغيل أمر",
  "status.messaging.approvalFileChange": "تغيير الملفات",
  "status.messaging.approvalPermissions": "الحصول على أذونات إضافية",
  "status.messaging.approve": "موافقة",
  "status.messaging.deny": "رفض",
  "status.messaging.approvedBy": "وافق عليه {user}.",
  "status.messaging.deniedBy": "رفضه {user}.",
  "status.messaging.answeredOnHost": "تمت الإجابة على مضيف OpenBot.",
  "status.messaging.requestInactive": "لم يعد هذا الطلب نشطًا.",
  "status.messaging.onlyRequester": "لا يستطيع فعل ذلك إلا {user}. يستطيع مضيف OpenBot أيضًا الإجابة.",
  "status.messaging.hostOnly": "لا يستطيع الإجابة على هذا الطلب إلا مضيف OpenBot.",
  "status.messaging.filesSkipped": "لم تُرسَل بعض الملفات: {names}.",
  "status.messaging.orchestratorName": "Slack Orchestrator",
  "status.messaging.orchestratorTitle": "يجيب في Slack ويسأل الفريق",
  "status.messaging.discordNoAgent": "لا يوجد وكيل يستطيع الإجابة هنا بعد. أضف Discord Orchestrator في OpenBot.",
  "status.messaging.discordOrchestratorName": "Discord Orchestrator",
  "status.messaging.discordOrchestratorTitle": "يجيب في Discord ويسأل الفريق",
  "status.messaging.integrationsSection": "التكاملات",
  "status.messaging.signInReceived": "استلم OpenBot تثبيت Slack. يمكنك إغلاق علامة التبويب هذه.",
  "status.messaging.signInUnknown": "لم يبدأ OpenBot تثبيت Slack هذا. ابدأه مرة أخرى في OpenBot.",
  "status.messaging.telegramNoAgent":
    "لا يوجد وكيل يستطيع الإجابة هنا بعد. في OpenBot، افتح المتجر > التطبيقات > Telegram وانقر على إضافة وكيل.",
  "status.messaging.telegramLinked": "OpenBot متصل بهذه الدردشة. اذكر {bot} أو ردّ على رسالة من OpenBot لسؤال الوكلاء.",
  "status.messaging.telegramNotLinked":
    "OpenBot غير متصل بهذه الدردشة. لربطه، افتح تطبيق OpenBot وانتقل إلى المتجر ← التطبيقات ← Telegram، ثم اختر «إضافة إلى مجموعة» أو «فتح دردشة مباشرة».",
  "status.messaging.telegramLinkTaken":
    "حساب OpenBot آخر متصل بهذه الدردشة. لربطها بحسابك في OpenBot، اقطع الاتصال أولًا في الحساب الآخر: المتجر ← التطبيقات ← Telegram ← «قطع الاتصال».",
  "status.messaging.telegramLinkLimit":
    "وصل خادم OpenBot هذا إلى الحد الأقصى لدردشات Telegram. لربط هذه الدردشة، اقطع الاتصال بدردشة أخرى في OpenBot: المتجر ← التطبيقات ← Telegram.",
  "status.messaging.telegramLinkExpired":
    "انتهت صلاحية هذا الرابط أو سبق استخدامه. في OpenBot، انتقل إلى المتجر ← التطبيقات ← Telegram واختر «فتح دردشة مباشرة» أو «إضافة إلى مجموعة» مرة أخرى.",
  "status.messaging.telegramLinkFailed":
    "تعذّر على OpenBot ربط هذه الدردشة. انتظر بضع دقائق، ثم في OpenBot انتقل إلى المتجر ← التطبيقات ← Telegram واختر «إضافة إلى مجموعة» أو «فتح دردشة مباشرة» مرة أخرى.",
  "status.messaging.telegramLinkRefusedGroup":
    "تعذّر على OpenBot ربط هذه المجموعة. الأسباب المحتملة: انتهت صلاحية الرابط، أو وصل خادم OpenBot إلى الحد الأقصى للدردشات، أو أن حساب OpenBot آخر متصل بهذه المجموعة. في OpenBot، انتقل إلى المتجر ← التطبيقات ← Telegram واختر «إضافة إلى مجموعة» مرة أخرى.",
  "status.messaging.telegramOrchestratorName": "Telegram Orchestrator",
  "status.messaging.telegramOrchestratorTitle": "يجيب في Telegram ويسأل الفريق",
  "status.messaging.whatsappNoAgent": "لا يوجد وكيل يستطيع الإجابة هنا بعد. أضف WhatsApp Orchestrator في OpenBot.",
  "status.messaging.whatsappApprovalMenu": "أرسل 1 للموافقة أو 2 للرفض.",
  "status.messaging.whatsappStopMenu": "أرسل stop للإيقاف.",
  "status.messaging.whatsappPairingCode":
    "يجيب هذا الرقم عن الأشخاص الذين سمح لهم مالكه فقط. أعطِ المالك هذا الرمز: {code}",
  "status.messaging.whatsappPairingApproved": "يمكنك الآن إرسال الطلبات إلى هذا الرقم.",
  "status.messaging.whatsappOwnChat": "مراسلة نفسك",
  "status.messaging.whatsappWelcomeOwn":
    "👋 *OpenBot متصل*\n\nاكتب هنا لتسأل وكلاءك. يجيب WhatsApp Orchestrator، أو يسند العمل إلى الوكيل المناسب.\n\nأرسل *stop* لإيقاف طلب.",
  "status.messaging.whatsappWelcomeDedicated":
    "👋 *OpenBot متصل*\n\nيستطيع الأشخاص الذين تسمح لهم في OpenBot الكتابة الآن إلى هذا الرقم. يحصل الشخص الجديد على رمز: وافق عليه في OpenBot ضمن الطلبات.\n\nأرسل *stop* لإيقاف طلب.",
  "status.messaging.whatsappOtherOpenBot":
    "يوجد OpenBot آخر مرتبط برقم واتساب هذا، لذلك قد تصلك إجابتان. لإصلاح ذلك، افتح الأجهزة المرتبطة في واتساب على هاتفك وسجّل الخروج من OpenBot الذي لا تستخدمه.",
  "status.messaging.whatsappPaused":
    "توقّف OpenBot عن الرد هنا لمدة 10 دقائق: وصلت رسائل كثيرة جدًا في وقت قصير. إذا كان OpenBot آخر مرتبطًا بهذا الرقم، فافتح الأجهزة المرتبطة في واتساب على هاتفك وسجّل الخروج من OpenBot الذي لا تستخدمه.",
  "status.messaging.whatsappNotDelivered": "لم يقبل واتساب هذه الإجابة، لذلك لم يستلمها الشخص.",
  "status.messaging.whatsappPartlyDelivered": "لم يقبل واتساب هذه الإجابة كاملة، لذلك استلم الشخص جزءًا منها فقط.",
  "status.messaging.whatsappOrchestratorName": "WhatsApp Orchestrator",
  "status.messaging.whatsappOrchestratorTitle": "يجيب في WhatsApp ويسأل الفريق",
} as const satisfies PartialTranslation<typeof source>;
