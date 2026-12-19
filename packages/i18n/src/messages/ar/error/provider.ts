import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/provider";

export const messages = {
  "error.provider.mcpConfig":
    "تعذّر على OpenBot تسجيل خوادم MCP في إعدادات Codex. تأكد من أن ملف config.toml الخاص بـ Codex صالح وقابل للكتابة، ثم أعد تشغيل OpenBot.",
  "error.provider.computerUseConfig":
    "تعذّر على OpenBot تسجيل التحكم في الحاسوب في إعدادات Codex. تأكد من أن ملف config.toml الخاص بـ Codex صالح وقابل للكتابة، ثم أعد تشغيل OpenBot. يمكنك إيقاف التحكم في الحاسوب في إعدادات الزميل للمتابعة بدونه.",
  "error.provider.codexUnresponsive": "توقف Codex عن الاستجابة، لذا أنهى OpenBot عمليته.",
  "error.provider.acpUnresponsive": "لم يستجب {provider} في الوقت المحدد، لذا أنهى OpenBot عمليته.",
  "error.provider.acpSignInLost": "فقد {provider} تسجيل دخوله، لذا أنهى OpenBot عمليته. أرسل رسالتك مرة أخرى.",
  "error.provider.acpRefusedUntilRestart": "رفض {provider} رسالة، لذا أنهى OpenBot عمليته. أرسل رسالتك مرة أخرى.",
  "error.provider.acpServerLost": "فقد {provider} اتصاله. أرسل رسالتك مرة أخرى.",
  "error.provider.acpServerLostEnded": "فقد {provider} اتصاله، لذا أنهى OpenBot عمليته.",
  "error.provider.acpSettingsTimedOut": "لم يستجب {provider} في الوقت المحدد. حاول مرة أخرى بعد قليل.",
  "error.provider.acpPlanUsedUp": "يقول {provider} إن خطتك استُنفدت. اختر نموذجًا آخر، أو قم بترقية خطة {provider}.",
  "error.provider.acpMcpNotLoaded":
    "لم يحمّل {provider} أدوات OpenBot، لذا لا يمكن لهذا الوكيل استخدامها أو الوصول إلى زملائه. قد تحظر سياسة فريق {provider} خوادم MCP المحلية. اطلب من مسؤول فريقك السماح بها، ثم أعد المحاولة.",
  "error.provider.acpToolsNotLoaded":
    "شغّل {provider} هذه الرسالة بدون أدوات OpenBot، لذا لم يتمكن الوكيل من الوصول إلى زملائه أو استخدام المتصفح أو إرفاق الملفات. أعد المحاولة.",
  "error.provider.acpOwnMcpServerFailed":
    "تعذّر على {provider} تشغيل خادم MCP {name}، لذا توقّف الرد. هذا الخادم موجود في إعدادات {provider} الخاصة بك، وليس في OpenBot. أزِل الخادم من هناك أو أصلحه، ثم ابدأ محادثة جديدة.",
  "error.provider.endpointsReadOnly":
    "كُتبت نقاط النهاية المحفوظة بإصدار أحدث من OpenBot، أو تتعذّر قراءة الملف. حدّث OpenBot لتغييرها.",
  "error.provider.endpointNoSecureStorage":
    "لا يحتوي هذا الحاسوب على تخزين آمن، لذا لا يمكن حفظ مفتاح API أو ترويسة. أزلها، أو استخدم نقطة نهاية لا تحتاج إلى بيانات اعتماد.",
  "error.provider.endpointDuplicate": "توجد نقطة نهاية محفوظة بمعرّف المزوّد هذا. أزلها أولًا، أو استخدم معرّفًا آخر.",
  "error.provider.endpointNotSaved": "نقطة النهاية هذه غير محفوظة. حدّث القائمة وأعد المحاولة.",
  "error.provider.endpointKeyForNewAddress":
    "يحتوي العنوان على مضيف أو منفذ جديد. أدخل مفتاح API والترويسات مرة أخرى، حتى لا تُرسل القيم المحفوظة إليه.",
  "error.provider.endpointSecretUnreadable":
    "لا يستطيع هذا الحاسوب قراءة مفتاح API والترويسات المحفوظة. أدخل مفتاح API والترويسات مرة أخرى، حتى لا يُفقد أي منها.",
  "error.provider.discoveryTimeout": "لم يستجب {host} في الوقت المحدد.",
  "error.provider.discoveryUnreachable": "تعذّر على OpenBot الاتصال بـ {host}.",
  "error.provider.discoveryRedirect": "أرسل {host} إعادة توجيه. أدخل العنوان النهائي للخادم.",
  "error.provider.discoveryRefused": "رفض {host} الطلب. تحقق من مفتاح API والترويسات.",
  "error.provider.discoveryHttp": "استجاب {host} برمز HTTP {status}.",
  "error.provider.discoveryTooLarge": "قائمة النماذج من {host} كبيرة جدًا.",
  "error.provider.discoveryInvalid": "لم يرسل {host} قائمة نماذج متوافقة مع OpenAI.",
  "error.provider.detectionSettingsReadOnly":
    "كُتبت إعدادات الاكتشاف بإصدار أحدث من OpenBot، أو تتعذّر قراءة الملف. حدّث OpenBot لتغييرها.",
  "error.provider.detectionEntryInvalid":
    "يجب أن يكون العنوان رابط URL يبدأ بـ http:// أو https:// بدون كلمة مرور، ويجب أن يكون المجلد مسارًا مطلقًا.",
  "error.provider.detectionEntriesTooMany": "عدد العناوين أو المجلدات كبير جدًا.",
  "error.provider.credentialFileUnreadable": "تتعذّر قراءة ملف بيانات اعتماد المزوّد.",
  "error.provider.credentialFileTooLarge": "ملف بيانات اعتماد المزوّد كبير جدًا.",
  "error.provider.environmentNameInvalid": "{name} ليس اسم متغير صالحًا. استخدم الحروف والأرقام و_ ولا تبدأ برقم.",
  "error.provider.environmentNameReserved": "يضبط OpenBot المتغير {name} لهذا المزوّد. أزل هذا المتغير.",
  "error.provider.environmentNameDuplicate": "يرد {name} في القائمة أكثر من مرة.",
  "error.provider.environmentValueTooLong": "قيمة {name} طويلة جدًا.",
  "error.provider.environmentTooMany": "يمكن أن يكون للمزوّد {limit} متغيرًا كحد أقصى.",
  "error.provider.environmentSecretsTooLarge": "القيم الحساسة طويلة جدًا مجتمعة. احفظ قيمًا أقصر أو أقل عددًا.",
  "error.provider.archiveSpecialFile": "يحتوي أرشيف بيئة التشغيل على رابط أو ملف خاص.",
  "error.provider.archiveUnsafePath": "يحتوي أرشيف بيئة التشغيل على مسار غير آمن.",
  "error.provider.runtimeSpecialFile": "تحتوي بيئة التشغيل على رابط أو ملف خاص.",
  "error.provider.codexArchivePath": "يحتوي أرشيف Codex على مسار غير متوقع.",
  "error.provider.codexVersionUnexpected": "إصدار غير متوقع لبيئة تشغيل Codex.",
  "error.provider.claudeArchivePath": "يحتوي أرشيف Claude على مسار غير متوقع.",
  "error.provider.claudePackageMismatch": "لا تطابق حزمة Claude كتالوج بيئات التشغيل.",
  "error.provider.claudeChecksum": "عدم تطابق المجموع الاختباري لبيئة تشغيل Claude.",
  "error.provider.claudeLicenseChecksum": "عدم تطابق المجموع الاختباري لترخيص Claude.",
  "error.provider.opencodeArchivePath": "يحتوي أرشيف OpenCode على مسار غير متوقع.",
  "error.provider.opencodePackageMismatch": "لا تطابق حزمة OpenCode كتالوج بيئات التشغيل.",
  "error.provider.opencodeChecksum": "عدم تطابق المجموع الاختباري لبيئة تشغيل OpenCode.",
  "error.provider.opencodeLicenseChecksum": "عدم تطابق المجموع الاختباري لترخيص OpenCode.",
  "error.provider.grokChecksum": "عدم تطابق المجموع الاختباري لبيئة تشغيل Grok.",
  "error.provider.grokLicenseChecksum": "عدم تطابق المجموع الاختباري لترخيص Grok.",
  "error.provider.grokNoticesChecksum": "عدم تطابق المجموع الاختباري لإشعارات Grok.",
  "error.provider.bunArchivePath": "يحتوي أرشيف Bun على مسار غير متوقع.",
  "error.provider.bunPackageMismatch": "لا تطابق حزمة Bun كتالوج بيئات التشغيل.",
  "error.provider.bunChecksum": "عدم تطابق المجموع الاختباري لبيئة تشغيل Bun.",
  "error.provider.bunLicenseChecksum": "عدم تطابق المجموع الاختباري لترخيص Bun.",
  "error.provider.bunxDamaged": "مشغّل مدير حزم Bun مفقود أو تالف.",
  "error.provider.releaseSourcesUnreachable":
    "تعذّر على OpenBot الوصول إلى مصادر إصدارات المزوّد. تحقق من الاتصال وأعد المحاولة.",
  "error.provider.runtimesUnsupported": "بيئات تشغيل المزوّدين غير متاحة على هذا النظام.",
  "error.provider.closing": "يجري إغلاق OpenBot.",
  "error.provider.removeWhileOn": "أوقف المزوّد قبل إزالة تنزيله.",
  "error.provider.removeWhileDownloading": "انتظر حتى ينتهي التنزيل، ثم أزله.",
  "error.provider.removeIncomplete": "يستخدم برنامج بعض ملفات واجهة CLI هذه. أغلقه، ثم أعد المحاولة.",
  "error.provider.removeDownloadsFailed": "تعذّرت إزالة تنزيلات CLI الخاصة بـ {providers}.",
  "error.provider.cliOverride": "أزل مسار CLI المخصص قبل التحديث في OpenBot.",
  "error.provider.runtimeUpdateIncomplete": "لم يكتمل تحديث بيئة التشغيل.",
  "error.provider.downloadHttp": "فشل تنزيل بيئة التشغيل برمز HTTP {status}.",
  "error.provider.downloadNoData": "لم يُرجع تنزيل بيئة التشغيل أي بيانات.",
  "error.provider.downloadStalled":
    "توقف التنزيل لأنه لم تصل أي بيانات لمدة دقيقة. تحقق من الاتصال بالإنترنت، ثم حاول مرة أخرى.",
  "error.provider.downloadUnreachable":
    "تعذّر على OpenBot تنزيل أحد ملفات بيئة التشغيل. تحقق من الاتصال بالإنترنت، ثم حاول مرة أخرى.",
  "error.provider.downloadSize": "حجم تنزيل بيئة التشغيل غير متوقع.",
  "error.provider.downloadIntegrity": "فشل تنزيل بيئة التشغيل في فحص السلامة.",
  "error.provider.runtimeReplacing": "تعذّر تثبيت بيئة التشغيل لأن نسخة أخرى تستبدلها.",
  "error.provider.runtimeFilesInUse": "تعذّر تثبيت بيئة التشغيل لأن برنامجًا آخر يفتح ملفاتها. أغلقه وأعد المحاولة.",
  "error.provider.runtimeInstallFailed":
    "اكتمل التنزيل، لكن تعذّر على OpenBot تثبيت الملفات. قد يحظرها برنامج مكافحة الفيروسات أو برنامج آخر. حاول مرة أخرى.",
  "error.provider.runtimeSetupFailed": "تعذّر على OpenBot إكمال الإعداد. حاول مرة أخرى.",
  "error.provider.metadataHttp": "فشل تنزيل بيانات تعريف بيئة التشغيل برمز HTTP {status}.",
  "error.provider.metadataIntegrity": "فشلت بيانات تعريف بيئة التشغيل في فحص السلامة.",
  "error.provider.diskSpace": "لا توجد مساحة قرص فارغة كافية لهذا المزوّد.",
  "error.provider.unexpectedVersion": "أرجعت بيئة تشغيل المزوّد إصدارًا غير متوقع.",
  "error.provider.metadataNoData": "لم يُرجع تنزيل بيانات تعريف بيئة التشغيل أي بيانات.",
  "error.provider.metadataTooLarge": "بيانات تعريف بيئة التشغيل كبيرة جدًا.",
  "error.provider.requestFailed": "تعذّر على OpenBot تنزيل {url}. {reason}",
  "error.provider.installRecordMismatch": "سجل تثبيت بيئة التشغيل غير مطابق.",
  "error.provider.runtimeChecksum": "عدم تطابق المجموع الاختباري لبيئة تشغيل المزوّد.",
  "error.provider.codexReleaseShape": "إصدار Codex بتنسيق غير متوقع.",
  "error.provider.codexReleaseNoDownload": "لا يحتوي إصدار Codex على تنزيل قابل للتحقق لهذا الحاسوب.",
  "error.provider.claudeReleaseShape": "إصدار Claude بتنسيق غير متوقع.",
  "error.provider.grokReleaseVersion": "إصدار Grok برقم إصدار غير متوقع.",
  "error.provider.blockedListShape": "قائمة الإصدارات المحظورة بتنسيق غير متوقع.",
  "error.provider.releaseNoDownload": "لا يحتوي إصدار {name} على تنزيل قابل للتحقق.",
  "error.provider.releaseSizeUnknown": "حجم تنزيل الإصدار غير معروف.",
  "error.provider.releaseMetadataNotObject": "بيانات تعريف الإصدار ليست كائن JSON.",
  "error.provider.releaseCheckHttp": "فشل فحص الإصدار برمز HTTP {status}.",
  "error.provider.releaseMetadataTooLarge": "بيانات تعريف الإصدار كبيرة جدًا.",
  "error.provider.idInvalid": "يجب أن يتكوّن معرّف المزوّد من أحرف صغيرة أو أرقام أو `-` أو `_`.",
  "error.provider.baseUrlInvalid": "عنوان URL الأساسي ليس عنوان URL صالحًا.",
  "error.provider.baseUrlProtocol": "يجب أن يبدأ عنوان URL الأساسي بـ http:// أو https://.",
  "error.provider.baseUrlCredentials":
    "يجب ألا يحتوي عنوان URL الأساسي على اسم مستخدم أو كلمة مرور. ضع بيانات الاعتماد في ترويسة.",
  "error.provider.modelsRequired": "مطلوب نموذج واحد على الأقل.",
  "error.provider.modelsTooMany": "عدد النماذج كبير جدًا.",
  "error.provider.modelIdCharacter": "يحتوي معرّف نموذج على حرف غير صالح.",
  "error.provider.modelIdDuplicate": "يوجد نموذجان بالمعرّف نفسه.",
  "error.provider.contextWindowInvalid": "يجب أن تكون نافذة سياق النموذج عددًا صحيحًا من الرموز من {min} إلى {max}.",
  "error.provider.maxOutputInvalid": "يجب أن يكون الحد الأقصى لمخرجات النموذج عددًا صحيحًا من الرموز من {min} إلى {max}.",
  "error.provider.maxOutputAboveWindow": "يجب أن يكون الحد الأقصى لمخرجات النموذج أقل من نافذة السياق الخاصة به.",
  "error.provider.reasoningEffortsInvalid": "مستويات جهد التفكير للنموذج غير صالحة.",
  "error.provider.inputsInvalid": "أنواع الإدخال للنموذج غير صالحة.",
  "error.provider.headersTooMany": "عدد الترويسات كبير جدًا.",
  "error.provider.headerNameCharacter": "يحتوي اسم ترويسة على حرف لا يسمح به HTTP.",
  "error.provider.headerNameTooLong": "اسم الترويسة طويل جدًا.",
  "error.provider.headerNameDuplicate": "توجد ترويستان بالاسم نفسه.",
  "error.provider.headerValueInvalid": "قيمة الترويسة مفقودة أو طويلة جدًا.",
  "error.provider.headerValueMissing": "تحتاج الترويسة {name} إلى قيمة.",
  "error.provider.apiKeyTooLong": "مفتاح API طويل جدًا.",
  "error.provider.localOnly": "لا يمكن تغيير المزوّدين إلا على الحاسوب الذي يشغّل الوكلاء.",
  "error.provider.keyRequired": "مفتاح المزوّد مطلوب.",
  "error.provider.keyTooLong": "مفتاح المزوّد طويل جدًا.",
  "error.provider.keyInvalidCharacters": "يحتوي مفتاح المزوّد على مسافة أو حرف لا يمكن أن يحتويه المفتاح.",
  "error.provider.noModel": "لا يتوفر نموذج للمزوّد المحدد.",
  "error.provider.noModelNamed": "لا يتوفر نموذج لدى {provider}.",
  "error.provider.acpModelsNotLoaded": "تعذّر على {provider} تحميل نماذجه. أرسل رسالتك مرة أخرى.",
  "error.provider.acpNoModels": "لم تُعلن واجهة ACP CLI عن أي نماذج ACP. لن يخمّن OpenBot نموذجًا بديلًا.",
  "error.provider.endpointRemoveBusy": "انتظر حتى ينتهي الدور النشط وقائمة الانتظار قبل إزالة نقطة النهاية هذه.",
  "error.provider.codexOutdated": "إصدار Codex CLI {version} قديم جدًا. يتطلب OpenBot الإصدار 0.156.0 أو أحدث.",
  "error.provider.codexNotStarted": "عُثر على Codex CLI لكن تعذّر تشغيله.",
  "error.provider.codexNotStartedHint":
    "عُثر على Codex CLI لكن تعذّر تشغيله. شغّل `codex --version` في نافذة طرفية جديدة.",
  "error.provider.codexManagedNotStarted": "نُزّل ChatGPT لكن تعذّر تشغيله. نزّله مرة أخرى في OpenBot.",
  "error.provider.codexMissing": "لم يُنزَّل ChatGPT. نزّله في OpenBot للمتابعة.",
  "error.provider.claudeOutdated": "إصدار Claude Code {version} قديم جدًا. يتطلب OpenBot الإصدار 2.1.232 أو أحدث.",
  "error.provider.claudeNotStarted": "عُثر على Claude CLI لكن تعذّر تشغيله.",
  "error.provider.claudeNotStartedHint":
    "عُثر على Claude CLI لكن تعذّر تشغيله. شغّل `claude --version` في نافذة طرفية جديدة.",
  "error.provider.claudeManagedNotStarted": "نُزّل Claude لكن تعذّر تشغيله. نزّله مرة أخرى في OpenBot.",
  "error.provider.claudeMissing": "لم يُنزَّل Claude. نزّله في OpenBot للمتابعة.",
  "error.provider.grokOutdated": "إصدار Grok CLI {version} قديم جدًا. يتطلب OpenBot الإصدار 1.0.5 أو أحدث.",
  "error.provider.grokNotStarted": "عُثر على Grok CLI لكن تعذّر تشغيله.",
  "error.provider.grokNotStartedHint": "عُثر على Grok CLI لكن تعذّر تشغيله. شغّل `grok --version` في نافذة طرفية جديدة.",
  "error.provider.grokMissing": "لم يُنزَّل Grok. نزّله في OpenBot للمتابعة.",
  "error.provider.opencodeNotStarted": "تعذّر تشغيل OpenCode. شغّل `opencode --version` في نافذة طرفية.",
  "error.provider.opencodeMissing": "لم يُنزَّل OpenCode. نزّله في OpenBot للمتابعة.",
  "error.provider.codexVersionUnreadable": "تتعذّر قراءة إصدار Codex CLI.",
  "error.provider.claudeVersionUnreadable": "تتعذّر قراءة إصدار Claude CLI.",
  "error.provider.grokVersionUnreadable": "تتعذّر قراءة إصدار Grok CLI.",
  "error.provider.opencodeVersionUnreadable": "تتعذّر قراءة إصدار OpenCode CLI.",
  "error.provider.bunVersionUnreadable": "تتعذّر قراءة إصدار بيئة تشغيل Bun.",
  "error.provider.connectBeforeProfile": "اربط المزوّد المحدد قبل إنشاء ملف تعريف.",
  "error.provider.cliNotReady": "واجهة {provider} CLI غير جاهزة أو لم يُسجَّل الدخول إليها.",
  "error.provider.cliTimedOut": "لم يستجب {provider} في الوقت المحدد. قد يكون الحاسوب مشغولًا. سيعيد OpenBot المحاولة.",
  "error.provider.cliTimedOutRefresh":
    "لم يستجب {provider} في الوقت المحدد. قد يكون الحاسوب مشغولًا. حدّث المزوّدين لإعادة المحاولة.",
  "error.provider.stoppedBeforeStart": "توقف {provider} قبل أن تبدأ هذه الرسالة. أرسل الرسالة مرة أخرى.",
  "error.provider.sessionStartTimedOut":
    "لم يفتح {provider} محادثة جديدة في الوقت المحدد، لذلك لم تبدأ هذه الرسالة. على الكمبيوتر الذي يشغّل OpenBot، افتح المزوّدون، واختر {provider}، وانقر إعادة التشغيل. ثم حاول مرة أخرى.",
  "error.provider.sessionResumeTimedOut":
    "لم يفتح {provider} هذه المحادثة في الوقت المحدد، لذلك لم تبدأ هذه الرسالة. على الكمبيوتر الذي يشغّل OpenBot، افتح المزوّدون، واختر {provider}، وانقر إعادة التشغيل. ثم حاول مرة أخرى.",
  "error.provider.acpSessionOpenTimedOut":
    "لم يفتح {provider} هذه المحادثة في الوقت المحدد، لذلك لم تبدأ هذه الرسالة. أرسل الرسالة مرة أخرى.",
  "error.provider.serviceUnreachable":
    "لا يستطيع {provider} الاتصال بخدمته. تحقّق من اتصال الإنترنت. سيعيد OpenBot المحاولة.",
  "error.provider.serviceUnreachableRefresh":
    "لا يستطيع {provider} الاتصال بخدمته. تحقّق من اتصال الإنترنت، ثم حدّث المزوّدين.",
  "error.provider.serviceUnreachableTryAgain":
    "لا يستطيع {provider} الاتصال بخدمته. تحقّق من اتصال الإنترنت، ثم حاول مرة أخرى.",
  "error.provider.acpStartTimedOut": "لم يكتمل تشغيل {provider} خلال {seconds} ث. قد يكون الحاسوب مشغولًا.",
  "error.provider.acpModelsTimedOut": "لم يعرض {provider} نماذجه خلال {seconds} ث. قد يكون الحاسوب مشغولًا.",
  "error.provider.startStopped":
    "فشل تشغيل {provider} عدة مرات متتالية، لذا توقف OpenBot عن المحاولة. حدّث المزوّدين لإعادة المحاولة.",
  "error.provider.startPaused":
    "فشل تشغيل {provider} عدة مرات متتالية. سيحاول OpenBot مرة أخرى مع الرسالة أو المهمة الدورية التالية. للمحاولة الآن، حدّث المزوّدين.",
  "error.provider.tempDiskSpace":
    "يحتاج {provider} إلى 1 GB على الأقل من مساحة القرص الفارغة ليعمل. حرّر مساحة، ثم حدّث المزوّدين.",
  "error.provider.noCodeSignIn": "لا يمكن تسجيل الدخول إلى {provider} برمز.",
  "error.provider.codeLoginNoLink": "لم يعرض المزوّد رابط تسجيل الدخول. أعد المحاولة.",
  "error.provider.hostSignInEnded": "لم يُكمل {provider} تسجيل الدخول. أعد المحاولة.",
  "error.provider.codeLoginNotWaiting": "لا يوجد تسجيل دخول ينتظر رمزًا. ابدأ تسجيل الدخول مرة أخرى.",
  "error.provider.codeLoginBadCode": "الصق الرمز الذي تعرضه صفحة تسجيل الدخول.",
  "error.provider.codeLoginRefused": "لم يقبل المزوّد الرمز. ابدأ تسجيل الدخول مرة أخرى.",
  "error.provider.codeLoginUnsupported":
    "لا يمكن لهذا الخادم تسجيل الدخول برمز ملصوق. سجّل الدخول على حاسوب الخادم، في متصفحه.",
  "error.provider.claudeLoginNotSaved":
    "تعذّر على Claude حفظ تسجيل الدخول على جهاز Mac. أعد تشغيل جهاز Mac الذي يشغّل OpenBot، ثم اربط Claude مرة أخرى.",
  "error.provider.cliBusyRetry": "تعمل واجهة {provider} CLI على دور. انتظر حتى ينتهي، ثم أعد المحاولة.",
  "error.provider.cliSigningIn": "تُجري واجهة {provider} CLI تسجيل الدخول. أكمل تسجيل الدخول أو ألغه، ثم حدّث.",
  "error.provider.cliBusyUpdate": "تعمل واجهة {provider} CLI على دور. انتظر حتى ينتهي، ثم حدّث.",
  "error.provider.cliSelectFailed": "تعذّر على OpenBot اختيار واجهة CLI المُدارة المثبتة.",
  "error.provider.noAuthenticatedAccount": "لم يُرجع {provider} حسابًا مصادقًا عليه.",
  "error.provider.codexModelProvider":
    "يستخدم Codex على هذا الكمبيوتر مزوّد نماذج آخر، وهذا المزوّد لا يستخدم تسجيل الدخول إلى ChatGPT أو مفتاح OpenAI API. يمكن لوكلاء ChatGPT استخدام هذا المزوّد الآن. لاستخدام حساب ChatGPT، أعد مزوّد النماذج في Codex إلى OpenAI.",
  "error.provider.signInExpired": "انتهت صلاحية تسجيل دخولك إلى {provider}. سجّل الدخول مرة أخرى للمتابعة.",
  "error.provider.cliActivateFailed": "تعذّر على OpenBot تفعيل واجهة CLI المُدارة.",
  "error.provider.noMainlandChinaSignIn": "لا يوفر {provider} تسجيل دخول للصين القارية.",
  "error.provider.cliNewVersionNotStarted": "لم يبدأ تشغيل الإصدار الجديد.",
  "error.provider.cliBusyReconnect": "تعمل واجهة {provider} CLI على دور. انتظر حتى ينتهي، ثم أعد الاتصال.",
  "error.provider.cliBusySignOut": "تعمل واجهة {provider} CLI على دور. انتظر حتى ينتهي، ثم افصل الاتصال.",
  "error.provider.opencodeCredentialsRejected":
    "رفض مزوّد النموذج مفتاح API. أصلح مفتاح OpenCode في الإعدادات، أو مفتاح المزوّد باستخدام `opencode auth login`. ثم أعد المحاولة أو اختر نموذجًا آخر.\n{detail}",
  "error.provider.opencodeAuthRequired":
    "لا يملك OpenCode تسجيل دخول لمزوّد النموذج «{provider}». اختر نموذجًا يحمل التسمية Free، أو اربط المزوّد: الصق مفتاح OpenCode Go في إعدادات OpenCode، أو شغّل `opencode auth login` في نافذة طرفية. ثم أعد المحاولة.",
  "error.provider.opencodeAuthRequiredUnknown":
    "لا يملك OpenCode تسجيل دخول لمزوّد هذا النموذج. اختر نموذجًا يحمل التسمية Free، أو اربط المزوّد: الصق مفتاح OpenCode Go في إعدادات OpenCode، أو شغّل `opencode auth login` في نافذة طرفية. ثم أعد المحاولة.",
  "error.provider.opencodeProviderRefused":
    'رفض مزوّد النموذج "{provider}" الطلب. لدى OpenCode مفتاح لهذا المزوّد، لذا قد تكون الشبكة هي السبب: بعض المزوّدين يحظرون شبكات VPN أو الوكلاء أو بعض الدول. أوقف VPN أو استخدم شبكة أخرى، ثم أعد المحاولة. إذا استمر الخطأ، فقد يكون المفتاح غير صحيح: شغّل `opencode auth login` في نافذة طرفية وأدخل المفتاح مرة أخرى.',
  "error.provider.opencodeProviderKeyRefused":
    'رفض مزوّد النموذج "{provider}" مفتاح API الذي يملكه OpenCode له. شغّل `opencode auth login` في نافذة طرفية وأدخل المفتاح الصحيح لهذا المزوّد. ثم أعد المحاولة.',
  "error.provider.opencodeFreeModelRefused":
    "رفض OpenCode هذا النموذج المجاني. بعض النماذج المجانية غير متاحة في كل البلدان. اختر نموذجًا آخر يحمل التسمية Free، أو الصق مفتاح OpenCode Go في إعدادات OpenCode واختر نموذج OpenCode Go.",
  "error.provider.customEndpointKeyRefused":
    "رفضت نقطة النهاية «{provider}» مفتاح API أو الترويسات. أدخلها مرة أخرى في إعدادات الخادم ← المزوّدون، ثم أعد المحاولة.",
  "error.provider.customEndpointAccessRefused":
    "رفضت نقطة النهاية «{provider}» الطلب. قد يكون مفتاح API أو الترويسات غير صحيحة، أو لا يمكن لحسابها استخدام هذا النموذج. تحقّق منها في إعدادات الخادم ← المزوّدون، أو اختر نموذجًا آخر. ثم أعد المحاولة.",
  "error.provider.customEndpointKeyMissing":
    "تحتاج نقطة النهاية «{provider}» إلى مفتاح API. أضف المفتاح في إعدادات الخادم ← المزوّدون، ثم أعد المحاولة.",
  "error.provider.customEndpointEffortRefused":
    "رفضت نقطة النهاية «{provider}» جهد التفكير لهذا النموذج. في إعدادات الخادم ← المزوّدون، عدّل «{provider}». في جهد التفكير، أبقِ فقط المستويات التي يقبلها هذا النموذج، أو اختر بدون تفكير. ثم أعد المحاولة.",
  "error.provider.customEndpointNotFound":
    "لا يجد OpenBot العنوان {host} الخاص بنقطة النهاية «{provider}». تحقق من URL الأساسي في إعدادات الخادم ← المزوّدون. إذا كان العنوان صحيحًا، فتحقق من اتصال الشبكة في الكمبيوتر الذي يشغّل OpenBot. ثم أعد المحاولة.\n{detail}",
  "error.provider.customEndpointRefused":
    "لم تقبل نقطة النهاية «{provider}» على {host} الاتصال، أو أغلقته. تأكد من أن خادمها يعمل وأن جدار الحماية أو الوكيل لا يحظرها. ثم أعد المحاولة.\n{detail}",
  "error.provider.customEndpointCertificate":
    "لا يثق الكمبيوتر الذي يشغّل OpenBot بشهادة الأمان لنقطة النهاية «{provider}» على {host}. في إعدادات الخادم ← المزوّدون، استخدم عنوانًا له شهادة موثوقة، أو أضف الشهادة إلى ذلك الكمبيوتر. ثم أعد المحاولة.\n{detail}",
  "error.provider.customEndpointUnreachable":
    "تعذّر على OpenBot الاتصال بنقطة النهاية «{provider}» على {host}. تحقق من URL الأساسي في إعدادات الخادم ← المزوّدون، ومن اتصال الشبكة في الكمبيوتر الذي يشغّل OpenBot. ثم أعد المحاولة.\n{detail}",
  "error.provider.opencodeKeyExpired":
    "انتهت صلاحية مفتاح OpenCode API الخاص بك. أنشئ مفتاحًا جديدًا في OpenCode Console، والصقه في إعدادات OpenCode، ثم أعد المحاولة.",
  "error.provider.opencodeKeyRefused":
    "رفض OpenCode Go مفتاح API المحفوظ. ربما انتهت صلاحية المفتاح. أنشئ مفتاحًا جديدًا في OpenCode Console، والصقه في إعدادات OpenCode، ثم أعد المحاولة.",
  "error.provider.opencodeOwnGoKeyRefused":
    "لم يستخدم OpenCode المفتاح الذي حفظته في OpenBot. استخدم مفتاح OpenCode Go آخر يحتفظ به OpenCode بنفسه، ورفض OpenCode Go هذا المفتاح. لإزالة هذا المفتاح، شغّل `opencode auth logout opencode-go` في طرفية على الكمبيوتر الذي يشغّل الوكيل، واختر المفتاح. ثم حاول مرة أخرى.",
  "error.provider.opencodeGoRequestRefused":
    "رفض OpenCode Go الطلب. لا يحل مفتاح API جديد هذه المشكلة. قد لا تكون خطة OpenCode Go نشطة، أو قد يحظر OpenCode Go شبكتك: بعض الخدمات تحظر شبكات VPN أو الخوادم الوكيلة أو بعض البلدان. تأكد من أن خطتك نشطة في OpenCode Console، أو أوقف VPN، ثم حاول مرة أخرى. يمكنك أيضًا اختيار نموذج آخر.",
  "error.provider.opencodeServiceFailure":
    "تعذّر على OpenCode إكمال هذا الدور لأن خدمته المحلية فشلت. أعد المحاولة. إذا استمر الخطأ، أعد ربط OpenCode في الإعدادات.",
  "error.provider.opencodeStorageFailure":
    "تعذّر على OpenCode حفظ هذا الدور في التخزين الخاص به، لذا توقف الدور. أرسل رسالتك مرة أخرى. إذا تكرر ذلك كثيرًا، فاجعل عددًا أقل من وكلاء OpenCode يعملون في الوقت نفسه، وتأكد من وجود مساحة فارغة على القرص.",
  "error.provider.opencodeEventTooLarge":
    "توقّف OpenCode لأن أحد الوكلاء فتح ملفًا أكبر مما يستطيع التعامل معه. أوقف هذا عمل جميع وكلاء OpenCode في الوقت نفسه. أرسل رسالتك مرة أخرى. اطلب من وكلائك ألا يفتحوا ملفات أكبر من 7 ميغابايت تقريبًا.",
  "error.provider.opencodeStillStarting": "لم ينتهِ OpenCode من التحميل في الوقت المحدد. سيحاول OpenBot مرة أخرى.",
  "error.provider.opencodeRateLimited":
    "رفض مزوّد النموذج الطلب بسبب حد المعدل. انتظر بضع دقائق أو اختر نموذجًا آخر، ثم أعد المحاولة.\n{detail}",
  "error.provider.opencodeBilling":
    "رفض مزوّد النموذج الطلب بسبب فوترة الحساب. الانتظار لا يحل هذه المشكلة. أضف طريقة دفع أو رصيدًا في حساب المزوّد، أو اختر نموذجًا آخر.\n{detail}",
  "error.provider.opencodeInvalidUpload":
    "أبلغ مزوّد نموذج OpenCode عن طلب رفع غير صالح. اختر نموذجًا آخر وتابع. تحقق من المهام الدورية المحفوظة قبل إنشائها مرة أخرى.\n{detail}",
  "error.provider.opencodeUnreadableContent":
    "لا يستطيع هذا النموذج قراءة ملف أو صورة في هذه الدردشة. بدأ OpenBot جلسة OpenCode جديدة مع سجل الدردشة. أرسل رسالتك مرة أخرى بدون الملف، أو اختر نموذجًا يمكنه قراءة الملفات. إذا أضفت هذا النموذج إلى مزوّد مخصص، فألغِ تحديد «الصور» في «يقبل» في إعداداته.",
  "error.provider.opencodeOutOfMemory":
    "نفدت ذاكرة خادم النموذج لهذه المحادثة. ابدأ محادثة جديدة، أو حمّل النموذج بطول سياق أصغر وأدخل النافذة نفسها في إعدادات مزوده في OpenBot.",
  "error.provider.opencodeContextTooSmall":
    "هذه المحادثة لا تتسع في نافذة سياق النموذج. في Ollama أو LM Studio، حمّل النموذج بطول سياق أكبر، وأدخل النافذة نفسها في إعدادات مزوده في OpenBot. أو اختر نموذجًا أكبر.",
  "error.provider.opencodeTokensPerMinuteTooSmall":
    "تقبل خطة مزوّد النموذج {limit} رمزًا فقط في الدقيقة. تحتاج هذه الرسالة إلى {requested} رمزًا لأنها تتضمن أيضًا تعليمات الوكيل وأدواته. الانتظار أو رسالة أقصر لا يحل هذه المشكلة. اختر نموذجًا آخر، أو خطة أكبر في حساب المزوّد.",
  "error.provider.opencodeFreeLimit":
    "بلغت نماذج OpenCode المجانية حد الاستخدام. تشترك جميع النماذج المجانية في هذا الحد. للمتابعة، الصق مفتاح OpenCode Go في إعدادات OpenCode، أو اختر نموذجًا من مزوّد آخر.",
  "error.provider.opencodeFreeLimitResetMinutes": {
    zero: "بلغت نماذج OpenCode المجانية حد الاستخدام. تشترك جميع النماذج المجانية في هذا الحد، وهو غير مرتبط بأي حساب. يُعاد ضبطه بعد نحو {count} دقيقة. للمتابعة الآن، الصق مفتاح OpenCode Go في إعدادات OpenCode، أو اختر نموذجًا من مزوّد آخر.",
    one: "بلغت نماذج OpenCode المجانية حد الاستخدام. تشترك جميع النماذج المجانية في هذا الحد، وهو غير مرتبط بأي حساب. يُعاد ضبطه بعد نحو دقيقة واحدة. للمتابعة الآن، الصق مفتاح OpenCode Go في إعدادات OpenCode، أو اختر نموذجًا من مزوّد آخر.",
    two: "بلغت نماذج OpenCode المجانية حد الاستخدام. تشترك جميع النماذج المجانية في هذا الحد، وهو غير مرتبط بأي حساب. يُعاد ضبطه بعد نحو دقيقتين. للمتابعة الآن، الصق مفتاح OpenCode Go في إعدادات OpenCode، أو اختر نموذجًا من مزوّد آخر.",
    few: "بلغت نماذج OpenCode المجانية حد الاستخدام. تشترك جميع النماذج المجانية في هذا الحد، وهو غير مرتبط بأي حساب. يُعاد ضبطه بعد نحو {count} دقائق. للمتابعة الآن، الصق مفتاح OpenCode Go في إعدادات OpenCode، أو اختر نموذجًا من مزوّد آخر.",
    many: "بلغت نماذج OpenCode المجانية حد الاستخدام. تشترك جميع النماذج المجانية في هذا الحد، وهو غير مرتبط بأي حساب. يُعاد ضبطه بعد نحو {count} دقيقة. للمتابعة الآن، الصق مفتاح OpenCode Go في إعدادات OpenCode، أو اختر نموذجًا من مزوّد آخر.",
    other:
      "بلغت نماذج OpenCode المجانية حد الاستخدام. تشترك جميع النماذج المجانية في هذا الحد، وهو غير مرتبط بأي حساب. يُعاد ضبطه بعد نحو {count} دقيقة. للمتابعة الآن، الصق مفتاح OpenCode Go في إعدادات OpenCode، أو اختر نموذجًا من مزوّد آخر.",
  },
  "error.provider.opencodeFreeLimitResetHours": {
    zero: "بلغت نماذج OpenCode المجانية حد الاستخدام. تشترك جميع النماذج المجانية في هذا الحد، وهو غير مرتبط بأي حساب. يُعاد ضبطه بعد نحو {count} ساعة. للمتابعة الآن، الصق مفتاح OpenCode Go في إعدادات OpenCode، أو اختر نموذجًا من مزوّد آخر.",
    one: "بلغت نماذج OpenCode المجانية حد الاستخدام. تشترك جميع النماذج المجانية في هذا الحد، وهو غير مرتبط بأي حساب. يُعاد ضبطه بعد نحو ساعة واحدة. للمتابعة الآن، الصق مفتاح OpenCode Go في إعدادات OpenCode، أو اختر نموذجًا من مزوّد آخر.",
    two: "بلغت نماذج OpenCode المجانية حد الاستخدام. تشترك جميع النماذج المجانية في هذا الحد، وهو غير مرتبط بأي حساب. يُعاد ضبطه بعد نحو ساعتين. للمتابعة الآن، الصق مفتاح OpenCode Go في إعدادات OpenCode، أو اختر نموذجًا من مزوّد آخر.",
    few: "بلغت نماذج OpenCode المجانية حد الاستخدام. تشترك جميع النماذج المجانية في هذا الحد، وهو غير مرتبط بأي حساب. يُعاد ضبطه بعد نحو {count} ساعات. للمتابعة الآن، الصق مفتاح OpenCode Go في إعدادات OpenCode، أو اختر نموذجًا من مزوّد آخر.",
    many: "بلغت نماذج OpenCode المجانية حد الاستخدام. تشترك جميع النماذج المجانية في هذا الحد، وهو غير مرتبط بأي حساب. يُعاد ضبطه بعد نحو {count} ساعة. للمتابعة الآن، الصق مفتاح OpenCode Go في إعدادات OpenCode، أو اختر نموذجًا من مزوّد آخر.",
    other:
      "بلغت نماذج OpenCode المجانية حد الاستخدام. تشترك جميع النماذج المجانية في هذا الحد، وهو غير مرتبط بأي حساب. يُعاد ضبطه بعد نحو {count} ساعة. للمتابعة الآن، الصق مفتاح OpenCode Go في إعدادات OpenCode، أو اختر نموذجًا من مزوّد آخر.",
  },
  "error.provider.opencodeProviderFailed":
    "فشل مزوّد النموذج من جهته. اتصالك ليس السبب. أعد المحاولة لاحقًا أو اختر نموذجًا آخر.\n{detail}",
  "error.provider.opencodeModelUnavailable": "هذا النموذج غير متاح لك. اختر نموذجًا آخر لهذا الوكيل.\n{detail}",
  "error.provider.opencodeIncompleteReply":
    "انقطع رد النموذج أو لم يكن صالحًا. أرسل رسالتك مرة أخرى أو اختر نموذجًا آخر.\n{detail}",
  "error.provider.opencodeOutputLimit":
    "كان رد النموذج أطول من حد الإخراج ثلاث مرات، فتوقف الدور. اختر جهدًا أقل أو نموذجًا آخر، ثم أرسل رسالتك مرة أخرى.",
  "error.provider.opencodeOutputLimitEndpoint":
    "كان رد النموذج أطول من حد الإخراج ثلاث مرات، فتوقف الدور. في الإعدادات، افتح مزوّد مخصص، وانقر تعديل على نقطة النهاية هذه، واضبط أقصى إخراج أكبر لهذا النموذج. أو اختر جهدًا أقل أو نموذجًا آخر.",
  "error.provider.opencodeReasoningOverlap":
    "تعذّر على OpenCode قراءة تفكير هذا النموذج بهذا المستوى من الجهد. اختر جهدًا أقل أو نموذجًا آخر، ثم أرسل رسالتك مرة أخرى.",
  "error.provider.opencodeModelNotServed":
    "لا يوفّر مزوّد النموذج هذا النموذج لحسابك الآن. اختر نموذجًا آخر، ثم أرسل رسالتك مرة أخرى.",
  "error.provider.opencodeSafetyBlocked":
    "حظر مزوّد النموذج هذه الرسالة بسبب قواعد الأمان الخاصة به. أرسل طلبك مرة أخرى بكلمات مختلفة. إذا حظر رسائلك التالية أيضًا، فابدأ محادثة جديدة أو اختر نموذجًا آخر.",
  "error.provider.opencodeNetwork":
    "تعذّر على OpenCode الاتصال بمزوّد النموذج. تحقق من اتصال الشبكة للحاسوب الذي يشغّل OpenBot، ثم أعد المحاولة.\n{detail}",
  "error.provider.codexStateBusy": "لا يزال ChatGPT يجهّز سجله المحلي بعد تشغيل سابق. انتظر بضع دقائق، ثم أعد المحاولة.",
  "error.provider.codexWorkspaceMissing":
    "لم يقبل {provider} مساحة العمل التي اخترتها. سجّل الدخول مرة أخرى واختر حسابك الشخصي أو مساحة عمل أخرى.",
  "error.provider.codexThreadInUse":
    "تطبيق Codex آخر يفتح هذه الدردشة، مثل تطبيق Codex لسطح المكتب أو Codex CLI أو إضافة IDE. يمكن لتطبيق واحد فقط في كل مرة أن يكتب في دردشة Codex. أغلق الدردشة في ذلك التطبيق، ثم أرسل رسالتك مرة أخرى.",
  "error.provider.realtimeLimitZero":
    "أوقف Linux المزوّد لأن حد وقت المعالج في الوقت الحقيقي لدى OpenBot هو 0. يأتي هذا الحد من نظامك. ثبّت rtkit وشغّله (`rtkit-daemon`)، ثم نفّذ `systemctl --user restart xdg-desktop-portal`، ثم أعد تشغيل OpenBot. إعادة تشغيل xdg-desktop-portal وحدها لا تكفي ما دام rtkit غير مثبّت.",
  "error.provider.cpuUnsupported": "لا يمكن لمعالج هذا الكمبيوتر تشغيل هذا المزوّد. استخدم مزوّدًا آخر.",
  "error.provider.largeMemoryPages":
    "لا يمكن تشغيل هذا المزوّد على نواة Linux هذه، لأن النواة تستخدم صفحات ذاكرة أكبر من 4 KiB، كما في Raspberry Pi 5 أو Asahi Linux. استخدم نواة بصفحات 4 KiB أو مزوّدًا آخر.",
  "error.provider.ipv6Missing":
    "يحتاج هذا المزوّد إلى IPv6، وIPv6 متوقف على هذا الكمبيوتر. شغّل IPv6 ثم حاول مرة أخرى. في WSL، احذف ipv6.disable=1 من .wslconfig وشغّل wsl --shutdown.",
  "error.provider.windowsBlocked":
    "منعت إعدادات أمان Windows، مثل التحكم الذكي في التطبيقات، هذا المزوّد من البدء. استخدم مزوّدًا آخر.",
  "error.provider.opencodeDatabaseNewer":
    "تعذّر على OpenCode فتح قاعدة بياناته لأن إصدارًا أحدث من OpenCode غيّرها. حدّث OpenCode إلى الإصدار 2 أو أحدث، ثم أعد المحاولة.",
  "error.provider.grokDefaultModelNotAllowed":
    "لم يبدأ Grok لأن الإعداد allowed_models في ملف إعداداته لا يتضمن نموذجه الافتراضي. أضف النموذج الافتراضي إلى allowed_models، أو احذف allowed_models، ثم أعد المحاولة.",
  "error.provider.opencodeNoAnswer": "أنهى نموذج OpenCode الدور بدون إجابة. أعد المحاولة، أو اختر نموذجًا آخر.",
  "error.provider.opencodeReasoningWithoutAnswer":
    "أنهى نموذج OpenCode الدور بعد الاستدلال، بدون إجابة. أعد المحاولة، أو اختر نموذجًا آخر.",
  "error.provider.opencodeToolCallsAsText":
    "كتب نموذج OpenCode إجراءاته كنص ولم ينفّذها. أعد المحاولة، أو اختر نموذجًا آخر.",
  "error.provider.acpNoAnswer": "أنهى {provider} الدور بدون إجابة. أرسل الرسالة مرة أخرى، أو ابدأ دردشة جديدة.",
  "error.provider.teammateResultsNoAnswer":
    "تلقى {provider} النتائج من زملائه، ثم أنهى الدور بدون إجابة. اطلب من الوكيل أن يتابع.",
  "error.provider.noAnswerAfterSteps":
    "نفّذ {provider} بعض الخطوات، ثم أنهى الدور بدون إجابة. اسأل الوكيل عمّا فعله قبل أن ترسل الطلب نفسه مرة أخرى.",
  "error.provider.stepsWithoutAnswer":
    "نفّذ {provider} بعض الخطوات لكنه لم يُجب. اسأل الوكيل عمّا فعله قبل أن تحاول مرة أخرى.",
  "error.provider.acpRefusedNoReason": "توقف {provider} بدون إجابة. أرسل الرسالة مرة أخرى.",
  "error.provider.channelNoAnswer":
    "أنهى {provider} الدور بدون إجابة. في القناة، انقر على «متابعة» لتشغيل المهمة مرة أخرى، أو على «إعادة الإسناد» لإعطائها لعضو آخر.",
  "error.provider.acpProcessStopped": "توقف {provider} قبل أن يجيب. أرسل الرسالة مرة أخرى.",
  "error.provider.acpProcessStoppedWithOutput": "توقف {provider} قبل أن يجيب. أرسل الرسالة مرة أخرى. كتب: {detail}",
  "error.provider.lowMemoryStopped":
    "توقف {provider} بينما كانت ذاكرة هذا الخادم منخفضة. اجعل عددًا أقل من الوكلاء يعمل في الوقت نفسه، ثم أرسل الرسالة مرة أخرى.",
  "error.provider.lowMemoryStoppedHosted":
    "توقف {provider} بينما كانت ذاكرة هذا الخادم منخفضة. اجعل عددًا أقل من الوكلاء يعمل في الوقت نفسه، ثم أرسل الرسالة مرة أخرى. تمنح الخطة الأكبر الخادمَ ذاكرة أكثر.",
  "error.provider.chatgptPageFailed": "تعذّر على OpenBot فتح صفحة ربط ChatGPT.",
  "error.provider.noneReady": "لا يوجد مزوّد وكلاء جاهز.",
  "error.provider.claudeTurnActive": "انتظر انتهاء دور Claude النشط قبل تحديث سياقه.",
  "error.provider.codexLoginRequired": "يتطلب Codex تسجيل الدخول باشتراك ChatGPT. شغّل `codex login`.",
  "error.provider.cliUpdateFailed": "تعذّر على OpenBot تحديث واجهة {provider} CLI. {reason}",
  "error.provider.tryAgain": "أعد المحاولة.",
  "error.provider.noAgentProcess": "لا توجد عملية {provider} قيد التشغيل لهذا الوكيل.",
  "error.provider.stoppedBeforeAgentProcess": "توقف {provider} قبل بدء عملية الوكيل.",
  "error.provider.archiveUnreadable": "تتعذّر قراءة أرشيف بيئة التشغيل أو أنه يستخدم تنسيقًا غير مدعوم.",
  "error.provider.antigravityMissing": "لم يُنزَّل Gemini. نزّله في OpenBot للمتابعة.",
  "error.provider.antigravityNotStarted": "عُثر على خادم Gemini، لكن تتعذّر قراءة إصداره.",
  "error.provider.antigravityOverrideInvalid":
    "خادم Gemini في OPENBOT_ANTIGRAVITY_PATH غير موجود أو غير قابل للتنفيذ. صحّح المسار أو احذف المتغير، ثم أعد تشغيل OpenBot.",
  "error.provider.antigravityVersionUnreadable": "تتعذّر قراءة إصدار خادم Gemini.",
  "error.provider.antigravitySignIn": "سجّل الدخول باستخدام Google لاستخدام Gemini.",
  "error.provider.antigravityModelAtCapacity":
    "لا تتوفر لدى Google سعة متاحة لنموذج Gemini هذا الآن. حصة خطتك ليست السبب. أعد المحاولة بعد بضع دقائق، أو اختر نموذجًا آخر.\n{detail}",
  "error.provider.antigravityRateLimited":
    "رفض Gemini الطلب لبلوغ حد المعدل أو حصة الخطة. انتظر بضع دقائق أو اختر نموذجًا آخر، ثم أعد المحاولة.\n{detail}",
  "error.provider.antigravityQuotaReached":
    "تفيد Google ببلوغ حد استخدام Gemini. قد يكون الحد لنموذج واحد، لذا قد تعرض صفحة استخدام خطتك رصيدًا متبقيًا أكبر. اختر نموذج Gemini آخر، أو انتظر إعادة التعيين.\n{detail}",
  "error.provider.antigravityQuotaLocked":
    "أوقفت Google مجموعة من النماذج في خطتك حتى إعادة تعيين الحد. قد يكون لنموذج Gemini آخر الحد نفسه. انتظر إعادة التعيين، أو اختر نموذجًا من مزوّد آخر.\n{detail}",
  "error.provider.antigravityModelUnavailable":
    "لا يستطيع Gemini استخدام هذا النموذج الآن. اختر نموذجًا آخر، ثم أعد المحاولة.\n{detail}",
  "error.provider.antigravityServiceFailure":
    "لم تُكمل خدمة Gemini من Google الطلب. أعد المحاولة بعد بضع دقائق.\n{detail}",
  "error.provider.antigravitySignInRefused":
    "لم تقبل Google تسجيل الدخول إلى Gemini لهذا الطلب. أرسل رسالتك مرة أخرى. إذا استمر الخطأ، أعد ربط Gemini في الإعدادات.\n{detail}",
  "error.provider.antigravityToolFormatRefused":
    "لا يستطيع Gemini قراءة تنسيق الإدخال لأداة من أحد تطبيقاتك، لذلك لم يُجب هذا الوكيل. في المتجر، التطبيقات، أوقف تطبيقًا واحدًا في كل مرة وأرسل رسالتك مرة أخرى، أو اختر نموذجًا من مزوّد آخر.",
  "error.provider.antigravityRequestRejected":
    "رفض Gemini هذا الطلب. اختر نموذجًا آخر، ثم أرسل رسالتك مرة أخرى. إذا فشل مرة أخرى، فابدأ دردشة جديدة.\n{detail}",
  "error.provider.antigravityNetwork": "فقد Gemini الاتصال بـ Google. أرسل رسالتك مرة أخرى. ({cause})",
  "error.provider.antigravitySessionRejected":
    "رفض Gemini هذا الطلب ولم يذكر السبب. قد يسبب هذا عنصر في سجل الدردشة، مثل صورة فتحها الوكيل. بدأ OpenBot جلسة Gemini جديدة بسجل الدردشة. أعد المحاولة. إذا استمر الخطأ، اختر نموذجًا آخر.",
  "error.provider.antigravityHistoryUnreadable":
    "تعذّر على Gemini قراءة السجل المحفوظ لهذه الدردشة. بدأ OpenBot جلسة Gemini جديدة مع سجل الدردشة. أرسل رسالتك مرة أخرى.",
  "error.provider.acpTurnStuck":
    "لم يُنهِ {provider} دوره السابق، لذلك لم يقبل هذه الرسالة. بدأ OpenBot جلسة {provider} جديدة مع سجل الدردشة. أرسل رسالتك مرة أخرى.",
  "error.provider.antigravityLicenseRefused":
    "تقول Google إن حسابك لا يملك ترخيصًا لاستخدام هذا النموذج. اختر نموذجًا آخر، ثم أرسل رسالتك مرة أخرى.\n{detail}",
  "error.provider.antigravityLocationUnsupported":
    "لا تسمح Google بتشغيل Gemini من الموقع الشبكي للكمبيوتر الذي يشغّل هذا الوكيل. استخدم Gemini على كمبيوتر آخر، أو اختر مزوّدًا آخر لهذا الوكيل.\n{detail}",
  "error.provider.antigravityTurnStopped":
    "توقف Gemini بسبب خطأ. أرسل رسالتك مرة أخرى. إذا توقف مرة أخرى، فاختر نموذجًا أو مزودًا آخر.",
  "error.provider.antigravityConnectionLost": "فقد Gemini الاتصال بوكيله وتوقف. أرسل رسالة للمتابعة.",
  "error.provider.grokServiceFailure": "خدمة Grok مشغولة أو بها خطأ. أعد المحاولة بعد بضع دقائق، أو اختر نموذجًا آخر.",
  "error.provider.grokConnectionFailed":
    "لا يستطيع Grok الاتصال بخدمته. تحقق من اتصالك بالإنترنت، ثم أرسل الرسالة مرة أخرى.",
  "error.provider.grokRefused":
    "رفض نموذج Grok هذا الطلب. غيّر الطلب، أو اختر نموذجًا آخر لهذا الوكيل، ثم حاول مرة أخرى.\n{detail}",
  "error.provider.antigravityRemoteWindowsSignIn":
    "على مضيف Windows، يفتح Gemini صفحة Google على المضيف نفسه. اربط Gemini على الكمبيوتر المضيف.",
  "error.provider.cursorArchivePath": "يحتوي أرشيف Cursor على ملف غير متوقع.",
  "error.provider.cursorChecksum": "عدم تطابق المجموع الاختباري لبيئة تشغيل Cursor.",
  "error.provider.cursorReleaseShape": "إصدار Cursor بتنسيق غير متوقع.",
  "error.provider.cursorMissing": "لم يُنزَّل Cursor. نزّله في OpenBot للمتابعة.",
  "error.provider.cursorNotStarted": "عُثر على وكيل Cursor، لكن تتعذّر قراءة إصداره.",
  "error.provider.cursorVersionUnreadable": "تتعذّر قراءة إصدار وكيل Cursor.",
  "error.provider.cursorSignIn": "سجّل الدخول باستخدام Cursor أو عيّن CURSOR_API_KEY لاستخدام Cursor.",
  "error.provider.cursorSignInUnusable":
    "تعذّر على Cursor الاتصال بخادمه باستخدام تسجيل دخولك. تحقّق من اتصالك بالإنترنت، ثم سجّل الدخول إلى Cursor مرة أخرى.",
  "error.provider.copilotAccountRefused":
    "لا يسمح GitHub لهذا الحساب باستخدام Copilot CLI. لن يفيد تسجيل الدخول مرة أخرى. اطلب من مسؤول مؤسستك على GitHub تفعيل سياسة Copilot CLI، أو تحقّق من خطة Copilot الخاصة بك.",
  "error.provider.cursorNoModels":
    "لم يرسل Cursor قائمة النماذج. اختر «اتصال» لتسجيل الدخول إلى Cursor مرة أخرى. إذا بقيت هذه الرسالة، فتحقق من أن خطة Cursor تتضمن نماذج.",
  "error.provider.geminiNoModels":
    "لم يرسل Gemini قائمة النماذج. اختر «اتصال» لتسجيل الدخول باستخدام Google مرة أخرى. إذا بقيت هذه الرسالة، فتحقق من أن حسابك في Google يمكنه استخدام Gemini.",
  "error.provider.clineArchivePath": "يحتوي أرشيف Cline على مسار غير متوقع.",
  "error.provider.clinePackageMismatch": "لا تطابق حزمة Cline كتالوج بيئات التشغيل.",
  "error.provider.clineChecksum": "عدم تطابق المجموع الاختباري لبيئة تشغيل Cline.",
  "error.provider.clineLicenseChecksum": "عدم تطابق المجموع الاختباري لترخيص Cline.",
  "error.provider.clineMissing": "لم يُنزَّل Cline. نزّله في OpenBot للمتابعة.",
  "error.provider.clineOutdated": "إصدار Cline CLI {version} قديم جدًا. يتطلب OpenBot الإصدار 3.0.68 أو أحدث.",
  "error.provider.clineNotStarted": "تعذّر تشغيل Cline. شغّل `cline --version` في نافذة طرفية.",
  "error.provider.clineVersionUnreadable": "تتعذّر قراءة إصدار Cline CLI.",
  "error.provider.clineSignIn": "سجّل الدخول باستخدام Cline أو عيّن CLINE_API_KEY لاستخدام Cline.",
  "error.provider.kimiArchivePath": "يحتوي أرشيف Kimi على مسار غير متوقع.",
  "error.provider.kimiChecksum": "عدم تطابق المجموع الاختباري لبيئة تشغيل Kimi.",
  "error.provider.kimiLicenseChecksum": "عدم تطابق المجموع الاختباري لترخيص Kimi.",
  "error.provider.kimiMissing": "لم يُنزَّل Kimi. نزّله في OpenBot للمتابعة.",
  "error.provider.kimiOutdated": "إصدار Kimi CLI {version} قديم جدًا. يتطلب OpenBot الإصدار 1.52.0 أو أحدث.",
  "error.provider.kimiNotStarted": "تعذّر تشغيل Kimi. شغّل `kimi --version` في نافذة طرفية.",
  "error.provider.kimiVersionUnreadable": "تتعذّر قراءة إصدار Kimi CLI.",
  "error.provider.kimiSignIn": "سجّل الدخول باستخدام Kimi Code لاستخدام Kimi.",
  "error.provider.devinSignIn": "سجّل الدخول باستخدام Devin لاستخدام Devin.",
  "error.provider.copilotSignIn": "سجّل الدخول باستخدام GitHub أو عيّن COPILOT_GITHUB_TOKEN لاستخدام GitHub Copilot.",
  "error.provider.mistralSignIn": "سجّل الدخول باستخدام Mistral أو عيّن MISTRAL_API_KEY لاستخدام Mistral.",
  "error.provider.hermesMissing": "Hermes Agent غير مثبت. ثبّته، ثم أعد المحاولة.",
  "error.provider.hermesNotStarted": "تعذّر تشغيل Hermes Agent. شغّل `hermes --version` في نافذة طرفية.",
  "error.provider.hermesVersionUnreadable": "تتعذّر قراءة إصدار Hermes Agent.",
  "error.provider.hermesSignIn":
    "سجّل الدخول باستخدام Nous Portal، أو شغّل `hermes setup` في نافذة طرفية، لاستخدام Hermes.",
  "error.provider.hermesTurnFailed":
    "لم يتمكن Hermes من إنهاء هذا الدور. إذا ذكر ردّه سببًا، فاتبع ما يقوله. وإلا فقد يكون أحد خوادم MCP لهذا الوكيل غير متاح: تحقق منه في المتجر، التطبيقات، ثم أرسل رسالتك مرة أخرى.",
  "error.provider.hermesProviderFailed":
    "لم يتمكن Hermes من إنهاء هذا الدور لأن مزوّد النموذج أعاد خطأً. اتبع ما تقوله رسالة المزوّد أدناه، أو اختر نموذجًا آخر لهذا الوكيل، ثم أرسل رسالتك مرة أخرى.\n{detail}",
  "error.provider.hermesRefused":
    "رفض Hermes هذه الرسالة قبل أن تبدأ. أرسلها مرة أخرى. إذا رفض Hermes كل رسالة، فأعد تشغيل OpenBot على الكمبيوتر الذي يشغّل هذا الوكيل.",
  "error.provider.hermesConnectionLost":
    "فقد Hermes اتصاله أثناء هذه الرسالة، لذا لا يعرف ما إذا كان العمل قد اكتمل. تحقق مما فعله الوكيل قبل أن ترسل الرسالة مرة أخرى.",
  "error.provider.hermesModelSwitchFailed":
    "تعذّر على Hermes التبديل إلى هذا النموذج. تحقّق من اسم النموذج واسم المزوّد في رسالتك، أو اختر نموذجًا لهذا الوكيل من منتقي النماذج.",
  "error.provider.copilotThinkingRejected":
    "تعذّر على GitHub Copilot استخدام هذا النموذج: لم يقبل النموذج إعداد التفكير. اختر نموذجًا آخر لهذا الوكيل، ثم أرسل رسالتك مرة أخرى.",
  "error.provider.copilotAnswerIncomplete":
    "توقف النموذج قبل أن تكتمل إجابته. أرسل رسالتك مرة أخرى، أو اختر نموذجًا آخر لهذا الوكيل.",
  "error.provider.usageLimitReached": "بلغ الحساب حد الاستخدام.",
  "error.provider.claudeContextFull":
    "أصبحت هذه الدردشة طويلة جدًا على Claude. بدأ OpenBot جلسة Claude Code جديدة بسجل الدردشة. أعد المحاولة.",
  "error.provider.codexContextFull":
    "أصبحت هذه الدردشة طويلة جدًا بالنسبة إلى {provider}. بدأ OpenBot جلسة {provider} جديدة مع سجل الدردشة الأخير. أرسل رسالتك مرة أخرى. إذا ظهرت هذه الرسالة مرة أخرى، فافتح إعدادات الوكيل وابدأ دردشة جديدة.",
  "error.provider.codexContextRestarted":
    "أصبحت هذه الدردشة طويلة جدًا بالنسبة إلى {provider}. بدأ OpenBot جلسة {provider} جديدة مع سجل الدردشة الأخير وأرسل رسالتك مرة أخرى.",
  "error.provider.claudeApiKeyNoCredit":
    "لا يوجد رصيد API في مفتاح Anthropic API. لا تدفع خطة Claude مقابل الطلبات التي تستخدم مفتاح API. أضف رصيدًا في Anthropic Console، أو سجّل الدخول إلى Claude في الإعدادات واختر حساب Claude في قائمة نموذج الوكيل.",
  "error.provider.claudeAccountNoCredit":
    "رصيد حسابك على Claude منخفض جدًا. بعض الطلبات، مثل الوضع السريع، تستخدم أرصدة الاستخدام حتى إذا بقي استخدام في خطة Claude. أضف أرصدة استخدام في حسابك على Claude، أو اختر نموذجًا آخر في قائمة نموذج الوكيل.",
  "error.provider.claudeExternalApiKeyRefused":
    "يستخدم Claude Code مفتاح Anthropic API غير صالح بدلًا من خطة Claude الخاصة بك. أزل المفتاح من إعدادات Claude Code أو من متغيرات البيئة، ثم أعد تشغيل OpenBot.",
  "error.provider.claudeCustomEndpointBilling":
    "يرسل Claude Code الطلبات إلى {host}، لا إلى Anthropic: إعدادات Claude Code أو متغيرات البيئة تحدد عنوان API هذا. رفض {host} الطلب بسبب رصيد الحساب، لا بسبب خطة Claude. أضف رصيدًا إلى حسابك على {host}، أو اختر نموذجًا آخر في قائمة نموذج الوكيل.\n{detail}",
  "error.provider.claudeServiceBlocked":
    "حظرت خدمة Claude هذا الطلب. عادةً تكون هذه مشكلة قصيرة من جهة Claude، وليست مشكلة في حسابك. أرسل الرسالة مرة أخرى بعد بضع دقائق.",
  "error.provider.foreignReasoning":
    "لم يقبل {provider} الاستدلال السابق في هذه الدردشة، لأن حسابًا أو مفتاح API مختلفًا استلمه. بدأ OpenBot جلسة {provider} جديدة بسجل الدردشة. أعد المحاولة.",
  "error.provider.blankHistoryText":
    "لم يقبل النموذج هذه الدردشة، لأن سجلها المحفوظ يحتوي على رسالة فارغة. بدأ OpenBot جلسة {provider} جديدة بسجل الدردشة. أعد المحاولة.",
  "error.provider.codexHistoryItemMissing":
    "لم يتمكن Codex من متابعة هذه الدردشة، لأن عنصرًا في سجله المحفوظ مفقود. بدأ OpenBot جلسة Codex جديدة بسجل الدردشة. أعد المحاولة.",
  "error.provider.codexRequestRefused":
    "رفض {provider} طلب هذه الدردشة ولم يذكر السبب. قد يحدث هذا في دردشة طويلة تحتوي على صور كثيرة. بدأ OpenBot جلسة {provider} جديدة مع سجل الدردشة. حاول مرة أخرى.",
  "error.provider.codexSafetyBlocked":
    "حظر {provider} هذه الرسالة بسبب قواعد الأمان الخاصة به: {reason} لم يعد الوكيل يرى هذه الرسالة، لذلك لن تمنع رسائلك التالية. أرسل طلبك مرة أخرى بكلمات مختلفة.",
  "error.provider.codexSafetyBlockedKept":
    "حظر {provider} هذه الرسالة بسبب قواعد الأمان الخاصة به: {reason} إذا حظر {provider} رسائلك التالية أيضًا، فابدأ دردشة جديدة.",
  "error.provider.claudeSafetyBlocked":
    "حظر {provider} هذه الرسالة بسبب قواعد الأمان الخاصة به. لم يعد الوكيل يرى هذه الرسالة، لذلك لن تمنع رسائلك التالية. أرسل طلبك مرة أخرى بكلمات مختلفة.",
  "error.provider.claudeSafetyBlockedKept":
    "حظر {provider} هذه الرسالة بسبب قواعد الأمان الخاصة به. إذا حظر {provider} رسائلك التالية أيضًا، فابدأ دردشة جديدة.",
  "error.provider.codexAudioRefused":
    "لا يستطيع هذا النموذج الاستماع إلى الصوت، لذلك لم يقبل الصوت في هذه الدردشة. بدأ OpenBot جلسة Codex جديدة مع سجل الدردشة. للمتابعة، أرسل طلبك مرة أخرى واطلب من الوكيل أن يعمل بدون الصوت. لفحص الصوت، اختر في قائمة نموذج الوكيل نموذجًا يستطيع الاستماع إلى الصوت.",
  "error.provider.codexAudioUnreadable":
    "لم يتمكن النموذج من قراءة الصوت في هذه الدردشة. بدأ OpenBot جلسة Codex جديدة مع سجل الدردشة. حاول مرة أخرى. إذا أرسلت ملفًا صوتيًا، فأرسل ملفًا آخر.",
  "error.provider.codexAccountSettingsUnreadable":
    "لم يتمكن Codex من تحميل إعدادات حساب ChatGPT، لذلك توقف الوكيل. أعد المحاولة. إذا توقف مرة أخرى، فاختر إعادة الاتصال لـ ChatGPT في إعدادات الخادم ← المزوّدون.",
  "error.provider.imageTooSmall":
    "لم يقبل النموذج صورة في هذه الدردشة لأن الصورة صغيرة جدًا. بدأ OpenBot جلسة {provider} جديدة مع سجل الدردشة. حاول مرة أخرى.",
  "error.provider.imageTooLarge":
    "لم يقبل النموذج صورة في هذه الدردشة لأن الصورة كبيرة جدًا. بدأ OpenBot جلسة {provider} جديدة مع سجل الدردشة. حاول مرة أخرى.",
  "error.provider.imageCountLimit":
    "لم يقبل النموذج هذه الدردشة لأن فيها صورًا كثيرة جدًا. بدأ OpenBot جلسة {provider} جديدة مع سجل الدردشة. حاول مرة أخرى.",
  "error.provider.imageCountLimitRepeated":
    "لم يقبل النموذج هذه الدردشة مرة أخرى: فيها صور كثيرة جدًا. تفتح مهمة واحدة صورًا أكثر مما يقبله هذا النموذج، لذلك لا تساعد جلسة جديدة. اختر دردشة جديدة واطلب من الوكيل أن يفتح صورًا أقل في كل خطوة، أو اختر نموذجًا يقبل صورًا أكثر.",
  "error.provider.imageUnreadable":
    "لم يتمكن النموذج من قراءة صورة في هذه الدردشة. بدأ OpenBot جلسة {provider} جديدة مع سجل الدردشة. حاول مرة أخرى. إذا أرسلت صورة، فأرسل صورة أخرى.",
  "error.provider.requestTooLarge":
    "أصبحت هذه الدردشة كبيرة جدًا بحيث لا يمكن إرسالها إلى النموذج. غالبًا ما تسبب الصور في الدردشة ذلك. بدأ OpenBot جلسة {provider} جديدة مع سجل الدردشة. حاول مرة أخرى.",
  "error.provider.opencodeSessionRejected":
    "رفض OpenCode الطلب ولم يذكر السبب. قد يحدث هذا في دردشة طويلة أو بعد تغيير النموذج. بدأ OpenBot جلسة OpenCode جديدة بسجل الدردشة. أعد المحاولة. إذا استمر الخطأ، اختر نموذجًا مختلفًا أو مستوى جهد أقل.",
  "error.provider.opencodeInputRefused":
    "رفض النموذج محتوى هذه الدردشة ولم يذكر السبب. قد يسبب ذلك ملف في الدردشة، مثل ملف PDF أو صورة. بدأ OpenBot جلسة OpenCode جديدة بسجل الدردشة. أرسل رسالتك مرة أخرى بدون الملف، أو اختر نموذجًا مختلفًا.",
  "error.provider.opencodeCompactionFailed":
    "لم يتمكن النموذج من تلخيص هذه الدردشة الطويلة لإفساح المجال في نافذة السياق. بدأ OpenBot جلسة OpenCode جديدة بسجل الدردشة. أعد المحاولة. إذا استمر الخطأ، اختر نموذجًا أقوى.",
  "error.provider.museMcpStartupFault":
    "تعذّر على Muse تشغيل خادم MCP فحظر MCP في هذه الجلسة. بدأ OpenBot جلسة Muse جديدة بسجل الدردشة. أعد المحاولة. إذا استمر الخطأ، أوقف التحكم في الحاسوب أو خادم MCP الفاشل لهذا الوكيل.",
  "error.provider.claudeSessionMissing":
    "لم يعثر Claude Code على الجلسة المحفوظة لهذه الدردشة. بدأ OpenBot جلسة Claude Code جديدة بسجل الدردشة. أعد المحاولة.",
  "error.provider.claudeMcpHistoryRefused":
    "تعذّر على النموذج قراءة استدعاء أداة سابق في هذه الدردشة. بدأ OpenBot جلسة Claude Code جديدة مع سجل الدردشة. حاول مرة أخرى. إذا استمر الخطأ، فاختر نموذجًا آخر.",
  "error.provider.opencodeSessionMissing":
    "لم يعثر OpenCode على الجلسة المحفوظة لهذه الدردشة. بدأ OpenBot جلسة OpenCode جديدة بسجل الدردشة. أعد المحاولة.",
  "error.provider.sessionTurnLimit":
    "تسمح خدمة النموذج بعدد محدد فقط من الأدوار في الجلسة الواحدة، وقد وصلت هذه الدردشة إليه. بدأ OpenBot جلسة {provider} جديدة بسجل الدردشة. أعد المحاولة.",
  "error.provider.grokSignIn": "شغّل `grok login` أو عيّن XAI_API_KEY لاستخدام Grok.",
  "error.provider.acpSignInNoStart": "لم يبدأ المزوّد، لذلك لم يبدأ تسجيل الدخول. حاول مرة أخرى، أو أعد تشغيل OpenBot.",
  "error.provider.acpSignInTimedOut": "انتهت مهلة تسجيل الدخول.",
  "error.provider.acpSignInStopped": "توقف تسجيل الدخول قبل اكتماله.",
  "error.provider.geminiNoBrowserUseCode":
    "لا يوجد متصفح على هذا الكمبيوتر لتسجيل الدخول إلى Google. اختر «تسجيل الدخول برمز»، وافتح الرابط على أي جهاز، ثم الصق الرمز.",
  "error.provider.geminiOtherDeviceUseCode":
    "لا يعرض Gemini صفحة تسجيل الدخول إلا على الكمبيوتر الذي يشغّله. اختر «تسجيل الدخول برمز»، وافتح الرابط على أي جهاز، ثم الصق الرمز.",
  "error.provider.geminiOtherDeviceAccount":
    "لا يعرض Gemini صفحة تسجيل الدخول إلا على الكمبيوتر الذي يشغّله. اختر «إضافة حساب برمز»، وافتح الرابط على أي جهاز، ثم الصق الرمز.",
  "error.provider.geminiBrowserUnavailable":
    "تعذّر على Gemini فتح صفحة تسجيل الدخول. ثبّت متصفحًا وxdg-utils، ثم اتصل من جلسة سطح مكتب على هذا المضيف. لا يمكن لخادم بلا سطح مكتب إكمال تسجيل الدخول هذا.",
  "error.provider.geminiBrowserOpenFailed":
    "تعذّر على Gemini فتح صفحة تسجيل الدخول في متصفحك. تحقق من متصفحك الافتراضي، ثم اتصل مرة أخرى.",
  "error.provider.acpSignInFailed": "لم يكتمل تسجيل الدخول.",
  "error.provider.acpSignInFailedReason": "لم يكتمل تسجيل الدخول: {reason}",
  "error.provider.acpSignInNetwork":
    "تعذّر على تسجيل الدخول الوصول إلى خادم المزوّد. تحقّق من اتصال الشبكة وإعدادات DNS في الكمبيوتر الذي يشغّل OpenBot، ثم حاول مرة أخرى.",
  "error.provider.acpSignOutFailed": "لم يكتمل تسجيل الخروج.",
  "error.provider.acpSignOutFailedReason": "لم يكتمل تسجيل الخروج: {reason}",
  "error.provider.acpSignInMethodMissing":
    "لا يوفر هذا المزوّد طريقة تسجيل الدخول هذه على هذا الحاسوب. حدّث المزوّد، ثم أعد المحاولة.",
  "error.provider.httpsSignInLinkOnly": "لا يمكن فتح سوى روابط تسجيل الدخول HTTPS في المتصفح.",
  "error.provider.geminiKeyRefused":
    "رفض Gemini مفتاح API المحفوظ. استبدل المفتاح أو أزله في الإعدادات، ثم اتصل مرة أخرى.",
  "error.provider.geminiKeyRateLimited":
    "رفض Gemini الطلب لأن مفتاح Gemini API المحفوظ بلغ حد المعدل أو حصته. يُستخدم المفتاح بدلًا من خطة Google. انتظر بضع دقائق أو اختر نموذجًا آخر، ثم أعد المحاولة. لاستخدام خطة Google، أزل المفتاح في الإعدادات.\n{detail}",
  "error.provider.geminiKeyQuotaZero":
    "ليس لمفتاح Gemini API المحفوظ حصة لهذا النموذج. يُستخدم المفتاح بدلًا من خطة Google. اختر نموذجًا آخر، أو أزل المفتاح في الإعدادات لاستخدام خطة Google.\n{detail}",
  "error.provider.geminiAccountSettingsUnreadable":
    "لا يستطيع Gemini فتح ملف إعدادات هذا الحساب، لذا لا يمكنه تسجيل الدخول. أزل هذا الحساب ثم أضفه مرة أخرى.",
  "error.provider.geminiSettingsUnreadable":
    "لا يستطيع Gemini فتح ملف إعداداته على هذا الكمبيوتر، لذا لا يمكنه تسجيل الدخول. أغلق التطبيقات الأخرى التي تستخدم Gemini، ثم أغلق OpenBot وافتحه مرة أخرى.",
  "error.provider.geminiVerificationRequired":
    "يجب أن يتحقق Google من حسابك قبل أن يتمكن Gemini من الرد. تحقق من حساب Google في متصفح، ثم أرسل رسالتك مرة أخرى.",
  "error.provider.keyProviderRefused":
    "رفض {provider} مفتاح API المحفوظ. استبدل المفتاح أو أزله في الإعدادات، ثم أعد المحاولة.",
  "error.provider.keyProviderNoBalance":
    "لا يوجد رصيد في حساب {provider} الخاص بمفتاح API المحفوظ. أضف رصيدًا إلى الحساب، ثم أعد المحاولة.",
  "error.provider.keyProviderLowCredit":
    "لا يكفي رصيد حساب {provider} الخاص بمفتاح API المحفوظ لردّ من هذا النموذج. أضف رصيدًا إلى الحساب، أو اختر نموذجًا آخر، ثم أعد المحاولة.",
  "error.provider.modelServiceRefused":
    "رفضت خدمة النموذج الطلب. اختر نموذجًا آخر، أو تحقق من صلاحية وصولك إلى هذا النموذج لدى الخدمة.",
  "error.provider.modelServiceRefusedReason":
    "رفضت خدمة النموذج الطلب: {reason}. اختر نموذجًا آخر، أو تحقق من صلاحية وصولك إلى هذا النموذج لدى الخدمة.",
  "error.provider.messageTooLarge": "أوقف OpenBot {provider} لأنه أرسل رسالة أكبر من {limit} MB.",
  "error.provider.customAgentIdInvalid":
    "يجب أن يتكوّن معرّف الوكيل من أحرف صغيرة أو أرقام أو `-`، ولا يمكن أن يكون معرّف مزوّد مدمج.",
  "error.provider.customAgentEnvInvalid":
    "يجب أن يتكوّن اسم المتغير من أحرف أو أرقام أو `_`، وألا يبدأ برقم. استخدم كل اسم مرة واحدة، و16 اسمًا كحد أقصى.",
  "error.provider.customAgentUsagePromptInvalid": "يجب أن يكون أمر الاستخدام سطرًا واحدًا من 256 حرفًا كحد أقصى.",
  "error.provider.customAgentCommandInvalid":
    "يجب أن يكون الأمر مسارًا كاملًا، أو مسارًا يبدأ بـ ~/، أو اسم أمر بلا مسافات.",
  "error.provider.customAgentArgsInvalid": "لا يمكن أن تحتوي الوسيطة على فاصل أسطر. استخدم 32 وسيطة كحد أقصى.",
  "error.provider.customAgentWindowsScript":
    "لا يقبل أمر .cmd أو .bat في وسيطاته إلا الأحرف والأرقام و - _ . , : = @ + / \\.",
  "error.provider.customAgentNotFound": "لا يستطيع OpenBot العثور على {command}. أدخل المسار الكامل للأمر.",
  "error.provider.customAgentCheckTimedOut": "لم يستجب الوكيل خلال 20 ثانية.",
  "error.provider.customAgentCheckStopped": "توقف الوكيل قبل أن يستجيب.",
  "error.provider.customAgentProtocolVersion": "يستخدم الوكيل إصدار ACP {version}. يستخدم OpenBot الإصدار 1.",
  "error.provider.customAgentCheckFailed": "لم يستجب الوكيل كوكيل ACP.",
  "error.provider.customAgentRemoveBusy": "انتظر حتى ينتهي الدور النشط وقائمة الانتظار قبل إزالة هذا الوكيل المخصص.",
  "error.provider.customAgentNone": "لا يوجد وكيل مخصص محفوظ.",
  "error.provider.customAgentsUnavailable": "لا يستطيع هذا الخادم تغيير وكلائه المخصصين. حدّث OpenBot عليه.",
  "error.provider.customAgentMissing": "هذا الوكيل المخصص لم يعد محفوظًا. اختر نموذجًا آخر.",
  "error.provider.customAgentSignIn": "سجّل الدخول بأمر الوكيل الخاص، ثم أعد المحاولة.",
  "error.provider.customAgentsReadOnly":
    "كُتب الوكلاء المخصصون المحفوظون بإصدار أحدث من OpenBot، أو تتعذّر قراءة الملف. حدّث OpenBot لتغييرهم.",
  "error.provider.customAgentNoSecureStorage":
    "لا يحتوي هذا الحاسوب على تخزين آمن، لذا لا يمكن حفظ قيم البيئة. أزلها وأعد المحاولة.",
  "error.provider.customAgentNotSaved": "هذا الوكيل المخصص غير محفوظ. حدّث القائمة وأعد المحاولة.",
  "error.provider.customAgentWorkspaceOnly": "{reason}. وضع «مساحة العمل فقط» يحظر هذا. جرّب «الوصول الكامل».",
  "error.provider.customAgentModelsNotListed": "لم يعرض {agent} نماذجه. {reason}",
  "error.provider.customAgentTooMany": "يمكنك حفظ {count} من الوكلاء المخصصين كحد أقصى.",
  "error.provider.customAgentEnvValueMissing": "أدخل قيمة لـ {name}.",
  "error.provider.off": "{provider} متوقف في OpenBot. شغّله في إعدادات المزوّد أولًا.",
  "error.provider.inUse": "يستخدم وكيل {provider}. غيّر نموذجه قبل إيقاف هذا المزوّد.",
  "error.provider.useBusy": "انتظر حتى ينتهي فحص المزوّد أو تسجيل الدخول، ثم أعد المحاولة.",
  "error.provider.useSettingsReadOnly": "تتعذّر قراءة إعدادات المزوّد المحفوظة. حدّث OpenBot قبل تغييرها.",
  "error.provider.useChangeFailed": "تعذّر على OpenBot تغيير إعداد المزوّد.",
  "error.provider.accountsUnsupported": "لا يقبل {provider} إلا حسابًا واحدًا.",
  "error.provider.accountPoolUnsupported": "لا يمكن لـ {provider} توزيع الوكلاء على عدة حسابات. اختر حساب كل وكيل.",
  "error.provider.accountNeedsConnection": "اربط {provider} قبل إضافة حساب آخر.",
  "error.provider.usageResetUnsupported": "لا يستطيع {provider} إعادة تعيين حدود الاستخدام.",
  "error.provider.signOutUnsupported": "لا يستطيع OpenBot فصل تسجيل الدخول إلى {provider}.",
  "error.provider.usageResetNotConnected": "سجّل الدخول إلى حساب {provider} هذا مرة أخرى قبل إعادة تعيين استخدامه.",
  "error.provider.accountLimit": "يقبل {provider} {limit} من الحسابات كحد أقصى.",
  "error.provider.accountNotFound": "حساب {provider} هذا غير موجود على هذا الحاسوب. حدّث وأعد المحاولة.",
  "error.provider.accountAlreadyAdded": "حساب {provider} هذا مرتبط بالفعل.",
  "error.provider.accountAlreadyAddedFromBrowser":
    "سجّل Google الدخول بحساب {provider} مرتبط بالفعل. يستخدم Google الحساب المسجّل دخوله في متصفح الويب. لإضافة حساب آخر، اختر «إضافة حساب برمز» ثم اختر الحساب في صفحة Google.",
  "error.provider.accountDefault": "لا يمكن إزالة حساب {provider} الأول.",
  "error.provider.accountUsesKey":
    "يستخدم حساب {provider} هذا مفتاح API المحفوظ وليس له تسجيل دخول. غيّر المفتاح في إعدادات الخادم ← المزوّدون.",
  "error.provider.accountNeedsKey":
    "يحتاج حساب {provider} الجديد إلى مفتاح API. حدّث OpenBot على هذا الجهاز، ثم أضف الحساب مرة أخرى.",
  "error.provider.accountKeyRefused": "لم يقبل {provider} مفتاح API هذا. تحقّق من المفتاح، ثم أعد المحاولة.",
  "error.provider.accountKeyUnreachable":
    "تعذّر على OpenBot الوصول إلى {provider} للتحقق من مفتاح API. تحقّق من اتصال الإنترنت، ثم أعد المحاولة.",
  "error.provider.accountKeySignedOut": "لم يعد {provider} يقبل مفتاح API لهذا الحساب. أدخل مفتاحًا جديدًا للحساب.",
  "error.provider.accountInUse": "يعمل وكيل على هذا الحساب. أعد المحاولة عندما يتوقف الوكيل.",
  "error.provider.accountsReadOnly": "تتعذّر قراءة حسابات المزوّد المحفوظة. حدّث OpenBot قبل تغييرها.",
  "error.provider.accountSignedOut": "تم تسجيل الخروج من حساب {provider} هذا. سجّل الدخول مرة أخرى.",
  "error.provider.sessionSettingUnavailable": "هذا الإعداد غير متاح في جلسة المزوّد الحالية.",
  "error.provider.sessionSettingInvalid": "هذه القيمة غير متاحة لهذا الإعداد.",
  "error.provider.sessionSettingsBusy": "انتظر حتى ينتهي الدور الحالي قبل تغيير إعداد الجلسة.",
  "error.provider.sessionSettingsTimedOut": "لم تستجب جلسة الوكيل في الوقت المحدد. حاول مرة أخرى.",
  "error.provider.piOutdated": "إصدار Pi {version} قديم جدًا. ثبّت Pi 1.1.0 أو أحدث لدعم RPC وMCP الأصلي.",
  "error.provider.nativeMissing": "واجهة {provider} CLI غير مثبتة. نزّلها في الإعدادات.",
  "error.provider.nativeNotStarted":
    "وجد OpenBot ‏{provider} الذي ثبّتّه، لكنه لم يبدأ. حدّث {provider} أو أعد تثبيته، ثم حاول مرة أخرى.",
  "error.provider.nativeManagedNotStarted":
    "لم يبدأ {provider} على الحاسوب الذي يشغّل هذا الخادم. أعد تشغيل OpenBot على ذلك الحاسوب. إذا لم يبدأ بعد ذلك، فاختر المساعدة > الإبلاغ عن مشكلة.",
  "error.provider.nativeVersionUnreadable": "تعذّرت قراءة إصدار واجهة {provider} CLI.",
  "error.provider.piSessionBusy": "انتظر حتى ينتهي دور Pi الحالي.",
  "error.provider.acpSessionBusy": "لا يزال {provider} ينهي دورًا تم إيقافه. حاول مرة أخرى بعد قليل.",
  "error.provider.acpSettingsConflict": "غيّر {provider} هذه الدردشة أثناء تطبيق OpenBot لإعداداتها. حاول مرة أخرى.",
  "error.provider.acpSessionStale": "تعذّر على {provider} تحميل أحدث نسخة من هذه المحادثة. أرسل رسالتك مرة أخرى.",
  "error.provider.acpModelNotOffered":
    "لا يوفّر {provider} النموذج {model} الآن. اختر نموذجًا آخر لهذا الوكيل، ثم حاول مرة أخرى.",
  "error.provider.piStopped": "Pi لا يعمل. اربط Pi وأعد المحاولة.",
  "error.provider.piStartTimeout": "استغرق {provider} وقتًا طويلًا جدًا للبدء. أعد تشغيل {provider} لإعادة المحاولة.",
  "error.provider.piSessionMissing": "ملف جلسة Pi غير متاح على هذا الحاسوب.",
  "error.provider.piResumeCancelled": "ألغى Pi استئناف الجلسة. أعد المحاولة.",
  "error.provider.piSessionIdentity": "أرجع Pi جلسة مختلفة. لم تُستبدل الجلسة المحفوظة.",
  "error.provider.piExtensionFailed":
    "توقف Pi لأنه لم يتمكن من تحميل إضافة. أزل هذه الإضافة أو حدّثها، ثم حاول مرة أخرى. {detail}",
  "error.provider.piThreadStopped": "توقف Pi بشكل غير متوقع قبل أن ينهي هذا الدور. أرسل رسالة للمتابعة.",
  "error.provider.piModelInvalid": "اختر نموذج Pi يتضمن مزوّده.",
  "error.provider.piToolInvalid": "أرجعت الأداة نتيجة غير صالحة.",
  "error.provider.piSignIn": "استخدم /login في Pi على الحاسوب المضيف. أغلق Pi عند اكتمال تسجيل الدخول.",
  "error.provider.museBusy": "جلسة Muse مشغولة.",
  "error.provider.museStopped": "عميل Muse لا يعمل.",
  "error.provider.museUnexpectedProvider": "أرجع Muse مزوّد نموذج غير متوقع.",
  "error.provider.museNoActiveTurn": "لا يوجد لدى Muse دور نشط لتوجيهه.",
  "error.provider.museInvalidProtocol": "أرجع Muse استجابة بروتوكول غير صالحة.",
  "error.provider.museNotStarted": "لم يبدأ Muse.",
  "error.provider.museNativeWindows": "يتطلب Muse ملفًا تنفيذيًا أصليًا على Windows.",
  "error.provider.museStartTimeout": "انتهت مهلة تهيئة Muse.",
  "error.provider.museStartStopped": "توقف Muse أثناء التهيئة.",
  "error.provider.museProtocolVersion": "إصدار بروتوكول Muse غير مدعوم.",
  "error.provider.museHistoryRequired": "يجب أن يحتفظ Muse بسجل الجلسة.",
  "error.provider.museRequestUnsupported": "طلب خادم Muse غير مدعوم.",
  "error.provider.museConnectionFailed": "فشل اتصال Muse. استأنف المحادثة لاستعادة سجلها المحفوظ.",
  "error.provider.museChatStopped": "توقف Muse أثناء هذا الرد. أرسل رسالتك مرة أخرى.",
  "error.provider.museUnknownSession": "جلسة Muse غير معروفة.",
  "error.provider.museInvalidToolResult": "نتيجة أداة OpenBot غير صالحة.",
  "error.provider.museMcpRequired": "يجب أن يدعم Muse خوادم MCP للجلسة.",
  "error.provider.museSessionMismatch": "أرجع Muse جلسة مختلفة.",
  "error.provider.museCompactRejected": "لم يقبل Muse الضغط.",
  "error.provider.museTurnMismatch": "أرجع Muse دورًا مختلفًا.",
  "error.provider.museHistoryMismatch": "تداخل سجل Muse بين الجلسات.",
  "error.provider.museRecoveryFailed": "تعذّر على Muse استعادة الأحداث المفقودة.",
  "error.provider.museHistoryStalled": "لم يتقدم مؤشر سجل Muse.",
  "error.provider.museApprovalUnavailable": "لم يعرض Muse استجابة الموافقة هذه.",
  "error.provider.museHistoryOwner": "ينتمي سجل Muse إلى جلسة أخرى.",
  "error.provider.museHistoryMissing": "لم يُرجع Muse سجل الجلسة.",
  "error.provider.museEmptyInput": "يحتاج Muse إلى نص أو صورة.",
  "error.provider.museMethodUnsupported": "لا يدعم Muse {method}.",
  "error.provider.museTurnFailed": "فشل دور Muse.",
  "error.provider.museModelUnavailable":
    "لا يمكن لـ Muse استخدام هذا النموذج. قد لا يكون Muse متاحًا في البلد الذي يعمل فيه هذا الوكيل، أو قد لا يملك هذا الحساب إذنًا بالوصول إلى النموذج. اختر نموذجًا آخر، ثم حاول مرة أخرى.\n{detail}",
  "error.provider.museSavedKeyFailed":
    "تعذّر على Muse إكمال هذا الطلب. يستخدم Muse مفتاح Meta API المحفوظ، لا تسجيل دخولك. استبدل المفتاح، أو أزله في الإعدادات لاستخدام تسجيل الدخول.\n{detail}",
  "error.provider.museProfileUnsupported":
    "لا يستطيع Muse إنشاء ملف تعريف بدون الوصول إلى أدوات خارجية. استخدم مزوّدًا آخر لإنشاء ملف التعريف، ثم اختر Muse للوكيل.",
  "error.provider.museAuthUnverified": "لم يتم التحقق من مصادقة Muse. اتصل على الحاسوب المضيف، أو عيّن مفتاح Meta API.",
  "error.provider.museSignIn": "سجّل الدخول إلى Muse على الحاسوب المضيف للمتابعة.",
  "error.provider.inceptionSignIn": "أضف مفتاح Inception API للمتابعة.",
  "error.provider.deepseekSignIn": "أضف مفتاح DeepSeek API للمتابعة.",
  "error.provider.openrouterKeyLimit":
    "يتجاوز هذا الطلب حد الإنفاق لمفتاح OpenRouter API المحفوظ. تحقق من الحد في صفحة Keys في OpenRouter.",
  "error.provider.openrouterInFlightBudget":
    "بلغت طلباتك النشطة حد الإنفاق المؤقت في OpenRouter. انتظر قليلاً ثم حاول مرة أخرى.",
  "error.provider.openrouterCreditLimit":
    "رفض OpenRouter هذا الطلب. في OpenRouter، تحقق من حد مفتاح API ضمن Keys والرصيد ضمن Credits. يمكنك أيضًا تجربة نموذج أقل تكلفة.",
  "error.provider.openrouterSignIn": "أضف مفتاح OpenRouter API للمتابعة.",
  "error.provider.terminalLoginFailed":
    "تعذّر فتح نافذة طرفية لتسجيل الدخول. افتح واجهة CLI للمزوّد على هذا المضيف وسجّل الدخول فيها، ثم حدّث المزوّدين.",
  "error.provider.nativeArchiveInvalid": "لا يحتوي تنزيل المزوّد على تثبيت صالح.",
  "error.provider.nativeChecksum": "لم يجتز تثبيت المزوّد فحص السلامة.",
  "error.provider.registryUnavailable": "سجل ACP غير متاح. أعد المحاولة.",
  "error.provider.registryInvalid": "أرجع سجل ACP بيانات غير صالحة.",
  "error.provider.registryMissing": "هذا الوكيل غير موجود في سجل ACP.",
  "error.provider.registryBusy": "يجري تثبيت لهذا الوكيل بالفعل.",
  "error.provider.registryCancelled": "أُلغي تثبيت الوكيل.",
  "error.provider.registryPrerequisite": "ثبّت {tool} على المضيف قبل تثبيت هذا الوكيل.",
  "error.provider.registryBindingChanged": "تغيّر الوكيل المخصص أثناء التثبيت. أعد المحاولة.",
  "error.provider.registryInstallFailed": "فشل تثبيت الوكيل. التثبيت السابق لم يتغير.",
  "error.provider.hermesInstallFailed": "لم يُثبَّت Hermes Agent. حاول مرة أخرى، أو استخدم دليل التثبيت.",
  "error.provider.hermesNeedsGitCurl": "يحتاج Hermes Agent إلى git وcurl. ثبّتهما، ثم حاول مرة أخرى.",
  "error.provider.registryRemoveBusy": "انتظر حتى ينتهي تثبيت الوكيل وعمل ACP النشط قبل إزالته.",
} as const satisfies PartialTranslation<typeof source>;
