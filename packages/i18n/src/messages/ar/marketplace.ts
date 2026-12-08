import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/marketplace";

export const messages = {
  "marketplace.category.coding": "البرمجة",
  "marketplace.category.design": "التصميم",
  "marketplace.category.dataAnalytics": "البيانات والتحليلات",
  "marketplace.category.documents": "المستندات",
  "marketplace.category.productivity": "الإنتاجية",
  "marketplace.category.research": "البحث",
  "marketplace.category.automation": "الأتمتة",
  "marketplace.category.other": "أخرى",
  "marketplace.loadFailed": "تعذّر تحميل المتجر.",
  "marketplace.loading.skills": "جارٍ تحميل المهارات",
  "marketplace.loading.agents": "جارٍ تحميل الوكلاء",
  "marketplace.noMatch.skills": "لا توجد مهارات تطابق هذا البحث.",
  "marketplace.noMatch.agents": "لا يوجد وكلاء يطابقون هذا البحث.",
  "marketplace.loadMore": "تحميل المزيد",
  "marketplace.version": "الإصدار {version}",

  "marketplace.title": "المتجر",
  "marketplace.kinds": "أنواع محتوى المتجر",
  "marketplace.tab.agents": "الوكلاء",
  "marketplace.tab.skills": "المهارات",
  "marketplace.description.apps": "اربط الأدوات والخدمات التي يعمل بها وكلاؤك.",
  "marketplace.description.agents": "وكلاء جاهزون بتعليماتهم ومهاراتهم الخاصة.",
  "marketplace.description.skills": "تعليمات تعلّم الوكيل مهمة أو أداة.",

  "marketplace.plugins.missing": "هذه الإضافة ليست في كتالوج OpenBot.",

  "marketplace.agents.loadingDetail": "جارٍ تحميل تفاصيل الوكيل…",
  "marketplace.agents.skills": "المهارات",
  "marketplace.agents.routines": "المهام الدورية",
  "marketplace.agents.routineInactive": "غير نشطة",
  "marketplace.agents.by": "بواسطة {name}",
  "marketplace.agents.routineCount": {
    zero: "لا مهام دورية",
    one: "مهمة دورية واحدة",
    two: "مهمتان دوريتان",
    few: "{count} مهام دورية",
    many: "{count} مهمة دورية",
    other: "{count} مهمة دورية",
  },
  "marketplace.agents.yours": "وكلاؤك",
  "marketplace.agents.all": "كل الوكلاء",
  "marketplace.agents.missing": "هذا الوكيل ليس في المتجر.",
  "marketplace.agents.trust.reviewed": "أنشأه مستخدم آخر لـ OpenBot. راجعه OpenBot قبل نشره.",
  "marketplace.agents.trust.reviewedBeforeAdd":
    "أنشأه مستخدم آخر لـ OpenBot. راجعه OpenBot قبل نشره. يمكنه التصرف نيابةً عنك بعد إضافته.",
  "marketplace.agents.trust.pending": "شاركه منشئه قبل أن يراجعه OpenBot.",
  "marketplace.agents.trust.pendingBeforeAdd": "شاركه منشئه قبل أن يراجعه OpenBot. يمكنه التصرف نيابةً عنك بعد إضافته.",
  "marketplace.agents.source.pending": "لم تتم مراجعته بعد",

  "marketplace.skill.loading": "جارٍ تحميل المهارة",
  "marketplace.try.readFailed": "تعذّر على OpenBot قراءة مهارات هذا الوكيل. أعد المحاولة.",
  "marketplace.try.enable": "فعّل هذه المهارة في إعدادات الوكيل لتجربتها.",
  "marketplace.try.repair": "أصلح هذه المهارة في إعدادات الوكيل لتجربتها.",
  "marketplace.try.update": "حدّث هذه المهارة لتجربة هذا الإصدار.",
  "marketplace.try.composerUnavailable": "محرر رسائل الوكيل غير متاح.",

  "marketplace.open": "فتح {name}",
  "marketplace.tab.apps": "التطبيقات",
  "marketplace.crumbs.label": "الموقع",
  "marketplace.search.label": "البحث في المتجر",
  "marketplace.search.placeholder": "بحث",
  "marketplace.installs": {
    zero: "لا تثبيتات",
    one: "تثبيت واحد",
    two: "تثبيتان",
    few: "{installs} تثبيتات",
    many: "{installs} تثبيتًا",
    other: "{installs} تثبيت",
  },
  "marketplace.filter.clear": "مسح عوامل التصفية",
  "marketplace.noMatch.apps": "لا توجد تطبيقات تطابق هذا البحث.",
  "marketplace.noMatch.filters": "لا شيء يطابق عوامل التصفية.",
  "marketplace.noMatch.showAgents": {
    zero: "لا وكلاء للعرض",
    one: "عرض وكيل واحد",
    two: "عرض وكيلين",
    few: "عرض {count} وكلاء",
    many: "عرض {count} وكيلًا",
    other: "عرض {count} وكيل",
  },
  "marketplace.noMatch.showApps": {
    zero: "لا تطبيقات للعرض",
    one: "عرض تطبيق واحد",
    two: "عرض تطبيقين",
    few: "عرض {count} تطبيقات",
    many: "عرض {count} تطبيقًا",
    other: "عرض {count} تطبيق",
  },
  "marketplace.noMatch.showSkills": {
    zero: "لا مهارات للعرض",
    one: "عرض مهارة واحدة",
    two: "عرض مهارتين",
    few: "عرض {count} مهارات",
    many: "عرض {count} مهارة",
    other: "عرض {count} مهارة",
  },
  "marketplace.empty.agents": "لا يوجد وكلاء في المتجر بعد.",
  "marketplace.empty.apps": "لا توجد تطبيقات في المتجر بعد.",
  "marketplace.empty.skills": "لا توجد مهارات في المتجر بعد.",
  "marketplace.properties.creator": "المنشئ",
  "marketplace.properties.category": "الفئة",
  "marketplace.properties.version": "الإصدار",
  "marketplace.properties.updated": "آخر تحديث",
  "marketplace.properties.installs": "التثبيتات",

  "marketplace.agent.add": "إضافة",
  "marketplace.agent.addNamed": "إضافة {name}",
  "marketplace.agent.addAgent": "إضافة وكيل",
  "marketplace.agent.added": "مُضاف",
  "marketplace.agent.updateAvailable": "يتوفر تحديث",
  "marketplace.agent.update": "تحديث",
  "marketplace.agent.openChat": "فتح الدردشة",

  "marketplace.app.connect": "ربط",
  "marketplace.app.reconnect": "إعادة الربط",
  "marketplace.app.connectNamed": "ربط {name}",
  "marketplace.app.reconnectNamed": "إعادة ربط {name}",
  "marketplace.app.connected": "متصل",
  "marketplace.app.attention": "يحتاج إلى انتباه",
  "marketplace.app.partialTitle": "{name} غير مكتمل",
  "marketplace.app.partialDescription": "بعض تطبيقاته أو مهاراته غير مثبّتة. تثبّتها إعادة الربط.",
  "marketplace.app.pausedTitle": "{name} متوقف",
  "marketplace.app.pausedDescription": "لا يحصل الوكلاء على أدوات {name}. تشغّله إعادة الربط.",
  "marketplace.app.notConnected": "غير متصل",
  "marketplace.app.paused": "متوقف مؤقتًا",
  "marketplace.app.custom": "خادم MCP",
  "marketplace.app.githubTagline": "المستودعات والمشكلات وطلبات السحب",
  "marketplace.app.onePasswordTagline": "سجّل الدخول إلى المواقع ببيانات الدخول التي تشاركها",
  "marketplace.app.slackTagline": "الإشارات والرسائل المباشرة في Slack",
  "marketplace.app.discordTagline": "الإشارات والرسائل المباشرة في Discord",
  "marketplace.app.telegramTagline": "المجموعات والدردشات المباشرة في Telegram",
  "marketplace.app.whatsappTagline": "دردشتك الخاصة والأشخاص الذين تسمح لهم في WhatsApp",
  "marketplace.app.bitwardenTagline": "سجّل الدخول إلى المواقع ببيانات دخول من مجلد مشترك",
  "marketplace.app.protonPassTagline": "سجّل الدخول إلى المواقع ببيانات دخول من خزنة مشتركة",
  "marketplace.xApp.title": "X",
  "marketplace.xApp.tagline": "ردّ على منشور في X مع ذكر @openbot_، وسيتولى وكيل العمل",
  "marketplace.xApp.description":
    "يضيف X وكيلًا واحدًا إلى هذا الخادم، اسمه X أيضًا. في X، ردّ على أي منشور واذكر @openbot_ مع ما تريده: تلخيصه أو ترجمته أو كتابة مسودة رد أو حفظ ملاحظة أو ضبط تذكير. تقرأ إضافة OpenBot لـ Chrome المنشور وترسله إلى وكيل X، وينشر X ردك كالمعتاد. تنتظرك الإجابة في دردشة X في OpenBot. لا ينشر وكيل X أي شيء في X أبدًا، ولا يُعجب بالمنشورات، ولا يتابع أحدًا، ولا يرسل رسائل.",
  "marketplace.xApp.developer": "OpenBot",
  "marketplace.xApp.notSetUp": "غير مُعدّ",
  "marketplace.xApp.setUp": "إعداد",
  "marketplace.xApp.howTitle": "طريقة العمل",
  "marketplace.xApp.howReplyTitle": "ردّ في X.",
  "marketplace.xApp.howReply": "ردّ على أي منشور واذكر @openbot_ مع ما تريده، مثل «@openbot_ لخّص هذا».",
  "marketplace.xApp.howSendTitle": "الإضافة ترسله.",
  "marketplace.xApp.howSend":
    "تقرأ OpenBot لـ Chrome المنشور والمنشورات التي فوقه وترسلها إلى وكيل X. وينشر X ردك كالمعتاد.",
  "marketplace.xApp.howWorkTitle": "X يتولى العمل.",
  "marketplace.xApp.howWork": "تنتظرك الإجابة في دردشة X في OpenBot. لا يظهر أي شيء من OpenBot في X.",
  "marketplace.xApp.agentTitle": "الوكيل",
  "marketplace.xApp.agentDescription": "يجيب X عن كل منشور ترسله من X في دردشته الخاصة.",
  "marketplace.xApp.extensionTitle": "في Chrome",
  "marketplace.xApp.extensionDescription": "يعمل X فقط عبر إضافة OpenBot لـ Chrome.",
  "marketplace.xApp.extensionName": "OpenBot لـ Chrome",
  "marketplace.xApp.extensionNote":
    "افتح لوحتها الجانبية وسجّل الدخول إلى هذا الخادم. لا تقرأ المنشور إلا عندما تردّ مع @openbot_.",
  "marketplace.xApp.getExtension": "الحصول على الإضافة",
  "marketplace.xApp.stepExtension": "الإضافة",
  "marketplace.xApp.stepAgent": "الوكيل",
  "marketplace.xApp.next": "التالي",
  "marketplace.xApp.extensionStepTitle": "أضف OpenBot إلى Chrome",
  "marketplace.xApp.extensionStepDescription":
    "تقرأ الإضافة المنشور في X عندما تردّ مع @openbot_ وترسله إلى هذا الخادم.",
  "marketplace.xApp.extensionStepStore": "افتح صفحة OpenBot في Chrome Web Store",
  "marketplace.xApp.extensionStepAdd": "انقر على «إضافة إلى Chrome»",
  "marketplace.xApp.extensionStepSignIn": "افتح اللوحة الجانبية لـ OpenBot وسجّل الدخول إلى هذا الخادم",
  "marketplace.xApp.agentStepTitle": "أضف وكيل X",
  "marketplace.xApp.agentStepDescription": "يتلقى X المنشورات التي ترسلها من X. ويضيفه OpenBot إلى هذا الخادم.",
  "marketplace.xApp.agentDoesReceive": "يتلقى كل منشور تردّ عليه في X مع @openbot_",
  "marketplace.xApp.agentDoesWork": "يلخّص ويترجم ويكتب مسودات الردود ويحفظ الملاحظات ويضبط التذكيرات",
  "marketplace.xApp.agentDoesNoPost": "لا ينشر أبدًا في X: تنتظرك الإجابة في دردشته",
  "marketplace.xApp.addAgent": "إضافة وكيل",
  "marketplace.xApp.doneTitle": "X جاهز",
  "marketplace.xApp.doneDescription": "ردّ على منشور في X واذكر @openbot_. تنتظرك الإجابة في دردشة X.",
  "marketplace.app.onePasswordCategory": "إدارة بيانات الدخول والاعتماد",
  "marketplace.app.yourApps": "تطبيقاتك",
  "marketplace.app.off": "متوقف",
  "marketplace.app.addCustom": "إضافة مخصص",
  "marketplace.app.server": "الخادم",
  "marketplace.app.command": "الأمر",
  "marketplace.app.address": "العنوان",
  "marketplace.app.disconnect.title": "فصل {name}",
  "marketplace.app.disconnect.description": "أزل {name} ومهاراته من هذا الحاسوب. يمكنك ربطه مرة أخرى لاحقًا.",
  "marketplace.app.disconnect.action": "فصل",
  "marketplace.app.remove.title": "إزالة الخادم",
  "marketplace.app.remove.description": "لن يتمكن وكلاؤك من استخدام هذا الخادم بعد الآن. تُحذف إعداداته.",
  "marketplace.app.remove.action": "إزالة",
  "marketplace.app.remove.confirmTitle": "إزالة {name}؟",
  "marketplace.app.remove.keep": "إبقاء",
  "marketplace.app.replace.title": "استبدال {server}؟",
  "marketplace.app.replace.description":
    "لديك بالفعل خادم باسم {server}، لكنه ليس {name}. هل تريد استبداله بـ {name}؟ سيتم حذف عنوانه ومفاتيحه المحفوظة.",
  "marketplace.app.replace.action": "استبدال",
  "marketplace.app.connection": "الاتصال",
  "marketplace.app.access.use": "يمكنه الاستخدام",
  "marketplace.app.access.noAgents": "لا يوجد وكلاء",
  "marketplace.app.access.agentsOf": "الوكلاء الذين يمكنهم استخدام {name}",
  "marketplace.app.access.chooseAgents": "{name}: {summary}. اختر الوكلاء",
  "marketplace.app.access.level": "وصول {role} إلى {name}",
  "marketplace.app.setup.account": "سجّل الدخول بحساب {name} في المتصفح.",
  "marketplace.app.setup.key": "يحتاج إلى مفتاح API من حساب {name}.",
  "marketplace.app.setup.keySaved": "حُفظ {field} على {host}.",
  "marketplace.app.account.removeDescription": "يحذف OpenBot تسجيل دخول هذا الحساب على {host}.",
  "marketplace.app.setup.desktop": "يعمل في تطبيق {name} المكتبي على {address}.",
  "marketplace.app.setup.desktopConnected": "متصل بـ {address}.",
  "marketplace.app.setup.open": "لا يلزم تسجيل دخول أو مفتاح.",
  "marketplace.app.blocked.update":
    "يشغّل {host} إصدارًا أقدم من OpenBot لا يمكنه ربط التطبيقات. حدّث OpenBot على {host}، أو اطلب من مالكه تحديثه.",
  "marketplace.app.blocked.member":
    "يمكن لمالك {host} أو لمشرف فيه فقط ربط التطبيقات هناك. اطلب من أحدهم ربط {name}، أو تحديث OpenBot على {host} ليتمكن الأعضاء من ربط التطبيقات.",
  "marketplace.app.blocked.mac": "يعمل {name} فقط على جهاز Mac يشغّل OpenBot.",
  "marketplace.app.connectAgain": "الربط مرة أخرى",
  "marketplace.app.automation.askOnInstall": "طلب الوصول من macOS عند التثبيت",
  "marketplace.app.automation.title": "الوصول إلى تطبيقات Apple",
  "marketplace.app.automation.description": "يعرض macOS طلبًا واحدًا لكل تطبيق. يُفتح التطبيق المغلق للحظة، ثم يُغلق.",
  "marketplace.app.automation.request": "طلب الوصول",
  "marketplace.app.automation.allowed": "يمكن لـ OpenBot الآن التحكم في كل تطبيقات Apple.",
  "marketplace.app.automation.refused":
    "لم يمنح macOS الوصول إلى {apps}. اسمح لـ OpenBot في إعدادات النظام › الخصوصية والأمن › الأتمتة.",
  "marketplace.app.automation.failed": "تعذّر على OpenBot سؤال macOS عن {apps}. أعد المحاولة.",
  "marketplace.app.automation.app.calendar": "التقويم",
  "marketplace.app.automation.app.contacts": "جهات الاتصال",
  "marketplace.app.automation.app.mail": "البريد",
  "marketplace.app.automation.app.notes": "الملاحظات",
  "marketplace.app.automation.app.reminders": "التذكيرات",
  "marketplace.app.automation.app.messages": "الرسائل",
  "marketplace.app.automation.app.safari": "Safari",
  "marketplace.app.signInTitle": "سجّل الدخول إلى {name} مرة أخرى",
  "marketplace.app.signInDescription":
    "رفض {name} تسجيل الدخول المحفوظ. لا يمكن لوكلائك استخدامه حتى تسجّل الدخول مرة أخرى.",

  "marketplace.plugin.aave.tagline": "بيانات Aave ومعاملاتها",
  "marketplace.plugin.aave.description":
    "يساعد Aave المستخدمين على استكشاف أسواق Aave V3 وV4 المباشرة، ومراجعة مراكز المحافظ وحوكمة DAO، ومحاكاة عمليات الإقراض، وتجهيز معاملات غير احتجازية. تُعاد كل معاملة دون توقيع: تقرأ الإضافة الأسواق وتكتب الاستدعاء، وتبقى المحفظة مع المستخدم.",
  "marketplace.plugin.aave.app":
    "أسواق V3 وV4 المباشرة، ومراكز المحافظ، وحوكمة DAO، والمعاملات المجهّزة، عبر خادم MCP واحد.",
  "marketplace.plugin.aave.prompt.stablecoinYield": "أين يمكنني تحقيق أعلى عائد على العملات المستقرة في Aave الآن؟",
  "marketplace.plugin.aave.prompt.usdcRates": "أيهما يدفع أكثر مقابل USDC الآن، Aave V3 أم V4 على Ethereum؟",
  "marketplace.plugin.aave.prompt.healthFactor":
    "ما عامل الصحة للعنوان 0x0a42b2f3a0d54157dbd7cc346335a4f1909fc02c، وكم يبعد عن التصفية؟",
  "marketplace.plugin.canva.tagline": "التصاميم والأصول والتصدير",
  "marketplace.plugin.canva.description":
    "يتيح Canva للمستخدمين إنشاء التصاميم وتعديلها بالكلمات، والبحث في مكتبة تصاميمهم، ورفع الأصول وتنظيمها، والتصدير بالتنسيق الذي تحتاجه كل قناة، وترك تعليقات حيث يوجد العمل. يسجّل كل مستخدم الدخول إلى حساب Canva الخاص به، ويمكن للوكيل فعل ما يستطيعه ذلك الحساب.",
  "marketplace.plugin.canva.app":
    "إنشاء التصاميم وتعديلها، والبحث في المكتبة، وإدارة الأصول والعلامة التجارية، والتصدير، والتعليقات، عبر خادم MCP واحد.",
  "marketplace.plugin.canva.prompt.recentDesign": "اعرض لي آخر تصميم عدّلته في Canva.",
  "marketplace.plugin.canva.prompt.socialResize": "غيّر حجم ملصق الإطلاق ليناسب Instagram وصدّر النسختين بتنسيق PNG.",
  "marketplace.plugin.canva.prompt.deckFromNotes": "حوّل ملاحظات الإصدار هذه إلى عرض تقديمي في Canva من ست شرائح.",
  "marketplace.plugin.linear.tagline": "المشكلات وفرز المشاريع",
  "marketplace.plugin.linear.description":
    "يتيح Linear للوكلاء عرض المشكلات المعيّنة، وفرز قائمة الأعمال المتراكمة، وتحديث الحالات، وصياغة مشكلات جديدة في مساحة العمل التي ينتمي إليها الحساب المسجّل. يسجّل كل مستخدم الدخول إلى حساب Linear الخاص به عبر المتصفح.",
  "marketplace.plugin.linear.app":
    "البحث في المشكلات، والفرز، وتحديث الحالات، وإنشاء المشكلات، عبر خادم MCP الخاص بـ Linear مع تسجيل الدخول في المتصفح.",
  "marketplace.plugin.linear.prompt.myWeek": "ما المعيّن لي هذا الأسبوع؟",
  "marketplace.plugin.linear.prompt.backlog": "افرز قائمة الأعمال المتراكمة: ما القديم أو المحظور أو ما ليس له مالك؟",
  "marketplace.plugin.linear.prompt.newIssue": "أنشئ مشكلة لتعطّل قائمة انتظار المزامنة مع خطوات إعادة إنتاجه.",
  "marketplace.plugin.notion.tagline": "المستندات وقاعدة المعرفة",
  "marketplace.plugin.notion.description":
    "يتيح Notion للوكلاء قراءة الصفحات وكتابتها، والبحث في مساحة العمل، والاحتفاظ بملاحظات الاجتماعات والمواصفات حيث يعمل الفريق بالفعل. يسجّل كل مستخدم الدخول إلى حساب Notion الخاص به عبر المتصفح.",
  "marketplace.plugin.notion.app":
    "البحث في الصفحات وقراءتها وكتابتها والتنقل في مساحة العمل، عبر خادم MCP الخاص بـ Notion مع تسجيل الدخول في المتصفح.",
  "marketplace.plugin.notion.prompt.findSpec": "ابحث عن مواصفات الإطلاق الحالية ولخّص الأسئلة المفتوحة.",
  "marketplace.plugin.notion.prompt.meetingNotes": "حوّل هذه النقاط إلى ملاحظة اجتماع منظمة في مساحة فريقي.",
  "marketplace.plugin.notion.prompt.updateDoc": "حدّث مستند التهيئة بقائمة التحقق الجديدة للإصدار.",
  "marketplace.plugin.cobrain.tagline": "ذاكرة مشتركة لوكلاء الذكاء الاصطناعي",
  "marketplace.plugin.cobrain.description":
    "Cobrain ذاكرة بتنسيق Markdown يستطيع كل ذكاء اصطناعي تربطه قراءتها والكتابة فيها. يحمّل الوكلاء سياق العميل أو المشروع قبل العمل، ويبحثون في الملاحظات والقرارات السابقة، ويحفظون ما يتعلمونه لتبدأ السلسلة التالية من حيث انتهت السابقة. يسجّل كل مستخدم الدخول إلى حساب Cobrain الخاص به.",
  "marketplace.plugin.cobrain.app": "قراءة الملاحظات والبحث فيها وكتابتها في دماغ Cobrain عبر خادم MCP واحد.",
  "marketplace.plugin.cobrain.prompt.startSession": "حمّل سياق Cobrain لهذا المشروع قبل أن نبدأ.",
  "marketplace.plugin.cobrain.prompt.searchDecision": "ابحث في ملاحظات Cobrain عمّا قررناه بشأن التسعير.",
  "marketplace.plugin.cobrain.prompt.saveNote": "احفظ ملاحظة في Cobrain بما أنجزناه اليوم وما تبقّى.",
  "marketplace.plugin.honcho.tagline": "ذاكرتك عبر كل أدوات الذكاء الاصطناعي",
  "marketplace.plugin.honcho.description":
    "يمنح Honcho من Plastic Labs الوكلاء ذاكرة طويلة المدى عنك يمكن لأدوات الذكاء الاصطناعي الأخرى التي تربطها أن تشاركها. يحفظ الوكلاء ما يتعلمونه، ويستنتج Honcho منه نموذجًا لتفضيلاتك وأهدافك وطرق عملك. يطرح الوكلاء عليه الأسئلة قبل أن يبدؤوا. لوكلاء OpenBot ذاكرتهم الخاصة أيضًا؛ وHoncho هو الذاكرة التي تتبعك إلى الأدوات الأخرى. تذهب الرسائل التي يحفظها الوكلاء إلى حسابك في Honcho.",
  "marketplace.plugin.honcho.app": "احفظ الذاكرة طويلة المدى واستعلم عنها في مساحات عمل Honcho عبر خادم MCP واحد.",
  "marketplace.plugin.honcho.prompt.recall": "قبل أن نبدأ، اسأل Honcho عمّا يعرفه عن طريقتي المفضلة في العمل.",
  "marketplace.plugin.honcho.prompt.save": "احفظ قرارات هذه المحادثة في Honcho.",
  "marketplace.plugin.honcho.prompt.preferences": "ماذا يقول Honcho عن أسلوبي في الكتابة؟ استخدمه في هذه المسودة.",
  "marketplace.plugin.honcho.hint.apiKey": "أنشئ مفتاحًا في app.honcho.dev.",
  "marketplace.plugin.hindsight.tagline": "ذاكرة تتعلم مع الوقت",
  "marketplace.plugin.hindsight.description":
    "يمنح Hindsight من Vectorize الوكلاء ذاكرة طويلة المدى في Hindsight Cloud. يحتفظ الوكلاء بالحقائق والأحداث، ويستدعونها حسب المعنى والوقت والكيان، ويتأملون فيها لتكوين نماذج ذهنية. تُحفظ الذكريات في بنوك، ويمكن للوكلاء إنشاء بنك لكل مشروع أو شخص. لوكلاء OpenBot ذاكرتهم الخاصة أيضًا؛ وHindsight هو الذاكرة التي يمكن لأدوات الذكاء الاصطناعي الأخرى التي تربطها أن تشاركها. ما يحتفظ به الوكلاء يذهب إلى حسابك في Hindsight Cloud.",
  "marketplace.plugin.hindsight.app": "احتفظ بالذكريات واستدعها وتأمل فيها في بنوك Hindsight Cloud عبر خادم MCP واحد.",
  "marketplace.plugin.hindsight.prompt.recall": "قبل أن نبدأ، استدعِ من Hindsight ما نعرفه عن هذا المشروع.",
  "marketplace.plugin.hindsight.prompt.retain": "احتفظ في Hindsight بالقرارات والأسئلة المفتوحة من هذه المحادثة.",
  "marketplace.plugin.hindsight.prompt.reflect":
    "تأمل في ذكرياتي في Hindsight: ما الأنماط التي تراها في عملي خلال الشهر الماضي؟",
  "marketplace.plugin.hindsight.hint.apiKey": "أنشئ مفتاحًا في صفحة Connect في Hindsight Cloud.",
  "marketplace.plugin.figma.tagline": "التصاميم والنماذج الأولية",
  "marketplace.plugin.figma.description":
    "يتيح Figma للوكلاء قراءة ملفات التصميم، وفحص المكونات والأنماط والمتغيرات، وتسليم مواصفات الإنتاج للمهندسين. يتصل بخادم MCP في تطبيق Figma المكتبي على هذا الحاسوب. يستطيع الخادم قراءة التصاميم فقط؛ ودعم الكتابة قيد التطوير.",
  "marketplace.plugin.figma.app":
    "سياق التصميم والبيانات الوصفية والمتغيرات ولقطات الشاشة، عبر خادم MCP في تطبيق Figma المكتبي. للقراءة فقط حاليًا.",
  "marketplace.plugin.figma.prompt.handoff": "سلّم ملف الدفع: اعرض الشاشات والمكونات والأنماط.",
  "marketplace.plugin.figma.prompt.audit": "دقّق هذا الملف بحثًا عن تباعد وألوان غير متسقة.",
  "marketplace.plugin.figma.prompt.assets": "استخرج أيقونات التسويق بدقة 2x لحزمة التطبيق.",
  "marketplace.plugin.paper.tagline": "لوحة تصميم مبنية على HTML وCSS",
  "marketplace.plugin.paper.description":
    "يتيح Paper للوكلاء قراءة ملف التصميم المفتوح في Paper Desktop والكتابة فيه: فحص لوحات الرسم والتحديدات والأنماط المحسوبة وJSX والرموز المميزة، وإنشاء الإطارات والنصوص والأنماط أو تغييرها. ثبّت Paper Desktop، وافتحه مرة واحدة، وافتح ملفًا قبل البدء. يشغّل OpenBot واجهة Paper CLI التي يثبّتها Paper Desktop. لا يحتاج Paper إلى مفتاح. تغيّر أدوات الكتابة الملف المفتوح، لذا راجع كل عملية كتابة قبل الموافقة عليها.",
  "marketplace.plugin.paper.app":
    "يقرأ ملف Paper Desktop المفتوح ويكتب فيه، عبر خادم MCP المحلي الذي ترحّله Paper CLI. يحتاج إلى Paper Desktop مع ملف مفتوح.",
  "marketplace.plugin.paper.prompt.implement": "نفّذ إطار Paper المحدد في قاعدة الشيفرة هذه، وفق أعراف الشيفرة لدينا.",
  "marketplace.plugin.paper.prompt.codeToDesign": "استخدم الأنماط في هذا المستودع وصمّم صفحة إعدادات في Paper.",
  "marketplace.plugin.paper.prompt.tokens": "اعرض رموز التصميم في ملف Paper المفتوح وقارنها بسمتنا.",
  "marketplace.plugin.higgsfield.tagline": "صور وفيديو وصوت بالذكاء الاصطناعي",
  "marketplace.plugin.higgsfield.description":
    "يتيح Higgsfield للوكلاء إنشاء الصور والفيديو والشخصيات والصوت بنماذج Higgsfield مثل Seedance وKling وVeo وMiniMax Hailuo، والتحقق من رصيد الأرصدة، وتصفح Asset Library. تُحفظ النتائج في Assets الخاصة بالمستخدم في Higgsfield. يسجّل كل مستخدم الدخول إلى حسابه في Higgsfield عبر المتصفح. كل عملية إنشاء تستهلك أرصدة ذلك الحساب بالسعر القياسي، حتى في الخطة غير المحدودة.",
  "marketplace.plugin.higgsfield.app":
    "إنشاء الصور والفيديو والصوت، والشخصيات، والأرصدة والأصول، عبر خادم MCP الخاص بـ Higgsfield مع تسجيل الدخول في المتصفح.",
  "marketplace.plugin.higgsfield.prompt.credits": "كم لديّ من أرصدة Higgsfield؟",
  "marketplace.plugin.higgsfield.prompt.productShot": "أنشئ في Higgsfield صورة منتج لكوب خزفي على طاولة خشبية.",
  "marketplace.plugin.higgsfield.prompt.clip": "أنشئ في Higgsfield فيديو مدته 5 ثوانٍ لأمواج عند الغروب.",
  "marketplace.plugin.sunra.tagline": "صور وفيديو وصوت ونماذج ثلاثية الأبعاد بالذكاء الاصطناعي",
  "marketplace.plugin.sunra.description":
    "يتيح Sunra للوكلاء إنشاء الصور والفيديو والصوت والنماذج ثلاثية الأبعاد بنماذج مثل GPT Image وNano Banana وSeedream وFLUX وSeedance وKling وVeo، والتحقق من رصيد الأرصدة، وقراءة النتائج. تُحفظ النتائج في مشروع داخل حساب المستخدم في Sunra. يسجّل كل مستخدم الدخول إلى حسابه في Sunra عبر المتصفح. يعرض Sunra تكلفة كل عملية إنشاء أولًا، ولا يستهلك أرصدة ذلك الحساب إلا بعد تأكيدها.",
  "marketplace.plugin.sunra.app":
    "إنشاء الصور والفيديو والصوت والنماذج ثلاثية الأبعاد، والأرصدة والنتائج، عبر خادم MCP الخاص بـ Sunra مع تسجيل الدخول في المتصفح.",
  "marketplace.plugin.sunra.prompt.balance": "كم لديّ من أرصدة Sunra؟",
  "marketplace.plugin.sunra.prompt.poster": "أنشئ في Sunra ملصقًا لسوق ليلي تحت المطر، بتنسيق عمودي.",
  "marketplace.plugin.sunra.prompt.clip": "أنشئ في Sunra فيديو مدته 5 ثوانٍ لقارب ورقي على نهر. أخبرني بالتكلفة أولًا.",
  "marketplace.plugin.elevenlabs.tagline": "الكلام والأصوات ووكلاء الصوت",
  "marketplace.plugin.elevenlabs.description":
    "يتيح ElevenLabs للوكلاء تحويل النص إلى كلام، والعمل مع الأصوات، وإنشاء وكلاء صوت ElevenLabs واختبارهم ومراجعتهم ومراجعة محادثاتهم. يعود الصوت المُنشأ كرابط تنزيل صالح لمدة قصيرة. يسجّل كل مستخدم الدخول إلى حساب ElevenLabs الخاص به عبر المتصفح، وكل عملية إنشاء تستهلك أرصدة ذلك الحساب.",
  "marketplace.plugin.elevenlabs.app":
    "تحويل النص إلى كلام، والأصوات، وإدارة وكلاء الصوت، عبر خادم MCP من ElevenLabs مع تسجيل الدخول في المتصفح.",
  "marketplace.plugin.elevenlabs.prompt.speech": "اقرأ هذه الفقرة بصوت هادئ من ElevenLabs وأعطني الملف الصوتي.",
  "marketplace.plugin.elevenlabs.prompt.agents": "اعرض وكلاء الصوت لدي في ElevenLabs والصوت الذي يستخدمه كل واحد.",
  "marketplace.plugin.elevenlabs.prompt.conversations": "لخّص آخر عشر محادثات لوكيل الصوت الخاص بالدعم.",
  "marketplace.plugin.appleApps.tagline": "البريد والتقويم والمزيد على جهاز Mac",
  "marketplace.plugin.appleApps.description":
    "تتيح Apple apps للوكلاء استخدام البريد والتقويم وجهات الاتصال والتذكيرات والملاحظات والرسائل وSafari على جهاز Mac هذا. تعمل على macOS فقط. يشغّل OpenBot mcp-icloud، وهو خادم مجتمعي لم تصنعه Apple ولا OpenBot. يتحكم الخادم في التطبيقات عبر AppleScript على هذا الحاسوب، ولا يحتاج إلى حساب ولا مفتاح. عند تثبيته، يمكن لـ OpenBot أن يطلب من macOS الوصول إلى كل هذه التطبيقات دفعة واحدة، مع طلب واحد لكل تطبيق. وإن لم تفعل، يسأل macOS في أول مرة يستخدم فيها وكيل أحد التطبيقات. لتغيير ذلك لاحقًا، افتح إعدادات النظام › الخصوصية والأمن › الأتمتة. يمكن للوكلاء إرسال البريد الإلكتروني ورسائل iMessage، وتغيير الأحداث وجهات الاتصال والتذكيرات أو حذفها، لذا راجع كل عملية كتابة قبل الموافقة عليها. ما تقرؤه الأدوات، مثل نص البريد الإلكتروني، يذهب إلى مزوّد نموذج الوكيل.",
  "marketplace.plugin.appleApps.app":
    "البريد والتقويم وجهات الاتصال والتذكيرات والملاحظات والرسائل وSafari، عبر خادم mcp-icloud المحلي. يحتاج إلى macOS وإذن الأتمتة.",
  "marketplace.plugin.appleApps.prompt.unread": "لخّص بريدي غير المقروء اليوم في Apple Mail.",
  "marketplace.plugin.appleApps.prompt.today": "ما الموجود في تقويم Apple اليوم وغدًا؟",
  "marketplace.plugin.appleApps.prompt.schedule":
    "ابحث عن أحدث بريد إلكتروني عن اجتماع المشروع وأضف الاجتماع إلى تقويمي.",
  "marketplace.plugin.sentry.tagline": "الأخطاء وفرز الأعطال",
  "marketplace.plugin.sentry.description":
    "يتيح Sentry للوكلاء البحث في الأخطاء الأخيرة، وفحص تتبعات المكدس والإصدارات المتأثرة، وتلخيص ما تعطّل بعد النشر. يسجّل كل مستخدم الدخول إلى حساب Sentry الخاص به عبر المتصفح.",
  "marketplace.plugin.sentry.app":
    "البحث في الأخطاء، وفحص المشكلات، وسلامة الإصدارات، عبر خادم MCP الخاص بـ Sentry مع تسجيل الدخول في المتصفح.",
  "marketplace.plugin.sentry.prompt.newErrors": "ما الأخطاء الجديدة التي ظهرت منذ نشر الأمس؟",
  "marketplace.plugin.sentry.prompt.topCrash": "اشرح أكثر الأعطال تكرارًا في مشروع الهاتف وسببه المرجّح.",
  "marketplace.plugin.sentry.prompt.releaseHealth": "ما مدى سلامة الإصدار الحالي مقارنةً بالإصدار السابق؟",
  "marketplace.plugin.gitlab.tagline": "المشكلات وطلبات الدمج وخطوط المعالجة",
  "marketplace.plugin.gitlab.description":
    "يتيح GitLab للوكلاء البحث في المشاريع، وقراءة المشكلات وإنشائها، ومراجعة طلبات الدمج وتحديثها، وقراءة ملفات المستودع وعمليات الإيداع، وفحص خطوط معالجة CI ومهامها على GitLab.com. يسجّل كل مستخدم الدخول إلى حساب GitLab الخاص به عبر المتصفح. يحصل الوكلاء على صلاحيات المستخدم نفسها: يمكنهم دفع عمليات الإيداع، وتغيير المشكلات وطلبات الدمج، ودمجها. لخادم GitLab مستضاف ذاتيًا، أضف خادم MCP بعنوان GitLab الخاص بك متبوعًا بـ /api/v4/mcp في إعدادات خوادم MCP، ثم سجّل الدخول هناك.",
  "marketplace.plugin.gitlab.app":
    "المشاريع والمشكلات وطلبات الدمج والمستودعات وخطوط معالجة CI، عبر خادم MCP الخاص بـ GitLab مع تسجيل الدخول في المتصفح.",
  "marketplace.plugin.gitlab.prompt.reviewQueue": "ما طلبات الدمج التي تنتظر مراجعتي؟",
  "marketplace.plugin.gitlab.prompt.failedPipeline": "لماذا فشل آخر خط معالجة في الفرع الافتراضي؟",
  "marketplace.plugin.gitlab.prompt.newIssue": "أنشئ مشكلة لتعطّل قائمة انتظار المزامنة مع خطوات إعادة إنتاجه.",
  "marketplace.plugin.vercel.tagline": "عمليات النشر وسجلات البناء والمشاريع",
  "marketplace.plugin.vercel.description":
    "يتيح Vercel للوكلاء عرض المشاريع وعمليات النشر الأخيرة، وقراءة سجلات البناء ووقت التشغيل، ومعرفة سبب فشل البناء. يسجّل كل مستخدم الدخول إلى حساب Vercel الخاص به عبر المتصفح ويختار الفرق التي يمكن للوكلاء استخدامها. في تلك الفرق، يحصل الوكلاء على حقوق حساب المستخدم نفسها. ويمكنهم أيضًا تغيير متغيرات البيئة والنطاقات وسجلات DNS وعمليات النشر، وشراء النطاقات.",
  "marketplace.plugin.vercel.app":
    "المشاريع وعمليات النشر وسجلات البناء وسجلات وقت التشغيل، عبر خادم MCP الخاص بـ Vercel مع تسجيل الدخول في المتصفح.",
  "marketplace.plugin.vercel.prompt.failedBuild": "لماذا فشل آخر نشر للإنتاج؟",
  "marketplace.plugin.vercel.prompt.recentDeployments": "اعرض عمليات النشر من اليوم وحالتها.",
  "marketplace.plugin.vercel.prompt.runtimeErrors": "ما المسارات التي حدثت فيها أخطاء وقت التشغيل في الساعة الأخيرة؟",
  "marketplace.plugin.cloudflare.tagline": "Workers وDNS والتخزين والسجلات",
  "marketplace.plugin.cloudflare.description":
    "يتيح Cloudflare للوكلاء عرض Workers وسجلات DNS وR2 وD1 وKV وإدارتها عبر Cloudflare API، والاستعلام عن سجلات Workers، والبحث في وثائق Cloudflare. يسجّل كل مستخدم الدخول إلى حساب Cloudflare الخاص به عبر المتصفح. في صفحة الموافقة في Cloudflare، اختر Read only: فالخيار الافتراضي Minimal لا يتيح للوكلاء رؤية Workers أو السجلات أو سجلات DNS. مع أذونات الكتابة، يمكن للوكلاء نشر Workers وحذفها، وتغيير سجلات DNS وإعدادات الحساب الأخرى.",
  "marketplace.plugin.cloudflare.app":
    "Workers وDNS والتخزين والسجلات، عبر خادم API MCP الخاص بـ Cloudflare مع تسجيل الدخول في المتصفح.",
  "marketplace.plugin.cloudflare.prompt.workers": "ما Workers المنشورة في حساب Cloudflare الخاص بي؟",
  "marketplace.plugin.cloudflare.prompt.errors": "ما Cloudflare Workers التي سجّلت أخطاء في الساعة الأخيرة؟",
  "marketplace.plugin.cloudflare.prompt.dns": "اعرض سجلات DNS لكل منطقة في حساب Cloudflare الخاص بي.",
  "marketplace.plugin.supabase.tagline": "قواعد البيانات والسجلات ووظائف الحافة",
  "marketplace.plugin.supabase.description":
    "يتيح Supabase للوكلاء عرض المشاريع، وتشغيل SQL، وقراءة مخططات الجداول والسجلات، والتحقق من مستشاري الأمان والأداء، وإدارة وظائف الحافة والفروع، والبحث في وثائق Supabase. يسجّل كل مستخدم الدخول إلى حساب Supabase الخاص به عبر المتصفح ويختار مؤسسة. يحصل الوكلاء على وصول كامل: يمكنهم تشغيل SQL يغيّر البيانات أو يحذفها، وتطبيق عمليات الترحيل، ونشر وظائف الحافة، وإنشاء المشاريع أو إيقافها مؤقتًا.",
  "marketplace.plugin.supabase.app":
    "قواعد البيانات والسجلات ووظائف الحافة، عبر خادم MCP الخاص بـ Supabase مع تسجيل الدخول في المتصفح.",
  "marketplace.plugin.supabase.prompt.projects": "ما المشاريع الموجودة في مؤسستي على Supabase؟",
  "marketplace.plugin.supabase.prompt.tables": "اعرض جداول قاعدة بيانات Supabase وأعمدتها.",
  "marketplace.plugin.supabase.prompt.errors": "ما الأخطاء التي سجّلها مشروعي على Supabase في الساعة الأخيرة؟",
  "marketplace.plugin.context7.tagline": "وثائق المكتبات الحالية",
  "marketplace.plugin.context7.description":
    "يجلب Context7 الوثائق ومراجع API الحالية للمكتبات وأطر العمل، لتستخدم الإجابات الإصدار الذي يعمل عليه المشروع فعلًا. لا يحتاج إلى حساب ولا مفتاح.",
  "marketplace.plugin.context7.app": "البحث في وثائق المكتبات الحالية، عبر خادم Context7 MCP دون تسجيل دخول.",
  "marketplace.plugin.context7.prompt.apiCheck": "ما واجهة API الحالية للقوائم الافتراضية في إطار العمل هذا؟",
  "marketplace.plugin.context7.prompt.migrate": "ما الذي تغيّر بين الإصدارين v2 وv3 من هذا الموجّه؟",
  "marketplace.plugin.context7.prompt.example": "اعرض مثالًا حاليًا لرفع الملفات مع المصادقة.",
  "marketplace.plugin.stripe.tagline": "مراجعة المدفوعات والفوترة",
  "marketplace.plugin.stripe.description":
    "يتيح Stripe للوكلاء البحث عن المدفوعات والعملاء والفواتير، وصياغة روابط الدفع، في الحساب الذي يصل إليه المستخدم المسجّل. يسجّل كل مستخدم الدخول إلى حساب Stripe الخاص به عبر المتصفح.",
  "marketplace.plugin.stripe.app":
    "البحث عن المدفوعات والعملاء والفواتير، عبر خادم MCP الخاص بـ Stripe مع تسجيل الدخول في المتصفح.",
  "marketplace.plugin.stripe.prompt.payment": "ابحث عن هذه الدفعة واشرح سبب فشلها.",
  "marketplace.plugin.stripe.prompt.customer": "لخّص فواتير هذا العميل ورصيده المستحق.",
  "marketplace.plugin.stripe.prompt.link": "صُغ رابط دفع لخطة Pro بسعر 49 شهريًا.",
  "marketplace.plugin.revenuecat.tagline": "الاشتراكات والمنتجات وجدران الدفع",
  "marketplace.plugin.revenuecat.description":
    "يتيح RevenueCat للوكلاء قراءة إعداد اشتراكاتك داخل التطبيق وتغييره: التطبيقات والمنتجات والاستحقاقات والعروض والحزم وجدران الدفع والتجارب. ويمكن للوكلاء أيضًا البحث عن العملاء ومشترياتهم، وقراءة الرسوم البيانية والمقاييس. يوضع مفتاح API سري من RevenueCat في ترويسة Authorization واحدة. يصل المفتاح إلى مشروع واحد. بمفتاح للقراءة فقط، يمكن للوكلاء القراءة فقط. وبمفتاح كتابة، يمكن للوكلاء إرسال المنتجات إلى مراجعة App Store، ومنح العملاء استحقاقات، وحذف الحزم وقواعد الاستهداف وخطافات الويب.",
  "marketplace.plugin.revenuecat.app":
    "المنتجات والاستحقاقات والعروض وجدران الدفع والمقاييس، عبر خادم MCP الخاص بـ RevenueCat بمفتاح API سري.",
  "marketplace.plugin.revenuecat.prompt.offerings": "ما العروض والحزم الموجودة في مشروعي على RevenueCat؟",
  "marketplace.plugin.revenuecat.prompt.revenue": "كيف تغيرت إيراداتي واشتراكاتي النشطة في RevenueCat هذا الشهر؟",
  "marketplace.plugin.revenuecat.prompt.customer": "ما الاستحقاقات التي يملكها عميل RevenueCat هذا، ومتى تنتهي؟",
  "marketplace.plugin.revenuecat.hint.apiKey":
    "في لوحة تحكم RevenueCat، افتح API keys في مشروعك وأنشئ مفتاح API سريًا. يكفي مفتاح للقراءة فقط لعرض البيانات.",
  "marketplace.plugin.posthog.tagline": "تحليلات المنتج والأعلام",
  "marketplace.plugin.posthog.description":
    "يتيح PostHog للوكلاء الاستعلام عن الأحداث ومسارات التحويل، وفحص أعلام الميزات، وتلخيص ما تغيّر بعد الإصدار. يوضع مفتاح API شخصي من إعدادات المشروع في ترويسة Authorization واحدة.",
  "marketplace.plugin.posthog.app":
    "الوصول إلى الأحداث ومسارات التحويل وأعلام الميزات، عبر خادم MCP الخاص بـ PostHog مع مفتاح API شخصي.",
  "marketplace.plugin.posthog.prompt.funnel": "كيف يبدو مسار التسجيل خلال آخر 14 يومًا؟",
  "marketplace.plugin.posthog.prompt.flag": "ما أعلام الميزات المفعّلة لهذا المستخدم؟",
  "marketplace.plugin.posthog.prompt.release": "هل تغيّر التفعيل بعد إصدار الأسبوع الماضي؟",
  "marketplace.plugin.airtable.tagline": "القواعد والسجلات",
  "marketplace.plugin.airtable.description":
    "يتيح Airtable للوكلاء عرض القواعد، وقراءة السجلات وتحديثها، وتلخيص محتوى الجداول. يُمرَّر مفتاح API من صفحة الحساب إلى الخادم المحلي كمتغير بيئة واحد.",
  "marketplace.plugin.airtable.app": "عرض القواعد والوصول إلى السجلات، عبر خادم MCP محلي مع مفتاح Airtable API.",
  "marketplace.plugin.airtable.prompt.bases": "ما القواعد التي يمكنني الوصول إليها؟",
  "marketplace.plugin.airtable.prompt.records": "لخّص جدول متابعة الإطلاق.",
  "marketplace.plugin.airtable.prompt.update": "ضع علامة «منجز» على الميزات المطلقة في قاعدة خارطة الطريق.",
  "marketplace.plugin.firecrawl.tagline": "استخراج المحتوى من الويب والبحث فيه",
  "marketplace.plugin.firecrawl.description":
    "يتيح Firecrawl للوكلاء استخلاص الصفحات، واستخراج البيانات المنظمة، والبحث في الويب عبر واجهة API واحدة. يُمرَّر مفتاح API من لوحة تحكم Firecrawl إلى الخادم المحلي كمتغير بيئة واحد.",
  "marketplace.plugin.firecrawl.app":
    "استخلاص الصفحات والاستخراج والبحث في الويب، عبر خادم MCP محلي مع مفتاح Firecrawl API.",
  "marketplace.plugin.firecrawl.prompt.scrape": "استخرج جدول الأسعار من هذه الصفحة كبيانات منظمة.",
  "marketplace.plugin.firecrawl.prompt.research": "ابحث في أسعار المنافسين واذكر كل صفحة مصدر.",
  "marketplace.plugin.firecrawl.prompt.monitor": "ما الذي تغيّر في صفحة سجل التغييرات لدينا هذا الشهر؟",
  "marketplace.plugin.braveSearch.tagline": "بحث خاص في الويب",
  "marketplace.plugin.braveSearch.description":
    "يتيح Brave Search للوكلاء البحث في الويب والنتائج المحلية دون تتبع. يُمرَّر مفتاح API من لوحة تحكم Brave Search API إلى الخادم المحلي كمتغير بيئة واحد.",
  "marketplace.plugin.braveSearch.app": "البحث في الويب والبحث المحلي، عبر خادم MCP محلي مع مفتاح Brave API.",
  "marketplace.plugin.braveSearch.prompt.search": "ماذا يقول المراجعون عن إصدار إطار العمل هذا؟",
  "marketplace.plugin.braveSearch.prompt.news": "ابحث عن إعلانات اليوم في مجال هذا المنتج.",
  "marketplace.plugin.braveSearch.prompt.compare": "قارن بين هذين المورّدين مع ذكر المصادر.",
  "marketplace.plugin.obsidian.tagline": "الملاحظات في خزنتك",
  "marketplace.plugin.obsidian.description":
    "يتيح Obsidian للوكلاء البحث في ملاحظات خزنتك وقراءتها وكتابتها، لتكون الخزنة ذاكرتهم. يتصل الخادم المحلي بإضافة Local REST API في تطبيق Obsidian على هذا الحاسوب. يُمرَّر مفتاح API الخاص بالإضافة إلى الخادم المحلي كمتغير بيئة واحد. أبقِ Obsidian مفتوحًا أثناء استخدام الوكلاء له.",
  "marketplace.plugin.obsidian.app":
    "البحث في الملاحظات وقراءتها وتعديلها، عبر خادم MCP محلي مع مفتاح إضافة Local REST API.",
  "marketplace.plugin.obsidian.prompt.recall": "ماذا تقول ملاحظاتي عن القرارات في هذا المشروع؟",
  "marketplace.plugin.obsidian.prompt.save": "احفظ هذا القرار كملاحظة جديدة في خزنتي.",
  "marketplace.plugin.obsidian.prompt.log": "أضف ملخصًا لعمل اليوم إلى ملاحظة Work log.",
  "marketplace.plugin.obsidian.hint.apiKey": "في Obsidian، افتح Settings > Local REST API وانسخ مفتاح API.",
  "marketplace.plugin.resend.tagline": "البريد الإلكتروني للمعاملات",
  "marketplace.plugin.resend.description":
    "يتيح Resend للوكلاء إرسال رسائل البريد الإلكتروني للمعاملات والتحقق من التسليم عبر واجهة API واحدة. يُمرَّر مفتاح API من لوحة تحكم Resend إلى الخادم المحلي كمتغير بيئة واحد.",
  "marketplace.plugin.resend.app": "إرسال البريد الإلكتروني والتحقق من التسليم، عبر خادم MCP محلي مع مفتاح Resend API.",
  "marketplace.plugin.resend.prompt.send": "أرسل مسودة إعلان الإطلاق إلى قائمة الإصدار التجريبي.",
  "marketplace.plugin.resend.prompt.status": "هل وصل بريد الفاتورة إلى العميل؟",
  "marketplace.plugin.resend.prompt.template": "صُغ رسالة بريد لإعادة تعيين كلمة المرور للمسار الجديد.",
  "marketplace.plugin.omnisend.tagline": "التسويق عبر البريد الإلكتروني والرسائل النصية",
  "marketplace.plugin.omnisend.description":
    "يتيح Omnisend للوكلاء قراءة تقارير الحملات والنماذج، والعثور على جهات الاتصال والشرائح، وإنشاء الحملات والأتمتة وقوالب البريد والنماذج والمنتجات وتعديلها. يتصل كل مستخدم بمفتاح API من حسابه الخاص في Omnisend. يمكن للوكلاء فعل ما يسمح به المفتاح، وقد يشمل ذلك إرسال الحملات وحذف البيانات.",
  "marketplace.plugin.omnisend.app":
    "الحملات والأتمتة وجهات الاتصال والشرائح والنماذج والتقارير، عبر خادم MCP الخاص بـ Omnisend مع مفتاح API.",
  "marketplace.plugin.omnisend.prompt.lastCampaign": "كيف كان أداء حملات الأسبوع الماضي مقارنة بالأسبوع الذي قبله؟",
  "marketplace.plugin.omnisend.prompt.segment": "كم عدد جهات الاتصال في شريحة VIP، وكيف تغيّرت هذا الشهر؟",
  "marketplace.plugin.omnisend.prompt.draftCampaign": "اكتب مسودة حملة للمجموعة الجديدة، لكن لا ترسلها.",
  "marketplace.plugin.postiz.tagline": "جدولة منشورات التواصل الاجتماعي",
  "marketplace.plugin.omnisend.hint.apiKey": "في Omnisend، افتح Store settings > API keys وأنشئ مفتاحًا.",
  "marketplace.plugin.postiz.description":
    "يتيح Postiz للوكلاء عرض قنواتك على وسائل التواصل الاجتماعي، وكتابة المسودات وجدولة المنشورات ونشرها على أكثر من 30 شبكة، مثل X وLinkedIn وInstagram وTikTok. ويمكن للوكلاء أيضًا رفع الوسائط وإنشاء صور ومقاطع فيديو بالذكاء الاصطناعي. سجّل الدخول إلى حسابك في Postiz عبر المتصفح، أو الصق مفتاح API من Settings › Developers في Postiz. كل خطط Postiz السحابية تتضمن الوصول إلى API. يمكن للوكلاء نشر منشور فورًا، لذا راجع كل منشور قبل الموافقة عليه.",
  "marketplace.plugin.postiz.app":
    "القنوات والمسودات والمنشورات المجدولة والوسائط، عبر خادم MCP من Postiz بتسجيل الدخول في المتصفح أو بمفتاح API.",
  "marketplace.plugin.postiz.prompt.channels": "ما قنوات التواصل الاجتماعي المتصلة بـ Postiz؟",
  "marketplace.plugin.postiz.prompt.week": "ما المنشورات المجدولة للأسبوع القادم؟",
  "marketplace.plugin.postiz.prompt.draft": "اكتب مسودة منشور على LinkedIn عن إصدارنا الجديد، لكن لا تجدوله.",
  "marketplace.plugin.trypost.tagline": "جدولة وسائل التواصل الاجتماعي",
  "marketplace.plugin.trypost.description":
    "يتيح TryPost للوكلاء عرض قنواتك المتصلة، وكتابة المنشورات وجدولتها وإضافتها إلى قائمة الانتظار ونشرها على X وLinkedIn وInstagram وFacebook وTikTok وYouTube وThreads وBluesky وMastodon وPinterest وغيرها. ويمكن للوكلاء أيضًا قراءة التحليلات وإدارة الأفكار والموافقات وتحديد أوقات النشر. سجّل الدخول إلى حسابك في TryPost عبر المتصفح واختر مساحة عمل. يمكن للوكلاء نشر منشور فورًا، لذا راجع كل منشور قبل الموافقة عليه.",
  "marketplace.plugin.trypost.app":
    "القنوات والمنشورات وقائمة الانتظار والأفكار والتحليلات، عبر خادم MCP الخاص بـ TryPost مع تسجيل الدخول من المتصفح.",
  "marketplace.plugin.trypost.prompt.week": "ما المنشورات المجدولة لهذا الأسبوع؟",
  "marketplace.plugin.trypost.prompt.draft": "اكتب مسودة منشور على LinkedIn عن إصدارنا الجديد، لكن لا تجدوله.",
  "marketplace.plugin.trypost.prompt.analytics": "أي من منشوراتي في الشهر الماضي حصل على أكبر تفاعل؟",
  "marketplace.plugin.composio.tagline": "Gmail وSlack وGitHub وأكثر من 1000 تطبيق آخر",
  "marketplace.plugin.composio.description":
    "يربط Composio وكلاءك بـ Gmail وSlack وGitHub وأكثر من 1000 تطبيق آخر عبر خادم MCP واحد. سجّل الدخول بحساب Composio. عندما يحتاج وكيل إلى تطبيق، يطلب منك ربط ذلك التطبيق.",
  "marketplace.plugin.composio.app":
    "التطبيقات التي تربطها في حساب Composio. يطلب منك الوكيل ربط تطبيق عندما يحتاج إليه.",
  "marketplace.plugin.composio.prompt.inbox": "لخّص بريدي غير المقروء وصُغ ردودًا على الرسائل العاجلة.",
  "marketplace.plugin.composio.prompt.handoff": "انشر ملخص طلب السحب هذا في قناة فريقنا.",
  "marketplace.plugin.composio.prompt.apps": "ما التطبيقات والإجراءات التي يمكنك استخدامها عبر Composio؟",
  "marketplace.plugin.composio.hint.apiKey":
    "استخدم مفتاح Composio Connect الذي يبدأ بـ ck_. تجده في حساب Composio، ضمن Settings > Sessions & API Key. مفتاح المشروع الذي يبدأ بـ ak_ لا يعمل هنا، لأنه يحتاج إلى عنوان جلسة خاص به.",
  "marketplace.plugin.neon.tagline": "مشاريع Postgres والفروع وعمليات الترحيل",
  "marketplace.plugin.neon.description":
    "يتيح Neon للوكلاء عرض المشاريع والفروع، وتشغيل SQL، وقراءة مخططات الجداول، واختبار تغييرات المخطط على فرع مؤقت، والعثور على الاستعلامات البطيئة، والبحث في وثائق Neon. يسجّل كل مستخدم الدخول إلى حساب Neon الخاص به عبر المتصفح ويمكنه اختيار وصول للقراءة فقط عند التفويض. مع الوصول الكامل، يمكن للوكلاء تشغيل SQL يغيّر البيانات أو يحذفها، وإنشاء الفروع وقواعد البيانات والمشاريع أو إعادة تعيينها أو حذفها. يوصي Neon باستخدام خادم MCP الخاص به للتطوير والاختبار، لا لقواعد بيانات الإنتاج.",
  "marketplace.plugin.neon.app":
    "مشاريع Postgres والفروع وSQL وعمليات الترحيل، عبر خادم MCP الخاص بـ Neon مع تسجيل الدخول في المتصفح.",
  "marketplace.plugin.neon.prompt.projects": "ما المشاريع والفروع الموجودة في حساب Neon الخاص بي؟",
  "marketplace.plugin.neon.prompt.slowQueries": "ما أبطأ الاستعلامات على قاعدة بيانات Neon الخاصة بي، ولماذا؟",
  "marketplace.plugin.neon.prompt.migration": "أضف فهرسًا على جدول orders في فرع مؤقت، واعرض لي النتيجة قبل تطبيقه.",
  "marketplace.plugin.prisma.tagline": "قواعد بيانات Postgres والنسخ الاحتياطية وتطبيقات Compute",
  "marketplace.plugin.prisma.description":
    "يتيح Prisma للوكلاء عرض قواعد بيانات Prisma Postgres وإنشاءها، وقراءة المخططات، وتشغيل SQL، وعرض النسخ الاحتياطية واستعادتها إلى قاعدة بيانات جديدة، وإدارة حاويات Object Storage، وقراءة عمليات بناء Compute وسجلاتها، والبحث في وثائق Prisma. يسجّل كل مستخدم الدخول إلى حساب Prisma الخاص به عبر المتصفح ويختار مساحة عمل. يحصل الوكلاء على وصول كامل: يمكنهم تشغيل SQL يغيّر البيانات أو يحذفها، وتحديث المخططات، وحذف قواعد البيانات والحاويات، وإيقاف عمليات نشر Compute أو التراجع عنها أو حذفها.",
  "marketplace.plugin.prisma.app":
    "قواعد البيانات وSQL والنسخ الاحتياطية وتطبيقات Compute، عبر خادم MCP الخاص بـ Prisma مع تسجيل الدخول في المتصفح.",
  "marketplace.plugin.prisma.prompt.databases": "ما قواعد البيانات الموجودة في مساحة عمل Prisma الخاصة بي؟",
  "marketplace.plugin.prisma.prompt.backups": "اعرض لي كل النسخ الاحتياطية المتاحة لقاعدة بياناتي.",
  "marketplace.plugin.prisma.prompt.logs": "اعرض سجلات وقت التشغيل لآخر نشر في Compute.",
  "marketplace.plugin.netlify.tagline": "المشاريع وعمليات النشر وسجلات الطلبات",
  "marketplace.plugin.netlify.description":
    "يتيح Netlify للوكلاء عرض المشاريع وعمليات النشر، وقراءة سجلات طلبات الحافة، وإنشاء المشاريع، ونشر الشيفرة إلى مشروع موجود. يسجّل كل مستخدم الدخول إلى حساب Netlify الخاص به عبر المتصفح. يحصل الوكلاء على وصول حساب المستخدم نفسه: يمكنهم تغيير متغيرات البيئة والنماذج ووصول الزوار، وتثبيت الامتدادات أو إزالتها، وحذف عمليات إرسال النماذج ومتغيرات البيئة.",
  "marketplace.plugin.netlify.app":
    "المشاريع وعمليات النشر وسجلات الطلبات وإعدادات الموقع، عبر خادم MCP الخاص بـ Netlify مع تسجيل الدخول في المتصفح.",
  "marketplace.plugin.netlify.prompt.latestDeploy": "ما حالة آخر نشر لكل مشروع من مشاريعي على Netlify؟",
  "marketplace.plugin.netlify.prompt.errors": "ما عناوين URL في موقعي التي أعادت أخطاء خادم في اليوم الأخير؟",
  "marketplace.plugin.netlify.prompt.deploy": "انشر هذا المجلد إلى مشروعي الموجود على Netlify.",
  "marketplace.plugin.railway.tagline": "المشاريع والخدمات وعمليات النشر",
  "marketplace.plugin.railway.description":
    "يتيح Railway للوكلاء عرض المشاريع والخدمات، وإنشاء المشاريع، وإعادة نشر الخدمات، وإدارة أعلام الميزات. ويمكن للوكلاء أيضًا إسناد العمل متعدد الخطوات إلى Railway Agent، الذي يقرأ السجلات، ويكتشف سبب فشل النشر، وينشئ الخدمات، ويضبط المتغيرات. يسجّل كل مستخدم الدخول إلى حساب Railway الخاص به عبر المتصفح ويختار مساحات العمل والمشاريع التي يمكن للوكلاء استخدامها. يحصل الوكلاء على وصول كامل في تلك المشاريع: يمكنهم نشر التغييرات المجهّزة، وحذف أعلام الميزات، وتغيير الخدمات والمتغيرات وقواعد البيانات والشبكات عبر Railway Agent.",
  "marketplace.plugin.railway.app":
    "المشاريع والخدمات وعمليات النشر، عبر خادم MCP الخاص بـ Railway مع تسجيل الدخول في المتصفح.",
  "marketplace.plugin.railway.prompt.projects": "ما المشاريع والخدمات الموجودة في مساحة عمل Railway الخاصة بي؟",
  "marketplace.plugin.railway.prompt.crash": "لماذا تتعطل خدمة الواجهة الخلفية على Railway عند النشر؟",
  "marketplace.plugin.railway.prompt.redeploy": "أعد نشر خدمة API في مشروعي على Railway.",
  "marketplace.plugin.render.tagline": "الخدمات وعمليات النشر والسجلات",
  "marketplace.plugin.render.description":
    "يتيح Render للوكلاء عرض مساحات العمل والخدمات، وقراءة السجلات والأحداث والمقاييس، ورؤية سجل النشر، وبدء عمليات النشر، وتشغيل SQL للقراءة فقط على Render Postgres. يوضع مفتاح Render API في ترويسة Authorization واحدة. يصل المفتاح إلى كل مساحات عمل حساب Render. يمكن للوكلاء إنشاء خدمات ويب ومواقع ثابتة ومهام cron وقواعد بيانات Postgres ومثيلات Key Value، وقد يكلّف ذلك مالًا، ويمكنهم استبدال متغيرات البيئة لخدمة ما. لا يستطيع الخادم حذف أي مورد.",
  "marketplace.plugin.render.app":
    "الخدمات وعمليات النشر والسجلات والمقاييس، عبر خادم MCP الخاص بـ Render مع مفتاح API.",
  "marketplace.plugin.render.prompt.services": "ما الخدمات الموجودة في مساحة عمل Render الخاصة بي؟",
  "marketplace.plugin.render.prompt.logs": "ما الأخطاء التي سجّلتها خدمة الويب على Render في الساعة الأخيرة؟",
  "marketplace.plugin.render.prompt.deploy": "لماذا فشل آخر نشر لخدمتي على Render؟",
  "marketplace.plugin.atlassian.tagline": "عناصر عمل Jira وصفحات Confluence",
  "marketplace.plugin.atlassian.description":
    "يتيح Atlassian للوكلاء البحث في عناصر عمل Jira وصفحات Confluence وطلبات السحب في Bitbucket وقراءتها، وإنشاء عناصر العمل والصفحات والتعليقات أو تحديثها. يسجّل كل مستخدم الدخول إلى حساب Atlassian الخاص به عبر المتصفح ويوافق على الوصول في شاشة الموافقة. يحصل الوكلاء على أذونات المستخدم نفسها: يمكنهم تغيير عناصر العمل والصفحات، وتغيير أذونات الصفحات، ودمج طلبات السحب. تبقى الأدوات التي تحذف بيانات Jira متوقفة حتى يفعّلها مسؤول المؤسسة. يستهلك كل استدعاء أداة أرصدة Rovo.",
  "marketplace.plugin.atlassian.app":
    "Jira وConfluence وBitbucket، عبر خادم MCP الخاص بـ Atlassian مع تسجيل الدخول في المتصفح.",
  "marketplace.plugin.atlassian.prompt.assigned": "ما عناصر عمل Jira المفتوحة المعيّنة لي؟",
  "marketplace.plugin.atlassian.prompt.releasePage": "ابحث عن صفحة Confluence الخاصة بعملية الإصدار لدينا ولخّصها.",
  "marketplace.plugin.atlassian.prompt.newItem": "أنشئ عنصر عمل في Jira لخطأ تسجيل الدخول مع خطوات إعادة إنتاجه.",
  "marketplace.plugin.todoist.tagline": "المهام والمشاريع والتذكيرات",
  "marketplace.plugin.todoist.description":
    "يتيح Todoist للوكلاء العثور على المهام حسب التاريخ أو النص أو التصنيف أو عامل التصفية، وإضافة المهام وإعادة جدولتها، وإدارة المشاريع والأقسام والتصنيفات والتعليقات والتذكيرات. يسجّل كل مستخدم الدخول إلى حساب Todoist الخاص به عبر المتصفح. يحصل الوكلاء على وصول للقراءة والكتابة: يمكنهم تغيير المهام والمشاريع والعناصر الأخرى وإكمالها وحذفها.",
  "marketplace.plugin.todoist.app":
    "المهام والمشاريع والتذكيرات، عبر خادم MCP الخاص بـ Todoist مع تسجيل الدخول في المتصفح.",
  "marketplace.plugin.todoist.prompt.today": "ما مهام Todoist المستحقة اليوم؟",
  "marketplace.plugin.todoist.prompt.capture": "أضف بنود العمل هذه إلى Inbox في Todoist.",
  "marketplace.plugin.todoist.prompt.overdue": "انقل مهامي المتأخرة في Todoist إلى الغد.",
  "marketplace.plugin.ticktick.tagline": "المهام والقوائم والعادات والتركيز",
  "marketplace.plugin.ticktick.description":
    "يتيح TickTick للوكلاء البحث عن المهام وتصفيتها، وإضافة المهام وتعديلها، وإدارة القوائم والأقسام والمجلدات والوسوم والتعليقات. ويمكن للوكلاء أيضًا قراءة العادات وسجلات التركيز وتعديلها، وقراءة الأحداث من التقويمات المتصلة بـ TickTick. يسجّل كل مستخدم الدخول إلى حسابه في TickTick من المتصفح. يحصل الوكلاء على صلاحية القراءة والكتابة: يمكنهم إكمال المهام ونقلها وحذفها، وحذف الوسوم وسجلات التركيز.",
  "marketplace.plugin.ticktick.app":
    "المهام والقوائم والعادات وسجلات التركيز، عبر خادم MCP من TickTick مع تسجيل الدخول في المتصفح.",
  "marketplace.plugin.ticktick.prompt.today": "ما مهام TickTick المستحقة اليوم؟",
  "marketplace.plugin.ticktick.prompt.capture": "أضف بنود العمل هذه إلى صندوق الوارد في TickTick.",
  "marketplace.plugin.ticktick.prompt.week": "ما مهام TickTick التي أكملتها الأسبوع الماضي؟",
  "marketplace.plugin.trello.tagline": "اللوحات والقوائم والبطاقات",
  "marketplace.plugin.trello.description":
    "يتيح Trello للوكلاء البحث في اللوحات والقوائم والبطاقات وقوائم التحقق والتعليقات وقراءتها، وإنشاء اللوحات والبطاقات، ونقل القوائم والبطاقات، ووضع علامة «منجز» على البطاقات، وإضافة قوائم التحقق والتعليقات والتصنيفات. ويمكن للوكلاء أيضًا قراءة البطاقات وإضافتها في Inbox الخاص بالمستخدم في Trello، وقراءة أحداث Planner، التي قد تأتي من تقويم Google أو Outlook مرتبط. يسجّل كل مستخدم الدخول إلى حساب Trello الخاص به عبر المتصفح ويختار مساحات العمل في شاشة الموافقة. يحصل الوكلاء على أذونات المستخدم نفسها في مساحات العمل تلك. يمكنهم أرشفة البطاقات والقوائم، لكن الخادم لا يستطيع حذف أي شيء نهائيًا.",
  "marketplace.plugin.trello.app":
    "اللوحات والقوائم والبطاقات، عبر خادم MCP الخاص بـ Trello مع تسجيل الدخول في المتصفح.",
  "marketplace.plugin.trello.prompt.myCards": "ما بطاقات Trello المعيّنة لي؟",
  "marketplace.plugin.trello.prompt.board": "لخّص ما هو قيد التنفيذ على لوحة Trello الخاصة بي.",
  "marketplace.plugin.trello.prompt.newCards": "أضف بنود العمل هذه كبطاقات إلى لوحة Trello الخاصة بي.",
  "marketplace.plugin.gmail.tagline": "البحث في البريد والمسودات والتصنيفات",
  "marketplace.plugin.gmail.description":
    "يتيح Gmail للوكلاء البحث في سلاسل الرسائل والرسائل وقراءتها، وكتابة المسودات، وإضافة التصنيفات وإزالتها، وإنشاء التصنيفات، ونقل الرسائل إلى سلة المهملات وإعادتها منها، ووضع علامة رسائل غير مرغوب فيها على الرسائل. لا يرسل الوكيل بريدًا إلا بموافقة: يكتب مسودة، ويعرض OpenBot المستلمين والموضوع والنص، ولا تُرسل الرسالة إلا عندما يضغط مالك الخادم أو أحد المسؤولين على إرسال. لا يمكن للوكلاء حذف الرسائل نهائيًا. هذا هو خادم MCP الرسمي من Google لـ Gmail، وهو في مرحلة Developer Preview. يسجّل كل مستخدم الدخول إلى حساب Google الخاص به عبر المتصفح ويوافق على الوصول في صفحة الموافقة من Google. لدى OpenBot تطبيق خاص به لتسجيل الدخول إلى Google، لذلك لا يحتاج المستخدم إلى إعداد Google Cloud. قد تحتوي رسالة من شخص آخر على تعليمات للوكيل، لذلك تحقّق مما يفعله الوكيل بعد أن يقرأ بريدًا غير موثوق.",
  "marketplace.plugin.gmail.app":
    "البحث في البريد والمسودات والتصنيفات وسلة المهملات، عبر خادم MCP الخاص بـ Gmail من Google مع تسجيل الدخول في المتصفح.",
  "marketplace.plugin.gmail.prompt.unread": "لخّص رسائلي غير المقروءة من اليوم.",
  "marketplace.plugin.gmail.prompt.thread":
    "صنّف النشرات الإخبارية غير المقروءة من هذا الأسبوع بتصنيف Newsletters وانقلها إلى سلة المهملات.",
  "marketplace.plugin.gmail.prompt.draft": "اكتب مسودة رد على آخر رسالة من مديري.",
  "marketplace.plugin.googleDrive.tagline": "البحث في الملفات وقراءتها وإضافتها",
  "marketplace.plugin.googleDrive.description":
    "يتيح Google Drive للوكلاء البحث في الملفات، وعرض الملفات الأخيرة، وقراءة محتوى الملفات وتفاصيلها، ومعرفة من يمكنه الوصول إلى ملف، وإنشاء الملفات ونسخها. يمكن للوكلاء قراءة كل الملفات التي يستطيع المستخدم فتحها. ويمكنهم إنشاء الملفات ونسخ أي ملف يستطيعون قراءته. لا يحتوي خادم Drive من Google على أداة تغيّر ملفًا أو تنقله أو تحذفه. هذا هو خادم MCP الرسمي من Google لـ Drive، وهو في مرحلة Developer Preview. يسجّل كل مستخدم الدخول إلى حساب Google الخاص به عبر المتصفح ويوافق على الوصول في صفحة الموافقة من Google. لدى OpenBot تطبيق خاص به لتسجيل الدخول إلى Google، لذلك لا يحتاج المستخدم إلى إعداد Google Cloud. قد يحتوي ملف من شخص آخر على تعليمات للوكيل، لذلك تحقّق مما يفعله الوكيل بعد أن يقرأ ملفًا غير موثوق.",
  "marketplace.plugin.googleDrive.app":
    "البحث في الملفات وقراءتها وإنشاؤها، عبر خادم MCP الخاص بـ Drive من Google مع تسجيل الدخول في المتصفح.",
  "marketplace.plugin.googleDrive.prompt.find": "ابحث عن خطة التسويق في Google Drive ولخّصها.",
  "marketplace.plugin.googleDrive.prompt.recent": "اعرض الملفات التي استخدمتها مؤخرًا في Google Drive.",
  "marketplace.plugin.googleDrive.prompt.access": "أنشئ نسخة من ملف الميزانية في Google Drive للعام القادم.",
  "marketplace.plugin.googleDocs.tagline": "قراءة المستندات وتعديلها",
  "marketplace.plugin.googleDocs.description":
    "يتيح Google Docs للوكلاء قراءة المستندات وتغيير محتواها. يمكن للوكلاء قراءة كل المستندات التي يستطيع المستخدم فتحها، وتعديل المستندات التي يستطيع المستخدم تعديلها. هذا هو خادم MCP الرسمي من Google لـ Docs، وهو في مرحلة Developer Preview. يسجّل كل مستخدم الدخول إلى حساب Google الخاص به عبر المتصفح ويوافق على الوصول في صفحة الموافقة من Google. لدى OpenBot تطبيق خاص به لتسجيل الدخول إلى Google، لذلك لا يحتاج المستخدم إلى إعداد Google Cloud. قد يحتوي مستند من شخص آخر على تعليمات للوكيل، لذلك تحقّق مما يفعله الوكيل بعد أن يقرأ مستندًا غير موثوق.",
  "marketplace.plugin.googleDocs.app":
    "قراءة المستندات وتعديلها، عبر خادم MCP الخاص بـ Docs من Google مع تسجيل الدخول في المتصفح.",
  "marketplace.plugin.googleDocs.prompt.summarize": "لخّص الأسئلة المفتوحة في مستند خطة الإطلاق.",
  "marketplace.plugin.googleDocs.prompt.edit": "أضف ملخصًا قصيرًا في أعلى مستند ملاحظات الاجتماع.",
  "marketplace.plugin.googleDocs.prompt.review": "ابحث عن الجمل غير الواضحة في مستند مقترح المشروع.",
  "marketplace.plugin.googleSheets.tagline": "قراءة جداول البيانات وتحديثها",
  "marketplace.plugin.googleSheets.description":
    "يتيح Google Sheets للوكلاء قراءة جداول البيانات وقيم الخلايا، وكتابة القيم والصيغ، وإضافة الصفوف والأعمدة، وتغيير جداول البيانات. يمكن للوكلاء قراءة كل جداول البيانات التي يستطيع المستخدم فتحها، وتغيير جداول البيانات التي يستطيع المستخدم تعديلها. هذا هو خادم MCP الرسمي من Google لـ Sheets، وهو في مرحلة Developer Preview. يسجّل كل مستخدم الدخول إلى حساب Google الخاص به عبر المتصفح ويوافق على الوصول في صفحة الموافقة من Google. لدى OpenBot تطبيق خاص به لتسجيل الدخول إلى Google، لذلك لا يحتاج المستخدم إلى إعداد Google Cloud. قد يحتوي جدول بيانات من شخص آخر على تعليمات للوكيل، لذلك تحقّق مما يفعله الوكيل بعد أن يقرأ جدول بيانات غير موثوق.",
  "marketplace.plugin.googleSheets.app":
    "قيم جداول البيانات وصيغها وتحديثاتها، عبر خادم MCP الخاص بـ Sheets من Google مع تسجيل الدخول في المتصفح.",
  "marketplace.plugin.googleSheets.prompt.summarize": "لخّص المجاميع في جدول بيانات الميزانية.",
  "marketplace.plugin.googleSheets.prompt.addRows": "أضف هذه النفقات كصفوف جديدة إلى جدول بيانات النفقات.",
  "marketplace.plugin.googleSheets.prompt.formula": "أضف عمودًا بمجموع كل صف إلى جدول بيانات المبيعات.",
  "marketplace.plugin.googleSlides.tagline": "قراءة العروض التقديمية وتعديلها",
  "marketplace.plugin.googleSlides.description":
    "يتيح Google Slides للوكلاء قراءة العروض التقديمية والشرائح وصورها المصغّرة، وتغيير محتوى العرض التقديمي: إضافة الشرائح والنصوص والأشكال والصور وتغييرها وحذفها. يمكن للوكلاء قراءة كل العروض التقديمية التي يستطيع المستخدم فتحها، وتعديل العروض التي يستطيع المستخدم تعديلها. لا يحتوي خادم Slides من Google على أداة تنشئ عرضًا تقديميًا أو تحذفه. هذا هو خادم MCP الرسمي من Google لـ Slides، وهو في مرحلة Developer Preview. يسجّل كل مستخدم الدخول إلى حساب Google الخاص به عبر المتصفح ويوافق على الوصول في صفحة الموافقة من Google. لدى OpenBot تطبيق خاص به لتسجيل الدخول إلى Google، لذلك لا يحتاج المستخدم إلى إعداد Google Cloud. قد يحتوي عرض تقديمي من شخص آخر على تعليمات للوكيل، لذلك تحقّق مما يفعله الوكيل بعد أن يقرأ عرضًا تقديميًا غير موثوق.",
  "marketplace.plugin.googleSlides.app":
    "قراءة العروض التقديمية وتعديلها، عبر خادم MCP الخاص بـ Slides من Google مع تسجيل الدخول في المتصفح.",
  "marketplace.plugin.googleSlides.prompt.summary": "لخّص عرض المراجعة الفصلية شريحةً شريحة.",
  "marketplace.plugin.googleSlides.prompt.agenda": "أضف شريحة جدول أعمال بعد شريحة العنوان في عرض اجتماع الفريق.",
  "marketplace.plugin.googleSlides.prompt.typos": "ابحث عن الأخطاء الإملائية في عرض إطلاق المنتج وصحّحها.",
  "marketplace.plugin.googleCalendar.tagline": "الأحداث والتقويمات والأوقات المتاحة",
  "marketplace.plugin.googleCalendar.description":
    "يتيح Google Calendar للوكلاء عرض التقويمات، وقراءة الأحداث والبحث فيها، وإيجاد الأوقات التي يكون فيها الأشخاص متاحين، وإنشاء الأحداث وتغييرها وحذفها، والرد على الدعوات. هذا هو خادم MCP الرسمي من Google لـ Calendar، وهو في مرحلة Developer Preview. يسجّل كل مستخدم الدخول إلى حساب Google الخاص به عبر المتصفح ويوافق على الوصول في صفحة الموافقة من Google. لدى OpenBot تطبيق خاص به لتسجيل الدخول إلى Google، لذلك لا يحتاج المستخدم إلى إعداد Google Cloud. قد يحتوي حدث من شخص آخر على تعليمات للوكيل، لذلك تحقّق مما يفعله الوكيل بعد أن يقرأ حدثًا غير موثوق.",
  "marketplace.plugin.googleCalendar.app":
    "التقويمات والأحداث والأوقات المتاحة، عبر خادم MCP الخاص بـ Calendar من Google مع تسجيل الدخول في المتصفح.",
  "marketplace.plugin.googleCalendar.prompt.today": "ما الذي في تقويم Google اليوم؟",
  "marketplace.plugin.googleCalendar.prompt.week": "لخّص اجتماعاتي لهذا الأسبوع.",
  "marketplace.plugin.googleCalendar.prompt.freeTime":
    "ابحث عن ساعة متاحة في الأسبوع القادم وأضف اجتماعًا مع Alex إلى تقويمي.",
  "marketplace.plugin.clickup.tagline": "المهام والمستندات وتحديثات الفريق",
  "marketplace.plugin.clickup.description":
    "يتيح ClickUp للوكلاء البحث في المهام والمستندات والتعليقات والدردشة، وإنشاء المهام والقوائم والمستندات وتحديثها، ونشر التعليقات، وإرسال رسائل الدردشة، وتتبع الوقت. يسجّل كل مستخدم الدخول إلى حساب ClickUp الخاص به عبر المتصفح. يحصل الوكلاء على أذونات المستخدم نفسها. يمكنهم نقل المهام إلى سلة المهملات وحذف التعليقات.",
  "marketplace.plugin.clickup.app":
    "المهام والمستندات والتعليقات والدردشة وتتبع الوقت، عبر خادم MCP الخاص بـ ClickUp مع تسجيل الدخول في المتصفح.",
  "marketplace.plugin.clickup.prompt.findTasks": "ابحث عن مهامي المفتوحة في ClickUp المستحقة هذا الأسبوع.",
  "marketplace.plugin.clickup.prompt.createTask": "أنشئ مهمة في ClickUp لبنود العمل هذه وعيّنها لي.",
  "marketplace.plugin.clickup.prompt.summarizeDoc": "ابحث عن آخر تحديث للمشروع في ClickUp ولخّص الأسئلة المفتوحة.",
  "marketplace.plugin.coinbase.tagline": "أسعار العملات المشفرة والمحافظ والتداول",
  "marketplace.plugin.coinbase.description":
    "يتيح Coinbase للوكلاء قراءة الأسعار والأرصدة والمحافظ والأوامر والرسوم في Coinbase Advanced Trade، ومعاينة الأوامر وتنفيذها، والتحويل بين الأصول، ونقل الأموال بين المحافظ. يسجّل كل مستخدم الدخول إلى حسابه في Coinbase عبر المتصفح. يحصل الوكلاء على صلاحيات المستخدم نفسها. تستخدم الأوامر والتحويلات أموالًا حقيقية، ويمكن للوكلاء دفع طلبات x402 من رصيد USDC.",
  "marketplace.plugin.coinbase.app":
    "الأسعار والأرصدة والمحافظ والأوامر والتحويلات، عبر خادم MCP الخاص بـ Coinbase مع تسجيل الدخول في المتصفح.",
  "marketplace.plugin.coinbase.prompt.balances": "ما أرصدتي في Coinbase في كل محفظة؟",
  "marketplace.plugin.coinbase.prompt.price": "اعرض سعر BTC-USD على Coinbase وكيف تحرّك هذا الأسبوع.",
  "marketplace.plugin.coinbase.prompt.previewOrder":
    "اعرض معاينة لشراء ETH بسعر السوق بقيمة 50 USD على Coinbase. لا تنفّذ الأمر.",
  "marketplace.plugin.robinhood.tagline": "حسابات الوساطة والتداول عبر الوكلاء",
  "marketplace.plugin.robinhood.description":
    "يتيح Robinhood للوكلاء قراءة حسابات عميل Robinhood ومراكزه وأرصدته وسجل معاملاته وقوائم المتابعة، وقراءة بيانات السوق، وتنفيذ أوامر الأسهم والخيارات والعملات المشفرة. يسجّل كل مستخدم الدخول إلى حسابه في Robinhood عبر المتصفح. عند أول تسجيل دخول، يطلب Robinhood من المستخدم فتح حساب Agentic منفصل. لا يمكن للوكلاء التداول إلا في ذلك الحساب، وهم افتراضيًا ينفّذون الأوامر دون طلب موافقة المستخدم على كل أمر.",
  "marketplace.plugin.robinhood.app":
    "الحسابات والمراكز وبيانات السوق والصفقات، عبر خادم MCP الخاص بـ Robinhood مع تسجيل الدخول في المتصفح.",
  "marketplace.plugin.robinhood.prompt.positions": "لخّص مراكزي في Robinhood وكيف تحرّكت اليوم.",
  "marketplace.plugin.robinhood.prompt.watchlist": "كيف تحرّك كل سهم في قائمة متابعتي في Robinhood هذا الأسبوع؟",
  "marketplace.plugin.robinhood.prompt.agenticCash": "كم من النقد في حساب Agentic الخاص بي في Robinhood؟",
  "marketplace.plugin.huggingface.tagline": "النماذج ومجموعات البيانات والأوراق البحثية على Hub",
  "marketplace.plugin.huggingface.description":
    "يتيح Hugging Face للوكلاء البحث في النماذج ومجموعات البيانات وSpaces والمجموعات والأوراق البحثية على Hugging Face Hub، وقراءة بطاقات النماذج وملفات المستودعات، ومعاينة مجموعات البيانات، والبحث في وثائق Hugging Face. يستخدم بيانات Hub العامة ولا يحتاج إلى حساب ولا مفتاح. الأدوات للقراءة فقط: لا يمكن للوكلاء إنشاء مستودعات أو تشغيل مهام.",
  "marketplace.plugin.huggingface.app":
    "البحث في النماذج ومجموعات البيانات وSpaces والأوراق البحثية والوثائق، عبر خادم MCP الخاص بـ Hugging Face دون تسجيل دخول.",
  "marketplace.plugin.huggingface.prompt.models": "ابحث عن نماذج مفتوحة صغيرة للتعرّف على الكلام على Hugging Face.",
  "marketplace.plugin.huggingface.prompt.papers": "ما الأوراق البحثية الرائجة على Hugging Face اليوم؟",
  "marketplace.plugin.huggingface.prompt.dataset": "ابحث عن مجموعة بيانات لسلاسل زمنية للطقس واعرض أعمدتها.",
  "marketplace.plugin.mem0.tagline": "طبقة ذاكرة لوكلاء الذكاء الاصطناعي",
  "marketplace.plugin.mem0.description":
    "يمنح Mem0 الوكلاء ذاكرة طويلة المدى في حساب Mem0 الخاص بك. يضيف الوكلاء الحقائق والتفضيلات، ويبحثون فيها بحسب المعنى، ويحدّثونها أو يحذفونها. وتشارك أدوات الذكاء الاصطناعي الأخرى التي تربطها بـ Mem0 الذكريات نفسها. لجعل Mem0 الذاكرة الوحيدة للوكيل، أوقف ذاكرة OpenBot في إعدادات الوكيل. ما يحفظه الوكلاء يذهب إلى حساب Mem0 الخاص بك.",
  "marketplace.plugin.mem0.app":
    "إضافة الذكريات في حساب Mem0 الخاص بك والبحث فيها وتحديثها وحذفها، عبر خادم MCP الخاص بـ Mem0 مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.mem0.prompt.recall": "ابحث في Mem0 عمّا تعرفه عن مشاريعي الحالية قبل أن نبدأ.",
  "marketplace.plugin.mem0.prompt.save": "أضف إلى Mem0 أنني أفضّل تحديثات الحالة القصيرة مع الأسئلة المفتوحة أولًا.",
  "marketplace.plugin.mem0.prompt.clean": "اعرض ذكريات Mem0 الخاصة بي عن المكتب القديم واحذف القديمة منها.",
  "marketplace.plugin.appsignal.tagline": "الأخطاء والأداء والسجلات",
  "marketplace.plugin.appsignal.description":
    "يتيح AppSignal للوكلاء البحث في حوادث الأخطاء وتتبعات المكدس، وإيجاد الإجراءات والتتبعات البطيئة، وقراءة السجلات والمقاييس وعمليات تسجيل الحضور ومراقبات التشغيل، وبناء لوحات المعلومات. يسجّل كل مستخدم الدخول إلى حساب AppSignal الخاص به عبر المتصفح. يمنح تسجيل الدخول كل أدوات القراءة والكتابة، لذا يمكن للوكلاء أيضًا تغيير حالة الحادث وخطورته والمسؤول عنه وإضافة ملاحظات.",
  "marketplace.plugin.appsignal.app":
    "حوادث الأخطاء والأداء والسجلات والمقاييس ولوحات المعلومات، عبر خادم MCP الخاص بـ AppSignal مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.appsignal.prompt.newErrors": "ما الأخطاء الجديدة التي ظهرت في تطبيقي المباشر منذ آخر نشر؟",
  "marketplace.plugin.appsignal.prompt.slowActions": "ما أبطأ الإجراءات هذا الأسبوع، ولماذا؟",
  "marketplace.plugin.appsignal.prompt.uptime": "هل فشلت أي مراقبة تشغيل أو عملية تسجيل حضور خلال آخر 24 ساعة؟",
  "marketplace.plugin.cloud66.tagline": "التطبيقات وعمليات النشر والخوادم",
  "marketplace.plugin.cloud66.description":
    "يتيح Cloud 66 للوكلاء عرض الحسابات والتطبيقات والخوادم والسحب، وقراءة عمليات النشر وسجلاتها، وبدء عمليات النشر، وإدارة ملفات النشر، وإنشاء مجموعات Deploy v3. يسجّل كل مستخدم الدخول إلى حساب Cloud 66 الخاص به عبر المتصفح ويحدد الأذونات في صفحة الموافقة. لا يستطيع الوكلاء فعل أكثر مما يسمح به دور المستخدم في Cloud 66. قد يكلّف النشر وإنشاء الخوادم مالًا. لحذف تطبيق أو ملف نشر، أو لإضافة سحابة، يطلب Cloud 66 من الوكيل عرض رابط تأكيد. إذا تعذّر عرضه في الدردشة، فنفّذ هذه الإجراءات من لوحة تحكم Cloud 66.",
  "marketplace.plugin.cloud66.app":
    "التطبيقات وعمليات النشر والخوادم والسحب والمجموعات، عبر خادم MCP الخاص بـ Cloud 66 مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.cloud66.prompt.applications": "ما التطبيقات الموجودة في حسابات Cloud 66 الخاصة بي؟",
  "marketplace.plugin.cloud66.prompt.failedDeploy": "لماذا فشل آخر نشر لتطبيقي؟ اقرأ سجلاته.",
  "marketplace.plugin.cloud66.prompt.deploy": "انشر تطبيق الاختبار الخاص بي وأخبرني عند الانتهاء.",
  "marketplace.plugin.openpanel.tagline": "تحليلات الويب والمنتج مفتوحة المصدر",
  "marketplace.plugin.openpanel.description":
    "يتيح OpenPanel للوكلاء الاستعلام عن الأحداث والجلسات والملفات الشخصية والمسارات والاحتفاظ بالمستخدمين وأهم الصفحات والمصادر المحيلة، وقراءة لوحات المعلومات والتقارير في OpenPanel. يستطيع عميل القراءة رؤية مشروع واحد. ويستطيع العميل الجذري رؤية كل مشاريع المؤسسة وتغيير لوحات المعلومات والتقارير أيضًا. يوضع رمز MCP من Settings → API Clients في ترويسة Authorization واحدة.",
  "marketplace.plugin.openpanel.app":
    "الأحداث والجلسات والملفات الشخصية والمسارات والاحتفاظ بالمستخدمين ولوحات المعلومات، عبر خادم MCP الخاص بـ OpenPanel برمز MCP.",
  "marketplace.plugin.openpanel.prompt.overview": "كم عدد الزوار والجلسات خلال آخر 7 أيام مقارنةً بالأسبوع السابق؟",
  "marketplace.plugin.openpanel.prompt.funnel": "اعرض مسار التسجيل لآخر 30 يومًا والخطوة التي شهدت أكبر انخفاض.",
  "marketplace.plugin.openpanel.prompt.retention": "ما نسبة الاحتفاظ الأسبوعية بالمستخدمين الذين سجّلوا هذا الشهر؟",
  "marketplace.plugin.bulkpublish.tagline": "جدولة وسائل التواصل الاجتماعي",
  "marketplace.plugin.bulkpublish.description":
    "يتيح BulkPublish للوكلاء عرض قنوات التواصل الاجتماعي المتصلة لديك، ورفع الصور والفيديو، وصياغة المنشورات أو جدولتها أو نشرها على 15 شبكة، مثل Instagram وTikTok وYouTube وLinkedIn وX وPinterest. ويمكن للوكلاء أيضًا قراءة تحليلات المنشورات، وقراءة التعليقات والرسائل المباشرة والمراجعات والرد عليها في صندوق الوارد. سجّل الدخول إلى حساب BulkPublish الخاص بك عبر المتصفح. يمكن للوكلاء نشر منشور فورًا، لذا راجع كل منشور قبل أن توافق عليه.",
  "marketplace.plugin.bulkpublish.app":
    "القنوات والمنشورات والوسائط والتحليلات وصندوق الوارد، عبر خادم MCP الخاص بـ BulkPublish مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.bulkpublish.prompt.channels": "ما قنوات التواصل الاجتماعي المتصلة بـ BulkPublish؟",
  "marketplace.plugin.bulkpublish.prompt.week": "ما المنشورات المجدولة للأسبوع القادم؟",
  "marketplace.plugin.bulkpublish.prompt.draft": "اكتب مسودة منشور على LinkedIn عن إصدارنا الجديد، لكن لا تجدوله.",
  "marketplace.plugin.1inch.tagline": "وثائق API وأمثلة SDK",
  "marketplace.plugin.1inch.description":
    "يتيح 1inch للوكلاء البحث في وثائق 1inch Business API وقراءة أمثلة رمز SDK لعمليات المبادلة والأوامر المحددة السعر وتكاملات أخرى. البحث في الوثائق وأمثلة SDK لا يحتاجان إلى حساب ولا إلى مفتاح.",
  "marketplace.plugin.1inch.app": "البحث في وثائق 1inch وأمثلة SDK، عبر خادم MCP الخاص بـ 1inch دون تسجيل دخول.",
  "marketplace.plugin.1inch.prompt.swapApi": "كيف أحصل على عرض سعر للمبادلة عبر 1inch API؟ اعرض معاملات الطلب.",
  "marketplace.plugin.1inch.prompt.sdkExample": "اعرض مثال SDK لإنشاء أمر محدد السعر.",
  "marketplace.plugin.1inch.prompt.chains": "ما السلاسل التي يدعمها 1inch Swap API؟",
  "marketplace.plugin.21st.tagline": "فهرس مكوّنات واجهة React",
  "marketplace.plugin.21st.description":
    "يتيح 21st للوكلاء البحث في فهرس مكوّنات واجهة React وإضافة المكوّنات المختارة إلى المشروع. يسجّل كل مستخدم الدخول إلى حساب 21st الخاص به عبر المتصفح.",
  "marketplace.plugin.21st.app":
    "البحث عن مكوّنات الواجهة وتثبيتها، عبر خادم MCP الخاص بـ 21st مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.21st.prompt.pricingTable": "ابحث عن مكوّن جدول أسعار يناسب صفحة الهبوط هذه.",
  "marketplace.plugin.21st.prompt.navbar": "أضف مكوّن شريط تنقل متجاوب إلى الترويسة.",
  "marketplace.plugin.21st.prompt.compare": "اعرض ثلاثة مكوّنات لاختيار التاريخ وقارن بين خصائصها.",
  "marketplace.plugin.2chat.tagline": "واتساب والرسائل النصية والصوت",
  "marketplace.plugin.2chat.description":
    "يتيح 2Chat للوكلاء قراءة محادثات WhatsApp والرسائل النصية، والبحث عن جهات الاتصال وإضافتها، وكتابة مسودات الردود على أرقام 2Chat الخاصة بالحساب المسجّل. يسجّل كل مستخدم الدخول إلى حساب 2Chat الخاص به عبر المتصفح.",
  "marketplace.plugin.2chat.app":
    "أدوات WhatsApp والرسائل النصية وجهات الاتصال والمكالمات، عبر خادم MCP الخاص بـ 2Chat مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.2chat.prompt.unread": "لخّص محادثات WhatsApp التي لم يصلها رد بعد.",
  "marketplace.plugin.2chat.prompt.contact": "أضف جهة اتصال لـ Ana Ruiz مع رقم هاتفها وشركتها.",
  "marketplace.plugin.2chat.prompt.draftReply": "اكتب مسودة رد على آخر رسالة من هذا العميل بشأن موعد التسليم.",
  "marketplace.plugin.adobeAnalytics.tagline": "تقارير تحليلات الويب والشرائح",
  "marketplace.plugin.adobeAnalytics.description":
    "يتيح Adobe Analytics للوكلاء إيجاد مجموعات التقارير والأبعاد والمقاييس والشرائح ومشاريع Workspace، وتشغيل تقارير الترتيب والاتجاه. يسجّل كل مستخدم الدخول بمعرّف Adobe الخاص به عبر المتصفح ويختار مؤسسة. يجب أن يمنح مسؤول Adobe الحساب أولًا MCP Read-only Access أو MCP Full Access. ومع MCP Full Access، يمكن للوكلاء أيضًا إنشاء الشرائح والمقاييس المحسوبة والنطاقات الزمنية ومشاريع Workspace وتحديثها.",
  "marketplace.plugin.adobeAnalytics.app":
    "مجموعات التقارير والتقارير والشرائح ومشاريع Workspace، عبر خادم MCP الخاص بـ Adobe مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.adobeAnalytics.prompt.topPages": "ما الصفحات التي حصلت على أكثر الزيارات الأسبوع الماضي؟",
  "marketplace.plugin.adobeAnalytics.prompt.trend": "اعرض الطلبات اليومية لهذا الشهر وقارنها بالشهر الماضي.",
  "marketplace.plugin.adobeAnalytics.prompt.segment": "ما الشرائح المتوفرة لدينا لزوار الجوال، وكيف تُعرَّف؟",
  "marketplace.plugin.adspirer.tagline": "تقارير الحملات الإعلانية",
  "marketplace.plugin.adspirer.description":
    "يتيح Adspirer للوكلاء قراءة أداء الحملات وصياغة تغييرات عليها عبر حسابات Google Ads وMeta Ads وLinkedIn Ads وTikTok Ads التي يربطها المستخدم في Adspirer. يسجّل كل مستخدم الدخول إلى حساب Adspirer الخاص به عبر المتصفح.",
  "marketplace.plugin.adspirer.app":
    "تقارير الحسابات الإعلانية وإدارة الحملات، عبر خادم MCP الخاص بـ Adspirer مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.adspirer.prompt.weekly":
    "كيف كان أداء حملات Google Ads الخاصة بي الأسبوع الماضي مقارنةً بالأسبوع الذي قبله؟",
  "marketplace.plugin.adspirer.prompt.waste": "ما الكلمات المفتاحية التي أنفقت أكثر هذا الشهر دون تحويلات؟",
  "marketplace.plugin.adspirer.prompt.draftAds": "اكتب مسودة ثلاثة عناوين إعلانية جديدة لحملة تخفيضات الربيع.",
  "marketplace.plugin.affinity.tagline": "نظام CRM للعلاقات وإبرام الصفقات",
  "marketplace.plugin.affinity.description":
    "يتيح Affinity للوكلاء البحث عن الأشخاص والشركات والفرص، وقراءة الملاحظات وسجل التفاعلات، وتحديث القوائم في نظام CRM الخاص بالحساب المسجّل. يسجّل كل مستخدم الدخول إلى حساب Affinity الخاص به عبر المتصفح.",
  "marketplace.plugin.affinity.app":
    "البحث في CRM والملاحظات وتحديث القوائم، عبر خادم MCP الخاص بـ Affinity مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.affinity.prompt.whoKnows": "من في فريقي لديه أقوى صلة بهذه الشركة؟",
  "marketplace.plugin.affinity.prompt.pipeline":
    "لخّص الصفقات في قائمة خط المبيعات التي لم يحدث فيها أي تواصل منذ 30 يومًا.",
  "marketplace.plugin.affinity.prompt.meetingPrep": "أعدّ موجزًا عن هذا المؤسس من ملاحظاتنا ورسائلنا السابقة.",
  "marketplace.plugin.agentmail.tagline": "صناديق بريد للوكلاء",
  "marketplace.plugin.agentmail.description":
    "يتيح AgentMail للوكلاء إنشاء صناديق بريد إلكتروني، وقراءة المحادثات، وصياغة الرسائل وإرسالها من هذه الصناديق. يسجّل كل مستخدم الدخول إلى حساب AgentMail الخاص به عبر المتصفح.",
  "marketplace.plugin.agentmail.app":
    "أدوات صناديق البريد والمحادثات والرسائل، عبر خادم MCP الخاص بـ AgentMail مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.agentmail.prompt.newInbox": "أنشئ صندوق بريد لوكيل الدعم.",
  "marketplace.plugin.agentmail.prompt.summarize": "لخّص المحادثات غير المقروءة في صندوق بريد الدعم.",
  "marketplace.plugin.agentmail.prompt.draft": "اكتب مسودة رد على أحدث رسالة في محادثة الفوترة.",
  "marketplace.plugin.ahrefs.tagline": "بيانات SEO والكلمات المفتاحية",
  "marketplace.plugin.ahrefs.description":
    "يتيح Ahrefs للوكلاء البحث عن الكلمات المفتاحية والروابط الخلفية والزيارات العضوية ومواقع المنافسين باستخدام بيانات Ahrefs. يسجّل كل مستخدم الدخول إلى حساب Ahrefs الخاص به عبر المتصفح.",
  "marketplace.plugin.ahrefs.app":
    "البحث عن الكلمات المفتاحية والروابط الخلفية والمواقع، عبر خادم MCP الخاص بـ Ahrefs مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.ahrefs.prompt.keywords": "ابحث عن كلمات مفتاحية منخفضة الصعوبة عن آلات الإسبريسو المنزلية.",
  "marketplace.plugin.ahrefs.prompt.competitors": "ما الصفحات التي تجلب أكبر قدر من الزيارات العضوية لهذا المنافس؟",
  "marketplace.plugin.ahrefs.prompt.backlinks": "اعرض الروابط الخلفية الجديدة إلى موقعنا خلال آخر 30 يومًا.",
  "marketplace.plugin.airwallex.tagline": "حسابات وبطاقات للأعمال",
  "marketplace.plugin.airwallex.description":
    "يتيح Airwallex للوكلاء قراءة الأرصدة والمعاملات، وإعداد تقارير التدفق النقدي، وإنشاء المستفيدين، وإصدار البطاقات في الحساب الفعلي للمستخدم المسجّل. يسجّل كل مستخدم الدخول إلى حساب Airwallex الخاص به عبر المتصفح.",
  "marketplace.plugin.airwallex.app":
    "الأرصدة والمعاملات والتقارير والمستفيدون والبطاقات، عبر خادم MCP الخاص بـ Airwallex مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.airwallex.prompt.balances": "ما أرصدتي بكل عملة اليوم؟",
  "marketplace.plugin.airwallex.prompt.cashflow": "أعدّ تقرير التدفق النقدي للشهر الماضي.",
  "marketplace.plugin.airwallex.prompt.cardSpend": "ما البطاقات التي سجّلت أعلى إنفاق هذا الربع؟",
  "marketplace.plugin.akiflow.tagline": "المهام وتخطيط التقويم",
  "marketplace.plugin.akiflow.description":
    "يتيح Akiflow للوكلاء قراءة المهام وإضافتها، وتخطيط اليوم، والاطلاع على أحداث التقويم في الحساب المسجّل. يسجّل كل مستخدم الدخول إلى حساب Akiflow الخاص به عبر المتصفح.",
  "marketplace.plugin.akiflow.app":
    "أدوات المهام والتقويم والتخطيط، عبر خادم MCP الخاص بـ Akiflow مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.akiflow.prompt.today": "ما الذي في خطتي لليوم؟",
  "marketplace.plugin.akiflow.prompt.addTask": "أضف مهمة لمراجعة مسودة العقد صباح الجمعة.",
  "marketplace.plugin.akiflow.prompt.freeTime": "أين لدي ساعتان فارغتان هذا الأسبوع للعمل المركّز؟",
  "marketplace.plugin.aleph.tagline": "البيانات المالية للتخطيط والتحليل المالي",
  "marketplace.plugin.aleph.description":
    "يتيح Aleph للوكلاء الاستعلام عن البيانات المالية والتقارير والنماذج في مساحة عمل Aleph الخاصة بالمستخدم المسجّل. يسجّل كل مستخدم الدخول إلى حساب Aleph الخاص به عبر المتصفح.",
  "marketplace.plugin.aleph.app":
    "الاستعلام عن البيانات المالية والتقارير، عبر خادم MCP الخاص بـ Aleph مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.aleph.prompt.variance": "اشرح الفرق بين الميزانية والفعلي للربع الماضي.",
  "marketplace.plugin.aleph.prompt.burn": "ما معدل الإنفاق الشهري لدينا خلال آخر ستة أشهر؟",
  "marketplace.plugin.aleph.prompt.boardSummary": "اكتب مسودة ملخص لاتجاهات الإيرادات والهامش لملف مجلس الإدارة.",
  "marketplace.plugin.algolia.tagline": "إدارة فهارس البحث",
  "marketplace.plugin.algolia.description":
    "يتيح Algolia للوكلاء البحث في الفهارس، وقراءة إعدادات الفهرس وتحديثها، والاطلاع على تحليلات البحث في التطبيقات التي يستطيع المستخدم المسجّل الوصول إليها. يسجّل كل مستخدم الدخول إلى حساب Algolia الخاص به عبر المتصفح.",
  "marketplace.plugin.algolia.app":
    "البحث في الفهارس وإعداداتها وتحليلاتها، عبر خادم MCP الخاص بـ Algolia مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.algolia.prompt.noResults": "ما استعلامات البحث التي لم تُرجع نتائج الأسبوع الماضي؟",
  "marketplace.plugin.algolia.prompt.settings": "اعرض السمات القابلة للبحث وإعدادات الترتيب لفهرس المنتجات.",
  "marketplace.plugin.algolia.prompt.testQuery": "ابحث في فهرس المنتجات عن 'running shoes' واشرح الترتيب.",
  "marketplace.plugin.allo.tagline": "هاتف الأعمال والرسائل النصية",
  "marketplace.plugin.allo.description":
    "يتيح Allo للوكلاء قراءة نصوص المكالمات والرسائل النصية، والبحث عن جهات الاتصال وتحديثها، وصياغة الرسائل النصية في مساحة العمل المسجّلة. يسجّل كل مستخدم الدخول إلى حساب Allo الخاص به عبر المتصفح.",
  "marketplace.plugin.allo.app":
    "أدوات المكالمات والرسائل النصية وجهات الاتصال، عبر خادم MCP الخاص بـ Allo مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.allo.prompt.missed": "ما المكالمات التي فاتتني اليوم، وماذا أراد المتصلون؟",
  "marketplace.plugin.allo.prompt.transcript": "لخّص آخر مكالمة لي مع هذا العميل.",
  "marketplace.plugin.allo.prompt.contact": "حدّث جهة اتصال Tom Becker باسم شركته الجديد.",
  "marketplace.plugin.alphavantage.tagline": "بيانات الأسهم والأسواق",
  "marketplace.plugin.alphavantage.description":
    "يتيح Alpha Vantage للوكلاء البحث عن أسعار الأسهم والبيانات الأساسية للشركات وأسعار العملات الأجنبية والعملات المشفرة والمؤشرات الاقتصادية والمؤشرات الفنية. يسجّل كل مستخدم الدخول إلى حساب Alpha Vantage الخاص به عبر المتصفح.",
  "marketplace.plugin.alphavantage.app":
    "أسعار الأسواق والبيانات الأساسية والمؤشرات، عبر خادم MCP الخاص بـ Alpha Vantage مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.alphavantage.prompt.quote": "ما آخر سعر والتغير اليومي لسهم MSFT؟",
  "marketplace.plugin.alphavantage.prompt.earnings": "قارن أرباح آخر أربعة أرباع سنوية لسهمي AAPL وGOOGL.",
  "marketplace.plugin.alphavantage.prompt.rsi": "اعرض مؤشر RSI لمدة 14 يومًا لسهم NVDA خلال الشهر الماضي.",
  "marketplace.plugin.amplemarket.tagline": "البحث عن العملاء المحتملين وإثراء بياناتهم",
  "marketplace.plugin.amplemarket.description":
    "يتيح Amplemarket للوكلاء إيجاد العملاء المحتملين والبحث عنهم، وإثراء بيانات الشركات وجهات الاتصال، ومراجعة نشاط التواصل، وإضافة العملاء المحتملين إلى القوائم في الحساب المسجّل. يسجّل كل مستخدم الدخول إلى حساب Amplemarket الخاص به عبر المتصفح.",
  "marketplace.plugin.amplemarket.app":
    "البحث عن العملاء المحتملين وإثراء البيانات وبيانات التواصل، عبر خادم MCP الخاص بـ Amplemarket مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.amplemarket.prompt.findLeads":
    "ابحث عن رؤساء الشؤون المالية في شركات الخدمات اللوجستية في ألمانيا التي يعمل فيها من 200 إلى 1000 موظف.",
  "marketplace.plugin.amplemarket.prompt.account":
    "ابحث عن هذه الشركة: التقنيات المستخدمة، والتعيينات الأخيرة، والتمويل.",
  "marketplace.plugin.amplemarket.prompt.touchpoints":
    "ما نقاط التواصل السابقة بيننا وبين عنوان البريد الإلكتروني هذا؟",
  "marketplace.plugin.amplitude.tagline": "تحليلات المنتج",
  "marketplace.plugin.amplitude.description":
    "يتيح Amplitude للوكلاء الاستعلام عن الأحداث والمخططات ولوحات المعلومات والتجارب في المشاريع التي يستطيع المستخدم المسجّل الوصول إليها. يسجّل كل مستخدم الدخول إلى حساب Amplitude الخاص به عبر المتصفح.",
  "marketplace.plugin.amplitude.app":
    "استعلامات تحليلات المنتج والمخططات، عبر خادم MCP الخاص بـ Amplitude مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.amplitude.prompt.retention": "كيف تغيّر الاحتفاظ بالمستخدمين في الأسبوع الأول بعد آخر إصدار؟",
  "marketplace.plugin.amplitude.prompt.funnel": "أين يتوقف المستخدمون في مسار التسجيل؟",
  "marketplace.plugin.amplitude.prompt.experiment": "لخّص نتائج تجربة الدفع الجارية.",
  "marketplace.plugin.ando.tagline": "دردشة الفريق مع الوكلاء",
  "marketplace.plugin.ando.description":
    "يتيح Ando للوكلاء الانضمام إلى مساحة عمل كعضو، وقراءة القنوات والسلاسل، ونشر الرسائل. يسجّل كل مستخدم الدخول إلى حساب Ando الخاص به عبر المتصفح.",
  "marketplace.plugin.ando.app":
    "أدوات القنوات والسلاسل والرسائل، عبر خادم MCP الخاص بـ Ando مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.ando.prompt.catchUp": "لخّص ما حدث في قناة المنتج اليوم.",
  "marketplace.plugin.ando.prompt.mentions": "ما السلاسل التي تذكرني وما زالت تحتاج إلى رد؟",
  "marketplace.plugin.ando.prompt.draftUpdate": "اكتب مسودة تحديث للحالة في سلسلة الإطلاق.",
  "marketplace.plugin.apify.tagline": "استخراج بيانات الويب وأتمتته",
  "marketplace.plugin.apify.description":
    "يتيح Apify للوكلاء البحث في Apify Store، وتشغيل Actors التي تجمع بيانات الويب وتستخرجها، وقراءة النتائج. يسجّل كل مستخدم الدخول إلى حساب Apify الخاص به عبر المتصفح.",
  "marketplace.plugin.apify.app":
    "البحث عن Actors وتشغيلها ونتائج مجموعات البيانات، عبر خادم MCP الخاص بـ Apify مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.apify.prompt.findActor": "ابحث عن Actor يستخرج المراجعات من Google Maps.",
  "marketplace.plugin.apify.prompt.scrape": "استخرج أسماء المنتجات وأسعارها من صفحة هذه الفئة.",
  "marketplace.plugin.apify.prompt.lastRun": "اعرض نتائج آخر تشغيل لـ Actor لدي.",
  "marketplace.plugin.apollo.tagline": "جهات اتصال B2B والبحث عن العملاء",
  "marketplace.plugin.apollo.description":
    "يتيح Apollo للوكلاء البحث عن جهات اتصال B2B والشركات، وإثراء السجلات، ومراجعة التسلسلات في الحساب المسجّل. يسجّل كل مستخدم الدخول إلى حساب Apollo الخاص به عبر المتصفح.",
  "marketplace.plugin.apollo.app":
    "البحث عن جهات الاتصال والإثراء والتسلسلات، عبر خادم MCP الخاص بـ Apollo مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.apollo.prompt.findContacts": "ابحث عن نواب رؤساء الهندسة في شركات التقنية المالية في لندن.",
  "marketplace.plugin.apollo.prompt.enrich": "أثرِ قائمة الشركات هذه بالحجم والقطاع والموقع.",
  "marketplace.plugin.apollo.prompt.sequences": "أي من تسلسلاتي حقق أفضل معدل رد هذا الشهر؟",
  "marketplace.plugin.artie.tagline": "مسارات بيانات آنية",
  "marketplace.plugin.artie.description":
    "يتيح Artie للوكلاء إنشاء مسارات نسخ قواعد البيانات الآني في الحساب المسجّل وفحصها وإدارتها. يسجّل كل مستخدم الدخول إلى حساب Artie الخاص به عبر المتصفح.",
  "marketplace.plugin.artie.app":
    "إعداد المسارات وحالتها وإدارتها، عبر خادم MCP الخاص بـ Artie مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.artie.prompt.status": "أي من مساراتي فيه أخطاء أو تأخر الآن؟",
  "marketplace.plugin.artie.prompt.tables": "اعرض الجداول التي يكرّرها مسار Postgres إلى Snowflake.",
  "marketplace.plugin.artie.prompt.newPipeline": "ساعدني في إعداد مسار من قاعدة بيانات MySQL لدينا إلى BigQuery.",
  "marketplace.plugin.atlan.tagline": "فهرس البيانات وسلسلة نسبها",
  "marketplace.plugin.atlan.description":
    "يتيح Atlan للوكلاء البحث في أصول البيانات، وقراءة سلسلة النسب والملكية، وتحديث البيانات الوصفية للأصول بأذونات المستخدم المسجّل. يسجّل كل مستخدم الدخول إلى حساب Atlan الخاص به عبر المتصفح.",
  "marketplace.plugin.atlan.app":
    "البحث في الأصول وسلسلة النسب والبيانات الوصفية، عبر خادم MCP الخاص بـ Atlan مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.atlan.prompt.findTable": "أي جدول يحتوي على أرقام الإيرادات المعتمدة؟",
  "marketplace.plugin.atlan.prompt.lineage": "اعرض سلسلة النسب السابقة للوحة معلومات معدل الإلغاء الشهرية.",
  "marketplace.plugin.atlan.prompt.owner": "من يملك جدول الطلبات، وما لوحات المعلومات التي تستخدمه؟",
  "marketplace.plugin.attio.tagline": "سجلات CRM والصفقات",
  "marketplace.plugin.attio.description":
    "يتيح Attio للوكلاء البحث في السجلات، وتحديث الصفقات، وتسجيل الملاحظات، وإنشاء المهام في مساحة عمل الحساب المسجّل. يسجّل كل مستخدم الدخول إلى حساب Attio الخاص به عبر المتصفح.",
  "marketplace.plugin.attio.app":
    "البحث في السجلات وتحديث الصفقات والملاحظات والمهام، عبر خادم MCP الخاص بـ Attio مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.attio.prompt.staleDeals": "ما الصفقات المفتوحة التي لم يكن فيها أي نشاط خلال الأسبوعين الماضيين؟",
  "marketplace.plugin.attio.prompt.logNote": "سجّل ملاحظة في صفقة Acme بنقاط مكالمة اليوم.",
  "marketplace.plugin.attio.prompt.followUp": "أنشئ مهمة لمتابعة جهة الاتصال هذه يوم الثلاثاء القادم.",
  "marketplace.plugin.awsKnowledge.tagline": "البحث في وثائق AWS",
  "marketplace.plugin.awsKnowledge.description":
    "يتيح AWS Knowledge للوكلاء البحث في وثائق AWS الحالية وقراءتها، ومعرفة الخدمات والميزات المتوفرة في كل منطقة AWS. لا يحتاج إلى حساب ولا إلى مفتاح.",
  "marketplace.plugin.awsKnowledge.app":
    "البحث في وثائق AWS والتوفر حسب المنطقة، عبر خادم MCP الخاص بـ AWS Knowledge دون تسجيل دخول.",
  "marketplace.plugin.awsKnowledge.prompt.region": "هل Amazon Bedrock متوفر في eu-central-1؟",
  "marketplace.plugin.awsKnowledge.prompt.bestPractice": "ماذا توصي وثائق AWS بشأن التحكم في الوصول إلى حاويات S3؟",
  "marketplace.plugin.awsKnowledge.prompt.limits": "ما حدود التزامن الافتراضية في Lambda، وكيف أرفعها؟",
  "marketplace.plugin.base44.tagline": "منشئ تطبيقات بالذكاء الاصطناعي",
  "marketplace.plugin.base44.description":
    "يتيح Base44 للوكلاء إنشاء مشاريع Base44 وإدارتها، وتعديل رمز التطبيق في بيئته المعزولة، واستدعاء API الخاص بمنصة Base44. يسجّل كل مستخدم الدخول إلى حساب Base44 الخاص به عبر المتصفح.",
  "marketplace.plugin.base44.app":
    "أدوات المشاريع ورمز التطبيق والمنصة، عبر خادم MCP الخاص بـ Base44 مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.base44.prompt.listApps": "اعرض تطبيقات Base44 الخاصة بي ومتى تغيّر كل منها آخر مرة.",
  "marketplace.plugin.base44.prompt.newApp": "أنشئ تطبيق Base44 لحجز غرف الاجتماعات.",
  "marketplace.plugin.base44.prompt.fix": "أصلح التحقق من النموذج في صفحة التسجيل في تطبيقي.",
  "marketplace.plugin.basecamp.tagline": "المشاريع وقوائم المهام والرسائل",
  "marketplace.plugin.basecamp.description":
    "يتيح Basecamp للوكلاء قراءة المشاريع وسلاسل الرسائل، وإضافة المهام، ونشر التحديثات بالوصول الذي يملكه المستخدم المسجّل أصلًا. يسجّل كل مستخدم الدخول إلى حساب Basecamp الخاص به عبر المتصفح.",
  "marketplace.plugin.basecamp.app":
    "أدوات المشاريع والمهام والرسائل، عبر خادم MCP الخاص بـ Basecamp مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.basecamp.prompt.catchUp": "أطلعني على آخر مستجدات مشروع إعادة تصميم الموقع هذا الأسبوع.",
  "marketplace.plugin.basecamp.prompt.overdue": "ما المهام المسندة إليّ والمتأخرة؟",
  "marketplace.plugin.basecamp.prompt.addTodo": "أضف مهمة لمراجعة قائمة التحقق من الإطلاق قبل الخميس.",
  "marketplace.plugin.beehiiv.tagline": "منشورات النشرة البريدية والمشتركون",
  "marketplace.plugin.beehiiv.description":
    "يتيح beehiiv للوكلاء قراءة المنشورات والمشتركين وبيانات الأداء، وصياغة المنشورات في المطبوعات الخاصة بالحساب المسجّل. يسجّل كل مستخدم الدخول إلى حساب beehiiv الخاص به عبر المتصفح.",
  "marketplace.plugin.beehiiv.app":
    "أدوات المنشورات والمشتركين والتحليلات، عبر خادم MCP الخاص بـ beehiiv مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.beehiiv.prompt.topPosts": "أي من منشوراتي العشرة الأخيرة حقق أفضل معدلات الفتح والنقر؟",
  "marketplace.plugin.beehiiv.prompt.growth": "كيف تغيّر عدد مشتركيّ هذا الشهر، ومن أي المصادر؟",
  "marketplace.plugin.beehiiv.prompt.draftPost": "اكتب مسودة منشور يعلن عن أسعارنا الجديدة.",
  "marketplace.plugin.betterstack.tagline": "وقت التشغيل والسجلات والحوادث",
  "marketplace.plugin.betterstack.description":
    "يتيح Better Stack للوكلاء فحص المراقبات والحوادث، والاستعلام عن السجلات والمقاييس، وقراءة جداول المناوبة في الفريق المسجّل. يسجّل كل مستخدم الدخول إلى حساب Better Stack الخاص به عبر المتصفح.",
  "marketplace.plugin.betterstack.app":
    "أدوات المراقبة والحوادث والسجلات، عبر خادم MCP الخاص بـ Better Stack مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.betterstack.prompt.incidents": "ما الحوادث المفتوحة، وما أسبابها؟",
  "marketplace.plugin.betterstack.prompt.errors": "ابحث عن أكثر الأخطاء تكرارًا في سجلات API خلال آخر ساعة.",
  "marketplace.plugin.betterstack.prompt.onCall": "من المناوب في عطلة نهاية الأسبوع هذه؟",
  "marketplace.plugin.bird.tagline": "واجهات API للبريد الإلكتروني والرسائل النصية وواتساب",
  "marketplace.plugin.bird.description":
    "يتيح Bird للوكلاء إرسال البريد الإلكتروني ورسائل SMS وWhatsApp، والتحقق من النطاقات، وإدارة الأرقام، وفحص تسليم الرسائل في مساحة عمل الحساب المسجّل. يسجّل كل مستخدم الدخول إلى حساب Bird الخاص به عبر المتصفح.",
  "marketplace.plugin.bird.app":
    "أدوات المراسلة والنطاقات والأرقام والتسليم، عبر خادم MCP الخاص بـ Bird مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.bird.prompt.delivery": "لماذا فشل آخر بريد لإعادة تعيين كلمة المرور إلى هذا العنوان؟",
  "marketplace.plugin.bird.prompt.domain": "افحص سجلات DNS لنطاق الإرسال لدينا وأخبرني بما ينقص.",
  "marketplace.plugin.bird.prompt.testSms": "أرسل رسالة SMS تجريبية إلى رقمي بالقالب الجديد.",
  "marketplace.plugin.blotato.tagline": "النشر على وسائل التواصل الاجتماعي",
  "marketplace.plugin.blotato.description":
    "يتيح Blotato للوكلاء صياغة المنشورات وجدولتها ونشرها على الحسابات الاجتماعية التي يربطها المستخدم في Blotato. يسجّل كل مستخدم الدخول إلى حساب Blotato الخاص به عبر المتصفح.",
  "marketplace.plugin.blotato.app":
    "صياغة المنشورات وجدولتها ونشرها، عبر خادم MCP الخاص بـ Blotato مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.blotato.prompt.draftThread": "اكتب مسودة منشور على LinkedIn من مقالة المدونة هذه.",
  "marketplace.plugin.blotato.prompt.schedule": "جدول هذا المنشور يوم الثلاثاء الساعة 9:00 على حسابي في X.",
  "marketplace.plugin.blotato.prompt.queue": "ما المنشورات المجدولة لهذا الأسبوع؟",
  "marketplace.plugin.brex.tagline": "النفقات والبطاقات والفواتير",
  "marketplace.plugin.brex.description":
    "يتيح Brex للوكلاء البحث عن النفقات والمستخدمين والبطاقات والمعاملات المصرفية والفواتير في حساب المستخدم المسجّل. يسجّل كل مستخدم الدخول إلى حساب Brex الخاص به عبر المتصفح.",
  "marketplace.plugin.brex.app":
    "البحث عن النفقات والبطاقات والمعاملات والفواتير، عبر خادم MCP الخاص بـ Brex مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.brex.prompt.missingReceipts": "ما نفقاتي هذا الشهر التي ينقصها إيصال؟",
  "marketplace.plugin.brex.prompt.teamSpend": "لخّص إنفاق البطاقات بحسب الفريق للربع الماضي.",
  "marketplace.plugin.brex.prompt.bills": "ما الفواتير المستحقة خلال الأسبوعين القادمين؟",
  "marketplace.plugin.brightdata.tagline": "البحث في الويب واستخراج بياناته",
  "marketplace.plugin.brightdata.description":
    "يتيح Bright Data للوكلاء البحث في الويب، وقراءة الصفحات بتنسيق Markdown، وجمع بيانات منظمة من المواقع العامة عبر بنية Bright Data لتجاوز الحظر والمتصفحات. يسجّل كل مستخدم الدخول إلى حساب Bright Data الخاص به عبر المتصفح، وتستخدم الطلبات حصة ذلك الحساب.",
  "marketplace.plugin.brightdata.app":
    "البحث في الويب واستخراج الصفحات وبيانات الويب المنظمة، عبر خادم MCP الخاص بـ Bright Data مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.brightdata.prompt.search": "ابحث في الويب عن مراجعات حديثة لهذا المنتج ولخّصها.",
  "marketplace.plugin.brightdata.prompt.scrape": "اقرأ هذه الصفحة بتنسيق Markdown واعرض الأسعار الظاهرة فيها.",
  "marketplace.plugin.brightdata.prompt.compare": "اجمع صفحات الأسعار العامة لهؤلاء المنافسين الثلاثة وقارن بين خططهم.",
  "marketplace.plugin.browserless.tagline": "متصفحات سحابية للوكلاء",
  "marketplace.plugin.browserless.description":
    "يتيح Browserless للوكلاء فتح الصفحات في متصفح مستضاف، وقراءة محتواها، والتقاط لقطات الشاشة، وإنشاء ملفات PDF، حتى في المواقع التي تحتاج إلى JavaScript. يسجّل كل مستخدم الدخول إلى حساب Browserless الخاص به عبر المتصفح.",
  "marketplace.plugin.browserless.app":
    "جلسات المتصفح المستضافة ومحتوى الصفحات ولقطات الشاشة وملفات PDF، عبر خادم MCP الخاص بـ Browserless مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.browserless.prompt.readPage": "افتح هذه الصفحة في متصفح وأعطني نصها الرئيسي.",
  "marketplace.plugin.browserless.prompt.screenshot": "التقط لقطة شاشة كاملة لصفحة الأسعار لدينا.",
  "marketplace.plugin.browserless.prompt.pdf": "أنشئ ملف PDF لهذه المقالة.",
  "marketplace.plugin.buffer.tagline": "جدولة وسائل التواصل الاجتماعي",
  "marketplace.plugin.buffer.description":
    "يتيح Buffer للوكلاء قراءة القنوات المتصلة وقائمة انتظار المنشورات والمسودات والأفكار، وقراءة تحليلات المنشورات، وصياغة المنشورات وجدولتها وتعديلها. يسجّل كل مستخدم الدخول إلى حساب Buffer الخاص به عبر المتصفح.",
  "marketplace.plugin.buffer.app":
    "القنوات وقائمة الانتظار والمسودات والأفكار وتحليلات المنشورات، عبر خادم MCP الخاص بـ Buffer مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.buffer.prompt.queue": "ما الموجود في قائمة انتظار Buffer لهذا الأسبوع؟",
  "marketplace.plugin.buffer.prompt.draft": "اكتب مسودة منشور على LinkedIn عن إصدارنا الجديد واحفظها كمسودة في Buffer.",
  "marketplace.plugin.buffer.prompt.analytics": "أي من منشوراتي في الشهر الماضي حقق أعلى تفاعل؟",
  "marketplace.plugin.buildkite.tagline": "مسارات CI وعمليات البناء",
  "marketplace.plugin.buildkite.description":
    "يتيح Buildkite للوكلاء قراءة المسارات وعمليات البناء والمهام والسجلات ونتائج الاختبارات، ومعرفة سبب فشل عملية البناء، في المؤسسات التابعة للحساب المسجّل. يسجّل كل مستخدم الدخول إلى حساب Buildkite الخاص به عبر المتصفح.",
  "marketplace.plugin.buildkite.app":
    "المسارات وعمليات البناء وسجلات المهام ونتائج الاختبارات، عبر خادم MCP الخاص بـ Buildkite مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.buildkite.prompt.failedBuild": "لماذا فشلت آخر عملية بناء على main؟",
  "marketplace.plugin.buildkite.prompt.flaky": "ما الاختبارات التي فشلت أكثر من غيرها في آخر أسبوع من عمليات البناء؟",
  "marketplace.plugin.buildkite.prompt.status": "اعرض حالة عمليات البناء المفتوحة لهذا الفرع.",
  "marketplace.plugin.calendly.tagline": "الجدولة والتوفر",
  "marketplace.plugin.calendly.description":
    "يتيح Calendly للوكلاء التحقق من التوفر، والبحث عن الأحداث المجدولة والمدعوين، وإدارة أنواع الأحداث وروابط الحجز. يسجّل كل مستخدم الدخول إلى حساب Calendly الخاص به عبر المتصفح.",
  "marketplace.plugin.calendly.app":
    "التوفر والأحداث المجدولة وروابط الحجز، عبر خادم MCP الخاص بـ Calendly مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.calendly.prompt.week": "ما اجتماعات Calendly التي لدي هذا الأسبوع؟",
  "marketplace.plugin.calendly.prompt.availability": "متى أكون متاحًا لاجتماع مدته 30 دقيقة يوم الخميس؟",
  "marketplace.plugin.calendly.prompt.link": "أعطني رابط الحجز لنوع حدث مكالمة التعارف الخاص بي.",
  "marketplace.plugin.cartesia.tagline": "الكلام والأصوات",
  "marketplace.plugin.cartesia.description":
    "يتيح Cartesia للوكلاء تحويل النص إلى كلام، ونسخ الصوت إلى نص، وعرض الأصوات واستنساخها وتعريبها. يسجّل كل مستخدم الدخول إلى حساب Cartesia الخاص به عبر المتصفح، وتستهلك كل عملية توليد من رصيد ذلك الحساب.",
  "marketplace.plugin.cartesia.app":
    "تحويل النص إلى كلام والنسخ وإدارة الأصوات، عبر خادم MCP الخاص بـ Cartesia مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.cartesia.prompt.speech": "اقرأ هذه الفقرة بصوت عالٍ بصوت دافئ من Cartesia وأعطني الملف الصوتي.",
  "marketplace.plugin.cartesia.prompt.voices": "اعرض أصوات Cartesia التي تتحدث الألمانية.",
  "marketplace.plugin.cartesia.prompt.transcribe": "انسخ هذا الملف الصوتي إلى نص.",
  "marketplace.plugin.circleback.tagline": "ملاحظات الاجتماعات ونصوصها",
  "marketplace.plugin.circleback.description":
    "يتيح Circleback للوكلاء البحث في الاجتماعات، وقراءة الملاحظات والنصوص وبنود العمل، والبحث عن الأشخاص والشركات المذكورين فيها. يسجّل كل مستخدم الدخول إلى حساب Circleback الخاص به عبر المتصفح.",
  "marketplace.plugin.circleback.app":
    "الاجتماعات والملاحظات والنصوص وبنود العمل، عبر خادم MCP الخاص بـ Circleback مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.circleback.prompt.lastMeeting": "لخّص آخر اجتماع لي مع Acme وبنود العمل فيه.",
  "marketplace.plugin.circleback.prompt.mentions": "ابحث أين ذُكر التسعير في نصوص اجتماعات هذا الشهر.",
  "marketplace.plugin.circleback.prompt.openItems": "ما بنود العمل المسندة إليّ التي ما زالت مفتوحة؟",
  "marketplace.plugin.clarify.tagline": "البيانات والإشارات الصناعية",
  "marketplace.plugin.clarify.description":
    "يتيح Clarify للوكلاء قراءة الإشارات والسلاسل الزمنية والأحداث من البيانات الصناعية في مؤسسة Clarify المسجّلة. يسجّل كل مستخدم الدخول إلى حساب Clarify الخاص به عبر المتصفح.",
  "marketplace.plugin.clarify.app":
    "الإشارات الصناعية والسلاسل الزمنية والأحداث، عبر خادم MCP الخاص بـ Clarify مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.clarify.prompt.trend": "كيف تغيّرت إشارات الحرارة في هذا الموقع خلال آخر 24 ساعة؟",
  "marketplace.plugin.clarify.prompt.anomalies": "ما الإشارات التي خرجت عن نطاقها الطبيعي هذا الأسبوع؟",
  "marketplace.plugin.clarify.prompt.find": "ابحث عن الإشارات التي تقيس ضغط المضخة.",
  "marketplace.plugin.clerk.tagline": "المصادقة والمستخدمون",
  "marketplace.plugin.clerk.description":
    "يتيح Clerk للوكلاء إنشاء تطبيقات Clerk وإعدادها، وعرض إعدادات المصادقة، وإدارة المستخدمين، وفحص سجلات DNS لنُسخ الإنتاج. يسجّل كل مستخدم الدخول إلى حساب Clerk الخاص به عبر المتصفح.",
  "marketplace.plugin.clerk.app":
    "التطبيقات وإعدادات المصادقة والمستخدمون، عبر خادم MCP الخاص بـ Clerk مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.clerk.prompt.apps": "اعرض تطبيقات Clerk الخاصة بي ونُسخها.",
  "marketplace.plugin.clerk.prompt.signups": "من سجّل في نسخة التطوير الخاصة بي هذا الأسبوع؟",
  "marketplace.plugin.clerk.prompt.dns": "ما سجلات DNS التي ما زالت نسخة الإنتاج الخاصة بي تحتاج إليها؟",
  "marketplace.plugin.clickhouse.tagline": "استعلامات ClickHouse Cloud للقراءة فقط",
  "marketplace.plugin.clickhouse.description":
    "يتيح ClickHouse Cloud للوكلاء عرض الخدمات وقواعد البيانات والجداول، وتشغيل استعلامات SELECT للقراءة فقط، وقراءة النسخ الاحتياطية وClickPipes والتكاليف. يسجّل كل مستخدم الدخول إلى حساب ClickHouse Cloud الخاص به عبر المتصفح، ويجب تشغيل خادم MCP البعيد لكل خدمة.",
  "marketplace.plugin.clickhouse.app":
    "الخدمات والمخططات والاستعلامات للقراءة فقط والتكاليف، عبر خادم MCP الخاص بـ ClickHouse Cloud مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.clickhouse.prompt.tables":
    "ما الجداول الموجودة في قاعدة بيانات التحليلات لخدمة الإنتاج الخاصة بي؟",
  "marketplace.plugin.clickhouse.prompt.query": "كم حدثًا في اليوم خزّنّا الأسبوع الماضي؟",
  "marketplace.plugin.clickhouse.prompt.cost": "كم كلّفت مؤسسة ClickHouse Cloud الخاصة بي الشهر الماضي؟",
  "marketplace.plugin.close.tagline": "CRM للمبيعات",
  "marketplace.plugin.close.description":
    "يتيح Close للوكلاء البحث عن العملاء المحتملين وجهات الاتصال والفرص، وقراءة سجل النشاط، وتسجيل الملاحظات والمهام. يسجّل كل مستخدم الدخول إلى حساب Close الخاص به عبر المتصفح، ويختار المستخدم نطاقات الوصول عند تسجيل الدخول.",
  "marketplace.plugin.close.app":
    "العملاء المحتملون وجهات الاتصال والفرص والأنشطة، عبر خادم MCP الخاص بـ Close مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.close.prompt.stale": "ما الفرص المفتوحة التي لم يكن فيها أي نشاط خلال الأسبوعين الماضيين؟",
  "marketplace.plugin.close.prompt.lead": "لخّص سجل العميل المحتمل Acme.",
  "marketplace.plugin.close.prompt.note": "سجّل ملاحظة في هذا العميل المحتمل بنقاط مكالمة اليوم.",
  "marketplace.plugin.cloudinary.tagline": "أصول الصور والفيديو",
  "marketplace.plugin.cloudinary.description":
    "يتيح Cloudinary للوكلاء البحث في الصور ومقاطع الفيديو والملفات ورفعها ووسمها وتنظيمها، وبناء روابط التحويل. يسجّل كل مستخدم الدخول إلى حساب Cloudinary الخاص به عبر المتصفح.",
  "marketplace.plugin.cloudinary.app":
    "البحث في الأصول ورفعها ووسمها والمجلدات، عبر خادم MCP الخاص بـ Cloudinary مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.cloudinary.prompt.find": "ابحث عن صور المنتجات الموسومة summer في حساب Cloudinary الخاص بي.",
  "marketplace.plugin.cloudinary.prompt.upload": "ارفع هذه الصورة إلى مجلد التسويق.",
  "marketplace.plugin.cloudinary.prompt.resize": "أعطني رابطًا لهذه الصورة بعد تغيير عرضها إلى 800 بكسل.",
  "marketplace.plugin.coda.tagline": "المستندات والصفحات والجداول",
  "marketplace.plugin.coda.description":
    "يتيح Coda للوكلاء قراءة المستندات والصفحات والجداول وكتابتها في مساحة عمل الحساب المسجّل. يسجّل كل مستخدم الدخول إلى حساب Coda الخاص به عبر المتصفح.",
  "marketplace.plugin.coda.app": "المستندات والصفحات والجداول، عبر خادم MCP الخاص بـ Coda مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.coda.prompt.summary": "لخّص مستند خطة المشروع في Coda.",
  "marketplace.plugin.coda.prompt.table": "ما الصفوف التي ما زالت مفتوحة في جدول متابعة الإطلاق؟",
  "marketplace.plugin.coda.prompt.page": "اكتب مسودة صفحة جديدة في هذا المستند بملاحظات اجتماع اليوم.",
  "marketplace.plugin.coingecko.tagline": "بيانات سوق العملات المشفرة",
  "marketplace.plugin.coingecko.description":
    "يتيح CoinGecko للوكلاء قراءة أسعار العملات المشفرة الحالية والتاريخية، والقيمة السوقية، وحجم التداول، وبيانات الرموز من CoinGecko API. الخادم العام لا يحتاج إلى حساب ولا إلى مفتاح.",
  "marketplace.plugin.coingecko.app":
    "أسعار العملات المشفرة وبيانات السوق، عبر خادم MCP الخاص بـ CoinGecko دون تسجيل دخول.",
  "marketplace.plugin.coingecko.prompt.price": "ما الأسعار الحالية لـ Bitcoin وEthereum باليورو؟",
  "marketplace.plugin.coingecko.prompt.topMovers": "أي من أفضل 100 عملة تحركت أكثر خلال آخر 24 ساعة؟",
  "marketplace.plugin.coingecko.prompt.history": "اعرض سعر الإغلاق اليومي لـ Solana خلال آخر 30 يومًا.",
  "marketplace.plugin.coinmarketcap.tagline": "بيانات سوق العملات المشفرة وأخبارها",
  "marketplace.plugin.coinmarketcap.description":
    "يتيح CoinMarketCap للوكلاء قراءة أسعار العملات المشفرة وبيانات السوق والمؤشرات الفنية والمقاييس على السلسلة ومعنويات السوق وأخبار العملات المشفرة من CoinMarketCap. يسجّل كل مستخدم الدخول إلى حساب CoinMarketCap الخاص به عبر المتصفح، أو يتصل بمفتاح API. يتضمن الحساب المجاني رصيدًا شهريًا. الأدوات تقرأ البيانات فقط: لا يمكنها التداول ولا نقل الأموال.",
  "marketplace.plugin.coinmarketcap.app":
    "أسعار العملات المشفرة وبيانات السوق والمؤشرات والأخبار، عبر خادم MCP الخاص بـ CoinMarketCap مع تسجيل الدخول عبر المتصفح أو مفتاح API.",
  "marketplace.plugin.coinmarketcap.prompt.price":
    "ما الأسعار الحالية لـ Bitcoin وEthereum، وكيف تغيّرت خلال آخر 7 أيام؟",
  "marketplace.plugin.coinmarketcap.prompt.market":
    "أعطني نظرة عامة على السوق: القيمة السوقية الإجمالية وهيمنة Bitcoin ومؤشر الخوف والطمع.",
  "marketplace.plugin.coinmarketcap.prompt.rsi": "اعرض مؤشري RSI وMACD لمدة 14 يومًا لـ Solana، وأخبرني بما يدلان عليه.",
  "marketplace.plugin.convex.tagline": "إرشادات إعداد تطبيقات Convex",
  "marketplace.plugin.convex.description":
    "يمنح Convex الوكلاء دليل Convex لبدء تطبيق جديد أو إضافة Convex إلى مشروع قائم، إضافة إلى إرشادات حول الفهارس والترقيم والتوسّع. أدوات الإرشاد هذه لا تحتاج إلى حساب ولا إلى مفتاح.",
  "marketplace.plugin.convex.app":
    "إرشادات إعداد تطبيقات Convex وتوسيعها، عبر خادم MCP الخاص بـ Convex دون تسجيل دخول.",
  "marketplace.plugin.convex.prompt.newApp": "ابدأ تطبيق Convex جديدًا لقائمة مهام مشتركة مع تسجيل الدخول.",
  "marketplace.plugin.convex.prompt.addConvex": "أضف Convex كخلفية لمشروع React القائم هذا.",
  "marketplace.plugin.convex.prompt.scaling": "كيف أفهرس جدول رسائل يصل إلى ملايين الصفوف وأرقّم صفحاته؟",
  "marketplace.plugin.craft.tagline": "الملاحظات والمستندات والمهام",
  "marketplace.plugin.craft.description":
    "يتيح Craft للوكلاء قراءة المستندات والمهام والبحث فيها وتحديثها في مساحة Craft التي يوافق عليها المستخدم. يسجّل كل مستخدم الدخول إلى حساب Craft الخاص به عبر المتصفح.",
  "marketplace.plugin.craft.app": "المستندات والبحث والمهام، عبر خادم MCP الخاص بـ Craft مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.craft.prompt.search": "ابحث عن ملاحظات Craft الخاصة بي عن خارطة طريق الربع الثالث.",
  "marketplace.plugin.craft.prompt.summary": "لخّص الملاحظات اليومية لهذا الأسبوع.",
  "marketplace.plugin.craft.prompt.tasks": "أضف بنود العمل هذه كمهام في Craft.",
  "marketplace.plugin.crustdata.tagline": "بيانات الشركات والأشخاص",
  "marketplace.plugin.crustdata.description":
    "يتيح Crustdata للوكلاء البحث عن الشركات والأشخاص وإثراء بياناتهم، والبحث في قوائم الوظائف، وتتبع المنشورات الاجتماعية. يسجّل كل مستخدم الدخول إلى حساب Crustdata الخاص به عبر المتصفح، ويستهلك كل طلب من رصيد ذلك الحساب.",
  "marketplace.plugin.crustdata.app":
    "البحث عن الشركات والأشخاص والإثراء والوظائف والمنشورات، عبر خادم MCP الخاص بـ Crustdata مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.crustdata.prompt.companies":
    "ابحث عن شركات التقنية المالية في برلين في مرحلة Series A التي يعمل فيها من 50 إلى 200 موظف.",
  "marketplace.plugin.crustdata.prompt.profile":
    "أعطني ملفًا تعريفيًا لهذه الشركة: عدد الموظفين والتمويل والتعيينات الأخيرة.",
  "marketplace.plugin.crustdata.prompt.jobs": "ما الوظائف الهندسية التي تعلن عنها هذه الشركة الآن؟",
  "marketplace.plugin.customerio.tagline": "بيانات مراسلة العملاء",
  "marketplace.plugin.customerio.description":
    "يتيح Customer.io للوكلاء قراءة الأشخاص والشرائح والحملات والبث ومقاييس الرسائل في مساحات العمل التي يختارها المستخدم. يسجّل كل مستخدم الدخول إلى حساب Customer.io الخاص به عبر المتصفح، ويجب أن يفعّل مسؤول MCP للحساب أولًا.",
  "marketplace.plugin.customerio.app":
    "الأشخاص والشرائح والحملات ومقاييس الرسائل، عبر خادم MCP الخاص بـ Customer.io مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.customerio.prompt.campaigns": "كيف كان أداء حملات Customer.io النشطة لدي الشهر الماضي؟",
  "marketplace.plugin.customerio.prompt.segment": "كم شخصًا في شريحة مستخدمي الفترة التجريبية؟",
  "marketplace.plugin.customerio.prompt.person": "اعرض الملف الشخصي وآخر رسائل هذا العميل.",
  "marketplace.plugin.dart.tagline": "المهام ومستندات المشاريع",
  "marketplace.plugin.dart.description":
    "يتيح Dart للوكلاء قراءة المهام والمشاريع والمستندات وإنشاءها وتحديثها في مساحة عمل الحساب المسجّل. يسجّل كل مستخدم الدخول إلى حساب Dart الخاص به عبر المتصفح.",
  "marketplace.plugin.dart.app": "المهام والمشاريع والمستندات، عبر خادم MCP الخاص بـ Dart مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.dart.prompt.mine": "ما مهام Dart المسندة إليّ هذا الأسبوع؟",
  "marketplace.plugin.dart.prompt.create": "أنشئ مهام Dart لكل خطوة من هذه الخطة.",
  "marketplace.plugin.dart.prompt.doc": "لخّص مستند موجز المشروع في Dart.",
  "marketplace.plugin.datadog.tagline": "المراقبة والسجلات والتتبعات",
  "marketplace.plugin.datadog.description":
    "يتيح Datadog للوكلاء البحث في السجلات والمقاييس والتتبعات والمراقبات ولوحات المعلومات والحوادث في مؤسسة الحساب المسجّل. يسجّل كل مستخدم الدخول إلى حساب Datadog الخاص به على موقع US1 عبر المتصفح.",
  "marketplace.plugin.datadog.app":
    "السجلات والمقاييس والتتبعات والمراقبات والحوادث، عبر خادم MCP الخاص بـ Datadog مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.datadog.prompt.errors": "ما الخدمات التي سجّلت أكثر الأخطاء خلال آخر ساعة؟",
  "marketplace.plugin.datadog.prompt.monitor": "لماذا تُطلق مراقبة زمن استجابة الدفع تنبيهًا؟",
  "marketplace.plugin.datadog.prompt.incident": "لخّص الحوادث المفتوحة وحالتها.",
  "marketplace.plugin.datadogEu.tagline": "المراقبة والسجلات والتتبعات",
  "marketplace.plugin.datadogEu.description":
    "يتيح Datadog EU للوكلاء البحث في السجلات والمقاييس والتتبعات والمراقبات ولوحات المعلومات والحوادث في مؤسسة الحساب المسجّل. يسجّل كل مستخدم الدخول إلى حساب Datadog الخاص به على موقع EU (datadoghq.eu) عبر المتصفح.",
  "marketplace.plugin.datadogEu.app":
    "السجلات والمقاييس والتتبعات والمراقبات والحوادث، عبر خادم MCP الخاص بـ Datadog في الاتحاد الأوروبي مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.datadogEu.prompt.errors": "ما الخدمات التي سجّلت أكثر الأخطاء خلال آخر ساعة؟",
  "marketplace.plugin.datadogEu.prompt.monitor": "لماذا تُطلق مراقبة زمن استجابة الدفع تنبيهًا؟",
  "marketplace.plugin.datadogEu.prompt.incident": "لخّص الحوادث المفتوحة وحالتها.",
  "marketplace.plugin.dataforseo.tagline": "بيانات SEO والبحث",
  "marketplace.plugin.dataforseo.description":
    "يتيح DataForSEO للوكلاء قراءة نتائج البحث وأحجام الكلمات المفتاحية والروابط الخلفية والترتيب وبيانات الصفحة. يسجّل كل مستخدم الدخول إلى حساب DataForSEO الخاص به عبر المتصفح، ويُدفع ثمن كل طلب من رصيد ذلك الحساب.",
  "marketplace.plugin.dataforseo.app":
    "نتائج البحث والكلمات المفتاحية والروابط الخلفية والترتيب، عبر خادم MCP الخاص بـ DataForSEO مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.dataforseo.prompt.keywords": "ما حجم البحث الشهري لهذه الكلمات المفتاحية في الولايات المتحدة؟",
  "marketplace.plugin.dataforseo.prompt.serp": "من يحتل المراتب العشر الأولى في Google لهذا الاستعلام؟",
  "marketplace.plugin.dataforseo.prompt.backlinks": "لخّص ملف الروابط الخلفية لهذا النطاق.",
  "marketplace.plugin.dealroom.tagline": "بيانات الشركات الناشئة والمستثمرين",
  "marketplace.plugin.dealroom.description":
    "يتيح Dealroom للوكلاء البحث عن الشركات والمستثمرين وجولات التمويل والمؤسسين، وتحليل المستثمرين والمستثمرين المشاركين. يسجّل كل مستخدم الدخول إلى حساب Dealroom الخاص به عبر المتصفح، ويحتاج الوصول عبر MCP إلى مقعد Dealroom Premium.",
  "marketplace.plugin.dealroom.app":
    "الشركات والمستثمرون وجولات التمويل والمؤسسون، عبر خادم MCP الخاص بـ Dealroom مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.dealroom.prompt.rounds":
    "أي شركات التقنية المناخية الناشئة في أوروبا جمعت جولة Series A هذا الربع؟",
  "marketplace.plugin.dealroom.prompt.investor": "ما الشركات التي دعمها هذا المستثمر خلال السنتين الماضيتين؟",
  "marketplace.plugin.dealroom.prompt.company":
    "أعطني ملفًا تعريفيًا لهذه الشركة الناشئة: التمويل والمستثمرون وعدد الموظفين.",
  "marketplace.plugin.deepledger.tagline": "مسك الدفاتر لـ QuickBooks وXero",
  "marketplace.plugin.deepledger.description":
    "يتيح DeepLedger للوكلاء قراءة المعاملات والتقارير والذمم المدينة والدائنة وتسجيلها في QuickBooks Online وXero وBill.com، والمساعدة في التسوية وإقفال نهاية الشهر. يسجّل كل مستخدم الدخول إلى حساب DeepLedger الخاص به عبر المتصفح.",
  "marketplace.plugin.deepledger.app":
    "مسك الدفاتر والتقارير وإقفال نهاية الشهر، عبر خادم MCP الخاص بـ DeepLedger مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.deepledger.prompt.pnl": "اعرض تقرير الأرباح والخسائر للشهر الماضي.",
  "marketplace.plugin.deepledger.prompt.uncategorized": "ما المعاملات المصرفية التي لم تُصنَّف بعد؟",
  "marketplace.plugin.deepledger.prompt.receivables": "ما الفواتير المتأخرة أكثر من 30 يومًا؟",
  "marketplace.plugin.deepwiki.tagline": "وثائق مستودعات GitHub العامة",
  "marketplace.plugin.deepwiki.description":
    "يتيح DeepWiki للوكلاء قراءة الوثائق المولّدة لمستودعات GitHub العامة وطرح أسئلة عن شيفرتها. لا يحتاج إلى حساب ولا إلى مفتاح.",
  "marketplace.plugin.deepwiki.app": "وثائق المستودعات وأسئلة الشيفرة، عبر خادم MCP الخاص بـ DeepWiki دون تسجيل دخول.",
  "marketplace.plugin.deepwiki.prompt.architecture": "اشرح بنية مستودع facebook/react.",
  "marketplace.plugin.deepwiki.prompt.whereDefined": "في vercel/next.js، أين يُنفَّذ تخزين الموجّه المؤقت؟",
  "marketplace.plugin.deepwiki.prompt.topics": "اعرض مواضيع الوثائق لمستودع tokio-rs/tokio.",
  "marketplace.plugin.dida365.tagline": "المهام والقوائم",
  "marketplace.plugin.dida365.description":
    "يتيح DIDA (滴答清单) للوكلاء قراءة المهام والقوائم وإضافتها وتحديثها. يسجّل كل مستخدم الدخول إلى حساب DIDA الخاص به عبر المتصفح.",
  "marketplace.plugin.dida365.app": "المهام والقوائم، عبر خادم MCP الخاص بـ DIDA مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.dida365.prompt.today": "ما مهام DIDA المستحقة اليوم؟",
  "marketplace.plugin.dida365.prompt.capture": "أضف بنود العمل هذه إلى صندوق الوارد في DIDA.",
  "marketplace.plugin.dida365.prompt.week": "ما مهام DIDA التي أكملتها الأسبوع الماضي؟",
  "marketplace.plugin.digitalocean.tagline": "الموارد السحابية والتطبيقات",
  "marketplace.plugin.digitalocean.description":
    "يتيح DigitalOcean للوكلاء إيجاد أدوات App Platform وDroplets وقواعد البيانات وKubernetes وSpaces والشبكات وتشغيلها عبر عنوان موجّه واحد. يسجّل كل مستخدم الدخول إلى حساب DigitalOcean الخاص به عبر المتصفح.",
  "marketplace.plugin.digitalocean.app":
    "التطبيقات وDroplets وقواعد البيانات وموارد سحابية أخرى، عبر خادم MCP الخاص بـ DigitalOcean مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.digitalocean.prompt.droplets": "اعرض Droplets الخاصة بي مع مناطقها وأحجامها.",
  "marketplace.plugin.digitalocean.prompt.deploy": "لماذا فشل آخر نشر لتطبيقي في App Platform؟",
  "marketplace.plugin.digitalocean.prompt.databases": "ما قواعد البيانات المُدارة لدي، وما الخطة التي تستخدمها كل منها؟",
  "marketplace.plugin.dropbox.tagline": "الملفات والمجلدات",
  "marketplace.plugin.dropbox.description":
    "يتيح Dropbox للوكلاء عرض الملفات والمجلدات والبحث فيها وقراءتها ورفعها، وإنشاء روابط المشاركة. يسجّل كل مستخدم الدخول إلى حساب Dropbox الخاص به عبر المتصفح.",
  "marketplace.plugin.dropbox.app":
    "البحث في الملفات وقراءتها ورفعها ومشاركتها، عبر خادم MCP الخاص بـ Dropbox مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.dropbox.prompt.find": "ابحث عن أحدث نسخة من تقرير الربع الثالث في Dropbox الخاص بي.",
  "marketplace.plugin.dropbox.prompt.summary": "لخّص ملفات PDF في مجلد العقود لدي.",
  "marketplace.plugin.dropbox.prompt.save": "احفظ هذه المسودة في مجلد المسودات في Dropbox.",
  "marketplace.plugin.eden.tagline": "محتوى المبدعين ومنشوراتهم",
  "marketplace.plugin.eden.description":
    "يتيح Eden للوكلاء البحث في المنشورات الاجتماعية، وقراءة التحليلات عبر المنصات، وصياغة المنشورات وجدولتها، وتنتظر موافقة المستخدم. يسجّل كل مستخدم الدخول إلى حساب Eden الخاص به عبر المتصفح.",
  "marketplace.plugin.eden.app":
    "البحث في المنشورات والتحليلات والمسودات والجدولة، عبر خادم MCP الخاص بـ Eden مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.eden.prompt.trends": "ما المنشورات التي حققت أفضل أداء في مجالي هذا الأسبوع؟",
  "marketplace.plugin.eden.prompt.analytics": "كيف كان أداء منشوراتي عبر المنصات في الشهر الماضي؟",
  "marketplace.plugin.eden.prompt.draft": "اكتب مسودة ثلاث أفكار لمنشورات من هذه المقالة واحفظها في Eden.",
  "marketplace.plugin.era.tagline": "المالية الشخصية",
  "marketplace.plugin.era.description":
    "يتيح Era للوكلاء قراءة الحسابات والمعاملات والرؤى للحسابات المصرفية التي يربطها المستخدم بـ Era. يسجّل كل مستخدم الدخول إلى حساب Era الخاص به عبر المتصفح.",
  "marketplace.plugin.era.app": "الحسابات والمعاملات والرؤى، عبر خادم MCP الخاص بـ Era مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.era.prompt.spending": "كم أنفقت على المطاعم في الشهر الماضي؟",
  "marketplace.plugin.era.prompt.subscriptions": "ما الاشتراكات المتكررة التي أدفع ثمنها؟",
  "marketplace.plugin.era.prompt.balances": "لخّص أرصدة حساباتي.",
  "marketplace.plugin.etoro.tagline": "المحفظة وبيانات السوق",
  "marketplace.plugin.etoro.description":
    "يتيح eToro للوكلاء قراءة محفظة المستخدم ومراكزه وبيانات السوق عبر eToro Public API، والبحث عن مسارات API. يسجّل كل مستخدم الدخول إلى حساب eToro الخاص به عبر المتصفح، ويمكن للخادم أيضًا استدعاء مسارات API التي تغيّر الحساب، مثل الأوامر.",
  "marketplace.plugin.etoro.app":
    "المحفظة والمراكز ومسارات Public API، عبر خادم MCP الخاص بـ eToro مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.etoro.prompt.portfolio": "لخّص محفظتي في eToro وكيف تحركت اليوم.",
  "marketplace.plugin.etoro.prompt.copied": "من المتداولون الذين أنسخ صفقاتهم، وكيف حالهم؟",
  "marketplace.plugin.etoro.prompt.routes": "ما مسارات eToro Public API التي تُرجع بيانات السوق؟",
  "marketplace.plugin.evernote.tagline": "الملاحظات ودفاتر الملاحظات",
  "marketplace.plugin.evernote.description":
    "يتيح Evernote للوكلاء قراءة الملاحظات والبحث فيها وإنشاءها. يسجّل كل مستخدم الدخول إلى حساب Evernote الخاص به عبر المتصفح.",
  "marketplace.plugin.evernote.app":
    "البحث في الملاحظات وقراءتها وإنشاؤها، عبر خادم MCP الخاص بـ Evernote مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.evernote.prompt.search": "ابحث عن ملاحظات Evernote الخاصة بي عن تجديد المطبخ.",
  "marketplace.plugin.evernote.prompt.summary": "لخّص الملاحظات التي حفظتها الأسبوع الماضي.",
  "marketplace.plugin.evernote.prompt.create": "أنشئ ملاحظة في Evernote بملاحظات هذا الاجتماع.",
  "marketplace.plugin.exa.tagline": "البحث في الويب للوكلاء",
  "marketplace.plugin.exa.description":
    "يتيح Exa للوكلاء البحث في الويب وقراءة الصفحات كنص نظيف. لا يحتاج إلى حساب ولا إلى مفتاح.",
  "marketplace.plugin.exa.app": "البحث في الويب وقراءة الصفحات، عبر خادم MCP الخاص بـ Exa دون تسجيل دخول.",
  "marketplace.plugin.exa.prompt.findPapers": "ابحث عن أوراق بحثية حديثة عن تقييم التوليد المعزز بالاسترجاع.",
  "marketplace.plugin.exa.prompt.companyResearch": "ابحث عن صفحات الوثائق الرسمية لـ Stripe Billing API.",
  "marketplace.plugin.exa.prompt.readPage": "اقرأ تدوينة المدونة هذه واعرض نقاطها الرئيسية.",
  "marketplace.plugin.excalidraw.tagline": "مخططات مرسومة بخط اليد",
  "marketplace.plugin.excalidraw.description":
    "يتيح Excalidraw للوكلاء رسم مخططات بأسلوب الرسم اليدوي في الدردشة وتصديرها إلى excalidraw.com كرابط قابل للمشاركة. لا يحتاج إلى حساب ولا إلى مفتاح.",
  "marketplace.plugin.excalidraw.app": "رسم المخططات وتصديرها، عبر خادم MCP الخاص بـ Excalidraw دون تسجيل دخول.",
  "marketplace.plugin.excalidraw.prompt.architecture":
    "ارسم مخططًا لتطبيق ويب فيه موازن أحمال وخادما API وقاعدة بيانات.",
  "marketplace.plugin.excalidraw.prompt.flow": "ارسم مخططًا تقريبيًا لمسار التسجيل من صفحة الهبوط إلى أول تسجيل دخول.",
  "marketplace.plugin.excalidraw.prompt.export": "صدّر هذا المخطط إلى Excalidraw وأعطني الرابط.",
  "marketplace.plugin.extend.tagline": "البطاقات الافتراضية والإنفاق",
  "marketplace.plugin.extend.description":
    "يتيح Extend للوكلاء البحث عن البطاقات الافتراضية ومعاملات البطاقات والإيصالات في حساب Extend المسجّل. يسجّل كل مستخدم الدخول إلى حساب Extend الخاص به عبر المتصفح.",
  "marketplace.plugin.extend.app":
    "البحث عن البطاقات الافتراضية والمعاملات والإيصالات، عبر خادم MCP الخاص بـ Extend مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.extend.prompt.cardSpend": "ما البطاقات الافتراضية التي سجّلت أعلى إنفاق هذا الشهر؟",
  "marketplace.plugin.extend.prompt.missingReceipts": "اعرض المعاملات من الأسبوع الماضي التي ليس لها إيصال.",
  "marketplace.plugin.extend.prompt.cardSummary": "لخّص حدود بطاقاتي الافتراضية النشطة ورصيدها المتبقي.",
  "marketplace.plugin.fal.tagline": "نماذج الوسائط التوليدية",
  "marketplace.plugin.fal.description":
    "يتيح fal للوكلاء إيجاد نماذج توليد الصور والفيديو والصوت وتشغيلها بحساب fal المسجّل. يسجّل كل مستخدم الدخول إلى حساب fal الخاص به عبر المتصفح.",
  "marketplace.plugin.fal.app":
    "البحث عن النماذج وتوليد الصور والفيديو والصوت، عبر خادم MCP الخاص بـ fal مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.fal.prompt.findModel": "ما نماذج fal التي تحوّل صورة منتج إلى فيديو قصير؟",
  "marketplace.plugin.fal.prompt.generateImage": "أنشئ صورة مربعة لمنارة عند الفجر بأسلوب رسم مسطّح.",
  "marketplace.plugin.fal.prompt.modelInputs": "ما المدخلات والخيارات التي يقبلها نموذج الصور FLUX على fal؟",
  "marketplace.plugin.fanvue.tagline": "رؤى حسابات المبدعين",
  "marketplace.plugin.fanvue.description":
    "يتيح Fanvue للوكلاء قراءة الأرباح والمشتركين والرسائل والمنشورات في حساب المبدع في Fanvue المسجّل. يسجّل كل مستخدم الدخول إلى حساب Fanvue الخاص به عبر المتصفح.",
  "marketplace.plugin.fanvue.app":
    "الوصول إلى الأرباح والمشتركين والرسائل والمنشورات، عبر خادم MCP الخاص بـ Fanvue مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.fanvue.prompt.earnings": "كيف قارنت أرباحي هذا الشهر بالشهر الماضي؟",
  "marketplace.plugin.fanvue.prompt.unread": "ما رسائل المشتركين التي ما زالت تنتظر ردًا؟",
  "marketplace.plugin.fanvue.prompt.draftPost": "اكتب مسودة تعليق لمنشور يعلن عن جدولي الأسبوعي الجديد.",
  "marketplace.plugin.fastmail.tagline": "البريد والتقويم وجهات الاتصال",
  "marketplace.plugin.fastmail.description":
    "يتيح Fastmail للوكلاء البحث في البريد الإلكتروني وقراءته، والاطلاع على التقويمات، والبحث عن جهات الاتصال في حساب Fastmail المسجّل. يسجّل كل مستخدم الدخول عبر المتصفح ويختار الوصول الذي يمنحه، بما في ذلك الإرسال.",
  "marketplace.plugin.fastmail.app":
    "الوصول إلى البريد والتقويم وجهات الاتصال، عبر خادم MCP الخاص بـ Fastmail مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.fastmail.prompt.inboxSummary": "لخّص البريد غير المقروء في صندوق الوارد لدي من اليوم.",
  "marketplace.plugin.fastmail.prompt.calendar": "ما الموجود في تقويمي غدًا؟",
  "marketplace.plugin.fastmail.prompt.draftReply": "اكتب مسودة رد على أحدث رسالة من مالك العقار.",
  "marketplace.plugin.fathom.tagline": "ملاحظات الاجتماعات ونصوصها",
  "marketplace.plugin.fathom.description":
    "يتيح Fathom للوكلاء البحث في الاجتماعات المسجّلة وقراءة ملخصاتها ونصوصها وبنود العمل فيها في حساب Fathom المسجّل. يسجّل كل مستخدم الدخول إلى حساب Fathom الخاص به عبر المتصفح.",
  "marketplace.plugin.fathom.app":
    "البحث في الاجتماعات والملخصات والنصوص وبنود العمل، عبر خادم MCP الخاص بـ Fathom مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.fathom.prompt.lastCall": "لخّص آخر مكالمة لي مع عميل واعرض بنود العمل.",
  "marketplace.plugin.fathom.prompt.searchMeetings": "ابحث عن اجتماعات هذا الشهر التي ذُكر فيها التسعير.",
  "marketplace.plugin.fathom.prompt.followUp": "اكتب مسودة بريد متابعة من اجتماع الأمس مع فريق التصميم.",
  "marketplace.plugin.feishu.tagline": "المستندات والرسائل والمجموعات",
  "marketplace.plugin.feishu.description":
    "يتيح Feishu للوكلاء قراءة المستندات السحابية وتعديلها، وقراءة الرسائل والمجموعات في حساب Feishu المسجّل. يسجّل كل مستخدم الدخول إلى حساب Feishu الخاص به عبر المتصفح.",
  "marketplace.plugin.feishu.app":
    "الوصول إلى المستندات السحابية والرسائل والمجموعات، عبر خادم MCP الخاص بـ Feishu مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.feishu.prompt.docSummary": "لخّص مستند Feishu عن خطة إطلاق الربع الثالث.",
  "marketplace.plugin.feishu.prompt.groupCatchup": "ماذا ناقشت مجموعة المشروع اليوم؟",
  "marketplace.plugin.feishu.prompt.draftDoc": "اكتب مسودة مستند Feishu بجدول أعمال اجتماع الفريق الأسبوع القادم.",
  "marketplace.plugin.fellow.tagline": "ملاحظات الاجتماعات والإجراءات",
  "marketplace.plugin.fellow.description":
    "يتيح Fellow للوكلاء البحث في الاجتماعات وقراءة ملخصاتها ونصوصها وبنود العمل فيها في مساحة عمل Fellow المسجّلة. يجب أن يفعّل مسؤول مساحة العمل خادم MCP، ويسجّل كل مستخدم الدخول عبر المتصفح.",
  "marketplace.plugin.fellow.app":
    "ملخصات الاجتماعات والنصوص وبنود العمل، عبر خادم MCP الخاص بـ Fellow مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.fellow.prompt.openActions": "ما بنود العمل من اجتماعاتي هذا الأسبوع التي ما زالت مفتوحة؟",
  "marketplace.plugin.fellow.prompt.meetingSummary": "لخّص آخر اجتماع لمراجعة المنتج.",
  "marketplace.plugin.fellow.prompt.prep": "أعدّ نقاط الحديث لاجتماعي الفردي القادم من اجتماعاتنا السابقة.",
  "marketplace.plugin.fireflies.tagline": "نصوص الاجتماعات والبحث",
  "marketplace.plugin.fireflies.description":
    "يتيح Fireflies.ai للوكلاء البحث في نصوص الاجتماعات وقراءة الملخصات وبنود العمل في حساب Fireflies المسجّل. يسجّل كل مستخدم الدخول إلى حساب Fireflies الخاص به عبر المتصفح.",
  "marketplace.plugin.fireflies.app":
    "البحث في النصوص والملخصات وبنود العمل، عبر خادم MCP الخاص بـ Fireflies.ai مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.fireflies.prompt.recentMeetings": "اعرض اجتماعاتي من هذا الأسبوع مع ملخص من سطر واحد لكل منها.",
  "marketplace.plugin.fireflies.prompt.searchTopic": "ابحث عمّا قيل عن موعد التجديد في مكالماتي مع Acme.",
  "marketplace.plugin.fireflies.prompt.actionItems": "اجمع بنود العمل المسندة إليّ في اجتماعات الأمس.",
  "marketplace.plugin.floot.tagline": "إنشاء تطبيقات الويب وتعديلها",
  "marketplace.plugin.floot.description":
    "يتيح Floot للوكلاء إنشاء تطبيقات Floot وتعديلها وتشغيلها ونشرها في حساب Floot المسجّل. يسجّل كل مستخدم الدخول إلى حساب Floot الخاص به عبر المتصفح.",
  "marketplace.plugin.floot.app":
    "إنشاء التطبيقات وتعديلها وتشغيلها ونشرها، عبر خادم MCP الخاص بـ Floot مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.floot.prompt.newApp": "أنشئ تطبيق Floot يتتبع أهداف فريقي الأسبوعية.",
  "marketplace.plugin.floot.prompt.listApps": "اعرض تطبيقات Floot الخاصة بي ومتى تغيّر كل منها آخر مرة.",
  "marketplace.plugin.floot.prompt.editApp": "أضف زر الوضع الداكن إلى تطبيق تتبع العادات الخاص بي.",
  "marketplace.plugin.folk.tagline": "CRM للعلاقات",
  "marketplace.plugin.folk.description":
    "يتيح folk للوكلاء البحث عن الأشخاص والشركات والملاحظات والصفقات وتحديثها في مساحة عمل folk المسجّلة. يسجّل كل مستخدم الدخول إلى حساب folk الخاص به عبر المتصفح.",
  "marketplace.plugin.folk.app":
    "الوصول إلى الأشخاص والشركات والملاحظات والصفقات، عبر خادم MCP الخاص بـ folk مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.folk.prompt.findContact":
    "ابحث عن الأشخاص في Acme في مساحة عمل folk الخاصة بي ومتى تحدثت معهم آخر مرة.",
  "marketplace.plugin.folk.prompt.addNote": "أضف ملاحظة إلى ملف Jane Doe في folk عن مكالمة التعارف اليوم.",
  "marketplace.plugin.folk.prompt.staleDeals": "ما الصفقات التي لم يكن فيها أي نشاط منذ أكثر من 30 يومًا؟",
  "marketplace.plugin.freee.tagline": "المحاسبة والموارد البشرية والفواتير",
  "marketplace.plugin.freee.description":
    "يتيح freee للوكلاء قراءة بيانات المحاسبة والفواتير والموارد البشرية والرواتب وتتبع الوقت وتحديثها في حساب freee المسجّل. يسجّل كل مستخدم الدخول إلى حساب freee الخاص به عبر المتصفح.",
  "marketplace.plugin.freee.app":
    "الوصول إلى المحاسبة والفواتير والموارد البشرية وتتبع الوقت، عبر خادم MCP الخاص بـ freee مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.freee.prompt.monthlyPl": "لخّص إيرادات هذا الشهر ومصروفاته في محاسبة freee.",
  "marketplace.plugin.freee.prompt.unpaidInvoices": "اعرض الفواتير التي تجاوزت تاريخ استحقاقها.",
  "marketplace.plugin.freee.prompt.draftInvoice": "اكتب مسودة فاتورة لـ 10 ساعات استشارات إلى Example Co.",
  "marketplace.plugin.futu.tagline": "بيانات السوق والمحفظة",
  "marketplace.plugin.futu.description":
    "يتيح Futu للوكلاء قراءة أسعار الأسهم وبيانات السوق ومراكز المحفظة في حساب Futu المسجّل. يسجّل كل مستخدم الدخول إلى حساب Futu الخاص به عبر المتصفح.",
  "marketplace.plugin.futu.app":
    "الوصول إلى الأسعار وبيانات السوق والمحفظة، عبر خادم MCP الخاص بـ Futu مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.futu.prompt.quote": "ما آخر سعر والنطاق اليومي لسهم Tencent (00700)؟",
  "marketplace.plugin.futu.prompt.positions": "لخّص مراكزي الحالية وأرباحها وخسائرها.",
  "marketplace.plugin.futu.prompt.watchlist": "قارن أداء الأسهم في قائمة المراقبة لدي خلال 30 يومًا.",
  "marketplace.plugin.gitbook.tagline": "مساحات الوثائق",
  "marketplace.plugin.gitbook.description":
    "يتيح GitBook للوكلاء البحث في الصفحات وقراءتها في مساحات الوثائق التابعة لمؤسسة GitBook المسجّلة. يسجّل كل مستخدم الدخول إلى حساب GitBook الخاص به عبر المتصفح.",
  "marketplace.plugin.gitbook.app":
    "البحث في الوثائق والوصول إلى الصفحات، عبر خادم MCP الخاص بـ GitBook مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.gitbook.prompt.searchDocs": "ابحث في وثائق GitBook لدينا عن كيفية تدوير مفاتيح API.",
  "marketplace.plugin.gitbook.prompt.outdated": "ما الصفحات في مساحة مرجع API التي تذكر نقاط النهاية القديمة v1؟",
  "marketplace.plugin.gitbook.prompt.draftPage": "اكتب مسودة صفحة بدء الاستخدام من وثائق التثبيت الحالية.",
  "marketplace.plugin.godaddy.tagline": "البحث عن أسماء النطاقات",
  "marketplace.plugin.godaddy.description":
    "يتيح GoDaddy للوكلاء التحقق من توفر أسماء النطاقات واقتراح أسماء من كلمات مفتاحية أو وصف نشاط تجاري. يقرأ بيانات النطاقات العامة فقط ولا يستطيع شراء النطاقات ولا تغيير DNS. لا يحتاج إلى حساب ولا إلى مفتاح.",
  "marketplace.plugin.godaddy.app":
    "التحقق من توفر النطاقات واقتراح الأسماء، عبر خادم MCP الخاص بـ GoDaddy دون تسجيل دخول.",
  "marketplace.plugin.godaddy.prompt.availability":
    "هل northwind-bakery.com متاح؟ تحقق أيضًا من الأسماء بامتدادات .com و.co و.shop.",
  "marketplace.plugin.godaddy.prompt.suggest": "اقترح عشرة أسماء نطاقات قصيرة لنشاط تجميل الكلاب المتنقل.",
  "marketplace.plugin.godaddy.prompt.compare":
    "أي من هذه الأسماء الخمسة ما زال متاحًا: brightdesk وdeskly وworkbay وtasknest وplannr؟",
  "marketplace.plugin.gojiberry.tagline": "إشارات العملاء المحتملين B2B",
  "marketplace.plugin.gojiberry.description":
    "يتيح Gojiberry للوكلاء قراءة إشارات العملاء المحتملين B2B وبياناتهم المُثراة ونتائج الحملات في حساب Gojiberry المسجّل. يسجّل كل مستخدم الدخول إلى حساب Gojiberry الخاص به عبر المتصفح.",
  "marketplace.plugin.gojiberry.app":
    "الوصول إلى إشارات العملاء المحتملين والإثراء والحملات، عبر خادم MCP الخاص بـ Gojiberry مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.gojiberry.prompt.newLeads": "أي العملاء المحتملين أظهروا إشارات شراء هذا الأسبوع؟",
  "marketplace.plugin.gojiberry.prompt.leadProfile": "لخّص ما يعرفه Gojiberry عن العملاء المحتملين من Acme.",
  "marketplace.plugin.gojiberry.prompt.campaignResults": "كيف أداء حملاتي النشطة من حيث الردود؟",
  "marketplace.plugin.grafana.tagline": "لوحات المعلومات والمقاييس والسجلات",
  "marketplace.plugin.grafana.description":
    "يتيح Grafana Cloud للوكلاء البحث في لوحات المعلومات، والاستعلام عن المقاييس والسجلات، وقراءة التنبيهات والحوادث في حزمة Grafana Cloud المسجّلة. يحتاج المستخدم إلى دور Cloud MCP User ويسجّل الدخول عبر المتصفح.",
  "marketplace.plugin.grafana.app":
    "الوصول إلى لوحات المعلومات والمقاييس والسجلات والتنبيهات، عبر خادم MCP الخاص بـ Grafana Labs مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.grafana.prompt.firingAlerts": "ما التنبيهات المُطلقة الآن ومنذ متى؟",
  "marketplace.plugin.grafana.prompt.errorLogs": "اعرض سجلات الأخطاء لخدمة الدفع خلال آخر ساعة.",
  "marketplace.plugin.grafana.prompt.findDashboard": "ابحث عن لوحة معلومات زمن استجابة API ولخّص آخر 24 ساعة.",
  "marketplace.plugin.granola.tagline": "البحث في ملاحظات الاجتماعات",
  "marketplace.plugin.granola.description":
    "يتيح Granola للوكلاء البحث في ملاحظات الاجتماعات ونصوصها وقراءتها في حساب Granola المسجّل. يسجّل كل مستخدم الدخول إلى حساب Granola الخاص به عبر المتصفح.",
  "marketplace.plugin.granola.app":
    "البحث في ملاحظات الاجتماعات ونصوصها، عبر خادم MCP الخاص بـ Granola مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.granola.prompt.weekRecap": "لخّص اجتماعاتي هذا الأسبوع والقرارات التي اتخذناها.",
  "marketplace.plugin.granola.prompt.findNote": "ابحث عن ملاحظاتي من المكالمة التي ناقشنا فيها خطة التوظيف.",
  "marketplace.plugin.granola.prompt.followUp": "اكتب مسودة بريد متابعة من ملاحظات آخر اجتماع لي.",
  "marketplace.plugin.greenhouse.tagline": "التوظيف والمرشحون",
  "marketplace.plugin.greenhouse.description":
    "يتيح Greenhouse للوكلاء قراءة الوظائف والمرشحين والطلبات وملاحظات المقابلات في حساب Greenhouse المسجّل. يسجّل كل مستخدم الدخول إلى حساب Greenhouse الخاص به عبر المتصفح.",
  "marketplace.plugin.greenhouse.app":
    "الوصول إلى الوظائف والمرشحين والطلبات والملاحظات، عبر خادم MCP الخاص بـ Greenhouse مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.greenhouse.prompt.openJobs": "اعرض وظائفي المفتوحة وعدد المرشحين النشطين لكل منها.",
  "marketplace.plugin.greenhouse.prompt.candidateSummary": "لخّص ملاحظات المقابلة لأحدث مرشح لوظيفة مهندس خلفية.",
  "marketplace.plugin.greenhouse.prompt.stuck": "ما الطلبات التي بقيت في المرحلة نفسها أكثر من أسبوعين؟",
  "marketplace.plugin.guru.tagline": "البحث في معرفة الشركة",
  "marketplace.plugin.guru.description":
    "يتيح Guru للوكلاء البحث في معرفة الشركة الموثّقة، والإجابة عن الأسئلة منها، وصياغة بطاقات جديدة في مساحة عمل Guru المسجّلة. يسجّل كل مستخدم الدخول إلى حساب Guru الخاص به عبر المتصفح.",
  "marketplace.plugin.guru.app":
    "البحث في المعرفة والإجابات ومسودات البطاقات، عبر خادم MCP الخاص بـ Guru مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.guru.prompt.policy": "ما سياسة نفقات السفر لدينا بحسب Guru؟",
  "marketplace.plugin.guru.prompt.onboarding": "ابحث عن بطاقات Guru التي ينبغي لوكيل دعم جديد قراءتها أولًا.",
  "marketplace.plugin.guru.prompt.draftCard": "اكتب مسودة بطاقة Guru تشرح كيفية إعادة تعيين كلمة مرور العميل.",
  "marketplace.plugin.harmonic.tagline": "بيانات الشركات والمستثمرين",
  "marketplace.plugin.harmonic.description":
    "يتيح Harmonic للوكلاء البحث عن الشركات والأشخاص والمستثمرين وقراءة بيانات تمويلهم وعدد موظفيهم بحساب Harmonic المسجّل. يسجّل كل مستخدم الدخول إلى حساب Harmonic الخاص به عبر المتصفح.",
  "marketplace.plugin.harmonic.app":
    "البحث عن الشركات والأشخاص والمستثمرين، عبر خادم MCP الخاص بـ Harmonic مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.harmonic.prompt.findStartups":
    "ابحث عن شركات المناخ الناشئة في مرحلة البذرة في أوروبا التي جمعت تمويلًا خلال آخر ستة أشهر.",
  "marketplace.plugin.harmonic.prompt.companyProfile": "لخّص تاريخ التمويل ونمو عدد الموظفين في Acme Robotics.",
  "marketplace.plugin.harmonic.prompt.founders": "من مؤسسو Acme Robotics وأين عملوا من قبل؟",
  "marketplace.plugin.helium10.tagline": "أبحاث بائعي Amazon",
  "marketplace.plugin.helium10.description":
    "يتيح Helium 10 للوكلاء البحث في منتجات Amazon وكلماتها المفتاحية وقراءة بيانات البائعين بحساب Helium 10 المسجّل. يسجّل كل مستخدم الدخول إلى حساب Helium 10 الخاص به عبر المتصفح.",
  "marketplace.plugin.helium10.app":
    "الوصول إلى بيانات المنتجات والكلمات المفتاحية والبائعين، عبر خادم MCP الخاص بـ Helium 10 مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.helium10.prompt.keywords":
    "ابحث عن كلمات مفتاحية عالية الحجم لزجاجة ماء من الفولاذ المقاوم للصدأ على Amazon US.",
  "marketplace.plugin.helium10.prompt.productResearch": "قارن أفضل 10 قوائم لسجاد اليوغا بحسب المبيعات والمراجعات.",
  "marketplace.plugin.helium10.prompt.listingDraft": "اكتب مسودة عنوان منتج وخمس نقاط لقطعة تقطيع الخيزران الخاصة بي.",
  "marketplace.plugin.helpscout.tagline": "محادثات الدعم والتقارير",
  "marketplace.plugin.helpscout.description":
    "يتيح Help Scout للوكلاء البحث في محادثات الدعم، وسحب التقارير، والبحث في مقالات Docs في حساب Help Scout المسجّل. الوصول للقراءة فقط، ويسجّل كل مستخدم الدخول عبر المتصفح.",
  "marketplace.plugin.helpscout.app":
    "البحث في المحادثات والتقارير والبحث في Docs، عبر خادم MCP الخاص بـ Help Scout مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.helpscout.prompt.topIssues": "ما أكثر مشكلات العملاء شيوعًا هذا الأسبوع؟",
  "marketplace.plugin.helpscout.prompt.report": "اسحب تقرير زمن الاستجابة للشهر الماضي.",
  "marketplace.plugin.helpscout.prompt.findConversation":
    "ابحث عن المحادثات التي سأل فيها العملاء عن استرداد أموال الخطط السنوية.",
  "marketplace.plugin.hevy.tagline": "سجل التمارين",
  "marketplace.plugin.hevy.description":
    "يتيح Hevy للوكلاء قراءة تمارينك وروتيناتك وسجل التمارين وقياسات الجسم. ويمكن للوكلاء أيضًا تسجيل التمارين والروتينات والقياسات أو تغييرها، وإضافة تمارين مخصصة ومجلدات للروتينات. يعمل خادم MCP مجتمعي على الحاسوب الذي يشغّل OpenBot، بمفتاح API الخاص بحساب Hevy. يحتاج مفتاح API إلى Hevy Pro. لا يستطيع الوكلاء حذف البيانات في Hevy.",
  "marketplace.plugin.hevy.app":
    "التمارين والروتينات وسجل التمارين وقياسات الجسم، عبر خادم MCP محلي بمفتاح Hevy API الخاص بك.",
  "marketplace.plugin.hevy.prompt.week": "لخّص تمارين الأسبوع الماضي.",
  "marketplace.plugin.hevy.prompt.progress": "كيف تغيّر وزن الضغط على المقعد لدي خلال الأشهر الثلاثة الماضية؟",
  "marketplace.plugin.hevy.prompt.routine": "أنشئ روتينًا من ثلاثة أيام للدفع والسحب والأرجل في Hevy.",
  "marketplace.plugin.hex.tagline": "مشاريع البيانات وتحليلها",
  "marketplace.plugin.hex.description":
    "يتيح Hex للوكلاء البحث في المشاريع وقراءة نتائجها وطرح أسئلة عن البيانات في مساحة عمل Hex المسجّلة. يحتاج إلى خطة Team أو Enterprise، ويسجّل كل مستخدم الدخول عبر المتصفح.",
  "marketplace.plugin.hex.app":
    "البحث في المشاريع والنتائج وأسئلة البيانات، عبر خادم MCP الخاص بـ Hex مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.hex.prompt.findProject": "ابحث عن مشروع Hex الذي يتتبع المستخدمين النشطين أسبوعيًا.",
  "marketplace.plugin.hex.prompt.question": "كيف تغيّرت الإيرادات بحسب المنطقة في الربع الماضي؟",
  "marketplace.plugin.hex.prompt.explain": "اشرح ما يحسبه مشروع تحليل الإلغاء وما الجداول التي يستخدمها.",
  "marketplace.plugin.heyreach.tagline": "حملات التواصل على LinkedIn",
  "marketplace.plugin.heyreach.description":
    "يتيح HeyReach للوكلاء قراءة حملات التواصل على LinkedIn وقوائم العملاء المحتملين والمحادثات في مساحة عمل HeyReach المسجّلة. يسجّل كل مستخدم الدخول إلى حساب HeyReach الخاص به عبر المتصفح.",
  "marketplace.plugin.heyreach.app":
    "الوصول إلى الحملات وقوائم العملاء المحتملين والمحادثات، عبر خادم MCP الخاص بـ HeyReach مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.heyreach.prompt.campaignStats": "كيف أداء حملاتي النشطة من حيث معدلات القبول والرد؟",
  "marketplace.plugin.heyreach.prompt.replies": "اعرض العملاء المحتملين الذين ردّوا هذا الأسبوع وما قالوه.",
  "marketplace.plugin.heyreach.prompt.draftMessage":
    "اكتب مسودة متابعة قصيرة على LinkedIn لعميل محتمل قبل الطلب ولم يرد.",
  "marketplace.plugin.highlevel.tagline": "مساحة عمل CRM والتسويق",
  "marketplace.plugin.highlevel.description":
    "يتيح HighLevel للوكلاء قراءة جهات الاتصال والمحادثات والفرص والتقويمات وتحديثها في حساب فرعي واحد في HighLevel. يتصل كل مستخدم برمز Private Integration ومعرّف الموقع الخاص بحسابه الفرعي.",
  "marketplace.plugin.highlevel.app":
    "الوصول إلى جهات الاتصال والمحادثات والفرص والتقويمات، عبر خادم MCP الخاص بـ HighLevel برمز Private Integration.",
  "marketplace.plugin.highlevel.prompt.newLeads": "اعرض جهات الاتصال التي أُضيفت هذا الأسبوع.",
  "marketplace.plugin.highlevel.prompt.pipeline": "لخّص الفرص في مسار مبيعاتي بحسب المرحلة.",
  "marketplace.plugin.highlevel.prompt.appointments": "ما المواعيد المحجوزة في تقويمي غدًا؟",
  "marketplace.plugin.hospitable.tagline": "إدارة الإيجارات قصيرة الأجل",
  "marketplace.plugin.hospitable.description":
    "يتيح Hospitable للوكلاء قراءة العقارات والحجوزات والتقويمات والمعاملات، وصياغة الردود على رسائل الضيوف في حساب المضيف المسجّل. يسجّل كل مستخدم الدخول إلى حساب Hospitable الخاص به عبر المتصفح.",
  "marketplace.plugin.hospitable.app":
    "العقارات والحجوزات والتقويمات ورسائل الضيوف، عبر خادم MCP الخاص بـ Hospitable مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.hospitable.prompt.checkIns": "أي الضيوف سيصلون هذا الأسبوع، وفي أي عقارات؟",
  "marketplace.plugin.hospitable.prompt.guestInbox": "لخّص رسائل الضيوف التي ما زالت تحتاج إلى رد.",
  "marketplace.plugin.hospitable.prompt.draftReply": "اكتب مسودة رد على أحدث سؤال من ضيف عن مواقف السيارات.",
  "marketplace.plugin.hostinger.tagline": "الاستضافة والنطاقات وDNS",
  "marketplace.plugin.hostinger.description":
    "يتيح Hostinger للوكلاء قراءة المواقع والنطاقات وسجلات DNS ونُسخ VPS وإدارتها في حساب Hostinger المسجّل. يسجّل كل مستخدم الدخول إلى حساب Hostinger الخاص به عبر المتصفح.",
  "marketplace.plugin.hostinger.app":
    "إدارة الاستضافة والنطاقات وDNS وVPS، عبر خادم MCP الخاص بـ Hostinger مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.hostinger.prompt.domains": "اعرض نطاقاتي وبيّن أيها ينتهي خلال الـ 60 يومًا القادمة.",
  "marketplace.plugin.hostinger.prompt.dns": "اعرض سجلات DNS لنطاقي الرئيسي.",
  "marketplace.plugin.hostinger.prompt.vps": "ما حالة كل نسخة VPS لدي وما خطتها؟",
  "marketplace.plugin.hubspot.tagline": "سجلات CRM والصفقات والملاحظات",
  "marketplace.plugin.hubspot.description":
    "يتيح HubSpot للوكلاء البحث عن جهات الاتصال والشركات والصفقات والتذاكر وقراءتها، وإنشاء السجلات والارتباطات والملاحظات والمهام أو تحديثها. يعمل خادم HubSpot المحلي بمفتاح خدمة من حساب HubSpot الخاص بك. تحدد نطاقات المفتاح ما يستطيع الوكلاء قراءته وتغييره. لا يحتوي الخادم على أدوات حذف.",
  "marketplace.plugin.hubspot.app":
    "البحث في CRM وتحديث السجلات والارتباطات والملاحظات والمهام، عبر خادم MCP المحلي الخاص بـ HubSpot بمفتاح خدمة.",
  "marketplace.plugin.hubspot.prompt.deals": "لخّص صفقاتي المفتوحة بحسب المرحلة والمبلغ.",
  "marketplace.plugin.hubspot.prompt.contact": "ماذا نعرف عن جهات الاتصال في هذه الشركة؟",
  "marketplace.plugin.hubspot.prompt.note": "أضف ملاحظة عن مكالمة اليوم إلى جهة الاتصال هذه في HubSpot.",
  "marketplace.plugin.ibkr.tagline": "بيانات حساب الوساطة",
  "marketplace.plugin.ibkr.description":
    "يتيح IBKR للوكلاء قراءة المراكز والأرصدة والأوامر وبيانات السوق لحساب Interactive Brokers المسجّل. يسجّل كل مستخدم الدخول إلى حساب Interactive Brokers الخاص به عبر المتصفح.",
  "marketplace.plugin.ibkr.app":
    "المراكز والأرصدة والأوامر وبيانات السوق، عبر خادم MCP الخاص بـ Interactive Brokers مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.ibkr.prompt.positions": "لخّص مراكزي الحالية وأرباحها وخسائرها غير المحققة.",
  "marketplace.plugin.ibkr.prompt.balances": "ما رصيدي النقدي وقوتي الشرائية؟",
  "marketplace.plugin.ibkr.prompt.quote": "اعرض آخر سعر والنطاق اليومي لسهم AAPL.",
  "marketplace.plugin.ifttt.tagline": "ربط التطبيقات والأجهزة",
  "marketplace.plugin.ifttt.description":
    "يتيح IFTTT للوكلاء تشغيل إجراءات في الخدمات والأجهزة المرتبطة بحساب IFTTT المسجّل، مثل رسالة Slack أو الأضواء الذكية، وإنشاء applets. يسجّل كل مستخدم الدخول إلى حساب IFTTT الخاص به عبر المتصفح.",
  "marketplace.plugin.ifttt.app":
    "إجراءات في الخدمات المرتبطة وإنشاء applets، عبر خادم MCP الخاص بـ IFTTT مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.ifttt.prompt.services": "ما الخدمات المرتبطة لدي التي تستطيع استخدامها عبر IFTTT؟",
  "marketplace.plugin.ifttt.prompt.ideas": "اقترح applets تحفظ مرفقات البريد الجديدة في التخزين السحابي.",
  "marketplace.plugin.ifttt.prompt.draftApplet": "أعدّ applet يشغّل ضوء الشرفة عند الغروب.",
  "marketplace.plugin.incidentio.tagline": "الحوادث والمناوبة",
  "marketplace.plugin.incidentio.description":
    "يتيح incident.io للوكلاء قراءة الحوادث والتنبيهات وجداول المناوبة وإدخالات الكتالوج، وتحديث الحوادث في المؤسسة المسجّلة. يجب أن يفعّل المسؤول خادم MCP في الإعدادات، ويسجّل كل مستخدم الدخول عبر المتصفح.",
  "marketplace.plugin.incidentio.app":
    "الحوادث والتنبيهات وجداول المناوبة والكتالوج، عبر خادم MCP الخاص بـ incident.io مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.incidentio.prompt.openIncidents": "اعرض الحوادث المفتوحة وخطورتها.",
  "marketplace.plugin.incidentio.prompt.onCall": "من المناوب لفريق المنصة الآن؟",
  "marketplace.plugin.incidentio.prompt.incidentSummary":
    "اكتب مسودة ملخص لحادثة قاعدة البيانات أمس لمراجعة ما بعد الحادثة.",
  "marketplace.plugin.instantly.tagline": "حملات البريد البارد",
  "marketplace.plugin.instantly.description":
    "يتيح Instantly للوكلاء قراءة الحملات والعملاء المحتملين والتحليلات، وصياغة الحملات وقوائم العملاء المحتملين في مساحة العمل المسجّلة. يسجّل كل مستخدم الدخول إلى حساب Instantly الخاص به عبر المتصفح.",
  "marketplace.plugin.instantly.app":
    "الحملات والعملاء المحتملون والتحليلات، عبر خادم MCP الخاص بـ Instantly مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.instantly.prompt.campaignStats": "قارن معدلات الفتح والرد في حملاتي النشطة.",
  "marketplace.plugin.instantly.prompt.leads": "أي العملاء المحتملين ردّوا هذا الأسبوع، وعلى أي حملة؟",
  "marketplace.plugin.instantly.prompt.draftSequence":
    "اكتب مسودة تسلسل متابعة من ثلاث خطوات لقائمة عملاء SaaS الجديدة، لكن لا تطلقه.",
  "marketplace.plugin.intercom.tagline": "محادثات دعم العملاء",
  "marketplace.plugin.intercom.description":
    "يتيح Intercom للوكلاء البحث في المحادثات والتذاكر وجهات الاتصال وقراءتها في مساحة العمل المسجّلة. يسجّل كل مستخدم الدخول إلى حساب Intercom الخاص به عبر المتصفح، وهذا العنوان لمساحات العمل المستضافة في الولايات المتحدة.",
  "marketplace.plugin.intercom.app":
    "البحث في المحادثات والتذاكر وجهات الاتصال، عبر خادم MCP الخاص بـ Intercom مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.intercom.prompt.openConversations": "لخّص المحادثات المفتوحة من آخر 24 ساعة.",
  "marketplace.plugin.intercom.prompt.customer": "اعرض المحادثات والتذاكر الأخيرة لبريد هذا العميل.",
  "marketplace.plugin.intercom.prompt.themes": "ما أكثر المواضيع شيوعًا في محادثات الدعم هذا الأسبوع؟",
  "marketplace.plugin.invideo.tagline": "توليد الفيديو بالذكاء الاصطناعي",
  "marketplace.plugin.invideo.description":
    "يتيح invideo للوكلاء توليد مقاطع فيديو من نص أو طلب في حساب invideo المسجّل. يسجّل كل مستخدم الدخول إلى حساب invideo الخاص به عبر المتصفح.",
  "marketplace.plugin.invideo.app":
    "توليد الفيديو من النصوص والطلبات، عبر خادم MCP الخاص بـ invideo مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.invideo.prompt.explainer": "اصنع فيديو توضيحيًا مدته 60 ثانية عن كيفية مزامنة تطبيقنا للملفات.",
  "marketplace.plugin.invideo.prompt.script": "حوّل تدوينة المدونة هذه إلى فيديو قصير بتعليق صوتي.",
  "marketplace.plugin.invideo.prompt.social": "أنشئ فيديو عموديًا مدته 30 ثانية يعلن عن تخفيضات الربيع.",
  "marketplace.plugin.jobtread.tagline": "إدارة أعمال البناء",
  "marketplace.plugin.jobtread.description":
    "يتيح JobTread للوكلاء قراءة الأعمال والميزانيات والسجلات اليومية والمهام والمستندات وتحديثها في مؤسسة JobTread المسجّلة. يسجّل كل مستخدم الدخول إلى حساب JobTread الخاص به عبر المتصفح.",
  "marketplace.plugin.jobtread.app":
    "الأعمال والميزانيات والسجلات اليومية والمهام، عبر خادم MCP الخاص بـ JobTread مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.jobtread.prompt.activeJobs": "اعرض أعمالي النشطة وحالتها الحالية.",
  "marketplace.plugin.jobtread.prompt.budget": "قارن الميزانية بالتكاليف الفعلية لتجديد مطبخ Smith.",
  "marketplace.plugin.jobtread.prompt.dailyLog":
    "اكتب مسودة السجل اليومي لعمل Main Street لهذا اليوم من هذه الملاحظات.",
  "marketplace.plugin.kajabi.tagline": "الدورات وأعمال المبدعين",
  "marketplace.plugin.kajabi.description":
    "يتيح Kajabi للوكلاء قراءة المنتجات والدورات وجهات الاتصال والعروض وإدارتها في موقع Kajabi المسجّل. لا يستطيع قبول المدفوعات ولا إرسال رسائل البث البريدي.",
  "marketplace.plugin.kajabi.app":
    "المنتجات والدورات وجهات الاتصال والعروض، عبر خادم MCP الخاص بـ Kajabi مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.kajabi.prompt.products": "اعرض منتجاتي ودورات وعدد الأعضاء في كل منها.",
  "marketplace.plugin.kajabi.prompt.contacts": "أي جهات الاتصال انضمت خلال آخر 30 يومًا؟",
  "marketplace.plugin.kajabi.prompt.courseOutline": "اكتب مسودة مخطط لوحدة دورة جديدة عن التسعير.",
  "marketplace.plugin.kensho.tagline": "البيانات المالية من S&P Global",
  "marketplace.plugin.kensho.description":
    "يتيح Kensho للوكلاء قراءة البيانات المالية للشركات من S&P Global ونصوص مكالمات الأرباح وبيانات السوق عبر Kensho LLM-ready API. يحتاج إلى اشتراك في S&P Global أو Kensho، ويسجّل كل مستخدم الدخول عبر المتصفح.",
  "marketplace.plugin.kensho.app":
    "البيانات المالية للشركات والنصوص وبيانات السوق، عبر خادم MCP الخاص بـ Kensho مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.kensho.prompt.financials": "اعرض إيرادات Microsoft وهامش التشغيل لها خلال السنوات الخمس الماضية.",
  "marketplace.plugin.kensho.prompt.transcript": "لخّص آخر مكالمة أرباح لشركة Nvidia.",
  "marketplace.plugin.kensho.prompt.compare": "قارن صافي الدين لأكبر ثلاث شركات طيران أمريكية.",
  "marketplace.plugin.kit.tagline": "نشرات البريد الإلكتروني للمبدعين",
  "marketplace.plugin.kit.description":
    "يتيح Kit للوكلاء قراءة المشتركين والوسوم والشرائح والتسلسلات ورسائل البث، وإدارة المشتركين، وصياغة رسائل البث في حساب Kit المسجّل. لا يرسل رسالة بث أبدًا، ويحتاج إلى خطة Kit مدفوعة.",
  "marketplace.plugin.kit.app":
    "المشتركون والوسوم والتسلسلات ومسودات رسائل البث، عبر خادم MCP الخاص بـ Kit مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.kit.prompt.growth": "كم مشتركًا كسبت هذا الشهر، ومن أي نماذج؟",
  "marketplace.plugin.kit.prompt.broadcastStats": "قارن معدلات الفتح والنقر في آخر خمس رسائل بث لي.",
  "marketplace.plugin.kit.prompt.draftBroadcast": "اكتب مسودة رسالة بث تعلن عن ورشتي الجديدة.",
  "marketplace.plugin.klaviyo.tagline": "التسويق عبر البريد والرسائل النصية",
  "marketplace.plugin.klaviyo.description":
    "يتيح Klaviyo للوكلاء قراءة الحملات والتدفقات والقوائم والشرائح والملفات الشخصية وتقارير الأداء، وصياغة الحملات في حساب Klaviyo المسجّل. يسجّل كل مستخدم الدخول عبر المتصفح بدور Owner أو Admin أو Manager.",
  "marketplace.plugin.klaviyo.app":
    "الحملات والتدفقات والشرائح والتقارير، عبر خادم MCP الخاص بـ Klaviyo مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.klaviyo.prompt.campaignReport": "أي حملات البريد حققت أعلى إيرادات في الشهر الماضي؟",
  "marketplace.plugin.klaviyo.prompt.flows": "لخّص أداء تدفقي الترحيب والسلة المتروكة لدي.",
  "marketplace.plugin.klaviyo.prompt.draftCampaign": "اكتب مسودة حملة بريد للمجموعة الصيفية الجديدة، لكن لا تجدولها.",
  "marketplace.plugin.knowify.tagline": "إدارة أعمال المقاولين",
  "marketplace.plugin.knowify.description":
    "يتيح Knowify للوكلاء قراءة الأعمال والعملاء والتقديرات والفواتير وسجلات الوقت في حساب Knowify المسجّل. يسجّل كل مستخدم الدخول إلى حساب Knowify الخاص به عبر المتصفح.",
  "marketplace.plugin.knowify.app":
    "الأعمال والعملاء والتقديرات والفواتير، عبر خادم MCP الخاص بـ Knowify مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.knowify.prompt.activeJobs": "اعرض أعمالي النشطة وما استُخدم من ميزانية كل منها.",
  "marketplace.plugin.knowify.prompt.unpaid": "ما الفواتير المتأخرة، ولأي عملاء؟",
  "marketplace.plugin.knowify.prompt.estimate": "اكتب مسودة تقدير لتجديد حمام من هذه الملاحظات.",
  "marketplace.plugin.krisp.tagline": "ملاحظات الاجتماعات ونصوصها",
  "marketplace.plugin.krisp.description":
    "يتيح Krisp للوكلاء البحث في نصوص الاجتماعات وملخصاتها وبنود العمل والاجتماعات القادمة وقراءتها في حساب Krisp المسجّل. يسجّل كل مستخدم الدخول إلى حساب Krisp الخاص به عبر المتصفح.",
  "marketplace.plugin.krisp.app":
    "نصوص الاجتماعات والملخصات وبنود العمل، عبر خادم MCP الخاص بـ Krisp مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.krisp.prompt.actionItems": "اعرض بنود العمل من اجتماعاتي هذا الأسبوع.",
  "marketplace.plugin.krisp.prompt.meetingSummary": "لخّص مكالمة الأمس مع فريق التصميم.",
  "marketplace.plugin.krisp.prompt.upcoming": "ما الاجتماعات التي لدي غدًا، وماذا ناقشنا آخر مرة مع كل مجموعة؟",
  "marketplace.plugin.lark.tagline": "المستندات ومراسلة الفريق",
  "marketplace.plugin.lark.description":
    "يتيح Lark للوكلاء البحث في المستندات وقراءتها وإنشاءها والتعليق عليها، وقراءة محادثات المجموعات والرسائل، وإيجاد المستخدمين في مساحة عمل Lark المسجّلة. يسجّل كل مستخدم الدخول إلى حساب Lark الخاص به عبر المتصفح.",
  "marketplace.plugin.lark.app":
    "المستندات ومحادثات المجموعات والبحث عن المستخدمين، عبر خادم MCP الخاص بـ Lark مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.lark.prompt.findDoc": "ابحث عن أحدث مستند لخارطة طريق المنتج ولخّصه.",
  "marketplace.plugin.lark.prompt.chatSummary": "لخّص رسائل اليوم في محادثة مجموعة المشروع.",
  "marketplace.plugin.lark.prompt.draftDoc": "أنشئ مستندًا بملاحظات الاجتماع من هذه النقاط.",
  "marketplace.plugin.launchdarkly.tagline": "علامات الميزات والتجارب",
  "marketplace.plugin.launchdarkly.description":
    "يتيح LaunchDarkly للوكلاء قراءة علامات الميزات والشرائح وإعدادات الذكاء الاصطناعي وإنشاءها وتحديثها في حساب LaunchDarkly المسجّل. يسجّل كل مستخدم الدخول عبر المتصفح؛ ولا تُدعم نُسخ EU وFederal.",
  "marketplace.plugin.launchdarkly.app":
    "علامات الميزات والشرائح وإعدادات الذكاء الاصطناعي، عبر خادم MCP الخاص بـ LaunchDarkly مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.launchdarkly.prompt.staleFlags":
    "ما علامات الميزات التي لم تتغير منذ 90 يومًا ويمكن تنظيفها بأمان؟",
  "marketplace.plugin.launchdarkly.prompt.flagStatus": "اعرض قواعد الاستهداف لعلامة new-checkout في الإنتاج.",
  "marketplace.plugin.launchdarkly.prompt.newFlag": "أنشئ علامة منطقية لطرح الوضع الداكن، متوقفة في كل البيئات.",
  "marketplace.plugin.lemlist.tagline": "حملات التواصل في المبيعات",
  "marketplace.plugin.lemlist.description":
    "يتيح lemlist للوكلاء قراءة الحملات والعملاء المحتملين وإحصاءات الحملات، وصياغة التسلسلات وقوائم العملاء المحتملين في الفريق المسجّل. يسجّل كل مستخدم الدخول إلى حساب lemlist الخاص به عبر المتصفح.",
  "marketplace.plugin.lemlist.app":
    "الحملات والعملاء المحتملون والإحصاءات، عبر خادم MCP الخاص بـ lemlist مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.lemlist.prompt.campaignStats": "قارن معدلات الرد في حملاتي النشطة.",
  "marketplace.plugin.lemlist.prompt.interested": "أي العملاء المحتملين وُسموا بأنهم مهتمون هذا الأسبوع؟",
  "marketplace.plugin.lemlist.prompt.draftSequence": "اكتب مسودة تسلسل من أربع خطوات لمؤسسي الوكالات، لكن لا تطلقه.",
  "marketplace.plugin.littlebird.tagline": "ذاكرة العمل الشخصية",
  "marketplace.plugin.littlebird.description":
    "يتيح Littlebird للوكلاء البحث في ذاكرة Littlebird الخاصة بالمستخدم المسجّل عن الاجتماعات والقرارات والأعمال السابقة. يحتاج إلى خطة Littlebird Power أو أعلى، ويسجّل كل مستخدم الدخول عبر المتصفح.",
  "marketplace.plugin.littlebird.app":
    "البحث في الاجتماعات والقرارات والأعمال السابقة، عبر خادم MCP الخاص بـ Littlebird مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.littlebird.prompt.decisions": "ماذا قررنا بشأن تغيير التسعير الأسبوع الماضي؟",
  "marketplace.plugin.littlebird.prompt.recap": "لخّص ما عملت عليه أمس.",
  "marketplace.plugin.littlebird.prompt.context": "ابحث عمّا ناقشته مع Anna عن خطة الإطلاق.",
  "marketplace.plugin.localmcp.tagline": "تطبيقات على حاسوبك",
  "marketplace.plugin.localmcp.description":
    "يتيح LMCP للوكلاء استخدام البريد والتقويم والملفات وتطبيقات أخرى على حاسوب Mac أو Windows الخاص بالمستخدم عبر وسيط LMCP. يجب أن يثبّت المستخدم تطبيق LMCP ويفعّل Cloud Data Forwarding، ثم يسجّل الدخول عبر المتصفح.",
  "marketplace.plugin.localmcp.app":
    "البريد والتقويم والملفات على حاسوب المستخدم، عبر خادم MCP الخاص بـ Colibird مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.localmcp.prompt.calendar": "ما الموجود في تقويمي غدًا؟",
  "marketplace.plugin.localmcp.prompt.unreadMail": "لخّص رسائل البريد غير المقروءة لدي من اليوم.",
  "marketplace.plugin.localmcp.prompt.draftMail": "اكتب مسودة رد على آخر رسالة من مديري، لكن لا ترسلها.",
  "marketplace.plugin.longbridge.tagline": "الوساطة وبيانات السوق",
  "marketplace.plugin.longbridge.description":
    "يتيح Longbridge للوكلاء قراءة الأسعار وبيانات السوق والمراكز وأرصدة الحساب لحساب Longbridge المسجّل. يسجّل كل مستخدم الدخول إلى حساب Longbridge الخاص به عبر المتصفح.",
  "marketplace.plugin.longbridge.app":
    "الأسعار وبيانات السوق والمراكز والأرصدة، عبر خادم MCP الخاص بـ Longbridge مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.longbridge.prompt.positions": "لخّص مراكزي وأرباحها وخسائرها اليوم.",
  "marketplace.plugin.longbridge.prompt.quote": "اعرض آخر سعر وحجم التداول لسهم TSLA.",
  "marketplace.plugin.longbridge.prompt.watch": "قارن تغيّر السعر هذا الشهر لأسهم AAPL وMSFT وNVDA.",
  "marketplace.plugin.lovable.tagline": "إنشاء التطبيقات من الطلبات",
  "marketplace.plugin.lovable.description":
    "يتيح Lovable للوكلاء إنشاء المشاريع وإرسال طلبات البناء وقراءة تحليلات المشاريع ونشرها في مساحة عمل Lovable المسجّلة. يسجّل كل مستخدم الدخول إلى حساب Lovable الخاص به عبر المتصفح.",
  "marketplace.plugin.lovable.app":
    "إنشاء المشاريع وطلبات البناء والتحليلات، عبر خادم MCP الخاص بـ Lovable مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.lovable.prompt.projects": "اعرض مشاريع Lovable الخاصة بي ومتى تغيّر كل منها آخر مرة.",
  "marketplace.plugin.lovable.prompt.newApp": "ابدأ مشروعًا جديدًا لتطبيق بسيط لتتبع العادات مع صفحة تسجيل دخول.",
  "marketplace.plugin.lovable.prompt.change": "في مشروع صفحة الهبوط الخاص بي، أضف قسم أسعار بثلاث خطط.",
  "marketplace.plugin.lusha.tagline": "بيانات جهات الاتصال والشركات B2B",
  "marketplace.plugin.lusha.description":
    "يتيح Lusha للوكلاء البحث عن جهات الاتصال والشركات وإثراء بياناتها ببيانات B2B من حساب Lusha المسجّل. يستهلك الإثراء رصيد Lusha في الحساب.",
  "marketplace.plugin.lusha.app":
    "البحث عن جهات الاتصال والشركات وإثراؤها، عبر خادم MCP الخاص بـ Lusha مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.lusha.prompt.company": "اعرف حجم شركة Acme Robotics وقطاعها وموقعها.",
  "marketplace.plugin.lusha.prompt.prospects":
    "ابحث عن رؤساء التسويق في شركات البرمجيات في برلين التي يعمل فيها من 50 إلى 200 موظف.",
  "marketplace.plugin.lusha.prompt.enrich": "أثرِ قائمة جهات الاتصال الخمس هذه بالمسميات الوظيفية والشركات.",
  "marketplace.plugin.magicpatterns.tagline": "نماذج واجهات أولية بالذكاء الاصطناعي",
  "marketplace.plugin.magicpatterns.description":
    "يتيح Magic Patterns للوكلاء إنشاء تصاميم الواجهات والنماذج الأولية وقراءتها في حساب Magic Patterns المسجّل. يسجّل كل مستخدم الدخول إلى حساب Magic Patterns الخاص به عبر المتصفح.",
  "marketplace.plugin.magicpatterns.app":
    "توليد تصاميم الواجهات والنماذج الأولية، عبر خادم MCP الخاص بـ Magic Patterns مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.magicpatterns.prompt.dashboard": "صمّم صفحة إعدادات لتطبيق إدارة المشاريع.",
  "marketplace.plugin.magicpatterns.prompt.iterate": "اجعل تصميم الإعداد الأولي أبسط واستخدم خطوات أقل.",
  "marketplace.plugin.magicpatterns.prompt.code": "احصل على شيفرة أحدث تصميم لي لأضيفه إلى التطبيق.",
  "marketplace.plugin.magnific.tagline": "أدوات الصور والفيديو بالذكاء الاصطناعي",
  "marketplace.plugin.magnific.description":
    "يتيح Magnific للوكلاء توليد الصور ومقاطع الفيديو ورفع دقتها وتعديلها بحساب Magnific المسجّل. يحتاج إلى خطة Magnific مدفوعة ويستهلك رصيد الحساب.",
  "marketplace.plugin.magnific.app":
    "توليد الصور والفيديو ورفع دقتها، عبر خادم MCP الخاص بـ Magnific مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.magnific.prompt.heroImage": "أنشئ صورة رئيسية لمساحة عمل هادئة عند شروق الشمس.",
  "marketplace.plugin.magnific.prompt.upscale": "ارفع دقة صورة المنتج هذه إلى 4K.",
  "marketplace.plugin.magnific.prompt.variations": "أنشئ ثلاث نسخ بأساليب مختلفة من رسم الشعار هذا.",
  "marketplace.plugin.mailerlite.tagline": "التسويق عبر البريد الإلكتروني",
  "marketplace.plugin.mailerlite.description":
    "يتيح MailerLite للوكلاء قراءة المشتركين والمجموعات والحملات والأتمتة، وصياغة الحملات في حساب MailerLite المسجّل. يسجّل كل مستخدم الدخول إلى حساب MailerLite الخاص به عبر المتصفح.",
  "marketplace.plugin.mailerlite.app":
    "المشتركون والمجموعات والحملات والأتمتة، عبر خادم MCP الخاص بـ MailerLite مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.mailerlite.prompt.campaignStats": "قارن معدلات الفتح والنقر في آخر خمس حملات لي.",
  "marketplace.plugin.mailerlite.prompt.groups": "كم عدد المشتركين النشطين في كل مجموعة؟",
  "marketplace.plugin.mailerlite.prompt.draftCampaign": "اكتب مسودة نشرة بريدية عن ميزاتنا الجديدة، لكن لا ترسلها.",
  "marketplace.plugin.make.tagline": "أتمتة سير العمل المرئية",
  "marketplace.plugin.make.description":
    "يتيح Make للوكلاء عرض السيناريوهات وقراءتها وتشغيلها في مؤسسة Make المسجّلة. يسجّل كل مستخدم الدخول إلى حساب Make الخاص به عبر المتصفح.",
  "marketplace.plugin.make.app":
    "البحث عن السيناريوهات وتشغيلها، عبر خادم MCP الخاص بـ Make مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.make.prompt.scenarios": "اعرض سيناريوهاتي النشطة وأيها فشل هذا الأسبوع.",
  "marketplace.plugin.make.prompt.explain": "اشرح ما يفعله سيناريو استقبال العملاء المحتملين لدي، خطوة بخطوة.",
  "marketplace.plugin.make.prompt.inputs": "ما المدخلات التي يحتاج إليها سيناريو تقريري الأسبوعي؟",
  "marketplace.plugin.massive.tagline": "بيانات سوق الأسهم والعملات المشفرة",
  "marketplace.plugin.massive.description":
    "يتيح Massive للوكلاء قراءة بيانات سوق الأسهم والخيارات والعملات الأجنبية والعملات المشفرة، مثل الأسعار والتجميعات وتفاصيل الشركات، بحساب Massive المسجّل. يسجّل كل مستخدم الدخول إلى حساب Massive الخاص به عبر المتصفح.",
  "marketplace.plugin.massive.app":
    "بيانات سوق الأسهم والخيارات والعملات الأجنبية والعملات المشفرة، عبر خادم MCP الخاص بـ Massive مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.massive.prompt.dailyBars": "اعرض أسعار الإغلاق اليومية لسهم AAPL خلال الشهر الماضي.",
  "marketplace.plugin.massive.prompt.compare": "قارن عوائد SPY وQQQ وIWM منذ بداية العام.",
  "marketplace.plugin.massive.prompt.crypto": "ما السعر الحالي وحجم التداول خلال 24 ساعة لـ Bitcoin؟",
  "marketplace.plugin.mem.tagline": "الملاحظات والمجموعات",
  "marketplace.plugin.mem.description":
    "يتيح Mem للوكلاء البحث في الملاحظات وقراءتها وإنشائها وتنظيمها في مجموعات. يسجّل كل مستخدم الدخول إلى حساب Mem الخاص به عبر المتصفح.",
  "marketplace.plugin.mem.app":
    "البحث في الملاحظات وقراءتها وإنشاؤها والمجموعات، عبر خادم MCP الخاص بـ Mem مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.mem.prompt.findNotes": "ابحث عن ملاحظاتي عن اجتماع تخطيط الربع الثالث ولخّصها.",
  "marketplace.plugin.mem.prompt.newNote": "أنشئ ملاحظة ببنود العمل من هذه المحادثة.",
  "marketplace.plugin.mem.prompt.collection": "اعرض ملاحظات مجموعة Research لدي من الشهر الماضي.",
  "marketplace.plugin.mercury.tagline": "حسابات الأعمال المصرفية والمعاملات",
  "marketplace.plugin.mercury.description":
    "يتيح Mercury للوكلاء قراءة أرصدة الحسابات والمعاملات والبطاقات والمستلمين، وصياغة طلبات الدفع التي تحتاج إلى موافقة في Mercury. يسجّل كل مستخدم الدخول إلى حساب Mercury الخاص به عبر المتصفح.",
  "marketplace.plugin.mercury.app":
    "الأرصدة والمعاملات والبطاقات وطلبات الدفع، عبر خادم MCP الخاص بـ Mercury مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.mercury.prompt.balances": "ما الأرصدة الحالية لحسابات Mercury الخاصة بي؟",
  "marketplace.plugin.mercury.prompt.spend": "لخّص إنفاق البطاقات في الشهر الماضي بحسب الفئة.",
  "marketplace.plugin.mercury.prompt.receipts": "ما المعاملات هذا الشهر التي ينقصها إيصال أو ملاحظة؟",
  "marketplace.plugin.metaAds.tagline": "حملات إعلانات Facebook وInstagram",
  "marketplace.plugin.metaAds.description":
    "يتيح Meta Ads للوكلاء قراءة أداء الحملات والمجموعات الإعلانية والإعلانات وصياغة تغييرات على الحملات في الحسابات الإعلانية التي يستطيع المستخدم إدارتها. يسجّل كل مستخدم الدخول إلى حساب Meta الخاص به عبر المتصفح.",
  "marketplace.plugin.metaAds.app": "تقارير الحملات وإدارتها، عبر خادم MCP الخاص بـ Meta مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.metaAds.prompt.performance":
    "كيف كان أداء حملاتي الأسبوع الماضي؟ اعرض الإنفاق والنتائج وتكلفة النتيجة.",
  "marketplace.plugin.metaAds.prompt.underperform": "ما المجموعات الإعلانية الأعلى تكلفة للنتيجة هذا الشهر؟",
  "marketplace.plugin.metaAds.prompt.draftAd":
    "اكتب مسودة ثلاثة خيارات للعنوان والنص الرئيسي لإعلان جديد عن تخفيضات الربيع.",
  "marketplace.plugin.metricool.tagline": "تحليلات وسائل التواصل الاجتماعي وتخطيطها",
  "marketplace.plugin.metricool.description":
    "يتيح Metricool للوكلاء قراءة تحليلات وسائل التواصل الاجتماعي والإعلانات للعلامات التجارية المتصلة، وتخطيط المنشورات في تقويم المحتوى. يسجّل كل مستخدم الدخول إلى حساب Metricool الخاص به عبر المتصفح.",
  "marketplace.plugin.metricool.app":
    "تحليلات وسائل التواصل الاجتماعي وتخطيط المنشورات، عبر خادم MCP الخاص بـ Metricool مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.metricool.prompt.bestPosts": "أي من منشوراتي على Instagram حقق أعلى تفاعل في الشهر الماضي؟",
  "marketplace.plugin.metricool.prompt.bestTime": "ما أفضل أوقات النشر على LinkedIn لعلامتي التجارية؟",
  "marketplace.plugin.metricool.prompt.draftPost":
    "اكتب مسودة منشور ليوم الثلاثاء القادم عن تحديث منتجنا، لكن لا تجدوله.",
  "marketplace.plugin.miro.tagline": "اللوحات والمخططات والمستندات",
  "marketplace.plugin.miro.description":
    "يتيح Miro للوكلاء قراءة محتوى اللوحات وإنشاء المخططات والمستندات والجداول على اللوحات التي يستطيع المستخدم الوصول إليها. يسجّل كل مستخدم الدخول إلى حساب Miro الخاص به عبر المتصفح.",
  "marketplace.plugin.miro.app":
    "قراءة اللوحات وإنشاء المخططات، عبر خادم MCP الخاص بـ Miro مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.miro.prompt.summarizeBoard": "لخّص الملاحظات اللاصقة على لوحة المراجعة الاسترجاعية لدي.",
  "marketplace.plugin.miro.prompt.flowchart": "أنشئ مخطط سير لعملية تسجيل المستخدم على لوحة جديدة.",
  "marketplace.plugin.miro.prompt.boardToSpec": "حوّل الأفكار على هذه اللوحة إلى مواصفات منتج قصيرة.",
  "marketplace.plugin.mixpanel.tagline": "تحليلات المنتج والتقارير",
  "marketplace.plugin.mixpanel.description":
    "يتيح Mixpanel للوكلاء الاستعلام عن الأحداث والمسارات والاحتفاظ بالمستخدمين والتقارير المحفوظة في المشاريع التي يستطيع المستخدم الوصول إليها. يسجّل كل مستخدم الدخول إلى حساب Mixpanel الخاص به عبر المتصفح.",
  "marketplace.plugin.mixpanel.app":
    "استعلامات الأحداث والمسارات والاحتفاظ بالمستخدمين، عبر خادم MCP الخاص بـ Mixpanel مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.mixpanel.prompt.signups": "كم عدد التسجيلات التي حصلنا عليها كل أسبوع هذا الربع؟",
  "marketplace.plugin.mixpanel.prompt.funnel": "أين يتوقف المستخدمون في مسار الإعداد الأولي؟",
  "marketplace.plugin.mixpanel.prompt.retention": "قارن الاحتفاظ بالمستخدمين لمدة 30 يومًا بين مستخدمي آخر إصدارين.",
  "marketplace.plugin.mobbin.tagline": "مراجع واجهات تطبيقات حقيقية",
  "marketplace.plugin.mobbin.description":
    "يتيح Mobbin للوكلاء البحث عن الشاشات والتدفقات وعناصر الواجهة من تطبيقات جوال وويب حقيقية كمرجع للتصميم. يسجّل كل مستخدم الدخول إلى حساب Mobbin الخاص به عبر المتصفح.",
  "marketplace.plugin.mobbin.app":
    "البحث عن الشاشات والتدفقات وعناصر الواجهة، عبر خادم MCP الخاص بـ Mobbin مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.mobbin.prompt.onboarding": "اعرض لي تدفقات الإعداد الأولي من تطبيقات مالية شائعة.",
  "marketplace.plugin.mobbin.prompt.paywall": "ابحث عن أمثلة لشاشات الاشتراك المدفوع على iOS.",
  "marketplace.plugin.mobbin.prompt.compare": "قارن كيف تصمم ثلاثة تطبيقات سفر شاشة البحث لديها.",
  "marketplace.plugin.monarch.tagline": "المالية الشخصية والميزانيات",
  "marketplace.plugin.monarch.description":
    "يتيح Monarch للوكلاء قراءة الحسابات والمعاملات والميزانيات والتدفق النقدي في حساب Monarch الخاص بالمستخدم. يسجّل كل مستخدم الدخول إلى حساب Monarch الخاص به عبر المتصفح.",
  "marketplace.plugin.monarch.app":
    "الحسابات والمعاملات والميزانيات والتدفق النقدي، عبر خادم MCP الخاص بـ Monarch مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.monarch.prompt.spending": "كم أنفقت على تناول الطعام خارج المنزل في الشهر الماضي؟",
  "marketplace.plugin.monarch.prompt.budget": "ما فئات الميزانية التي تجاوزتها هذا الشهر؟",
  "marketplace.plugin.monarch.prompt.cashFlow": "لخّص دخلي ومصروفاتي خلال الأشهر الثلاثة الماضية.",
  "marketplace.plugin.monday.tagline": "اللوحات والعناصر والتحديثات",
  "marketplace.plugin.monday.description":
    "يتيح monday.com للوكلاء قراءة اللوحات والعناصر، وإنشاء العناصر وتحديثها، ونشر التحديثات في مساحات العمل التي يستطيع المستخدم الوصول إليها. قد يحتاج مسؤول الحساب إلى تثبيت تطبيق monday MCP أولًا.",
  "marketplace.plugin.monday.app":
    "قراءة اللوحات والعناصر وإنشاء العناصر وتحديثها، عبر خادم MCP الخاص بـ monday.com مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.monday.prompt.myItems": "ما العناصر المسندة إليّ والمستحقة هذا الأسبوع؟",
  "marketplace.plugin.monday.prompt.stuck": "ما العناصر المتعثرة في لوحة خارطة طريق المنتج؟",
  "marketplace.plugin.monday.prompt.newItem":
    "أنشئ عنصرًا في لوحة التسويق لإطلاق النشرة البريدية بتاريخ استحقاق يوم الجمعة.",
  "marketplace.plugin.moomoo.tagline": "أسعار السوق وحساب الوساطة",
  "marketplace.plugin.moomoo.description":
    "يتيح moomoo للوكلاء قراءة أسعار السوق والمراكز والأوامر، وتنفيذ الأوامر في حساب الوساطة المسجّل. الأوامر تستخدم أموالًا حقيقية.",
  "marketplace.plugin.moomoo.app":
    "بيانات السوق والمراكز والأوامر، عبر خادم MCP الخاص بـ moomoo مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.moomoo.prompt.quote": "ما آخر سعر لسهم AAPL وكيف تحرك اليوم؟",
  "marketplace.plugin.moomoo.prompt.positions": "لخّص مراكزي الحالية وأرباحها وخسائرها غير المحققة.",
  "marketplace.plugin.moomoo.prompt.orders": "اعرض أوامري المفتوحة وأحدث عمليات التنفيذ.",
  "marketplace.plugin.mural.tagline": "اللوحات والملاحظات اللاصقة والمخططات",
  "marketplace.plugin.mural.description":
    "يتيح Mural للوكلاء قراءة اللوحات وإضافة الملاحظات اللاصقة والنصوص والمخططات إليها في مساحات العمل التي يستطيع المستخدم الوصول إليها. يسجّل كل مستخدم الدخول إلى حساب Mural الخاص به عبر المتصفح.",
  "marketplace.plugin.mural.app":
    "قراءة لوحات Mural وتعديل اللوحة، عبر خادم MCP الخاص بـ Mural مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.mural.prompt.summarize": "لخّص الأفكار على لوحة العصف الذهني لدي.",
  "marketplace.plugin.mural.prompt.cluster": "جمّع الملاحظات اللاصقة على هذه اللوحة في موضوعات.",
  "marketplace.plugin.mural.prompt.journey": "أنشئ خريطة رحلة العميل لعملية الدفع لدينا على لوحة جديدة.",
  "marketplace.plugin.navan.tagline": "بيانات السفر والنفقات",
  "marketplace.plugin.navan.description":
    "يتيح Navan للوكلاء قراءة بيانات السفر والنفقات مثل ملخصات الإنفاق والمعاملات وتفاصيل السياسة. يسجّل كل مستخدم الدخول إلى حساب Navan الخاص به عبر المتصفح.",
  "marketplace.plugin.navan.app": "تقارير السفر والنفقات، عبر خادم MCP الخاص بـ Navan مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.navan.prompt.travelSpend": "كم أنفق فريقنا على السفر في الربع الماضي؟",
  "marketplace.plugin.navan.prompt.outOfPolicy": "اعرض نفقات الشهر الماضي المخالفة للسياسة.",
  "marketplace.plugin.navan.prompt.topVendors": "أي الفنادق وشركات الطيران أنفقنا عليها أكثر هذا العام؟",
  "marketplace.plugin.northbeam.tagline": "بيانات إسناد التسويق",
  "marketplace.plugin.northbeam.description":
    "يتيح Northbeam للوكلاء قراءة الإيرادات المنسوبة والإنفاق والعائد على الإنفاق الإعلاني عبر قنوات التسويق والحملات. يسجّل كل مستخدم الدخول إلى حساب Northbeam الخاص به عبر المتصفح.",
  "marketplace.plugin.northbeam.app":
    "تقارير الإسناد وأداء القنوات، عبر خادم MCP الخاص بـ Northbeam مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.northbeam.prompt.roas": "ما العائد على الإنفاق الإعلاني بحسب القناة خلال آخر 30 يومًا؟",
  "marketplace.plugin.northbeam.prompt.campaigns": "أي حملات Meta حققت أكبر إيرادات منسوبة الأسبوع الماضي؟",
  "marketplace.plugin.northbeam.prompt.spendTrend": "قارن الإنفاق والإيرادات هذا الشهر بالشهر الماضي.",
  "marketplace.plugin.omneky.tagline": "توليد مواد إعلانية بالذكاء الاصطناعي",
  "marketplace.plugin.omneky.description":
    "يتيح Omneky للوكلاء قراءة بيانات العلامة التجارية وتوليد مواد إعلانية بالصور والفيديو. يستهلك التوليد رصيد Omneky.",
  "marketplace.plugin.omneky.app":
    "بيانات العلامة التجارية وتوليد المواد الإعلانية، عبر خادم MCP الخاص بـ Omneky مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.omneky.prompt.brand": "لخّص إرشادات العلامة التجارية المحفوظة في حساب Omneky الخاص بي.",
  "marketplace.plugin.omneky.prompt.imageAds": "أنشئ ثلاثة خيارات لإعلان بالصور لتخفيضات الصيف.",
  "marketplace.plugin.omneky.prompt.adCopy": "اكتب مسودة عناوين لإعلان فيديو عن منتجنا الجديد.",
  "marketplace.plugin.openart.tagline": "صور وفيديو بالذكاء الاصطناعي",
  "marketplace.plugin.openart.description":
    "يتيح OpenArt للوكلاء توليد الصور ومقاطع الفيديو وتعديلها بنماذج الذكاء الاصطناعي. يستهلك التوليد رصيد OpenArt.",
  "marketplace.plugin.openart.app": "توليد الصور والفيديو، عبر خادم MCP الخاص بـ OpenArt مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.openart.prompt.image": "أنشئ رسمًا بالألوان المائية لمنارة عند الغروب.",
  "marketplace.plugin.openart.prompt.video": "اصنع فيديو قصيرًا لصورة المنتج هذه وهي تدور ببطء.",
  "marketplace.plugin.openart.prompt.variations": "أنشئ ثلاث نسخ بأساليب مختلفة من آخر صورة لي.",
  "marketplace.plugin.opusclip.tagline": "مقاطع قصيرة من فيديوهات طويلة",
  "marketplace.plugin.opusclip.description":
    "يتيح OpusClip للوكلاء تحويل الفيديوهات الطويلة إلى مقاطع قصيرة، وقراءة المقاطع والمشاريع في حساب المستخدم. يسجّل كل مستخدم الدخول إلى حساب OpusClip الخاص به عبر المتصفح.",
  "marketplace.plugin.opusclip.app":
    "توليد المقاطع والوصول إلى المشاريع، عبر خادم MCP الخاص بـ OpusClip مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.opusclip.prompt.clip": "اصنع مقاطع قصيرة من رابط حلقة البودكاست هذه.",
  "marketplace.plugin.opusclip.prompt.projects": "اعرض مشاريعي الأخيرة وحالتها.",
  "marketplace.plugin.opusclip.prompt.bestClips": "أي مقاطع مشروعي الأخير حققت أعلى درجة انتشار؟",
  "marketplace.plugin.otter.tagline": "نصوص الاجتماعات وملاحظاتها",
  "marketplace.plugin.otter.description":
    "يتيح Otter.ai للوكلاء البحث في نصوص الاجتماعات وملخصاتها وقراءتها في حساب Otter الخاص بالمستخدم. الوصول للقراءة فقط.",
  "marketplace.plugin.otter.app":
    "البحث في الاجتماعات وقراءة النصوص، عبر خادم MCP الخاص بـ Otter.ai مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.otter.prompt.lastMeeting": "لخّص آخر اجتماع لي واعرض بنود العمل.",
  "marketplace.plugin.otter.prompt.search": "ابحث عن اجتماعات هذا الشهر التي نوقش فيها التسعير.",
  "marketplace.plugin.otter.prompt.followUp": "اكتب مسودة بريد متابعة من مكالمة العميل أمس.",
  "marketplace.plugin.pandadoc.tagline": "المستندات والعروض والتوقيعات الإلكترونية",
  "marketplace.plugin.pandadoc.description":
    "يتيح PandaDoc للوكلاء عرض المستندات والقوالب، والتحقق من حالة المستند، وإنشاء المستندات من القوالب. يسجّل كل مستخدم الدخول إلى حساب PandaDoc الخاص به عبر المتصفح.",
  "marketplace.plugin.pandadoc.app":
    "الوصول إلى المستندات والقوالب وإنشاء المستندات، عبر خادم MCP الخاص بـ PandaDoc مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.pandadoc.prompt.status": "أي مستنداتي تنتظر توقيعًا؟",
  "marketplace.plugin.pandadoc.prompt.templates": "اعرض قوالب العروض الخاصة بي.",
  "marketplace.plugin.pandadoc.prompt.draft": "أنشئ مسودة عرض لشركة Acme Corp من قالبي القياسي.",
  "marketplace.plugin.parallel.tagline": "البحث في الويب واستخراج المحتوى",
  "marketplace.plugin.parallel.description":
    "يتيح Parallel للوكلاء البحث في الويب، واستخراج المحتوى من الصفحات، والإجابة عن الأسئلة من أدلة حديثة على الويب. البحث واستخراج الصفحات لا يحتاجان إلى حساب ولا إلى مفتاح.",
  "marketplace.plugin.parallel.app":
    "البحث في الويب واستخراج الصفحات وإجابات مبنية على الويب، عبر خادم MCP الخاص بـ Parallel دون تسجيل دخول.",
  "marketplace.plugin.parallel.prompt.search": "ابحث عن أحدث ملاحظات إصدار PostgreSQL ولخّص الميزات الجديدة.",
  "marketplace.plugin.parallel.prompt.extract": "استخرج جدول الأسعار من هذه الصفحة.",
  "marketplace.plugin.parallel.prompt.question":
    "ما الدول الأوروبية التي اعتمدت محفظة eIDAS 2.0 الرقمية حتى الآن؟ اذكر المصادر.",
  "marketplace.plugin.pennylane.tagline": "المحاسبة والفواتير",
  "marketplace.plugin.pennylane.description":
    "يتيح Pennylane للوكلاء قراءة البيانات المحاسبية مثل الفواتير والمعاملات وقيود دفتر الأستاذ. الوصول للقراءة فقط.",
  "marketplace.plugin.pennylane.app":
    "قراءة الفواتير والمعاملات ودفتر الأستاذ، عبر خادم MCP الخاص بـ Pennylane مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.pennylane.prompt.unpaid": "اعرض فواتير العملاء المتأخرة.",
  "marketplace.plugin.pennylane.prompt.expenses": "لخّص نفقات الموردين بحسب الفئة للربع الماضي.",
  "marketplace.plugin.pennylane.prompt.revenue": "كيف قارنت إيرادات هذا الشهر بالشهر نفسه من العام الماضي؟",
  "marketplace.plugin.picsart.tagline": "أدوات الصور والفيديو والصوت بالذكاء الاصطناعي",
  "marketplace.plugin.picsart.description":
    "يتيح Picsart للوكلاء توليد الصور ومقاطع الفيديو والصوت وتعديلها بأدوات الذكاء الاصطناعي مثل إزالة الخلفية ورفع الدقة. تستهلك بعض الأدوات رصيد Picsart.",
  "marketplace.plugin.picsart.app":
    "توليد الصور والفيديو والصوت وتعديلها، عبر خادم MCP الخاص بـ Picsart مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.picsart.prompt.removeBg": "أزل الخلفية من صورة المنتج هذه.",
  "marketplace.plugin.picsart.prompt.upscale": "ارفع دقة هذه الصورة إلى ضعف حجمها.",
  "marketplace.plugin.picsart.prompt.generate": "أنشئ صورة لافتة لافتتاح مقهى.",
  "marketplace.plugin.pipedrive.tagline": "صفقات CRM للمبيعات وجهات الاتصال",
  "marketplace.plugin.pipedrive.description":
    "يتيح Pipedrive للوكلاء البحث في الصفقات وجهات الاتصال والأنشطة وقراءتها، وإنشاء السجلات وتحديثها في CRM الخاص بالمستخدم. يسجّل كل مستخدم الدخول إلى حساب Pipedrive الخاص به عبر المتصفح.",
  "marketplace.plugin.pipedrive.app":
    "إدارة الصفقات وجهات الاتصال والأنشطة، عبر خادم MCP الخاص بـ Pipedrive مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.pipedrive.prompt.pipeline": "لخّص صفقاتي المفتوحة بحسب المرحلة والقيمة.",
  "marketplace.plugin.pipedrive.prompt.stale": "ما الصفقات التي لم يكن فيها أي نشاط خلال الأسبوعين الماضيين؟",
  "marketplace.plugin.pipedrive.prompt.activity": "أضف نشاط مكالمة متابعة لصفقة Acme يوم الاثنين القادم.",
  "marketplace.plugin.planetscale.tagline": "قواعد البيانات والفروع ورؤى الاستعلامات",
  "marketplace.plugin.planetscale.description":
    "يتيح PlanetScale للوكلاء عرض قواعد البيانات والفروع، وقراءة المخططات ورؤى الاستعلامات، وتشغيل الاستعلامات بحسب ما يسمح به مسؤول المؤسسة. يسجّل كل مستخدم الدخول إلى حساب PlanetScale الخاص به عبر المتصفح.",
  "marketplace.plugin.planetscale.app":
    "الوصول إلى قواعد البيانات والفروع والمخططات ورؤى الاستعلامات، عبر خادم MCP الخاص بـ PlanetScale مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.planetscale.prompt.databases": "اعرض قواعد بياناتي وفروعها.",
  "marketplace.plugin.planetscale.prompt.slowQueries": "ما الاستعلامات الأبطأ على الفرع الرئيسي هذا الأسبوع؟",
  "marketplace.plugin.planetscale.prompt.schema": "اعرض مخطط جدول المستخدمين على الفرع الرئيسي.",
  "marketplace.plugin.planningcenter.tagline": "أفراد الكنيسة وخدماتها ومجموعاتها",
  "marketplace.plugin.planningcenter.description":
    "يتيح Planning Center للوكلاء قراءة بيانات الأشخاص وخطط الخدمة والمجموعات والتسجيلات وتسجيلات الحضور والتقويم والتبرعات في مؤسسة المستخدم. يسجّل كل مستخدم الدخول إلى حساب Planning Center الخاص به عبر المتصفح.",
  "marketplace.plugin.planningcenter.app":
    "بيانات الأشخاص والخدمات والمجموعات والتبرعات، عبر خادم MCP الخاص بـ Planning Center مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.planningcenter.prompt.sunday": "من المجدول للخدمة يوم الأحد هذا، ومن لم يؤكد؟",
  "marketplace.plugin.planningcenter.prompt.checkins": "كيف تغيّر حضور تسجيلات الدخول خلال الشهرين الماضيين؟",
  "marketplace.plugin.planningcenter.prompt.groups": "اعرض المجموعات التي تجتمع في مساء أيام الأسبوع.",
  "marketplace.plugin.plaud.tagline": "التسجيلات والنصوص والملخصات",
  "marketplace.plugin.plaud.description":
    "يتيح Plaud للوكلاء البحث في التسجيلات وقراءة النصوص والملخصات المولّدة بالذكاء الاصطناعي من حساب Plaud الخاص بالمستخدم. يسجّل كل مستخدم الدخول إلى حساب Plaud الخاص به عبر المتصفح.",
  "marketplace.plugin.plaud.app":
    "البحث في التسجيلات والنصوص والملخصات، عبر خادم MCP الخاص بـ Plaud مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.plaud.prompt.latest": "لخّص أحدث تسجيل لي.",
  "marketplace.plugin.plaud.prompt.search": "ابحث عن تسجيلات هذا الأسبوع التي تذكر الميزانية.",
  "marketplace.plugin.plaud.prompt.notes": "اكتب مسودة ملاحظات اجتماع من تسجيل الأمس مع القرارات وبنود العمل.",
  "marketplace.plugin.postman.tagline": "مجموعات API ومساحات العمل",
  "marketplace.plugin.postman.description":
    "يتيح Postman للوكلاء قراءة مساحات العمل والمجموعات والبيئات ومواصفات API وتحديثها في حساب Postman الخاص بالمستخدم. يسجّل كل مستخدم الدخول إلى حساب Postman الخاص به عبر المتصفح.",
  "marketplace.plugin.postman.app":
    "الوصول إلى مساحات العمل والمجموعات والبيئات والمواصفات، عبر خادم MCP الخاص بـ Postman مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.postman.prompt.collections": "اعرض المجموعات في مساحة عمل فريقي.",
  "marketplace.plugin.postman.prompt.document": "اكتب وثائق للطلبات في مجموعة Payments API لدي.",
  "marketplace.plugin.profound.tagline": "تحليلات الظهور في بحث الذكاء الاصطناعي",
  "marketplace.plugin.profound.description":
    "يتيح Profound للوكلاء قراءة كيفية ظهور علامة تجارية في محركات الإجابة بالذكاء الاصطناعي، بما في ذلك الظهور والاستشهادات وبيانات الطلبات. يسجّل كل مستخدم الدخول إلى حساب Profound الخاص به عبر المتصفح.",
  "marketplace.plugin.profound.app":
    "تقارير الظهور والاستشهادات والطلبات، عبر خادم MCP الخاص بـ Profound مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.profound.prompt.visibility":
    "كيف تغيّر ظهور علامتنا التجارية في إجابات الذكاء الاصطناعي هذا الشهر؟",
  "marketplace.plugin.profound.prompt.citations": "ما النطاقات الأكثر استشهادًا بها في الإجابات عن فئتنا؟",
  "marketplace.plugin.profound.prompt.competitors": "قارن ظهورنا بأهم ثلاثة منافسين لنا.",
  "marketplace.plugin.public.tagline": "حسابات الوساطة والتداول",
  "marketplace.plugin.public.description":
    "يتيح Public للوكلاء قراءة الحسابات والمحفظة وسجل الأوامر وأسعار السوق لعميل Public، ومعاينة الأوامر وتنفيذها. يسجّل كل مستخدم الدخول إلى حساب Public الخاص به عبر المتصفح، والأمر الذي يُنفَّذ عبره أمر حقيقي بأموال حقيقية.",
  "marketplace.plugin.public.app":
    "الحسابات والمحفظة وبيانات السوق والأوامر، عبر خادم MCP الخاص بـ Public مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.public.prompt.portfolio": "لخّص محفظتي في Public وكيف تحركت اليوم.",
  "marketplace.plugin.public.prompt.quotes": "ما آخر أسعار AAPL وMSFT؟",
  "marketplace.plugin.public.prompt.orders": "أي أوامري نُفّذت هذا الأسبوع؟",
  "marketplace.plugin.pylon.tagline": "مشكلات دعم العملاء",
  "marketplace.plugin.pylon.description":
    "يتيح Pylon للوكلاء البحث عن مشكلات الدعم والحسابات وجهات الاتصال وتحديثها في مساحة عمل Pylon الخاصة بالمستخدم المسجّل. يجب أن يفعّل مسؤول Pylon وصول MCP لمساحة العمل أولًا.",
  "marketplace.plugin.pylon.app":
    "مشكلات الدعم والحسابات وجهات الاتصال، عبر خادم MCP الخاص بـ Pylon مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.pylon.prompt.waiting": "ما المشكلات ذات الأولوية العالية التي ما زالت تنتظر ردنا؟",
  "marketplace.plugin.pylon.prompt.accountIssues": "لخّص المشكلات المفتوحة لحساب Acme.",
  "marketplace.plugin.pylon.prompt.draftReply": "اكتب مسودة رد على أحدث مشكلة عن أخطاء تسجيل الدخول.",
  "marketplace.plugin.qonto.tagline": "الخدمات المصرفية للأعمال والبطاقات",
  "marketplace.plugin.qonto.description":
    "يتيح Qonto للوكلاء قراءة حسابات الأعمال والأرصدة والبطاقات والمعاملات، والتصرف في بيانات Qonto ضمن أذونات المستخدم المسجّل. يسجّل كل مستخدم الدخول إلى حساب Qonto الخاص به عبر المتصفح.",
  "marketplace.plugin.qonto.app":
    "الحسابات والبطاقات والمعاملات، عبر خادم MCP الخاص بـ Qonto مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.qonto.prompt.balances": "ما رصيد كل حساب من حسابات Qonto لدي؟",
  "marketplace.plugin.qonto.prompt.missingReceipts": "اعرض معاملات بطاقات الشهر الماضي التي ليس لها إيصال.",
  "marketplace.plugin.qonto.prompt.spendCategories": "لخّص إنفاقنا بحسب الفئة هذا الربع.",
  "marketplace.plugin.quo.tagline": "مكالمات هاتف الأعمال ورسائله النصية",
  "marketplace.plugin.quo.description":
    "يتيح Quo (OpenPhone سابقًا) للوكلاء قراءة المكالمات والرسائل النصية ونصوص المكالمات وجهات الاتصال في مساحة عمل Quo الخاصة بالمستخدم المسجّل، وإرسال الرسائل. يسجّل كل مستخدم الدخول إلى حساب Quo الخاص به عبر المتصفح.",
  "marketplace.plugin.quo.app":
    "المكالمات والرسائل والنصوص وجهات الاتصال، عبر خادم MCP الخاص بـ Quo مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.quo.prompt.missedCalls": "لخّص المكالمات التي فاتتني أمس.",
  "marketplace.plugin.quo.prompt.lastCall": "ماذا قال العميل في آخر مكالمة لي مع Jordan؟",
  "marketplace.plugin.quo.prompt.draftText": "اكتب مسودة رد نصي على أحدث رسالة غير مقروءة.",
  "marketplace.plugin.raindrop.tagline": "الإشارات المرجعية والمقتطفات المميزة",
  "marketplace.plugin.raindrop.description":
    "يتيح Raindrop.io للوكلاء البحث في الإشارات المرجعية والمجموعات والوسوم والمقتطفات المميزة الخاصة بالمستخدم المسجّل وحفظها وتنظيمها. خادم MCP في مرحلة تجريبية ويحتاج إلى خطة Raindrop.io Pro.",
  "marketplace.plugin.raindrop.app":
    "الإشارات المرجعية والمجموعات والوسوم والمقتطفات المميزة، عبر خادم MCP الخاص بـ Raindrop.io مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.raindrop.prompt.findSaved": "ابحث عن مقالاتي المحفوظة عن أداء TypeScript.",
  "marketplace.plugin.raindrop.prompt.untagged": "ما الإشارات المرجعية في مجموعة Unsorted التي ليس لها وسوم؟",
  "marketplace.plugin.raindrop.prompt.highlights": "لخّص المقتطفات المميزة التي حفظتها هذا الشهر.",
  "marketplace.plugin.ramp.tagline": "الإنفاق والبطاقات والفواتير",
  "marketplace.plugin.ramp.description":
    "يتيح Ramp للوكلاء التعامل مع بيانات الإنفاق مثل المعاملات والبطاقات والفواتير بصفة المستخدم المسجّل وضمن أذوناته. عند تسجيل الدخول يختار المستخدم وصولًا كاملًا أو للقراءة فقط.",
  "marketplace.plugin.ramp.app":
    "المعاملات والبطاقات والفواتير، عبر خادم MCP الخاص بـ Ramp مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.ramp.prompt.missingReceipts": "ما معاملات بطاقتي هذا الشهر التي ينقصها إيصال؟",
  "marketplace.plugin.ramp.prompt.departmentSpend": "لخّص إنفاق بطاقات الشركة بحسب القسم للربع الماضي.",
  "marketplace.plugin.ramp.prompt.bills": "ما الفواتير المستحقة خلال الأسبوعين القادمين؟",
  "marketplace.plugin.readai.tagline": "تقارير الاجتماعات ونصوصها",
  "marketplace.plugin.readai.description":
    "يتيح Read AI للوكلاء البحث في تقارير الاجتماعات وملخصاتها ونصوصها وبنود العمل الخاصة بالمستخدم المسجّل وقراءتها. يسجّل كل مستخدم الدخول إلى حساب Read AI الخاص به عبر المتصفح.",
  "marketplace.plugin.readai.app":
    "تقارير الاجتماعات والنصوص وبنود العمل، عبر خادم MCP الخاص بـ Read AI مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.readai.prompt.yesterday": "لخّص اجتماعاتي من أمس.",
  "marketplace.plugin.readai.prompt.actionItems": "ما بنود العمل التي أُسندت إليّ هذا الأسبوع؟",
  "marketplace.plugin.readai.prompt.decision": "ماذا قررنا بشأن موعد الإطلاق في آخر اجتماع مزامنة للمنتج؟",
  "marketplace.plugin.readwise.tagline": "المقتطفات المميزة والقراءة المحفوظة",
  "marketplace.plugin.readwise.description":
    "يتيح Readwise للوكلاء البحث في المقتطفات المميزة الخاصة بالمستخدم المسجّل وقراءة المستندات المحفوظة في Readwise Reader. يسجّل كل مستخدم الدخول إلى حساب Readwise الخاص به عبر المتصفح.",
  "marketplace.plugin.readwise.app":
    "المقتطفات المميزة ومستندات Reader، عبر خادم MCP الخاص بـ Readwise مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.readwise.prompt.topicHighlights": "ابحث عن مقتطفاتي المميزة عن تكوين العادات.",
  "marketplace.plugin.readwise.prompt.unread": "ما الذي حفظته في Reader هذا الأسبوع ولم أقرأه بعد؟",
  "marketplace.plugin.readwise.prompt.bookSummary": "لخّص المقتطفات المميزة من آخر كتاب أنهيته.",
  "marketplace.plugin.refero.tagline": "مراجع تصميم الواجهات",
  "marketplace.plugin.refero.description":
    "يتيح Refero للوكلاء البحث في مكتبة من الشاشات والتدفقات والأساليب من تطبيقات ومواقع حقيقية كمرجع للتصميم. يحتاج إلى اشتراك Refero Pro.",
  "marketplace.plugin.refero.app": "البحث في مراجع التصميم، عبر خادم MCP الخاص بـ Refero مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.refero.prompt.onboarding": "ابحث عن شاشات الإعداد الأولي في تطبيقات التقنية المالية.",
  "marketplace.plugin.refero.prompt.pricing": "اعرض لي صفحات أسعار فيها مفتاح تبديل بين الشهري والسنوي.",
  "marketplace.plugin.refero.prompt.emptyStates": "ابحث عن تصاميم الحالات الفارغة لمدير مهام.",
  "marketplace.plugin.restream.tagline": "البث المباشر والتسجيلات",
  "marketplace.plugin.restream.description":
    "يتيح Restream للوكلاء قراءة أحداث البث والوجهات والتسجيلات والمقاطع وتحليلات البث وإدارتها في حساب المستخدم المسجّل. يسجّل كل مستخدم الدخول إلى حساب Restream الخاص به عبر المتصفح.",
  "marketplace.plugin.restream.app":
    "الأحداث والوجهات والتسجيلات والتحليلات، عبر خادم MCP الخاص بـ Restream مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.restream.prompt.upcoming": "اعرض عمليات البث المجدولة القادمة لدي.",
  "marketplace.plugin.restream.prompt.viewers": "أي وجهاتي حصلت على أكبر عدد من المشاهدين في آخر بث لي؟",
  "marketplace.plugin.restream.prompt.recordings": "ابحث عن تسجيلات بثوثي من الأسبوع الماضي.",
  "marketplace.plugin.riverside.tagline": "التسجيلات والمقاطع والنصوص",
  "marketplace.plugin.riverside.description":
    "يتيح Riverside للوكلاء البحث في نصوص التسجيلات وصنع المقاطع وتعديل التسجيلات في استوديوهات المستخدم المسجّل. يحتاج إلى خطة Riverside Grow أو أعلى.",
  "marketplace.plugin.riverside.app":
    "التسجيلات والمقاطع والنصوص، عبر خادم MCP الخاص بـ Riverside مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.riverside.prompt.findTopic": "ابحث أين تحدث ضيفي عن التسعير في حلقة الأسبوع الماضي.",
  "marketplace.plugin.riverside.prompt.clipIdeas": "اقترح ثلاثة مقاطع قصيرة من أحدث تسجيل لي.",
  "marketplace.plugin.riverside.prompt.transcriptSummary": "لخّص نص أحدث تسجيل لي.",
  "marketplace.plugin.roam.tagline": "ملاحظات وصفحات على شكل رسم بياني",
  "marketplace.plugin.roam.description":
    "يتيح Roam Research للوكلاء البحث في الكتل والصفحات وقراءتها وإضافتها في رسوم Roam البيانية الخاصة بالمستخدم المسجّل. يسجّل كل مستخدم الدخول إلى حساب Roam الخاص به عبر المتصفح.",
  "marketplace.plugin.roam.app":
    "البحث في الرسم البياني والصفحات والكتل، عبر خادم MCP الخاص بـ Roam Research مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.roam.prompt.dailyNotes": "ماذا كتبت في ملاحظاتي اليومية هذا الأسبوع؟",
  "marketplace.plugin.roam.prompt.backlinks": "ابحث عن كل الكتل التي ترتبط بـ [[Project Atlas]].",
  "marketplace.plugin.roam.prompt.addNotes": "أضف كتلة بملاحظات اجتماع اليوم إلى صفحتي اليومية.",
  "marketplace.plugin.runpod.tagline": "وحدات GPU والخدمات بلا خوادم",
  "marketplace.plugin.runpod.description":
    "يتيح Runpod للوكلاء عرض pods ونقاط النهاية بلا خوادم والقوالب وأحجام الشبكة وإدارتها في حساب المستخدم المسجّل. تستهلك pods ونقاط النهاية التي ينشئها الوكيل رصيد الحساب.",
  "marketplace.plugin.runpod.app":
    "pods ونقاط النهاية بلا خوادم والقوالب والأحجام، عبر خادم MCP الخاص بـ Runpod مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.runpod.prompt.runningPods": "اعرض pods العاملة لدي وأنواع GPU فيها.",
  "marketplace.plugin.runpod.prompt.volumes": "ما أحجام الشبكة التي لدي، وفي أي مراكز بيانات؟",
  "marketplace.plugin.runpod.prompt.templates": "اعرض القوالب التي أنشأتها.",
  "marketplace.plugin.runway.tagline": "توليد الصور والفيديو بالذكاء الاصطناعي",
  "marketplace.plugin.runway.description":
    "يتيح Runway للوكلاء توليد الصور ومقاطع الفيديو بنماذج Runway في حساب المستخدم المسجّل. يستهلك كل توليد رصيد الحساب.",
  "marketplace.plugin.runway.app": "توليد الصور والفيديو، عبر خادم MCP الخاص بـ Runway مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.runway.prompt.productImage": "أنشئ صورة مربعة لمنتج: كوب خزفي على طاولة خشبية.",
  "marketplace.plugin.runway.prompt.shortVideo": "اصنع فيديو مدته 5 ثوانٍ لقارب ورقي تحت المطر.",
  "marketplace.plugin.runway.prompt.imageToVideo": "حوّل هذه الصورة إلى فيديو قصير مع حركة بطيئة للكاميرا.",
  "marketplace.plugin.ryze.tagline": "تحليلات الحملات الإعلانية",
  "marketplace.plugin.ryze.description":
    "يتيح Ryze AI للوكلاء قراءة أداء حملات Google Ads وMeta Ads وتحليلها في الحسابات الإعلانية التي يربطها المستخدم المسجّل بـ Ryze AI.",
  "marketplace.plugin.ryze.app":
    "تحليلات Google Ads وMeta Ads، عبر خادم MCP الخاص بـ Ryze AI مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.ryze.prompt.costPerConversion": "ما حملات Google Ads الأعلى تكلفة للتحويل الأسبوع الماضي؟",
  "marketplace.plugin.ryze.prompt.metaRoas": "قارن إنفاق Meta Ads والعائد على الإنفاق الإعلاني خلال آخر 30 يومًا.",
  "marketplace.plugin.ryze.prompt.lowPerformers": "ما المجموعات الإعلانية التي أداؤها ضعيف بما يكفي لأراجعها؟",
  "marketplace.plugin.salesloft.tagline": "مسار المبيعات وسلاسل التواصل",
  "marketplace.plugin.salesloft.description":
    "يتيح Salesloft للوكلاء قراءة الأشخاص والحسابات وسلاسل التواصل والمكالمات والصفقات في مساحة عمل Salesloft الخاصة بالمستخدم المسجّل. يسجّل كل مستخدم الدخول إلى حساب Salesloft الخاص به عبر المتصفح.",
  "marketplace.plugin.salesloft.app":
    "الأشخاص والحسابات وسلاسل التواصل والمكالمات والصفقات، عبر خادم MCP الخاص بـ Salesloft مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.salesloft.prompt.staleDeals": "أي صفقاتي لم يكن فيها أي نشاط منذ أسبوعين؟",
  "marketplace.plugin.salesloft.prompt.callSummary": "لخّص آخر مكالمة لي مع حساب Acme.",
  "marketplace.plugin.salesloft.prompt.replies": "أي الأشخاص في سلاسل تواصلي ردّوا هذا الأسبوع؟",
  "marketplace.plugin.sanity.tagline": "استعلامات المحتوى والمستندات",
  "marketplace.plugin.sanity.description":
    "يتيح Sanity للوكلاء تشغيل استعلامات GROQ، وقراءة المستندات وتعديلها، والبحث في وثائق Sanity في مشاريع المستخدم المسجّل. يسجّل كل مستخدم الدخول إلى حساب Sanity الخاص به عبر المتصفح.",
  "marketplace.plugin.sanity.app":
    "استعلامات GROQ والمستندات والبحث في الوثائق، عبر خادم MCP الخاص بـ Sanity مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.sanity.prompt.recentPosts":
    "اعرض مقالات المدونة المنشورة هذا الشهر في مجموعة بيانات الإنتاج لدي.",
  "marketplace.plugin.sanity.prompt.groq": "اكتب استعلام GROQ لكل المنتجات التي ليس لها صورة.",
  "marketplace.plugin.sanity.prompt.draftDoc": "اكتب مسودة مستند مقالة جديد بعنوان «Spring release notes».",
  "marketplace.plugin.scrapecreators.tagline": "بيانات عامة من وسائل التواصل الاجتماعي",
  "marketplace.plugin.scrapecreators.description":
    "يتيح Scrape Creators للوكلاء قراءة الملفات الشخصية والمنشورات والتعليقات العامة من منصات اجتماعية مثل TikTok وInstagram وYouTube. عند تسجيل الدخول يدخل المستخدم مفتاح Scrape Creators API في المتصفح، ويستهلك كل طلب رصيد الحساب.",
  "marketplace.plugin.scrapecreators.app":
    "الملفات الشخصية والمنشورات العامة في وسائل التواصل الاجتماعي، عبر خادم MCP الخاص بـ Scrape Creators مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.scrapecreators.prompt.latestPosts": "اجلب آخر 10 منشورات من حساب @nasa على Instagram.",
  "marketplace.plugin.scrapecreators.prompt.followers": "قارن عدد متابعي @nike و@adidas على TikTok.",
  "marketplace.plugin.scrapecreators.prompt.channelVideos": "لخّص أحدث الفيديوهات على قناة MKBHD في YouTube.",
  "marketplace.plugin.searchatlas.tagline": "بيانات SEO والمحتوى والإعلانات",
  "marketplace.plugin.searchatlas.description":
    "يتيح Search Atlas للوكلاء قراءة بيانات SEO وتدقيق الموقع والمحتوى وPPC في حساب Search Atlas الخاص بالمستخدم المسجّل.",
  "marketplace.plugin.searchatlas.app":
    "بيانات SEO وتدقيق الموقع والمحتوى وPPC، عبر خادم MCP الخاص بـ Search Atlas مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.searchatlas.prompt.lostRank": "ما الكلمات المفتاحية لموقعي التي خسرت ترتيبها هذا الأسبوع؟",
  "marketplace.plugin.searchatlas.prompt.audit": "لخّص أهم المشكلات من أحدث تدقيق لموقعي.",
  "marketplace.plugin.searchatlas.prompt.outline": "اكتب مسودة مخطط لمقالة مدونة عن SEO المحلي.",
  "marketplace.plugin.semrush.tagline": "بيانات SEO والزيارات",
  "marketplace.plugin.semrush.description":
    "يتيح Semrush للوكلاء قراءة بيانات الكلمات المفتاحية والنطاقات والروابط الخلفية والزيارات بحساب Semrush الخاص بالمستخدم المسجّل. تستهلك الطلبات وحدات API الخاصة بذلك الحساب.",
  "marketplace.plugin.semrush.app":
    "بيانات الكلمات المفتاحية والنطاقات والروابط الخلفية والزيارات، عبر خادم MCP الخاص بـ Semrush مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.semrush.prompt.competitors": "ما النطاقات التي تنافس notion.so في البحث العضوي؟",
  "marketplace.plugin.semrush.prompt.longTail": "ابحث عن كلمات مفتاحية طويلة الذيل عن أحذية الجري وصعوبتها منخفضة.",
  "marketplace.plugin.semrush.prompt.backlinks": "قارن ملفي الروابط الخلفية لـ asana.com وmonday.com.",
  "marketplace.plugin.seranking.tagline": "بيانات SEO وتدقيق المواقع",
  "marketplace.plugin.seranking.description":
    "يتيح SE Ranking للوكلاء قراءة بيانات الكلمات المفتاحية والروابط الخلفية والمنافسين وتدقيق الموقع بحساب SE Ranking الخاص بالمستخدم المسجّل.",
  "marketplace.plugin.seranking.app":
    "بيانات الكلمات المفتاحية والروابط الخلفية والمنافسين والتدقيق، عبر خادم MCP الخاص بـ SE Ranking مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.seranking.prompt.rankings": "كيف تحركت الكلمات المفتاحية التي أتتبعها هذا الأسبوع؟",
  "marketplace.plugin.seranking.prompt.competitorKeywords":
    "ما الكلمات المفتاحية التي يتصدر بها أهم منافسيّ ولا أتصدر بها؟",
  "marketplace.plugin.seranking.prompt.auditErrors": "اعرض أخطر الأخطاء من أحدث تدقيق لموقعي.",
  "marketplace.plugin.servicem8.tagline": "أعمال الخدمة الميدانية",
  "marketplace.plugin.servicem8.description":
    "يتيح ServiceM8 للوكلاء البحث عن الأعمال والعملاء وعروض الأسعار والجداول وتحديثها في حساب ServiceM8 الخاص بالمستخدم المسجّل.",
  "marketplace.plugin.servicem8.app":
    "الأعمال والعملاء وعروض الأسعار والجدولة، عبر خادم MCP الخاص بـ ServiceM8 مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.servicem8.prompt.tomorrow": "ما الأعمال المجدولة غدًا؟",
  "marketplace.plugin.servicem8.prompt.openQuotes": "اعرض عروض الأسعار المرسلة هذا الشهر ولم تُقبل بعد.",
  "marketplace.plugin.servicem8.prompt.jobNote": "اكتب مسودة ملاحظة عمل لإصلاح السباكة في 12 King Street.",
  "marketplace.plugin.smartlead.tagline": "حملات البريد البارد",
  "marketplace.plugin.smartlead.description":
    "يتيح Smartlead للوكلاء قراءة حملات البريد الإلكتروني والعملاء المحتملين وحسابات الإرسال وإدارتها، والاطلاع على إحصاءات الحملات وقابلية التسليم، في حساب Smartlead الخاص بالمستخدم المسجّل.",
  "marketplace.plugin.smartlead.app":
    "الحملات والعملاء المحتملون وقابلية التسليم، عبر خادم MCP الخاص بـ Smartlead مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.smartlead.prompt.replyRates": "أي الحملات حققت أعلى معدل رد الأسبوع الماضي؟",
  "marketplace.plugin.smartlead.prompt.warmup": "أي حسابات البريد لدي فيها مشكلات في الإحماء؟",
  "marketplace.plugin.smartlead.prompt.draftSequence":
    "اكتب مسودة تسلسل متابعة من ثلاث خطوات لحملة جديدة، لكن لا تبدأها.",
  "marketplace.plugin.snaptrade.tagline": "بيانات محفظة الوساطة",
  "marketplace.plugin.snaptrade.description":
    "يتيح SnapTrade للوكلاء قراءة الأرصدة والمراكز والأوامر ونشاط الحساب من حسابات الوساطة التي يربطها المستخدم المسجّل بـ SnapTrade. هذا الخادم للقراءة فقط ولا يستطيع تنفيذ صفقات.",
  "marketplace.plugin.snaptrade.app":
    "الأرصدة والمراكز والأوامر والنشاط، عبر خادم MCP الخاص بـ SnapTrade مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.snaptrade.prompt.positions": "لخّص مراكزي في كل حسابات الوساطة المرتبطة.",
  "marketplace.plugin.snaptrade.prompt.balances": "كم النقد في كل حساب من حسابات الوساطة لدي؟",
  "marketplace.plugin.snaptrade.prompt.activity": "ما أرباح الأسهم التي استلمتها في الشهر الماضي؟",
  "marketplace.plugin.sonarqube.tagline": "مشكلات جودة الشيفرة والأمان",
  "marketplace.plugin.sonarqube.description":
    "يتيح SonarQube Cloud للوكلاء قراءة المشكلات والنقاط الساخنة الأمنية وحالة بوابة الجودة والمقاييس للمشاريع في مؤسسات المستخدم المسجّل. هذا العنوان لمنطقة الاتحاد الأوروبي في SonarQube Cloud.",
  "marketplace.plugin.sonarqube.app":
    "المشكلات والنقاط الساخنة الأمنية وبوابات الجودة، عبر خادم MCP الخاص بـ SonarQube Cloud مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.sonarqube.prompt.qualityGate": "هل اجتاز الفرع الرئيسي لمشروعي بوابة الجودة؟",
  "marketplace.plugin.sonarqube.prompt.criticalIssues": "اعرض المشكلات الحرجة في مشروعي التي ما زالت مفتوحة.",
  "marketplace.plugin.sonarqube.prompt.hotspot": "اشرح أحدث نقطة ساخنة أمنية في مشروعي واقترح إصلاحًا.",
  "marketplace.plugin.spacefast.tagline": "نشر الصفحات كـ Spaces",
  "marketplace.plugin.spacefast.description":
    "يتيح Spacefast للوكلاء نشر المواقع والتقارير ولوحات المعلومات كـ Spaces، وعرض Spaces الخاصة بالمستخدم المسجّل وتحديثها.",
  "marketplace.plugin.spacefast.app":
    "نشر Spaces وتحديثها، عبر خادم MCP الخاص بـ Spacefast مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.spacefast.prompt.publishReport": "انشر هذا التقرير كـ Space.",
  "marketplace.plugin.spacefast.prompt.listSpaces": "اعرض Spaces الخاصة بي ومتى حُدّث كل منها آخر مرة.",
  "marketplace.plugin.spacefast.prompt.bakerySite": "أنشئ موقعًا من صفحة واحدة لمخبزي وانشره كـ Space.",
  "marketplace.plugin.speko.tagline": "وكلاء الصوت بالذكاء الاصطناعي",
  "marketplace.plugin.speko.description":
    "يتيح Speko للوكلاء بناء وكلاء صوت بالذكاء الاصطناعي وإدارتهم، وقراءة مكالماتهم وجلساتهم وقواعد معرفتهم وتقييماتهم، في حساب Speko الخاص بالمستخدم المسجّل.",
  "marketplace.plugin.speko.app":
    "وكلاء الصوت والمكالمات وقواعد المعرفة، عبر خادم MCP الخاص بـ Speko مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.speko.prompt.listAgents": "اعرض وكلاء الصوت لدي وأرقام هواتفهم.",
  "marketplace.plugin.speko.prompt.todayCalls": "لخّص المكالمات التي تولاها وكيل الدعم لدي اليوم.",
  "marketplace.plugin.speko.prompt.draftPrompt": "اكتب مسودة موجّه نظام لوكيل صوت يحجز مواعيد طبيب الأسنان.",
  "marketplace.plugin.square.tagline": "المدفوعات والطلبات والكتالوج",
  "marketplace.plugin.square.description":
    "يتيح Square للوكلاء قراءة المدفوعات والطلبات وعناصر الكتالوج والعملاء والمخزون وإدارتها في حساب Square الخاص بالبائع المسجّل.",
  "marketplace.plugin.square.app":
    "المدفوعات والطلبات والكتالوج والعملاء، عبر خادم MCP الخاص بـ Square مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.square.prompt.sales": "كم بلغ إجمالي مبيعاتي أمس؟",
  "marketplace.plugin.square.prompt.lowStock": "ما عناصر الكتالوج التي مخزونها منخفض؟",
  "marketplace.plugin.square.prompt.regulars": "أي العملاء زاروا أكثر من خمس مرات هذا الشهر؟",
  "marketplace.plugin.statsig.tagline": "بوابات الميزات والتجارب",
  "marketplace.plugin.statsig.description":
    "يتيح Statsig للوكلاء البحث عن بوابات الميزات والإعدادات الديناميكية والتجارب والمقاييس في مشروع Statsig، وصياغة تغييرات تظل قواعد المراجعة في المشروع سارية عليها. يسجّل كل مستخدم الدخول إلى حساب Statsig الخاص به عبر المتصفح.",
  "marketplace.plugin.statsig.app":
    "البحث عن بوابات الميزات والتجارب والمقاييس وتعديلها، عبر خادم MCP الخاص بـ Statsig مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.statsig.prompt.staleGates": "ما بوابات الميزات التي طُرحت بالكامل منذ أكثر من شهر ويمكن تنظيفها؟",
  "marketplace.plugin.statsig.prompt.experimentResults": "لخّص نتائج تجربة الدفع حتى الآن.",
  "marketplace.plugin.statsig.prompt.gateDraft":
    "اكتب مسودة بوابة ميزة جديدة لصفحة البحث التجريبية تستهدف المستخدمين الداخليين فقط.",
  "marketplace.plugin.sunsama.tagline": "التخطيط اليومي والمهام",
  "marketplace.plugin.sunsama.description":
    "يتيح Sunsama للوكلاء قراءة الخطة اليومية، وإنشاء المهام والمهام الفرعية وتحديثها، وتنظيمها في قنوات. يسجّل كل مستخدم الدخول إلى حساب Sunsama الخاص به عبر المتصفح.",
  "marketplace.plugin.sunsama.app":
    "إدارة الخطة اليومية والمهام والمهام الفرعية، عبر خادم MCP الخاص بـ Sunsama مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.sunsama.prompt.today": "ما الذي في خطتي لليوم، وكم من الوقت مخطط له؟",
  "marketplace.plugin.sunsama.prompt.backlog": "ما المهام في قائمة الأعمال المتراكمة لدي التي ليس لها تقدير للوقت؟",
  "marketplace.plugin.sunsama.prompt.addTask": "أضف مهمة لغد لمراجعة الميزانية ربع السنوية، بتقدير 30 دقيقة.",
  "marketplace.plugin.superhuman.tagline": "البريد والتقويم",
  "marketplace.plugin.superhuman.description":
    "يتيح Superhuman Mail للوكلاء البحث في صندوق الوارد وقراءة المحادثات وصياغة الردود والبحث عن أحداث التقويم في حساب Superhuman المسجّل. تظهر المسودات في Superhuman Mail ليراجعها المستخدم.",
  "marketplace.plugin.superhuman.app":
    "البحث في صندوق الوارد وقراءة المحادثات ومسودات الردود والبحث في التقويم، عبر خادم MCP الخاص بـ Superhuman مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.superhuman.prompt.inboxSummary": "لخّص رسائل البريد غير المقروءة من صباح اليوم التي تحتاج إلى رد.",
  "marketplace.plugin.superhuman.prompt.findThread": "ابحث عن أحدث محادثة مع وكالة التصميم عن موعد الإطلاق.",
  "marketplace.plugin.superhuman.prompt.draftReply": "اكتب مسودة رد على Anna تقترح اجتماعًا بعد ظهر الخميس.",
  "marketplace.plugin.superme.tagline": "نصائح من أصحاب الخبرة",
  "marketplace.plugin.superme.description":
    "يتيح SuperMe للوكلاء طرح الأسئلة على ملفات ذكاء اصطناعي يدرّبها المحترفون على كتاباتهم وأعمالهم، والحصول على إجابات مبنية على خبرتهم. يسجّل كل مستخدم الدخول إلى حساب SuperMe الخاص به عبر المتصفح.",
  "marketplace.plugin.superme.app":
    "أسئلة إلى ملفات الخبراء بالذكاء الاصطناعي، عبر خادم MCP الخاص بـ SuperMe مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.superme.prompt.pricingAdvice": "اسأل من أداروا شركات ناشئة B2B كيف حددوا أسعارهم الأولى.",
  "marketplace.plugin.superme.prompt.hiring": "ماذا يقول مديرو الهندسة ذوو الخبرة عن توظيف أول مهندس منصة؟",
  "marketplace.plugin.superme.prompt.fundraise":
    "ابحث عن أشخاص جمعوا جولة تمويل أولية ولخّص نصائحهم عن تحديثات المستثمرين.",
  "marketplace.plugin.supermemory.tagline": "ذاكرة عبر المحادثات",
  "marketplace.plugin.supermemory.description":
    "يتيح Supermemory للوكلاء حفظ الحقائق والتفضيلات واستدعاءها لاحقًا في محادثات وأدوات أخرى. يسجّل كل مستخدم الدخول إلى حساب Supermemory الخاص به عبر المتصفح.",
  "marketplace.plugin.supermemory.app":
    "حفظ الذاكرة واستدعاؤها، عبر خادم MCP الخاص بـ Supermemory مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.supermemory.prompt.recall": "ماذا تتذكر عن تفضيلاتي في مراجعات الشيفرة؟",
  "marketplace.plugin.supermemory.prompt.save":
    "تذكّر أن قاعدة بيانات الاختبار تنتقل إلى المنطقة الجديدة الأسبوع القادم.",
  "marketplace.plugin.supermemory.prompt.project": "ماذا قررنا بشأن مشروع الإعداد الأولي في الشهر الماضي؟",
  "marketplace.plugin.svelte.tagline": "وثائق Svelte وSvelteKit",
  "marketplace.plugin.svelte.description":
    "يمنح Svelte الوكلاء وثائق Svelte 5 وSvelteKit الحالية، ويفحص مكوّنات Svelte بحثًا عن المشكلات، ويصنع روابط Playground. لا يحتاج إلى حساب ولا إلى مفتاح.",
  "marketplace.plugin.svelte.app":
    "وثائق Svelte وفحص المكوّنات وروابط Playground، عبر خادم MCP الخاص بـ Svelte دون تسجيل دخول.",
  "marketplace.plugin.svelte.prompt.runes": "كيف أنقل هذا المكوّن من stores إلى runes؟",
  "marketplace.plugin.svelte.prompt.autofix": "افحص مكوّن Svelte هذا بحثًا عن المشكلات واقترح إصلاحات.",
  "marketplace.plugin.svelte.prompt.load": "كيف أحمّل البيانات على الخادم في صفحة SvelteKit؟",
  "marketplace.plugin.syncro.tagline": "تذاكر وأصول مزوّدي الخدمات المُدارة",
  "marketplace.plugin.syncro.description":
    "يتيح Syncro للوكلاء قراءة التذاكر والعملاء والأصول والفواتير وتحديثها في حساب Syncro PSA وRMM. يسجّل كل مستخدم الدخول إلى حساب Syncro الخاص به عبر المتصفح.",
  "marketplace.plugin.syncro.app":
    "الوصول إلى التذاكر والعملاء والأصول والفواتير، عبر خادم MCP الخاص بـ Syncro مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.syncro.prompt.openTickets": "ما التذاكر المفتوحة التي لم تُحدَّث منذ ثلاثة أيام؟",
  "marketplace.plugin.syncro.prompt.customerAssets": "اعرض أصول العميل Acme Dental وآخر تسجيل حضور لها.",
  "marketplace.plugin.syncro.prompt.ticketNote": "اكتب مسودة ملاحظة على تذكرة الطابعة تلخّص الخطوات المتخذة حتى الآن.",
  "marketplace.plugin.tableau.tagline": "تحليلات Tableau Cloud",
  "marketplace.plugin.tableau.description":
    "يتيح Tableau للوكلاء إيجاد مصادر البيانات المنشورة والاستعلام عنها، وقراءة المصنفات والعروض ومقاييس Pulse على Tableau Cloud بأذونات المستخدم المسجّل. يسجّل كل مستخدم الدخول إلى موقع Tableau Cloud الخاص به عبر المتصفح.",
  "marketplace.plugin.tableau.app":
    "الاستعلام عن مصادر البيانات والبحث في المصنفات والعروض ومقاييس Pulse، عبر خادم MCP الخاص بـ Tableau مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.tableau.prompt.salesRegion":
    "أي منطقة حققت أعلى مبيعات في الربع الماضي في مصدر بيانات Superstore؟",
  "marketplace.plugin.tableau.prompt.findDashboard": "ابحث عن لوحات المعلومات الخاصة بإلغاء العملاء وأخبرني من يملكها.",
  "marketplace.plugin.tableau.prompt.metricTrend": "كيف تغيّر مقياس المستخدمين النشطين أسبوعيًا خلال الشهر الماضي؟",
  "marketplace.plugin.tavily.tagline": "البحث في الويب للوكلاء",
  "marketplace.plugin.tavily.description":
    "يتيح Tavily للوكلاء البحث في الويب، واستخراج محتوى الصفحات، وزحف موقع أو رسم خريطته. يسجّل كل مستخدم الدخول إلى حساب Tavily الخاص به عبر المتصفح، وتستهلك عمليات البحث رصيد ذلك الحساب.",
  "marketplace.plugin.tavily.app":
    "البحث في الويب واستخراج الصفحات وزحف المواقع، عبر خادم MCP الخاص بـ Tavily مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.tavily.prompt.news":
    "ابحث عن أخبار هذا الأسبوع عن تنظيم الاتحاد الأوروبي للذكاء الاصطناعي ولخّصها مع المصادر.",
  "marketplace.plugin.tavily.prompt.extract": "استخرج جدول الأسعار من صفحة أسعار المورّد.",
  "marketplace.plugin.tavily.prompt.siteMap": "ارسم خريطة لموقع الوثائق واعرض الصفحات عن المصادقة.",
  "marketplace.plugin.tessie.tagline": "بيانات سيارات Tesla",
  "marketplace.plugin.tessie.description":
    "يتيح Tessie للوكلاء قراءة حالة سيارات Tesla الخاصة بالمستخدم، مثل البطارية والشحن والموقع وسجل القيادة، وإرسال أوامر للسيارة يسمح بها الحساب. يتصل كل مستخدم برمز وصول من حساب Tessie الخاص به. يمكن للرمز التحكم في السيارات، لذا أعطه فقط للوكلاء الذين تثق بهم.",
  "marketplace.plugin.tessie.app": "حالة السيارة وسجل القيادة وأوامر السيارة، عبر خادم MCP الخاص بـ Tessie برمز وصول.",
  "marketplace.plugin.tessie.prompt.battery": "ما مستوى بطارية سيارتي ومداها الآن؟",
  "marketplace.plugin.tessie.prompt.drives": "لخّص رحلاتي من الأسبوع الماضي مع المسافة والطاقة المستهلكة.",
  "marketplace.plugin.tessie.prompt.charging": "كم شحنت في المنزل هذا الشهر؟",
  "marketplace.plugin.tinyfish.tagline": "البحث في الويب وتصفحه",
  "marketplace.plugin.tinyfish.description":
    "يتيح TinyFish للوكلاء البحث في الويب وجلب الصفحات وتشغيل وكلاء متصفح يتنقلون بين المواقع ويستخرجون البيانات. يسجّل كل مستخدم الدخول إلى حساب TinyFish الخاص به عبر المتصفح، وتستهلك عمليات تشغيل المتصفح والوكلاء رصيد ذلك الحساب.",
  "marketplace.plugin.tinyfish.app":
    "البحث في الويب وجلب الصفحات ووكلاء المتصفح، عبر خادم MCP الخاص بـ TinyFish مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.tinyfish.prompt.comparePrices":
    "قارن الأسعار المعروضة لهذا الطراز من الحواسيب المحمولة في ثلاثة مواقع بيع بالتجزئة.",
  "marketplace.plugin.tinyfish.prompt.extractList": "اجمع أسماء الفعاليات القادمة وتواريخها من موقع هذا المؤتمر.",
  "marketplace.plugin.tinyfish.prompt.search": "ابحث عن مراجعات حديثة للمكاتب القابلة للوقوف ولخّصها.",
  "marketplace.plugin.tradingview.tagline": "بيانات السوق والتحليلات",
  "marketplace.plugin.tradingview.description":
    "يتيح TradingView للوكلاء قراءة بيانات السوق وتحليلات الرموز، مثل الأسعار والمؤشرات الفنية، بحساب TradingView المسجّل. لا ينفّذ صفقات.",
  "marketplace.plugin.tradingview.app":
    "بيانات السوق والتحليل الفني، عبر خادم MCP الخاص بـ TradingView مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.tradingview.prompt.symbolOverview": "أعطني نظرة عامة على حركة سعر AAPL خلال الشهر الماضي.",
  "marketplace.plugin.tradingview.prompt.indicators":
    "ماذا يُظهر مؤشر RSI والمتوسطات المتحركة لـ BTCUSD على الرسم اليومي؟",
  "marketplace.plugin.tradingview.prompt.compare": "قارن الأداء منذ بداية العام لمؤشري S&P 500 وNasdaq 100.",
  "marketplace.plugin.transcriptapi.tagline": "نصوص YouTube",
  "marketplace.plugin.transcriptapi.description":
    "يتيح TranscriptAPI للوكلاء الحصول على نصوص فيديوهات YouTube والبحث في فيديوهات YouTube وقنواته. يسجّل كل مستخدم الدخول إلى حساب TranscriptAPI الخاص به عبر المتصفح، وتستهلك الطلبات رصيد ذلك الحساب.",
  "marketplace.plugin.transcriptapi.app":
    "نصوص YouTube والبحث في الفيديوهات، عبر خادم MCP الخاص بـ TranscriptAPI مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.transcriptapi.prompt.summarizeVideo": "احصل على نص فيديو YouTube هذا ولخّص نقاطه الرئيسية.",
  "marketplace.plugin.transcriptapi.prompt.quotes":
    "ابحث عمّا يقوله المتحدث عن التسعير في هذه المحاضرة، مع الطوابع الزمنية.",
  "marketplace.plugin.transcriptapi.prompt.channelVideos": "اعرض أحدث فيديوهات هذه القناة ومواضيعها.",
  "marketplace.plugin.truthifi.tagline": "رؤى حسابات الاستثمار",
  "marketplace.plugin.truthifi.description":
    "يتيح Truthifi للوكلاء قراءة حسابات الاستثمار المرتبطة بالمستخدم والحيازات والرسوم والأداء. الوصول للقراءة فقط، ويسجّل كل مستخدم الدخول إلى حساب Truthifi الخاص به عبر المتصفح.",
  "marketplace.plugin.truthifi.app":
    "بيانات حسابات الاستثمار للقراءة فقط، عبر خادم MCP الخاص بـ Truthifi مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.truthifi.prompt.allocation": "ما توزيع أصولي الحالي عبر كل الحسابات؟",
  "marketplace.plugin.truthifi.prompt.fees": "أي صناديقي لديها أعلى الرسوم؟",
  "marketplace.plugin.truthifi.prompt.performance": "كيف كان أداء محفظتي هذا العام مقارنةً بالعام الماضي؟",
  "marketplace.plugin.turso.tagline": "قواعد بيانات Turso Cloud",
  "marketplace.plugin.turso.description":
    "يتيح Turso للوكلاء عرض قواعد البيانات في حساب Turso Cloud وإدارتها وتشغيل SQL عليها. يسجّل كل مستخدم الدخول إلى حساب Turso الخاص به عبر المتصفح.",
  "marketplace.plugin.turso.app":
    "إدارة قواعد البيانات واستعلامات SQL، عبر خادم MCP الخاص بـ Turso مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.turso.prompt.listDbs": "اعرض قواعد بيانات Turso الخاصة بي والمناطق التي تعمل فيها.",
  "marketplace.plugin.turso.prompt.schema": "اعرض مخطط الجداول في قاعدة بيانات التطبيق.",
  "marketplace.plugin.turso.prompt.query": "كم مستخدمًا سجّل خلال آخر سبعة أيام، من جدول المستخدمين؟",
  "marketplace.plugin.twilioDocs.tagline": "وثائق Twilio API",
  "marketplace.plugin.twilioDocs.description":
    "يتيح Twilio Docs للوكلاء البحث في وثائق Twilio وقراءة مخططات المعاملات الكاملة لعمليات Twilio API، مثل Messaging وVoice وVerify. لا يحتاج إلى حساب ولا إلى مفتاح.",
  "marketplace.plugin.twilioDocs.app":
    "البحث في وثائق Twilio ومخططات API، عبر خادم MCP الخاص بـ Twilio دون تسجيل دخول.",
  "marketplace.plugin.twilioDocs.prompt.sendSms":
    "ما المعاملات التي يحتاج إليها Twilio API لإرسال رسالة SMS مع استدعاء حالة؟",
  "marketplace.plugin.twilioDocs.prompt.verify": "كيف أبدأ التحقق من رقم هاتف وأفحصه باستخدام Twilio Verify؟",
  "marketplace.plugin.twilioDocs.prompt.a2p": "ما الذي أحتاج إلى تسجيله لمراسلة A2P 10DLC في الولايات المتحدة؟",
  "marketplace.plugin.typeform.tagline": "النماذج والردود",
  "marketplace.plugin.typeform.description":
    "يتيح Typeform للوكلاء إنشاء النماذج وتعديلها، وقراءة ردود النماذج وتحليلها في الحساب المسجّل. يسجّل كل مستخدم الدخول إلى حساب Typeform الخاص به عبر المتصفح.",
  "marketplace.plugin.typeform.app":
    "إنشاء النماذج وتحليل الردود، عبر خادم MCP الخاص بـ Typeform مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.typeform.prompt.summarizeResponses": "لخّص الردود على نموذج ملاحظات العملاء من هذا الشهر.",
  "marketplace.plugin.typeform.prompt.draftForm": "اكتب مسودة نموذج تسجيل في فعالية من خمسة أسئلة.",
  "marketplace.plugin.typeform.prompt.lowScores": "من أعطى درجة أقل من 6، وماذا قالوا؟",
  "marketplace.plugin.typefully.tagline": "مسودات المنشورات الاجتماعية",
  "marketplace.plugin.typefully.description":
    "يتيح Typefully للوكلاء كتابة المسودات وتعديلها، وإدارة قائمة النشر، وجدولة المنشورات للحسابات الاجتماعية الخاصة بالمستخدم المسجّل. يسجّل كل مستخدم الدخول إلى حساب Typefully الخاص به عبر المتصفح.",
  "marketplace.plugin.typefully.app":
    "كتابة المسودات وإدارة قائمة الانتظار والجدولة، عبر خادم MCP الخاص بـ Typefully مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.typefully.prompt.threadDraft":
    "اكتب مسودة سلسلة منشورات عمّا أطلقناه هذا الأسبوع من ملاحظات الإصدار هذه.",
  "marketplace.plugin.typefully.prompt.queue": "ما المنشورات في قائمة الانتظار لدي خلال الأيام السبعة القادمة؟",
  "marketplace.plugin.typefully.prompt.rewrite": "أعد كتابة أحدث مسودة لي لتكون أقصر وأوضح.",
  "marketplace.plugin.ubersuggest.tagline": "بحث الكلمات المفتاحية لـ SEO",
  "marketplace.plugin.ubersuggest.description":
    "يتيح Ubersuggest للوكلاء قراءة أفكار الكلمات المفتاحية وحجم البحث وزيارات النطاقات والروابط الخلفية وبيانات تدقيق الموقع. الوصول للقراءة فقط، ويسجّل كل مستخدم الدخول إلى حساب Ubersuggest الخاص به عبر المتصفح.",
  "marketplace.plugin.ubersuggest.app":
    "بيانات الكلمات المفتاحية والزيارات والروابط الخلفية وتدقيق الموقع، عبر خادم MCP الخاص بـ NP Digital مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.ubersuggest.prompt.keywords":
    "ابحث عن أفكار كلمات مفتاحية لبرامج إدارة المشاريع مع حجم البحث لكل منها.",
  "marketplace.plugin.ubersuggest.prompt.competitor": "ما أهم صفحات نطاق منافس بحسب الزيارات المقدّرة؟",
  "marketplace.plugin.ubersuggest.prompt.backlinks": "لخّص الروابط الخلفية لموقعي وأقوى النطاقات المحيلة.",
  "marketplace.plugin.upwork.tagline": "الوظائف الحرة والمواهب",
  "marketplace.plugin.upwork.description":
    "يتيح Upwork للوكلاء البحث عن الوظائف والمستقلين، وصياغة إعلانات الوظائف، ومراجعة العروض والعقود في حساب Upwork المسجّل. يسجّل كل مستخدم الدخول إلى حساب Upwork الخاص به عبر المتصفح.",
  "marketplace.plugin.upwork.app":
    "البحث عن الوظائف والمواهب ومسودات إعلانات الوظائف ومراجعة العروض، عبر خادم MCP الخاص بـ Upwork مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.upwork.prompt.findTalent":
    "ابحث عن مطوري React مستقلين بتقييمات قوية وبأجر أقل من 80 دولارًا في الساعة.",
  "marketplace.plugin.upwork.prompt.draftJob": "اكتب مسودة إعلان وظيفة لمشروع تصميم شعار مدته أسبوعان.",
  "marketplace.plugin.upwork.prompt.proposals": "لخّص العروض على وظيفة إدخال البيانات الخاصة بي ورتّبها.",
  "marketplace.plugin.videogen.tagline": "إنشاء الفيديو بالذكاء الاصطناعي",
  "marketplace.plugin.videogen.description":
    "يتيح VideoGen للوكلاء إنشاء مقاطع الفيديو والصور والتعليقات الصوتية والموسيقى من نص أو طلب في حساب VideoGen المسجّل. يسجّل كل مستخدم الدخول إلى حساب VideoGen الخاص به عبر المتصفح.",
  "marketplace.plugin.videogen.app":
    "توليد الفيديو والصور والتعليقات الصوتية، عبر خادم MCP الخاص بـ VideoGen مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.videogen.prompt.explainer": "اصنع فيديو توضيحيًا مدته 60 ثانية من وصف المنتج هذا.",
  "marketplace.plugin.videogen.prompt.voiceover": "أنشئ تعليقًا صوتيًا لهذا النص بصوت هادئ وواضح.",
  "marketplace.plugin.videogen.prompt.socialClip":
    "حوّل تدوينة المدونة هذه إلى فيديو عمودي قصير لوسائل التواصل الاجتماعي.",
  "marketplace.plugin.vidiq.tagline": "أبحاث YouTube وتحليلاته",
  "marketplace.plugin.vidiq.description":
    "يتيح vidIQ للوكلاء قراءة إحصاءات قنوات YouTube وفيديوهاته وبيانات الكلمات المفتاحية والاتجاهات. الوصول للقراءة فقط، ويسجّل كل مستخدم الدخول إلى حساب vidIQ الخاص به عبر المتصفح.",
  "marketplace.plugin.vidiq.app":
    "تحليلات قنوات YouTube وبحث الكلمات المفتاحية، عبر خادم MCP الخاص بـ vidIQ مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.vidiq.prompt.topVideos": "أي من فيديوهاتي حصل على أكبر عدد من المشاهدات خلال آخر 90 يومًا؟",
  "marketplace.plugin.vidiq.prompt.keywords":
    "ابحث عن أفكار كلمات مفتاحية لفيديو عن الإسبريسو المنزلي مع مستوى المنافسة.",
  "marketplace.plugin.vidiq.prompt.competitors": "قارن نمو قناتي بقناتين مشابهتين.",
  "marketplace.plugin.webflow.tagline": "المواقع ومحتوى CMS",
  "marketplace.plugin.webflow.description":
    "يتيح Webflow للوكلاء قراءة المواقع والصفحات ومجموعات CMS وتحديثها في مساحات عمل Webflow التي يأذن بها المستخدم المسجّل. يسجّل كل مستخدم الدخول إلى حساب Webflow الخاص به عبر المتصفح.",
  "marketplace.plugin.webflow.app":
    "إدارة المواقع والصفحات وCMS، عبر خادم MCP الخاص بـ Webflow مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.webflow.prompt.cmsItems": "اعرض العناصر المسودة في مجموعة المدونة ومتى عُدّلت آخر مرة.",
  "marketplace.plugin.webflow.prompt.seoCheck": "ما الصفحات في موقعي التي ليس لها وصف meta؟",
  "marketplace.plugin.webflow.prompt.draftPost": "أنشئ مسودة مقالة مدونة في CMS من هذه الملاحظات.",
  "marketplace.plugin.wellnessproject.tagline": "بيانات اللياقة والصحة",
  "marketplace.plugin.wellnessproject.description":
    "يتيح Wellness Project للوكلاء قراءة التمارين والتغذية والنوم ومقاييس الجسم وبيانات الأجهزة القابلة للارتداء وتسجيلها في الحساب المسجّل. يسجّل كل مستخدم الدخول إلى حساب Wellness Project الخاص به عبر المتصفح.",
  "marketplace.plugin.wellnessproject.app":
    "بيانات التمارين والتغذية والنوم والأجهزة القابلة للارتداء، عبر خادم MCP الخاص بـ Wellness Project مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.wellnessproject.prompt.trainingWeek": "لخّص حجم تدريبي هذا الأسبوع مقارنةً بالأسبوع الماضي.",
  "marketplace.plugin.wellnessproject.prompt.sleepTrend": "كيف تغيّر نومي خلال الشهر الماضي؟",
  "marketplace.plugin.wellnessproject.prompt.logWorkout": "سجّل تمرين اليوم: 5 مجموعات من 5 تمارين سكوات بوزن 100 كغ.",
  "marketplace.plugin.whop.tagline": "المنتجات الرقمية والعضويات",
  "marketplace.plugin.whop.description":
    "يتيح Whop للوكلاء قراءة البيانات الحية في حساب Whop المسجّل وتغييرها، مثل المنتجات والعضويات والمدفوعات، والبحث في وثائق مطوّري Whop. يسجّل كل مستخدم الدخول إلى حساب Whop الخاص به عبر المتصفح.",
  "marketplace.plugin.whop.app":
    "بيانات Whop الحية والبحث في الوثائق، عبر خادم MCP الخاص بـ Whop مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.whop.prompt.members": "كم عدد العضويات النشطة لكل منتج من منتجاتي؟",
  "marketplace.plugin.whop.prompt.revenue": "لخّص مدفوعات آخر 30 يومًا بحسب المنتج.",
  "marketplace.plugin.whop.prompt.apiDocs": "كيف أتحقق من webhook في Whop داخل تطبيقي؟ راجع الوثائق.",
  "marketplace.plugin.windsor.tagline": "بيانات التسويق من مصادر متعددة",
  "marketplace.plugin.windsor.description":
    "يتيح Windsor.ai للوكلاء الاستعلام عن بيانات التسويق والتحليلات من المصادر المرتبطة بحساب Windsor.ai الخاص بالمستخدم، مثل Google Ads وMeta Ads وGA4 وHubSpot. يسجّل كل مستخدم الدخول إلى حساب Windsor.ai الخاص به عبر المتصفح.",
  "marketplace.plugin.windsor.app":
    "استعلامات بيانات التسويق والتحليلات، عبر خادم MCP الخاص بـ Windsor.ai مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.windsor.prompt.adSpend":
    "قارن الإنفاق الإعلاني والتحويلات بين Google Ads وMeta Ads في الشهر الماضي.",
  "marketplace.plugin.windsor.prompt.campaigns": "ما الحملات الأعلى تكلفة للاكتساب هذا الربع؟",
  "marketplace.plugin.windsor.prompt.traffic": "لخّص جلسات GA4 بحسب القناة خلال آخر 30 يومًا.",
  "marketplace.plugin.withings.tagline": "القياسات الصحية",
  "marketplace.plugin.withings.description":
    "يتيح Withings للوكلاء قراءة بيانات وزن المستخدم وتركيب جسمه وضغط دمه ونومه ونشاطه، وتسجيل القياسات بعد موافقة المستخدم. يحتاج إلى عضوية Withings+ نشطة، ويسجّل كل مستخدم الدخول إلى حساب Withings الخاص به عبر المتصفح.",
  "marketplace.plugin.withings.app":
    "بيانات الوزن وضغط الدم والنوم والنشاط، عبر خادم MCP الخاص بـ Withings مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.withings.prompt.weightTrend": "كيف تغيّر وزني خلال الأشهر الثلاثة الماضية؟",
  "marketplace.plugin.withings.prompt.bloodPressure": "لخّص قراءات ضغط دمي من الشهر الماضي لطبيبي.",
  "marketplace.plugin.withings.prompt.sleepSteps": "هل نمت أفضل في الأيام التي مشيت فيها أكثر من 8000 خطوة؟",
  "marketplace.plugin.wix.tagline": "مواقع Wix ووثائق المطورين",
  "marketplace.plugin.wix.description":
    "يتيح Wix للوكلاء البحث في وثائق مطوّري Wix، وعرض المواقع في الحساب المسجّل، واستدعاء واجهات Wix API على موقع محدد. يسجّل كل مستخدم الدخول إلى حساب Wix الخاص به عبر المتصفح.",
  "marketplace.plugin.wix.app":
    "البحث في وثائق Wix والبحث عن المواقع واستدعاءات API للموقع، عبر خادم MCP الخاص بـ Wix مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.wix.prompt.listSites": "اعرض المواقع في حساب Wix الخاص بي ومتى نُشر كل منها آخر مرة.",
  "marketplace.plugin.wix.prompt.apiDocs": "كيف أستعلم عن منتجات المتجر باستخدام Wix REST API؟ اعرض مثال طلب.",
  "marketplace.plugin.wix.prompt.bookings": "ما خدمات Bookings التي يقدمها موقعي، وكم تكلفة كل منها؟",
  "marketplace.plugin.wordpress.tagline": "مواقع WordPress.com ومنشوراتها",
  "marketplace.plugin.wordpress.description":
    "يتيح WordPress.com للوكلاء قراءة المنشورات والصفحات والتعليقات وإعدادات الموقع، وصياغة المحتوى على مواقع الحساب المسجّل. يسجّل كل مستخدم الدخول إلى حساب WordPress.com الخاص به عبر المتصفح ويختار وصولًا كاملًا أو للقراءة فقط.",
  "marketplace.plugin.wordpress.app":
    "الوصول إلى المواقع والمنشورات والتعليقات، عبر خادم MCP الخاص بـ WordPress.com مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.wordpress.prompt.recentPosts": "اعرض أحدث عشرة منشورات لي وحالة نشر كل منها.",
  "marketplace.plugin.wordpress.prompt.comments": "ما التعليقات على موقعي التي تنتظر الإشراف؟",
  "marketplace.plugin.wordpress.prompt.draftPost": "اكتب مسودة منشور عن ساعات عملنا في الربيع، لكن لا تنشره.",
  "marketplace.plugin.workable.tagline": "مسار التوظيف والموارد البشرية",
  "marketplace.plugin.workable.description":
    "يتيح Workable للوكلاء البحث عن الوظائف والمرشحين ومراحل المسار، وقراءة سجلات الموظفين والإجازات في الحساب المسجّل. تحدد أذونات Workable الخاصة بالمستخدم المسجّل ما يستطيع الوكيل رؤيته وفعله.",
  "marketplace.plugin.workable.app":
    "الوصول إلى الوظائف والمرشحين وسجلات الموارد البشرية، عبر خادم MCP الخاص بـ Workable مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.workable.prompt.openJobs": "اعرض وظائفنا المفتوحة وعدد المرشحين في كل مرحلة.",
  "marketplace.plugin.workable.prompt.candidateSummary": "لخّص المرشحين في مرحلة المقابلة لوظيفة مهندس الخلفية.",
  "marketplace.plugin.workable.prompt.timeOff": "من في الفريق في إجازة الأسبوع القادم؟",
  "marketplace.plugin.workos.tagline": "إدارة المصادقة وSSO",
  "marketplace.plugin.workos.description":
    "يتيح WorkOS للوكلاء إدارة المؤسسات والمستخدمين واتصالات SSO والأدلة، ومراجعة نشاط تسجيل الدخول الأخير في مساحة عمل WorkOS المسجّلة. يعمل الوكيل بدور المستخدم نفسه في لوحة التحكم ويستخدم بيئة الاختبار افتراضيًا.",
  "marketplace.plugin.workos.app":
    "إدارة المؤسسات والمستخدمين وSSO والأدلة، عبر خادم MCP الخاص بـ WorkOS مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.workos.prompt.draftSso": "ما اتصالات SSO التي ما زالت مسودة، ولأي مؤسسات؟",
  "marketplace.plugin.workos.prompt.directorySync": "ما الأدلة التي لم تتزامن خلال الأسبوع الماضي؟",
  "marketplace.plugin.workos.prompt.signInActivity": "اعرض محاولات تسجيل الدخول المشبوهة خلال آخر 24 ساعة.",
  "marketplace.plugin.wpvibe.tagline": "إدارة WordPress المستضاف ذاتيًا",
  "marketplace.plugin.wpvibe.description":
    "يتيح WPVibe للوكلاء قراءة المنشورات والوسائط وحقول SEO وبيانات WooCommerce وملفات القالب وتعديلها على موقع WordPress مستضاف ذاتيًا يشغّل إضافة WPVibe. يسجّل كل مستخدم الدخول إلى حساب WPVibe الخاص به عبر المتصفح ويأذن لموقعه.",
  "marketplace.plugin.wpvibe.app":
    "الوصول إلى محتوى WordPress والوسائط والمتجر، عبر خادم MCP الخاص بـ WPVibe مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.wpvibe.prompt.seoAudit": "ما المنشورات المنشورة التي ليس لها وصف meta؟",
  "marketplace.plugin.wpvibe.prompt.draftPage": "اكتب مسودة صفحة «من نحن» من هذه الملاحظات واحفظها كمسودة.",
  "marketplace.plugin.wpvibe.prompt.lowStock": "اعرض منتجات WooCommerce التي يقل مخزونها عن خمس قطع.",
  "marketplace.plugin.ynab.tagline": "مراجعة الميزانية والإنفاق",
  "marketplace.plugin.ynab.description":
    "يتيح YNAB للوكلاء قراءة الميزانيات والفئات والحسابات والمعاملات في الحساب المسجّل، ليجيبوا عن الأسئلة حول الإنفاق والخطط. يسجّل كل مستخدم الدخول إلى حساب YNAB الخاص به عبر المتصفح.",
  "marketplace.plugin.ynab.app":
    "البحث عن الميزانيات والفئات والمعاملات، عبر خادم MCP الخاص بـ YNAB مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.ynab.prompt.overspent": "ما الفئات التي تجاوزت ميزانيتها هذا الشهر؟",
  "marketplace.plugin.ynab.prompt.dining": "كم أنفقت على تناول الطعام خارج المنزل في كل شهر من الأشهر الثلاثة الماضية؟",
  "marketplace.plugin.ynab.prompt.uncategorized": "اعرض معاملات آخر أسبوعين التي ليس لها فئة.",
  "marketplace.plugin.you.tagline": "البحث في الويب والأبحاث",
  "marketplace.plugin.you.description":
    "يتيح You.com للوكلاء البحث في الويب وقراءة محتوى الصفحات وإجراء أبحاث متعددة الخطوات مع مصادر موثقة. يسجّل كل مستخدم الدخول إلى حساب You.com الخاص به عبر المتصفح.",
  "marketplace.plugin.you.app":
    "البحث في الويب ومحتوى الصفحات والأبحاث، عبر خادم MCP الخاص بـ You.com مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.you.prompt.news":
    "ما الذي تغيّر في تنظيم الاتحاد الأوروبي للذكاء الاصطناعي هذا الشهر؟ اذكر المصادر.",
  "marketplace.plugin.you.prompt.compare": "قارن الأسعار الحالية لأكبر ثلاثة مزوّدين لـ Postgres المُدار.",
  "marketplace.plugin.you.prompt.readPage": "اقرأ هذه المقالة ولخّص أهم ادعاءاتها.",
  "marketplace.plugin.zapier.tagline": "إجراءات عبر التطبيقات المتصلة",
  "marketplace.plugin.zapier.description":
    "يتيح Zapier للوكلاء تشغيل إجراءات في التطبيقات التي ربطها المستخدم المسجّل في Zapier، مثل البحث عن صف في جدول بيانات أو صياغة بريد إلكتروني. يسجّل كل مستخدم الدخول إلى حساب Zapier الخاص به عبر المتصفح ويختار الإجراءات التي يستطيع الوكيل استخدامها.",
  "marketplace.plugin.zapier.app":
    "إجراءات في التطبيقات المتصلة، عبر خادم MCP الخاص بـ Zapier مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.zapier.prompt.listActions": "ما إجراءات Zapier التي تستطيع استخدامها لي الآن؟",
  "marketplace.plugin.zapier.prompt.findRow": "ابحث عن صف الطلب 1042 في جدول بيانات الطلبات لدي.",
  "marketplace.plugin.zapier.prompt.draftEmail":
    "اكتب مسودة رد في Gmail على أحدث رسالة من فريق التصميم، لكن لا ترسلها.",
  "marketplace.plugin.zoominfo.tagline": "بيانات شركات وجهات اتصال B2B",
  "marketplace.plugin.zoominfo.description":
    "يتيح ZoomInfo للوكلاء البحث عن الشركات وجهات الاتصال، وإثراء سجلات الحسابات، وإيجاد إشارات الشراء في بيانات ZoomInfo. يسجّل كل مستخدم الدخول إلى حساب ZoomInfo الخاص به عبر المتصفح، وتحدّ خطة الحساب وصلاحياته من البيانات المتاحة.",
  "marketplace.plugin.zoominfo.app":
    "البحث عن الشركات وجهات الاتصال وإثراؤها، عبر خادم MCP الخاص بـ ZoomInfo مع تسجيل الدخول عبر المتصفح.",
  "marketplace.plugin.zoominfo.prompt.companyProfile": "أعطني ملفًا تعريفيًا لـ Acme Robotics: الحجم والقطاع وآخر تمويل.",
  "marketplace.plugin.zoominfo.prompt.findContacts":
    "ابحث عن رؤساء تقنية المعلومات في شركات الخدمات اللوجستية في بولندا التي يعمل فيها أكثر من 500 موظف.",
  "marketplace.plugin.zoominfo.prompt.intent": "أي حسابات في قائمتي تُظهر اهتمامًا بأدوات مستودعات البيانات؟",
  "marketplace.plugin.figma.auth.desktopApp": "تطبيق Figma لسطح المكتب",
  "marketplace.plugin.render.hint.apiKey": "Render Account settings → API keys",
  "marketplace.plugin.posthog.hint.apiKey": "PostHog Project settings → Personal API keys",
  "marketplace.plugin.openpanel.hint.mcpToken":
    "OpenPanel Settings → API Clients: أنشئ عميل قراءة أو عميلًا جذريًا وانسخ رمز MCP الخاص به.",
  "marketplace.plugin.airtable.hint.apiKey": "Airtable account page → API",
  "marketplace.plugin.firecrawl.hint.apiKey": "Firecrawl dashboard → API keys",
  "marketplace.plugin.braveSearch.hint.apiKey": "Brave Search API dashboard → API keys",
  "marketplace.plugin.resend.hint.apiKey": "Resend dashboard → API keys",
  "marketplace.plugin.postiz.hint.apiKey": "Postiz Settings › Developers › Your API key",
  "marketplace.plugin.coinmarketcap.hint.apiKey": "في CoinMarketCap، افتح API > Dashboard > API Keys وانسخ مفتاحك.",
  "marketplace.plugin.hevy.hint.apiKey": "على hevy.com، افتح Settings > Developer وأنشئ مفتاح API. يحتاج إلى Hevy Pro.",
  "marketplace.plugin.highlevel.hint.token":
    "في حسابك الفرعي في HighLevel، افتح Settings > Private Integrations وأنشئ رمزًا.",
  "marketplace.plugin.highlevel.hint.locationId":
    "في حسابك الفرعي في HighLevel، افتح Settings > Business Profile وانسخ Location ID.",
  "marketplace.plugin.hubspot.hint.serviceKey":
    "في HubSpot، افتح Development > Keys > Service keys، وأنشئ مفتاحًا بنطاقات CRM التي تحتاج إليها، وانسخه. يعمل أيضًا رمز وصول تطبيق خاص.",
  "marketplace.plugin.tessie.hint.accessToken": "في Tessie، افتح Settings > Developer وأنشئ رمز وصول.",
  "marketplace.auth.apiKey": "مفتاح API",
  "marketplace.auth.personalApiKey": "مفتاح API شخصي",
  "marketplace.auth.createKey": "إنشاء مفتاح",
  "marketplace.auth.mcpToken": "رمز MCP",
  "marketplace.auth.getToken": "الحصول على رمز",
  "marketplace.auth.privateIntegrationToken": "رمز Private Integration",
  "marketplace.auth.createToken": "إنشاء رمز",
  "marketplace.auth.locationId": "معرّف الموقع",
  "marketplace.auth.serviceKey": "مفتاح الخدمة",
  "marketplace.auth.accessToken": "رمز الوصول",

  "marketplace.skill.doc": "SKILL.md",
  "marketplace.try.in": "التجربة في {name}",

  "marketplace.skills.yours": "مهاراتك",
  "marketplace.skills.seeAll": "عرض الكل",
  "marketplace.skills.seeAllName": "عرض الكل: {name}",
  "marketplace.skills.none": "لا يملك أي وكيل مهارة بعد.",
  "marketplace.skills.noneHint": "تعلّم المهارة الوكيل مهمة واحدة. أضف واحدة أدناه، أو أنشئ مهارتك.",
  "marketplace.skills.sourceLabel": "المصدر",
  "marketplace.skills.source.all": "الكل",
  "marketplace.skills.source.verified": "موثّقة",
  "marketplace.skills.source.public": "عامة",
  "marketplace.skills.source.verifiedLong": "موثّقة من OpenBot",
  "marketplace.skills.source.publicLong": "تمت مراجعتها من OpenBot",
  "marketplace.skills.sortLabel": "الترتيب",
  "marketplace.skills.sortName": "الترتيب: {name}",
  "marketplace.skills.sort.installs": "الأكثر استخدامًا",
  "marketplace.skills.sort.updated": "المحدّثة مؤخرًا",
  "marketplace.skills.sort.name": "الاسم",
  "marketplace.skills.featured": "مميّزة",
  "marketplace.skills.all": "كل المهارات",
  "marketplace.skills.count": {
    zero: "لا مهارات",
    one: "مهارة واحدة",
    two: "مهارتان",
    few: "{count} مهارات",
    many: "{count} مهارة",
    other: "{count} مهارة",
  },
  "marketplace.skills.searchIn": "البحث في {name}",
  "marketplace.skills.missing": "هذه المهارة ليست في المتجر.",
  "marketplace.skills.state.off": "متوقفة",
  "marketplace.skills.state.repair": "تحتاج إلى إصلاح",
  "marketplace.skills.state.update": "يتوفر تحديث",
  "marketplace.skills.state.modified": "غيّرتها أنت",
  "marketplace.skills.stateOn": "{state} على {agents}",
  "marketplace.skills.version": "الإصدار {version}",
  "marketplace.skills.origin.local": "أُنشئت على هذا الحاسوب",
  "marketplace.skills.origin.workspace": "في مجلد هذا الوكيل",
  "marketplace.skills.origin.marketplace": "من المتجر · الإصدار {version}",
  "marketplace.skills.origin.github": "من GitHub · {repository}",
  "marketplace.skills.github.search": "ابحث أو الصق رابط GitHub",
  "marketplace.skills.github.reading": "جارٍ البحث عن مهارات في المستودع",
  "marketplace.skills.github.trust": "لم يراجع OpenBot المهارات من GitHub. اقرأ المهارة قبل إضافتها.",
  "marketplace.skills.github.source": "GitHub · {repository} عند {commit}",
  "marketplace.skills.github.open": "GitHub",
  "marketplace.skills.github.openName": "فتح {repository} على GitHub",
  "marketplace.skills.status.notAdded": "غير مضافة",
  "marketplace.skills.status.on": "على {agents}",
  "marketplace.skills.agentCount": {
    zero: "لا وكلاء",
    one: "وكيل واحد",
    two: "وكيلان",
    few: "{count} وكلاء",
    many: "{count} وكيلًا",
    other: "{count} وكيل",
  },
  "marketplace.skills.allAgents": "كل الوكلاء",
  "marketplace.skills.agentsTitle": "الوكلاء · {total}",
  "marketplace.skills.agents.search": "البحث في الوكلاء",
  "marketplace.skills.agents.searchName": "البحث في الوكلاء الذين لديهم {name}",
  "marketplace.skills.agents.noMatch": "لا يوجد وكيل يطابق «{query}».",
  "marketplace.skills.agents.removeAll": "إزالة الكل",
  "marketplace.skills.agents.removeAllName": {
    zero: "إزالة {name} من لا وكلاء",
    one: "إزالة {name} من وكيل واحد",
    two: "إزالة {name} من الوكيلين",
    few: "إزالة {name} من كل الوكلاء الـ {count}",
    many: "إزالة {name} من كل الوكلاء الـ {count}",
    other: "إزالة {name} من كل الوكلاء الـ {count}",
  },
  "marketplace.skills.agent.toggle": "{name} لـ {agent}",
  "marketplace.skills.agent.remove": "إزالة",
  "marketplace.skills.agent.removeName": "إزالة {name} من {agent}",
  "marketplace.skills.add": "إضافة",
  "marketplace.skills.addName": "إضافة {name} إلى الوكلاء",
  "marketplace.skills.addToAgents": "إضافة إلى الوكلاء",
  "marketplace.skills.onOf": "على {have} من {total}",
  "marketplace.skills.chooseAgents": "{name} موجودة على {agents}. اختر الوكلاء",
  "marketplace.skills.dialog.list": "الوكلاء الذين لديهم {name}",
  "marketplace.skills.dialog.search": {
    zero: "البحث في لا وكلاء",
    one: "البحث في وكيل واحد",
    two: "البحث في وكيلين",
    few: "البحث في {count} وكلاء",
    many: "البحث في {count} وكيلًا",
    other: "البحث في {count} وكيل",
  },
  "marketplace.skills.dialog.all": {
    zero: "لا وكلاء",
    one: "الوكيل الوحيد",
    two: "الوكيلان كلاهما",
    few: "كل الوكلاء الـ {count}",
    many: "كل الوكلاء الـ {count}",
    other: "كل الوكلاء الـ {count}",
  },
  "marketplace.skills.dialog.allMatches": {
    zero: "لا نتائج مطابقة",
    one: "النتيجة المطابقة الوحيدة",
    two: "النتيجتان المطابقتان كلتاهما",
    few: "كل النتائج المطابقة الـ {count}",
    many: "كل النتائج المطابقة الـ {count}",
    other: "كل النتائج المطابقة الـ {count}",
  },
  "marketplace.skills.dialog.checked": "{checked} من {total}",
  "marketplace.skills.dialog.save": "حفظ",
  "marketplace.skills.dialog.saveBoth": "حفظ: إضافة {added}، إزالة {removed}",
  "marketplace.skills.dialog.addTo": "إضافة إلى {agents}",
  "marketplace.skills.dialog.removeFrom": "إزالة من {agents}",
  "marketplace.skills.dialog.full": "تم بلوغ حد المهارات",
  "marketplace.skills.dialog.unread": "لم تُقرأ المهارات",
  "marketplace.skills.local.gone": "لا يملك أي وكيل هذه المهارة الآن.",
  "marketplace.skills.library.deleteTitle": "الحذف من المكتبة",
  "marketplace.skills.library.deleteDescription":
    "يحذف هذه المهارة من مكتبة المهارات. ويفقدها أيضًا الوكلاء الذين يملكونها.",
  "marketplace.skills.library.confirmTitle": "حذف «{name}»؟",
  "marketplace.skills.library.confirmDescription": "يحذف هذا المهارة من مكتبة المهارات. لا يمكن التراجع عن ذلك.",
  "marketplace.skills.library.confirm": "حذف المهارة",
  "marketplace.skills.library.removedFrom": {
    zero: "لن تُزال من أي وكيل",
    one: "ستُزال من وكيل واحد",
    two: "ستُزال من وكيلين",
    few: "ستُزال من {count} وكلاء",
    many: "ستُزال من {count} وكيلًا",
    other: "ستُزال من {count} وكيل",
  },
  "marketplace.skills.library.unused": "ليست لدى أي وكيل",
  "marketplace.skills.library.selectAll": "تحديد الكل",
  "marketplace.skills.library.deleteCount": {
    zero: "حذف {count}",
    one: "حذف {count}",
    two: "حذف {count}",
    few: "حذف {count}",
    many: "حذف {count}",
    other: "حذف {count}",
  },
  "marketplace.skills.library.select": "تحديد {name}",
  "marketplace.skills.library.toDelete": "المهارات المراد حذفها",
  "marketplace.skills.library.confirmManyTitle": {
    zero: "حذف {count} مهارة؟",
    one: "حذف مهارة واحدة؟",
    two: "حذف مهارتين؟",
    few: "حذف {count} مهارات؟",
    many: "حذف {count} مهارة؟",
    other: "حذف {count} مهارة؟",
  },
  "marketplace.skills.library.confirmManyDescription":
    "لا يملك أي وكيل هذه المهارات. يحذفها هذا من مكتبة المهارات. لا يمكن التراجع عن ذلك.",
  "marketplace.skills.library.confirmMany": {
    zero: "حذف {count} مهارة",
    one: "حذف مهارة واحدة",
    two: "حذف مهارتين",
    few: "حذف {count} مهارات",
    many: "حذف {count} مهارة",
    other: "حذف {count} مهارة",
  },

  "marketplace.notice.agentAdded": "أُضيف {name}.",
  "marketplace.notice.agentUpdated": "حُدّث {name}.",
  "marketplace.notice.appConnected": "تم ربط {name}.",
  "marketplace.notice.appDisconnected": "تم فصل {name}.",
  "marketplace.notice.serverRemoved": "أُزيل {name}.",
  "marketplace.notice.skillInstalled": {
    zero: "لم تُثبَّت {name} على أي وكيل.",
    one: "ثُبّتت {name} على وكيل واحد.",
    two: "ثُبّتت {name} على وكيلين.",
    few: "ثُبّتت {name} على {count} وكلاء.",
    many: "ثُبّتت {name} على {count} وكيلًا.",
    other: "ثُبّتت {name} على {count} وكيل.",
  },
  "marketplace.notice.skillRemoved": {
    zero: "لم تُزل {name} من أي وكيل.",
    one: "أُزيلت {name} من وكيل واحد.",
    two: "أُزيلت {name} من وكيلين.",
    few: "أُزيلت {name} من {count} وكلاء.",
    many: "أُزيلت {name} من {count} وكيلًا.",
    other: "أُزيلت {name} من {count} وكيل.",
  },
  "marketplace.error.skillPartial": "لم تتغير {name} على هؤلاء الوكلاء: {agents}. {reason}",

  "marketplace.error.openLink": "تعذّر فتح الرابط.",
  "marketplace.error.copyLink": "تعذّر نسخ الرابط.",
  "marketplace.error.connectNoServer": "اختر خادمًا محليًا لربط هذا التطبيق.",
  "marketplace.error.installNoServer": "اختر خادمًا محليًا لتثبيت إضافة.",
  "marketplace.error.installNoAgent": "اختر وكيلًا لتثبيت مهارات هذه الإضافة.",
  "marketplace.error.installLocalOnHost":
    "ثبّت {name} على الحاسوب الذي يشغّل هؤلاء الوكلاء: يشغّل تطبيقه خادمه على ذلك الحاسوب.",
  "marketplace.error.installOnHost":
    "ثبّت {name} على الحاسوب الذي يشغّل هؤلاء الوكلاء: يحتاج تطبيقه إلى تسجيل الدخول في المتصفح.",
  "marketplace.error.appInvalid": "لا يمكن إضافة {name}: {reason}",
  "marketplace.error.appNotConnected": "تعذّر توصيل {name}: {reason}",
  "marketplace.error.uninstallNoServer": "اختر خادمًا محليًا لإلغاء تثبيت إضافة.",
  "marketplace.error.uninstallPartial": "تعذّرت إزالة بعض أجزاء {name}. {failures}",
  "marketplace.error.actionFailed": "تعذّر إكمال إجراء المتجر. أعد المحاولة.",
  "marketplace.thisAgent": "هذا الوكيل",
} as const satisfies PartialTranslation<typeof source>;
