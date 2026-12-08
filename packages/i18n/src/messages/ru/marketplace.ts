import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/marketplace";

export const messages = {
  "marketplace.category.coding": "Программирование",
  "marketplace.category.design": "Дизайн",
  "marketplace.category.dataAnalytics": "Данные и аналитика",
  "marketplace.category.documents": "Документы",
  "marketplace.category.productivity": "Продуктивность",
  "marketplace.category.research": "Исследования",
  "marketplace.category.automation": "Автоматизация",
  "marketplace.category.other": "Другое",
  "marketplace.loadFailed": "Не удалось загрузить каталог.",
  "marketplace.loading.skills": "Загрузка навыков",
  "marketplace.loading.agents": "Загрузка агентов",
  "marketplace.noMatch.skills": "Навыков по этому запросу не найдено.",
  "marketplace.noMatch.agents": "Агентов по этому запросу не найдено.",
  "marketplace.loadMore": "Загрузить ещё",
  "marketplace.version": "Версия {version}",

  "marketplace.title": "Каталог",
  "marketplace.kinds": "Типы содержимого каталога",
  "marketplace.tab.agents": "Агенты",
  "marketplace.tab.skills": "Навыки",
  "marketplace.description.apps": "Подключите инструменты и сервисы, с которыми работают ваши агенты.",
  "marketplace.description.agents": "Готовые агенты со своими инструкциями и навыками.",
  "marketplace.description.skills": "Инструкции, которые учат агента задаче или инструменту.",

  "marketplace.plugins.missing": "Этого плагина нет в каталоге OpenBot.",

  "marketplace.agents.loadingDetail": "Загрузка сведений об агенте…",
  "marketplace.agents.skills": "Навыки",
  "marketplace.agents.routines": "Регулярные задачи",
  "marketplace.agents.routineInactive": "Неактивна",
  "marketplace.agents.by": "автор: {name}",
  "marketplace.agents.routineCount": {
    one: "{count} регулярная задача",
    few: "{count} регулярные задачи",
    many: "{count} регулярных задач",
    other: "{count} регулярной задачи",
  },
  "marketplace.agents.yours": "Ваши агенты",
  "marketplace.agents.all": "Все агенты",
  "marketplace.agents.missing": "Этого агента нет в каталоге.",
  "marketplace.agents.trust.reviewed": "Создан другим пользователем OpenBot. OpenBot проверил его перед публикацией.",
  "marketplace.agents.trust.reviewedBeforeAdd":
    "Создан другим пользователем OpenBot. OpenBot проверил его перед публикацией. После добавления он может действовать от вашего имени.",
  "marketplace.agents.trust.pending": "Автор поделился им до проверки OpenBot.",
  "marketplace.agents.trust.pendingBeforeAdd":
    "Автор поделился им до проверки OpenBot. После добавления он может действовать от вашего имени.",
  "marketplace.agents.source.pending": "Ещё не проверен",

  "marketplace.skill.loading": "Загрузка навыка",
  "marketplace.try.readFailed": "OpenBot не удалось прочитать навыки этого агента. Повторите попытку.",
  "marketplace.try.enable": "Чтобы попробовать этот навык, включите его в настройках агента.",
  "marketplace.try.repair": "Чтобы попробовать этот навык, восстановите его в настройках агента.",
  "marketplace.try.update": "Чтобы попробовать эту версию, обновите навык.",
  "marketplace.try.composerUnavailable": "Поле ввода агента недоступно.",

  "marketplace.open": "Открыть: {name}",
  "marketplace.tab.apps": "Приложения",
  "marketplace.crumbs.label": "Расположение",
  "marketplace.search.label": "Поиск по каталогу",
  "marketplace.search.placeholder": "Поиск",
  "marketplace.installs": {
    one: "{installs} установка",
    few: "{installs} установки",
    many: "{installs} установок",
    other: "{installs} установки",
  },
  "marketplace.filter.clear": "Сбросить фильтры",
  "marketplace.noMatch.apps": "Приложений по этому запросу не найдено.",
  "marketplace.noMatch.filters": "Ничего не подходит под фильтры.",
  "marketplace.noMatch.showAgents": {
    one: "Показать {count} агента",
    few: "Показать {count} агента",
    many: "Показать {count} агентов",
    other: "Показать {count} агента",
  },
  "marketplace.noMatch.showApps": {
    one: "Показать {count} приложение",
    few: "Показать {count} приложения",
    many: "Показать {count} приложений",
    other: "Показать {count} приложения",
  },
  "marketplace.noMatch.showSkills": {
    one: "Показать {count} навык",
    few: "Показать {count} навыка",
    many: "Показать {count} навыков",
    other: "Показать {count} навыка",
  },
  "marketplace.empty.agents": "В каталоге пока нет агентов.",
  "marketplace.empty.apps": "В каталоге пока нет приложений.",
  "marketplace.empty.skills": "В каталоге пока нет навыков.",
  "marketplace.properties.creator": "Автор",
  "marketplace.properties.category": "Категория",
  "marketplace.properties.version": "Версия",
  "marketplace.properties.updated": "Обновлено",
  "marketplace.properties.installs": "Установки",

  "marketplace.agent.add": "Добавить",
  "marketplace.agent.addNamed": "Добавить: {name}",
  "marketplace.agent.addAgent": "Добавить агента",
  "marketplace.agent.added": "Добавлен",
  "marketplace.agent.updateAvailable": "Доступно обновление",
  "marketplace.agent.update": "Обновить",
  "marketplace.agent.openChat": "Открыть чат",

  "marketplace.app.connect": "Подключить",
  "marketplace.app.reconnect": "Переподключить",
  "marketplace.app.connectNamed": "Подключить: {name}",
  "marketplace.app.reconnectNamed": "Переподключить: {name}",
  "marketplace.app.connected": "Подключено",
  "marketplace.app.attention": "Требует внимания",
  "marketplace.app.partialTitle": "{name}: установка не завершена",
  "marketplace.app.partialDescription": "Часть приложений или навыков не установлена. «Переподключить» установит их.",
  "marketplace.app.pausedTitle": "{name} выключено",
  "marketplace.app.pausedDescription": "Агенты не получают инструменты {name}. «Переподключить» включит его.",
  "marketplace.app.notConnected": "Не подключено",
  "marketplace.app.paused": "Приостановлено",
  "marketplace.app.custom": "Сервер MCP",
  "marketplace.app.githubTagline": "Репозитории, задачи и пул-реквесты",
  "marketplace.app.onePasswordTagline": "Вход на сайты с общими учётными данными",
  "marketplace.app.slackTagline": "Упоминания и личные сообщения в Slack",
  "marketplace.app.discordTagline": "Упоминания и личные сообщения в Discord",
  "marketplace.app.telegramTagline": "Группы и личные чаты в Telegram",
  "marketplace.app.whatsappTagline": "Свой чат и разрешённые люди в WhatsApp",
  "marketplace.app.bitwardenTagline": "Вход на сайты с учётными данными из общей папки",
  "marketplace.app.protonPassTagline": "Вход на сайты с учётными данными из общего хранилища",
  "marketplace.xApp.title": "X",
  "marketplace.xApp.tagline": "Ответьте на пост в X с @openbot_, и агент сделает всю работу",
  "marketplace.xApp.description":
    "X добавляет на этот сервер одного агента, который тоже называется X. В X ответьте на любой пост и упомяните @openbot_ с тем, что нужно: кратко пересказать, перевести, набросать ответ, сохранить заметку или поставить напоминание. Расширение OpenBot для Chrome читает пост и отправляет его агенту X, а X публикует ваш ответ как обычно. Ответ ждёт в чате X в OpenBot. Агент X никогда не публикует посты, не ставит лайки, не подписывается и не отправляет сообщения в X.",
  "marketplace.xApp.developer": "OpenBot",
  "marketplace.xApp.notSetUp": "Не настроено",
  "marketplace.xApp.setUp": "Настроить",
  "marketplace.xApp.howTitle": "Как это работает",
  "marketplace.xApp.howReplyTitle": "Ответьте в X.",
  "marketplace.xApp.howReply":
    "Ответьте на любой пост и упомяните @openbot_ с тем, что нужно, например «@openbot_ перескажи кратко».",
  "marketplace.xApp.howSendTitle": "Расширение отправляет его.",
  "marketplace.xApp.howSend":
    "OpenBot для Chrome читает пост и посты над ним и отправляет их агенту X. X публикует ваш ответ как обычно.",
  "marketplace.xApp.howWorkTitle": "X делает работу.",
  "marketplace.xApp.howWork": "Ответ ждёт в чате X в OpenBot. В X ничего от OpenBot не появляется.",
  "marketplace.xApp.agentTitle": "Агент",
  "marketplace.xApp.agentDescription": "X отвечает на каждый пост, отправленный из X, в своём чате.",
  "marketplace.xApp.extensionTitle": "В Chrome",
  "marketplace.xApp.extensionDescription": "X работает только через расширение OpenBot для Chrome.",
  "marketplace.xApp.extensionName": "OpenBot для Chrome",
  "marketplace.xApp.extensionNote":
    "Откройте его боковую панель и войдите на этот сервер. Оно читает пост, только когда вы отвечаете с @openbot_.",
  "marketplace.xApp.getExtension": "Получить расширение",
  "marketplace.xApp.stepExtension": "Расширение",
  "marketplace.xApp.stepAgent": "Агент",
  "marketplace.xApp.next": "Далее",
  "marketplace.xApp.extensionStepTitle": "Добавьте OpenBot в Chrome",
  "marketplace.xApp.extensionStepDescription":
    "Расширение читает пост в X, когда вы отвечаете с @openbot_, и отправляет его на этот сервер.",
  "marketplace.xApp.extensionStepStore": "Откройте страницу OpenBot в Chrome Web Store",
  "marketplace.xApp.extensionStepAdd": "Нажмите «Установить»",
  "marketplace.xApp.extensionStepSignIn": "Откройте боковую панель OpenBot и войдите на этот сервер",
  "marketplace.xApp.agentStepTitle": "Добавьте агента X",
  "marketplace.xApp.agentStepDescription":
    "X получает посты, которые вы отправляете из X. OpenBot добавит его на этот сервер.",
  "marketplace.xApp.agentDoesReceive": "Получает каждый пост, на который вы отвечаете в X с @openbot_",
  "marketplace.xApp.agentDoesWork":
    "Пересказывает, переводит, пишет черновики ответов, сохраняет заметки и ставит напоминания",
  "marketplace.xApp.agentDoesNoPost": "Никогда не публикует в X: ответ ждёт в его чате",
  "marketplace.xApp.addAgent": "Добавить агента",
  "marketplace.xApp.doneTitle": "X готов",
  "marketplace.xApp.doneDescription": "Ответьте на пост в X и упомяните @openbot_. Ответ ждёт в чате X.",
  "marketplace.app.onePasswordCategory": "Управление логинами и учётными данными",
  "marketplace.app.yourApps": "Ваши приложения",
  "marketplace.app.off": "Выключено",
  "marketplace.app.addCustom": "Добавить своё",
  "marketplace.app.server": "Сервер",
  "marketplace.app.command": "Команда",
  "marketplace.app.address": "Адрес",
  "marketplace.app.disconnect.title": "Отключить {name}",
  "marketplace.app.disconnect.description":
    "Удалить «{name}» и его навыки с этого компьютера. Позже его можно подключить снова.",
  "marketplace.app.disconnect.action": "Отключить",
  "marketplace.app.remove.title": "Удалить сервер",
  "marketplace.app.remove.description":
    "Ваши агенты больше не смогут использовать этот сервер. Его настройки будут удалены.",
  "marketplace.app.remove.action": "Удалить",
  "marketplace.app.remove.confirmTitle": "Удалить «{name}»?",
  "marketplace.app.remove.keep": "Оставить",
  "marketplace.app.replace.title": "Заменить {server}?",
  "marketplace.app.replace.description":
    "У вас уже есть сервер с именем {server}, но это не {name}. Заменить его на {name}? Его адрес и сохранённые ключи будут удалены.",
  "marketplace.app.replace.action": "Заменить",
  "marketplace.app.connection": "Подключение",
  "marketplace.app.access.use": "Может использовать",
  "marketplace.app.access.noAgents": "Нет агентов",
  "marketplace.app.access.agentsOf": "Агенты, которые могут использовать «{name}»",
  "marketplace.app.access.chooseAgents": "«{name}»: {summary}. Выбрать агентов",
  "marketplace.app.access.level": "Доступ роли {role} к «{name}»",
  "marketplace.app.setup.account": "Войдите в аккаунт {name} в браузере.",
  "marketplace.app.setup.key": "Нужен ключ API из аккаунта {name}.",
  "marketplace.app.setup.keySaved": "{field} хранится на {host}.",
  "marketplace.app.account.removeDescription": "OpenBot удалит данные входа этого аккаунта на {host}.",
  "marketplace.app.setup.desktop": "Работает в настольном приложении {name} по адресу {address}.",
  "marketplace.app.setup.desktopConnected": "Подключено к {address}.",
  "marketplace.app.setup.open": "Вход и ключ не нужны.",
  "marketplace.app.blocked.update":
    "На {host} работает старая версия OpenBot, которая не может подключать приложения. Обновите OpenBot на {host} или попросите владельца обновить его.",
  "marketplace.app.blocked.member":
    "Подключать приложения на {host} может только владелец или администратор. Попросите одного из них подключить {name} или обновить OpenBot на {host}, чтобы участники могли подключать приложения.",
  "marketplace.app.blocked.mac": "{name} работает только на Mac, где запущен OpenBot.",
  "marketplace.app.connectAgain": "Подключить снова",
  "marketplace.app.automation.askOnInstall": "Запросить доступ у macOS при установке",
  "marketplace.app.automation.title": "Доступ к приложениям Apple",
  "marketplace.app.automation.description":
    "macOS показывает один запрос для каждого приложения. Закрытое приложение ненадолго откроется, а затем закроется.",
  "marketplace.app.automation.request": "Запросить доступ",
  "marketplace.app.automation.allowed": "Теперь OpenBot может управлять всеми приложениями Apple.",
  "marketplace.app.automation.refused":
    "macOS не дала доступ к приложениям: {apps}. Разрешите OpenBot в Системных настройках › Конфиденциальность и безопасность › Автоматизация.",
  "marketplace.app.automation.failed": "OpenBot не смог запросить macOS о приложениях: {apps}. Попробуйте ещё раз.",
  "marketplace.app.automation.app.calendar": "Календарь",
  "marketplace.app.automation.app.contacts": "Контакты",
  "marketplace.app.automation.app.mail": "Почта",
  "marketplace.app.automation.app.notes": "Заметки",
  "marketplace.app.automation.app.reminders": "Напоминания",
  "marketplace.app.automation.app.messages": "Сообщения",
  "marketplace.app.automation.app.safari": "Safari",
  "marketplace.app.signInTitle": "Снова войдите в {name}",
  "marketplace.app.signInDescription":
    "«{name}» отклонил сохранённый вход. Агенты не смогут им пользоваться, пока вы снова не войдёте.",

  "marketplace.plugin.aave.tagline": "Данные и транзакции Aave",
  "marketplace.plugin.aave.description":
    "Aave помогает изучать рынки Aave V3 и V4 в реальном времени, смотреть позиции кошелька и голосования DAO, моделировать операции кредитования и готовить некастодиальные транзакции. Каждая транзакция возвращается неподписанной: плагин читает рынки и составляет вызов, а кошелёк остаётся у вас.",
  "marketplace.plugin.aave.app":
    "Рынки V3 и V4 в реальном времени, позиции кошелька, голосования DAO и подготовленные транзакции через один сервер MCP.",
  "marketplace.plugin.aave.prompt.stablecoinYield": "Где в Aave сейчас самая высокая доходность по стейблкоинам?",
  "marketplace.plugin.aave.prompt.usdcRates": "Где сейчас выше ставка по USDC: в Aave V3 или V4 в Ethereum?",
  "marketplace.plugin.aave.prompt.healthFactor":
    "Какой health factor у 0x0a42b2f3a0d54157dbd7cc346335a4f1909fc02c и насколько он далёк от ликвидации?",
  "marketplace.plugin.canva.tagline": "Дизайны, ресурсы и экспорт",
  "marketplace.plugin.canva.description":
    "Canva позволяет создавать и редактировать дизайны по текстовому описанию, искать в своей библиотеке дизайнов, загружать и упорядочивать ресурсы, экспортировать в нужном для канала формате и оставлять комментарии прямо в работе. Каждый пользователь входит в свой аккаунт Canva, и агенту доступно то же, что и этому аккаунту.",
  "marketplace.plugin.canva.app":
    "Создание и редактирование дизайнов, поиск по библиотеке, управление ресурсами и брендом, экспорт и комментарии через один сервер MCP.",
  "marketplace.plugin.canva.prompt.recentDesign": "Покажите мой последний отредактированный дизайн в Canva.",
  "marketplace.plugin.canva.prompt.socialResize":
    "Измените размер постера к запуску для Instagram и экспортируйте оба варианта в PNG.",
  "marketplace.plugin.canva.prompt.deckFromNotes":
    "Сделайте из этих заметок к релизу презентацию Canva на шесть слайдов.",
  "marketplace.plugin.linear.tagline": "Задачи и разбор проектов",
  "marketplace.plugin.linear.description":
    "Linear позволяет агентам показывать назначенные задачи, разбирать бэклог, менять статусы и составлять новые задачи в рабочем пространстве, к которому относится аккаунт. Каждый пользователь входит в свой аккаунт Linear через браузер.",
  "marketplace.plugin.linear.app":
    "Поиск задач, разбор, смена статусов и создание задач через сервер MCP Linear со входом через браузер.",
  "marketplace.plugin.linear.prompt.myWeek": "Что назначено мне на этой неделе?",
  "marketplace.plugin.linear.prompt.backlog":
    "Разберите бэклог: что устарело, заблокировано или осталось без ответственного?",
  "marketplace.plugin.linear.prompt.newIssue":
    "Заведите задачу о сбое в очереди синхронизации с шагами воспроизведения.",
  "marketplace.plugin.notion.tagline": "Документы и база знаний",
  "marketplace.plugin.notion.description":
    "Notion позволяет агентам читать и писать страницы, искать по рабочему пространству и вести заметки со встреч и спецификации там, где команда уже работает. Каждый пользователь входит в свой аккаунт Notion через браузер.",
  "marketplace.plugin.notion.app":
    "Поиск, чтение и запись страниц и навигация по рабочему пространству через сервер MCP Notion со входом через браузер.",
  "marketplace.plugin.notion.prompt.findSpec":
    "Найдите актуальную спецификацию запуска и кратко изложите открытые вопросы.",
  "marketplace.plugin.notion.prompt.meetingNotes":
    "Оформите эти пункты как структурированную заметку со встречи в пространстве моей команды.",
  "marketplace.plugin.notion.prompt.updateDoc": "Добавьте в документ по онбордингу новый чек-лист релиза.",
  "marketplace.plugin.cobrain.tagline": "Общая память для ваших ИИ-агентов",
  "marketplace.plugin.cobrain.description":
    "Cobrain — это память в формате Markdown, которую может читать и дополнять любой подключённый ИИ. Перед работой агенты загружают контекст клиента или проекта, ищут прошлые заметки и решения и сохраняют то, что узнали, чтобы следующий диалог начинался там, где закончился предыдущий. Каждый пользователь входит в свой аккаунт Cobrain.",
  "marketplace.plugin.cobrain.app": "Чтение, поиск и запись заметок в вашем Cobrain через один сервер MCP.",
  "marketplace.plugin.cobrain.prompt.startSession":
    "Загрузите мой контекст Cobrain для этого проекта, прежде чем мы начнём.",
  "marketplace.plugin.cobrain.prompt.searchDecision": "Найдите в моих заметках Cobrain, что мы решили насчёт цен.",
  "marketplace.plugin.cobrain.prompt.saveNote":
    "Сохраните в Cobrain заметку о том, что мы сделали сегодня и что осталось.",
  "marketplace.plugin.honcho.tagline": "Ваша память во всех ИИ-инструментах",
  "marketplace.plugin.honcho.description":
    "Honcho от Plastic Labs даёт агентам долговременную память о вас, которую могут разделять другие подключённые ИИ-инструменты. Агенты сохраняют то, что узнали, а Honcho делает из этого выводы и строит модель ваших предпочтений, целей и способов работы. Агенты задают ему вопросы перед началом работы. У агентов OpenBot есть и своя память; Honcho — это память, которая следует за вами в другие инструменты. Сообщения, которые сохраняют агенты, попадают в ваш аккаунт Honcho.",
  "marketplace.plugin.honcho.app":
    "Сохранение и запросы к долговременной памяти в ваших рабочих пространствах Honcho через один MCP-сервер.",
  "marketplace.plugin.honcho.prompt.recall":
    "Прежде чем начать, спроси у Honcho, что он знает о том, как я люблю работать.",
  "marketplace.plugin.honcho.prompt.save": "Сохрани в Honcho решения из этой ветки.",
  "marketplace.plugin.honcho.prompt.preferences": "Что Honcho говорит о моём стиле письма? Учти это в этом черновике.",
  "marketplace.plugin.honcho.hint.apiKey": "Создайте ключ на app.honcho.dev.",
  "marketplace.plugin.hindsight.tagline": "Память, которая учится со временем",
  "marketplace.plugin.hindsight.description":
    "Hindsight от Vectorize даёт агентам долговременную память в Hindsight Cloud. Агенты запоминают факты и события, находят их по смыслу, времени и сущности и размышляют над ними, чтобы строить ментальные модели. Воспоминания хранятся в банках, и агенты могут создать банк для каждого проекта или человека. У агентов OpenBot есть и своя память; Hindsight — это память, которую могут разделять другие подключённые ИИ-инструменты. То, что запоминают агенты, попадает в ваш аккаунт Hindsight Cloud.",
  "marketplace.plugin.hindsight.app":
    "Запоминание, поиск и осмысление воспоминаний в ваших банках Hindsight Cloud через один MCP-сервер.",
  "marketplace.plugin.hindsight.prompt.recall":
    "Прежде чем начать, вспомни из Hindsight, что мы знаем об этом проекте.",
  "marketplace.plugin.hindsight.prompt.retain": "Запомни в Hindsight решения и открытые вопросы из этой ветки.",
  "marketplace.plugin.hindsight.prompt.reflect":
    "Поразмышляй над моими воспоминаниями в Hindsight: какие закономерности ты видишь в моей работе за последний месяц?",
  "marketplace.plugin.hindsight.hint.apiKey": "Создайте ключ на странице Connect в Hindsight Cloud.",
  "marketplace.plugin.figma.tagline": "Дизайны и прототипы",
  "marketplace.plugin.figma.description":
    "Figma позволяет агентам читать файлы дизайна, изучать компоненты, стили и переменные и передавать спецификации разработчикам. Она подключается к серверу MCP в настольном приложении Figma на этом компьютере. Сервер пока может только читать дизайны; поддержка записи в разработке.",
  "marketplace.plugin.figma.app":
    "Контекст дизайна, метаданные, переменные и скриншоты через сервер MCP в настольном приложении Figma. Пока только чтение.",
  "marketplace.plugin.figma.prompt.handoff":
    "Подготовьте файл оформления заказа к передаче: перечислите экраны, компоненты и стили.",
  "marketplace.plugin.figma.prompt.audit": "Проверьте этот файл на непоследовательные отступы и использование цветов.",
  "marketplace.plugin.figma.prompt.assets": "Экспортируйте маркетинговые иконки в 2x для сборки приложения.",
  "marketplace.plugin.paper.tagline": "Холст для дизайна на HTML и CSS",
  "marketplace.plugin.paper.description":
    "Paper позволяет агентам читать и изменять файл дизайна, открытый в Paper Desktop: изучать артборды, выделение, вычисленные стили, JSX и токены, а также создавать и менять фреймы, текст и стили. Установите Paper Desktop, запустите его хотя бы раз и откройте файл перед началом работы. OpenBot запускает Paper CLI, который устанавливает Paper Desktop. Ключ для Paper не нужен. Инструменты записи меняют открытый файл, поэтому проверяйте каждое изменение перед тем, как его одобрить.",
  "marketplace.plugin.paper.app":
    "Читает и изменяет открытый файл Paper Desktop через локальный сервер MCP, к которому подключается Paper CLI. Нужен Paper Desktop с открытым файлом.",
  "marketplace.plugin.paper.prompt.implement":
    "Реализуйте выбранный фрейм Paper в этой кодовой базе по нашим соглашениям о коде.",
  "marketplace.plugin.paper.prompt.codeToDesign":
    "Используйте стили из этого репозитория и сделайте в Paper дизайн страницы настроек.",
  "marketplace.plugin.paper.prompt.tokens":
    "Перечислите токены дизайна в открытом файле Paper и сравните их с нашей темой.",
  "marketplace.plugin.higgsfield.tagline": "ИИ-изображения, видео и аудио",
  "marketplace.plugin.higgsfield.description":
    "Higgsfield позволяет агентам создавать изображения, видео, персонажей и аудио моделями Higgsfield, такими как Seedance, Kling, Veo и MiniMax Hailuo, проверять баланс кредитов и просматривать Asset Library. Результаты сохраняются в Assets Higgsfield пользователя. Каждый пользователь входит в свой аккаунт Higgsfield в браузере. Каждая генерация расходует кредиты этого аккаунта по стандартному тарифу, даже на безлимитном плане.",
  "marketplace.plugin.higgsfield.app":
    "Создание изображений, видео и аудио, персонажи, кредиты и ассеты через MCP-сервер Higgsfield со входом в браузере.",
  "marketplace.plugin.higgsfield.prompt.credits": "Сколько у меня кредитов Higgsfield?",
  "marketplace.plugin.higgsfield.prompt.productShot":
    "Сделайте в Higgsfield предметное фото керамической кружки на деревянном столе.",
  "marketplace.plugin.higgsfield.prompt.clip": "Сделайте в Higgsfield 5-секундное видео волн на закате.",
  "marketplace.plugin.sunra.tagline": "ИИ-изображения, видео, аудио и 3D",
  "marketplace.plugin.sunra.description":
    "Sunra позволяет агентам создавать изображения, видео, аудио и 3D-модели с помощью таких моделей, как GPT Image, Nano Banana, Seedream, FLUX, Seedance, Kling и Veo, проверять баланс кредитов и получать результаты. Результаты сохраняются в проекте в аккаунте Sunra пользователя. Каждый пользователь входит в свой аккаунт Sunra в браузере. Sunra сначала называет стоимость каждой генерации и списывает кредиты этого аккаунта только после подтверждения.",
  "marketplace.plugin.sunra.app":
    "Создание изображений, видео, аудио и 3D, кредиты и результаты через MCP-сервер Sunra со входом в браузере.",
  "marketplace.plugin.sunra.prompt.balance": "Сколько у меня кредитов Sunra?",
  "marketplace.plugin.sunra.prompt.poster": "Сделайте в Sunra постер ночного рынка под дождём в вертикальном формате.",
  "marketplace.plugin.sunra.prompt.clip":
    "Сделайте в Sunra 5-секундное видео бумажного кораблика на реке. Сначала скажите, сколько это стоит.",
  "marketplace.plugin.elevenlabs.tagline": "Речь, голоса и голосовые агенты",
  "marketplace.plugin.elevenlabs.description":
    "ElevenLabs позволяет агентам превращать текст в речь, работать с голосами, а также создавать, тестировать и просматривать голосовых агентов ElevenLabs и их разговоры. Созданное аудио приходит как ссылка для скачивания с коротким сроком действия. Каждый пользователь входит в свой аккаунт ElevenLabs в браузере, и каждая генерация расходует кредиты этого аккаунта.",
  "marketplace.plugin.elevenlabs.app":
    "Синтез речи, голоса и управление голосовыми агентами через MCP-сервер ElevenLabs со входом в браузере.",
  "marketplace.plugin.elevenlabs.prompt.speech":
    "Прочитайте этот абзац спокойным голосом ElevenLabs и дайте мне аудио.",
  "marketplace.plugin.elevenlabs.prompt.agents": "Покажите моих голосовых агентов ElevenLabs и голос каждого из них.",
  "marketplace.plugin.elevenlabs.prompt.conversations":
    "Кратко опишите последние десять разговоров моего голосового агента поддержки.",
  "marketplace.plugin.appleApps.tagline": "Почта, Календарь и другое на вашем Mac",
  "marketplace.plugin.appleApps.description":
    "Apple apps позволяет агентам работать с приложениями Почта, Календарь, Контакты, Напоминания, Заметки, Сообщения и Safari на этом Mac. Работает только в macOS. OpenBot запускает mcp-icloud — сервер сообщества, который не создан Apple или OpenBot. Сервер управляет приложениями через AppleScript на этом компьютере, и ему не нужны аккаунт или ключ. При установке OpenBot может сразу запросить у macOS доступ ко всем этим приложениям, по одному запросу на приложение. Иначе macOS спросит, когда агент впервые использует приложение. Чтобы изменить это позже, откройте Системные настройки › Конфиденциальность и безопасность › Автоматизация. Агенты могут отправлять письма и iMessage, а также изменять или удалять события, контакты и напоминания, поэтому проверяйте каждую запись перед подтверждением. То, что читают инструменты, например текст писем, передаётся провайдеру модели агента.",
  "marketplace.plugin.appleApps.app":
    "Почта, Календарь, Контакты, Напоминания, Заметки, Сообщения и Safari через локальный сервер mcp-icloud. Нужны macOS и доступ в разделе «Автоматизация».",
  "marketplace.plugin.appleApps.prompt.unread": "Кратко перескажите мои непрочитанные письма за сегодня в Apple Почте.",
  "marketplace.plugin.appleApps.prompt.today": "Что у меня в Календаре Apple сегодня и завтра?",
  "marketplace.plugin.appleApps.prompt.schedule":
    "Найдите последнее письмо о встрече по проекту и добавьте эту встречу в мой календарь.",
  "marketplace.plugin.sentry.tagline": "Разбор ошибок и сбоев",
  "marketplace.plugin.sentry.description":
    "Sentry позволяет агентам искать недавние ошибки, изучать стек вызовов и затронутые релизы и кратко описывать, что сломалось после деплоя. Каждый пользователь входит в свой аккаунт Sentry через браузер.",
  "marketplace.plugin.sentry.app":
    "Поиск ошибок, разбор инцидентов и состояние релизов через сервер MCP Sentry со входом через браузер.",
  "marketplace.plugin.sentry.prompt.newErrors": "Какие новые ошибки появились после вчерашнего деплоя?",
  "marketplace.plugin.sentry.prompt.topCrash":
    "Объясните самый частый сбой в мобильном проекте и его вероятную причину.",
  "marketplace.plugin.sentry.prompt.releaseHealth": "Насколько стабилен текущий релиз по сравнению с предыдущим?",
  "marketplace.plugin.gitlab.tagline": "Задачи, merge requests и пайплайны",
  "marketplace.plugin.gitlab.description":
    "GitLab позволяет агентам искать проекты, читать и создавать задачи, проверять и обновлять merge requests, читать файлы и коммиты репозитория и проверять пайплайны и задания CI на GitLab.com. Каждый пользователь входит в свой аккаунт GitLab через браузер. У агентов те же права, что у пользователя: они могут отправлять коммиты, менять задачи и merge requests и сливать их. Для GitLab на своём сервере добавьте в настройках серверов MCP сервер с адресом вашего GitLab и /api/v4/mcp в конце, и войдите там.",
  "marketplace.plugin.gitlab.app":
    "Проекты, задачи, merge requests, репозитории и пайплайны CI через сервер MCP GitLab со входом через браузер.",
  "marketplace.plugin.gitlab.prompt.reviewQueue": "Какие merge requests ждут моего ревью?",
  "marketplace.plugin.gitlab.prompt.failedPipeline": "Почему упал последний пайплайн в основной ветке?",
  "marketplace.plugin.gitlab.prompt.newIssue":
    "Заведите задачу о сбое в очереди синхронизации с шагами воспроизведения.",
  "marketplace.plugin.vercel.tagline": "Деплои, логи сборки и проекты",
  "marketplace.plugin.vercel.description":
    "Vercel позволяет агентам просматривать проекты и последние деплои, читать логи сборки и выполнения и выяснять, почему сборка не удалась. Каждый пользователь входит в свой аккаунт Vercel через браузер и выбирает команды, которые могут использовать агенты. В этих командах у агентов те же права, что и у аккаунта пользователя. Они также могут изменять переменные окружения, домены, DNS-записи и деплои, а также покупать домены.",
  "marketplace.plugin.vercel.app":
    "Проекты, деплои, логи сборки и выполнения через сервер MCP Vercel со входом через браузер.",
  "marketplace.plugin.vercel.prompt.failedBuild": "Почему не удался последний продакшен-деплой?",
  "marketplace.plugin.vercel.prompt.recentDeployments": "Покажите сегодняшние деплои и их статус.",
  "marketplace.plugin.vercel.prompt.runtimeErrors": "На каких маршрутах были ошибки выполнения за последний час?",
  "marketplace.plugin.cloudflare.tagline": "Workers, DNS, хранилища и логи",
  "marketplace.plugin.cloudflare.description":
    "Cloudflare позволяет агентам просматривать Workers, DNS-записи, R2, D1 и KV и управлять ими через API Cloudflare, запрашивать логи Workers и искать в документации Cloudflare. Каждый пользователь входит в свой аккаунт Cloudflare через браузер. На странице согласия Cloudflare выберите Read only: с вариантом по умолчанию, Minimal, агенты не видят Workers, логи и DNS-записи. С правами на запись агенты могут развёртывать и удалять Workers, менять DNS-записи и другие настройки аккаунта.",
  "marketplace.plugin.cloudflare.app":
    "Workers, DNS, хранилища и логи через MCP-сервер API Cloudflare со входом в браузере.",
  "marketplace.plugin.cloudflare.prompt.workers": "Какие Workers развёрнуты в моём аккаунте Cloudflare?",
  "marketplace.plugin.cloudflare.prompt.errors": "Какие Cloudflare Workers записали ошибки за последний час?",
  "marketplace.plugin.cloudflare.prompt.dns": "Покажите DNS-записи каждой зоны в моём аккаунте Cloudflare.",
  "marketplace.plugin.supabase.tagline": "Базы данных, логи и edge functions",
  "marketplace.plugin.supabase.description":
    "Supabase позволяет агентам просматривать проекты, выполнять SQL, читать схемы таблиц и логи, проверять рекомендации advisors по безопасности и производительности, управлять edge functions и ветками и искать в документации Supabase. Каждый пользователь входит в свой аккаунт Supabase через браузер и выбирает организацию. Агенты получают полный доступ: они могут выполнять SQL, который меняет или удаляет данные, применять миграции, развёртывать edge functions, создавать и приостанавливать проекты.",
  "marketplace.plugin.supabase.app":
    "Базы данных, логи и edge functions через MCP-сервер Supabase со входом в браузере.",
  "marketplace.plugin.supabase.prompt.projects": "Какие проекты есть в моей организации Supabase?",
  "marketplace.plugin.supabase.prompt.tables": "Покажите таблицы и столбцы моей базы данных Supabase.",
  "marketplace.plugin.supabase.prompt.errors": "Какие ошибки записал мой проект Supabase за последний час?",
  "marketplace.plugin.context7.tagline": "Актуальная документация библиотек",
  "marketplace.plugin.context7.description":
    "Context7 получает актуальную документацию и справочники API для библиотек и фреймворков, чтобы ответы учитывали версию, которая действительно используется в проекте. Аккаунт и ключ не нужны.",
  "marketplace.plugin.context7.app": "Поиск по актуальной документации библиотек через сервер MCP Context7 без входа.",
  "marketplace.plugin.context7.prompt.apiCheck": "Какой сейчас API для виртуализированных списков в этом фреймворке?",
  "marketplace.plugin.context7.prompt.migrate": "Что изменилось между v2 и v3 этого роутера?",
  "marketplace.plugin.context7.prompt.example": "Покажите актуальный пример загрузки файлов с аутентификацией.",
  "marketplace.plugin.stripe.tagline": "Платежи и биллинг",
  "marketplace.plugin.stripe.description":
    "Stripe позволяет агентам искать платежи, клиентов и счета и составлять платёжные ссылки в аккаунте, к которому есть доступ у вошедшего пользователя. Каждый пользователь входит в свой аккаунт Stripe через браузер.",
  "marketplace.plugin.stripe.app": "Поиск платежей, клиентов и счетов через сервер MCP Stripe со входом через браузер.",
  "marketplace.plugin.stripe.prompt.payment": "Найдите этот платёж и объясните, почему он не прошёл.",
  "marketplace.plugin.stripe.prompt.customer": "Кратко опишите счета этого клиента и его задолженность.",
  "marketplace.plugin.stripe.prompt.link": "Составьте платёжную ссылку на тариф Pro за 49 в месяц.",
  "marketplace.plugin.revenuecat.tagline": "Подписки, продукты и пейволы",
  "marketplace.plugin.revenuecat.description":
    "RevenueCat позволяет агентам читать и изменять настройки подписок в приложении: приложения, продукты, entitlements, offerings, пакеты, пейволы и эксперименты. Агенты также могут искать клиентов и их покупки, читать графики и метрики. Секретный API-ключ RevenueCat передаётся в одном заголовке Authorization. Ключ даёт доступ к одному проекту. С ключом только для чтения агенты могут только читать. С ключом для записи агенты могут отправлять продукты на проверку в App Store, выдавать клиентам entitlements и удалять пакеты, правила таргетинга и вебхуки.",
  "marketplace.plugin.revenuecat.app":
    "Продукты, entitlements, offerings, пейволы и метрики через MCP-сервер RevenueCat с секретным API-ключом.",
  "marketplace.plugin.revenuecat.prompt.offerings": "Какие offerings и пакеты есть в моём проекте RevenueCat?",
  "marketplace.plugin.revenuecat.prompt.revenue":
    "Как в этом месяце изменились мой доход и активные подписки в RevenueCat?",
  "marketplace.plugin.revenuecat.prompt.customer":
    "Какие entitlements есть у этого клиента RevenueCat и когда они истекают?",
  "marketplace.plugin.revenuecat.hint.apiKey":
    "В панели RevenueCat откройте API keys в своём проекте и создайте секретный API-ключ. Для просмотра данных достаточно ключа только для чтения.",
  "marketplace.plugin.posthog.tagline": "Продуктовая аналитика и флаги",
  "marketplace.plugin.posthog.description":
    "PostHog позволяет агентам запрашивать события и воронки, проверять флаги функций и кратко описывать, что изменилось после релиза. Персональный API-ключ из настроек проекта передаётся в одном заголовке Authorization.",
  "marketplace.plugin.posthog.app":
    "Доступ к событиям, воронкам и флагам функций через сервер MCP PostHog с персональным API-ключом.",
  "marketplace.plugin.posthog.prompt.funnel": "Как выглядит воронка регистрации за последние 14 дней?",
  "marketplace.plugin.posthog.prompt.flag": "Какие флаги функций включены для этого пользователя?",
  "marketplace.plugin.posthog.prompt.release": "Изменилась ли активация после релиза на прошлой неделе?",
  "marketplace.plugin.airtable.tagline": "Базы и записи",
  "marketplace.plugin.airtable.description":
    "Airtable позволяет агентам просматривать базы, читать и обновлять записи и кратко описывать содержимое таблиц. Ключ API со страницы аккаунта передаётся локальному серверу в одной переменной окружения.",
  "marketplace.plugin.airtable.app": "Список баз и доступ к записям через локальный сервер MCP с API-ключом Airtable.",
  "marketplace.plugin.airtable.prompt.bases": "К каким базам у меня есть доступ?",
  "marketplace.plugin.airtable.prompt.records": "Кратко опишите таблицу трекера запуска.",
  "marketplace.plugin.airtable.prompt.update": "Отметьте выпущенные функции как готовые в базе роадмапа.",
  "marketplace.plugin.firecrawl.tagline": "Извлечение данных и поиск в интернете",
  "marketplace.plugin.firecrawl.description":
    "Firecrawl позволяет агентам собирать содержимое страниц, извлекать структурированные данные и искать в интернете через один API. Ключ API из панели Firecrawl передаётся локальному серверу в одной переменной окружения.",
  "marketplace.plugin.firecrawl.app":
    "Сбор страниц, извлечение данных и поиск в интернете через локальный сервер MCP с API-ключом Firecrawl.",
  "marketplace.plugin.firecrawl.prompt.scrape":
    "Извлеките таблицу цен с этой страницы в виде структурированных данных.",
  "marketplace.plugin.firecrawl.prompt.research": "Изучите цены конкурентов и укажите страницу-источник для каждой.",
  "marketplace.plugin.firecrawl.prompt.monitor": "Что изменилось на странице нашего журнала изменений в этом месяце?",
  "marketplace.plugin.braveSearch.tagline": "Приватный поиск в интернете",
  "marketplace.plugin.braveSearch.description":
    "Brave Search позволяет агентам искать в интернете и по местам поблизости без отслеживания. Ключ API из панели Brave Search API передаётся локальному серверу в одной переменной окружения.",
  "marketplace.plugin.braveSearch.app":
    "Поиск в интернете и по местам поблизости через локальный сервер MCP с API-ключом Brave.",
  "marketplace.plugin.braveSearch.prompt.search": "Что пишут обозреватели об этой версии фреймворка?",
  "marketplace.plugin.braveSearch.prompt.news": "Найдите сегодняшние анонсы в этой продуктовой области.",
  "marketplace.plugin.braveSearch.prompt.compare": "Сравните этих двух поставщиков со ссылками на источники.",
  "marketplace.plugin.obsidian.tagline": "Заметки в вашем хранилище",
  "marketplace.plugin.obsidian.description":
    "Obsidian позволяет агентам искать, читать и записывать заметки в вашем хранилище, и хранилище становится их памятью. Локальный сервер подключается к плагину Local REST API в приложении Obsidian на этом компьютере. API-ключ плагина передаётся локальному серверу в одной переменной окружения. Не закрывайте Obsidian, пока агенты с ним работают.",
  "marketplace.plugin.obsidian.app":
    "Поиск, чтение и правка заметок через локальный MCP-сервер с ключом плагина Local REST API.",
  "marketplace.plugin.obsidian.prompt.recall": "Что сказано в моих заметках о решениях по этому проекту?",
  "marketplace.plugin.obsidian.prompt.save": "Сохраните это решение как новую заметку в моём хранилище.",
  "marketplace.plugin.obsidian.prompt.log": "Добавьте сводку сегодняшней работы в мою заметку «Журнал работы».",
  "marketplace.plugin.obsidian.hint.apiKey": "В Obsidian откройте Settings > Local REST API и скопируйте API-ключ.",
  "marketplace.plugin.resend.tagline": "Транзакционная почта",
  "marketplace.plugin.resend.description":
    "Resend позволяет агентам отправлять транзакционные письма и проверять доставку через один API. Ключ API из панели Resend передаётся локальному серверу в одной переменной окружения.",
  "marketplace.plugin.resend.app": "Отправка писем и проверка доставки через локальный сервер MCP с API-ключом Resend.",
  "marketplace.plugin.resend.prompt.send": "Отправьте черновик анонса запуска списку бета-тестеров.",
  "marketplace.plugin.resend.prompt.status": "Дошло ли письмо со счётом до клиента?",
  "marketplace.plugin.resend.prompt.template": "Составьте письмо для сброса пароля для нового сценария.",
  "marketplace.plugin.omnisend.tagline": "Email- и SMS-маркетинг",
  "marketplace.plugin.omnisend.description":
    "Omnisend позволяет агентам читать отчёты по кампаниям и формам, находить контакты и сегменты, а также создавать и изменять кампании, автоматизации, шаблоны писем, формы и товары. Каждый пользователь подключается с API-ключом из своего аккаунта Omnisend. Агенты могут делать то, что разрешает ключ, в том числе отправлять кампании и удалять данные.",
  "marketplace.plugin.omnisend.app":
    "Кампании, автоматизации, контакты, сегменты, формы и отчёты через MCP-сервер Omnisend с API-ключом.",
  "marketplace.plugin.omnisend.prompt.lastCampaign": "Как прошли кампании прошлой недели по сравнению с позапрошлой?",
  "marketplace.plugin.omnisend.prompt.segment": "Сколько контактов в сегменте VIP и как он изменился за этот месяц?",
  "marketplace.plugin.omnisend.prompt.draftCampaign":
    "Подготовь черновик кампании для новой коллекции, но не отправляй его.",
  "marketplace.plugin.postiz.tagline": "Планирование публикаций в соцсетях",
  "marketplace.plugin.omnisend.hint.apiKey": "В Omnisend откройте Store settings > API keys и создайте ключ.",
  "marketplace.plugin.postiz.description":
    "Postiz позволяет агентам показывать ваши каналы в соцсетях, а также готовить черновики, планировать и публиковать посты в более чем 30 сетях, таких как X, LinkedIn, Instagram и TikTok. Агенты также могут загружать медиафайлы и создавать изображения и видео с помощью ИИ. Войдите в аккаунт Postiz в браузере или вставьте API-ключ из Settings › Developers в Postiz. Доступ к API есть во всех облачных тарифах Postiz. Агенты могут опубликовать пост сразу, поэтому проверяйте каждый пост перед одобрением.",
  "marketplace.plugin.postiz.app":
    "Каналы, черновики, запланированные посты и медиафайлы через MCP-сервер Postiz со входом в браузере или API-ключом.",
  "marketplace.plugin.postiz.prompt.channels": "Какие каналы соцсетей подключены к Postiz?",
  "marketplace.plugin.postiz.prompt.week": "Какие посты запланированы на следующую неделю?",
  "marketplace.plugin.postiz.prompt.draft":
    "Подготовь черновик поста в LinkedIn о нашем новом релизе, но не планируй его.",
  "marketplace.plugin.trypost.tagline": "Планирование публикаций в соцсетях",
  "marketplace.plugin.trypost.description":
    "TryPost позволяет агентам просматривать подключённые каналы, а также готовить, планировать, ставить в очередь и публиковать посты в X, LinkedIn, Instagram, Facebook, TikTok, YouTube, Threads, Bluesky, Mastodon, Pinterest и других сетях. Агенты также могут читать аналитику, управлять идеями и согласованиями и задавать время публикаций. Войдите в аккаунт TryPost в браузере и выберите рабочее пространство. Агенты могут опубликовать пост сразу, поэтому проверяйте каждый пост перед одобрением.",
  "marketplace.plugin.trypost.app":
    "Каналы, посты, очередь, идеи и аналитика через MCP-сервер TryPost со входом в браузере.",
  "marketplace.plugin.trypost.prompt.week": "Какие посты запланированы на эту неделю?",
  "marketplace.plugin.trypost.prompt.draft":
    "Подготовь черновик поста в LinkedIn о нашем новом релизе, но не планируй его.",
  "marketplace.plugin.trypost.prompt.analytics":
    "Какие из моих постов за прошлый месяц получили больше всего вовлечённости?",
  "marketplace.plugin.composio.tagline": "Gmail, Slack, GitHub и ещё более 1000 приложений",
  "marketplace.plugin.composio.description":
    "Composio подключает ваших агентов к Gmail, Slack, GitHub и ещё более чем 1000 приложений через один сервер MCP. Войдите с аккаунтом Composio. Когда агенту нужно приложение, он попросит вас подключить его.",
  "marketplace.plugin.composio.app":
    "Приложения, которые вы подключаете в аккаунте Composio. Агент попросит подключить приложение, когда оно ему понадобится.",
  "marketplace.plugin.composio.prompt.inbox":
    "Кратко перескажите мои непрочитанные письма и подготовьте ответы на срочные.",
  "marketplace.plugin.composio.prompt.handoff":
    "Опубликуйте краткое описание этого пул-реквеста в канале нашей команды.",
  "marketplace.plugin.composio.prompt.apps": "Какие приложения и действия доступны вам через Composio?",
  "marketplace.plugin.composio.hint.apiKey":
    "Используйте ключ Composio Connect, который начинается с ck_. Он находится в аккаунте Composio, в разделе Settings > Sessions & API Key. Ключ проекта, который начинается с ak_, здесь не работает: ему нужен собственный адрес сеанса.",
  "marketplace.plugin.neon.tagline": "Проекты, ветки и миграции Postgres",
  "marketplace.plugin.neon.description":
    "Neon позволяет агентам просматривать проекты и ветки, выполнять SQL, читать схемы таблиц, проверять изменения схемы во временной ветке, находить медленные запросы и искать в документации Neon. Каждый пользователь входит в свой аккаунт Neon через браузер и при авторизации может выбрать доступ только для чтения. С полным доступом агенты могут выполнять SQL, который изменяет или удаляет данные, а также создавать, сбрасывать и удалять ветки, базы данных и проекты. Neon рекомендует свой сервер MCP для разработки и тестирования, а не для продакшен-баз данных.",
  "marketplace.plugin.neon.app":
    "Проекты, ветки, SQL и миграции Postgres через сервер MCP Neon со входом через браузер.",
  "marketplace.plugin.neon.prompt.projects": "Какие проекты и ветки есть в моём аккаунте Neon?",
  "marketplace.plugin.neon.prompt.slowQueries": "Какие запросы самые медленные в моей базе данных Neon и почему?",
  "marketplace.plugin.neon.prompt.migration":
    "Добавьте индекс в таблицу orders во временной ветке и покажите мне результат, прежде чем применять его.",
  "marketplace.plugin.prisma.tagline": "Базы данных Postgres, резервные копии и приложения Compute",
  "marketplace.plugin.prisma.description":
    "Prisma позволяет агентам просматривать и создавать базы данных Prisma Postgres, читать схемы, выполнять SQL, просматривать резервные копии и восстанавливать их в новую базу данных, управлять бакетами Object Storage, читать сборки и логи Compute и искать в документации Prisma. Каждый пользователь входит в свой аккаунт Prisma через браузер и выбирает рабочее пространство. Агенты получают полный доступ: они могут выполнять SQL, который изменяет или удаляет данные, обновлять схемы, удалять базы данных и бакеты, а также останавливать, откатывать и удалять деплои Compute.",
  "marketplace.plugin.prisma.app":
    "Базы данных, SQL, резервные копии и приложения Compute через сервер MCP Prisma со входом через браузер.",
  "marketplace.plugin.prisma.prompt.databases": "Какие базы данных есть в моём рабочем пространстве Prisma?",
  "marketplace.plugin.prisma.prompt.backups": "Покажите все доступные резервные копии моей базы данных.",
  "marketplace.plugin.prisma.prompt.logs": "Покажите логи выполнения моего последнего деплоя Compute.",
  "marketplace.plugin.netlify.tagline": "Проекты, деплои и логи запросов",
  "marketplace.plugin.netlify.description":
    "Netlify позволяет агентам просматривать проекты и деплои, читать логи запросов на edge, создавать проекты и деплоить код в существующий проект. Каждый пользователь входит в свой аккаунт Netlify через браузер. У агентов тот же доступ, что и у аккаунта пользователя: они могут изменять переменные окружения, формы и доступ посетителей, устанавливать и удалять расширения, а также удалять отправки форм и переменные окружения.",
  "marketplace.plugin.netlify.app":
    "Проекты, деплои, логи запросов и настройки сайта через сервер MCP Netlify со входом через браузер.",
  "marketplace.plugin.netlify.prompt.latestDeploy": "Каков статус последнего деплоя каждого из моих проектов Netlify?",
  "marketplace.plugin.netlify.prompt.errors": "Какие URL моего сайта вернули ошибки сервера за последние сутки?",
  "marketplace.plugin.netlify.prompt.deploy": "Задеплойте эту папку в мой существующий проект Netlify.",
  "marketplace.plugin.railway.tagline": "Проекты, сервисы и деплои",
  "marketplace.plugin.railway.description":
    "Railway позволяет агентам просматривать проекты и сервисы, создавать проекты, заново деплоить сервисы и управлять флагами функций. Агенты также могут передать многошаговую работу Railway Agent: он читает логи, выясняет, почему деплой не удался, создаёт сервисы и задаёт переменные. Каждый пользователь входит в свой аккаунт Railway через браузер и выбирает рабочие пространства и проекты, которые могут использовать агенты. В этих проектах у агентов полный доступ: они могут деплоить подготовленные изменения, удалять флаги функций, а через Railway Agent — изменять сервисы, переменные, базы данных и сеть.",
  "marketplace.plugin.railway.app": "Проекты, сервисы и деплои через сервер MCP Railway со входом через браузер.",
  "marketplace.plugin.railway.prompt.projects": "Какие проекты и сервисы есть в моём рабочем пространстве Railway?",
  "marketplace.plugin.railway.prompt.crash": "Почему мой бэкенд-сервис на Railway падает при деплое?",
  "marketplace.plugin.railway.prompt.redeploy": "Заново задеплой сервис API в моём проекте Railway.",
  "marketplace.plugin.render.tagline": "Сервисы, деплои и логи",
  "marketplace.plugin.render.description":
    "Render позволяет агентам просматривать рабочие пространства и сервисы, читать логи, события и метрики, смотреть историю деплоев, запускать деплои и выполнять SQL только для чтения в Render Postgres. API-ключ Render передаётся в одном заголовке Authorization. Ключ даёт доступ ко всем рабочим пространствам аккаунта Render. Агенты могут создавать веб-сервисы, статические сайты, cron-задачи, базы данных Postgres и экземпляры Key Value, что может стоить денег, а также заменять переменные окружения сервиса. Сервер не может удалить ни один ресурс.",
  "marketplace.plugin.render.app": "Сервисы, деплои, логи и метрики через сервер MCP Render с API-ключом.",
  "marketplace.plugin.render.prompt.services": "Какие сервисы есть в моём рабочем пространстве Render?",
  "marketplace.plugin.render.prompt.logs": "Какие ошибки записал мой веб-сервис на Render за последний час?",
  "marketplace.plugin.render.prompt.deploy": "Почему последний деплой моего сервиса на Render не удался?",
  "marketplace.plugin.atlassian.tagline": "Рабочие элементы Jira и страницы Confluence",
  "marketplace.plugin.atlassian.description":
    "Atlassian позволяет агентам искать и читать рабочие элементы Jira, страницы Confluence и пул-реквесты Bitbucket, а также создавать и обновлять рабочие элементы, страницы и комментарии. Каждый пользователь входит в свой аккаунт Atlassian через браузер и подтверждает доступ на экране согласия. У агентов те же права, что и у пользователя: они могут изменять рабочие элементы и страницы, менять права доступа к страницам и сливать пул-реквесты. Инструменты, которые удаляют данные Jira, остаются выключенными, пока администратор организации их не включит. Каждый вызов инструмента расходует кредиты Rovo.",
  "marketplace.plugin.atlassian.app":
    "Jira, Confluence и Bitbucket через сервер MCP Atlassian со входом через браузер.",
  "marketplace.plugin.atlassian.prompt.assigned": "Какие открытые рабочие элементы Jira назначены мне?",
  "marketplace.plugin.atlassian.prompt.releasePage":
    "Найди страницу Confluence о нашем процессе релиза и кратко изложи её.",
  "marketplace.plugin.atlassian.prompt.newItem":
    "Создай рабочий элемент Jira для ошибки входа с шагами для воспроизведения.",
  "marketplace.plugin.todoist.tagline": "Задачи, проекты и напоминания",
  "marketplace.plugin.todoist.description":
    "Todoist позволяет агентам находить задачи по дате, тексту, метке или фильтру, добавлять задачи и переносить их сроки, а также управлять проектами, разделами, метками, комментариями и напоминаниями. Каждый пользователь входит в свой аккаунт Todoist через браузер. Агенты получают доступ на чтение и запись: они могут изменять, завершать и удалять задачи, проекты и другие элементы.",
  "marketplace.plugin.todoist.app": "Задачи, проекты и напоминания через сервер MCP Todoist со входом через браузер.",
  "marketplace.plugin.todoist.prompt.today": "Какие задачи в Todoist нужно сделать сегодня?",
  "marketplace.plugin.todoist.prompt.capture": "Добавь эти пункты в мои «Входящие» в Todoist.",
  "marketplace.plugin.todoist.prompt.overdue": "Перенеси мои просроченные задачи в Todoist на завтра.",
  "marketplace.plugin.ticktick.tagline": "Задачи, списки, привычки и фокус",
  "marketplace.plugin.ticktick.description":
    "TickTick позволяет агентам искать и фильтровать задачи, добавлять и изменять задачи, а также управлять списками, разделами, папками, тегами и комментариями. Агенты также могут читать и изменять привычки и записи фокуса и читать события из календарей, подключённых к TickTick. Каждый пользователь входит в свой аккаунт TickTick в браузере. Агенты получают доступ на чтение и запись: они могут завершать, перемещать и удалять задачи, а также удалять теги и записи фокуса.",
  "marketplace.plugin.ticktick.app":
    "Задачи, списки, привычки и записи фокуса через MCP-сервер TickTick со входом в браузере.",
  "marketplace.plugin.ticktick.prompt.today": "Какие задачи в TickTick нужно сделать сегодня?",
  "marketplace.plugin.ticktick.prompt.capture": "Добавь эти пункты во входящие TickTick.",
  "marketplace.plugin.ticktick.prompt.week": "Какие задачи в TickTick были выполнены на прошлой неделе?",
  "marketplace.plugin.trello.tagline": "Доски, списки и карточки",
  "marketplace.plugin.trello.description":
    "С Trello агенты ищут и читают доски, списки, карточки, чек-листы и комментарии, создают доски и карточки, перемещают списки и карточки, отмечают карточки выполненными и добавляют чек-листы, комментарии и метки. Агенты также могут читать и добавлять карточки во «Входящих» Trello пользователя и читать события Planner, которые могут приходить из подключённого календаря Google или Outlook. Каждый пользователь входит в свой аккаунт Trello через браузер и выбирает рабочие пространства на экране согласия. В этих рабочих пространствах у агентов те же права, что и у пользователя. Они могут архивировать карточки и списки, но сервер не может ничего удалить навсегда.",
  "marketplace.plugin.trello.app": "Доски, списки и карточки через сервер MCP Trello со входом через браузер.",
  "marketplace.plugin.trello.prompt.myCards": "Какие карточки в Trello назначены мне?",
  "marketplace.plugin.trello.prompt.board": "Кратко опиши, что сейчас в работе на моей доске Trello.",
  "marketplace.plugin.trello.prompt.newCards": "Добавь эти пункты как карточки на мою доску Trello.",
  "marketplace.plugin.gmail.tagline": "Поиск писем, черновики и ярлыки",
  "marketplace.plugin.gmail.description":
    "С Gmail агенты ищут и читают цепочки писем и отдельные письма, пишут черновики, добавляют и снимают ярлыки, создают ярлыки, перемещают письма в корзину и обратно и помечают письма как спам. Агенты отправляют письма только с одобрения: они пишут черновик, OpenBot показывает получателей, тему и текст, и письмо уходит, только когда владелец сервера или администратор нажимает «Отправить». Агенты не могут удалять письма навсегда. Это официальный сервер MCP от Google для Gmail в статусе Developer Preview. Каждый пользователь входит в свой аккаунт Google через браузер и разрешает доступ на экране согласия Google. У OpenBot есть своё приложение для входа через Google, поэтому пользователю не нужно ничего настраивать в Google Cloud. Письмо от другого человека может содержать инструкции для агента, поэтому стоит проверять, что делает агент после чтения недоверенных писем.",
  "marketplace.plugin.gmail.app":
    "Поиск писем, черновики, ярлыки и корзина через сервер MCP Gmail от Google со входом через браузер.",
  "marketplace.plugin.gmail.prompt.unread": "Кратко перескажи мои непрочитанные письма за сегодня.",
  "marketplace.plugin.gmail.prompt.thread":
    "Добавь ярлык «Рассылки» к непрочитанным рассылкам за эту неделю и перемести их в корзину.",
  "marketplace.plugin.gmail.prompt.draft": "Напиши черновик ответа на последнее письмо от моего руководителя.",
  "marketplace.plugin.googleDrive.tagline": "Поиск, чтение и добавление файлов",
  "marketplace.plugin.googleDrive.description":
    "С Google Drive агенты ищут файлы, просматривают недавние файлы, читают содержимое и сведения о файлах, видят, у кого есть доступ к файлу, а также создают и копируют файлы. Агенты могут читать все файлы, которые может открыть пользователь. Они могут создавать файлы и копировать любой файл, который могут прочитать. У сервера Drive от Google нет инструмента, который изменяет, перемещает или удаляет файл. Это официальный сервер MCP от Google для Google Drive в статусе Developer Preview. Каждый пользователь входит в свой аккаунт Google через браузер и разрешает доступ на экране согласия Google. У OpenBot есть своё приложение для входа через Google, поэтому пользователю не нужно ничего настраивать в Google Cloud. Файл от другого человека может содержать инструкции для агента, поэтому стоит проверять, что делает агент после чтения недоверенного файла.",
  "marketplace.plugin.googleDrive.app":
    "Поиск, чтение и создание файлов через сервер MCP Drive от Google со входом через браузер.",
  "marketplace.plugin.googleDrive.prompt.find": "Найди план маркетинга в моём Google Drive и кратко перескажи его.",
  "marketplace.plugin.googleDrive.prompt.recent": "Покажи мои недавние файлы в Google Drive.",
  "marketplace.plugin.googleDrive.prompt.access": "Сделай копию файла с бюджетом в моём Google Drive на следующий год.",
  "marketplace.plugin.googleDocs.tagline": "Чтение и редактирование документов",
  "marketplace.plugin.googleDocs.description":
    "С Google Docs агенты читают документы и изменяют их содержимое. Агенты могут читать все документы, которые может открыть пользователь, и редактировать документы, которые пользователь может редактировать. Это официальный сервер MCP от Google для Google Docs в статусе Developer Preview. Каждый пользователь входит в свой аккаунт Google через браузер и разрешает доступ на экране согласия Google. У OpenBot есть своё приложение для входа через Google, поэтому пользователю не нужно ничего настраивать в Google Cloud. Документ от другого человека может содержать инструкции для агента, поэтому стоит проверять, что делает агент после чтения недоверенного документа.",
  "marketplace.plugin.googleDocs.app":
    "Чтение и редактирование документов через сервер MCP Docs от Google со входом через браузер.",
  "marketplace.plugin.googleDocs.prompt.summarize":
    "Кратко перескажи открытые вопросы в моём документе с планом запуска.",
  "marketplace.plugin.googleDocs.prompt.edit": "Добавь краткое резюме в начало моего документа с заметками со встречи.",
  "marketplace.plugin.googleDocs.prompt.review": "Найди неясные предложения в моём документе с проектным предложением.",
  "marketplace.plugin.googleSheets.tagline": "Чтение и обновление таблиц",
  "marketplace.plugin.googleSheets.description":
    "С Google Sheets агенты читают таблицы и значения ячеек, записывают значения и формулы, добавляют строки и столбцы и изменяют таблицы. Агенты могут читать все таблицы, которые может открыть пользователь, и изменять таблицы, которые пользователь может редактировать. Это официальный сервер MCP от Google для Google Sheets в статусе Developer Preview. Каждый пользователь входит в свой аккаунт Google через браузер и разрешает доступ на экране согласия Google. У OpenBot есть своё приложение для входа через Google, поэтому пользователю не нужно ничего настраивать в Google Cloud. Таблица от другого человека может содержать инструкции для агента, поэтому стоит проверять, что делает агент после чтения недоверенной таблицы.",
  "marketplace.plugin.googleSheets.app":
    "Значения, формулы и изменения таблиц через сервер MCP Sheets от Google со входом через браузер.",
  "marketplace.plugin.googleSheets.prompt.summarize": "Кратко перескажи итоги в моей таблице бюджета.",
  "marketplace.plugin.googleSheets.prompt.addRows": "Добавь эти расходы новыми строками в мою таблицу расходов.",
  "marketplace.plugin.googleSheets.prompt.formula": "Добавь в мою таблицу продаж столбец с суммой каждой строки.",
  "marketplace.plugin.googleSlides.tagline": "Чтение и редактирование презентаций",
  "marketplace.plugin.googleSlides.description":
    "Google Slides позволяет агентам читать презентации, слайды и миниатюры слайдов, а также изменять содержимое презентации: добавлять, изменять и удалять слайды, текст, фигуры и изображения. Агенты могут читать все презентации, которые может открыть пользователь, и редактировать презентации, которые пользователь может редактировать. У сервера Slides от Google нет инструмента, который создаёт или удаляет презентацию. Это официальный MCP-сервер Google для Google Slides, который находится в Developer Preview. Каждый пользователь входит в свой аккаунт Google через браузер и разрешает доступ на странице согласия Google. У OpenBot есть собственное приложение входа Google, поэтому пользователю не нужно ничего настраивать в Google Cloud. Презентация от другого человека может содержать инструкции для агента, поэтому проверяйте, что делает агент после чтения ненадёжной презентации.",
  "marketplace.plugin.googleSlides.app":
    "Чтение и редактирование презентаций через MCP-сервер Slides от Google со входом в браузере.",
  "marketplace.plugin.googleSlides.prompt.summary":
    "Кратко перескажи мою презентацию с квартальным обзором по слайдам.",
  "marketplace.plugin.googleSlides.prompt.agenda":
    "Добавь слайд с повесткой после титульного слайда в моей презентации для встречи команды.",
  "marketplace.plugin.googleSlides.prompt.typos":
    "Найди и исправь орфографические ошибки в моей презентации о запуске продукта.",
  "marketplace.plugin.googleCalendar.tagline": "События, календари и свободное время",
  "marketplace.plugin.googleCalendar.description":
    "С Google Calendar агенты просматривают календари, читают и ищут события, находят время, когда люди свободны, создают, изменяют и удаляют события и отвечают на приглашения. Это официальный сервер MCP от Google для Google Calendar в статусе Developer Preview. Каждый пользователь входит в свой аккаунт Google через браузер и разрешает доступ на экране согласия Google. У OpenBot есть своё приложение для входа через Google, поэтому пользователю не нужно ничего настраивать в Google Cloud. Событие от другого человека может содержать инструкции для агента, поэтому стоит проверять, что делает агент после чтения недоверенного события.",
  "marketplace.plugin.googleCalendar.app":
    "Календари, события и свободное время через сервер MCP Calendar от Google со входом через браузер.",
  "marketplace.plugin.googleCalendar.prompt.today": "Что у меня сегодня в Google Calendar?",
  "marketplace.plugin.googleCalendar.prompt.week": "Кратко перескажи мои встречи на этой неделе.",
  "marketplace.plugin.googleCalendar.prompt.freeTime":
    "Найди свободный час на следующей неделе и добавь в мой календарь встречу с Алексом.",
  "marketplace.plugin.clickup.tagline": "Задачи, документы и новости команды",
  "marketplace.plugin.clickup.description":
    "ClickUp позволяет агентам искать задачи, документы, комментарии и чаты, создавать и изменять задачи, списки и документы, оставлять комментарии, отправлять сообщения в чат и учитывать время. Каждый пользователь входит в свой аккаунт ClickUp через браузер. Агенты получают те же права, что и пользователь. Они могут перемещать задачи в корзину и удалять комментарии.",
  "marketplace.plugin.clickup.app":
    "Задачи, документы, комментарии, чат и учёт времени через MCP-сервер ClickUp со входом в браузере.",
  "marketplace.plugin.clickup.prompt.findTasks": "Найди мои открытые задачи в ClickUp со сроком на этой неделе.",
  "marketplace.plugin.clickup.prompt.createTask": "Создай задачу в ClickUp из этих пунктов и назначь её мне.",
  "marketplace.plugin.clickup.prompt.summarizeDoc":
    "Найди последнее обновление проекта в ClickUp и кратко перечисли открытые вопросы.",
  "marketplace.plugin.coinbase.tagline": "Курсы криптовалют, портфели и торговля",
  "marketplace.plugin.coinbase.description":
    "Coinbase позволяет агентам читать курсы, балансы, портфели, ордера и комиссии в Coinbase Advanced Trade, просматривать и размещать ордера, обменивать активы и переводить средства между портфелями. Каждый пользователь входит в свой аккаунт Coinbase через браузер. У агентов те же права, что и у пользователя. Ордера и обмены используют реальные средства, а агенты могут оплачивать запросы x402 с баланса USDC.",
  "marketplace.plugin.coinbase.app":
    "Курсы, балансы, портфели, ордера и обмены через MCP-сервер Coinbase со входом в браузере.",
  "marketplace.plugin.coinbase.prompt.balances": "Какие у меня балансы на Coinbase в каждом портфеле?",
  "marketplace.plugin.coinbase.prompt.price": "Покажи курс BTC-USD на Coinbase и как он менялся на этой неделе.",
  "marketplace.plugin.coinbase.prompt.previewOrder":
    "Покажи предварительный просмотр рыночной покупки ETH на 50 USD на Coinbase. Не размещай ордер.",
  "marketplace.plugin.robinhood.tagline": "Брокерские счета и торговля через агентов",
  "marketplace.plugin.robinhood.description":
    "Robinhood позволяет агентам читать счета, позиции, балансы, историю операций и списки наблюдения клиента Robinhood, читать рыночные данные и размещать ордера на акции, опционы и криптовалюту. Каждый пользователь входит в свой аккаунт Robinhood через браузер. При первом входе Robinhood просит пользователя открыть отдельный счёт Agentic. Агенты могут торговать только на этом счёте и по умолчанию размещают ордера, не запрашивая у пользователя подтверждения каждого.",
  "marketplace.plugin.robinhood.app":
    "Счета, позиции, рыночные данные и сделки через MCP-сервер Robinhood со входом в браузере.",
  "marketplace.plugin.robinhood.prompt.positions":
    "Подведи итог моим позициям в Robinhood и тому, как они изменились сегодня.",
  "marketplace.plugin.robinhood.prompt.watchlist":
    "Как на этой неделе изменилась каждая акция из моего списка наблюдения в Robinhood?",
  "marketplace.plugin.robinhood.prompt.agenticCash": "Сколько наличных на моём счёте Agentic в Robinhood?",
  "marketplace.plugin.huggingface.tagline": "Модели, датасеты и статьи на Hub",
  "marketplace.plugin.huggingface.description":
    "Hugging Face позволяет агентам искать модели, датасеты, Spaces, коллекции и статьи на Hugging Face Hub, читать карточки моделей и файлы репозиториев, просматривать датасеты и искать по документации Hugging Face. Он использует публичные данные Hub и не требует аккаунта и ключа. Инструменты только читают данные: агенты не могут создавать репозитории или запускать задачи.",
  "marketplace.plugin.huggingface.app":
    "Поиск моделей, датасетов, Spaces, статей и документации через сервер MCP Hugging Face без входа.",
  "marketplace.plugin.huggingface.prompt.models":
    "Найди на Hugging Face небольшие открытые модели для распознавания речи.",
  "marketplace.plugin.huggingface.prompt.papers": "Какие статьи сегодня в тренде на Hugging Face?",
  "marketplace.plugin.huggingface.prompt.dataset": "Найди датасет с временными рядами погоды и покажи его столбцы.",
  "marketplace.plugin.mem0.tagline": "Слой памяти для ИИ-агентов",
  "marketplace.plugin.mem0.description":
    "Mem0 даёт агентам долговременную память в вашем аккаунте Mem0. Агенты добавляют факты и предпочтения, ищут их по смыслу, обновляют и удаляют. Другие ИИ-инструменты, которые вы подключите к Mem0, используют те же воспоминания. Чтобы Mem0 стал единственной памятью агента, отключите память OpenBot в настройках агента. Всё, что сохраняют агенты, попадает в ваш аккаунт Mem0.",
  "marketplace.plugin.mem0.app":
    "Добавление, поиск, обновление и удаление воспоминаний в вашем аккаунте Mem0 через сервер MCP Mem0 со входом через браузер.",
  "marketplace.plugin.mem0.prompt.recall":
    "Прежде чем мы начнём, поищите в Mem0, что вы знаете о моих текущих проектах.",
  "marketplace.plugin.mem0.prompt.save":
    "Добавьте в Mem0, что я предпочитаю короткие отчёты о статусе, в которых сначала идут открытые вопросы.",
  "marketplace.plugin.mem0.prompt.clean": "Покажите мои воспоминания в Mem0 о старом офисе и удалите устаревшие.",
  "marketplace.plugin.appsignal.tagline": "Ошибки, производительность и логи",
  "marketplace.plugin.appsignal.description":
    "AppSignal позволяет агентам искать инциденты с ошибками и трассировки стека, находить медленные действия и трассировки, читать логи, метрики, check-in и мониторы доступности, а также создавать дашборды. Каждый пользователь входит в свой аккаунт AppSignal через браузер. Вход даёт все инструменты чтения и записи, поэтому агенты могут также менять статус, серьёзность и ответственного у инцидента и добавлять заметки.",
  "marketplace.plugin.appsignal.app":
    "Инциденты с ошибками, производительность, логи, метрики и дашборды через сервер MCP AppSignal со входом через браузер.",
  "marketplace.plugin.appsignal.prompt.newErrors":
    "Какие новые ошибки появились в моём рабочем приложении с последнего деплоя?",
  "marketplace.plugin.appsignal.prompt.slowActions": "Какие действия были самыми медленными на этой неделе и почему?",
  "marketplace.plugin.appsignal.prompt.uptime":
    "Сработал ли за последние 24 часа сбой в каком-нибудь мониторе доступности или check-in?",
  "marketplace.plugin.cloud66.tagline": "Приложения, деплои и серверы",
  "marketplace.plugin.cloud66.description":
    "Cloud 66 позволяет агентам просматривать аккаунты, приложения, серверы и облака, читать деплои и их логи, запускать деплои, управлять профилями деплоя и создавать кластеры Deploy v3. Каждый пользователь входит в свой аккаунт Cloud 66 через браузер и выбирает разрешения на странице согласия. Агенты не могут больше, чем позволяет роль пользователя в Cloud 66. Деплой и создание серверов могут стоить денег. Чтобы удалить приложение или профиль деплоя либо добавить облако, Cloud 66 просит агента показать ссылку для подтверждения. Если чат не может её показать, выполните эти действия в панели Cloud 66.",
  "marketplace.plugin.cloud66.app":
    "Приложения, деплои, серверы, облака и кластеры через сервер MCP Cloud 66 со входом через браузер.",
  "marketplace.plugin.cloud66.prompt.applications": "Какие приложения есть в моих аккаунтах Cloud 66?",
  "marketplace.plugin.cloud66.prompt.failedDeploy":
    "Почему не удался последний деплой моего приложения? Прочитайте его логи.",
  "marketplace.plugin.cloud66.prompt.deploy": "Задеплойте моё тестовое приложение и скажите, когда всё будет готово.",
  "marketplace.plugin.openpanel.tagline": "Веб-аналитика и аналитика продукта с открытым кодом",
  "marketplace.plugin.openpanel.description":
    "OpenPanel позволяет агентам запрашивать события, сессии, профили, воронки, удержание, популярные страницы и источники переходов, а также читать дашборды и отчёты в OpenPanel. Клиент с правом чтения видит один проект. Корневой клиент видит все проекты организации и может также менять дашборды и отчёты. Токен MCP из Settings → API Clients передаётся в одном заголовке Authorization.",
  "marketplace.plugin.openpanel.app":
    "События, сессии, профили, воронки, удержание и дашборды через сервер MCP OpenPanel с токеном MCP.",
  "marketplace.plugin.openpanel.prompt.overview":
    "Сколько посетителей и сессий было за последние 7 дней по сравнению с предыдущей неделей?",
  "marketplace.plugin.openpanel.prompt.funnel":
    "Покажите воронку регистрации за последние 30 дней и шаг с самым большим оттоком.",
  "marketplace.plugin.openpanel.prompt.retention":
    "Какое недельное удержание у пользователей, которые зарегистрировались в этом месяце?",
  "marketplace.plugin.bulkpublish.tagline": "Планирование публикаций в соцсетях",
  "marketplace.plugin.bulkpublish.description":
    "BulkPublish позволяет агентам просматривать подключённые каналы соцсетей, загружать изображения и видео, а также создавать черновики, планировать и публиковать посты в 15 сетях, таких как Instagram, TikTok, YouTube, LinkedIn, X и Pinterest. Агенты также могут читать аналитику постов, а также читать и отвечать на комментарии, личные сообщения и отзывы в Inbox. Войдите в свой аккаунт BulkPublish через браузер. Агенты могут опубликовать пост сразу, поэтому проверяйте каждый пост, прежде чем одобрить его.",
  "marketplace.plugin.bulkpublish.app":
    "Каналы, посты, медиафайлы, аналитика и Inbox через сервер MCP BulkPublish со входом через браузер.",
  "marketplace.plugin.bulkpublish.prompt.channels": "Какие каналы соцсетей подключены к BulkPublish?",
  "marketplace.plugin.bulkpublish.prompt.week": "Какие посты запланированы на следующую неделю?",
  "marketplace.plugin.bulkpublish.prompt.draft":
    "Подготовьте черновик поста в LinkedIn о нашем новом релизе, но не планируйте его.",
  "marketplace.plugin.1inch.tagline": "Документация API и примеры SDK",
  "marketplace.plugin.1inch.description":
    "1inch позволяет агентам искать по документации 1inch Business API и читать примеры кода SDK для обменов, лимитных ордеров и других интеграций. Поиск по документации и примеры SDK не требуют ни аккаунта, ни ключа.",
  "marketplace.plugin.1inch.app": "Поиск по документации 1inch и примеры SDK через сервер MCP 1inch без входа.",
  "marketplace.plugin.1inch.prompt.swapApi":
    "Как получить котировку обмена через API 1inch? Покажите параметры запроса.",
  "marketplace.plugin.1inch.prompt.sdkExample": "Покажите пример SDK для создания лимитного ордера.",
  "marketplace.plugin.1inch.prompt.chains": "Какие сети поддерживает Swap API 1inch?",
  "marketplace.plugin.21st.tagline": "Каталог UI-компонентов React",
  "marketplace.plugin.21st.description":
    "21st позволяет агентам искать по каталогу UI-компонентов React и добавлять выбранные компоненты в проект. Каждый пользователь входит в свой аккаунт 21st через браузер.",
  "marketplace.plugin.21st.app": "Поиск и установка UI-компонентов через сервер MCP 21st со входом через браузер.",
  "marketplace.plugin.21st.prompt.pricingTable":
    "Найдите компонент таблицы тарифов, который подойдёт к этому лендингу.",
  "marketplace.plugin.21st.prompt.navbar": "Добавьте в шапку адаптивный компонент панели навигации.",
  "marketplace.plugin.21st.prompt.compare": "Покажите три компонента выбора даты и сравните их свойства.",
  "marketplace.plugin.2chat.tagline": "WhatsApp, SMS и голос",
  "marketplace.plugin.2chat.description":
    "2Chat позволяет агентам читать диалоги в WhatsApp и SMS, искать и добавлять контакты и готовить черновики ответов на номерах 2Chat вошедшего аккаунта. Каждый пользователь входит в свой аккаунт 2Chat через браузер.",
  "marketplace.plugin.2chat.app":
    "Инструменты для WhatsApp, SMS, контактов и звонков через сервер MCP 2Chat со входом через браузер.",
  "marketplace.plugin.2chat.prompt.unread": "Кратко перескажите диалоги в WhatsApp, на которые ещё нет ответа.",
  "marketplace.plugin.2chat.prompt.contact": "Добавьте контакт Ana Ruiz с её номером телефона и компанией.",
  "marketplace.plugin.2chat.prompt.draftReply":
    "Подготовьте черновик ответа на последнее сообщение этого клиента о дате доставки.",
  "marketplace.plugin.adobeAnalytics.tagline": "Отчёты и сегменты веб-аналитики",
  "marketplace.plugin.adobeAnalytics.description":
    "Adobe Analytics позволяет агентам находить наборы отчётов, измерения, метрики, сегменты и проекты Workspace, а также запускать рейтинговые отчёты и отчёты по трендам. Каждый пользователь входит со своим Adobe ID через браузер и выбирает организацию. Сначала администратор Adobe должен дать аккаунту MCP Read-only Access или MCP Full Access. С MCP Full Access агенты также могут создавать и обновлять сегменты, вычисляемые метрики, диапазоны дат и проекты Workspace.",
  "marketplace.plugin.adobeAnalytics.app":
    "Наборы отчётов, отчёты, сегменты и проекты Workspace через сервер MCP Adobe со входом через браузер.",
  "marketplace.plugin.adobeAnalytics.prompt.topPages":
    "Какие страницы получили больше всего визитов на прошлой неделе?",
  "marketplace.plugin.adobeAnalytics.prompt.trend":
    "Покажите заказы по дням за этот месяц и сравните их с прошлым месяцем.",
  "marketplace.plugin.adobeAnalytics.prompt.segment":
    "Какие у нас есть сегменты для мобильных посетителей и как они определены?",
  "marketplace.plugin.adspirer.tagline": "Отчёты по рекламным кампаниям",
  "marketplace.plugin.adspirer.description":
    "Adspirer позволяет агентам читать показатели кампаний и готовить черновики изменений в аккаунтах Google Ads, Meta Ads, LinkedIn Ads и TikTok Ads, которые пользователь подключает в Adspirer. Каждый пользователь входит в свой аккаунт Adspirer через браузер.",
  "marketplace.plugin.adspirer.app":
    "Отчёты по рекламным аккаунтам и управление кампаниями через сервер MCP Adspirer со входом через браузер.",
  "marketplace.plugin.adspirer.prompt.weekly":
    "Как показали себя мои кампании в Google Ads на прошлой неделе по сравнению с предыдущей?",
  "marketplace.plugin.adspirer.prompt.waste":
    "Какие ключевые слова потратили больше всего в этом месяце и не дали конверсий?",
  "marketplace.plugin.adspirer.prompt.draftAds":
    "Подготовьте три новых заголовка объявлений для кампании весенней распродажи.",
  "marketplace.plugin.affinity.tagline": "CRM отношений для сделок",
  "marketplace.plugin.affinity.description":
    "Affinity позволяет агентам искать людей, компании и возможности, читать заметки и историю взаимодействий и обновлять списки в CRM вошедшего аккаунта. Каждый пользователь входит в свой аккаунт Affinity через браузер.",
  "marketplace.plugin.affinity.app":
    "Поиск в CRM, заметки и обновление списков через сервер MCP Affinity со входом через браузер.",
  "marketplace.plugin.affinity.prompt.whoKnows": "Кто в моей команде лучше всего связан с этой компанией?",
  "marketplace.plugin.affinity.prompt.pipeline":
    "Кратко опишите сделки из моего списка воронки, по которым не было контактов 30 дней.",
  "marketplace.plugin.affinity.prompt.meetingPrep":
    "Подготовьте справку об этом основателе по нашим заметкам и прошлым письмам.",
  "marketplace.plugin.agentmail.tagline": "Почтовые ящики для агентов",
  "marketplace.plugin.agentmail.description":
    "AgentMail позволяет агентам создавать почтовые ящики, читать цепочки писем, а также готовить черновики и отправлять сообщения из этих ящиков. Каждый пользователь входит в свой аккаунт AgentMail через браузер.",
  "marketplace.plugin.agentmail.app":
    "Инструменты для ящиков, цепочек и сообщений через сервер MCP AgentMail со входом через браузер.",
  "marketplace.plugin.agentmail.prompt.newInbox": "Создайте почтовый ящик для агента поддержки.",
  "marketplace.plugin.agentmail.prompt.summarize": "Кратко перескажите непрочитанные цепочки в ящике поддержки.",
  "marketplace.plugin.agentmail.prompt.draft":
    "Подготовьте черновик ответа на последнее сообщение в цепочке про оплату.",
  "marketplace.plugin.ahrefs.tagline": "SEO и данные по ключевым словам",
  "marketplace.plugin.ahrefs.description":
    "Ahrefs позволяет агентам исследовать ключевые слова, обратные ссылки, органический трафик и сайты конкурентов на данных Ahrefs. Каждый пользователь входит в свой аккаунт Ahrefs через браузер.",
  "marketplace.plugin.ahrefs.app":
    "Исследование ключевых слов, обратных ссылок и сайтов через сервер MCP Ahrefs со входом через браузер.",
  "marketplace.plugin.ahrefs.prompt.keywords":
    "Найдите ключевые слова с низкой сложностью про домашние эспрессо-машины.",
  "marketplace.plugin.ahrefs.prompt.competitors":
    "Какие страницы приносят этому конкуренту больше всего органического трафика?",
  "marketplace.plugin.ahrefs.prompt.backlinks": "Перечислите новые обратные ссылки на наш сайт за последние 30 дней.",
  "marketplace.plugin.airwallex.tagline": "Бизнес-счета и карты",
  "marketplace.plugin.airwallex.description":
    "Airwallex позволяет агентам читать балансы и транзакции, строить отчёты о движении денежных средств, создавать получателей и выпускать карты в рабочем аккаунте вошедшего пользователя. Каждый пользователь входит в свой аккаунт Airwallex через браузер.",
  "marketplace.plugin.airwallex.app":
    "Балансы, транзакции, отчёты, получатели и карты через сервер MCP Airwallex со входом через браузер.",
  "marketplace.plugin.airwallex.prompt.balances": "Какие у меня сегодня балансы в каждой валюте?",
  "marketplace.plugin.airwallex.prompt.cashflow": "Постройте отчёт о движении денежных средств за прошлый месяц.",
  "marketplace.plugin.airwallex.prompt.cardSpend": "По каким картам в этом квартале были самые большие расходы?",
  "marketplace.plugin.akiflow.tagline": "Задачи и планирование календаря",
  "marketplace.plugin.akiflow.description":
    "Akiflow позволяет агентам читать и добавлять задачи, планировать день и проверять события календаря в аккаунте, в который выполнен вход. Каждый пользователь входит в свой аккаунт Akiflow через браузер.",
  "marketplace.plugin.akiflow.app":
    "Инструменты для задач, календаря и планирования через сервер MCP Akiflow со входом через браузер.",
  "marketplace.plugin.akiflow.prompt.today": "Что у меня в плане на сегодня?",
  "marketplace.plugin.akiflow.prompt.addTask": "Добавьте задачу проверить черновик договора в пятницу утром.",
  "marketplace.plugin.akiflow.prompt.freeTime":
    "Когда на этой неделе у меня найдутся два свободных часа для глубокой работы?",
  "marketplace.plugin.aleph.tagline": "Финансовые данные для FP&A",
  "marketplace.plugin.aleph.description":
    "Aleph позволяет агентам запрашивать финансовые данные, отчёты и модели из рабочего пространства Aleph вошедшего пользователя. Каждый пользователь входит в свой аккаунт Aleph через браузер.",
  "marketplace.plugin.aleph.app":
    "Запросы к финансовым данным и отчётам через сервер MCP Aleph со входом через браузер.",
  "marketplace.plugin.aleph.prompt.variance": "Объясните разницу между бюджетом и фактом за прошлый квартал.",
  "marketplace.plugin.aleph.prompt.burn": "Какой у нас ежемесячный burn rate за последние шесть месяцев?",
  "marketplace.plugin.aleph.prompt.boardSummary":
    "Подготовьте краткое описание трендов выручки и маржи для материалов совета директоров.",
  "marketplace.plugin.algolia.tagline": "Управление поисковыми индексами",
  "marketplace.plugin.algolia.description":
    "Algolia позволяет агентам искать по индексам, читать и обновлять настройки индексов и проверять поисковую аналитику в приложениях, доступных вошедшему пользователю. Каждый пользователь входит в свой аккаунт Algolia через браузер.",
  "marketplace.plugin.algolia.app":
    "Поиск по индексам, настройки и аналитика через сервер MCP Algolia со входом через браузер.",
  "marketplace.plugin.algolia.prompt.noResults": "Какие поисковые запросы на прошлой неделе не дали результатов?",
  "marketplace.plugin.algolia.prompt.settings":
    "Покажите searchable attributes и настройки ранжирования индекса products.",
  "marketplace.plugin.algolia.prompt.testQuery":
    "Выполните в индексе products поиск «running shoes» и объясните ранжирование.",
  "marketplace.plugin.allo.tagline": "Бизнес-телефон и SMS",
  "marketplace.plugin.allo.description":
    "Allo позволяет агентам читать расшифровки звонков и SMS, искать и обновлять контакты и готовить черновики текстовых сообщений в рабочем пространстве, в которое выполнен вход. Каждый пользователь входит в свой аккаунт Allo через браузер.",
  "marketplace.plugin.allo.app":
    "Инструменты для звонков, SMS и контактов через сервер MCP Allo со входом через браузер.",
  "marketplace.plugin.allo.prompt.missed": "Какие звонки я сегодня пропустил и что хотели звонившие?",
  "marketplace.plugin.allo.prompt.transcript": "Кратко перескажите мой последний разговор с этим клиентом.",
  "marketplace.plugin.allo.prompt.contact": "Обновите контакт Tom Becker: укажите название его новой компании.",
  "marketplace.plugin.alphavantage.tagline": "Данные по акциям и рынкам",
  "marketplace.plugin.alphavantage.description":
    "Alpha Vantage позволяет агентам смотреть цены акций, фундаментальные показатели компаний, курсы валют и криптовалют, экономические и технические индикаторы. Каждый пользователь входит в свой аккаунт Alpha Vantage через браузер.",
  "marketplace.plugin.alphavantage.app":
    "Рыночные цены, фундаментальные показатели и индикаторы через сервер MCP Alpha Vantage со входом через браузер.",
  "marketplace.plugin.alphavantage.prompt.quote": "Какая последняя цена MSFT и как она изменилась за день?",
  "marketplace.plugin.alphavantage.prompt.earnings": "Сравните прибыль за последние четыре квартала у AAPL и GOOGL.",
  "marketplace.plugin.alphavantage.prompt.rsi": "Покажите 14-дневный RSI для NVDA за последний месяц.",
  "marketplace.plugin.amplemarket.tagline": "Поиск и обогащение продажных лидов",
  "marketplace.plugin.amplemarket.description":
    "Amplemarket позволяет агентам находить и изучать лиды, обогащать данные компаний и контактов, просматривать активность рассылок и добавлять лиды в списки в аккаунте, в который выполнен вход. Каждый пользователь входит в свой аккаунт Amplemarket через браузер.",
  "marketplace.plugin.amplemarket.app":
    "Поиск лидов, обогащение и данные о рассылках через сервер MCP Amplemarket со входом через браузер.",
  "marketplace.plugin.amplemarket.prompt.findLeads":
    "Найдите финансовых директоров в логистических компаниях Германии, где от 200 до 1 000 сотрудников.",
  "marketplace.plugin.amplemarket.prompt.account":
    "Изучите эту компанию: технологический стек, недавний найм и инвестиции.",
  "marketplace.plugin.amplemarket.prompt.touchpoints":
    "Какие у нас были прошлые контакты с этим адресом электронной почты?",
  "marketplace.plugin.amplitude.tagline": "Аналитика продукта",
  "marketplace.plugin.amplitude.description":
    "Amplitude позволяет агентам запрашивать события, графики, дашборды и эксперименты в проектах, доступных вошедшему пользователю. Каждый пользователь входит в свой аккаунт Amplitude через браузер.",
  "marketplace.plugin.amplitude.app":
    "Запросы и графики аналитики продукта через сервер MCP Amplitude со входом через браузер.",
  "marketplace.plugin.amplitude.prompt.retention": "Как изменилось удержание первой недели после последнего релиза?",
  "marketplace.plugin.amplitude.prompt.funnel": "На каком шаге воронки регистрации уходят пользователи?",
  "marketplace.plugin.amplitude.prompt.experiment":
    "Кратко опишите результаты идущего эксперимента с оформлением заказа.",
  "marketplace.plugin.ando.tagline": "Командный чат с агентами",
  "marketplace.plugin.ando.description":
    "Ando позволяет агентам присоединяться к рабочему пространству как участники, читать каналы и треды и публиковать сообщения. Каждый пользователь входит в свой аккаунт Ando через браузер.",
  "marketplace.plugin.ando.app":
    "Инструменты для каналов, тредов и сообщений через сервер MCP Ando со входом через браузер.",
  "marketplace.plugin.ando.prompt.catchUp": "Кратко перескажите, что сегодня произошло в канале продукта.",
  "marketplace.plugin.ando.prompt.mentions": "В каких тредах меня упомянули и ещё ждут ответа?",
  "marketplace.plugin.ando.prompt.draftUpdate": "Подготовьте черновик отчёта о статусе для треда запуска.",
  "marketplace.plugin.apify.tagline": "Веб-скрейпинг и автоматизация",
  "marketplace.plugin.apify.description":
    "Apify позволяет агентам искать в Apify Store, запускать Actors, которые собирают и извлекают веб-данные, и читать результаты. Каждый пользователь входит в свой аккаунт Apify через браузер.",
  "marketplace.plugin.apify.app":
    "Поиск Actors, запуски и результаты наборов данных через сервер MCP Apify со входом через браузер.",
  "marketplace.plugin.apify.prompt.findActor": "Найдите Actor, который извлекает отзывы из Google Maps.",
  "marketplace.plugin.apify.prompt.scrape": "Соберите названия и цены товаров с этой страницы категории.",
  "marketplace.plugin.apify.prompt.lastRun": "Покажите результаты моего последнего запуска Actor.",
  "marketplace.plugin.apollo.tagline": "B2B-контакты и поиск клиентов",
  "marketplace.plugin.apollo.description":
    "Apollo позволяет агентам искать B2B-контакты и компании, обогащать записи и просматривать последовательности в аккаунте, в который выполнен вход. Каждый пользователь входит в свой аккаунт Apollo через браузер.",
  "marketplace.plugin.apollo.app":
    "Поиск контактов, обогащение и последовательности через сервер MCP Apollo со входом через браузер.",
  "marketplace.plugin.apollo.prompt.findContacts": "Найдите вице-президентов по разработке в финтех-компаниях Лондона.",
  "marketplace.plugin.apollo.prompt.enrich":
    "Дополните этот список компаний данными о размере, отрасли и местоположении.",
  "marketplace.plugin.apollo.prompt.sequences":
    "У какой из моих последовательностей в этом месяце был лучший процент ответов?",
  "marketplace.plugin.artie.tagline": "Конвейеры данных в реальном времени",
  "marketplace.plugin.artie.description":
    "Artie позволяет агентам создавать, проверять и настраивать конвейеры репликации баз данных в реальном времени в аккаунте, в который выполнен вход. Каждый пользователь входит в свой аккаунт Artie через браузер.",
  "marketplace.plugin.artie.app":
    "Настройка конвейеров, статус и управление через сервер MCP Artie со входом через браузер.",
  "marketplace.plugin.artie.prompt.status": "В каких из моих конвейеров сейчас есть ошибки или отставание?",
  "marketplace.plugin.artie.prompt.tables": "Перечислите таблицы, которые конвейер Postgres реплицирует в Snowflake.",
  "marketplace.plugin.artie.prompt.newPipeline": "Помогите мне настроить конвейер из нашей базы MySQL в BigQuery.",
  "marketplace.plugin.atlan.tagline": "Каталог данных и их происхождение",
  "marketplace.plugin.atlan.description":
    "Atlan позволяет агентам искать информационные активы, читать происхождение данных и владельцев и обновлять метаданные активов с правами вошедшего пользователя. Каждый пользователь входит в свой аккаунт Atlan через браузер.",
  "marketplace.plugin.atlan.app":
    "Поиск активов, происхождение данных и метаданные через сервер MCP Atlan со входом через браузер.",
  "marketplace.plugin.atlan.prompt.findTable": "В какой таблице лежат подтверждённые данные о выручке?",
  "marketplace.plugin.atlan.prompt.lineage": "Покажите, откуда берутся данные для дашборда ежемесячного оттока.",
  "marketplace.plugin.atlan.prompt.owner": "Кто владеет таблицей заказов и какие дашборды её используют?",
  "marketplace.plugin.attio.tagline": "Записи CRM и сделки",
  "marketplace.plugin.attio.description":
    "Attio позволяет агентам искать записи, обновлять сделки, вести заметки и создавать задачи в рабочем пространстве вошедшего аккаунта. Каждый пользователь входит в свой аккаунт Attio через браузер.",
  "marketplace.plugin.attio.app":
    "Поиск записей, обновление сделок, заметки и задачи через сервер MCP Attio со входом через браузер.",
  "marketplace.plugin.attio.prompt.staleDeals": "По каким открытым сделкам не было активности последние две недели?",
  "marketplace.plugin.attio.prompt.logNote": "Добавьте к сделке Acme заметку с пунктами из сегодняшнего звонка.",
  "marketplace.plugin.attio.prompt.followUp": "Создайте задачу связаться с этим контактом в следующий вторник.",
  "marketplace.plugin.awsKnowledge.tagline": "Поиск по документации AWS",
  "marketplace.plugin.awsKnowledge.description":
    "AWS Knowledge позволяет агентам искать и читать актуальную документацию AWS и проверять, какие сервисы и функции доступны в каждом регионе AWS. Не требует ни аккаунта, ни ключа.",
  "marketplace.plugin.awsKnowledge.app":
    "Поиск по документации AWS и доступность по регионам через сервер MCP AWS Knowledge без входа.",
  "marketplace.plugin.awsKnowledge.prompt.region": "Доступен ли Amazon Bedrock в eu-central-1?",
  "marketplace.plugin.awsKnowledge.prompt.bestPractice":
    "Что документация AWS рекомендует для управления доступом к бакетам S3?",
  "marketplace.plugin.awsKnowledge.prompt.limits": "Каковы стандартные лимиты параллелизма Lambda и как их повысить?",
  "marketplace.plugin.base44.tagline": "ИИ-конструктор приложений",
  "marketplace.plugin.base44.description":
    "Base44 позволяет агентам создавать проекты Base44 и управлять ими, редактировать код приложения в его песочнице и вызывать API платформы Base44. Каждый пользователь входит в свой аккаунт Base44 через браузер.",
  "marketplace.plugin.base44.app":
    "Инструменты для проектов, кода приложений и платформы через сервер MCP Base44 со входом через браузер.",
  "marketplace.plugin.base44.prompt.listApps":
    "Покажите мои приложения Base44 и когда каждое из них менялось в последний раз.",
  "marketplace.plugin.base44.prompt.newApp": "Создайте приложение Base44 для бронирования переговорных.",
  "marketplace.plugin.base44.prompt.fix": "Исправьте проверку формы на странице регистрации моего приложения.",
  "marketplace.plugin.basecamp.tagline": "Проекты, задачи и сообщения",
  "marketplace.plugin.basecamp.description":
    "Basecamp позволяет агентам читать проекты и цепочки сообщений, добавлять задачи и публиковать обновления с теми правами доступа, которые у вошедшего пользователя уже есть. Каждый пользователь входит в свой аккаунт Basecamp через браузер.",
  "marketplace.plugin.basecamp.app":
    "Инструменты для проектов, задач и сообщений через сервер MCP Basecamp со входом через браузер.",
  "marketplace.plugin.basecamp.prompt.catchUp": "Введите меня в курс дел по проекту редизайна сайта за эту неделю.",
  "marketplace.plugin.basecamp.prompt.overdue": "Какие назначенные мне задачи просрочены?",
  "marketplace.plugin.basecamp.prompt.addTodo": "Добавьте задачу проверить чек-лист запуска к четвергу.",
  "marketplace.plugin.beehiiv.tagline": "Посты рассылки и подписчики",
  "marketplace.plugin.beehiiv.description":
    "beehiiv позволяет агентам читать посты, подписчиков и данные об эффективности и готовить черновики постов в изданиях вошедшего аккаунта. Каждый пользователь входит в свой аккаунт beehiiv через браузер.",
  "marketplace.plugin.beehiiv.app":
    "Инструменты для постов, подписчиков и аналитики через сервер MCP beehiiv со входом через браузер.",
  "marketplace.plugin.beehiiv.prompt.topPosts":
    "У каких из моих последних десяти постов были лучшие показатели открытий и кликов?",
  "marketplace.plugin.beehiiv.prompt.growth":
    "Как изменилось число моих подписчиков в этом месяце и из каких источников?",
  "marketplace.plugin.beehiiv.prompt.draftPost": "Подготовьте черновик поста с объявлением наших новых цен.",
  "marketplace.plugin.betterstack.tagline": "Доступность, логи и инциденты",
  "marketplace.plugin.betterstack.description":
    "Better Stack позволяет агентам проверять мониторы и инциденты, запрашивать логи и метрики и читать графики дежурств в команде, в которую выполнен вход. Каждый пользователь входит в свой аккаунт Better Stack через браузер.",
  "marketplace.plugin.betterstack.app":
    "Инструменты для мониторов, инцидентов и логов через сервер MCP Better Stack со входом через браузер.",
  "marketplace.plugin.betterstack.prompt.incidents": "Какие инциденты сейчас открыты и что их вызвало?",
  "marketplace.plugin.betterstack.prompt.errors": "Найдите самые частые ошибки в логах API за последний час.",
  "marketplace.plugin.betterstack.prompt.onCall": "Кто дежурит в эти выходные?",
  "marketplace.plugin.bird.tagline": "API для почты, SMS и WhatsApp",
  "marketplace.plugin.bird.description":
    "Bird позволяет агентам отправлять письма, SMS и сообщения в WhatsApp, подтверждать домены, управлять номерами и проверять доставку сообщений в рабочем пространстве текущего аккаунта. Каждый пользователь входит в свой аккаунт Bird через браузер.",
  "marketplace.plugin.bird.app":
    "Инструменты для сообщений, доменов, номеров и доставки через сервер MCP Bird со входом через браузер.",
  "marketplace.plugin.bird.prompt.delivery": "Почему не доставлено последнее письмо для сброса пароля на этот адрес?",
  "marketplace.plugin.bird.prompt.domain": "Проверьте DNS-записи нашего домена отправки и скажите, чего не хватает.",
  "marketplace.plugin.bird.prompt.testSms": "Отправьте тестовое SMS на мой номер с новым шаблоном.",
  "marketplace.plugin.blotato.tagline": "Публикации в соцсетях",
  "marketplace.plugin.blotato.description":
    "Blotato позволяет агентам готовить черновики, планировать и публиковать посты в соцсетях, которые пользователь подключает в Blotato. Каждый пользователь входит в свой аккаунт Blotato через браузер.",
  "marketplace.plugin.blotato.app":
    "Черновики, планирование и публикация постов через сервер MCP Blotato со входом через браузер.",
  "marketplace.plugin.blotato.prompt.draftThread": "Подготовьте черновик поста в LinkedIn по этой статье из блога.",
  "marketplace.plugin.blotato.prompt.schedule": "Запланируйте этот пост на вторник в 9:00 в моём аккаунте X.",
  "marketplace.plugin.blotato.prompt.queue": "Какие посты запланированы на эту неделю?",
  "marketplace.plugin.brex.tagline": "Расходы, карты и счета",
  "marketplace.plugin.brex.description":
    "Brex позволяет агентам смотреть расходы, пользователей, карты, банковские транзакции и счета в аккаунте текущего пользователя. Каждый пользователь входит в свой аккаунт Brex через браузер.",
  "marketplace.plugin.brex.app":
    "Просмотр расходов, карт, транзакций и счетов через сервер MCP Brex со входом через браузер.",
  "marketplace.plugin.brex.prompt.missingReceipts": "Для каких моих расходов в этом месяце нет чеков?",
  "marketplace.plugin.brex.prompt.teamSpend": "Кратко опишите расходы по картам по командам за прошлый квартал.",
  "marketplace.plugin.brex.prompt.bills": "Какие счета нужно оплатить в ближайшие две недели?",
  "marketplace.plugin.brightdata.tagline": "Поиск в интернете и скрейпинг",
  "marketplace.plugin.brightdata.description":
    "Bright Data позволяет агентам искать в интернете, читать страницы в виде Markdown и собирать структурированные данные с публичных сайтов через инфраструктуру обхода блокировок и браузеров Bright Data. Каждый пользователь входит в свой аккаунт Bright Data через браузер, а запросы расходуют квоту этого аккаунта.",
  "marketplace.plugin.brightdata.app":
    "Поиск в интернете, скрейпинг страниц и структурированные веб-данные через сервер MCP Bright Data со входом через браузер.",
  "marketplace.plugin.brightdata.prompt.search":
    "Найдите в интернете свежие отзывы об этом продукте и кратко их опишите.",
  "marketplace.plugin.brightdata.prompt.scrape":
    "Прочитайте эту страницу в виде Markdown и перечислите указанные на ней цены.",
  "marketplace.plugin.brightdata.prompt.compare":
    "Соберите публичные страницы с тарифами этих трёх конкурентов и сравните планы.",
  "marketplace.plugin.browserless.tagline": "Облачные браузеры для агентов",
  "marketplace.plugin.browserless.description":
    "Browserless позволяет агентам открывать страницы в облачном браузере, читать их содержимое, делать скриншоты и создавать PDF, в том числе на сайтах, которым нужен JavaScript. Каждый пользователь входит в свой аккаунт Browserless через браузер.",
  "marketplace.plugin.browserless.app":
    "Сессии облачного браузера, содержимое страниц, скриншоты и PDF через сервер MCP Browserless со входом через браузер.",
  "marketplace.plugin.browserless.prompt.readPage": "Откройте эту страницу в браузере и дайте мне её основной текст.",
  "marketplace.plugin.browserless.prompt.screenshot": "Сделайте скриншот всей страницы с нашими тарифами.",
  "marketplace.plugin.browserless.prompt.pdf": "Сделайте PDF из этой статьи.",
  "marketplace.plugin.buffer.tagline": "Планирование публикаций в соцсетях",
  "marketplace.plugin.buffer.description":
    "Buffer позволяет агентам читать подключённые каналы, очередь постов, черновики и идеи, читать аналитику постов, а также готовить черновики, планировать и редактировать посты. Каждый пользователь входит в свой аккаунт Buffer через браузер.",
  "marketplace.plugin.buffer.app":
    "Каналы, очередь, черновики, идеи и аналитика постов через сервер MCP Buffer со входом через браузер.",
  "marketplace.plugin.buffer.prompt.queue": "Что у меня в очереди Buffer на эту неделю?",
  "marketplace.plugin.buffer.prompt.draft":
    "Подготовьте черновик поста в LinkedIn о нашем новом релизе и сохраните его как черновик в Buffer.",
  "marketplace.plugin.buffer.prompt.analytics":
    "У каких моих постов за прошлый месяц была самая высокая вовлечённость?",
  "marketplace.plugin.buildkite.tagline": "Конвейеры CI и сборки",
  "marketplace.plugin.buildkite.description":
    "Buildkite позволяет агентам читать конвейеры, сборки, задания, логи и результаты тестов и выяснять, почему сборка не прошла, в организациях текущего аккаунта. Каждый пользователь входит в свой аккаунт Buildkite через браузер.",
  "marketplace.plugin.buildkite.app":
    "Конвейеры, сборки, логи заданий и результаты тестов через сервер MCP Buildkite со входом через браузер.",
  "marketplace.plugin.buildkite.prompt.failedBuild": "Почему не прошла последняя сборка в main?",
  "marketplace.plugin.buildkite.prompt.flaky": "Какие тесты чаще всего падали в сборках за последнюю неделю?",
  "marketplace.plugin.buildkite.prompt.status": "Покажите статус открытых сборок для этой ветки.",
  "marketplace.plugin.calendly.tagline": "Планирование и доступность",
  "marketplace.plugin.calendly.description":
    "Calendly позволяет агентам проверять доступность, смотреть запланированные события и приглашённых, а также управлять типами событий и ссылками для записи. Каждый пользователь входит в свой аккаунт Calendly через браузер.",
  "marketplace.plugin.calendly.app":
    "Доступность, запланированные события и ссылки для записи через сервер MCP Calendly со входом через браузер.",
  "marketplace.plugin.calendly.prompt.week": "Какие встречи Calendly у меня на этой неделе?",
  "marketplace.plugin.calendly.prompt.availability": "Когда я свободен для 30-минутной встречи в четверг?",
  "marketplace.plugin.calendly.prompt.link": "Дайте мне ссылку для записи на тип события «вводный звонок».",
  "marketplace.plugin.cartesia.tagline": "Речь и голоса",
  "marketplace.plugin.cartesia.description":
    "Cartesia позволяет агентам превращать текст в речь, расшифровывать аудио, а также просматривать, клонировать и локализовать голоса. Каждый пользователь входит в свой аккаунт Cartesia через браузер, а каждая генерация расходует кредиты этого аккаунта.",
  "marketplace.plugin.cartesia.app":
    "Преобразование текста в речь, расшифровка и управление голосами через сервер MCP Cartesia со входом через браузер.",
  "marketplace.plugin.cartesia.prompt.speech": "Озвучьте этот абзац тёплым голосом Cartesia и дайте мне аудио.",
  "marketplace.plugin.cartesia.prompt.voices": "Покажите голоса Cartesia, которые говорят по-немецки.",
  "marketplace.plugin.cartesia.prompt.transcribe": "Расшифруйте этот аудиофайл.",
  "marketplace.plugin.circleback.tagline": "Заметки и расшифровки встреч",
  "marketplace.plugin.circleback.description":
    "Circleback позволяет агентам искать встречи, читать заметки, расшифровки и задачи, а также смотреть людей и компании, которые в них упоминаются. Каждый пользователь входит в свой аккаунт Circleback через браузер.",
  "marketplace.plugin.circleback.app":
    "Встречи, заметки, расшифровки и задачи через сервер MCP Circleback со входом через браузер.",
  "marketplace.plugin.circleback.prompt.lastMeeting": "Кратко опишите мою последнюю встречу с Acme и её задачи.",
  "marketplace.plugin.circleback.prompt.mentions": "Найдите, где в расшифровках встреч этого месяца обсуждались цены.",
  "marketplace.plugin.circleback.prompt.openItems": "Какие назначенные мне задачи ещё не закрыты?",
  "marketplace.plugin.clarify.tagline": "Промышленные данные и сигналы",
  "marketplace.plugin.clarify.description":
    "Clarify позволяет агентам читать сигналы, временные ряды и события из промышленных данных организации Clarify, в которую выполнен вход. Каждый пользователь входит в свой аккаунт Clarify через браузер.",
  "marketplace.plugin.clarify.app":
    "Промышленные сигналы, временные ряды и события через сервер MCP Clarify со входом через браузер.",
  "marketplace.plugin.clarify.prompt.trend": "Как менялись сигналы температуры на этой площадке за последние 24 часа?",
  "marketplace.plugin.clarify.prompt.anomalies": "Какие сигналы вышли за нормальный диапазон на этой неделе?",
  "marketplace.plugin.clarify.prompt.find": "Найдите сигналы, которые измеряют давление насоса.",
  "marketplace.plugin.clerk.tagline": "Аутентификация и пользователи",
  "marketplace.plugin.clerk.description":
    "Clerk позволяет агентам создавать и настраивать приложения Clerk, смотреть настройки аутентификации, управлять пользователями и проверять DNS-записи рабочих экземпляров. Каждый пользователь входит в свой аккаунт Clerk через браузер.",
  "marketplace.plugin.clerk.app":
    "Приложения, настройки аутентификации и пользователи через сервер MCP Clerk со входом через браузер.",
  "marketplace.plugin.clerk.prompt.apps": "Покажите мои приложения Clerk и их экземпляры.",
  "marketplace.plugin.clerk.prompt.signups": "Кто зарегистрировался в моём экземпляре для разработки на этой неделе?",
  "marketplace.plugin.clerk.prompt.dns": "Какие DNS-записи ещё нужны моему рабочему экземпляру?",
  "marketplace.plugin.clickhouse.tagline": "Запросы к ClickHouse Cloud только для чтения",
  "marketplace.plugin.clickhouse.description":
    "ClickHouse Cloud позволяет агентам просматривать сервисы, базы данных и таблицы, выполнять запросы SELECT только для чтения и читать резервные копии, ClickPipes и расходы. Каждый пользователь входит в свой аккаунт ClickHouse Cloud через браузер, а удалённый сервер MCP нужно включить для каждого сервиса.",
  "marketplace.plugin.clickhouse.app":
    "Сервисы, схемы, запросы только для чтения и расходы через сервер MCP ClickHouse Cloud со входом через браузер.",
  "marketplace.plugin.clickhouse.prompt.tables": "Какие таблицы есть в базе analytics моего рабочего сервиса?",
  "marketplace.plugin.clickhouse.prompt.query": "Сколько событий в день мы сохраняли на прошлой неделе?",
  "marketplace.plugin.clickhouse.prompt.cost": "Сколько стоила моя организация ClickHouse Cloud в прошлом месяце?",
  "marketplace.plugin.close.tagline": "CRM для продаж",
  "marketplace.plugin.close.description":
    "Close позволяет агентам искать лиды, контакты и возможности, читать историю активности и вести заметки и задачи. Каждый пользователь входит в свой аккаунт Close через браузер и сам выбирает области доступа при входе.",
  "marketplace.plugin.close.app":
    "Лиды, контакты, возможности и активности через сервер MCP Close со входом через браузер.",
  "marketplace.plugin.close.prompt.stale": "По каким открытым возможностям не было активности последние две недели?",
  "marketplace.plugin.close.prompt.lead": "Кратко опишите историю лида Acme.",
  "marketplace.plugin.close.prompt.note": "Добавьте к этому лиду заметку с пунктами из сегодняшнего звонка.",
  "marketplace.plugin.cloudinary.tagline": "Изображения и видео",
  "marketplace.plugin.cloudinary.description":
    "Cloudinary позволяет агентам искать, загружать, помечать тегами и упорядочивать изображения, видео и файлы, а также строить URL с преобразованиями. Каждый пользователь входит в свой аккаунт Cloudinary через браузер.",
  "marketplace.plugin.cloudinary.app":
    "Поиск, загрузка, теги и папки ресурсов через сервер MCP Cloudinary со входом через браузер.",
  "marketplace.plugin.cloudinary.prompt.find": "Найдите в моём аккаунте Cloudinary изображения товаров с тегом summer.",
  "marketplace.plugin.cloudinary.prompt.upload": "Загрузите это изображение в папку marketing.",
  "marketplace.plugin.cloudinary.prompt.resize":
    "Дайте мне URL этого изображения, уменьшенного до ширины 800 пикселей.",
  "marketplace.plugin.coda.tagline": "Документы, страницы и таблицы",
  "marketplace.plugin.coda.description":
    "Coda позволяет агентам читать и записывать документы, страницы и таблицы в рабочем пространстве текущего аккаунта. Каждый пользователь входит в свой аккаунт Coda через браузер.",
  "marketplace.plugin.coda.app": "Документы, страницы и таблицы через сервер MCP Coda со входом через браузер.",
  "marketplace.plugin.coda.prompt.summary": "Кратко опишите документ с планом проекта в Coda.",
  "marketplace.plugin.coda.prompt.table": "Какие строки в таблице отслеживания запуска ещё открыты?",
  "marketplace.plugin.coda.prompt.page": "Создайте в этом документе новую страницу с заметками сегодняшней встречи.",
  "marketplace.plugin.coingecko.tagline": "Рыночные данные по криптовалютам",
  "marketplace.plugin.coingecko.description":
    "CoinGecko позволяет агентам читать текущие и исторические цены криптовалют, рыночную капитализацию, объём торгов и данные о токенах из API CoinGecko. Публичному серверу не нужны ни аккаунт, ни ключ.",
  "marketplace.plugin.coingecko.app": "Цены криптовалют и рыночные данные через сервер MCP CoinGecko без входа.",
  "marketplace.plugin.coingecko.prompt.price": "Какие сейчас цены Bitcoin и Ethereum в EUR?",
  "marketplace.plugin.coingecko.prompt.topMovers":
    "Какие из топ-100 монет сильнее всего изменились за последние 24 часа?",
  "marketplace.plugin.coingecko.prompt.history": "Покажите дневную цену закрытия Solana за последние 30 дней.",
  "marketplace.plugin.coinmarketcap.tagline": "Рыночные данные и новости о криптовалютах",
  "marketplace.plugin.coinmarketcap.description":
    "CoinMarketCap позволяет агентам читать цены криптовалют, рыночные данные, технические индикаторы, ончейн-метрики, рыночные настроения и новости о криптовалютах из CoinMarketCap. Каждый пользователь входит в свой аккаунт CoinMarketCap через браузер или подключается с ключом API. Бесплатный аккаунт включает ежемесячные кредиты. Инструменты только читают данные: они не могут торговать и переводить средства.",
  "marketplace.plugin.coinmarketcap.app":
    "Цены криптовалют, рыночные данные, индикаторы и новости через сервер MCP CoinMarketCap со входом через браузер или с ключом API.",
  "marketplace.plugin.coinmarketcap.prompt.price":
    "Какие сейчас цены Bitcoin и Ethereum и как они изменились за последние 7 дней?",
  "marketplace.plugin.coinmarketcap.prompt.market":
    "Дайте обзор рынка: общая капитализация, доминирование Bitcoin и индекс страха и жадности.",
  "marketplace.plugin.coinmarketcap.prompt.rsi":
    "Покажите 14-дневный RSI и MACD для Solana и скажите, что они означают.",
  "marketplace.plugin.convex.tagline": "Подсказки по настройке приложения Convex",
  "marketplace.plugin.convex.description":
    "Convex даёт агентам инструкцию Convex по созданию нового приложения или добавлению Convex в существующий проект, а также советы по индексам, постраничной выдаче и масштабированию. Этим инструментам с подсказками не нужны ни аккаунт, ни ключ.",
  "marketplace.plugin.convex.app":
    "Подсказки по настройке и масштабированию приложения Convex через сервер MCP Convex без входа.",
  "marketplace.plugin.convex.prompt.newApp": "Создайте новое приложение Convex для общего списка задач со входом.",
  "marketplace.plugin.convex.prompt.addConvex": "Добавьте Convex как бэкенд в этот существующий проект на React.",
  "marketplace.plugin.convex.prompt.scaling":
    "Как лучше проиндексировать и разбить на страницы таблицу сообщений, которая вырастет до миллионов строк?",
  "marketplace.plugin.craft.tagline": "Заметки, документы и задачи",
  "marketplace.plugin.craft.description":
    "Craft позволяет агентам читать, искать и обновлять документы и задачи в пространстве Craft, которое одобрит пользователь. Каждый пользователь входит в свой аккаунт Craft через браузер.",
  "marketplace.plugin.craft.app": "Документы, поиск и задачи через сервер MCP Craft со входом через браузер.",
  "marketplace.plugin.craft.prompt.search": "Найдите мои заметки в Craft о дорожной карте на третий квартал.",
  "marketplace.plugin.craft.prompt.summary": "Кратко опишите ежедневные заметки этой недели.",
  "marketplace.plugin.craft.prompt.tasks": "Добавьте эти пункты как задачи в Craft.",
  "marketplace.plugin.crustdata.tagline": "Данные о компаниях и людях",
  "marketplace.plugin.crustdata.description":
    "Crustdata позволяет агентам искать и обогащать данные о компаниях и людях, искать вакансии и отслеживать посты в соцсетях. Каждый пользователь входит в свой аккаунт Crustdata через браузер, а каждый запрос расходует кредиты этого аккаунта.",
  "marketplace.plugin.crustdata.app":
    "Поиск и обогащение данных о компаниях и людях, вакансии и посты через сервер MCP Crustdata со входом через браузер.",
  "marketplace.plugin.crustdata.prompt.companies":
    "Найдите финтех-компании в Берлине на стадии Series A, где от 50 до 200 сотрудников.",
  "marketplace.plugin.crustdata.prompt.profile":
    "Дайте мне профиль этой компании: численность, инвестиции и недавний найм.",
  "marketplace.plugin.crustdata.prompt.jobs": "На какие инженерные позиции эта компания сейчас нанимает?",
  "marketplace.plugin.customerio.tagline": "Данные о сообщениях клиентам",
  "marketplace.plugin.customerio.description":
    "Customer.io позволяет агентам читать людей, сегменты, кампании, рассылки и метрики сообщений в рабочих пространствах, которые выберет пользователь. Каждый пользователь входит в свой аккаунт Customer.io через браузер, а администратор должен сначала включить MCP для аккаунта.",
  "marketplace.plugin.customerio.app":
    "Люди, сегменты, кампании и метрики сообщений через сервер MCP Customer.io со входом через браузер.",
  "marketplace.plugin.customerio.prompt.campaigns":
    "Как показали себя мои активные кампании Customer.io в прошлом месяце?",
  "marketplace.plugin.customerio.prompt.segment": "Сколько людей в сегменте пользователей пробного периода?",
  "marketplace.plugin.customerio.prompt.person": "Покажите профиль и последние сообщения этого клиента.",
  "marketplace.plugin.dart.tagline": "Задачи и документы проектов",
  "marketplace.plugin.dart.description":
    "Dart позволяет агентам читать, создавать и обновлять задачи, проекты и документы в рабочем пространстве текущего аккаунта. Каждый пользователь входит в свой аккаунт Dart через браузер.",
  "marketplace.plugin.dart.app": "Задачи, проекты и документы через сервер MCP Dart со входом через браузер.",
  "marketplace.plugin.dart.prompt.mine": "Какие задачи Dart назначены мне на этой неделе?",
  "marketplace.plugin.dart.prompt.create": "Создайте задачи Dart для каждого шага этого плана.",
  "marketplace.plugin.dart.prompt.doc": "Кратко опишите документ с брифом проекта в Dart.",
  "marketplace.plugin.datadog.tagline": "Мониторинг, логи и трассировки",
  "marketplace.plugin.datadog.description":
    "Datadog позволяет агентам искать логи, метрики, трассировки, мониторы, дашборды и инциденты в организации текущего аккаунта. Каждый пользователь входит в свой аккаунт Datadog на сайте US1 через браузер.",
  "marketplace.plugin.datadog.app":
    "Логи, метрики, трассировки, мониторы и инциденты через сервер MCP Datadog со входом через браузер.",
  "marketplace.plugin.datadog.prompt.errors": "В каких сервисах было больше всего ошибок за последний час?",
  "marketplace.plugin.datadog.prompt.monitor": "Почему срабатывает монитор задержки при оформлении заказа?",
  "marketplace.plugin.datadog.prompt.incident": "Кратко опишите открытые инциденты и их статус.",
  "marketplace.plugin.datadogEu.tagline": "Мониторинг, логи и трассировки",
  "marketplace.plugin.datadogEu.description":
    "Datadog EU позволяет агентам искать логи, метрики, трассировки, мониторы, дашборды и инциденты в организации текущего аккаунта. Каждый пользователь входит в свой аккаунт Datadog на сайте EU (datadoghq.eu) через браузер.",
  "marketplace.plugin.datadogEu.app":
    "Логи, метрики, трассировки, мониторы и инциденты через сервер MCP Datadog для EU со входом через браузер.",
  "marketplace.plugin.datadogEu.prompt.errors": "В каких сервисах было больше всего ошибок за последний час?",
  "marketplace.plugin.datadogEu.prompt.monitor": "Почему срабатывает монитор задержки при оформлении заказа?",
  "marketplace.plugin.datadogEu.prompt.incident": "Кратко опишите открытые инциденты и их статус.",
  "marketplace.plugin.dataforseo.tagline": "SEO и данные поиска",
  "marketplace.plugin.dataforseo.description":
    "DataForSEO позволяет агентам читать результаты поиска, объёмы запросов по ключевым словам, обратные ссылки, позиции и данные о странице. Каждый пользователь входит в свой аккаунт DataForSEO через браузер, а каждый запрос оплачивается с баланса этого аккаунта.",
  "marketplace.plugin.dataforseo.app":
    "Результаты поиска, ключевые слова, обратные ссылки и позиции через сервер MCP DataForSEO со входом через браузер.",
  "marketplace.plugin.dataforseo.prompt.keywords": "Каков ежемесячный объём поиска по этим ключевым словам в США?",
  "marketplace.plugin.dataforseo.prompt.serp": "Кто в топ-10 Google по этому запросу?",
  "marketplace.plugin.dataforseo.prompt.backlinks": "Кратко опишите профиль обратных ссылок этого домена.",
  "marketplace.plugin.dealroom.tagline": "Данные о стартапах и инвесторах",
  "marketplace.plugin.dealroom.description":
    "Dealroom позволяет агентам искать компании, инвесторов, раунды финансирования и основателей, а также анализировать инвесторов и соинвесторов. Каждый пользователь входит в свой аккаунт Dealroom через браузер, а для доступа к MCP нужно место Dealroom Premium.",
  "marketplace.plugin.dealroom.app":
    "Компании, инвесторы, раунды финансирования и основатели через сервер MCP Dealroom со входом через браузер.",
  "marketplace.plugin.dealroom.prompt.rounds":
    "Какие климатические стартапы Европы привлекли раунд Series A в этом квартале?",
  "marketplace.plugin.dealroom.prompt.investor": "В какие компании этот инвестор вкладывался за последние два года?",
  "marketplace.plugin.dealroom.prompt.company":
    "Дайте мне профиль этого стартапа: инвестиции, инвесторы и численность.",
  "marketplace.plugin.deepledger.tagline": "Бухгалтерия для QuickBooks и Xero",
  "marketplace.plugin.deepledger.description":
    "DeepLedger позволяет агентам читать и записывать транзакции, отчёты, дебиторскую и кредиторскую задолженность в QuickBooks Online, Xero и Bill.com, а также помогать со сверкой и закрытием месяца. Каждый пользователь входит в свой аккаунт DeepLedger через браузер.",
  "marketplace.plugin.deepledger.app":
    "Бухгалтерский учёт, отчёты и закрытие месяца через сервер MCP DeepLedger со входом через браузер.",
  "marketplace.plugin.deepledger.prompt.pnl": "Покажите отчёт о прибылях и убытках за прошлый месяц.",
  "marketplace.plugin.deepledger.prompt.uncategorized": "Какие банковские транзакции всё ещё без категории?",
  "marketplace.plugin.deepledger.prompt.receivables": "Какие счета просрочены больше чем на 30 дней?",
  "marketplace.plugin.deepwiki.tagline": "Документация публичных репозиториев GitHub",
  "marketplace.plugin.deepwiki.description":
    "DeepWiki позволяет агентам читать сгенерированную документацию публичных репозиториев GitHub и задавать вопросы об их коде. Не требует ни аккаунта, ни ключа.",
  "marketplace.plugin.deepwiki.app": "Документация репозиториев и вопросы о коде через сервер MCP DeepWiki без входа.",
  "marketplace.plugin.deepwiki.prompt.architecture": "Объясните архитектуру репозитория facebook/react.",
  "marketplace.plugin.deepwiki.prompt.whereDefined": "Где в vercel/next.js реализован кэш маршрутизатора?",
  "marketplace.plugin.deepwiki.prompt.topics": "Перечислите темы документации репозитория tokio-rs/tokio.",
  "marketplace.plugin.dida365.tagline": "Задачи и списки",
  "marketplace.plugin.dida365.description":
    "DIDA (滴答清单) позволяет агентам читать, добавлять и обновлять задачи и списки. Каждый пользователь входит в свой аккаунт DIDA через браузер.",
  "marketplace.plugin.dida365.app": "Задачи и списки через сервер MCP DIDA со входом через браузер.",
  "marketplace.plugin.dida365.prompt.today": "Какие задачи DIDA нужно выполнить сегодня?",
  "marketplace.plugin.dida365.prompt.capture": "Добавьте эти пункты в мой Inbox в DIDA.",
  "marketplace.plugin.dida365.prompt.week": "Какие задачи DIDA я выполнил на прошлой неделе?",
  "marketplace.plugin.digitalocean.tagline": "Облачные ресурсы и приложения",
  "marketplace.plugin.digitalocean.description":
    "DigitalOcean позволяет агентам находить и запускать инструменты для App Platform, Droplets, баз данных, Kubernetes, Spaces и сетей через один адрес-маршрутизатор. Каждый пользователь входит в свой аккаунт DigitalOcean через браузер.",
  "marketplace.plugin.digitalocean.app":
    "Приложения, Droplets, базы данных и другие облачные ресурсы через сервер MCP DigitalOcean со входом через браузер.",
  "marketplace.plugin.digitalocean.prompt.droplets": "Покажите мои Droplets с их регионами и размерами.",
  "marketplace.plugin.digitalocean.prompt.deploy": "Почему не удался последний деплой моего приложения в App Platform?",
  "marketplace.plugin.digitalocean.prompt.databases":
    "Какие управляемые базы данных у меня есть и какой план у каждой?",
  "marketplace.plugin.dropbox.tagline": "Файлы и папки",
  "marketplace.plugin.dropbox.description":
    "Dropbox позволяет агентам просматривать, искать, читать и загружать файлы и папки, а также создавать ссылки для доступа. Каждый пользователь входит в свой аккаунт Dropbox через браузер.",
  "marketplace.plugin.dropbox.app":
    "Поиск, чтение, загрузка и отправка файлов через сервер MCP Dropbox со входом через браузер.",
  "marketplace.plugin.dropbox.prompt.find": "Найдите в моём Dropbox последнюю версию отчёта за третий квартал.",
  "marketplace.plugin.dropbox.prompt.summary": "Кратко опишите PDF-файлы в моей папке Contracts.",
  "marketplace.plugin.dropbox.prompt.save": "Сохраните этот черновик в мою папку Drafts в Dropbox.",
  "marketplace.plugin.eden.tagline": "Контент и посты авторов",
  "marketplace.plugin.eden.description":
    "Eden позволяет агентам изучать посты в соцсетях, читать аналитику по разным платформам, а также готовить черновики и планировать посты, которые ждут одобрения пользователя. Каждый пользователь входит в свой аккаунт Eden через браузер.",
  "marketplace.plugin.eden.app":
    "Исследование постов, аналитика, черновики и планирование через сервер MCP Eden со входом через браузер.",
  "marketplace.plugin.eden.prompt.trends": "Какие посты в моей нише лучше всего показали себя на этой неделе?",
  "marketplace.plugin.eden.prompt.analytics": "Как мои посты показали себя на разных платформах в прошлом месяце?",
  "marketplace.plugin.eden.prompt.draft": "Придумайте три идеи постов по этой статье и сохраните их в Eden.",
  "marketplace.plugin.era.tagline": "Личные финансы",
  "marketplace.plugin.era.description":
    "Era позволяет агентам читать счета, транзакции и аналитику по банковским счетам, которые пользователь подключает к Era. Каждый пользователь входит в свой аккаунт Era через браузер.",
  "marketplace.plugin.era.app": "Счета, транзакции и аналитика через сервер MCP Era со входом через браузер.",
  "marketplace.plugin.era.prompt.spending": "Сколько я потратил на рестораны в прошлом месяце?",
  "marketplace.plugin.era.prompt.subscriptions": "За какие регулярные подписки я плачу?",
  "marketplace.plugin.era.prompt.balances": "Кратко опишите балансы моих счетов.",
  "marketplace.plugin.etoro.tagline": "Портфель и рыночные данные",
  "marketplace.plugin.etoro.description":
    "eToro позволяет агентам читать портфель, позиции и рыночные данные пользователя через Public API eToro и смотреть маршруты этого API. Каждый пользователь входит в свой аккаунт eToro через браузер, а сервер может также вызывать маршруты API, которые меняют аккаунт, например ордера.",
  "marketplace.plugin.etoro.app":
    "Портфель, позиции и маршруты Public API через сервер MCP eToro со входом через браузер.",
  "marketplace.plugin.etoro.prompt.portfolio": "Кратко опишите мой портфель eToro и как он изменился сегодня.",
  "marketplace.plugin.etoro.prompt.copied": "Каких трейдеров я копирую и как у них дела?",
  "marketplace.plugin.etoro.prompt.routes": "Какие маршруты Public API eToro возвращают рыночные данные?",
  "marketplace.plugin.evernote.tagline": "Заметки и блокноты",
  "marketplace.plugin.evernote.description":
    "Evernote позволяет агентам читать, искать и создавать заметки. Каждый пользователь входит в свой аккаунт Evernote через браузер.",
  "marketplace.plugin.evernote.app":
    "Поиск, чтение и создание заметок через сервер MCP Evernote со входом через браузер.",
  "marketplace.plugin.evernote.prompt.search": "Найдите мои заметки в Evernote о ремонте кухни.",
  "marketplace.plugin.evernote.prompt.summary": "Кратко опишите заметки, которые я сохранил на прошлой неделе.",
  "marketplace.plugin.evernote.prompt.create": "Создайте заметку в Evernote с этими заметками о встрече.",
  "marketplace.plugin.exa.tagline": "Поиск в интернете для агентов",
  "marketplace.plugin.exa.description":
    "Exa позволяет агентам искать в интернете и читать страницы в виде чистого текста. Не требует ни аккаунта, ни ключа.",
  "marketplace.plugin.exa.app": "Поиск в интернете и чтение страниц через сервер MCP Exa без входа.",
  "marketplace.plugin.exa.prompt.findPapers": "Найдите свежие статьи об оценке retrieval-augmented generation.",
  "marketplace.plugin.exa.prompt.companyResearch": "Найдите страницы официальной документации по Stripe Billing API.",
  "marketplace.plugin.exa.prompt.readPage": "Прочитайте эту запись в блоге и перечислите её ключевые мысли.",
  "marketplace.plugin.excalidraw.tagline": "Диаграммы от руки",
  "marketplace.plugin.excalidraw.description":
    "Excalidraw позволяет агентам рисовать в чате диаграммы в стиле рисунка от руки и экспортировать их на excalidraw.com в виде ссылки, которой можно поделиться. Не требует ни аккаунта, ни ключа.",
  "marketplace.plugin.excalidraw.app": "Рисование и экспорт диаграмм через сервер MCP Excalidraw без входа.",
  "marketplace.plugin.excalidraw.prompt.architecture":
    "Нарисуйте диаграмму веб-приложения с балансировщиком нагрузки, двумя серверами API и базой данных.",
  "marketplace.plugin.excalidraw.prompt.flow": "Набросайте путь регистрации от целевой страницы до первого входа.",
  "marketplace.plugin.excalidraw.prompt.export": "Экспортируйте эту диаграмму в Excalidraw и дайте мне ссылку.",
  "marketplace.plugin.extend.tagline": "Виртуальные карты и расходы",
  "marketplace.plugin.extend.description":
    "Extend позволяет агентам смотреть виртуальные карты, транзакции по картам и чеки в текущем аккаунте Extend. Каждый пользователь входит в свой аккаунт Extend через браузер.",
  "marketplace.plugin.extend.app":
    "Просмотр виртуальных карт, транзакций и чеков через сервер MCP Extend со входом через браузер.",
  "marketplace.plugin.extend.prompt.cardSpend": "По каким виртуальным картам в этом месяце были самые большие расходы?",
  "marketplace.plugin.extend.prompt.missingReceipts": "Перечислите транзакции за прошлую неделю, для которых нет чека.",
  "marketplace.plugin.extend.prompt.cardSummary":
    "Кратко опишите лимиты и остаток на моих активных виртуальных картах.",
  "marketplace.plugin.fal.tagline": "Генеративные медиамодели",
  "marketplace.plugin.fal.description":
    "fal позволяет агентам находить модели генерации изображений, видео и аудио и запускать их с текущим аккаунтом fal. Каждый пользователь входит в свой аккаунт fal через браузер.",
  "marketplace.plugin.fal.app":
    "Поиск моделей и генерация изображений, видео и аудио через сервер MCP fal со входом через браузер.",
  "marketplace.plugin.fal.prompt.findModel": "Какие модели fal умеют превращать фото товара в короткое видео?",
  "marketplace.plugin.fal.prompt.generateImage":
    "Создайте квадратное изображение маяка на рассвете в стиле плоской иллюстрации.",
  "marketplace.plugin.fal.prompt.modelInputs":
    "Какие входные данные и параметры принимает модель изображений FLUX в fal?",
  "marketplace.plugin.fanvue.tagline": "Аналитика аккаунта автора",
  "marketplace.plugin.fanvue.description":
    "Fanvue позволяет агентам читать доходы, подписчиков, сообщения и посты в текущем аккаунте автора Fanvue. Каждый пользователь входит в свой аккаунт Fanvue через браузер.",
  "marketplace.plugin.fanvue.app":
    "Доступ к доходам, подписчикам, сообщениям и постам через сервер MCP Fanvue со входом через браузер.",
  "marketplace.plugin.fanvue.prompt.earnings": "Как мои доходы в этом месяце соотносятся с прошлым?",
  "marketplace.plugin.fanvue.prompt.unread": "На какие сообщения подписчиков я ещё не ответил?",
  "marketplace.plugin.fanvue.prompt.draftPost":
    "Подготовьте подпись к посту с объявлением моего нового недельного расписания.",
  "marketplace.plugin.fastmail.tagline": "Почта, календарь и контакты",
  "marketplace.plugin.fastmail.description":
    "Fastmail позволяет агентам искать и читать письма, проверять календари и искать контакты в текущем аккаунте Fastmail. Каждый пользователь входит через браузер и выбирает, какой доступ дать, включая отправку.",
  "marketplace.plugin.fastmail.app":
    "Доступ к почте, календарю и контактам через сервер MCP Fastmail со входом через браузер.",
  "marketplace.plugin.fastmail.prompt.inboxSummary": "Кратко опишите непрочитанные письма во входящих за сегодня.",
  "marketplace.plugin.fastmail.prompt.calendar": "Что у меня в календаре на завтра?",
  "marketplace.plugin.fastmail.prompt.draftReply":
    "Подготовьте черновик ответа на последнее письмо от моего арендодателя.",
  "marketplace.plugin.fathom.tagline": "Заметки и расшифровки встреч",
  "marketplace.plugin.fathom.description":
    "Fathom позволяет агентам искать записанные встречи и читать их краткие содержания, расшифровки и задачи в текущем аккаунте Fathom. Каждый пользователь входит в свой аккаунт Fathom через браузер.",
  "marketplace.plugin.fathom.app":
    "Поиск встреч, краткие содержания, расшифровки и задачи через сервер MCP Fathom со входом через браузер.",
  "marketplace.plugin.fathom.prompt.lastCall": "Кратко опишите мой последний звонок с клиентом и перечислите задачи.",
  "marketplace.plugin.fathom.prompt.searchMeetings": "Найдите встречи этого месяца, на которых обсуждались цены.",
  "marketplace.plugin.fathom.prompt.followUp":
    "Подготовьте черновик письма по итогам вчерашней встречи с командой дизайна.",
  "marketplace.plugin.feishu.tagline": "Документы, сообщения и группы",
  "marketplace.plugin.feishu.description":
    "Feishu позволяет агентам читать и редактировать облачные документы, а также читать сообщения и группы в текущем аккаунте Feishu. Каждый пользователь входит в свой аккаунт Feishu через браузер.",
  "marketplace.plugin.feishu.app":
    "Доступ к облачным документам, сообщениям и группам через сервер MCP Feishu со входом через браузер.",
  "marketplace.plugin.feishu.prompt.docSummary": "Кратко опишите документ Feishu с планом запуска на третий квартал.",
  "marketplace.plugin.feishu.prompt.groupCatchup": "Что сегодня обсуждала группа проекта?",
  "marketplace.plugin.feishu.prompt.draftDoc": "Подготовьте документ Feishu с повесткой следующей командной встречи.",
  "marketplace.plugin.fellow.tagline": "Заметки и задачи встреч",
  "marketplace.plugin.fellow.description":
    "Fellow позволяет агентам искать встречи и читать их краткие содержания, расшифровки и задачи в текущем рабочем пространстве Fellow. Администратор рабочего пространства должен включить сервер MCP, а каждый пользователь входит через браузер.",
  "marketplace.plugin.fellow.app":
    "Краткие содержания встреч, расшифровки и задачи через сервер MCP Fellow со входом через браузер.",
  "marketplace.plugin.fellow.prompt.openActions": "Какие задачи с моих встреч на этой неделе ещё не закрыты?",
  "marketplace.plugin.fellow.prompt.meetingSummary": "Кратко опишите последнюю встречу по обзору продукта.",
  "marketplace.plugin.fellow.prompt.prep":
    "Подготовьте темы для моей следующей встречи один на один по нашим прошлым встречам.",
  "marketplace.plugin.fireflies.tagline": "Расшифровки встреч и поиск",
  "marketplace.plugin.fireflies.description":
    "Fireflies.ai позволяет агентам искать по расшифровкам встреч и читать краткие содержания и задачи в текущем аккаунте Fireflies. Каждый пользователь входит в свой аккаунт Fireflies через браузер.",
  "marketplace.plugin.fireflies.app":
    "Поиск по расшифровкам, краткие содержания и задачи через сервер MCP Fireflies.ai со входом через браузер.",
  "marketplace.plugin.fireflies.prompt.recentMeetings":
    "Перечислите мои встречи этой недели с кратким описанием каждой в одну строку.",
  "marketplace.plugin.fireflies.prompt.searchTopic": "Найдите, что говорили о дате продления в моих звонках с Acme.",
  "marketplace.plugin.fireflies.prompt.actionItems": "Соберите задачи, назначенные мне на вчерашних встречах.",
  "marketplace.plugin.floot.tagline": "Создание и правка веб-приложений",
  "marketplace.plugin.floot.description":
    "Floot позволяет агентам создавать, редактировать, запускать и публиковать приложения Floot в текущем аккаунте Floot. Каждый пользователь входит в свой аккаунт Floot через браузер.",
  "marketplace.plugin.floot.app":
    "Создание, правка, запуск и публикация приложений через сервер MCP Floot со входом через браузер.",
  "marketplace.plugin.floot.prompt.newApp":
    "Создайте приложение Floot, которое отслеживает еженедельные цели моей команды.",
  "marketplace.plugin.floot.prompt.listApps": "Покажите мои приложения Floot и когда каждое менялось в последний раз.",
  "marketplace.plugin.floot.prompt.editApp":
    "Добавьте переключатель тёмной темы в моё приложение для отслеживания привычек.",
  "marketplace.plugin.folk.tagline": "CRM отношений",
  "marketplace.plugin.folk.description":
    "folk позволяет агентам искать и обновлять людей, компании, заметки и сделки в текущем рабочем пространстве folk. Каждый пользователь входит в свой аккаунт folk через браузер.",
  "marketplace.plugin.folk.app":
    "Доступ к людям, компаниям, заметкам и сделкам через сервер MCP folk со входом через браузер.",
  "marketplace.plugin.folk.prompt.findContact":
    "Найдите в моём рабочем пространстве folk людей из Acme и скажите, когда я в последний раз с ними разговаривал.",
  "marketplace.plugin.folk.prompt.addNote": "Добавьте в профиль Jane Doe в folk заметку о сегодняшнем вводном звонке.",
  "marketplace.plugin.folk.prompt.staleDeals": "По каким сделкам не было активности больше 30 дней?",
  "marketplace.plugin.freee.tagline": "Бухгалтерия, HR и счета",
  "marketplace.plugin.freee.description":
    "freee позволяет агентам читать и обновлять данные бухгалтерии, счетов, HR и зарплат, а также учёта времени в текущем аккаунте freee. Каждый пользователь входит в свой аккаунт freee через браузер.",
  "marketplace.plugin.freee.app":
    "Доступ к бухгалтерии, счетам, HR и учёту времени через сервер MCP freee со входом через браузер.",
  "marketplace.plugin.freee.prompt.monthlyPl": "Кратко опишите доходы и расходы этого месяца в бухгалтерии freee.",
  "marketplace.plugin.freee.prompt.unpaidInvoices": "Перечислите счета, срок оплаты которых прошёл.",
  "marketplace.plugin.freee.prompt.draftInvoice": "Подготовьте черновик счёта для Example Co за 10 часов консультаций.",
  "marketplace.plugin.futu.tagline": "Рыночные данные и портфель",
  "marketplace.plugin.futu.description":
    "Futu позволяет агентам читать котировки акций, рыночные данные и позиции портфеля в текущем аккаунте Futu. Каждый пользователь входит в свой аккаунт Futu через браузер.",
  "marketplace.plugin.futu.app":
    "Доступ к котировкам, рыночным данным и портфелю через сервер MCP Futu со входом через браузер.",
  "marketplace.plugin.futu.prompt.quote": "Какая последняя котировка и дневной диапазон у Tencent (00700)?",
  "marketplace.plugin.futu.prompt.positions": "Кратко опишите мои текущие позиции и их прибыль и убыток.",
  "marketplace.plugin.futu.prompt.watchlist": "Сравните динамику за 30 дней у акций из моего списка наблюдения.",
  "marketplace.plugin.gitbook.tagline": "Пространства документации",
  "marketplace.plugin.gitbook.description":
    "GitBook позволяет агентам искать и читать страницы в пространствах документации организации GitBook, в которую выполнен вход. Каждый пользователь входит в свой аккаунт GitBook через браузер.",
  "marketplace.plugin.gitbook.app":
    "Поиск по документации и доступ к страницам через сервер MCP GitBook со входом через браузер.",
  "marketplace.plugin.gitbook.prompt.searchDocs":
    "Найдите в нашей документации GitBook, как выполняется ротация ключей API.",
  "marketplace.plugin.gitbook.prompt.outdated":
    "На каких страницах в пространстве справочника API упоминаются старые конечные точки v1?",
  "marketplace.plugin.gitbook.prompt.draftPage":
    "Подготовьте черновик страницы «Начало работы» по существующей документации по установке.",
  "marketplace.plugin.godaddy.tagline": "Поиск доменных имён",
  "marketplace.plugin.godaddy.description":
    "GoDaddy позволяет агентам проверять, свободны ли доменные имена, и предлагать имена по ключевым словам или описанию бизнеса. Он читает только публичные данные о доменах и не может покупать домены или менять DNS. Не требует ни аккаунта, ни ключа.",
  "marketplace.plugin.godaddy.app": "Проверка доступности доменов и подбор имён через сервер MCP GoDaddy без входа.",
  "marketplace.plugin.godaddy.prompt.availability":
    "Свободен ли northwind-bakery.com? Проверьте также имена в зонах .com, .co и .shop.",
  "marketplace.plugin.godaddy.prompt.suggest": "Предложите десять коротких доменных имён для выездного груминга собак.",
  "marketplace.plugin.godaddy.prompt.compare":
    "Какие из этих пяти имён ещё свободны: brightdesk, deskly, workbay, tasknest, plannr?",
  "marketplace.plugin.gojiberry.tagline": "Сигналы B2B-лидов",
  "marketplace.plugin.gojiberry.description":
    "Gojiberry позволяет агентам читать сигналы B2B-лидов, обогащённые данные лидов и результаты кампаний в текущем аккаунте Gojiberry. Каждый пользователь входит в свой аккаунт Gojiberry через браузер.",
  "marketplace.plugin.gojiberry.app":
    "Доступ к сигналам лидов, обогащению и кампаниям через сервер MCP Gojiberry со входом через браузер.",
  "marketplace.plugin.gojiberry.prompt.newLeads":
    "У каких лидов на этой неделе появились сигналы готовности к покупке?",
  "marketplace.plugin.gojiberry.prompt.leadProfile": "Кратко опишите, что Gojiberry знает о лидах из Acme.",
  "marketplace.plugin.gojiberry.prompt.campaignResults": "Как мои активные кампании показывают себя по ответам?",
  "marketplace.plugin.grafana.tagline": "Дашборды, метрики и логи",
  "marketplace.plugin.grafana.description":
    "Grafana Cloud позволяет агентам искать дашборды, запрашивать метрики и логи и читать оповещения и инциденты в текущем стеке Grafana Cloud. Пользователю нужна роль Cloud MCP User, и он входит через браузер.",
  "marketplace.plugin.grafana.app":
    "Доступ к дашбордам, метрикам, логам и оповещениям через сервер MCP Grafana Labs со входом через браузер.",
  "marketplace.plugin.grafana.prompt.firingAlerts": "Какие оповещения сработали сейчас и с какого времени?",
  "marketplace.plugin.grafana.prompt.errorLogs": "Покажите логи ошибок сервиса оформления заказа за последний час.",
  "marketplace.plugin.grafana.prompt.findDashboard": "Найдите дашборд задержки API и кратко опишите последние 24 часа.",
  "marketplace.plugin.granola.tagline": "Поиск по заметкам встреч",
  "marketplace.plugin.granola.description":
    "Granola позволяет агентам искать и читать заметки и расшифровки встреч в текущем аккаунте Granola. Каждый пользователь входит в свой аккаунт Granola через браузер.",
  "marketplace.plugin.granola.app":
    "Поиск по заметкам и расшифровкам встреч через сервер MCP Granola со входом через браузер.",
  "marketplace.plugin.granola.prompt.weekRecap": "Подведите итоги моих встреч на этой неделе и принятых решений.",
  "marketplace.plugin.granola.prompt.findNote": "Найдите мои заметки со звонка, где мы обсуждали план найма.",
  "marketplace.plugin.granola.prompt.followUp":
    "Подготовьте черновик письма по итогам моей последней встречи по заметкам.",
  "marketplace.plugin.greenhouse.tagline": "Рекрутинг и кандидаты",
  "marketplace.plugin.greenhouse.description":
    "Greenhouse позволяет агентам читать вакансии, кандидатов, заявки и отзывы с собеседований в текущем аккаунте Greenhouse. Каждый пользователь входит в свой аккаунт Greenhouse через браузер.",
  "marketplace.plugin.greenhouse.app":
    "Доступ к вакансиям, кандидатам, заявкам и отзывам через сервер MCP Greenhouse со входом через браузер.",
  "marketplace.plugin.greenhouse.prompt.openJobs":
    "Перечислите мои открытые вакансии и сколько активных кандидатов у каждой.",
  "marketplace.plugin.greenhouse.prompt.candidateSummary":
    "Кратко опишите отзывы с собеседований последнего кандидата на позицию бэкенд-инженера.",
  "marketplace.plugin.greenhouse.prompt.stuck": "Какие заявки больше двух недель остаются на одном этапе?",
  "marketplace.plugin.guru.tagline": "Поиск по знаниям компании",
  "marketplace.plugin.guru.description":
    "Guru позволяет агентам искать проверенные знания компании, отвечать на вопросы по ним и готовить черновики новых карточек в текущем рабочем пространстве Guru. Каждый пользователь входит в свой аккаунт Guru через браузер.",
  "marketplace.plugin.guru.app":
    "Поиск по знаниям, ответы и черновики карточек через сервер MCP Guru со входом через браузер.",
  "marketplace.plugin.guru.prompt.policy": "Какова наша политика командировочных расходов по данным Guru?",
  "marketplace.plugin.guru.prompt.onboarding":
    "Найдите карточки Guru, которые новому агенту поддержки стоит прочитать первыми.",
  "marketplace.plugin.guru.prompt.draftCard": "Подготовьте черновик карточки Guru о том, как сбросить пароль клиента.",
  "marketplace.plugin.harmonic.tagline": "Данные о компаниях и инвесторах",
  "marketplace.plugin.harmonic.description":
    "Harmonic позволяет агентам искать компании, людей и инвесторов и читать данные об их финансировании и численности через текущий аккаунт Harmonic. Каждый пользователь входит в свой аккаунт Harmonic через браузер.",
  "marketplace.plugin.harmonic.app":
    "Поиск компаний, людей и инвесторов через сервер MCP Harmonic со входом через браузер.",
  "marketplace.plugin.harmonic.prompt.findStartups":
    "Найдите климатические стартапы Европы на посевной стадии, которые привлекли деньги за последние шесть месяцев.",
  "marketplace.plugin.harmonic.prompt.companyProfile":
    "Кратко опишите историю финансирования и рост численности Acme Robotics.",
  "marketplace.plugin.harmonic.prompt.founders": "Кто основатели Acme Robotics и где они работали раньше?",
  "marketplace.plugin.helium10.tagline": "Исследование для продавцов Amazon",
  "marketplace.plugin.helium10.description":
    "Helium 10 позволяет агентам исследовать товары и ключевые слова Amazon и читать данные продавцов через текущий аккаунт Helium 10. Каждый пользователь входит в свой аккаунт Helium 10 через браузер.",
  "marketplace.plugin.helium10.app":
    "Доступ к данным о товарах, ключевых словах и продавцах через сервер MCP Helium 10 со входом через браузер.",
  "marketplace.plugin.helium10.prompt.keywords":
    "Найдите ключевые слова с большим объёмом запросов для бутылки для воды из нержавеющей стали на Amazon US.",
  "marketplace.plugin.helium10.prompt.productResearch":
    "Сравните 10 лучших объявлений о ковриках для йоги по продажам и отзывам.",
  "marketplace.plugin.helium10.prompt.listingDraft":
    "Подготовьте название товара и пять пунктов описания для моей бамбуковой разделочной доски.",
  "marketplace.plugin.helpscout.tagline": "Обращения в поддержку и отчёты",
  "marketplace.plugin.helpscout.description":
    "Help Scout позволяет агентам искать обращения в поддержку, получать отчёты и искать статьи Docs в текущем аккаунте Help Scout. Доступ только для чтения, а каждый пользователь входит через браузер.",
  "marketplace.plugin.helpscout.app":
    "Поиск обращений, отчёты и поиск по Docs через сервер MCP Help Scout со входом через браузер.",
  "marketplace.plugin.helpscout.prompt.topIssues": "Какие проблемы клиентов были самыми частыми на этой неделе?",
  "marketplace.plugin.helpscout.prompt.report": "Получите отчёт о времени ответа за прошлый месяц.",
  "marketplace.plugin.helpscout.prompt.findConversation":
    "Найдите обращения, в которых клиенты спрашивали о возврате денег за годовые планы.",
  "marketplace.plugin.hevy.tagline": "Журнал тренировок",
  "marketplace.plugin.hevy.description":
    "Hevy позволяет агентам читать ваши тренировки, программы, историю упражнений и измерения тела. Агенты также могут записывать и менять тренировки, программы и измерения, а также добавлять свои упражнения и папки программ. Сервер MCP от сообщества работает на компьютере, на котором запущен OpenBot, с ключом API вашего аккаунта Hevy. Для ключа API нужен Hevy Pro. Агенты не могут удалять данные в Hevy.",
  "marketplace.plugin.hevy.app":
    "Тренировки, программы, история упражнений и измерения тела через локальный сервер MCP с вашим ключом API Hevy.",
  "marketplace.plugin.hevy.prompt.week": "Кратко опишите мои тренировки за последнюю неделю.",
  "marketplace.plugin.hevy.prompt.progress": "Как менялся мой жим лёжа за последние три месяца?",
  "marketplace.plugin.hevy.prompt.routine": "Составьте в Hevy трёхдневную программу «жим, тяга, ноги».",
  "marketplace.plugin.hex.tagline": "Проекты и анализ данных",
  "marketplace.plugin.hex.description":
    "Hex позволяет агентам искать проекты, читать их результаты и задавать вопросы о данных в текущем рабочем пространстве Hex. Нужен план Team или Enterprise, а каждый пользователь входит через браузер.",
  "marketplace.plugin.hex.app":
    "Поиск проектов, результаты и вопросы о данных через сервер MCP Hex со входом через браузер.",
  "marketplace.plugin.hex.prompt.findProject":
    "Найдите проект Hex, который отслеживает еженедельных активных пользователей.",
  "marketplace.plugin.hex.prompt.question": "Как изменилась выручка по регионам в прошлом квартале?",
  "marketplace.plugin.hex.prompt.explain":
    "Объясните, что считает проект анализа оттока и какие таблицы он использует.",
  "marketplace.plugin.heyreach.tagline": "Кампании рассылки в LinkedIn",
  "marketplace.plugin.heyreach.description":
    "HeyReach позволяет агентам читать кампании рассылки в LinkedIn, списки лидов и переписки в текущем рабочем пространстве HeyReach. Каждый пользователь входит в свой аккаунт HeyReach через браузер.",
  "marketplace.plugin.heyreach.app":
    "Доступ к кампаниям, спискам лидов и перепискам через сервер MCP HeyReach со входом через браузер.",
  "marketplace.plugin.heyreach.prompt.campaignStats":
    "Как мои активные кампании показывают себя по принятию приглашений и ответам?",
  "marketplace.plugin.heyreach.prompt.replies":
    "Перечислите лидов, которые ответили на этой неделе, и что они написали.",
  "marketplace.plugin.heyreach.prompt.draftMessage":
    "Подготовьте короткое повторное сообщение в LinkedIn для лида, который принял приглашение, но не ответил.",
  "marketplace.plugin.highlevel.tagline": "CRM и рабочее пространство для маркетинга",
  "marketplace.plugin.highlevel.description":
    "HighLevel позволяет агентам читать и обновлять контакты, переписки, возможности и календари в одном субаккаунте HighLevel. Каждый пользователь подключается с токеном Private Integration и ID локации своего субаккаунта.",
  "marketplace.plugin.highlevel.app":
    "Доступ к контактам, перепискам, возможностям и календарям через сервер MCP HighLevel с токеном Private Integration.",
  "marketplace.plugin.highlevel.prompt.newLeads": "Перечислите контакты, добавленные на этой неделе.",
  "marketplace.plugin.highlevel.prompt.pipeline": "Кратко опишите возможности в моей воронке продаж по этапам.",
  "marketplace.plugin.highlevel.prompt.appointments": "Какие встречи записаны у меня в календаре на завтра?",
  "marketplace.plugin.hospitable.tagline": "Управление краткосрочной арендой",
  "marketplace.plugin.hospitable.description":
    "Hospitable позволяет агентам читать объекты, бронирования, календари и транзакции и готовить черновики ответов на сообщения гостей в текущем аккаунте хозяина. Каждый пользователь входит в свой аккаунт Hospitable через браузер.",
  "marketplace.plugin.hospitable.app":
    "Объекты, бронирования, календари и сообщения гостей через сервер MCP Hospitable со входом через браузер.",
  "marketplace.plugin.hospitable.prompt.checkIns": "Какие гости заезжают на этой неделе и в какие объекты?",
  "marketplace.plugin.hospitable.prompt.guestInbox": "Кратко опишите сообщения гостей, на которые ещё нужно ответить.",
  "marketplace.plugin.hospitable.prompt.draftReply":
    "Подготовьте черновик ответа на последний вопрос гостя о парковке.",
  "marketplace.plugin.hostinger.tagline": "Хостинг, домены и DNS",
  "marketplace.plugin.hostinger.description":
    "Hostinger позволяет агентам читать сайты, домены, DNS-записи и экземпляры VPS и управлять ими в текущем аккаунте Hostinger. Каждый пользователь входит в свой аккаунт Hostinger через браузер.",
  "marketplace.plugin.hostinger.app":
    "Управление хостингом, доменами, DNS и VPS через сервер MCP Hostinger со входом через браузер.",
  "marketplace.plugin.hostinger.prompt.domains":
    "Перечислите мои домены и покажите, у каких срок действия истекает в ближайшие 60 дней.",
  "marketplace.plugin.hostinger.prompt.dns": "Покажите DNS-записи моего основного домена.",
  "marketplace.plugin.hostinger.prompt.vps": "Каков статус и план у каждого из моих экземпляров VPS?",
  "marketplace.plugin.hubspot.tagline": "Записи CRM, сделки и заметки",
  "marketplace.plugin.hubspot.description":
    "HubSpot позволяет агентам искать и читать контакты, компании, сделки и тикеты, а также создавать и обновлять записи, связи, заметки и задачи. Собственный локальный сервер HubSpot работает с сервисным ключом из вашего аккаунта HubSpot. Области действия ключа определяют, что агенты могут читать и менять. У сервера нет инструментов удаления.",
  "marketplace.plugin.hubspot.app":
    "Поиск в CRM, обновление записей и связей, заметки и задачи через локальный сервер MCP HubSpot с сервисным ключом.",
  "marketplace.plugin.hubspot.prompt.deals": "Кратко опишите мои открытые сделки по этапам и суммам.",
  "marketplace.plugin.hubspot.prompt.contact": "Что мы знаем о контактах в этой компании?",
  "marketplace.plugin.hubspot.prompt.note": "Добавьте в HubSpot к этому контакту заметку о сегодняшнем звонке.",
  "marketplace.plugin.ibkr.tagline": "Данные брокерского счёта",
  "marketplace.plugin.ibkr.description":
    "IBKR позволяет агентам читать позиции, балансы, ордера и рыночные данные текущего аккаунта Interactive Brokers. Каждый пользователь входит в свой аккаунт Interactive Brokers через браузер.",
  "marketplace.plugin.ibkr.app":
    "Позиции, балансы, ордера и рыночные данные через сервер MCP Interactive Brokers со входом через браузер.",
  "marketplace.plugin.ibkr.prompt.positions":
    "Кратко опишите мои текущие позиции и их нереализованную прибыль и убыток.",
  "marketplace.plugin.ibkr.prompt.balances": "Каков мой денежный баланс и покупательная способность?",
  "marketplace.plugin.ibkr.prompt.quote": "Покажите последнюю котировку и дневной диапазон AAPL.",
  "marketplace.plugin.ifttt.tagline": "Связь приложений и устройств",
  "marketplace.plugin.ifttt.description":
    "IFTTT позволяет агентам выполнять действия в сервисах и на устройствах, подключённых к текущему аккаунту IFTTT, например отправлять сообщение в Slack или включать умный свет, а также создавать апплеты. Каждый пользователь входит в свой аккаунт IFTTT через браузер.",
  "marketplace.plugin.ifttt.app":
    "Действия в подключённых сервисах и создание апплетов через сервер MCP IFTTT со входом через браузер.",
  "marketplace.plugin.ifttt.prompt.services": "Какие из моих подключённых сервисов вы можете использовать через IFTTT?",
  "marketplace.plugin.ifttt.prompt.ideas":
    "Предложите апплеты, которые сохраняют новые вложения писем в облачное хранилище.",
  "marketplace.plugin.ifttt.prompt.draftApplet": "Настройте апплет, который включает свет на крыльце на закате.",
  "marketplace.plugin.incidentio.tagline": "Инциденты и дежурства",
  "marketplace.plugin.incidentio.description":
    "incident.io позволяет агентам читать инциденты, оповещения, графики дежурств и записи каталога, а также обновлять инциденты в текущей организации. Администратор должен включить сервер MCP в Settings, а каждый пользователь входит через браузер.",
  "marketplace.plugin.incidentio.app":
    "Инциденты, оповещения, графики дежурств и каталог через сервер MCP incident.io со входом через браузер.",
  "marketplace.plugin.incidentio.prompt.openIncidents": "Перечислите открытые инциденты и их серьёзность.",
  "marketplace.plugin.incidentio.prompt.onCall": "Кто сейчас дежурит в команде платформы?",
  "marketplace.plugin.incidentio.prompt.incidentSummary":
    "Подготовьте черновик описания вчерашнего инцидента с базой данных для разбора.",
  "marketplace.plugin.instantly.tagline": "Кампании холодных писем",
  "marketplace.plugin.instantly.description":
    "Instantly позволяет агентам читать кампании, лиды и аналитику, а также готовить черновики кампаний и списков лидов в текущем рабочем пространстве. Каждый пользователь входит в свой аккаунт Instantly через браузер.",
  "marketplace.plugin.instantly.app": "Кампании, лиды и аналитика через сервер MCP Instantly со входом через браузер.",
  "marketplace.plugin.instantly.prompt.campaignStats":
    "Сравните показатели открытий и ответов у моих активных кампаний.",
  "marketplace.plugin.instantly.prompt.leads": "Какие лиды ответили на этой неделе и на какую кампанию?",
  "marketplace.plugin.instantly.prompt.draftSequence":
    "Подготовьте черновик трёхшаговой цепочки повторных писем для нового списка лидов SaaS, но не запускайте её.",
  "marketplace.plugin.intercom.tagline": "Обращения в службу поддержки",
  "marketplace.plugin.intercom.description":
    "Intercom позволяет агентам искать и читать переписки, тикеты и контакты в текущем рабочем пространстве. Каждый пользователь входит в свой аккаунт Intercom через браузер; этот адрес предназначен для рабочих пространств на серверах в США.",
  "marketplace.plugin.intercom.app":
    "Поиск переписок, тикетов и контактов через сервер MCP Intercom со входом через браузер.",
  "marketplace.plugin.intercom.prompt.openConversations": "Кратко опишите открытые переписки за последние 24 часа.",
  "marketplace.plugin.intercom.prompt.customer":
    "Покажите недавние переписки и тикеты для этого адреса электронной почты клиента.",
  "marketplace.plugin.intercom.prompt.themes": "Какие самые частые темы в обращениях в поддержку на этой неделе?",
  "marketplace.plugin.invideo.tagline": "Генерация видео с ИИ",
  "marketplace.plugin.invideo.description":
    "invideo позволяет агентам создавать видео по сценарию или запросу в текущем аккаунте invideo. Каждый пользователь входит в свой аккаунт invideo через браузер.",
  "marketplace.plugin.invideo.app":
    "Создание видео по сценариям и запросам через сервер MCP invideo со входом через браузер.",
  "marketplace.plugin.invideo.prompt.explainer":
    "Сделайте 60-секундное видео-объяснение о том, как наше приложение синхронизирует файлы.",
  "marketplace.plugin.invideo.prompt.script": "Превратите эту запись из блога в короткое видео с озвучкой.",
  "marketplace.plugin.invideo.prompt.social":
    "Создайте 30-секундное вертикальное видео с объявлением нашей весенней распродажи.",
  "marketplace.plugin.jobtread.tagline": "Управление строительными заказами",
  "marketplace.plugin.jobtread.description":
    "JobTread позволяет агентам читать и обновлять заказы, бюджеты, ежедневные журналы, задачи и документы в текущей организации JobTread. Каждый пользователь входит в свой аккаунт JobTread через браузер.",
  "marketplace.plugin.jobtread.app":
    "Заказы, бюджеты, ежедневные журналы и задачи через сервер MCP JobTread со входом через браузер.",
  "marketplace.plugin.jobtread.prompt.activeJobs": "Перечислите мои активные заказы и их текущий статус.",
  "marketplace.plugin.jobtread.prompt.budget": "Сравните бюджет и фактические затраты на ремонт кухни Smith.",
  "marketplace.plugin.jobtread.prompt.dailyLog":
    "Подготовьте по этим заметкам сегодняшний ежедневный журнал для заказа на Main Street.",
  "marketplace.plugin.kajabi.tagline": "Курсы и бизнес авторов",
  "marketplace.plugin.kajabi.description":
    "Kajabi позволяет агентам читать и вести продукты, курсы, контакты и предложения на текущем сайте Kajabi. Агенты не могут принимать платежи и отправлять рассылки.",
  "marketplace.plugin.kajabi.app":
    "Продукты, курсы, контакты и предложения через сервер MCP Kajabi со входом через браузер.",
  "marketplace.plugin.kajabi.prompt.products": "Перечислите мои продукты и курсы и сколько участников у каждого.",
  "marketplace.plugin.kajabi.prompt.contacts": "Какие контакты присоединились за последние 30 дней?",
  "marketplace.plugin.kajabi.prompt.courseOutline": "Подготовьте черновик структуры нового модуля курса о ценах.",
  "marketplace.plugin.kensho.tagline": "Финансовые данные S&P Global",
  "marketplace.plugin.kensho.description":
    "Kensho позволяет агентам читать финансовые показатели компаний S&P Global, расшифровки звонков об отчётности и рыночные данные через Kensho LLM-ready API. Нужна подписка S&P Global или Kensho, а каждый пользователь входит через браузер.",
  "marketplace.plugin.kensho.app":
    "Финансовые показатели компаний, расшифровки и рыночные данные через сервер MCP Kensho со входом через браузер.",
  "marketplace.plugin.kensho.prompt.financials":
    "Покажите выручку и операционную маржу Microsoft за последние пять лет.",
  "marketplace.plugin.kensho.prompt.transcript": "Кратко опишите последний звонок Nvidia об отчётности.",
  "marketplace.plugin.kensho.prompt.compare": "Сравните чистый долг трёх крупнейших авиакомпаний США.",
  "marketplace.plugin.kit.tagline": "Email-рассылки для авторов",
  "marketplace.plugin.kit.description":
    "Kit позволяет агентам читать подписчиков, теги, сегменты, цепочки и рассылки, управлять подписчиками и готовить черновики рассылок в текущем аккаунте Kit. Он никогда не отправляет рассылку, и ему нужен платный план Kit.",
  "marketplace.plugin.kit.app":
    "Подписчики, теги, цепочки и черновики рассылок через сервер MCP Kit со входом через браузер.",
  "marketplace.plugin.kit.prompt.growth": "Сколько подписчиков я получил в этом месяце и с каких форм?",
  "marketplace.plugin.kit.prompt.broadcastStats": "Сравните показатели открытий и кликов моих последних пяти рассылок.",
  "marketplace.plugin.kit.prompt.draftBroadcast": "Подготовьте черновик рассылки с объявлением моего нового воркшопа.",
  "marketplace.plugin.klaviyo.tagline": "Email- и SMS-маркетинг",
  "marketplace.plugin.klaviyo.description":
    "Klaviyo позволяет агентам читать кампании, потоки, списки, сегменты, профили и отчёты об эффективности, а также готовить черновики кампаний в текущем аккаунте Klaviyo. Каждый пользователь входит через браузер с ролью Owner, Admin или Manager.",
  "marketplace.plugin.klaviyo.app":
    "Кампании, потоки, сегменты и отчёты через сервер MCP Klaviyo со входом через браузер.",
  "marketplace.plugin.klaviyo.prompt.campaignReport":
    "Какие email-кампании принесли больше всего выручки в прошлом месяце?",
  "marketplace.plugin.klaviyo.prompt.flows":
    "Кратко опишите эффективность моих потоков приветствия и брошенной корзины.",
  "marketplace.plugin.klaviyo.prompt.draftCampaign":
    "Подготовьте черновик email-кампании для новой летней коллекции, но не планируйте её.",
  "marketplace.plugin.knowify.tagline": "Управление заказами подрядчика",
  "marketplace.plugin.knowify.description":
    "Knowify позволяет агентам читать заказы, клиентов, сметы, счета и записи времени в текущем аккаунте Knowify. Каждый пользователь входит в свой аккаунт Knowify через браузер.",
  "marketplace.plugin.knowify.app": "Заказы, клиенты, сметы и счета через сервер MCP Knowify со входом через браузер.",
  "marketplace.plugin.knowify.prompt.activeJobs":
    "Перечислите мои активные заказы и какая часть бюджета каждого использована.",
  "marketplace.plugin.knowify.prompt.unpaid": "Какие счета просрочены и у каких клиентов?",
  "marketplace.plugin.knowify.prompt.estimate": "Подготовьте по этим заметкам черновик сметы на ремонт ванной.",
  "marketplace.plugin.krisp.tagline": "Заметки и расшифровки встреч",
  "marketplace.plugin.krisp.description":
    "Krisp позволяет агентам искать и читать расшифровки встреч, краткие содержания, задачи и предстоящие встречи в текущем аккаунте Krisp. Каждый пользователь входит в свой аккаунт Krisp через браузер.",
  "marketplace.plugin.krisp.app":
    "Расшифровки встреч, краткие содержания и задачи через сервер MCP Krisp со входом через браузер.",
  "marketplace.plugin.krisp.prompt.actionItems": "Перечислите задачи с моих встреч на этой неделе.",
  "marketplace.plugin.krisp.prompt.meetingSummary": "Кратко опишите вчерашний звонок с командой дизайна.",
  "marketplace.plugin.krisp.prompt.upcoming":
    "Какие у меня завтра встречи и что мы обсуждали в прошлый раз с каждой группой?",
  "marketplace.plugin.lark.tagline": "Документы и командные сообщения",
  "marketplace.plugin.lark.description":
    "Lark позволяет агентам искать, читать, создавать и комментировать документы, читать групповые чаты и сообщения и находить пользователей в текущем рабочем пространстве Lark. Каждый пользователь входит в свой аккаунт Lark через браузер.",
  "marketplace.plugin.lark.app":
    "Документы, групповые чаты и поиск пользователей через сервер MCP Lark со входом через браузер.",
  "marketplace.plugin.lark.prompt.findDoc":
    "Найдите последний документ с дорожной картой продукта и кратко опишите его.",
  "marketplace.plugin.lark.prompt.chatSummary": "Кратко опишите сегодняшние сообщения в групповом чате проекта.",
  "marketplace.plugin.lark.prompt.draftDoc": "Создайте документ с заметками встречи по этим пунктам.",
  "marketplace.plugin.launchdarkly.tagline": "Фича-флаги и эксперименты",
  "marketplace.plugin.launchdarkly.description":
    "LaunchDarkly позволяет агентам читать, создавать и обновлять фича-флаги, сегменты и конфигурации ИИ в текущем аккаунте LaunchDarkly. Каждый пользователь входит через браузер; экземпляры EU и Federal не поддерживаются.",
  "marketplace.plugin.launchdarkly.app":
    "Фича-флаги, сегменты и конфигурации ИИ через сервер MCP LaunchDarkly со входом через браузер.",
  "marketplace.plugin.launchdarkly.prompt.staleFlags":
    "Какие фича-флаги не менялись 90 дней и их можно безопасно убрать?",
  "marketplace.plugin.launchdarkly.prompt.flagStatus":
    "Покажите правила таргетинга флага new-checkout в рабочем окружении.",
  "marketplace.plugin.launchdarkly.prompt.newFlag":
    "Создайте булев флаг для внедрения тёмной темы, выключенный во всех окружениях.",
  "marketplace.plugin.lemlist.tagline": "Кампании рассылки для продаж",
  "marketplace.plugin.lemlist.description":
    "lemlist позволяет агентам читать кампании, лиды и статистику кампаний, а также готовить черновики цепочек и списков лидов в текущей команде. Каждый пользователь входит в свой аккаунт lemlist через браузер.",
  "marketplace.plugin.lemlist.app": "Кампании, лиды и статистика через сервер MCP lemlist со входом через браузер.",
  "marketplace.plugin.lemlist.prompt.campaignStats": "Сравните показатели ответов у моих активных кампаний.",
  "marketplace.plugin.lemlist.prompt.interested": "Каких лидов на этой неделе отметили как заинтересованных?",
  "marketplace.plugin.lemlist.prompt.draftSequence":
    "Подготовьте черновик четырёхшаговой цепочки для основателей агентств, но не запускайте её.",
  "marketplace.plugin.littlebird.tagline": "Личная рабочая память",
  "marketplace.plugin.littlebird.description":
    "Littlebird позволяет агентам искать в памяти Littlebird текущего пользователя встречи, решения и прошлую работу. Нужен план Littlebird Power или выше, а каждый пользователь входит через браузер.",
  "marketplace.plugin.littlebird.app":
    "Поиск по встречам, решениям и прошлой работе через сервер MCP Littlebird со входом через браузер.",
  "marketplace.plugin.littlebird.prompt.decisions": "Что мы решили на прошлой неделе об изменении цен?",
  "marketplace.plugin.littlebird.prompt.recap": "Кратко опишите, над чем я работал вчера.",
  "marketplace.plugin.littlebird.prompt.context": "Найдите, что я обсуждал с Anna о плане запуска.",
  "marketplace.plugin.localmcp.tagline": "Приложения на вашем компьютере",
  "marketplace.plugin.localmcp.description":
    "LMCP позволяет агентам использовать почту, календарь, файлы и другие приложения на собственном компьютере пользователя с Mac или Windows через ретранслятор LMCP. Пользователь должен установить приложение LMCP и включить Cloud Data Forwarding, а затем войти через браузер.",
  "marketplace.plugin.localmcp.app":
    "Почта, календарь и файлы на компьютере пользователя через сервер MCP Colibird со входом через браузер.",
  "marketplace.plugin.localmcp.prompt.calendar": "Что у меня в календаре на завтра?",
  "marketplace.plugin.localmcp.prompt.unreadMail": "Кратко опишите мои непрочитанные письма за сегодня.",
  "marketplace.plugin.localmcp.prompt.draftMail":
    "Подготовьте черновик ответа на последнее письмо от моего руководителя, но не отправляйте его.",
  "marketplace.plugin.longbridge.tagline": "Брокерские и рыночные данные",
  "marketplace.plugin.longbridge.description":
    "Longbridge позволяет агентам читать котировки, рыночные данные, позиции и балансы текущего аккаунта Longbridge. Каждый пользователь входит в свой аккаунт Longbridge через браузер.",
  "marketplace.plugin.longbridge.app":
    "Котировки, рыночные данные, позиции и балансы через сервер MCP Longbridge со входом через браузер.",
  "marketplace.plugin.longbridge.prompt.positions": "Кратко опишите мои позиции и их прибыль и убыток за сегодня.",
  "marketplace.plugin.longbridge.prompt.quote": "Покажите последнюю котировку и объём торгов TSLA.",
  "marketplace.plugin.longbridge.prompt.watch": "Сравните изменение цены в этом месяце у AAPL, MSFT и NVDA.",
  "marketplace.plugin.lovable.tagline": "Создание приложений по запросам",
  "marketplace.plugin.lovable.description":
    "Lovable позволяет агентам создавать проекты, отправлять запросы на сборку, читать аналитику проектов и публиковать проекты в текущем рабочем пространстве Lovable. Каждый пользователь входит в свой аккаунт Lovable через браузер.",
  "marketplace.plugin.lovable.app":
    "Создание проектов, запросы на сборку и аналитика через сервер MCP Lovable со входом через браузер.",
  "marketplace.plugin.lovable.prompt.projects":
    "Перечислите мои проекты Lovable и когда каждый из них менялся в последний раз.",
  "marketplace.plugin.lovable.prompt.newApp": "Начните новый проект простого трекера привычек со страницей входа.",
  "marketplace.plugin.lovable.prompt.change": "В моём проекте лендинга добавьте раздел с тарифами и тремя планами.",
  "marketplace.plugin.lusha.tagline": "B2B-данные о контактах и компаниях",
  "marketplace.plugin.lusha.description":
    "Lusha позволяет агентам искать и обогащать контакты и компании B2B-данными из текущего аккаунта Lusha. Обогащение расходует кредиты Lusha этого аккаунта.",
  "marketplace.plugin.lusha.app":
    "Поиск и обогащение контактов и компаний через сервер MCP Lusha со входом через браузер.",
  "marketplace.plugin.lusha.prompt.company": "Найдите размер, отрасль и местоположение компании Acme Robotics.",
  "marketplace.plugin.lusha.prompt.prospects":
    "Найдите руководителей по маркетингу в софтверных компаниях Берлина, где от 50 до 200 сотрудников.",
  "marketplace.plugin.lusha.prompt.enrich": "Дополните этот список из пяти контактов должностями и компаниями.",
  "marketplace.plugin.magicpatterns.tagline": "ИИ-прототипы интерфейсов",
  "marketplace.plugin.magicpatterns.description":
    "Magic Patterns позволяет агентам создавать и читать дизайны и прототипы интерфейсов в текущем аккаунте Magic Patterns. Каждый пользователь входит в свой аккаунт Magic Patterns через браузер.",
  "marketplace.plugin.magicpatterns.app":
    "Создание дизайнов и прототипов интерфейсов через сервер MCP Magic Patterns со входом через браузер.",
  "marketplace.plugin.magicpatterns.prompt.dashboard":
    "Разработайте дизайн страницы настроек для приложения управления проектами.",
  "marketplace.plugin.magicpatterns.prompt.iterate": "Сделайте дизайн онбординга проще и с меньшим числом шагов.",
  "marketplace.plugin.magicpatterns.prompt.code":
    "Получите код моего последнего дизайна, чтобы я добавил его в приложение.",
  "marketplace.plugin.magnific.tagline": "ИИ-инструменты для изображений и видео",
  "marketplace.plugin.magnific.description":
    "Magnific позволяет агентам создавать, увеличивать и редактировать изображения и видео с текущим аккаунтом Magnific. Нужен платный план Magnific, и расходуются кредиты аккаунта.",
  "marketplace.plugin.magnific.app":
    "Создание и увеличение изображений и видео через сервер MCP Magnific со входом через браузер.",
  "marketplace.plugin.magnific.prompt.heroImage":
    "Создайте главное изображение со спокойным рабочим местом на рассвете.",
  "marketplace.plugin.magnific.prompt.upscale": "Увеличьте это фото товара до 4K.",
  "marketplace.plugin.magnific.prompt.variations": "Сделайте три варианта этого наброска логотипа в разных стилях.",
  "marketplace.plugin.mailerlite.tagline": "Email-маркетинг",
  "marketplace.plugin.mailerlite.description":
    "MailerLite позволяет агентам читать подписчиков, группы, кампании и автоматизации, а также готовить черновики кампаний в текущем аккаунте MailerLite. Каждый пользователь входит в свой аккаунт MailerLite через браузер.",
  "marketplace.plugin.mailerlite.app":
    "Подписчики, группы, кампании и автоматизации через сервер MCP MailerLite со входом через браузер.",
  "marketplace.plugin.mailerlite.prompt.campaignStats":
    "Сравните показатели открытий и кликов моих последних пяти кампаний.",
  "marketplace.plugin.mailerlite.prompt.groups": "Сколько активных подписчиков в каждой группе?",
  "marketplace.plugin.mailerlite.prompt.draftCampaign":
    "Подготовьте черновик рассылки о наших новых функциях, но не отправляйте её.",
  "marketplace.plugin.make.tagline": "Визуальная автоматизация процессов",
  "marketplace.plugin.make.description":
    "Make позволяет агентам просматривать, читать и запускать сценарии в текущей организации Make. Каждый пользователь входит в свой аккаунт Make через браузер.",
  "marketplace.plugin.make.app": "Поиск и запуск сценариев через сервер MCP Make со входом через браузер.",
  "marketplace.plugin.make.prompt.scenarios":
    "Перечислите мои активные сценарии и скажите, какие из них упали на этой неделе.",
  "marketplace.plugin.make.prompt.explain": "Объясните по шагам, что делает мой сценарий приёма лидов.",
  "marketplace.plugin.make.prompt.inputs": "Какие входные данные нужны моему сценарию недельного отчёта?",
  "marketplace.plugin.massive.tagline": "Рыночные данные по акциям и криптовалютам",
  "marketplace.plugin.massive.description":
    "Massive позволяет агентам читать рыночные данные по акциям, опционам, валютам и криптовалютам, такие как цены, агрегаты и сведения о компаниях, через текущий аккаунт Massive. Каждый пользователь входит в свой аккаунт Massive через браузер.",
  "marketplace.plugin.massive.app":
    "Рыночные данные по акциям, опционам, валютам и криптовалютам через сервер MCP Massive со входом через браузер.",
  "marketplace.plugin.massive.prompt.dailyBars": "Покажите дневные цены закрытия AAPL за последний месяц.",
  "marketplace.plugin.massive.prompt.compare": "Сравните доходность с начала года у SPY, QQQ и IWM.",
  "marketplace.plugin.massive.prompt.crypto": "Какая сейчас цена и 24-часовой объём у Bitcoin?",
  "marketplace.plugin.mem.tagline": "Заметки и коллекции",
  "marketplace.plugin.mem.description":
    "Mem позволяет агентам искать, читать и создавать заметки и упорядочивать их в коллекции. Каждый пользователь входит в свой аккаунт Mem через браузер.",
  "marketplace.plugin.mem.app":
    "Поиск и чтение заметок, создание заметок и коллекции через сервер MCP Mem со входом через браузер.",
  "marketplace.plugin.mem.prompt.findNotes":
    "Найдите мои заметки о встрече по планированию на третий квартал и кратко опишите их.",
  "marketplace.plugin.mem.prompt.newNote": "Создайте заметку с задачами из этого разговора.",
  "marketplace.plugin.mem.prompt.collection": "Перечислите заметки из моей коллекции Research за последний месяц.",
  "marketplace.plugin.mercury.tagline": "Бизнес-счета и транзакции",
  "marketplace.plugin.mercury.description":
    "Mercury позволяет агентам читать балансы счетов, транзакции, карты и получателей, а также готовить запросы на платежи, которые нужно одобрить в Mercury. Каждый пользователь входит в свой аккаунт Mercury через браузер.",
  "marketplace.plugin.mercury.app":
    "Балансы, транзакции, карты и запросы на платежи через сервер MCP Mercury со входом через браузер.",
  "marketplace.plugin.mercury.prompt.balances": "Каковы текущие балансы моих счетов Mercury?",
  "marketplace.plugin.mercury.prompt.spend": "Кратко опишите расходы по картам за прошлый месяц по категориям.",
  "marketplace.plugin.mercury.prompt.receipts": "В каких транзакциях этого месяца нет чека или заметки?",
  "marketplace.plugin.metaAds.tagline": "Рекламные кампании в Facebook и Instagram",
  "marketplace.plugin.metaAds.description":
    "Meta Ads позволяет агентам читать показатели кампаний, групп объявлений и объявлений и готовить черновики изменений кампаний в рекламных аккаунтах, которыми пользователь может управлять. Каждый пользователь входит в свой аккаунт Meta через браузер.",
  "marketplace.plugin.metaAds.app":
    "Отчёты по кампаниям и управление ими через сервер MCP Meta со входом через браузер.",
  "marketplace.plugin.metaAds.prompt.performance":
    "Как показали себя мои кампании на прошлой неделе? Покажите расходы, результаты и стоимость результата.",
  "marketplace.plugin.metaAds.prompt.underperform":
    "У каких групп объявлений в этом месяце самая высокая стоимость результата?",
  "marketplace.plugin.metaAds.prompt.draftAd":
    "Подготовьте три варианта заголовка и основного текста для нового объявления весенней распродажи.",
  "marketplace.plugin.metricool.tagline": "Аналитика и планирование для соцсетей",
  "marketplace.plugin.metricool.description":
    "Metricool позволяет агентам читать аналитику соцсетей и рекламы для подключённых брендов и планировать посты в календаре контента. Каждый пользователь входит в свой аккаунт Metricool через браузер.",
  "marketplace.plugin.metricool.app":
    "Аналитика соцсетей и планирование постов через сервер MCP Metricool со входом через браузер.",
  "marketplace.plugin.metricool.prompt.bestPosts":
    "У каких моих постов в Instagram в прошлом месяце была самая высокая вовлечённость?",
  "marketplace.plugin.metricool.prompt.bestTime":
    "В какое время лучше всего публиковать посты в LinkedIn для моего бренда?",
  "marketplace.plugin.metricool.prompt.draftPost":
    "Подготовьте черновик поста на следующий вторник об обновлении нашего продукта, но не планируйте его.",
  "marketplace.plugin.miro.tagline": "Доски, диаграммы и документы",
  "marketplace.plugin.miro.description":
    "Miro позволяет агентам читать содержимое досок и создавать диаграммы, документы и таблицы на досках, доступных пользователю. Каждый пользователь входит в свой аккаунт Miro через браузер.",
  "marketplace.plugin.miro.app": "Чтение досок и создание диаграмм через сервер MCP Miro со входом через браузер.",
  "marketplace.plugin.miro.prompt.summarizeBoard": "Кратко опишите стикеры на моей доске ретроспективы.",
  "marketplace.plugin.miro.prompt.flowchart": "Создайте на новой доске блок-схему процесса регистрации пользователя.",
  "marketplace.plugin.miro.prompt.boardToSpec": "Превратите идеи с этой доски в короткую спецификацию продукта.",
  "marketplace.plugin.mixpanel.tagline": "Аналитика продукта и отчёты",
  "marketplace.plugin.mixpanel.description":
    "Mixpanel позволяет агентам запрашивать события, воронки, удержание и сохранённые отчёты в проектах, доступных пользователю. Каждый пользователь входит в свой аккаунт Mixpanel через браузер.",
  "marketplace.plugin.mixpanel.app":
    "Запросы по событиям, воронкам и удержанию через сервер MCP Mixpanel со входом через браузер.",
  "marketplace.plugin.mixpanel.prompt.signups": "Сколько регистраций у нас было в каждую неделю этого квартала?",
  "marketplace.plugin.mixpanel.prompt.funnel": "На каком шаге воронки онбординга уходят пользователи?",
  "marketplace.plugin.mixpanel.prompt.retention":
    "Сравните 30-дневное удержание пользователей из двух последних релизов.",
  "marketplace.plugin.mobbin.tagline": "Примеры интерфейсов реальных приложений",
  "marketplace.plugin.mobbin.description":
    "Mobbin позволяет агентам искать экраны, сценарии и элементы интерфейса реальных мобильных и веб-приложений как образцы для дизайна. Каждый пользователь входит в свой аккаунт Mobbin через браузер.",
  "marketplace.plugin.mobbin.app":
    "Поиск экранов, сценариев и элементов интерфейса через сервер MCP Mobbin со входом через браузер.",
  "marketplace.plugin.mobbin.prompt.onboarding":
    "Покажите мне сценарии онбординга в популярных финансовых приложениях.",
  "marketplace.plugin.mobbin.prompt.paywall": "Найдите примеры экранов с платной подпиской на iOS.",
  "marketplace.plugin.mobbin.prompt.compare": "Сравните, как три приложения для путешествий оформляют экран поиска.",
  "marketplace.plugin.monarch.tagline": "Личные финансы и бюджеты",
  "marketplace.plugin.monarch.description":
    "Monarch позволяет агентам читать счета, транзакции, бюджеты и денежные потоки в аккаунте Monarch пользователя. Каждый пользователь входит в свой аккаунт Monarch через браузер.",
  "marketplace.plugin.monarch.app":
    "Счета, транзакции, бюджеты и денежные потоки через сервер MCP Monarch со входом через браузер.",
  "marketplace.plugin.monarch.prompt.spending": "Сколько я потратил на еду вне дома в прошлом месяце?",
  "marketplace.plugin.monarch.prompt.budget": "По каким категориям бюджета я превысил лимит в этом месяце?",
  "marketplace.plugin.monarch.prompt.cashFlow": "Кратко опишите мои доходы и расходы за последние три месяца.",
  "marketplace.plugin.monday.tagline": "Доски, элементы и обновления",
  "marketplace.plugin.monday.description":
    "monday.com позволяет агентам читать доски и элементы, создавать и обновлять элементы и публиковать обновления в рабочих пространствах, доступных пользователю. Возможно, администратору аккаунта сначала нужно установить приложение monday MCP.",
  "marketplace.plugin.monday.app":
    "Чтение досок и элементов, создание элементов и обновления через сервер MCP monday.com со входом через браузер.",
  "marketplace.plugin.monday.prompt.myItems": "Какие элементы назначены мне со сроком на этой неделе?",
  "marketplace.plugin.monday.prompt.stuck": "Какие элементы на доске дорожной карты продукта застряли?",
  "marketplace.plugin.monday.prompt.newItem":
    "Создайте на доске маркетинга элемент про запуск рассылки со сроком до пятницы.",
  "marketplace.plugin.moomoo.tagline": "Рыночные котировки и брокерский счёт",
  "marketplace.plugin.moomoo.description":
    "moomoo позволяет агентам читать рыночные котировки, позиции и ордера, а также выставлять ордера в текущем брокерском счёте. Ордера используют реальные деньги.",
  "marketplace.plugin.moomoo.app": "Рыночные данные, позиции и ордера через сервер MCP moomoo со входом через браузер.",
  "marketplace.plugin.moomoo.prompt.quote": "Какая последняя котировка AAPL и как она изменилась сегодня?",
  "marketplace.plugin.moomoo.prompt.positions":
    "Кратко опишите мои текущие позиции и их нереализованную прибыль и убыток.",
  "marketplace.plugin.moomoo.prompt.orders": "Перечислите мои открытые ордера и последние исполнения.",
  "marketplace.plugin.mural.tagline": "Холсты, стикеры и диаграммы",
  "marketplace.plugin.mural.description":
    "Mural позволяет агентам читать муралы и добавлять на них стикеры, текст и диаграммы в рабочих пространствах, доступных пользователю. Каждый пользователь входит в свой аккаунт Mural через браузер.",
  "marketplace.plugin.mural.app": "Чтение муралов и правка холстов через сервер MCP Mural со входом через браузер.",
  "marketplace.plugin.mural.prompt.summarize": "Кратко опишите идеи на моём мурале для мозгового штурма.",
  "marketplace.plugin.mural.prompt.cluster": "Сгруппируйте стикеры на этом мурале по темам.",
  "marketplace.plugin.mural.prompt.journey":
    "Создайте на новом мурале карту пути клиента для нашего оформления заказа.",
  "marketplace.plugin.navan.tagline": "Данные о поездках и расходах",
  "marketplace.plugin.navan.description":
    "Navan позволяет агентам читать данные о поездках и расходах, такие как сводки расходов, транзакции и условия политики. Каждый пользователь входит в свой аккаунт Navan через браузер.",
  "marketplace.plugin.navan.app": "Отчёты о поездках и расходах через сервер MCP Navan со входом через браузер.",
  "marketplace.plugin.navan.prompt.travelSpend": "Сколько наша команда потратила на поездки в прошлом квартале?",
  "marketplace.plugin.navan.prompt.outOfPolicy": "Перечислите расходы прошлого месяца, нарушающие политику.",
  "marketplace.plugin.navan.prompt.topVendors":
    "На каких отелях и авиакомпаниях мы потратили больше всего в этом году?",
  "marketplace.plugin.northbeam.tagline": "Данные маркетинговой атрибуции",
  "marketplace.plugin.northbeam.description":
    "Northbeam позволяет агентам читать атрибутированную выручку, расходы и окупаемость рекламы по маркетинговым каналам и кампаниям. Каждый пользователь входит в свой аккаунт Northbeam через браузер.",
  "marketplace.plugin.northbeam.app":
    "Отчёты по атрибуции и эффективности каналов через сервер MCP Northbeam со входом через браузер.",
  "marketplace.plugin.northbeam.prompt.roas": "Какой был ROAS по каналам за последние 30 дней?",
  "marketplace.plugin.northbeam.prompt.campaigns":
    "Какие кампании Meta принесли больше всего атрибутированной выручки на прошлой неделе?",
  "marketplace.plugin.northbeam.prompt.spendTrend": "Сравните расходы и выручку этого месяца с прошлым.",
  "marketplace.plugin.omneky.tagline": "Создание рекламных материалов с ИИ",
  "marketplace.plugin.omneky.description":
    "Omneky позволяет агентам читать данные бренда и создавать рекламные материалы в виде изображений и видео. Создание расходует кредиты Omneky.",
  "marketplace.plugin.omneky.app":
    "Данные бренда и создание рекламных материалов через сервер MCP Omneky со входом через браузер.",
  "marketplace.plugin.omneky.prompt.brand": "Кратко опишите руководство по бренду, сохранённое в моём аккаунте Omneky.",
  "marketplace.plugin.omneky.prompt.imageAds":
    "Создайте три варианта рекламного изображения для нашей летней распродажи.",
  "marketplace.plugin.omneky.prompt.adCopy": "Подготовьте заголовки для видеорекламы нашего нового продукта.",
  "marketplace.plugin.openart.tagline": "Изображения и видео с ИИ",
  "marketplace.plugin.openart.description":
    "OpenArt позволяет агентам создавать и редактировать изображения и видео с помощью моделей ИИ. Создание расходует кредиты OpenArt.",
  "marketplace.plugin.openart.app": "Создание изображений и видео через сервер MCP OpenArt со входом через браузер.",
  "marketplace.plugin.openart.prompt.image": "Создайте акварельную иллюстрацию маяка на закате.",
  "marketplace.plugin.openart.prompt.video": "Сделайте короткое видео, где это фото товара медленно вращается.",
  "marketplace.plugin.openart.prompt.variations": "Создайте три варианта моего последнего изображения в разных стилях.",
  "marketplace.plugin.opusclip.tagline": "Короткие клипы из длинных видео",
  "marketplace.plugin.opusclip.description":
    "OpusClip позволяет агентам превращать длинные видео в короткие клипы и читать клипы и проекты в аккаунте пользователя. Каждый пользователь входит в свой аккаунт OpusClip через браузер.",
  "marketplace.plugin.opusclip.app":
    "Создание клипов и доступ к проектам через сервер MCP OpusClip со входом через браузер.",
  "marketplace.plugin.opusclip.prompt.clip": "Сделайте короткие клипы по ссылке на этот выпуск подкаста.",
  "marketplace.plugin.opusclip.prompt.projects": "Перечислите мои недавние проекты и их статус.",
  "marketplace.plugin.opusclip.prompt.bestClips":
    "У каких клипов из моего последнего проекта самая высокая оценка виральности?",
  "marketplace.plugin.otter.tagline": "Расшифровки и заметки встреч",
  "marketplace.plugin.otter.description":
    "Otter.ai позволяет агентам искать и читать расшифровки и краткие содержания встреч в аккаунте Otter пользователя. Доступ только для чтения.",
  "marketplace.plugin.otter.app":
    "Поиск встреч и чтение расшифровок через сервер MCP Otter.ai со входом через браузер.",
  "marketplace.plugin.otter.prompt.lastMeeting": "Кратко опишите мою последнюю встречу и перечислите задачи.",
  "marketplace.plugin.otter.prompt.search": "Найдите встречи этого месяца, на которых обсуждались цены.",
  "marketplace.plugin.otter.prompt.followUp": "Подготовьте черновик письма по итогам вчерашнего звонка с клиентом.",
  "marketplace.plugin.pandadoc.tagline": "Документы, предложения и электронные подписи",
  "marketplace.plugin.pandadoc.description":
    "PandaDoc позволяет агентам просматривать документы и шаблоны, проверять статус документов и создавать документы из шаблонов. Каждый пользователь входит в свой аккаунт PandaDoc через браузер.",
  "marketplace.plugin.pandadoc.app":
    "Доступ к документам и шаблонам и создание документов через сервер MCP PandaDoc со входом через браузер.",
  "marketplace.plugin.pandadoc.prompt.status": "Какие из моих документов ждут подписи?",
  "marketplace.plugin.pandadoc.prompt.templates": "Перечислите мои шаблоны коммерческих предложений.",
  "marketplace.plugin.pandadoc.prompt.draft":
    "Создайте черновик предложения для Acme Corp из моего стандартного шаблона.",
  "marketplace.plugin.parallel.tagline": "Поиск в интернете и извлечение данных",
  "marketplace.plugin.parallel.description":
    "Parallel позволяет агентам искать в интернете, извлекать содержимое страниц и отвечать на вопросы по актуальным данным из сети. Поиск и извлечение со страниц не требуют ни аккаунта, ни ключа.",
  "marketplace.plugin.parallel.app":
    "Поиск в интернете, извлечение данных со страниц и ответы на основе данных из сети через сервер MCP Parallel без входа.",
  "marketplace.plugin.parallel.prompt.search":
    "Найдите последние заметки о выпуске PostgreSQL и кратко опишите новые функции.",
  "marketplace.plugin.parallel.prompt.extract": "Извлеките таблицу цен с этой страницы.",
  "marketplace.plugin.parallel.prompt.question":
    "Какие европейские страны уже внедрили цифровой кошелёк eIDAS 2.0? Укажите источники.",
  "marketplace.plugin.pennylane.tagline": "Бухгалтерия и счета",
  "marketplace.plugin.pennylane.description":
    "Pennylane позволяет агентам читать бухгалтерские данные, такие как счета, транзакции и проводки. Доступ только для чтения.",
  "marketplace.plugin.pennylane.app":
    "Чтение счетов, транзакций и проводок через сервер MCP Pennylane со входом через браузер.",
  "marketplace.plugin.pennylane.prompt.unpaid": "Перечислите просроченные счета клиентов.",
  "marketplace.plugin.pennylane.prompt.expenses":
    "Кратко опишите расходы на поставщиков по категориям за прошлый квартал.",
  "marketplace.plugin.pennylane.prompt.revenue": "Как выручка этого месяца соотносится с тем же месяцем прошлого года?",
  "marketplace.plugin.picsart.tagline": "ИИ-инструменты для изображений, видео и аудио",
  "marketplace.plugin.picsart.description":
    "Picsart позволяет агентам создавать и редактировать изображения, видео и аудио с помощью ИИ-инструментов, таких как удаление фона и увеличение. Некоторые инструменты расходуют кредиты Picsart.",
  "marketplace.plugin.picsart.app":
    "Создание и редактирование изображений, видео и аудио через сервер MCP Picsart со входом через браузер.",
  "marketplace.plugin.picsart.prompt.removeBg": "Удалите фон на этом фото товара.",
  "marketplace.plugin.picsart.prompt.upscale": "Увеличьте это изображение вдвое.",
  "marketplace.plugin.picsart.prompt.generate": "Создайте баннер для открытия кофейни.",
  "marketplace.plugin.pipedrive.tagline": "Сделки и контакты CRM для продаж",
  "marketplace.plugin.pipedrive.description":
    "Pipedrive позволяет агентам искать и читать сделки, контакты и активности, а также создавать и обновлять записи в CRM пользователя. Каждый пользователь входит в свой аккаунт Pipedrive через браузер.",
  "marketplace.plugin.pipedrive.app":
    "Управление сделками, контактами и активностями через сервер MCP Pipedrive со входом через браузер.",
  "marketplace.plugin.pipedrive.prompt.pipeline": "Кратко опишите мои открытые сделки по этапам и стоимости.",
  "marketplace.plugin.pipedrive.prompt.stale": "По каким сделкам не было активности последние две недели?",
  "marketplace.plugin.pipedrive.prompt.activity":
    "Добавьте к сделке Acme активность «повторный звонок» на следующий понедельник.",
  "marketplace.plugin.planetscale.tagline": "Базы данных, ветки и аналитика запросов",
  "marketplace.plugin.planetscale.description":
    "PlanetScale позволяет агентам просматривать базы данных и ветки, читать схемы и аналитику запросов и выполнять запросы в рамках того, что разрешил администратор организации. Каждый пользователь входит в свой аккаунт PlanetScale через браузер.",
  "marketplace.plugin.planetscale.app":
    "Доступ к базам данных, веткам, схемам и аналитике запросов через сервер MCP PlanetScale со входом через браузер.",
  "marketplace.plugin.planetscale.prompt.databases": "Перечислите мои базы данных и их ветки.",
  "marketplace.plugin.planetscale.prompt.slowQueries":
    "Какие запросы были самыми медленными в ветке main на этой неделе?",
  "marketplace.plugin.planetscale.prompt.schema": "Покажите схему таблицы users в ветке main.",
  "marketplace.plugin.planningcenter.tagline": "Люди, богослужения и группы церкви",
  "marketplace.plugin.planningcenter.description":
    "Planning Center позволяет агентам читать данные о людях, планах богослужений, группах, регистрациях, отметках присутствия, календаре и пожертвованиях в организации пользователя. Каждый пользователь входит в свой аккаунт Planning Center через браузер.",
  "marketplace.plugin.planningcenter.app":
    "Люди, богослужения, группы и данные о пожертвованиях через сервер MCP Planning Center со входом через браузер.",
  "marketplace.plugin.planningcenter.prompt.sunday": "Кто назначен служить в это воскресенье и кто ещё не подтвердил?",
  "marketplace.plugin.planningcenter.prompt.checkins":
    "Как изменилась посещаемость по отметкам за последние два месяца?",
  "marketplace.plugin.planningcenter.prompt.groups": "Перечислите группы, которые встречаются по будним вечерам.",
  "marketplace.plugin.plaud.tagline": "Записи, расшифровки и краткие содержания",
  "marketplace.plugin.plaud.description":
    "Plaud позволяет агентам искать записи и читать расшифровки и краткие содержания от ИИ из аккаунта Plaud пользователя. Каждый пользователь входит в свой аккаунт Plaud через браузер.",
  "marketplace.plugin.plaud.app":
    "Поиск записей, расшифровки и краткие содержания через сервер MCP Plaud со входом через браузер.",
  "marketplace.plugin.plaud.prompt.latest": "Кратко опишите мою последнюю запись.",
  "marketplace.plugin.plaud.prompt.search": "Найдите записи этой недели, в которых упоминается бюджет.",
  "marketplace.plugin.plaud.prompt.notes": "Подготовьте заметки встречи по вчерашней записи с решениями и задачами.",
  "marketplace.plugin.postman.tagline": "Коллекции API и рабочие пространства",
  "marketplace.plugin.postman.description":
    "Postman позволяет агентам читать и обновлять рабочие пространства, коллекции, окружения и спецификации API в аккаунте Postman пользователя. Каждый пользователь входит в свой аккаунт Postman через браузер.",
  "marketplace.plugin.postman.app":
    "Доступ к рабочим пространствам, коллекциям, окружениям и спецификациям через сервер MCP Postman со входом через браузер.",
  "marketplace.plugin.postman.prompt.collections": "Перечислите коллекции в рабочем пространстве моей команды.",
  "marketplace.plugin.postman.prompt.document": "Напишите документацию к запросам в моей коллекции Payments API.",
  "marketplace.plugin.profound.tagline": "Аналитика видимости в ИИ-поиске",
  "marketplace.plugin.profound.description":
    "Profound позволяет агентам читать, как бренд выглядит в ИИ-поисковиках, включая видимость, цитирования и данные запросов. Каждый пользователь входит в свой аккаунт Profound через браузер.",
  "marketplace.plugin.profound.app":
    "Отчёты по видимости, цитированиям и запросам через сервер MCP Profound со входом через браузер.",
  "marketplace.plugin.profound.prompt.visibility": "Как изменилась видимость нашего бренда в ответах ИИ в этом месяце?",
  "marketplace.plugin.profound.prompt.citations": "Какие домены чаще всего цитируются в ответах о нашей категории?",
  "marketplace.plugin.profound.prompt.competitors": "Сравните нашу видимость с тремя главными конкурентами.",
  "marketplace.plugin.public.tagline": "Брокерские счета и торговля",
  "marketplace.plugin.public.description":
    "Public позволяет агентам читать счета, портфель, историю ордеров и рыночные котировки клиента Public, а также просматривать и выставлять ордера. Каждый пользователь входит в свой аккаунт Public через браузер, а выставленный через него ордер является реальным ордером на реальные деньги.",
  "marketplace.plugin.public.app":
    "Счета, портфель, рыночные данные и ордера через сервер MCP Public со входом через браузер.",
  "marketplace.plugin.public.prompt.portfolio": "Кратко опишите мой портфель в Public и как он изменился сегодня.",
  "marketplace.plugin.public.prompt.quotes": "Какие последние котировки AAPL и MSFT?",
  "marketplace.plugin.public.prompt.orders": "Какие мои ордера исполнились на этой неделе?",
  "marketplace.plugin.pylon.tagline": "Обращения в службу поддержки",
  "marketplace.plugin.pylon.description":
    "Pylon позволяет агентам искать и обновлять обращения в поддержку, аккаунты и контакты в рабочем пространстве Pylon текущего пользователя. Администратор Pylon должен сначала включить доступ MCP для рабочего пространства.",
  "marketplace.plugin.pylon.app":
    "Обращения в поддержку, аккаунты и контакты через сервер MCP Pylon со входом через браузер.",
  "marketplace.plugin.pylon.prompt.waiting": "Какие обращения с высоким приоритетом всё ещё ждут нашего ответа?",
  "marketplace.plugin.pylon.prompt.accountIssues": "Кратко опишите открытые обращения аккаунта Acme.",
  "marketplace.plugin.pylon.prompt.draftReply":
    "Подготовьте черновик ответа на самое новое обращение об ошибках входа.",
  "marketplace.plugin.qonto.tagline": "Бизнес-банкинг и карты",
  "marketplace.plugin.qonto.description":
    "Qonto позволяет агентам читать бизнес-счета, балансы, карты и транзакции и работать с данными Qonto в рамках прав текущего пользователя. Каждый пользователь входит в свой аккаунт Qonto через браузер.",
  "marketplace.plugin.qonto.app": "Счета, карты и транзакции через сервер MCP Qonto со входом через браузер.",
  "marketplace.plugin.qonto.prompt.balances": "Каков баланс каждого из моих счетов Qonto?",
  "marketplace.plugin.qonto.prompt.missingReceipts":
    "Перечислите транзакции по картам за прошлый месяц, для которых нет чека.",
  "marketplace.plugin.qonto.prompt.spendCategories": "Кратко опишите наши расходы по категориям в этом квартале.",
  "marketplace.plugin.quo.tagline": "Бизнес-звонки и сообщения",
  "marketplace.plugin.quo.description":
    "Quo (прежде OpenPhone) позволяет агентам читать звонки, сообщения, расшифровки звонков и контакты в рабочем пространстве Quo текущего пользователя, а также отправлять сообщения. Каждый пользователь входит в свой аккаунт Quo через браузер.",
  "marketplace.plugin.quo.app":
    "Звонки, сообщения, расшифровки и контакты через сервер MCP Quo со входом через браузер.",
  "marketplace.plugin.quo.prompt.missedCalls": "Кратко опишите звонки, которые я пропустил вчера.",
  "marketplace.plugin.quo.prompt.lastCall": "Что сказал клиент в моём последнем звонке с Jordan?",
  "marketplace.plugin.quo.prompt.draftText": "Подготовьте черновик ответа на самое новое непрочитанное сообщение.",
  "marketplace.plugin.raindrop.tagline": "Закладки и выделения",
  "marketplace.plugin.raindrop.description":
    "Raindrop.io позволяет агентам искать, сохранять и упорядочивать закладки, коллекции, теги и выделения текущего пользователя. Сервер MCP находится в бете и требует план Raindrop.io Pro.",
  "marketplace.plugin.raindrop.app":
    "Закладки, коллекции, теги и выделения через сервер MCP Raindrop.io со входом через браузер.",
  "marketplace.plugin.raindrop.prompt.findSaved": "Найдите мои сохранённые статьи о производительности TypeScript.",
  "marketplace.plugin.raindrop.prompt.untagged": "У каких закладок в моей коллекции Unsorted нет тегов?",
  "marketplace.plugin.raindrop.prompt.highlights": "Кратко опишите выделения, которые я сохранил в этом месяце.",
  "marketplace.plugin.ramp.tagline": "Расходы, карты и счета",
  "marketplace.plugin.ramp.description":
    "Ramp позволяет агентам работать с данными о расходах, такими как транзакции, карты и счета, от имени текущего пользователя в рамках его прав. При входе пользователь выбирает полный доступ или только чтение.",
  "marketplace.plugin.ramp.app": "Транзакции, карты и счета через сервер MCP Ramp со входом через браузер.",
  "marketplace.plugin.ramp.prompt.missingReceipts": "Для каких моих транзакций по картам в этом месяце нет чеков?",
  "marketplace.plugin.ramp.prompt.departmentSpend":
    "Кратко опишите расходы по корпоративным картам по отделам за прошлый квартал.",
  "marketplace.plugin.ramp.prompt.bills": "Какие счета нужно оплатить в ближайшие две недели?",
  "marketplace.plugin.readai.tagline": "Отчёты и расшифровки встреч",
  "marketplace.plugin.readai.description":
    "Read AI позволяет агентам искать и читать отчёты, краткие содержания, расшифровки и задачи встреч текущего пользователя. Каждый пользователь входит в свой аккаунт Read AI через браузер.",
  "marketplace.plugin.readai.app":
    "Отчёты встреч, расшифровки и задачи через сервер MCP Read AI со входом через браузер.",
  "marketplace.plugin.readai.prompt.yesterday": "Кратко опишите мои вчерашние встречи.",
  "marketplace.plugin.readai.prompt.actionItems": "Какие задачи назначены мне на этой неделе?",
  "marketplace.plugin.readai.prompt.decision": "Что мы решили о дате запуска на последней синхронизации по продукту?",
  "marketplace.plugin.readwise.tagline": "Выделения и сохранённое чтение",
  "marketplace.plugin.readwise.description":
    "Readwise позволяет агентам искать по выделениям текущего пользователя и читать документы, сохранённые в Readwise Reader. Каждый пользователь входит в свой аккаунт Readwise через браузер.",
  "marketplace.plugin.readwise.app": "Выделения и документы Reader через сервер MCP Readwise со входом через браузер.",
  "marketplace.plugin.readwise.prompt.topicHighlights": "Найдите мои выделения о формировании привычек.",
  "marketplace.plugin.readwise.prompt.unread": "Что я сохранил в Reader на этой неделе и ещё не прочитал?",
  "marketplace.plugin.readwise.prompt.bookSummary": "Кратко опишите выделения из последней книги, которую я дочитал.",
  "marketplace.plugin.refero.tagline": "Примеры дизайна интерфейсов",
  "marketplace.plugin.refero.description":
    "Refero позволяет агентам искать в библиотеке экранов, сценариев и стилей реальных приложений и сайтов как образцы для дизайна. Нужна подписка Refero Pro.",
  "marketplace.plugin.refero.app": "Поиск примеров дизайна через сервер MCP Refero со входом через браузер.",
  "marketplace.plugin.refero.prompt.onboarding": "Найдите экраны онбординга в финтех-приложениях.",
  "marketplace.plugin.refero.prompt.pricing": "Покажите мне страницы с тарифами, где есть переключатель «месяц/год».",
  "marketplace.plugin.refero.prompt.emptyStates": "Найдите дизайн пустых состояний для менеджера задач.",
  "marketplace.plugin.restream.tagline": "Прямые трансляции и записи",
  "marketplace.plugin.restream.description":
    "Restream позволяет агентам читать события трансляций, площадки, записи, клипы и аналитику трансляций в аккаунте текущего пользователя и управлять ими. Каждый пользователь входит в свой аккаунт Restream через браузер.",
  "marketplace.plugin.restream.app":
    "События, площадки, записи и аналитика через сервер MCP Restream со входом через браузер.",
  "marketplace.plugin.restream.prompt.upcoming": "Перечислите мои запланированные трансляции.",
  "marketplace.plugin.restream.prompt.viewers":
    "На какой из моих площадок было больше всего зрителей на последней трансляции?",
  "marketplace.plugin.restream.prompt.recordings": "Найдите записи моих трансляций за прошлую неделю.",
  "marketplace.plugin.riverside.tagline": "Записи, клипы и расшифровки",
  "marketplace.plugin.riverside.description":
    "Riverside позволяет агентам искать по расшифровкам записей, создавать клипы и редактировать записи в студиях текущего пользователя. Нужен план Riverside Grow или выше.",
  "marketplace.plugin.riverside.app": "Записи, клипы и расшифровки через сервер MCP Riverside со входом через браузер.",
  "marketplace.plugin.riverside.prompt.findTopic": "Найдите, где мой гость говорил о ценах в выпуске прошлой недели.",
  "marketplace.plugin.riverside.prompt.clipIdeas": "Предложите три коротких клипа из моей последней записи.",
  "marketplace.plugin.riverside.prompt.transcriptSummary": "Кратко опишите расшифровку моей последней записи.",
  "marketplace.plugin.roam.tagline": "Графовые заметки и страницы",
  "marketplace.plugin.roam.description":
    "Roam Research позволяет агентам искать, читать и добавлять блоки и страницы в графах Roam текущего пользователя. Каждый пользователь входит в свой аккаунт Roam через браузер.",
  "marketplace.plugin.roam.app":
    "Поиск по графу, страницы и блоки через сервер MCP Roam Research со входом через браузер.",
  "marketplace.plugin.roam.prompt.dailyNotes": "Что я написал в ежедневных заметках на этой неделе?",
  "marketplace.plugin.roam.prompt.backlinks": "Найдите все блоки, которые ссылаются на [[Project Atlas]].",
  "marketplace.plugin.roam.prompt.addNotes":
    "Добавьте на мою ежедневную страницу блок с заметками сегодняшней встречи.",
  "marketplace.plugin.runpod.tagline": "GPU-поды и serverless",
  "marketplace.plugin.runpod.description":
    "Runpod позволяет агентам просматривать поды, serverless-эндпоинты, шаблоны и сетевые тома в аккаунте текущего пользователя и управлять ими. Поды и эндпоинты, которые создаёт агент, расходуют кредит аккаунта.",
  "marketplace.plugin.runpod.app":
    "Поды, serverless-эндпоинты, шаблоны и тома через сервер MCP Runpod со входом через браузер.",
  "marketplace.plugin.runpod.prompt.runningPods": "Перечислите мои запущенные поды и типы их GPU.",
  "marketplace.plugin.runpod.prompt.volumes": "Какие сетевые тома у меня есть и в каких дата-центрах?",
  "marketplace.plugin.runpod.prompt.templates": "Покажите шаблоны, которые я создал.",
  "marketplace.plugin.runway.tagline": "Создание изображений и видео с ИИ",
  "marketplace.plugin.runway.description":
    "Runway позволяет агентам создавать изображения и видео с помощью моделей Runway в аккаунте текущего пользователя. Каждая генерация расходует кредиты аккаунта.",
  "marketplace.plugin.runway.app": "Создание изображений и видео через сервер MCP Runway со входом через браузер.",
  "marketplace.plugin.runway.prompt.productImage":
    "Создайте квадратное изображение товара: керамическая кружка на деревянном столе.",
  "marketplace.plugin.runway.prompt.shortVideo": "Сделайте 5-секундное видео бумажного кораблика под дождём.",
  "marketplace.plugin.runway.prompt.imageToVideo":
    "Превратите это изображение в короткое видео с медленным движением камеры.",
  "marketplace.plugin.ryze.tagline": "Аналитика рекламных кампаний",
  "marketplace.plugin.ryze.description":
    "Ryze AI позволяет агентам читать и анализировать эффективность кампаний Google Ads и Meta Ads в рекламных аккаунтах, которые текущий пользователь подключает к Ryze AI.",
  "marketplace.plugin.ryze.app": "Аналитика Google Ads и Meta Ads через сервер MCP Ryze AI со входом через браузер.",
  "marketplace.plugin.ryze.prompt.costPerConversion":
    "У каких кампаний Google Ads была самая высокая стоимость конверсии на прошлой неделе?",
  "marketplace.plugin.ryze.prompt.metaRoas": "Сравните расходы и ROAS в Meta Ads за последние 30 дней.",
  "marketplace.plugin.ryze.prompt.lowPerformers":
    "Какие группы объявлений работают настолько плохо, что их стоит пересмотреть?",
  "marketplace.plugin.salesloft.tagline": "Воронка продаж и каденции",
  "marketplace.plugin.salesloft.description":
    "Salesloft позволяет агентам читать людей, аккаунты, каденции, звонки и сделки в рабочем пространстве Salesloft текущего пользователя. Каждый пользователь входит в свой аккаунт Salesloft через браузер.",
  "marketplace.plugin.salesloft.app":
    "Люди, аккаунты, каденции, звонки и сделки через сервер MCP Salesloft со входом через браузер.",
  "marketplace.plugin.salesloft.prompt.staleDeals": "По каким моим сделкам не было активности две недели?",
  "marketplace.plugin.salesloft.prompt.callSummary": "Кратко опишите мой последний звонок с аккаунтом Acme.",
  "marketplace.plugin.salesloft.prompt.replies": "Кто из людей в моих каденциях ответил на этой неделе?",
  "marketplace.plugin.sanity.tagline": "Запросы к контенту и документы",
  "marketplace.plugin.sanity.description":
    "Sanity позволяет агентам выполнять запросы GROQ, читать и редактировать документы и искать в документации Sanity в проектах текущего пользователя. Каждый пользователь входит в свой аккаунт Sanity через браузер.",
  "marketplace.plugin.sanity.app":
    "Запросы GROQ, документы и поиск по документации через сервер MCP Sanity со входом через браузер.",
  "marketplace.plugin.sanity.prompt.recentPosts":
    "Перечислите посты блога, опубликованные в этом месяце в моём рабочем наборе данных.",
  "marketplace.plugin.sanity.prompt.groq": "Напишите запрос GROQ для всех товаров без изображения.",
  "marketplace.plugin.sanity.prompt.draftDoc":
    "Подготовьте черновик нового документа-статьи с названием «Заметки о весеннем релизе».",
  "marketplace.plugin.scrapecreators.tagline": "Публичные данные соцсетей",
  "marketplace.plugin.scrapecreators.description":
    "Scrape Creators позволяет агентам читать публичные профили, посты и комментарии в соцсетях, таких как TikTok, Instagram и YouTube. При входе пользователь вводит в браузере ключ API Scrape Creators, а каждый запрос расходует кредиты аккаунта.",
  "marketplace.plugin.scrapecreators.app":
    "Публичные профили и посты в соцсетях через сервер MCP Scrape Creators со входом через браузер.",
  "marketplace.plugin.scrapecreators.prompt.latestPosts": "Получите последние 10 постов из аккаунта @nasa в Instagram.",
  "marketplace.plugin.scrapecreators.prompt.followers": "Сравните число подписчиков @nike и @adidas в TikTok.",
  "marketplace.plugin.scrapecreators.prompt.channelVideos": "Кратко опишите последние видео на канале MKBHD в YouTube.",
  "marketplace.plugin.searchatlas.tagline": "Данные по SEO, контенту и рекламе",
  "marketplace.plugin.searchatlas.description":
    "Search Atlas позволяет агентам читать данные SEO, аудита сайта, контента и PPC в аккаунте Search Atlas текущего пользователя.",
  "marketplace.plugin.searchatlas.app":
    "Данные SEO, аудита сайта, контента и PPC через сервер MCP Search Atlas со входом через браузер.",
  "marketplace.plugin.searchatlas.prompt.lostRank": "Какие ключевые слова моего сайта потеряли позиции на этой неделе?",
  "marketplace.plugin.searchatlas.prompt.audit": "Кратко опишите главные проблемы из моего последнего аудита сайта.",
  "marketplace.plugin.searchatlas.prompt.outline": "Подготовьте черновик структуры поста в блоге о локальном SEO.",
  "marketplace.plugin.semrush.tagline": "Данные по SEO и трафику",
  "marketplace.plugin.semrush.description":
    "Semrush позволяет агентам читать данные по ключевым словам, доменам, обратным ссылкам и трафику через аккаунт Semrush текущего пользователя. Запросы расходуют единицы API этого аккаунта.",
  "marketplace.plugin.semrush.app":
    "Данные по ключевым словам, доменам, обратным ссылкам и трафику через сервер MCP Semrush со входом через браузер.",
  "marketplace.plugin.semrush.prompt.competitors": "Какие домены конкурируют с notion.so в органическом поиске?",
  "marketplace.plugin.semrush.prompt.longTail":
    "Найдите длиннохвостые ключевые слова про кроссовки для бега с низкой сложностью.",
  "marketplace.plugin.semrush.prompt.backlinks": "Сравните профили обратных ссылок asana.com и monday.com.",
  "marketplace.plugin.seranking.tagline": "Данные SEO и аудиты сайтов",
  "marketplace.plugin.seranking.description":
    "SE Ranking позволяет агентам читать данные по ключевым словам, обратным ссылкам, конкурентам и аудитам сайта через аккаунт SE Ranking текущего пользователя.",
  "marketplace.plugin.seranking.app":
    "Данные по ключевым словам, обратным ссылкам, конкурентам и аудитам через сервер MCP SE Ranking со входом через браузер.",
  "marketplace.plugin.seranking.prompt.rankings":
    "Как изменились позиции отслеживаемых мной ключевых слов на этой неделе?",
  "marketplace.plugin.seranking.prompt.competitorKeywords":
    "По каким ключевым словам мой главный конкурент в выдаче, а я нет?",
  "marketplace.plugin.seranking.prompt.auditErrors":
    "Перечислите самые серьёзные ошибки из моего последнего аудита сайта.",
  "marketplace.plugin.servicem8.tagline": "Выездные заказы на обслуживание",
  "marketplace.plugin.servicem8.description":
    "ServiceM8 позволяет агентам смотреть и обновлять заказы, клиентов, коммерческие предложения и расписания в аккаунте ServiceM8 текущего пользователя.",
  "marketplace.plugin.servicem8.app":
    "Заказы, клиенты, предложения и расписание через сервер MCP ServiceM8 со входом через браузер.",
  "marketplace.plugin.servicem8.prompt.tomorrow": "Какие заказы запланированы на завтра?",
  "marketplace.plugin.servicem8.prompt.openQuotes":
    "Перечислите предложения, отправленные в этом месяце и ещё не принятые.",
  "marketplace.plugin.servicem8.prompt.jobNote":
    "Подготовьте заметку к заказу на ремонт сантехники по адресу 12 King Street.",
  "marketplace.plugin.smartlead.tagline": "Кампании холодных писем",
  "marketplace.plugin.smartlead.description":
    "Smartlead позволяет агентам читать и вести email-кампании, лиды и аккаунты отправки, а также проверять статистику кампаний и доставляемость в аккаунте Smartlead текущего пользователя.",
  "marketplace.plugin.smartlead.app":
    "Кампании, лиды и доставляемость через сервер MCP Smartlead со входом через браузер.",
  "marketplace.plugin.smartlead.prompt.replyRates":
    "У каких кампаний на прошлой неделе был самый высокий процент ответов?",
  "marketplace.plugin.smartlead.prompt.warmup": "У каких моих почтовых аккаунтов есть проблемы с прогревом?",
  "marketplace.plugin.smartlead.prompt.draftSequence":
    "Подготовьте черновик трёхшаговой цепочки повторных писем для новой кампании, но не запускайте её.",
  "marketplace.plugin.snaptrade.tagline": "Данные брокерских портфелей",
  "marketplace.plugin.snaptrade.description":
    "SnapTrade позволяет агентам читать балансы, позиции, ордера и операции по брокерским счетам, которые текущий пользователь подключает к SnapTrade. Этот сервер только для чтения и не может совершать сделки.",
  "marketplace.plugin.snaptrade.app":
    "Балансы, позиции, ордера и операции через сервер MCP SnapTrade со входом через браузер.",
  "marketplace.plugin.snaptrade.prompt.positions": "Кратко опишите мои позиции по всем подключённым брокерским счетам.",
  "marketplace.plugin.snaptrade.prompt.balances": "Сколько наличных на каждом из моих брокерских счетов?",
  "marketplace.plugin.snaptrade.prompt.activity": "Какие дивиденды я получил в прошлом месяце?",
  "marketplace.plugin.sonarqube.tagline": "Качество кода и проблемы безопасности",
  "marketplace.plugin.sonarqube.description":
    "SonarQube Cloud позволяет агентам читать проблемы, горячие точки безопасности, статус quality gate и метрики проектов в организациях текущего пользователя. Этот адрес предназначен для региона EU в SonarQube Cloud.",
  "marketplace.plugin.sonarqube.app":
    "Проблемы, горячие точки безопасности и quality gate через сервер MCP SonarQube Cloud со входом через браузер.",
  "marketplace.plugin.sonarqube.prompt.qualityGate": "Прошёл ли quality gate в основной ветке моего проекта?",
  "marketplace.plugin.sonarqube.prompt.criticalIssues":
    "Перечислите критические проблемы в моём проекте, которые ещё открыты.",
  "marketplace.plugin.sonarqube.prompt.hotspot":
    "Объясните самую новую горячую точку безопасности в моём проекте и предложите исправление.",
  "marketplace.plugin.spacefast.tagline": "Публикация страниц как Spaces",
  "marketplace.plugin.spacefast.description":
    "Spacefast позволяет агентам публиковать сайты, отчёты и дашборды как Spaces, а также просматривать и обновлять Spaces текущего пользователя.",
  "marketplace.plugin.spacefast.app":
    "Публикация и обновление Spaces через сервер MCP Spacefast со входом через браузер.",
  "marketplace.plugin.spacefast.prompt.publishReport": "Опубликуйте этот отчёт как Space.",
  "marketplace.plugin.spacefast.prompt.listSpaces": "Перечислите мои Spaces и когда каждый обновлялся в последний раз.",
  "marketplace.plugin.spacefast.prompt.bakerySite":
    "Сделайте одностраничный сайт для моей пекарни и опубликуйте его как Space.",
  "marketplace.plugin.speko.tagline": "Голосовые ИИ-агенты",
  "marketplace.plugin.speko.description":
    "Speko позволяет агентам создавать голосовых ИИ-агентов и управлять ими, а также читать их звонки, сессии, базы знаний и оценки в аккаунте Speko текущего пользователя.",
  "marketplace.plugin.speko.app":
    "Голосовые агенты, звонки и базы знаний через сервер MCP Speko со входом через браузер.",
  "marketplace.plugin.speko.prompt.listAgents": "Перечислите моих голосовых агентов и их номера телефонов.",
  "marketplace.plugin.speko.prompt.todayCalls": "Кратко опишите звонки, которые сегодня обработал мой агент поддержки.",
  "marketplace.plugin.speko.prompt.draftPrompt":
    "Подготовьте черновик системной инструкции для голосового агента, который записывает на приём к стоматологу.",
  "marketplace.plugin.square.tagline": "Платежи, заказы и каталог",
  "marketplace.plugin.square.description":
    "Square позволяет агентам читать платежи, заказы, товары каталога, клиентов и складские остатки в аккаунте Square текущего продавца и управлять ими.",
  "marketplace.plugin.square.app":
    "Платежи, заказы, каталог и клиенты через сервер MCP Square со входом через браузер.",
  "marketplace.plugin.square.prompt.sales": "Какими были мои общие продажи вчера?",
  "marketplace.plugin.square.prompt.lowStock": "Каких товаров каталога осталось мало?",
  "marketplace.plugin.square.prompt.regulars": "Какие клиенты приходили больше пяти раз в этом месяце?",
  "marketplace.plugin.statsig.tagline": "Фича-гейты и эксперименты",
  "marketplace.plugin.statsig.description":
    "Statsig позволяет агентам смотреть фича-гейты, динамические конфигурации, эксперименты и метрики в проекте Statsig и готовить черновики изменений, к которым по-прежнему применяются правила проверки проекта. Каждый пользователь входит в свой аккаунт Statsig через браузер.",
  "marketplace.plugin.statsig.app":
    "Просмотр и правка фича-гейтов, экспериментов и метрик через сервер MCP Statsig со входом через браузер.",
  "marketplace.plugin.statsig.prompt.staleGates":
    "Какие фича-гейты полностью включены больше месяца и их можно убрать?",
  "marketplace.plugin.statsig.prompt.experimentResults":
    "Кратко опишите результаты эксперимента с оформлением заказа на данный момент.",
  "marketplace.plugin.statsig.prompt.gateDraft":
    "Подготовьте черновик нового фича-гейта для бета-страницы поиска, который нацелен только на внутренних пользователей.",
  "marketplace.plugin.sunsama.tagline": "Планирование дня и задачи",
  "marketplace.plugin.sunsama.description":
    "Sunsama позволяет агентам читать план дня, создавать и обновлять задачи и подзадачи и раскладывать их по каналам. Каждый пользователь входит в свой аккаунт Sunsama через браузер.",
  "marketplace.plugin.sunsama.app":
    "Управление планом дня, задачами и подзадачами через сервер MCP Sunsama со входом через браузер.",
  "marketplace.plugin.sunsama.prompt.today": "Что у меня в плане на сегодня и сколько времени запланировано?",
  "marketplace.plugin.sunsama.prompt.backlog": "У каких задач в моём бэклоге нет оценки времени?",
  "marketplace.plugin.sunsama.prompt.addTask":
    "Добавьте на завтра задачу проверить квартальный бюджет с оценкой 30 минут.",
  "marketplace.plugin.superhuman.tagline": "Почта и календарь",
  "marketplace.plugin.superhuman.description":
    "Superhuman Mail позволяет агентам искать по входящим, читать цепочки писем, готовить черновики ответов и смотреть события календаря в текущем аккаунте Superhuman. Черновики появляются в Superhuman Mail, чтобы пользователь их проверил.",
  "marketplace.plugin.superhuman.app":
    "Поиск по входящим, чтение цепочек, черновики ответов и просмотр календаря через сервер MCP Superhuman со входом через браузер.",
  "marketplace.plugin.superhuman.prompt.inboxSummary":
    "Кратко опишите непрочитанные письма с сегодняшнего утра, на которые нужно ответить.",
  "marketplace.plugin.superhuman.prompt.findThread": "Найдите последнюю цепочку с дизайн-агентством о дате запуска.",
  "marketplace.plugin.superhuman.prompt.draftReply":
    "Подготовьте черновик ответа для Anna с предложением встретиться в четверг во второй половине дня.",
  "marketplace.plugin.superme.tagline": "Советы опытных людей",
  "marketplace.plugin.superme.description":
    "SuperMe позволяет агентам задавать вопросы ИИ-профилям, которые профессионалы обучают на своих текстах и работе, и получать ответы, основанные на их опыте. Каждый пользователь входит в свой аккаунт SuperMe через браузер.",
  "marketplace.plugin.superme.app": "Вопросы к ИИ-профилям экспертов через сервер MCP SuperMe со входом через браузер.",
  "marketplace.plugin.superme.prompt.pricingAdvice":
    "Спросите у людей, которые вели B2B-стартапы, как они назначали первые цены.",
  "marketplace.plugin.superme.prompt.hiring":
    "Что опытные руководители разработки говорят о найме первого инженера платформы?",
  "marketplace.plugin.superme.prompt.fundraise":
    "Найдите людей, которые привлекли посевной раунд, и кратко опишите их советы по отчётам для инвесторов.",
  "marketplace.plugin.supermemory.tagline": "Память между разговорами",
  "marketplace.plugin.supermemory.description":
    "Supermemory позволяет агентам сохранять факты и предпочтения и вспоминать их позже в других разговорах и инструментах. Каждый пользователь входит в свой аккаунт Supermemory через браузер.",
  "marketplace.plugin.supermemory.app":
    "Сохранение и вызов памяти через сервер MCP Supermemory со входом через браузер.",
  "marketplace.plugin.supermemory.prompt.recall": "Что вы помните о моих предпочтениях для код-ревью?",
  "marketplace.plugin.supermemory.prompt.save":
    "Запомните, что тестовая база данных переезжает в новый регион на следующей неделе.",
  "marketplace.plugin.supermemory.prompt.project": "Что мы решили в прошлом месяце по проекту онбординга?",
  "marketplace.plugin.svelte.tagline": "Документация Svelte и SvelteKit",
  "marketplace.plugin.svelte.description":
    "Svelte даёт агентам актуальную документацию Svelte 5 и SvelteKit, проверяет компоненты Svelte на проблемы и создаёт ссылки на Playground. Не требует ни аккаунта, ни ключа.",
  "marketplace.plugin.svelte.app":
    "Документация Svelte, проверка компонентов и ссылки на Playground через сервер MCP Svelte без входа.",
  "marketplace.plugin.svelte.prompt.runes": "Как перенести этот компонент со сторов на руны?",
  "marketplace.plugin.svelte.prompt.autofix": "Проверьте этот компонент Svelte на проблемы и предложите исправления.",
  "marketplace.plugin.svelte.prompt.load": "Как загружать данные на сервере на странице SvelteKit?",
  "marketplace.plugin.syncro.tagline": "Тикеты и активы MSP",
  "marketplace.plugin.syncro.description":
    "Syncro позволяет агентам читать и обновлять тикеты, клиентов, активы и счета в аккаунте Syncro PSA и RMM. Каждый пользователь входит в свой аккаунт Syncro через браузер.",
  "marketplace.plugin.syncro.app":
    "Доступ к тикетам, клиентам, активам и счетам через сервер MCP Syncro со входом через браузер.",
  "marketplace.plugin.syncro.prompt.openTickets": "Какие открытые тикеты не обновлялись три дня?",
  "marketplace.plugin.syncro.prompt.customerAssets": "Перечислите активы клиента Acme Dental и их последнюю отметку.",
  "marketplace.plugin.syncro.prompt.ticketNote":
    "Подготовьте заметку к тикету о принтере с кратким описанием уже выполненных шагов.",
  "marketplace.plugin.tableau.tagline": "Аналитика Tableau Cloud",
  "marketplace.plugin.tableau.description":
    "Tableau позволяет агентам находить опубликованные источники данных, запрашивать их и читать рабочие книги, представления и метрики Pulse в Tableau Cloud с правами текущего пользователя. Каждый пользователь входит на свой сайт Tableau Cloud через браузер.",
  "marketplace.plugin.tableau.app":
    "Запросы к источникам данных, поиск рабочих книг и представлений и метрики Pulse через сервер MCP Tableau со входом через браузер.",
  "marketplace.plugin.tableau.prompt.salesRegion":
    "В каком регионе были самые высокие продажи в прошлом квартале в источнике данных Superstore?",
  "marketplace.plugin.tableau.prompt.findDashboard": "Найдите дашборды об оттоке клиентов и скажите, кто ими владеет.",
  "marketplace.plugin.tableau.prompt.metricTrend":
    "Как менялась метрика еженедельных активных пользователей за последний месяц?",
  "marketplace.plugin.tavily.tagline": "Поиск в интернете для агентов",
  "marketplace.plugin.tavily.description":
    "Tavily позволяет агентам искать в интернете, извлекать содержимое страниц и обходить или составлять карту сайта. Каждый пользователь входит в свой аккаунт Tavily через браузер, а поиск расходует кредиты этого аккаунта.",
  "marketplace.plugin.tavily.app":
    "Поиск в интернете, извлечение данных со страниц и обход сайтов через сервер MCP Tavily со входом через браузер.",
  "marketplace.plugin.tavily.prompt.news":
    "Найдите новости этой недели о регулировании ИИ в ЕС и кратко опишите их с источниками.",
  "marketplace.plugin.tavily.prompt.extract": "Извлеките таблицу цен со страницы с тарифами поставщика.",
  "marketplace.plugin.tavily.prompt.siteMap":
    "Составьте карту сайта документации и перечислите страницы об аутентификации.",
  "marketplace.plugin.tessie.tagline": "Данные об автомобилях Tesla",
  "marketplace.plugin.tessie.description":
    "Tessie позволяет агентам читать состояние автомобилей Tesla пользователя, такое как батарея, зарядка, местоположение и история поездок, и отправлять команды автомобилю, которые разрешает аккаунт. Каждый пользователь подключается с токеном доступа из своего аккаунта Tessie. Токен может управлять автомобилями, поэтому давайте его только агентам, которым доверяете.",
  "marketplace.plugin.tessie.app":
    "Состояние автомобиля, история поездок и команды автомобилю через сервер MCP Tessie с токеном доступа.",
  "marketplace.plugin.tessie.prompt.battery":
    "Каков уровень заряда батареи моего автомобиля и запас хода прямо сейчас?",
  "marketplace.plugin.tessie.prompt.drives":
    "Кратко опишите мои поездки за прошлую неделю: расстояние и израсходованная энергия.",
  "marketplace.plugin.tessie.prompt.charging": "Сколько я зарядил дома в этом месяце?",
  "marketplace.plugin.tinyfish.tagline": "Поиск и просмотр веб-страниц",
  "marketplace.plugin.tinyfish.description":
    "TinyFish позволяет агентам искать в интернете, загружать страницы и запускать браузерных агентов, которые ходят по сайтам и извлекают данные. Каждый пользователь входит в свой аккаунт TinyFish через браузер, а запуски браузера и агентов расходуют кредиты этого аккаунта.",
  "marketplace.plugin.tinyfish.app":
    "Поиск в интернете, загрузка страниц и браузерные агенты через сервер MCP TinyFish со входом через браузер.",
  "marketplace.plugin.tinyfish.prompt.comparePrices":
    "Сравните указанные цены на эту модель ноутбука на трёх сайтах магазинов.",
  "marketplace.plugin.tinyfish.prompt.extractList":
    "Соберите названия и даты предстоящих событий с сайта этой конференции.",
  "marketplace.plugin.tinyfish.prompt.search":
    "Найдите свежие отзывы о столах с регулировкой высоты и кратко опишите их.",
  "marketplace.plugin.tradingview.tagline": "Рыночные данные и аналитика",
  "marketplace.plugin.tradingview.description":
    "TradingView позволяет агентам читать рыночные данные и аналитику по инструментам, такие как цены и технические индикаторы, через текущий аккаунт TradingView. Совершать сделки он не может.",
  "marketplace.plugin.tradingview.app":
    "Рыночные данные и технический анализ через сервер MCP TradingView со входом через браузер.",
  "marketplace.plugin.tradingview.prompt.symbolOverview": "Дайте обзор движения цены AAPL за последний месяц.",
  "marketplace.plugin.tradingview.prompt.indicators":
    "Что показывают RSI и скользящие средние для BTCUSD на дневном графике?",
  "marketplace.plugin.tradingview.prompt.compare": "Сравните динамику с начала года у S&P 500 и Nasdaq 100.",
  "marketplace.plugin.transcriptapi.tagline": "Расшифровки видео YouTube",
  "marketplace.plugin.transcriptapi.description":
    "TranscriptAPI позволяет агентам получать расшифровки видео YouTube и искать видео и каналы YouTube. Каждый пользователь входит в свой аккаунт TranscriptAPI через браузер, а запросы расходуют кредиты этого аккаунта.",
  "marketplace.plugin.transcriptapi.app":
    "Расшифровки YouTube и поиск видео через сервер MCP TranscriptAPI со входом через браузер.",
  "marketplace.plugin.transcriptapi.prompt.summarizeVideo":
    "Получите расшифровку этого видео на YouTube и кратко опишите главные мысли.",
  "marketplace.plugin.transcriptapi.prompt.quotes":
    "Найдите, что докладчик говорит о ценах в этом выступлении, с временными метками.",
  "marketplace.plugin.transcriptapi.prompt.channelVideos": "Перечислите последние видео этого канала и их темы.",
  "marketplace.plugin.truthifi.tagline": "Аналитика инвестиционных счетов",
  "marketplace.plugin.truthifi.description":
    "Truthifi позволяет агентам читать связанные инвестиционные счета пользователя, активы, комиссии и результаты. Доступ только для чтения, а каждый пользователь входит в свой аккаунт Truthifi через браузер.",
  "marketplace.plugin.truthifi.app":
    "Данные инвестиционных счетов только для чтения через сервер MCP Truthifi со входом через браузер.",
  "marketplace.plugin.truthifi.prompt.allocation": "Каково моё текущее распределение активов по всем счетам?",
  "marketplace.plugin.truthifi.prompt.fees": "У каких из моих фондов самые высокие комиссии?",
  "marketplace.plugin.truthifi.prompt.performance": "Как показал себя мой портфель в этом году по сравнению с прошлым?",
  "marketplace.plugin.turso.tagline": "Базы данных Turso Cloud",
  "marketplace.plugin.turso.description":
    "Turso позволяет агентам просматривать базы данных в аккаунте Turso Cloud и управлять ими, а также выполнять в них SQL. Каждый пользователь входит в свой аккаунт Turso через браузер.",
  "marketplace.plugin.turso.app":
    "Управление базами данных и запросы SQL через сервер MCP Turso со входом через браузер.",
  "marketplace.plugin.turso.prompt.listDbs": "Перечислите мои базы данных Turso и регионы, в которых они работают.",
  "marketplace.plugin.turso.prompt.schema": "Покажите схему таблиц в базе app.",
  "marketplace.plugin.turso.prompt.query":
    "Сколько пользователей зарегистрировалось за последние семь дней по таблице users?",
  "marketplace.plugin.twilioDocs.tagline": "Документация API Twilio",
  "marketplace.plugin.twilioDocs.description":
    "Twilio Docs позволяет агентам искать в документации Twilio и читать полные схемы параметров операций API Twilio, таких как Messaging, Voice и Verify. Не требует ни аккаунта, ни ключа.",
  "marketplace.plugin.twilioDocs.app": "Поиск по документации Twilio и схемам API через сервер MCP Twilio без входа.",
  "marketplace.plugin.twilioDocs.prompt.sendSms":
    "Какие параметры нужны API Twilio, чтобы отправить SMS с обратным вызовом о статусе?",
  "marketplace.plugin.twilioDocs.prompt.verify":
    "Как запустить и проверить подтверждение телефона через Twilio Verify?",
  "marketplace.plugin.twilioDocs.prompt.a2p": "Что нужно для регистрации сообщений A2P 10DLC в США?",
  "marketplace.plugin.typeform.tagline": "Формы и ответы",
  "marketplace.plugin.typeform.description":
    "Typeform позволяет агентам создавать и редактировать формы, а также читать и анализировать ответы на формы в текущем аккаунте. Каждый пользователь входит в свой аккаунт Typeform через браузер.",
  "marketplace.plugin.typeform.app":
    "Создание форм и анализ ответов через сервер MCP Typeform со входом через браузер.",
  "marketplace.plugin.typeform.prompt.summarizeResponses":
    "Кратко опишите ответы на форму отзывов клиентов за этот месяц.",
  "marketplace.plugin.typeform.prompt.draftForm":
    "Подготовьте черновик формы регистрации на мероприятие из пяти вопросов.",
  "marketplace.plugin.typeform.prompt.lowScores": "Кто из респондентов поставил оценку ниже 6 и что они написали?",
  "marketplace.plugin.typefully.tagline": "Черновики постов для соцсетей",
  "marketplace.plugin.typefully.description":
    "Typefully позволяет агентам писать и редактировать черновики, управлять очередью публикаций и планировать посты для соцсетей текущего пользователя. Каждый пользователь входит в свой аккаунт Typefully через браузер.",
  "marketplace.plugin.typefully.app":
    "Написание черновиков, управление очередью и планирование через сервер MCP Typefully со входом через браузер.",
  "marketplace.plugin.typefully.prompt.threadDraft":
    "Подготовьте черновик треда о том, что мы выпустили на этой неделе, по этим заметкам о релизе.",
  "marketplace.plugin.typefully.prompt.queue": "Какие посты в моей очереди на следующие семь дней?",
  "marketplace.plugin.typefully.prompt.rewrite": "Перепишите мой последний черновик короче и яснее.",
  "marketplace.plugin.ubersuggest.tagline": "Подбор ключевых слов для SEO",
  "marketplace.plugin.ubersuggest.description":
    "Ubersuggest позволяет агентам читать идеи ключевых слов, объёмы поиска, трафик доменов, обратные ссылки и данные аудита сайта. Доступ только для чтения, а каждый пользователь входит в свой аккаунт Ubersuggest через браузер.",
  "marketplace.plugin.ubersuggest.app":
    "Данные по ключевым словам, трафику, обратным ссылкам и аудиту сайта через сервер MCP NP Digital со входом через браузер.",
  "marketplace.plugin.ubersuggest.prompt.keywords":
    "Найдите идеи ключевых слов для ПО управления проектами с объёмом поиска.",
  "marketplace.plugin.ubersuggest.prompt.competitor": "Какие главные страницы домена конкурента по оценочному трафику?",
  "marketplace.plugin.ubersuggest.prompt.backlinks":
    "Кратко опишите обратные ссылки моего сайта и самые сильные ссылающиеся домены.",
  "marketplace.plugin.upwork.tagline": "Фриланс-заказы и специалисты",
  "marketplace.plugin.upwork.description":
    "Upwork позволяет агентам искать заказы и фрилансеров, готовить черновики объявлений о заказах и просматривать предложения и контракты в текущем аккаунте Upwork. Каждый пользователь входит в свой аккаунт Upwork через браузер.",
  "marketplace.plugin.upwork.app":
    "Поиск заказов и специалистов, черновики объявлений и просмотр предложений через сервер MCP Upwork со входом через браузер.",
  "marketplace.plugin.upwork.prompt.findTalent":
    "Найдите фрилансеров-разработчиков на React с хорошими отзывами и ставкой до $80 в час.",
  "marketplace.plugin.upwork.prompt.draftJob":
    "Подготовьте черновик объявления о двухнедельном проекте по дизайну логотипа.",
  "marketplace.plugin.upwork.prompt.proposals":
    "Кратко опишите предложения по моему заказу на ввод данных и расставьте их по рейтингу.",
  "marketplace.plugin.videogen.tagline": "Создание видео с ИИ",
  "marketplace.plugin.videogen.description":
    "VideoGen позволяет агентам создавать видео, изображения, озвучку и музыку по сценарию или запросу в текущем аккаунте VideoGen. Каждый пользователь входит в свой аккаунт VideoGen через браузер.",
  "marketplace.plugin.videogen.app":
    "Создание видео, изображений и озвучки через сервер MCP VideoGen со входом через браузер.",
  "marketplace.plugin.videogen.prompt.explainer": "Сделайте 60-секундное видео-объяснение по этому описанию продукта.",
  "marketplace.plugin.videogen.prompt.voiceover": "Создайте озвучку для этого сценария спокойным и чётким голосом.",
  "marketplace.plugin.videogen.prompt.socialClip":
    "Превратите эту запись из блога в короткое вертикальное видео для соцсетей.",
  "marketplace.plugin.vidiq.tagline": "Исследования и аналитика YouTube",
  "marketplace.plugin.vidiq.description":
    "vidIQ позволяет агентам читать статистику каналов и видео YouTube, данные по ключевым словам и тренды. Доступ только для чтения, а каждый пользователь входит в свой аккаунт vidIQ через браузер.",
  "marketplace.plugin.vidiq.app":
    "Аналитика каналов YouTube и исследование ключевых слов через сервер MCP vidIQ со входом через браузер.",
  "marketplace.plugin.vidiq.prompt.topVideos": "Какие мои видео набрали больше всего просмотров за последние 90 дней?",
  "marketplace.plugin.vidiq.prompt.keywords":
    "Найдите идеи ключевых слов для видео о домашнем эспрессо с уровнем конкуренции.",
  "marketplace.plugin.vidiq.prompt.competitors": "Сравните рост моего канала с двумя похожими каналами.",
  "marketplace.plugin.webflow.tagline": "Сайты и контент CMS",
  "marketplace.plugin.webflow.description":
    "Webflow позволяет агентам читать и обновлять сайты, страницы и коллекции CMS в рабочих пространствах Webflow, которые разрешает текущий пользователь. Каждый пользователь входит в свой аккаунт Webflow через браузер.",
  "marketplace.plugin.webflow.app":
    "Управление сайтами, страницами и CMS через сервер MCP Webflow со входом через браузер.",
  "marketplace.plugin.webflow.prompt.cmsItems":
    "Перечислите черновики в коллекции блога и когда их правили в последний раз.",
  "marketplace.plugin.webflow.prompt.seoCheck": "На каких страницах моего сайта нет мета-описания?",
  "marketplace.plugin.webflow.prompt.draftPost": "Создайте в CMS черновик поста для блога по этим заметкам.",
  "marketplace.plugin.wellnessproject.tagline": "Данные о фитнесе и здоровье",
  "marketplace.plugin.wellnessproject.description":
    "Wellness Project позволяет агентам читать и записывать тренировки, питание, сон, показатели тела и данные носимых устройств в текущем аккаунте. Каждый пользователь входит в свой аккаунт Wellness Project через браузер.",
  "marketplace.plugin.wellnessproject.app":
    "Данные о тренировках, питании, сне и носимых устройствах через сервер MCP Wellness Project со входом через браузер.",
  "marketplace.plugin.wellnessproject.prompt.trainingWeek": "Сравните объём моих тренировок на этой неделе с прошлой.",
  "marketplace.plugin.wellnessproject.prompt.sleepTrend": "Как изменился мой сон за последний месяц?",
  "marketplace.plugin.wellnessproject.prompt.logWorkout":
    "Запишите сегодняшнюю тренировку: 5 подходов по 5 приседаний со 100 кг.",
  "marketplace.plugin.whop.tagline": "Цифровые продукты и подписки",
  "marketplace.plugin.whop.description":
    "Whop позволяет агентам читать и менять актуальные данные в текущем аккаунте Whop, такие как продукты, подписки и платежи, и искать в документации Whop для разработчиков. Каждый пользователь входит в свой аккаунт Whop через браузер.",
  "marketplace.plugin.whop.app":
    "Актуальные данные Whop и поиск по документации через сервер MCP Whop со входом через браузер.",
  "marketplace.plugin.whop.prompt.members": "Сколько активных подписок у каждого из моих продуктов?",
  "marketplace.plugin.whop.prompt.revenue": "Кратко опишите платежи за последние 30 дней по продуктам.",
  "marketplace.plugin.whop.prompt.apiDocs": "Как проверить вебхук Whop в моём приложении? Посмотрите в документации.",
  "marketplace.plugin.windsor.tagline": "Маркетинговые данные из многих источников",
  "marketplace.plugin.windsor.description":
    "Windsor.ai позволяет агентам запрашивать маркетинговые и аналитические данные из источников, подключённых к аккаунту Windsor.ai пользователя, таких как Google Ads, Meta Ads, GA4 и HubSpot. Каждый пользователь входит в свой аккаунт Windsor.ai через браузер.",
  "marketplace.plugin.windsor.app":
    "Запросы к маркетинговым и аналитическим данным через сервер MCP Windsor.ai со входом через браузер.",
  "marketplace.plugin.windsor.prompt.adSpend":
    "Сравните расходы на рекламу и конверсии в Google Ads и Meta Ads за прошлый месяц.",
  "marketplace.plugin.windsor.prompt.campaigns":
    "У каких кампаний в этом квартале самая высокая стоимость привлечения?",
  "marketplace.plugin.windsor.prompt.traffic": "Кратко опишите сессии GA4 по каналам за последние 30 дней.",
  "marketplace.plugin.withings.tagline": "Измерения здоровья",
  "marketplace.plugin.withings.description":
    "Withings позволяет агентам читать вес, состав тела, артериальное давление, сон и данные об активности пользователя и записывать измерения после одобрения пользователя. Нужна активная подписка Withings+, а каждый пользователь входит в свой аккаунт Withings через браузер.",
  "marketplace.plugin.withings.app":
    "Данные о весе, давлении, сне и активности через сервер MCP Withings со входом через браузер.",
  "marketplace.plugin.withings.prompt.weightTrend": "Как менялся мой вес за последние три месяца?",
  "marketplace.plugin.withings.prompt.bloodPressure":
    "Кратко опишите мои измерения давления за последний месяц для врача.",
  "marketplace.plugin.withings.prompt.sleepSteps": "Лучше ли я спал в дни, когда проходил больше 8 000 шагов?",
  "marketplace.plugin.wix.tagline": "Сайты Wix и документация для разработчиков",
  "marketplace.plugin.wix.description":
    "Wix позволяет агентам искать в документации Wix для разработчиков, просматривать сайты в текущем аккаунте и вызывать API Wix для выбранного сайта. Каждый пользователь входит в свой аккаунт Wix через браузер.",
  "marketplace.plugin.wix.app":
    "Поиск по документации Wix, просмотр сайтов и вызовы API сайта через сервер MCP Wix со входом через браузер.",
  "marketplace.plugin.wix.prompt.listSites":
    "Перечислите сайты в моём аккаунте Wix и когда каждый из них публиковался в последний раз.",
  "marketplace.plugin.wix.prompt.apiDocs": "Как запросить товары магазина через REST API Wix? Покажите пример запроса.",
  "marketplace.plugin.wix.prompt.bookings": "Какие услуги Bookings предлагает мой сайт и сколько стоит каждая?",
  "marketplace.plugin.wordpress.tagline": "Сайты и посты WordPress.com",
  "marketplace.plugin.wordpress.description":
    "WordPress.com позволяет агентам читать посты, страницы, комментарии и настройки сайта и готовить черновики контента на сайтах текущего аккаунта. Каждый пользователь входит в свой аккаунт WordPress.com через браузер и выбирает полный доступ или только чтение.",
  "marketplace.plugin.wordpress.app":
    "Доступ к сайтам, постам и комментариям через сервер MCP WordPress.com со входом через браузер.",
  "marketplace.plugin.wordpress.prompt.recentPosts": "Перечислите мои десять последних постов и их статус публикации.",
  "marketplace.plugin.wordpress.prompt.comments": "Какие комментарии на моём сайте ждут модерации?",
  "marketplace.plugin.wordpress.prompt.draftPost":
    "Подготовьте черновик поста о наших весенних часах работы, но не публикуйте его.",
  "marketplace.plugin.workable.tagline": "Воронка найма и HR",
  "marketplace.plugin.workable.description":
    "Workable позволяет агентам искать вакансии, кандидатов и этапы воронки, а также читать записи о сотрудниках и отпусках в текущем аккаунте. Права Workable текущего пользователя ограничивают то, что агент может видеть и делать.",
  "marketplace.plugin.workable.app":
    "Доступ к вакансиям, кандидатам и HR-записям через сервер MCP Workable со входом через браузер.",
  "marketplace.plugin.workable.prompt.openJobs":
    "Перечислите наши открытые вакансии и сколько кандидатов на каждом этапе.",
  "marketplace.plugin.workable.prompt.candidateSummary":
    "Кратко опишите кандидатов на этапе собеседования по вакансии бэкенд-инженера.",
  "marketplace.plugin.workable.prompt.timeOff": "Кто в команде на следующей неделе в отпуске или отгуле?",
  "marketplace.plugin.workos.tagline": "Администрирование аутентификации и SSO",
  "marketplace.plugin.workos.description":
    "WorkOS позволяет агентам управлять организациями, пользователями, подключениями SSO и каталогами, а также просматривать недавнюю активность входов в текущем рабочем пространстве WorkOS. Агент действует с собственной ролью пользователя в панели и по умолчанию использует тестовое окружение.",
  "marketplace.plugin.workos.app":
    "Управление организациями, пользователями, SSO и каталогами через сервер MCP WorkOS со входом через браузер.",
  "marketplace.plugin.workos.prompt.draftSso": "Какие подключения SSO ещё в черновике и для каких организаций?",
  "marketplace.plugin.workos.prompt.directorySync": "Какие каталоги не синхронизировались за последнюю неделю?",
  "marketplace.plugin.workos.prompt.signInActivity": "Покажите подозрительные попытки входа за последние 24 часа.",
  "marketplace.plugin.wpvibe.tagline": "Управление WordPress на своём хостинге",
  "marketplace.plugin.wpvibe.description":
    "WPVibe позволяет агентам читать и редактировать посты, медиафайлы, поля SEO, данные WooCommerce и файлы темы на самостоятельно размещённом сайте WordPress с плагином WPVibe. Каждый пользователь входит в свой аккаунт WPVibe через браузер и разрешает доступ к своему сайту.",
  "marketplace.plugin.wpvibe.app":
    "Доступ к контенту, медиафайлам и магазину WordPress через сервер MCP WPVibe со входом через браузер.",
  "marketplace.plugin.wpvibe.prompt.seoAudit": "У каких опубликованных постов нет мета-описания?",
  "marketplace.plugin.wpvibe.prompt.draftPage":
    "Подготовьте по этим заметкам страницу «О нас» и сохраните её как черновик.",
  "marketplace.plugin.wpvibe.prompt.lowStock": "Перечислите товары WooCommerce, которых на складе меньше пяти.",
  "marketplace.plugin.ynab.tagline": "Бюджет и обзор расходов",
  "marketplace.plugin.ynab.description":
    "YNAB позволяет агентам читать бюджеты, категории, счета и транзакции текущего аккаунта, чтобы отвечать на вопросы о расходах и планах. Каждый пользователь входит в свой аккаунт YNAB через браузер.",
  "marketplace.plugin.ynab.app":
    "Просмотр бюджетов, категорий и транзакций через сервер MCP YNAB со входом через браузер.",
  "marketplace.plugin.ynab.prompt.overspent": "По каким категориям в этом месяце перерасход?",
  "marketplace.plugin.ynab.prompt.dining": "Сколько я тратил на еду вне дома в каждый из последних трёх месяцев?",
  "marketplace.plugin.ynab.prompt.uncategorized": "Перечислите транзакции за последние две недели без категории.",
  "marketplace.plugin.you.tagline": "Поиск в интернете и исследования",
  "marketplace.plugin.you.description":
    "You.com позволяет агентам искать в интернете, читать содержимое страниц и проводить многошаговые исследования с указанием источников. Каждый пользователь входит в свой аккаунт You.com через браузер.",
  "marketplace.plugin.you.app":
    "Поиск в интернете, содержимое страниц и исследования через сервер MCP You.com со входом через браузер.",
  "marketplace.plugin.you.prompt.news": "Что изменилось в регулировании ИИ в ЕС в этом месяце? Укажите источники.",
  "marketplace.plugin.you.prompt.compare": "Сравните текущие цены трёх крупнейших провайдеров управляемого Postgres.",
  "marketplace.plugin.you.prompt.readPage": "Прочитайте эту статью и кратко опишите её основные утверждения.",
  "marketplace.plugin.zapier.tagline": "Действия в подключённых приложениях",
  "marketplace.plugin.zapier.description":
    "Zapier позволяет агентам выполнять действия в приложениях, которые текущий пользователь подключил в Zapier, например находить строку в таблице или готовить черновик письма. Каждый пользователь входит в свой аккаунт Zapier через браузер и выбирает действия, которые может использовать агент.",
  "marketplace.plugin.zapier.app":
    "Действия в подключённых приложениях через сервер MCP Zapier со входом через браузер.",
  "marketplace.plugin.zapier.prompt.listActions": "Какие действия Zapier вы можете сейчас выполнить для меня?",
  "marketplace.plugin.zapier.prompt.findRow": "Найдите в моей таблице заказов строку заказа 1042.",
  "marketplace.plugin.zapier.prompt.draftEmail":
    "Подготовьте черновик ответа в Gmail на последнее сообщение от команды дизайна, но не отправляйте его.",
  "marketplace.plugin.zoominfo.tagline": "B2B-данные о компаниях и контактах",
  "marketplace.plugin.zoominfo.description":
    "ZoomInfo позволяет агентам искать компании и контакты, обогащать записи аккаунтов и находить сигналы готовности к покупке в данных ZoomInfo. Каждый пользователь входит в свой аккаунт ZoomInfo через браузер, а план и права аккаунта ограничивают доступные данные.",
  "marketplace.plugin.zoominfo.app":
    "Поиск и обогащение данных о компаниях и контактах через сервер MCP ZoomInfo со входом через браузер.",
  "marketplace.plugin.zoominfo.prompt.companyProfile":
    "Дайте мне профиль Acme Robotics: размер, отрасль и недавние инвестиции.",
  "marketplace.plugin.zoominfo.prompt.findContacts":
    "Найдите руководителей ИТ в логистических компаниях Польши с численностью больше 500 сотрудников.",
  "marketplace.plugin.zoominfo.prompt.intent":
    "У каких аккаунтов из моего списка есть интерес к инструментам для хранилищ данных?",
  "marketplace.plugin.figma.auth.desktopApp": "Приложение Figma для компьютера",
  "marketplace.plugin.render.hint.apiKey": "Render Account settings → API keys",
  "marketplace.plugin.posthog.hint.apiKey": "PostHog Project settings → Personal API keys",
  "marketplace.plugin.openpanel.hint.mcpToken":
    "OpenPanel Settings → API Clients: создайте клиент с правом чтения или корневой клиент и скопируйте его токен MCP.",
  "marketplace.plugin.airtable.hint.apiKey": "Airtable account page → API",
  "marketplace.plugin.firecrawl.hint.apiKey": "Firecrawl dashboard → API keys",
  "marketplace.plugin.braveSearch.hint.apiKey": "Brave Search API dashboard → API keys",
  "marketplace.plugin.resend.hint.apiKey": "Resend dashboard → API keys",
  "marketplace.plugin.postiz.hint.apiKey": "Postiz Settings › Developers › Your API key",
  "marketplace.plugin.coinmarketcap.hint.apiKey":
    "В CoinMarketCap откройте API > Dashboard > API Keys и скопируйте свой ключ.",
  "marketplace.plugin.hevy.hint.apiKey":
    "На hevy.com откройте Settings > Developer и создайте ключ API. Нужен Hevy Pro.",
  "marketplace.plugin.highlevel.hint.token":
    "В субаккаунте HighLevel откройте Settings > Private Integrations и создайте токен.",
  "marketplace.plugin.highlevel.hint.locationId":
    "В субаккаунте HighLevel откройте Settings > Business Profile и скопируйте Location ID.",
  "marketplace.plugin.hubspot.hint.serviceKey":
    "В HubSpot откройте Development > Keys > Service keys, создайте ключ с нужными областями CRM и скопируйте его. Токен доступа приватного приложения тоже подойдёт.",
  "marketplace.plugin.tessie.hint.accessToken": "В Tessie откройте Settings > Developer и создайте токен доступа.",
  "marketplace.auth.apiKey": "API-ключ",
  "marketplace.auth.personalApiKey": "Личный API-ключ",
  "marketplace.auth.createKey": "Создать ключ",
  "marketplace.auth.mcpToken": "Токен MCP",
  "marketplace.auth.getToken": "Получить токен",
  "marketplace.auth.privateIntegrationToken": "Токен Private Integration",
  "marketplace.auth.createToken": "Создать токен",
  "marketplace.auth.locationId": "ID локации",
  "marketplace.auth.serviceKey": "Сервисный ключ",
  "marketplace.auth.accessToken": "Токен доступа",
  "marketplace.skill.doc": "SKILL.md",
  "marketplace.try.in": "Попробовать в {name}",
  "marketplace.skills.yours": "Ваши навыки",
  "marketplace.skills.seeAll": "Показать все",
  "marketplace.skills.seeAllName": "Показать все: {name}",
  "marketplace.skills.none": "Пока ни у одного агента нет навыков.",
  "marketplace.skills.noneHint": "Навык учит агента одной задаче. Добавьте навык ниже или создайте свой.",
  "marketplace.skills.sourceLabel": "Источник",
  "marketplace.skills.source.all": "Все",
  "marketplace.skills.source.verified": "Проверенные",
  "marketplace.skills.source.public": "Публичные",
  "marketplace.skills.source.verifiedLong": "Проверен OpenBot",
  "marketplace.skills.source.publicLong": "Одобрен OpenBot",
  "marketplace.skills.sortLabel": "Сортировка",
  "marketplace.skills.sortName": "Сортировка: {name}",
  "marketplace.skills.sort.installs": "Популярные",
  "marketplace.skills.sort.updated": "Недавно обновлённые",
  "marketplace.skills.sort.name": "Название",
  "marketplace.skills.featured": "Рекомендуемые",
  "marketplace.skills.all": "Все навыки",
  "marketplace.skills.count": {
    one: "{count} навык",
    few: "{count} навыка",
    many: "{count} навыков",
    other: "{count} навыка",
  },
  "marketplace.skills.searchIn": "Поиск: {name}",
  "marketplace.skills.missing": "Этого навыка нет в каталоге.",
  "marketplace.skills.state.off": "Выключен",
  "marketplace.skills.state.repair": "Требует восстановления",
  "marketplace.skills.state.update": "Есть обновление",
  "marketplace.skills.state.modified": "Изменён вами",
  "marketplace.skills.stateOn": "{state}: {agents}",
  "marketplace.skills.version": "Версия {version}",
  "marketplace.skills.origin.local": "Создан на этом компьютере",
  "marketplace.skills.origin.workspace": "В папке этого агента",
  "marketplace.skills.origin.marketplace": "Из каталога · версия {version}",
  "marketplace.skills.origin.github": "Из GitHub · {repository}",
  "marketplace.skills.github.search": "Поиск или ссылка на GitHub",
  "marketplace.skills.github.reading": "Поиск навыков в репозитории",
  "marketplace.skills.github.trust": "OpenBot не проверял навыки из GitHub. Прочитайте навык, прежде чем добавить его.",
  "marketplace.skills.github.source": "GitHub · {repository}, коммит {commit}",
  "marketplace.skills.github.open": "GitHub",
  "marketplace.skills.github.openName": "Открыть {repository} на GitHub",
  "marketplace.skills.status.notAdded": "Не добавлен",
  "marketplace.skills.status.on": "Включён: {agents}",
  "marketplace.skills.agentCount": {
    one: "{count} агент",
    few: "{count} агента",
    many: "{count} агентов",
    other: "{count} агента",
  },
  "marketplace.skills.allAgents": "все агенты",
  "marketplace.skills.agentsTitle": "Агенты · {total}",
  "marketplace.skills.agents.search": "Поиск агентов",
  "marketplace.skills.agents.searchName": "Поиск агентов с навыком «{name}»",
  "marketplace.skills.agents.noMatch": "Нет агентов по запросу «{query}».",
  "marketplace.skills.agents.removeAll": "Удалить у всех",
  "marketplace.skills.agents.removeAllName": {
    one: "Удалить «{name}» у {count} агента",
    few: "Удалить «{name}» у всех {count} агентов",
    many: "Удалить «{name}» у всех {count} агентов",
    other: "Удалить «{name}» у всех {count} агента",
  },
  "marketplace.skills.agent.toggle": "«{name}»: {agent}",
  "marketplace.skills.agent.remove": "Удалить",
  "marketplace.skills.agent.removeName": "Удалить «{name}»: {agent}",
  "marketplace.skills.add": "Добавить",
  "marketplace.skills.addName": "Добавить «{name}» агентам",
  "marketplace.skills.addToAgents": "Добавить агентам",
  "marketplace.skills.onOf": "Включён у {have} из {total}",
  "marketplace.skills.chooseAgents": "«{name}» есть у: {agents}. Выбрать агентов",
  "marketplace.skills.dialog.list": "Агенты с навыком «{name}»",
  "marketplace.skills.dialog.search": {
    one: "Поиск среди {count} агента",
    few: "Поиск среди {count} агентов",
    many: "Поиск среди {count} агентов",
    other: "Поиск среди {count} агента",
  },
  "marketplace.skills.dialog.all": {
    one: "{count} агент",
    few: "Все {count} агента",
    many: "Все {count} агентов",
    other: "Все {count} агента",
  },
  "marketplace.skills.dialog.allMatches": {
    one: "{count} совпадение",
    few: "Все {count} совпадения",
    many: "Все {count} совпадений",
    other: "Все {count} совпадения",
  },
  "marketplace.skills.dialog.checked": "{checked} из {total}",
  "marketplace.skills.dialog.save": "Сохранить",
  "marketplace.skills.dialog.saveBoth": "Сохранить: добавить {added}, удалить {removed}",
  "marketplace.skills.dialog.addTo": "Добавить: {agents}",
  "marketplace.skills.dialog.removeFrom": "Удалить у: {agents}",
  "marketplace.skills.dialog.full": "Достигнут лимит навыков",
  "marketplace.skills.dialog.unread": "Навыки не прочитаны",
  "marketplace.skills.local.gone": "Сейчас ни у одного агента нет этого навыка.",
  "marketplace.skills.library.deleteTitle": "Удалить из библиотеки",
  "marketplace.skills.library.deleteDescription":
    "Удаляет этот навык из библиотеки навыков. Агенты, у которых он есть, тоже его теряют.",
  "marketplace.skills.library.confirmTitle": "Удалить «{name}»?",
  "marketplace.skills.library.confirmDescription": "Навык будет удалён из библиотеки навыков. Это нельзя отменить.",
  "marketplace.skills.library.confirm": "Удалить навык",
  "marketplace.skills.library.removedFrom": {
    one: "Удаляется у {count} агента",
    few: "Удаляется у {count} агентов",
    many: "Удаляется у {count} агентов",
    other: "Удаляется у {count} агента",
  },
  "marketplace.skills.library.unused": "Ни у одного агента",
  "marketplace.skills.library.selectAll": "Выбрать все",
  "marketplace.skills.library.deleteCount": {
    one: "Удалить {count}",
    few: "Удалить {count}",
    many: "Удалить {count}",
    other: "Удалить {count}",
  },
  "marketplace.skills.library.select": "Выбрать {name}",
  "marketplace.skills.library.toDelete": "Навыки для удаления",
  "marketplace.skills.library.confirmManyTitle": {
    one: "Удалить {count} навык?",
    few: "Удалить {count} навыка?",
    many: "Удалить {count} навыков?",
    other: "Удалить {count} навыка?",
  },
  "marketplace.skills.library.confirmManyDescription":
    "Ни у одного агента нет этих навыков. Они будут удалены из библиотеки навыков. Это нельзя отменить.",
  "marketplace.skills.library.confirmMany": {
    one: "Удалить {count} навык",
    few: "Удалить {count} навыка",
    many: "Удалить {count} навыков",
    other: "Удалить {count} навыка",
  },

  "marketplace.notice.agentAdded": "Агент «{name}» добавлен.",
  "marketplace.notice.agentUpdated": "Агент «{name}» обновлён.",
  "marketplace.notice.appConnected": "«{name}» подключено.",
  "marketplace.notice.appDisconnected": "«{name}» отключено.",
  "marketplace.notice.serverRemoved": "Сервер «{name}» удалён.",
  "marketplace.notice.skillInstalled": {
    one: "Навык «{name}» установлен для {count} агента.",
    few: "Навык «{name}» установлен для {count} агентов.",
    many: "Навык «{name}» установлен для {count} агентов.",
    other: "Навык «{name}» установлен для {count} агента.",
  },
  "marketplace.notice.skillRemoved": {
    one: "Навык «{name}» удалён у {count} агента.",
    few: "Навык «{name}» удалён у {count} агентов.",
    many: "Навык «{name}» удалён у {count} агентов.",
    other: "Навык «{name}» удалён у {count} агента.",
  },
  "marketplace.error.skillPartial": "«{name}» не изменился у этих агентов: {agents}. {reason}",

  "marketplace.error.openLink": "Не удалось открыть ссылку.",
  "marketplace.error.copyLink": "Не удалось скопировать ссылку.",
  "marketplace.error.connectNoServer": "Выберите локальный сервер, чтобы подключить это приложение.",
  "marketplace.error.installNoServer": "Выберите локальный сервер, чтобы установить плагин.",
  "marketplace.error.installNoAgent": "Выберите агента, чтобы установить навыки этого плагина.",
  "marketplace.error.installLocalOnHost":
    "Установите «{name}» на компьютере, где работают эти агенты: приложение запускает свой сервер на этом компьютере.",
  "marketplace.error.installOnHost":
    "Установите «{name}» на компьютере, где работают эти агенты: приложению нужен вход через браузер.",
  "marketplace.error.appInvalid": "Не удалось добавить «{name}»: {reason}",
  "marketplace.error.appNotConnected": "Не удалось подключить «{name}»: {reason}",
  "marketplace.error.uninstallNoServer": "Выберите локальный сервер, чтобы удалить плагин.",
  "marketplace.error.uninstallPartial": "Часть «{name}» удалить не удалось. {failures}",
  "marketplace.error.actionFailed": "Не удалось выполнить действие в каталоге. Повторите попытку.",
  "marketplace.thisAgent": "этот агент",
} as const satisfies PartialTranslation<typeof source>;
