import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/backend";

export const messages = {
  "error.backend.eventsUnavailable": "الأحداث غير متاحة على هذا المضيف.",
  "error.backend.databaseIntegrity": "فشلت قاعدة بيانات OpenBot في فحص السلامة.",
  "error.backend.creditsHoldAdminOnly": "يمكن لمالك هذا الخادم أو مسؤوله فقط السماح للوكلاء باستخدام الأرصدة.",
  "error.backend.creditsHoldShort": "لا توجد أرصدة كافية بعد.",
  "error.backend.creditsHoldAgentsOff":
    "لا يمكن للوكلاء على هذا الخادم استخدام الأرصدة. اطلب من مالك الخادم أو مسؤوله تشغيل ذلك.",
  "error.backend.webhookRouteLimit": "يمكن أن يحتوي المضيف على {limit} مهام دورية webhook كحد أقصى.",
  "error.backend.webhookSettingsInvalid": "تحقق من إعدادات webhook وحاول مرة أخرى.",
  "error.backend.webhookSenderSecretInvalid":
    "الصق سر التوقيع الكامل من المُرسِل. يحتوي على 16 إلى 1024 حرفًا بدون مسافات.",
  "error.backend.webhookRouteUnavailable": "مسار webhook العام غير جاهز. تحقق من اتصال المضيف وحاول مرة أخرى.",
  "error.backend.webhookTestUnavailable":
    "لا يمكن للمضيف استقبال الحدث التجريبي الآن. تأكد من تسجيل الدخول، ثم حاول مرة أخرى.",
  "error.backend.webhookTestFailed": "لم يصل الحدث التجريبي إلى المهمة الدورية. حاول مرة أخرى.",
  "error.backend.browserViewRemoteOnly": "العرض المباشر للمتصفح مخصص للمضيف البعيد فقط.",
  "error.backend.browserViewUnsupported": "لا يدعم هذا المضيف البعيد العرض المباشر للمتصفح.",
  "error.backend.browserViewLimit": "يوجد عدد كبير جدًا من عروض المتصفح المفتوحة على هذا المضيف.",
  "error.backend.browserViewEnded": "انتهى العرض المباشر لهذه الصفحة.",
  "error.backend.browserViewFailed": "فشل العرض المباشر لهذه الصفحة.",
  "error.backend.windowTemporarilyUnavailable": "نافذة OpenBot غير متاحة مؤقتًا.",
  "error.backend.windowUnavailable": "نافذة OpenBot غير متاحة.",
  "error.backend.sunshineApiHttp": "فشل Sunshine API برمز HTTP {status}.",
  "error.backend.sunshinePortsUnavailable": "تعذّر حجز مجموعة منافذ Sunshine حرة لسطح المكتب البعيد.",
  "error.backend.moonlightPortsUnavailable": "تعذّر حجز نطاق منافذ Moonlight WebRTC حر لسطح المكتب البعيد.",
  "error.backend.iceServerNoPort": "لم يحصل خادم ICE لسطح المكتب البعيد على منفذ.",
  "error.backend.remoteDesktopStoppedWhileStarting": "تم إيقاف بيئة تشغيل سطح المكتب البعيد أثناء بدئها.",
  "error.backend.sunshineNotStarted": "لم يبدأ Sunshine على مجموعة منافذ محجوزة.",
  "error.backend.moonlightNoHost": "لا يوجد لدى Moonlight مضيف محلي مقترن.",
  "error.backend.sunshineNoDesktop": "لم ينشر Sunshine تطبيق Desktop.",
  "error.backend.sunshineAmbiguousPairing": "أعاد Sunshine طلبات اقتران محلية غامضة.",
  "error.backend.sunshineNoPairingRequest": "لم يستلم Sunshine طلب الاقتران المحلي المتوقع.",
  "error.backend.moonlightPairingHttp": "فشل اقتران Moonlight برمز HTTP {status}.",
  "error.backend.moonlightRejectedPairing": "رفض Moonlight الاقتران مع Sunshine.",
  "error.backend.moonlightNoPin": "لم يُرجع Moonlight رمز PIN للاقتران.",
  "error.backend.moonlightPairingIncomplete": "لم يكتمل اقتران Moonlight.",
  "error.backend.moonlightWebNotEmbedded": "Moonlight Web ليس إصدارًا مضمّنًا في OpenBot.",
  "error.backend.moonlightEmptyResponse": "أعاد Moonlight استجابة فارغة.",
  "error.backend.remoteDesktopTimeout": "انتهت مهلة طلب سطح المكتب البعيد.",
  "error.backend.moonlightApiHttp": "فشل Moonlight API برمز HTTP {status}.",
  "error.backend.sunshineExited": "خرج Sunshine قبل أن يصبح HTTPS API الخاص به على المنفذ {port} جاهزًا.",
  "error.backend.sunshineNoAnswer": "لم يُجب Sunshine.",
  "error.backend.sunshineTlsUnexpected": "أعاد Sunshine شهادة TLS غير متوقعة.",
  "error.backend.moonlightWebExited": "خرج Moonlight Web قبل أن يصبح {url} جاهزًا.",
  "error.backend.moonlightWebNotReady": "لم يصبح Moonlight Web جاهزًا.",
  "error.backend.channelDeleteUnsupported": "لا يدعم هذا الخادم حذف القنوات.",
  "error.backend.browserNavigateUnsupported":
    "لا يدعم هذا المضيف البعيد التنقل عبر شريط العنوان في علامة تبويب موجودة.",
  "error.backend.browserUserControlBusy": "علامة تبويب المتصفح هذه تنتظر سرًا. أجب عن طلب السر أولًا.",
  "error.backend.browserTeachBusy": "يتحكم شخص آخر في علامة تبويب المتصفح هذه. حاول مرة أخرى عندما ينتهي.",
  "error.backend.browserTeachUnavailable": "لا يوجد لعلامة تبويب المتصفح هذه وكيل يمكنه تعلّم مهمة.",
  "error.backend.browserTeachUnsupported": "لا يدعم هذا المضيف البعيد تسجيل مهمة.",
  "error.backend.browserUserControlUnsupported": "لا يدعم هذا المضيف البعيد التحكم في علامة تبويب المتصفح.",
  "error.backend.browserSignInUnsupported": "لا يمكن لهذا المضيف البعيد استقبال تسجيل دخول من هذا الحاسوب.",
  "error.backend.browserSignInOpenFailed": "تعذّر على OpenBot فتح نافذة تسجيل الدخول.",
  "error.backend.browserSignInLoadFailed":
    "تعذّر على OpenBot تحميل الصفحة في نافذة تسجيل الدخول. تحقّق من الاتصال بالإنترنت، ثم افتح نافذة تسجيل الدخول مرة أخرى.",
  "error.backend.browserSignInReadFailed": "تعذّر على OpenBot قراءة تسجيل الدخول من النافذة.",
  "error.backend.browserSignInSitePrompt":
    "يطلب هذا الموقع اسم المستخدم وكلمة المرور الخاصين به. لا يستطيع OpenBot إرسال هذا النوع من تسجيل الدخول من هذا الكمبيوتر.",
  "error.backend.browserStopUnsupported": "لا يمكن لهذا المضيف البعيد إيقاف تحميل الصفحة.",
  "error.backend.browserLocationFailed": "تعذر تعيين الموقع للصفحة.",
  "error.backend.browserPermissionsUnsupported": "لا يمكن لهذا المضيف البعيد الرد على طلبات الموقع.",
  "error.backend.browserLocationRequired": "أرسل موقع الجهاز للسماح بالطلب.",
  "error.backend.browserHttpSignInInactive": "لم يعد هذا الموقع يطلب تسجيل الدخول. أعد تحميل الصفحة للمحاولة مرة أخرى.",
  "error.backend.browserHttpSignInUnsupported": "لا يمكن لهذا المضيف البعيد استقبال تسجيل دخول إلى موقع.",
  "error.backend.browserElementNotesUnavailable":
    "الملاحظات على عناصر الصفحة غير متاحة في علامة التبويب هذه أو على هذا المضيف.",
  "error.backend.sharedDataLocalOnly": "تتم إدارة البيانات المشتركة على الحاسوب الذي يشغّل هؤلاء الوكلاء.",
  "error.backend.browserUrlProtocol": "يُسمح فقط بعناوين URL من نوع HTTP(S) في المتصفح.",
  "error.backend.sunshineNotReady": "لم يصبح Sunshine جاهزًا.",
  "error.backend.sunshineNotReadyReason": "لم يصبح Sunshine جاهزًا. {reason}",
  "error.backend.channelLeadModelUnavailable": "نموذج الوكيل الرئيسي للقناة غير متاح.",
  "error.backend.contextCompactionIneffective":
    "لا يؤدي الضغط إلى تصغير هذه الدردشة: بعد عمليتي ضغط لا تزال تستخدم {percent}% من نافذة سياق النموذج، لذا يتوقف OpenBot عن ضغطها. تستخدم الأدوات والتعليمات معظم النافذة. أوقف خوادم MCP أو التحكم في الحاسوب التي لا يحتاج إليها هذا الوكيل، أو اختر نموذجًا بنافذة أكبر. ثم ابدأ دردشة جديدة.",
  "error.backend.contextCompactionStopped":
    'فشلت عمليتا ضغط متتاليتان لهذه الدردشة، لذا يتوقف OpenBot عن ضغطها تلقائيًا. كل محاولة ترسل الدردشة كاملة إلى النموذج وتستهلك من حد خطتك. اختر "الضغط الآن" للمحاولة مرة أخرى، أو ابدأ دردشة جديدة.',
  "error.backend.contextCompactionRetrying":
    "تعذّر على المزوّد ضغط هذه الدردشة وهو يحاول مرة أخرى. تنتظر الرسائل الجديدة في هذه الدردشة حتى ينتهي الضغط. إذا لم ينتهِ قريبًا، يوقفه OpenBot ويرسل رسائلك.",
  "error.backend.contextCompactionFailed":
    "فشل ضغط هذه الدردشة. لم تتغير الدردشة. تُرسل الرسائل المنتظرة إلى الوكيل الآن.",
  "error.backend.contextCompactionTimedOut":
    "استغرق ضغط هذه الدردشة وقتًا طويلًا، لذلك أوقفه OpenBot. لم تتغير الدردشة. تُرسل الرسائل المنتظرة إلى الوكيل الآن.",
  "error.backend.providerModelAtCapacity":
    "النموذج بلغ أقصى سعته. سيحاول المزوّد مرة أخرى خلال بضع دقائق. للمتابعة الآن، أوقف الدور واختر نموذجًا آخر.",
  "error.backend.providerRetrying":
    "فشل المزوّد في هذا الطلب {attempts} مرات ويحاول مرة أخرى. إذا لم يتابع الوكيل، فأوقف الدور.",
  "error.backend.providerRetryingLargeContext":
    "فشل المزوّد في هذا الطلب {attempts} مرات ويحاول مرة أخرى. تستخدم هذه الدردشة {percent}% من نافذة سياق النموذج. إذا لم يتابع الوكيل، فأوقف الدور: سيضغط OpenBot الدردشة قبل الرسالة التالية.",
  "error.backend.sharedDataUnavailable": "البيانات المشتركة غير متاحة.",
  "error.backend.shuttingDown": "يتم إيقاف تشغيل OpenBot.",
  "error.backend.channelUnconfirmedStart": "للقناة بدء تعيين غير مؤكد. تحقق من نتيجته قبل حذفها.",
  "error.backend.channelNotFound": "لم يتم العثور على القناة.",
  "error.backend.channelMemberUnavailable": "أحد أعضاء القناة غير متاح.",
  "error.backend.channelInstructionsTooLong": "اختصر التعليمات إلى 2000 حرف. لا يتم حفظ التعليمات الأطول.",
  "error.backend.channelWaitBeforeNewConversation": "انتظر حتى يتوقف العمل في هذه القناة، ثم ابدأ محادثة جديدة.",
  "error.backend.channelWaitBeforeCompact": "انتظر حتى يتوقف العمل في هذه القناة، ثم اضغطها.",
  "error.backend.channelWaitBeforeDeleteHistory": "انتظر حتى يتوقف العمل في هذه القناة، ثم احذف سجلها.",
  "error.backend.channelCompactUnavailable":
    "لا يمكن لأي عضو في هذه القناة ضغط سياقه الآن. يجب أن يرد العضو في القناة أولًا، وأن يدعم مزوده الضغط.",
  "error.backend.channelCompactNoSession":
    "لا توجد لأعضاء هذه القناة محادثة لضغطها بعد. اضغطها بعد أن يرد عضو في القناة.",
  "error.backend.channelCompactNotSupported":
    "لا يمكن لأي عضو في هذه القناة الضغط عند الطلب. الأعضاء الذين يدعمونه يضغطون سياقهم تلقائيًا عندما يكاد يمتلئ.",
  "error.backend.channelCompactProviderUnavailable":
    "مزوّد أعضاء القناة لا يعمل الآن. حدّث المزوّدين، ثم اضغط سياق القناة مرة أخرى.",
  "error.backend.channelArchived": "استعد هذه القناة قبل إرسال الرسائل أو تغيير المهام.",
  "error.backend.channelArchiveRunning": "أوقف العمل الجاري في هذه القناة، ثم احذفها.",
  "error.backend.channelReferenceUnavailable": "رسالة القناة المشار إليها غير متاحة.",
  "error.backend.channelTaskNotFound": "لم يتم العثور على مهمة القناة.",
  "error.backend.channelTaskComplete": "هذه المهمة مكتملة بالفعل.",
  "error.backend.channelTaskNotStopped": "يمكن إلغاء المهمة المتوقفة أو الفاشلة فقط.",
  "error.backend.channelSelectAgent": "اختر وكيلًا.",
  "error.backend.channelLeadRequired": "اختر وكيلًا رئيسيًا متاحًا للقناة أو عيّن هذه المهمة لعضو.",
  "error.backend.channelRoutingTooLong": "يتجاوز هذا الطلب حد سياق التوجيه. اختر عضوًا أو أرسل طلبًا أقصر.",
  "error.backend.channelTaskMemberRequired": "اختر عضوًا لهذه المهمة.",
  "error.backend.channelTaskStopped": "متوقفة. تابع هذه المهمة أو أعد تعيينها.",
  "error.backend.channelSteerUnconfirmed":
    "لم يؤكد الوكيل أنه استلم رسالتك الجديدة. تحقق من آخر رد له، ثم تابع هذه المهمة أو أعد تعيينها.",
  "error.backend.channelRoutingUnreadable": "تعذّر على الوكيل الرئيسي توجيه هذه الرسالة. أعد تعيينها لعضو.",
  "error.backend.channelRoutingFailed": "فشل التوجيه. اختر عضوًا أو حاول مرة أخرى.",
  "error.backend.channelLeadTimedOut": "لم يُجب الوكيل الرئيسي للقناة في الوقت المحدد. اختر عضوًا أو حاول مرة أخرى.",
  "error.backend.channelLeadFailed": "تعذّر على الوكيل الرئيسي للقناة توجيه هذه الرسالة. اختر عضوًا أو حاول مرة أخرى.",
  "error.backend.channelLeadBusy": "نموذج الوكيل الرئيسي مشغول الآن. حاول مرة أخرى بعد بضع دقائق، أو اختر عضوًا.",
  "error.backend.channelLeadOffline": "فقد نموذج الوكيل الرئيسي الاتصال. حاول مرة أخرى، أو اختر عضوًا.",
  "error.backend.channelLeadSignIn":
    "انتهت صلاحية تسجيل الدخول لدى مزوّد الوكيل الرئيسي. سجّل الدخول مرة أخرى، أو اختر عضوًا.",
  "error.backend.channelLeadModelGone": "نموذج الوكيل الرئيسي غير متاح. اختر نموذجًا آخر للوكيل الرئيسي، أو اختر عضوًا.",
  "error.backend.channelLeadRefused":
    "رفض نموذج الوكيل الرئيسي هذا الطلب. اختر عضوًا، أو اختر نموذجًا آخر للوكيل الرئيسي.",
  "error.backend.channelLeadNotPermitted": "رفض مزوّد الوكيل الرئيسي الوصول لهذا الحساب. تحقّق من الحساب، أو اختر عضوًا.",
  "error.backend.channelLeadBilling":
    "لا يوجد رصيد في حساب الوكيل الرئيسي، أو أن خطته لا تتضمن هذا النموذج. تحقّق من الخطة، أو اختر عضوًا.",
  "error.backend.channelLeadUsageLimit":
    "وصل نموذج الوكيل الرئيسي إلى حد الاستخدام. اختر عضوًا، أو اختر نموذجًا آخر للوكيل الرئيسي.",
  "error.backend.channelLeadBlocked": "حظر مزوّد الوكيل الرئيسي هذا الطلب. غيّر الطلب، أو اختر عضوًا.",
  "error.backend.channelLeadNoAnswer": "لم يُقدّم نموذج الوكيل الرئيسي أي إجابة. حاول مرة أخرى، أو اختر عضوًا.",
  "error.backend.channelLeadProviderError":
    "حدث خطأ لدى مزوّد الوكيل الرئيسي. حاول مرة أخرى بعد بضع دقائق، أو اختر عضوًا.",
  "error.backend.channelLeadStopped": "توقّف نموذج الوكيل الرئيسي قبل أن يُجيب. حاول مرة أخرى، أو اختر عضوًا.",
  "error.backend.channelRequestMemberRequired": "اختر عضوًا لهذا الطلب.",
  "error.backend.channelDeliveryNotCreated": "لم يتم إنشاء تسليم القناة.",
  "error.backend.channelAssignmentStopped": "تم إيقاف تعيين القناة هذا أو استبداله.",
  "error.backend.channelAssigneeUnavailable": "الوكيل المعيّن غير متاح.",
  "error.backend.channelAssigneeRemoved": "تمت إزالة العضو المعيّن.",
  "error.backend.channelAssigneeReassign": "العضو المعيّن غير متاح. أعد تعيين هذه المهمة.",
  "error.backend.channelAssignmentChanged": "تغيّر تعيين القناة هذا.",
  "error.backend.channelMemberRequired": "اختر عضوًا متاحًا في هذه القناة.",
  "error.backend.memoryEssentialBudget":
    "تتجاوز الذكريات الأساسية حد الطلب. اضبط إحدى الذكريات على البحث عند الحاجة، ثم حاول مرة أخرى.",
  "error.backend.memorySelectionConflict": "تغيّرت الذكرى. أعد تحميلها وحاول مرة أخرى.",
  "error.backend.memorySelectionUserControlled": "يتحكم المستخدم في اختيار هذه الذكرى. احتفظ باختيار المستخدم.",
  "error.backend.memorySearchQuery": "أدخل كلمة بحث واحدة أو أكثر، حتى 256 حرفًا.",
  "error.backend.memoryOperationFailed": "فشلت عملية الذاكرة. حاول مرة أخرى.",
  "error.backend.memoryGone": "هذه الذكرى لم تعد موجودة.",
  "error.backend.routineGone": "هذه المهمة الدورية لم تعد موجودة.",
  "error.backend.routineCheckScriptInvalid": "يجب أن يكون نص الفحص اسم ملف في مجلد السكربتات الخاص بالوكيل.",
  "error.backend.routineRunGone": "تشغيل المهمة الدورية هذا لم يعد موجودًا.",
  "error.backend.routineRunFailedNoReason":
    "توقف التشغيل بسبب خطأ، لكن لم يصل معه أي سبب. افتح التشغيل لترى ما فعله الوكيل.",
  "error.backend.turnNotStarted": "لم يبدأ المزوّد هذا الدور.",
  "error.backend.turnStartUnconfirmed":
    "لم يؤكد {provider} في الوقت المحدد أنه بدأ هذه الرسالة. لا يرسلها OpenBot مرة أخرى، حتى لا يتكرر العمل. ينتظر OpenBot حتى 5 دقائق ليبدأ الوكيل.",
  "error.backend.turnStartAbandoned": "لم يبدأ الوكيل هذه الرسالة خلال 5 دقائق. أرسل الرسالة مرة أخرى.",
  "error.backend.routineResultConnectionOff": "اتصال المراسلة هذا متوقف أو تمت إزالته. اختر مكانًا آخر.",
  "error.backend.routineResultNoDelivery": "لا توجد لهذا التشغيل إجابة لإرسالها مرة أخرى.",
  "error.backend.channelMemoryLimit": "يمكن أن تحتوي القناة على {limit} ذكريات كحد أقصى.",
  "error.backend.channelRoutineLimit": "يمكن أن تحتوي القناة على {limit} مهام دورية كحد أقصى.",
  "error.backend.agentRoutineLimit": "يمكن أن يكون للوكيل {limit} مهام دورية كحد أقصى.",
  "error.backend.agentMemoryLimit": "يمكن أن يكون للوكيل {limit} ذكريات كحد أقصى.",
  "error.backend.agentMemoryLimitReached":
    "لديك {saved} من {limit} ذكريات. لإفساح المجال، حدّث ذكرى واحدة بواسطة memoryId بالنص المدمج لذكريين مرتبطتين، ثم انسَ الأخرى، أو انسَ ذكرى لم تعد صحيحة. ثم حاول مرة أخرى.",
  "error.backend.agentMemoryArchivesLeastUsed":
    "لديك {saved} من {limit} ذكريات. عند حفظ هذه الذكرى، تنتقل الذكرى الأقل استخدامًا مؤخرًا إلى الأرشيف. تعثر search_memories أيضًا على الذكريات المؤرشفة وتستعيدها.",
  "error.backend.agentMemoryArchiveFull":
    "لدى هذا الوكيل {limit} ذكريات، ولا يمكن نقل أي منها إلى الأرشيف. احذف ذكرى أو أرشفها أولًا.",
  "error.backend.agentMemoryLimitExceeded":
    "لديك {saved} ذكريات، والحد هو {limit}. عيّن المستخدم الحد أقل من عدد الذكريات المحفوظة. لا تنسَ ذكريات لإفساح المجال. أخبر المستخدم أن هذه الذكرى لم تُحفظ.",
  "error.backend.channelHistoryArriving": "لا تزال رسالة مشتركة قيد الوصول. استأنف عند اكتمالها.",
  "error.backend.channelHistoryLeadRequired": "اختر وكيلًا رئيسيًا للقناة لتجهيز السجل المشترك.",
  "error.backend.channelHistoryInvalid": "ملخص السجل غير صالح. استأنف لإعادة المحاولة.",
  "error.backend.channelContextTooLong": "يتجاوز هذا التعيين حد السياق المشترك. أرسل طلبًا أقصر أو أعد تعيينه.",
  "error.backend.draftAttachmentLimit": "احتفظ بـ {limit} مرفقات مسودة كحد أقصى.",
  "error.backend.recipientRequired": "يلزم مستلم واحد على الأقل.",
  "error.backend.recipientLimit": "يمكن أن تحتوي الرسالة على {limit} مستلمين كحد أقصى.",
  "error.backend.attachmentDraftGone": "لم يعد أحد الملفات المرفقة متاحًا. أزله ثم أرفقه مرة أخرى.",
  "error.backend.attachmentInQueueEdit": "ينتمي أحد المرفقات إلى تعديل في قائمة الانتظار.",
  "error.backend.messageEmpty": "لا يمكن أن تكون الرسالة فارغة.",
  "error.backend.attachLimit": "أرفق {limit} ملفات كحد أقصى.",
  "error.backend.queuedMessageNotFound": "لم يتم العثور على الرسالة في قائمة الانتظار.",
  "error.backend.cancelQueuedOnly": "يمكن إلغاء الرسائل الموجودة في قائمة الانتظار فقط.",
  "error.backend.messageBeingEdited": "يتم تعديل هذه الرسالة. احفظ التعديل أو ألغه أولًا.",
  "error.backend.queuedMessageUnavailable": "هذه الرسالة في قائمة الانتظار لم تعد متاحة.",
  "error.backend.editedOnOtherDevice": "يتم تعديل هذه الرسالة على جهاز آخر.",
  "error.backend.editUnavailable": "هذا التعديل لم يعد متاحًا.",
  "error.backend.attachmentInOtherEdit": "ينتمي أحد المرفقات إلى تعديل آخر.",
  "error.backend.messageBeingSaved": "يتم حفظ هذه الرسالة. حاول مرة أخرى بعد انتهاء الحفظ.",
  "error.backend.editQueuedOnly": "يمكن تعديل الرسائل الموجودة في قائمة الانتظار فقط.",
  "error.backend.attachmentNotInMessage": "أحد المرفقات لا ينتمي إلى الرسالة في قائمة الانتظار.",
  "error.backend.queueOrderStale": "ترتيب قائمة الانتظار قديم. حدّث قائمة الانتظار وحاول مرة أخرى.",
  "error.backend.fileGone": "الملف غير موجود أو تم حذفه بالفعل.",
  "error.backend.managedAttachmentChanged": "المرفق المُدار مفقود أو تغيّر: {name}",
  "error.backend.mailboxStateCorrupt": "حالة صندوق البريد تالفة أو من إصدار أحدث من OpenBot؛ تم رفض الكتابة فوقها.",
  "error.backend.recipientDeleting": "يتم حذف المستلم. أعد المحاولة بعد انتهاء الحذف.",
  "error.backend.recipientHidden": "هذا الوكيل مخفي. استعده لإرسال الرسائل.",
  "error.backend.agentIdUnknown":
    "لا يوجد وكيل بالمعرّف {id}. احصل على المعرّفات من openbot.list_agents، ثم حاول مرة أخرى.",
  "error.backend.agentIdNear":
    "لا يوجد وكيل بالمعرّف {id}. للوكيل {name} المعرّف {nearId}، وهو مشابه جدًا. إذا كنت تقصد هذا الوكيل، فحاول مرة أخرى بمعرّفه.",
  "error.backend.attachBetween": "أرفق من 1 إلى {limit} ملفات.",
  "error.backend.attachmentNotFile": "المرفق ليس ملفًا: {path}",
  "error.backend.generatedImageTooLarge": "تتجاوز الصورة المُنشأة حد 100 MB.",
  "error.backend.generatedVideoTooLarge": "يتجاوز الفيديو المُنشأ حد 100 MB.",
  "error.backend.videoGenerationFailed": "فشل إنشاء الفيديو.",
  "error.backend.videoGenerationNoVideo": "لم يُرجع إنشاء الفيديو أي فيديو.",
  "error.backend.videoGenerationInterrupted": "تمت مقاطعة إنشاء الفيديو.",
  "error.backend.grokVideoNoQuota":
    "لا يمكن لحساب Grok الخاص بك إنشاء مقاطع فيديو. أنشئ الفيديو باستخدام الأرصدة بدلًا من ذلك.",
  "error.backend.attachmentNotRegularFile": "يمكن إرفاق الملفات العادية فقط: {name}",
  "error.backend.attachmentCopyFailed": "تعذّر على OpenBot نسخ {name}.",
  "error.backend.routineNameRequired": "يلزم اسم للمهمة الدورية.",
  "error.backend.routineNameTooLong": "اسم المهمة الدورية طويل جدًا.",
  "error.backend.routineInstructionRequired": "تلزم تعليمات للمهمة الدورية.",
  "error.backend.routineInstructionTooLong": "تعليمات المهمة الدورية طويلة جدًا.",
  "error.backend.routineScheduleInvalid": "جدول المهمة الدورية غير صالح.",
  "error.backend.routineIntervalTooShort":
    "يجب ألا تقل فترات المهام الدورية عن {minutes} دقيقة. استخدم {minutes} دقيقة أو أكثر، أو جدولًا يوميًا أو أسبوعيًا أو cron.",
  "error.backend.routineIntervalTooShortFixed":
    "يجب ألا تقل فترات المهام الدورية عن {minutes} دقيقة. استخدم {minutes} دقيقة أو أكثر، أو وقتًا محددًا.",
  "error.backend.routineCronTooOften": "يجب ألا تعمل الجداول المخصصة أكثر من مرة كل {minutes} دقيقة.",
  "error.backend.routineAnchorInvalid": "نقطة ارتكاز فترة المهمة الدورية غير صالحة.",
  "error.backend.routineNoOccurrence": "لا يوجد للجدول أي موعد خلال السنوات الخمس القادمة.",
  "error.backend.routineOncePassed": "وقت هذه المهمة الدورية لمرة واحدة في الماضي. اختر تاريخًا أو وقتًا لاحقًا.",
  "error.backend.routineTimezoneInvalid": "المنطقة الزمنية للمهمة الدورية غير صالحة.",
  "error.backend.routineCronFields": "يجب أن تستخدم الجداول المخصصة خمسة حقول cron.",
  "error.backend.routineCronValueInvalid": "قيمة cron {field} غير صالحة.",
  "error.backend.routineCronFieldEmpty": "حقل cron {field} فارغ.",
  "error.backend.routineDeletionBusy": "يجري بالفعل حذف مهمة دورية أخرى لهذا الوكيل.",
  "error.backend.routineWaitForAgent": "انتظر حتى تنتهي عملية الوكيل قبل تشغيل مهمة دورية.",
  "error.backend.routineRunStarting": "لا يزال تشغيل هذه المهمة الدورية قيد البدء. حاول مرة أخرى بعد بدء دورها.",
  "error.backend.routineRunNoSession":
    "لا يمكن لـ OpenBot مقاطعة تشغيل المهمة الدورية النشط لأن جلسة المزوّد غير متاحة.",
  "error.backend.interruptSelf": "لا يمكن للوكيل مقاطعة نفسه.",
  "error.backend.interruptOtherWork":
    "يعمل هذا الوكيل على مهمة لم تبدأها رسالتك. يمكن للمستخدم أو لمرسل تلك المهمة فقط إيقافها.",
  "error.backend.interruptSharedWork":
    "يعمل دور هذا الوكيل على رسالتك وأيضًا على رسالة من المستخدم أو من وكيل آخر. المستخدم وحده يمكنه إيقافه، باستخدام إيقاف الوكيل في محادثة ذلك الوكيل.",
  "error.backend.interruptStarting": "لا يزال هذا الوكيل يبدأ دورًا. حاول مرة أخرى بعد بدء الدور.",
  "error.backend.interruptNoSession": "لا يمكن لـ OpenBot مقاطعة هذا الوكيل لأن جلسة المزوّد غير متاحة.",
  "error.backend.memoryTextRequired": "يلزم نص الذكرى.",
  "error.backend.memoryTextTooLong": "نص الذكرى طويل جدًا.",
  "error.backend.mcpServerGone": "خادم MCP هذا لم يعد موجودًا.",
  "error.backend.routineFlowLinkGone": "هذا الاتصال لم يعد موجودًا.",
  "error.backend.routineFlowSameAgent": "لا يمكن للوكيل تسليم العمل إلى نفسه.",
  "error.backend.routineFlowIntoOwner": "تبدأ المهمة الدورية بوكيلها، لذا لا يمكن لهذا الوكيل استلام عمل من وكيل آخر.",
  "error.backend.routineFlowNotOnPath": "هذا الوكيل ليس جزءًا من المهمة الدورية بعد. اربطه بالمهمة الدورية أولًا.",
  "error.backend.routineFlowDuplicate": "هؤلاء الوكلاء مرتبطون بالفعل في هذه المهمة الدورية.",
  "error.backend.routineFlowCycle": "سيؤدي هذا الاتصال إلى حلقة.",
  "error.backend.routineFlowLinkLimit": "يمكن أن تحتوي المهمة الدورية على {limit} اتصالات كحد أقصى.",
  "error.backend.agentWaitLimit":
    "لدى هذا الوكيل بالفعل {count} انتظارات مفتوحة. أغلق انتظارًا باستخدام openbot.close_wait قبل فتح انتظار آخر.",
  "error.backend.agentWaitGone": "هذا الانتظار غير مفتوح. أغلقه الوكيل، أو ألغاه شخص ما.",
  "error.backend.agentWaitNoRequest": "يحتاج الانتظار إلى رسالة للمتابعة. لا توجد رسالة في هذا الدور.",
  "error.backend.agentWaitOwnChatOnly":
    "افتح انتظارًا في دردشتك أو في سلسلة جانبية. لا يمكن لمحادثة قناة أو مراسلة أن تنتظر.",
  "error.backend.agentWaitNoteRequired": "اكتب ملاحظة قصيرة توضح سبب الانتظار.",
  "error.backend.agentWaitRoutineGone": "ليس لدى هذا الوكيل مهمة دورية بهذا المعرّف.",
  "error.backend.agentWaitNoRoutine":
    "لا يوقظ الانتظار إلا تشغيل إحدى مهامك الدورية، وليس لديك أي مهمة دورية. أنشئ واحدة باستخدام openbot.create_routine، ثم افتح الانتظار.",
  "error.backend.markUnreadRemoteUnsupported": "تمييز رسالة كغير مقروءة متاح فقط للوكلاء على هذا الحاسوب.",
  "error.backend.messageDeleteUnsupported": "لا يدعم هذا الخادم حذف الرسائل.",
  "error.backend.messageDeleteNotFound": "هذه الرسالة ليست في المحادثة.",
  "error.backend.messageDeleteBusy": "هذه الرسالة جزء من دور قيد التشغيل. احذفها عند انتهاء الدور.",
  "error.backend.messageDeleteForbidden": "يمكنك حذف الرسائل التي أرسلتها فقط.",
  "error.backend.messagePinNotFound": "هذه الرسالة ليست في المحادثة.",
  "error.backend.messagePinLimit": "في هذه المحادثة 50 رسالة مثبتة. ألغِ تثبيت واحدة قبل تثبيت أخرى.",
  "error.backend.routineFlowHandoffFailed": "تعذّر على المهمة الدورية تمرير العمل إلى هذا الوكيل.",
  "error.backend.mcpServerLimit": "يحتفظ OpenBot بـ {limit} خوادم MCP كحد أقصى.",
  "error.backend.mcpServerNameTaken": "يوجد بالفعل خادم MCP باسم {name}.",
  "error.backend.mcpServerInvalid": "لا يمكن لـ OpenBot حفظ إعداد خادم MCP هذا.",
  "error.backend.mcpHeaderNameInvalid":
    "لا يمكن أن تحتوي أسماء الترويسات على مسافات أو رموز مثل : ( ) /. استخدم اسمًا مثل Authorization، وضع المفتاح أو الرمز المميز في القيمة.",
  "error.backend.mcpServerNoAnswer": "لم يُجب الخادم خلال {seconds} ثانية.",
  "error.backend.mcpServerNoAnswerWithOutput": "لم يُجب الخادم خلال {seconds} ثانية. كتب: {detail}",
  "error.backend.mcpSignInNotAccepted": "لم يقبل الخادم تسجيل الدخول هذا.",
  "error.backend.mcpSignInGrantRefused":
    "لم يقبل الخادم تسجيل الدخول. سجّل الدخول مرة أخرى. إذا استمرت المشكلة، فتأكد من أن حسابك على نفس الموقع أو المنطقة التي يستخدمها هذا التطبيق.",
  "error.backend.mcpSignInAccountRefused":
    "رفض الخادم الحساب الذي سجّلت الدخول به. تحقّق من أن هذا الحساب يمكنه استخدام الخدمة. لاستخدام حساب آخر، سجّل الخروج ثم سجّل الدخول مرة أخرى.",
  "error.backend.mcpSignInClientRefused":
    "لم يقبل خادم تسجيل الدخول OpenBot عند إكمال تسجيل الدخول. سجّل الدخول مرة أخرى: سيسجّل OpenBot لدى الخادم مرة أخرى.",
  "error.backend.googleSignInNeedsAccount":
    "سجّل الدخول إلى حساب OpenBot أولًا. يحتاج OpenBot إليه لإكمال تسجيل الدخول إلى Google.",
  "error.backend.googleSignInUnavailable": "تعذّر على OpenBot إكمال تسجيل الدخول إلى Google. حاول مرة أخرى لاحقًا.",
  "error.backend.googleMcpDailyLimit": "بلغ {service} الحد اليومي في OpenBot لحساب Google هذا. سيعمل مرة أخرى غدًا.",
  "error.backend.googleMcpLimited": "حدّت Google من استخدام {service} مؤقتًا. حاول مرة أخرى لاحقًا.",
  "error.backend.googleAppsLimitReached":
    "توقف {service}: استخدم هذا الخادم حده الشهري من الأرصدة لتطبيقات Google. يمكن للمالك أو المسؤول تغيير الحد في إعدادات الخادم > تطبيقات Google.",
  "error.backend.googleAppsNoCredits":
    "توقف {service}: ليس لدى هذا الخادم أرصدة كافية لمزيد من استدعاءات تطبيقات Google. يمكن للمالك أو المسؤول شراء أرصدة في إعدادات الخادم > تطبيقات Google.",
  "error.backend.googleAppsCreditsUnavailable":
    "لا يستطيع OpenBot الحصول على أرصدة لاستدعاءات {service} الآن. حاول مرة أخرى لاحقًا.",
  "error.backend.googleAppsMonthlyLimit":
    "لم تعد لدى هذا الخادم استدعاءات مدفوعة لتطبيقات Google هذا الشهر. أضف أرصدة، ثم حاول مرة أخرى.",
  "error.backend.mcpSignInAppRefused":
    "لم يقبل خادم تسجيل الدخول تطبيق تسجيل الدخول لهذا الخادم. تحقّق من Client ID وClient secret لتطبيق تسجيل الدخول، ثم سجّل الدخول مرة أخرى.",
  "error.backend.mcpSignInAppSecretMissing":
    "يحتاج خادم تسجيل الدخول إلى Client secret. أدخل Client secret في تطبيق تسجيل الدخول لهذا الخادم، ثم سجّل الدخول مرة أخرى.",
  "error.backend.mcpCommandNotFound": "لم يتم العثور على الأمر: {command}",
  "error.backend.mcpProviderLimit":
    "يمكن لهذا الوكيل استخدام عدد محدود فقط من خوادم MCP. لاستخدام هذا الخادم، أوقف خادم MCP لا يحتاجه الوكيل.",
  "error.backend.mcpRegistrationRefused":
    "لا يقبل خادم تسجيل الدخول OpenBot كتطبيق بعد. حسابك ليس السبب. استخدم طريقة أخرى للاتصال، مثل خادم MCP محلي.",
  "error.backend.mcpRegistrationUnavailable":
    "لا يستطيع خادم تسجيل الدخول تسجيل OpenBot كتطبيق. حسابك ليس السبب. للاتصال، احفظ هذا الخادم في المتجر، التطبيقات، ثم أضف إليه تطبيق تسجيل دخول.",
  "error.backend.mcpSignInAppNeeded":
    "لا يستطيع خادم تسجيل الدخول تسجيل OpenBot كتطبيق. حسابك ليس السبب. للاتصال، افتح هذا الخادم في المتجر، التطبيقات، وانقر على اختبار الاتصال، ثم أضف تطبيق تسجيل دخول.",
  "error.backend.mcpSignInAbandonedGeneric": "تم التخلي عن تسجيل الدخول.",
  "error.backend.mcpSignInForgotten": "تم نسيان تسجيل الدخول إلى MCP أثناء تشغيله.",
  "error.backend.mcpSignInAbandoned": "تم التخلي عن تسجيل الدخول إلى MCP.",
  "error.backend.mcpSignInNoBrowser": "لا يمكن لتسجيل الدخول إلى MCP هذا فتح متصفح.",
  "error.backend.mcpSignInNotWebPage": "عنوان تسجيل الدخول ليس صفحة ويب.",
  "error.backend.mcpSignInRequired": "يطلب منك هذا الخادم تسجيل الدخول. اختر «تسجيل الدخول» للمتابعة في متصفحك.",
  "error.backend.mcpSignInOnHost": "يطلب هذا الخادم تسجيل الدخول. سجّل الدخول إليه في OpenBot على الحاسوب المضيف.",
  "error.backend.mcpSignInNeedsHttps":
    "يطلب هذا الخادم تسجيل الدخول، ولا يسجّل OpenBot الدخول إلا عبر https. غيّر URL إلى {url}.",
  "error.backend.mcpSignInOtherAddress":
    "يسجّل هذا الخادم الدخول فقط على {url}. غيّر عنوان URL إلى هذا العنوان، ثم سجّل الدخول مرة أخرى.",
  "error.backend.mcpSignInCancelled": "تم إلغاء تسجيل الدخول.",
  "error.backend.mcpSignInTimedOut": "لم يكتمل تسجيل الدخول في المتصفح.",
  "error.backend.mcpSignInRefused": "رفضت صفحة تسجيل الدخول الوصول. سجّل الدخول مرة أخرى.",
  "error.backend.mcpSignInResponseTimedOut": "لم تصل استجابة تسجيل الدخول في الوقت المحدد.",
  "error.backend.mcpSignInMetadataUnreadable":
    "تعذّر على OpenBot قراءة معلومات تسجيل الدخول لهذا الخادم. تحقق من عنوان الخادم وحاول مرة أخرى.",
  "error.backend.mcpSignInAnswerUnreadable":
    "أرسل خادم تسجيل الدخول ردًا لا يستطيع OpenBot قراءته. إذا كانت الخدمة تمنحك مفتاح API أو رمزًا، فأضفه إلى إعدادات هذا الخادم، ثم اختبر الاتصال مرة أخرى.",
  "error.backend.mcpServerExited": "توقف الخادم قبل أن يُجيب. شغّل الأمر في الطرفية لرؤية الخطأ.",
  "error.backend.mcpServerExitedWithOutput": "توقف الخادم قبل أن يُجيب. كتب: {detail}",
  "error.backend.mcpServerDownloadFailed":
    "لم يبدأ الخادم، لأن تنزيله فشل. تحقّق من الاتصال بالإنترنت، ثم حاول مرة أخرى.",
  "error.backend.mcpServerFailedToStart": "لم يبدأ الخادم: {reason}",
  "error.backend.mcpServerProgramMissing":
    "تعذّر على OpenBot تشغيل خادم MCP {name}، لأن برنامجه غير مثبّت على الكمبيوتر الذي يشغّل OpenBot. ثبّت التطبيق الذي يوفّر {name} على ذلك الكمبيوتر، أو أوقف {name} في المتجر، التطبيقات.",
  "error.backend.mcpServerToolSchemaUnsupported":
    "لا يمكن لـ {provider} استخدام خادم MCP {name}، لأن أداته {tool} لها تنسيق إدخال لا يدعمه {provider}. يعمل وكلاء {provider} بدون {name}. ولا يزال بإمكان الوكلاء مع مزوّدين آخرين استخدامه.",
  "error.backend.mcpServerToolCheckPending":
    "لا يستخدم وكلاء {provider} خادم MCP {name} في هذه الدردشة، لأن {name} لم يرسل قائمة أدواته في الوقت المحدد. يمكن لدردشة لاحقة استخدام {name} بعد أن يتحقق OpenBot من أدواته.",
  "error.backend.mcpServerStartAbandoned":
    "توقف {provider} عن الانتظار قبل أن يبدأ الخادم، لذلك لا يحصل وكلاؤه على أدوات هذا الخادم.",
  "error.backend.mcpServerStoppedDuringCall": "توقف خادم MCP قبل أن يرد على هذا الاستدعاء.",
  "error.backend.mcpToolSchemaRefused":
    "أداته {tool} لها صيغة إدخال لا يستطيع هذا المزوّد قراءتها. الوكلاء على مزوّدين آخرين ما زالوا يحصلون على الخادم.",
  "error.backend.mcpServerSignInForProvider":
    "تعذّر على {provider} استخدام خادم MCP {name}، لأن الخادم يطلب تسجيل الدخول. افتح {name} في المتجر، التطبيقات، واختر تسجيل الدخول.",
  "error.backend.mcpServerKeyForProvider":
    "تعذّر على {provider} استخدام خادم MCP {name}، لأن الخادم يطلب مفتاحًا. افتح {name} في المتجر، التطبيقات، واختر تعديل، ثم أدخل المفتاح الصحيح في الترويسات.",
  "error.backend.mcpServerFailedForProvider":
    "تعذّر على {provider} تشغيل خادم MCP {name}. افتح {name} في المتجر، التطبيقات، واختر اختبار الاتصال لمعرفة السبب.",
  "error.backend.mcpServerFailedInProvider":
    "تعذّر على {provider} تشغيل خادم MCP {name}. أدواته غير متاحة لـ {provider}. يشغّل {provider} الخادم بنفسه، لذلك قد ينجح اختبار الاتصال في OpenBot. ابدأ محادثة جديدة للمحاولة مرة أخرى.",
  "error.backend.mcpServerTimedOutInProvider":
    "تعذّر على {provider} تشغيل خادم MCP {name}، لأن الخادم لم يردّ في الوقت المحدد. ابدأ محادثة جديدة للمحاولة مرة أخرى.",
  "error.backend.mcpServerUnavailableInProvider":
    "تعذّر على {provider} تشغيل خادم MCP {name}، لأن الخادم غير متاح الآن. انتظر بضع دقائق، ثم ابدأ محادثة جديدة للمحاولة مرة أخرى.",
  "error.backend.mcpServerUnreachableInProvider":
    "تعذّر على {provider} الوصول إلى خادم MCP {name}. افتح {name} في المتجر، التطبيقات، وتأكد من أن عنوانه صحيح وأن الخادم يعمل. ثم ابدأ محادثة جديدة للمحاولة مرة أخرى.",
  "error.backend.mcpServerProgramNotFoundForProvider":
    "تعذّر على {provider} تشغيل خادم MCP {name}، لأن OpenBot لم يجد برنامجه. ابدأ دردشة جديدة للمحاولة مرة أخرى. إذا لم يبدأ بعد ذلك، افتح {name} في المتجر، التطبيقات، واختر تعديل، ثم تحقّق من أمره.",
  "error.backend.mcpServerNameConflictForProvider":
    "لا يمكن لـ {provider} استخدام خادم MCP {name}، لأن خادم MCP آخر له الاسم نفسه لدى {provider}. افتح {name} في المتجر، التطبيقات، واختر تعديل، ثم أعطه اسمًا مختلفًا.",
  "error.backend.mcpServerWorkingDirectoryForProvider":
    "لا يمكن لـ {provider} تشغيل خادم MCP {name}، لأن {provider} لا يمكنه تشغيل خادم في مجلد عمل. ولا يزال بإمكان الوكلاء مع مزوّدين آخرين استخدام {name}.",
  "error.backend.mcpServerOverLimitForProvider":
    "لا يحصل وكلاء {provider} على خادم MCP {name}، لأنهم يمكنهم استخدام عدد محدود فقط من خوادم MCP. لاستخدام {name}، أوقف خادم MCP لا يحتاجه الوكلاء.",
  "error.backend.mcpServerConnectionForProvider":
    "تعذّر على {provider} استخدام خادم MCP {name}، لأن OpenBot لم يتمكن من تجهيز اتصاله. أعد تشغيل OpenBot، ثم حاول مرة أخرى.",
  "error.backend.githubToolsNotStarted":
    "تعذّر على {provider} الحصول على أدوات GitHub، لأن GitHub لم يردّ. افتح GitHub في المتجر، التطبيقات، واربطه مرة أخرى إذا طلب منك ذلك. ثم ابدأ محادثة جديدة للمحاولة مرة أخرى.",
  "error.backend.computerUseNotStarted":
    "تعذّر على {provider} تشغيل التحكم في الحاسوب، لذلك لا يمكن للوكلاء استخدام التطبيقات الأخرى الآن. ابدأ دردشة جديدة لتحاول مرة أخرى. إذا فشل ذلك مرة أخرى، فأعد تشغيل OpenBot وتحقق من الإعداد في الإعدادات، التحكم في الحاسوب.",
  "error.backend.mcpOAuthProxyUnavailable":
    "تعذّر على OpenBot بدء اتصال تسجيل الدخول المحلي لهذا الخادم. أعد تشغيل OpenBot، ثم حاول مرة أخرى.",
  "error.backend.mcpOAuthSignInNeeded":
    "انتهى تسجيل الدخول إلى خادم MCP هذا. يجب على المستخدم تسجيل الدخول إليه مرة أخرى في OpenBot.",
  "error.backend.mcpServerUnreachable": "تعذّر على OpenBot الوصول إلى الخادم. تحقق من URL ومن شبكتك.",
  "error.backend.mcpServerCertificateUntrusted":
    "لا يثق OpenBot بشهادة الأمان لهذا الخادم. تأكد من أن الكمبيوتر الذي يشغّل OpenBot يثق بها. إذا وثقت بها بعد بدء OpenBot، فأغلق OpenBot على ذلك الكمبيوتر ثم افتحه مرة أخرى.",
  "error.backend.mcpLocalServerOff":
    "لا يُجيب أي خادم على {address} في هذا الحاسوب. شغّل الخادم، أو فعّله في التطبيق الذي يشغّله، ثم حاول مرة أخرى.",
  "error.backend.mcpServerBlocked":
    "حظر هذا الحاسوب الاتصال بالخادم. تحقق من جدار الحماية أو برنامج الأمان، ثم حاول مرة أخرى.",
  "error.backend.mcpServerIncompatible":
    "أجاب شيء ما على هذا العنوان، لكن ليس كخادم MCP عبر Streamable HTTP. تحقق من URL، وحدّث التطبيق الذي يشغّل الخادم.",
  "error.backend.mcpServerKeyNotAccepted": "لم يقبل الخادم مفتاح API. تحقق من المفتاح، ثم حاول مرة أخرى.",
  "error.backend.mcpRemoteBridge":
    "{reason} يشغّل هذا الأمر جسر mcp-remote. اختر Streamable HTTP مع URL {url} بدلًا من ذلك، وسيسجّل OpenBot دخولك.",
  "error.backend.oauthNotHttps": "نقطة نهاية OAuth {origin} ليست https، لذا لم يتم إرسال بيانات الاعتماد.",
  "error.backend.oauthTooManyRedirects": "أعادت نقطة نهاية OAuth التوجيه مرات كثيرة جدًا.",
  "error.backend.oauthRedirectOrigin": "أعادت نقطة نهاية OAuth التوجيه إلى {origin}، لذا لم يتم تمرير بيانات الاعتماد.",
  "error.backend.oauthTimedOut": "لم تصل إجابة من نقطة نهاية OAuth {origin} في الوقت المحدد.",
  "error.backend.oauthResponseTooLarge": "أرسلت نقطة نهاية OAuth {origin} استجابة كبيرة جدًا.",
  "error.backend.oauthResponseUnreadable": "تعذّرت قراءة استجابة نقطة نهاية OAuth {origin}.",
  "error.backend.mcpOAuthPrivateEndpoint":
    "نقطة نهاية OAuth {origin} على شبكة خاصة، لكن خادم MCP عام، لذا لم يتم إرسال بيانات الاعتماد.",
  "error.backend.sidebarSectionLimit": "يمكن أن يحتوي الخادم على {limit} أقسام في الشريط الجانبي كحد أقصى.",
  "error.backend.sectionNameRequired": "يلزم اسم القسم.",
  "error.backend.sectionNameTooLong": "اسم القسم طويل جدًا.",
  "error.backend.sidebarFolderTooDeep": "يمكن أن تتداخل المجلدات حتى ثلاثة مستويات فقط.",
  "error.backend.sidebarFolderMoveInvalid": "لا يمكن نقل هذا المجلد إلى هناك.",
  "error.backend.libraryFolderName": "يجب أن يتكوّن اسم المجلد من 1 إلى {limit} حرفًا.",
  "error.backend.libraryFolderLimit": "يمكن أن يحتوي الخادم على {limit} من مجلدات المكتبة كحد أقصى.",
  "error.backend.libraryFolderFileLimit": "عدد الملفات في مجلدات المكتبة كبير جدًا.",
  "error.backend.libraryFolderTooDeep": "يمكن أن تصل مجلدات المكتبة إلى {limit} مستويات فقط.",
  "error.backend.libraryFolderGone": "المجلد غير موجود أو حُذف بالفعل.",
  "error.backend.libraryFolderOtherAgent": "يمكن وضع الملف في مجلد تابع لوكيله فقط.",
  "error.backend.libraryFolderMoveInvalid": "لا يمكن نقل هذا المجلد إلى هناك.",
  "error.backend.dashboardCardLimit": "يمكن أن تحتوي لوحة المعلومات على {limit} بطاقة فقط.",
  "error.backend.dashboardCardGone": "البطاقة غير موجودة أو تمت إزالتها بالفعل.",
  "error.backend.customWidgetLimit": "يمكن لهذا الخادم الاحتفاظ بـ {limit} من أدوات الشاشة الرئيسية فقط.",
  "error.backend.customWidgetGone": "الأداة غير موجودة أو أُزيلت بالفعل.",
  "error.backend.customWidgetPictureGone": "صورة الأداة غير موجودة أو استُبدلت بالفعل.",
  "error.backend.dashboardCardSize": "لا يمكن أن تكون البطاقة بهذا الحجم.",
  "error.backend.dashboardChart": "المخطط في البطاقة غير صالح.",
  "error.backend.dashboardContent": "عنوان البطاقة أو محتواها فارغ أو طويل جدًا.",
  "error.backend.dashboardRefresh": "يحتاج التحديث التلقائي إلى أمر وفاصل زمني من 10 ثوانٍ إلى يوم واحد.",
  "error.backend.dashboardPageLimit": "يمكن أن تحتوي لوحة المعلومات على {limit} صفحة فقط.",
  "error.backend.dashboardPageGone": "الصفحة غير موجودة أو تمت إزالتها بالفعل.",
  "error.backend.dashboardPagePublishUnavailable": "سجّل الدخول إلى OpenBot لنشر صفحة.",
  "error.backend.dashboardPageContent": "عنوان الصفحة أو نصها فارغ أو طويل جدًا، أو مصادرها أو روتينها غير صالحة.",
  "error.backend.dashboardPageMasked":
    "يخفي OpenBot الأسرار عندما يعرض صفحة، وكان سيخفي جزءًا من نص {field} عند السطر {line}، الحرف {column}. قد تكون هناك كلمة مرور أو رمز PIN أو مفتاح محفوظ جزءًا من كلمة أو لون، أو قد يحمل حقل هناك اسمًا سريًا مثل key. غيّر هذا الجزء، ثم اكتب الصفحة مرة أخرى.",
  "error.backend.workflowFolderLimit": "يمكن أن يحتوي الخادم على {limit} من مجلدات مسارات العمل كحد أقصى.",
  "error.backend.workflowFolderPlacementLimit": "توجد مسارات عمل كثيرة جدًا في المجلدات.",
  "error.backend.sectionNameDuplicate": "يجب أن تكون أسماء الأقسام فريدة.",
  "error.backend.directMessageRequired": "اكتب رسالة أولًا.",
  "error.backend.directMessageTooLong": "يمكن أن تحتوي الرسالة المباشرة على {limit} حرف كحد أقصى.",
  "error.backend.directMessageSelf": "لا يمكنك إرسال رسالة مباشرة إلى نفسك.",
  "error.backend.readBoundaryUnavailable": "حد القراءة لم يعد متاحًا.",
  "error.backend.sharedFileOutside": "يجب أن يكون الملف المشترك داخل الدليل المشترك.",
  "error.backend.sharedPathIsFolder": "المسار المشترك مجلد، وليس ملفًا.",
  "error.backend.pathIsFolder": "يشير هذا الرابط إلى مجلد، وليس إلى ملف. اطلب من الوكيل رابطًا إلى ملف داخل المجلد.",
  "error.backend.spreadsheetTooLarge": "هذا المصنف كبير جدًا لتعديله هنا. افتحه في تطبيق آخر.",
  "error.backend.spreadsheetSheetMissing": "لم تعد هذه الورقة موجودة في المصنف. افتح الملف مرة أخرى.",
  "error.backend.spreadsheetEditFailed": "تعذر على OpenBot تغيير هذا المصنف.",
  "error.backend.sharedPathNotFile": "المسار المشترك ليس ملفًا.",
  "error.backend.workspaceFileOutside": "يجب أن يكون ملف مساحة العمل داخل مساحة عمل الوكيل.",
  "error.backend.workspacePathNotFile": "مسار مساحة العمل ليس ملفًا.",
  "error.backend.workspacePathNotDirectory": "مسار مساحة العمل ليس مجلدًا.",
  "error.backend.workspacePathMissing": "لا يوجد شيء في {path} داخل مساحة عمل الوكيل {root}.",
  "error.backend.workspacePathMissingForMember": "لا يوجد شيء في {path} داخل مساحة عمل الوكيل.",
  "error.backend.useChannelTaskControls": "استخدم عناصر التحكم في مهام القناة لهذا التعيين.",
  "error.backend.editFinished": "انتهى هذا التعديل بالفعل.",
  "error.backend.editCancelled": "تم إلغاء هذا التعديل، لذا تحتفظ الرسالة بنصها الأصلي.",
  "error.backend.editSaved": "تم حفظ هذا التعديل بالفعل.",
  "error.backend.editSavedDifferent": "تم حفظ هذا التعديل بالفعل بمحتوى مختلف. لم يتم حفظ تغييراتك.",
  "error.backend.useChannelTaskControlsWork": "استخدم عناصر التحكم في مهام القناة لعمل القناة.",
  "error.backend.steerTurnChanged": "تغيّر الدور النشط قبل أن يمكن توجيه هذه الرسالة.",
  "error.backend.steerUnsupported": "لا يمكن لهذا المزوّد توجيه دور قيد التشغيل. تبقى رسالتك في قائمة الانتظار.",
  "error.backend.steerRoutineRun": "تعمل مهمة دورية الآن. تبقى رسالتك في قائمة الانتظار وتبدأ بعد المهمة الدورية.",
  "error.backend.steerQueuedOnly": "يمكن توجيه الرسائل الموجودة في قائمة الانتظار فقط.",
  "error.backend.promptInactive": "هذا الطلب لم يعد نشطًا.",
  "error.backend.promptAnswerMismatch": "إحدى الإجابات لا تطابق سؤالًا نشطًا.",
  "error.backend.uiBlockAnswerInvalid": "هذه الإجابة لا تناسب كتلة الوكيل.",
  "error.backend.uiBlockActionNotAllowed": "يمكن لمالك الخادم أو المسؤول فقط اختيار هذا الإجراء.",
  "error.backend.approvalInactive": "هذه الموافقة لم تعد نشطة.",
  "error.backend.approvalOwnerOnly": "يمكن لمالك الخادم فقط الموافقة على هذا الإجراء.",
  "error.backend.feedbackNeedsPhone":
    "يمكن لتطبيق OpenBot على الهاتف فقط إرسال هذا البلاغ، لأنه يضيف إصدار الهاتف وسجل الدعم. افتح هذه المحادثة على الهاتف. إذا ظهرت لك هذه الرسالة هناك، فحدّث تطبيق الهاتف.",
  "error.backend.takeoverInactive": "تولي التحكم في المتصفح هذا لم يعد نشطًا.",
  "error.backend.authSubmitting": "إرسال المصادقة قيد التنفيذ بالفعل.",
  "error.backend.apiKeyListFailed": "تعذّر على OpenBot قراءة مفاتيح API المحفوظة.",
  "error.backend.apiKeySaveFailed": "تعذّر على OpenBot حفظ مفتاح API. حاول مرة أخرى.",
  "error.backend.apiKeySaving": "يتم حفظ مفتاح API بالفعل.",
  "error.backend.apiKeyAnswerUnreadable":
    "تعذّر على OpenBot قراءة مفتاح API. أدخل مفتاحًا من 8000 حرف أو أقل، واختر من يمكنه استخدامه.",
  "error.backend.vaultItemSaving": "يتم حفظ عنصر الخزنة بالفعل.",
  "error.backend.authRequestInactive": "طلب المصادقة الآمنة هذا لم يعد نشطًا.",
  "error.backend.secureAuthUnavailable": "المصادقة الآمنة غير متاحة.",
  "error.backend.browserUrlRequired": "يلزم URL للمتصفح.",
  "error.backend.browserUrlTooLong": "URL المتصفح طويل جدًا.",
  "error.backend.browserTabLimit": "يمكن أن يحتوي المتصفح على {limit} علامات تبويب مفتوحة كحد أقصى.",
  "error.backend.browserProfileMissing":
    "ملف تعريف المتصفح لهذا الوكيل لم يعد موجودًا. اختر ملف تعريف آخر في إعدادات الوكيل.",
  "error.backend.browserProfileNotFound": "ملف تعريف المتصفح هذا لم يعد موجودًا.",
  "error.backend.browserProfileNameTaken": "يوجد بالفعل ملف تعريف متصفح بهذا الاسم.",
  "error.backend.browserSessionInUse": "لا تزال علامة تبويب تستخدم جلسة المتصفح هذه. حاول مرة أخرى.",
  "error.backend.browserProfileLimit": "يمكن أن يكون لديك {limit} ملفات تعريف للمتصفح كحد أقصى.",
  "error.backend.browserProxyNotFound": "لم يعد هذا البروكسي موجودًا.",
  "error.backend.browserProxyAddressInvalid":
    "اكتب عنوان بروكسي مثل socks5://host:1080 أو http://user:password@host:3128.",
  "error.backend.browserProxyLimit": "يمكن أن يكون لديك {limit} بروكسي كحد أقصى.",
  "error.backend.browserProxyTaken": "يوجد بالفعل بروكسي بهذا العنوان.",
  "error.backend.browserProxyChanged": "تغيّر هذا البروكسي بعد أن فتحته. راجعه مرة أخرى، ثم حاول مجددًا.",
  "error.backend.browserProxyUnreachable": "الوكيل {name} لا يستجيب، لذلك لم تُفتح الصفحة.",
  "error.backend.browserProxySignInRefused": "رفض الوكيل {name} تسجيل الدخول، لذلك لم تُفتح الصفحة.",
  "error.backend.browserSystemProxyFailed":
    "الوكيل في إعدادات الكمبيوتر الذي يشغّل OpenBot لا يستجيب أو رفض الاتصال، لذلك لم تُفتح الصفحة. تحقّق من إعدادات الوكيل في ذلك الكمبيوتر.",
  "error.backend.browserSystemProxyOrSiteClosed":
    "أغلق الموقع أو الوكيل في إعدادات الكمبيوتر الذي يشغّل OpenBot الاتصال دون أي رد، لذلك لم تُفتح الصفحة. إذا لم يُفتح أي موقع، فتحقّق من إعدادات الوكيل في ذلك الكمبيوتر.",
  "error.backend.browserProfileProxyOrSiteClosed":
    "أغلق الموقع أو وكيل ملف تعريف المتصفح هذا الاتصال دون أي رد، لذلك لم تُفتح الصفحة. إذا لم يُفتح أي موقع، فتحقّق من وكيل ملف التعريف.",
  "error.backend.browserProxyComputerUnreachable":
    "الكمبيوتر الذي يستخدمه هذا الملف الشخصي لا يستجيب، لذلك لم تُفتح الصفحة.",
  "error.backend.browserProxyMemberComputerOffline":
    "كمبيوتر {name} غير متصل، لذلك لم تُفتح الصفحة. افتح OpenBot على ذلك الكمبيوتر. ويمكن أيضًا للمالك أو المسؤول تغيير وكيل ملف المتصفح هذا إلى «تلقائي».",
  "error.backend.browserProxyComputerOffline":
    "الكمبيوتر الذي يستخدمه هذا الملف الشخصي غير متصل، لذلك لم تُفتح الصفحة. افتح OpenBot على ذلك الكمبيوتر. ويمكن أيضًا للمالك أو المسؤول تغيير وكيل ملف المتصفح هذا إلى «تلقائي».",
  "error.backend.browserProxyComputerSiteNotFound":
    "لا يجد الكمبيوتر الذي يستخدمه هذا الملف الشخصي هذا الموقع، لذلك لم تُفتح الصفحة. تحقّق من العنوان. إذا لم يُفتح أي موقع، فتحقّق من اتصال ذلك الكمبيوتر بالإنترنت.",
  "error.backend.browserProxyComputerSiteNoAnswer":
    "هذا الموقع لا يستجيب للكمبيوتر الذي يستخدمه هذا الملف الشخصي، لذلك لم تُفتح الصفحة. حاول مرة أخرى لاحقًا. إذا لم يُفتح أي موقع، فتحقّق من اتصال ذلك الكمبيوتر بالإنترنت.",
  "error.backend.browserProxyComputerLocalAddress":
    "الكمبيوتر الذي يستخدمه هذا الملف الشخصي يفتح المواقع العامة فقط. ولا يفتح العناوين على شبكة محلية، لذلك لم تُفتح الصفحة.",
  "error.backend.browserCertificateUntrusted": "شهادة الأمان لهذا الموقع غير موثوقة، لذلك لم تُفتح الصفحة.",
  "error.backend.browserLowMemory":
    "ذاكرة هذا الخادم منخفضة، لذا لا يمكن للمتصفح فتح علامة تبويب أخرى. أغلق علامة تبويب، أو انتظر حتى ينتهي الوكلاء الآخرون.",
  "error.backend.browserNoMemory":
    "ذاكرة هذا الخادم شبه ممتلئة، لذا لا يمكن للمتصفح فتح علامة تبويب الآن. انتظر حتى ينتهي الوكلاء الآخرون، ثم حاول مرة أخرى.",
  "error.backend.browserOpenFailed": "تعذّر فتح {url}: {reason}",
  "error.backend.popupSecureInput":
    "النوافذ المنبثقة محظورة أثناء الإدخال الآمن. أكمل الإدخال الآمن أو ألغه، ثم أعد المحاولة من الصفحة.",
  "error.backend.popupUnsupportedType":
    "نوع النافذة المنبثقة هذا غير مدعوم. استخدم رابطًا عاديًا أو زر تسجيل دخول في الصفحة.",
  "error.backend.popupUnsupportedAddress":
    "تستخدم هذه النافذة المنبثقة عنوانًا غير مدعوم. استخدم خيار تسجيل دخول عبر HTTP أو HTTPS في الصفحة.",
  "error.backend.popupTabLimit": "تم بلوغ حد علامات تبويب المتصفح. أغلق علامة تبويب، ثم أعد المحاولة من الصفحة.",
  "error.backend.popupLoadFailed": "تعذّر تحميل النافذة المنبثقة. أعد محاولة تسجيل الدخول من الصفحة الأصلية.",
  "error.backend.browserTabNotFound": "لم يتم العثور على علامة تبويب المتصفح.",
  "error.backend.authActive": "المصادقة نشطة بالفعل.",
  "error.backend.authWebPageRequired": "تتطلب المصادقة الآمنة HTTP/HTTPS.",
  "error.backend.authDigitsRange": "تتطلب رموز المصادقة من 4 إلى 12 رقمًا.",
  "error.backend.authExpired": "انتهت صلاحية طلب المصادقة.",
  "error.backend.authDigitsRequired": "أدخل العدد المطلوب من الأرقام.",
  "error.backend.browserViewProtected": "عرض المتصفح محمي أثناء المصادقة.",
  "error.backend.browserPreviewPageChanged": "تغيّرت صفحة المتصفح أثناء المعاينة. حاول مرة أخرى.",
  "error.backend.browserInputProtected": "إدخال المتصفح محمي أثناء المصادقة.",
  "error.backend.browserTypingFocusMoved":
    "نقلت الصفحة التركيز بعيدًا عن الهدف قبل الكتابة. لم تتم كتابة أي شيء. التقط لقطة جديدة.",
  "error.backend.browserTypingFocusMovedWhileTyping":
    "نقلت الصفحة التركيز بعيدًا قبل كتابة النص كله. الجزء الأول فقط من النص موجود في الحقل. التقط لقطة جديدة وتحقق من الحقل قبل أن تكتب مرة أخرى.",
  "error.backend.browserTypingSubmitSkipped":
    "النص موجود في الحقل، لكن الصفحة نقلت التركيز بعيدًا، لذا لم يتم إرسال Enter. لا تكتب النص مرة أخرى. التقط لقطة جديدة.",
  "error.backend.mcpServerHttpCredentials": "أجاب الخادم بـ {status}. تحقق من مفتاح API أو بيانات الاعتماد الأخرى.",
  "error.backend.mcpServerHttpUrl":
    "أجاب الخادم بـ {status}. تحقق من URL. قد يكون الرابط خاطئًا أو منتهي الصلاحية أو محذوفًا.",
  "error.backend.mcpServerTemporaryFailure": "يواجه {host} مشكلة الآن. حاول مرة أخرى بعد بضع دقائق.",
  "error.backend.mcpServerBlocksNetwork":
    "يحظر {host} الاتصالات من شبكة الكمبيوتر الذي يشغّل OpenBot. لن يفيد تسجيل الدخول مرة أخرى. حاول مرة أخرى لاحقًا، أو استخدم شبكة أخرى.",
  "error.backend.mcpServerBearerKey":
    "يستخدم هذا الخادم مفتاح API، وليس تسجيل الدخول. في الترويسات، اجعل المفتاح Authorization والقيمة Bearer ثم مسافة ثم مفتاح API.",
  "error.backend.mcpSignInAppUrl": "يحتاج تطبيق تسجيل الدخول إلى URL خادم صالح.",
  "error.backend.mcpSignInAppClientId": "أدخل Client ID لتطبيق تسجيل الدخول.",
  "error.backend.mcpSignInAppIssuerChanged":
    "تغيّر خادم تسجيل الدخول لخادم MCP هذا، لذا لم يرسل OpenBot إليه تطبيق تسجيل الدخول. إذا كان التغيير صحيحًا، فأزل تطبيق تسجيل الدخول وأضفه مرة أخرى.",
  "error.backend.mcpSignInAppNoServer": "احفظ خادم MCP هذا كخادم URL قبل إضافة تطبيق تسجيل دخول.",
  "error.backend.mcpSignInAppUnavailable": "لا يمكن لهذا الحاسوب الاحتفاظ بتطبيق تسجيل دخول.",
  "error.backend.taskMoveRefused": "يمكن تشغيل الرسالة التي أرسلتها إلى هذا الوكيل وحده فقط كمهمة.",
  "error.backend.taskNotFound": "هذه المهمة غير متاحة.",
  "error.backend.taskClosed": "هذه المهمة مغلقة. افتحها مرة أخرى لإرسال رسالة.",
  "error.backend.taskStillRunning": "لا تزال هذه المهمة قيد التشغيل. انتظر حتى تتوقف، ثم أغلقها.",
  "error.backend.threadNotFound": "هذه السلسلة غير متاحة.",
  "error.backend.threadStillRunning": "لا تزال هذه السلسلة قيد التشغيل. أوقفها، ثم حاول مرة أخرى.",
  "error.backend.threadArchived": "هذه السلسلة مؤرشفة. استعدها لإرسال رسالة.",
  "error.backend.threadTitleRequired": "امنح السلسلة عنوانًا قصيرًا.",
  "error.backend.threadOpenLimitReached":
    "لدى هذا الوكيل {count} سلاسل مفتوحة. أرشف سلسلة، ثم ابدأ سلسلة أخرى أو استعدها.",
  "error.backend.threadRemoteUnsupported": "السلاسل متاحة فقط للوكلاء على هذا الحاسوب.",
  "error.backend.branchSourceBusy": "أوقف الدور الحالي قبل تفريع هذه الدردشة.",
  "error.backend.branchMessageNotFound": "يمكنك التفريع فقط من إجابة مكتملة للوكيل.",
  "error.backend.branchRemoteUnsupported": "التفريعات متاحة فقط للوكلاء على هذا الحاسوب.",
  "error.backend.feedbackWithdrawRemoteUnsupported": "لإزالة هذا البلاغ، اطلب من الوكيل إزالته.",
  "error.backend.threadMoveRefused": "يمكن تشغيل الرسالة التي أرسلتها إلى هذا الوكيل وحده فقط في سلسلة جديدة.",
  "error.backend.taskTitleRequired": "امنح المهمة عنوانًا قصيرًا.",
  "error.backend.taskToolInvalid": "امنح المهمة عنوانًا من 120 حرفًا كحد أقصى ووصفًا موجزًا يوضح ما يجب فعله.",
  "error.backend.taskControlInvalid": "أدخل taskId لمهمة بدأتها. تحتاج الرسالة أيضًا إلى نص.",
  "error.backend.taskOwnChatOnly": "ابدأ مهمة من دردشتك فقط. لا يمكن لقناة أو محادثة مراسلة أو مهمة أخرى بدء مهمة.",
  "error.backend.taskUnfinishedLimit":
    "لدى هذا الوكيل بالفعل {count} مهام غير مكتملة. ابدأ مهمة أخرى عند انتهاء إحداها.",
  "error.backend.taskOpenLimitReached": "لدى هذا الوكيل {count} مهام مفتوحة. أغلق مهمة، ثم ابدأ مهمة أخرى أو افتحها.",
  "error.backend.taskRemoteUnsupported": "المهام متاحة فقط للوكلاء على هذا الحاسوب.",
  "error.backend.taskMessageFailed": "تعذّر على OpenBot إرسال الرسالة إلى المهمة. حاول مرة أخرى لاحقًا.",
  "error.backend.taskStartFailed": "تعذّر على OpenBot بدء المهمة. أنجز العمل في هذا الدور بدلًا من ذلك.",
  "error.backend.uiBlockActionRunning": "لا يزال OpenBot ينفّذ هذا. انتظر حتى ينتهي.",
  "error.backend.gmailDraftChanged": "تغيّرت المسودة بعد أن عرضها OpenBot، لذلك لم تُرسل. اطلب من الوكيل عرضها مرة أخرى.",
  "error.backend.gmailSendFailed": "لم يرسل Gmail المسودة: {reason}",
  "error.backend.outlookSendFailed": "لم يرسل Outlook المسودة: {reason}",
  "error.backend.memorySourceSignedOut":
    "لم يتم تسجيل الدخول إلى {name} لهذا الوكيل. اطلب من المستخدم تسجيل الدخول مرة أخرى في إعداداتك.",
  "error.backend.memorySourceUnavailable": "{name} غير متاح لهذا الوكيل. اطلب من المستخدم إعادة توصيله في إعداداتك.",
  "error.backend.webhookDomainInvalid": "أدخل اسم نطاق، مثل hooks.example.com.",
  "error.backend.webhookDomainUnreachable":
    "تعذّر على OpenBot الوصول إلى https://{domain}. تحقق من سجل DNS وشهادة TLS، ثم حاول مرة أخرى.",
  "error.backend.webhookDomainNotForwarded":
    "لا يرسل {domain} طلبات الويب هوك دون تغيير إلى hooks.openbot.run. تحقق من الوكيل، ثم حاول مرة أخرى.",
  "error.backend.dashboardPageChanged": "تغيرت صفحة لوحة المعلومات. راجعها وحاول مرة أخرى.",
} as const satisfies PartialTranslation<typeof source>;
