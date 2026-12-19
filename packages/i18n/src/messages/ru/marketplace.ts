import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/marketplace";

export const messages = {
  "marketplace.category.coding": "Разработка",
  "marketplace.category.design": "Дизайн",
  "marketplace.category.dataAnalytics": "Аналитика и данные",
  "marketplace.category.documents": "Документы",
  "marketplace.category.productivity": "Эффективность",
  "marketplace.category.research": "Исследования",
  "marketplace.category.automation": "Автоматизация",
  "marketplace.category.other": "Прочее",
  "marketplace.loadFailed": "Не удалось загрузить маркетплейс.",
  "marketplace.loading.skills": "Навыки загружаются",
  "marketplace.loading.agents": "Агенты загружаются",
  "marketplace.noMatch.skills": "Нет навыков, подходящих под этот поиск.",
  "marketplace.noMatch.agents": "Нет агентов, подходящих под этот поиск.",
  "marketplace.loadMore": "Показать ещё",
  "marketplace.version": "Версия: {version}",
  "marketplace.title": "Маркетплейс",
  "marketplace.kinds": "Типы содержимого маркетплейса",
  "marketplace.tab.agents": "Агенты",
  "marketplace.tab.skills": "Навыки",
  "marketplace.tab.dashboards": "Панели",
  "marketplace.tab.themes": "Темы",
  "marketplace.description.dashboards": "Добавьте страницу на панель агента.",
  "marketplace.description.themes": "Измените цвета OpenBot.",
  "marketplace.noMatch.dashboards": "По этому запросу нет панелей.",
  "marketplace.noMatch.themes": "По этому запросу нет тем.",
  "marketplace.noMatch.showDashboards": {
    one: "Показать {count} панель",
    few: "Показать {count} панели",
    many: "Показать {count} панелей",
    other: "Показать {count} панели",
  },
  "marketplace.noMatch.showThemes": {
    one: "Показать {count} тему",
    few: "Показать {count} темы",
    many: "Показать {count} тем",
    other: "Показать {count} темы",
  },
  "marketplace.empty.dashboards": "В маркетплейсе пока нет панелей.",
  "marketplace.empty.themes": "В маркетплейсе пока нет тем.",
  "marketplace.community.title": "Сообщество",
  "marketplace.community.missing": "Эта публикация больше недоступна.",
  "marketplace.community.use": "Применить",
  "marketplace.community.useNamed": "Применить тему «{name}»",
  "marketplace.community.inUse": "Активна",
  "marketplace.community.connect": "Подключиться к {name}?",
  "marketplace.community.connectNotice":
    "Агенты смогут отправлять данные на этот сервер и использовать его инструменты. Подключайтесь, только если доверяете этому адресу.",
  "marketplace.community.submissions": "Ваши заявки",
  "marketplace.community.signIn": "Войдите, чтобы отправить заявку на проверку.",
  "marketplace.community.refresh": "Обновить заявки",
  "marketplace.community.submit": "Предложить",
  "marketplace.community.submitTitle": "Отправить в маркетплейс",
  "marketplace.community.submitNotice":
    "OpenBot проверит содержимое и ваше отображаемое имя и опубликует их после одобрения. Перед отправкой удалите секреты и личные данные.",
  "marketplace.community.submitReview": "На проверку",
  "marketplace.community.edit": "Изменить описание",
  "marketplace.community.newVersion": "Новая версия",
  "marketplace.community.submitVersion": "Отправить версию",
  "marketplace.community.save": "Сохранить и отправить",
  "marketplace.community.revise": "Внести изменения",
  "marketplace.community.type": "Тип",
  "marketplace.community.app": "Приложение",
  "marketplace.community.name": "Название",
  "marketplace.community.tagline": "Краткое описание",
  "marketplace.community.notes": "Что изменилось",
  "marketplace.community.endpoint": "URL сервера MCP",
  "marketplace.community.urlHint": "Укажите общедоступный HTTPS-адрес без учётных данных, строки запроса и фрагмента.",
  "marketplace.community.markdown": "Markdown панели",
  "marketplace.community.markdownHint":
    "Используйте текст, статистику и графики. Не добавляйте HTML, изображения и ссылки на действия.",
  "marketplace.community.import": "Выбрать файл",
  "marketplace.community.palette": "Выбрать сохранённую тему",
  "marketplace.community.themeFile": "Выбрать файл темы (.json)",
  "marketplace.community.versionHint": "Введите версию, например 1.0.0.",
  "marketplace.community.review": "Ход проверки",
  "marketplace.community.submitted": "Отправлено",
  "marketplace.community.inReview": "На проверке",
  "marketplace.community.changesRequested": "Нужны изменения",
  "marketplace.community.listed": "Опубликовано",
  "marketplace.community.live": "Версия {version} останется доступной, пока OpenBot не одобрит изменение.",
  "marketplace.community.versions": "Версии",
  "marketplace.community.preview.agent": "Менеджер выпусков",
  "marketplace.community.preview.question": "Примечания к выпуску готовы. Отправить сейчас?",
  "marketplace.community.preview.reply": "Да, отправь их команде.",
  "marketplace.community.preview.sent": "Отправлено команде.",

  "marketplace.description.apps": "Подключите инструменты и сервисы, с которыми работают ваши агенты.",
  "marketplace.description.agents": "Готовые агенты со своими инструкциями и навыками.",
  "marketplace.description.skills": "Инструкции, которые учат агента выполнять задачу или работать с инструментом.",
  "marketplace.plugins.missing": "В каталоге OpenBot нет такого плагина.",
  "marketplace.agents.loadingDetail": "Загружаем сведения об агенте…",
  "marketplace.agents.skills": "Навыки",
  "marketplace.agents.routines": "Регулярные задачи",
  "marketplace.agents.routineInactive": "Выключена",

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
  "marketplace.agents.source.pending": "Ещё не проверено",
  "marketplace.skill.loading": "Навык загружается",
  "marketplace.try.readFailed": "OpenBot не смог прочитать навыки этого агента. Повторите попытку.",
  "marketplace.try.enable": "Включите этот навык в настройках агента, чтобы попробовать его.",
  "marketplace.try.repair": "Исправьте этот навык в настройках агента, чтобы попробовать его.",
  "marketplace.try.update": "Обновите этот навык, чтобы попробовать эту версию.",
  "marketplace.try.composerUnavailable": "Поле ввода для агента недоступно.",
  "marketplace.open": "Открыть {name}",
  "marketplace.tab.apps": "Приложения",
  "marketplace.crumbs.label": "Путь",
  "marketplace.search.label": "Поиск по маркетплейсу",
  "marketplace.search.placeholder": "Поиск",
  "marketplace.installs": {
    one: "Установок: {installs}",
    few: "Установок: {installs}",
    many: "Установок: {installs}",
    other: "Установок: {installs}",
  },
  "marketplace.filter.clear": "Очистить фильтры",
  "marketplace.noMatch.apps": "Нет приложений, подходящих под этот поиск.",
  "marketplace.noMatch.filters": "По этим фильтрам ничего не найдено.",
  "marketplace.noMatch.showAgents": {
    one: "Показать агентов: {count}",
    few: "Показать агентов: {count}",
    many: "Показать агентов: {count}",
    other: "Показать агентов: {count}",
  },
  "marketplace.noMatch.showApps": {
    one: "Показать приложения: {count}",
    few: "Показать приложения: {count}",
    many: "Показать приложения: {count}",
    other: "Показать приложения: {count}",
  },
  "marketplace.noMatch.showSkills": {
    one: "Показать навыки: {count}",
    few: "Показать навыки: {count}",
    many: "Показать навыки: {count}",
    other: "Показать навыки: {count}",
  },
  "marketplace.empty.agents": "В маркетплейсе пока нет агентов.",
  "marketplace.empty.apps": "В маркетплейсе пока нет приложений.",
  "marketplace.empty.skills": "В маркетплейсе пока нет навыков.",
  "marketplace.properties.creator": "Создатель",
  "marketplace.properties.category": "Категория",
  "marketplace.properties.version": "Версия",
  "marketplace.properties.updated": "Дата обновления",
  "marketplace.properties.installs": "Число установок",
  "marketplace.agent.add": "Добавить",
  "marketplace.agent.addNamed": "Добавить {name}",
  "marketplace.agent.addAgent": "Добавить агента",
  "marketplace.agent.added": "Уже добавлен",
  "marketplace.agent.updateAvailable": "Есть обновление",
  "marketplace.agent.update": "Обновить",
  "marketplace.agent.openChat": "Перейти в чат",
  "marketplace.app.connect": "Подключить",
  "marketplace.app.reconnect": "Подключить заново",
  "marketplace.app.connectNamed": "Подключить {name}",
  "marketplace.app.reconnectNamed": "Подключить заново: {name}",
  "marketplace.app.connected": "Подключено",
  "marketplace.app.attention": "Нужно внимание",

  "marketplace.app.partialTitle": "{name}: установка не завершена",
  "marketplace.app.partialDescription": "Часть приложений или навыков не установлена. «Переподключить» установит их.",
  "marketplace.app.pausedTitle": "{name} выключено",
  "marketplace.app.pausedDescription": "Агенты не получают инструменты {name}. «Переподключить» включит его.",
  "marketplace.app.notConnected": "Не подключён",
  "marketplace.app.paused": "Приостановлено",
  "marketplace.app.custom": "MCP-сервер",
  "marketplace.app.githubTagline": "Репозитории, задачи и pull request'ы",
  "marketplace.app.onePasswordTagline": "Вход на сайты с общими логинами",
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
  "marketplace.app.onePasswordCategory": "Логины и управление учётными данными",
  "marketplace.app.yourApps": "Мои приложения",
  "marketplace.app.off": "Выключено",
  "marketplace.app.addCustom": "Добавить своё",
  "marketplace.app.server": "Сервер",
  "marketplace.app.command": "Команда",
  "marketplace.app.address": "Адрес",
  "marketplace.app.disconnect.title": "Отключить {name}",
  "marketplace.app.disconnect.description":
    "Удалить {name} и его навыки с этого компьютера. Позже его можно подключить снова.",
  "marketplace.app.disconnect.action": "Отключить",
  "marketplace.app.remove.title": "Убрать сервер",
  "marketplace.app.remove.description": "Агенты перестанут пользоваться этим сервером, а его настройки удалятся.",
  "marketplace.app.remove.action": "Убрать",
  "marketplace.app.remove.confirmTitle": "Удалить {name}?",
  "marketplace.app.remove.keep": "Сохранить",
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
    "{name} отклонил сохранённый вход. Ваши агенты не смогут его использовать, пока вы не войдёте снова.",
  "marketplace.plugin.aave.tagline": "Aave: данные и транзакции",
  "marketplace.plugin.aave.description":
    "Aave помогает изучать актуальные рынки Aave V3 и V4, просматривать позиции кошельков и управление DAO, моделировать кредитные операции и готовить некастодиальные транзакции. Каждая транзакция возвращается неподписанной: плагин читает рынки и составляет вызов, а кошелёк остаётся у пользователя.",
  "marketplace.plugin.aave.app":
    "Актуальные рынки V3 и V4, позиции кошельков, управление DAO и подготовленные транзакции через один сервер MCP.",
  "marketplace.plugin.aave.prompt.stablecoinYield": "Где сейчас можно заработать больше всего на стейблкоинах в Aave?",
  "marketplace.plugin.aave.prompt.usdcRates": "Что сейчас платит больше по USDC: Aave V3 или V4 на Ethereum?",
  "marketplace.plugin.aave.prompt.healthFactor":
    "Каков коэффициент здоровья у 0x0a42b2f3a0d54157dbd7cc346335a4f1909fc02c и как далеко он от ликвидации?",
  "marketplace.plugin.t3Code.tagline": "Запуск и отслеживание веток T3 Code",
  "marketplace.plugin.t3Code.description":
    "Агенты запускают ветки T3 Code в ваших проектах, ждут их завершения и читают результаты. T3 Code решает, что может делать OpenBot: Read only, Supervised или Full access.",
  "marketplace.plugin.t3Code.app": "Ветки, проекты и модели среды T3 Code.",
  "marketplace.plugin.t3Code.prompt.launch": "Запусти в моём проекте ветку T3 Code, которая исправит падающий тест.",
  "marketplace.plugin.t3Code.prompt.wait": "Дождись завершения моих веток T3 Code и скажи, каким из них нужен ответ.",
  "marketplace.plugin.t3Code.prompt.list": "Какие ветки T3 Code сейчас работают?",
  "marketplace.t3Code.steps": "Шаги",
  "marketplace.t3Code.step.where": "Расположение",
  "marketplace.t3Code.step.signIn": "Вход",
  "marketplace.t3Code.step.agents": "Агенты",
  "marketplace.t3Code.where.title": "Где работает T3 Code?",
  "marketplace.t3Code.where.description": "OpenBot подключается к MCP-серверу этого T3 Code.",
  "marketplace.t3Code.where.choice": "Где работает T3 Code",
  "marketplace.t3Code.where.here": "Этот компьютер",
  "marketplace.t3Code.where.server": "Сервер {name}",
  "marketplace.t3Code.where.found": "Найден",
  "marketplace.t3Code.where.looking": "Поиск",
  "marketplace.t3Code.where.notRunning": "Не запущен",
  "marketplace.t3Code.where.foundHint": "{address} · версия {version}",
  "marketplace.t3Code.where.notRunningHint": "Откройте T3 Code на этом компьютере, чтобы использовать его здесь.",
  "marketplace.t3Code.where.notRunningServerHint": "Запустите T3 Code на {name}, чтобы использовать его там.",
  "marketplace.t3Code.where.other": "Другой компьютер",
  "marketplace.t3Code.where.otherHint": "Используйте его MCP URL из T3 Code › Settings › Sharing & access.",
  "marketplace.t3Code.where.address": "MCP URL",
  "marketplace.t3Code.where.invalid": "Вставьте MCP URL, который показывает T3 Code.",
  "marketplace.t3Code.where.notSecure":
    "Для входа нужен адрес https. Включите T3 Connect в T3 Code и используйте его MCP URL.",
  "marketplace.t3Code.agents.title": "Выберите агентов, которые используют T3 Code",
  "marketplace.t3Code.agents.description":
    "Только эти агенты получают инструменты T3 Code. Это можно изменить позже на этой странице.",
  "marketplace.t3Code.agents.label": "Агенты, которые могут использовать T3 Code",
  "marketplace.plugin.canva.tagline": "Дизайны, ассеты и экспорт",
  "marketplace.plugin.canva.description":
    "Canva позволяет создавать и редактировать дизайны словами, искать по собственной библиотеке дизайнов, загружать и упорядочивать ресурсы, экспортировать в формате, нужном для канала, и оставлять комментарии там, где идёт работа. Каждый пользователь входит в собственный аккаунт Canva, и агент может делать всё, что доступно этому аккаунту.",
  "marketplace.plugin.canva.app":
    "Создание и редактирование дизайнов, поиск по библиотеке, управление ресурсами и брендом, экспорт и комментарии через один MCP-сервер.",
  "marketplace.plugin.canva.prompt.recentDesign": "Покажи мой последний отредактированный дизайн в Canva.",
  "marketplace.plugin.canva.prompt.socialResize":
    "Измени размер моего постера к запуску для Instagram и экспортируй оба варианта в PNG.",
  "marketplace.plugin.canva.prompt.deckFromNotes":
    "Преврати эти заметки к релизу в презентацию Canva из шести слайдов.",
  "marketplace.plugin.linear.tagline": "Задачи и приоритизация проектов",
  "marketplace.plugin.linear.description":
    "Linear позволяет агентам перечислять назначенные задачи, разбирать бэклог, обновлять статусы и составлять черновики новых задач в рабочем пространстве, к которому принадлежит аккаунт, в который выполнен вход. Каждый пользователь входит в собственный аккаунт Linear через браузер.",
  "marketplace.plugin.linear.app":
    "Поиск задач, разбор, обновление статусов и создание задач через сервер MCP Linear со входом через браузер.",
  "marketplace.plugin.linear.prompt.myWeek": "Какие задачи назначены мне на эту неделю?",
  "marketplace.plugin.linear.prompt.backlog": "Разбери бэклог: что устарело, заблокировано или осталось без владельца?",
  "marketplace.plugin.linear.prompt.newIssue": "Создай задачу о сбое в очереди синхронизации с шагами воспроизведения.",
  "marketplace.plugin.notion.tagline": "Документация и база знаний",
  "marketplace.plugin.notion.description":
    "Notion позволяет агентам читать и писать страницы, искать по рабочему пространству и вести заметки о встречах и спецификации там, где команда уже работает. Каждый пользователь входит в собственный аккаунт Notion через браузер.",
  "marketplace.plugin.notion.app":
    "Поиск, чтение и запись страниц и навигация по рабочему пространству через MCP-сервер Notion со входом через браузер.",
  "marketplace.plugin.notion.prompt.findSpec": "Найди актуальную спецификацию запуска и кратко опиши открытые вопросы.",
  "marketplace.plugin.notion.prompt.meetingNotes":
    "Преврати эти пункты в структурированную заметку о встрече в пространстве моей команды.",
  "marketplace.plugin.notion.prompt.updateDoc": "Обнови документ по онбордингу новым чек-листом релиза.",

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
  "marketplace.plugin.figma.tagline": "Макеты и прототипы",
  "marketplace.plugin.figma.description":
    "Figma позволяет агентам читать файлы дизайна, изучать компоненты, стили и переменные и передавать инженерам производственные спецификации. Она подключается к серверу MCP в приложении Figma для компьютера на этом компьютере. Сервер может только читать дизайны; поддержка записи в разработке.",
  "marketplace.plugin.figma.app":
    "Контекст дизайна, метаданные, переменные и скриншоты через сервер MCP в приложении Figma для компьютера. Пока только чтение.",
  "marketplace.plugin.figma.prompt.handoff":
    "Подготовь передачу файла оформления заказа: перечисли экраны, компоненты и стили.",
  "marketplace.plugin.figma.prompt.audit": "Проверь этот файл на непоследовательные отступы и использование цвета.",
  "marketplace.plugin.figma.prompt.assets": "Выгрузи маркетинговые значки в масштабе 2x для пакета приложения.",
  "marketplace.plugin.paper.tagline": "Дизайн-холст на основе HTML и CSS",
  "marketplace.plugin.paper.description":
    "Paper позволяет агентам читать и записывать файл дизайна, открытый в Paper Desktop: изучать артборды, выделения, вычисленные стили, JSX и токены, а также создавать и менять фреймы, текст и стили. Установите Paper Desktop, один раз откройте его и откройте файл, прежде чем начинать. OpenBot запускает Paper CLI, который устанавливает Paper Desktop. Ключ для Paper не нужен. Инструменты записи меняют открытый файл, поэтому проверяйте каждую запись, прежде чем одобрить её.",
  "marketplace.plugin.paper.app":
    "Читает и записывает открытый файл Paper Desktop через локальный сервер MCP, который ретранслирует Paper CLI. Нужен Paper Desktop с открытым файлом.",
  "marketplace.plugin.paper.prompt.implement":
    "Реализуй выбранный фрейм Paper в этой кодовой базе по нашим правилам оформления кода.",
  "marketplace.plugin.paper.prompt.codeToDesign":
    "Возьми стили из этого репозитория и спроектируй в Paper страницу настроек.",
  "marketplace.plugin.paper.prompt.tokens":
    "Перечисли токены дизайна в открытом файле Paper и сравни их с нашей темой.",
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
  "marketplace.plugin.sentry.tagline": "Ошибки и разбор сбоев",
  "marketplace.plugin.sentry.description":
    "Sentry позволяет агентам искать недавние ошибки, изучать трассировки стека и затронутые релизы и кратко описывать, что сломалось после деплоя. Каждый пользователь входит в собственный аккаунт Sentry через браузер.",
  "marketplace.plugin.sentry.app":
    "Поиск ошибок, изучение проблем и состояние релизов через сервер MCP Sentry со входом через браузер.",
  "marketplace.plugin.sentry.prompt.newErrors": "Какие новые ошибки появились после деплоя вчера?",
  "marketplace.plugin.sentry.prompt.topCrash": "Объясни главный сбой в мобильном проекте и его вероятную причину.",
  "marketplace.plugin.sentry.prompt.releaseHealth": "Насколько здоров текущий релиз в сравнении с прошлым?",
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
  "marketplace.plugin.cloudflare.tagline": "Workers, DNS, хранилище и журналы",
  "marketplace.plugin.cloudflare.description":
    "Cloudflare позволяет агентам перечислять Workers, записи DNS, R2, D1 и KV и управлять ими через API Cloudflare, запрашивать журналы Workers и искать по документации Cloudflare. Каждый пользователь входит в собственный аккаунт Cloudflare через браузер. На странице согласия Cloudflare выберите Read only: вариант по умолчанию, Minimal, не позволяет агентам видеть Workers, журналы и записи DNS. С правами на запись агенты могут развёртывать и удалять Workers, менять записи DNS и другие настройки аккаунта.",
  "marketplace.plugin.cloudflare.app":
    "Workers, DNS, хранилище и журналы через сервер API MCP Cloudflare со входом через браузер.",
  "marketplace.plugin.cloudflare.prompt.workers": "Какие Workers задеплоены в моём аккаунте Cloudflare?",
  "marketplace.plugin.cloudflare.prompt.errors": "В каких Cloudflare Workers за последний час были ошибки?",
  "marketplace.plugin.cloudflare.prompt.dns": "Перечисли записи DNS каждой зоны в моём аккаунте Cloudflare.",
  "marketplace.plugin.supabase.tagline": "Базы данных, логи и edge functions",
  "marketplace.plugin.supabase.description":
    "Supabase позволяет агентам просматривать проекты, выполнять SQL, читать схемы таблиц и логи, проверять рекомендации advisors по безопасности и производительности, управлять edge functions и ветками и искать в документации Supabase. Каждый пользователь входит в свой аккаунт Supabase через браузер и выбирает организацию. Агенты получают полный доступ: они могут выполнять SQL, который меняет или удаляет данные, применять миграции, развёртывать edge functions, создавать и приостанавливать проекты.",
  "marketplace.plugin.supabase.app":
    "Базы данных, логи и edge functions через MCP-сервер Supabase со входом в браузере.",
  "marketplace.plugin.supabase.prompt.projects": "Какие проекты есть в моей организации Supabase?",
  "marketplace.plugin.supabase.prompt.tables": "Покажите таблицы и столбцы моей базы данных Supabase.",
  "marketplace.plugin.supabase.prompt.errors": "Какие ошибки записал мой проект Supabase за последний час?",
  "marketplace.plugin.context7.tagline": "Свежая документация по библиотекам",
  "marketplace.plugin.context7.description":
    "Context7 получает актуальную документацию и справочники API для библиотек и фреймворков, чтобы ответы соответствовали версии, которую проект действительно использует. Ему не нужны ни аккаунт, ни ключ.",
  "marketplace.plugin.context7.app": "Поиск актуальной документации библиотек через сервер MCP Context7 без входа.",
  "marketplace.plugin.context7.prompt.apiCheck": "Каков актуальный API виртуализированных списков в этом фреймворке?",
  "marketplace.plugin.context7.prompt.migrate": "Что изменилось между версиями 2 и 3 этого маршрутизатора?",
  "marketplace.plugin.context7.prompt.example": "Покажи актуальный пример загрузки файлов с аутентификацией.",
  "marketplace.plugin.stripe.tagline": "Платежи и проверка выставления счетов",
  "marketplace.plugin.stripe.description":
    "Stripe позволяет агентам искать платежи, клиентов и счета и составлять черновики платёжных ссылок в аккаунте, доступном вошедшему пользователю. Каждый пользователь входит в собственный аккаунт Stripe через браузер.",
  "marketplace.plugin.stripe.app": "Поиск платежей, клиентов и счетов через MCP-сервер Stripe со входом через браузер.",
  "marketplace.plugin.stripe.prompt.payment": "Найди этот платёж и объясни, почему он не прошёл.",
  "marketplace.plugin.stripe.prompt.customer": "Кратко опиши счета этого клиента и его неоплаченный баланс.",
  "marketplace.plugin.stripe.prompt.link": "Составь черновик платёжной ссылки на тариф Pro за 49 в месяц.",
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
  "marketplace.plugin.posthog.tagline": "Аналитика продукта и флаги",
  "marketplace.plugin.posthog.description":
    "PostHog позволяет агентам запрашивать события и воронки, изучать флаги функций и кратко описывать, что изменилось после релиза. Личный ключ API из настроек проекта передаётся в одном заголовке Authorization.",
  "marketplace.plugin.posthog.app":
    "Доступ к событиям, воронкам и флагам функций через сервер MCP PostHog с личным ключом API.",
  "marketplace.plugin.posthog.prompt.funnel": "Что с воронкой регистрации за последние 14 дней?",
  "marketplace.plugin.posthog.prompt.flag": "Какие флаги функций включены у этого пользователя?",
  "marketplace.plugin.posthog.prompt.release": "Изменилась ли активация после прошлонедельного релиза?",
  "marketplace.plugin.airtable.tagline": "Записи и базы",
  "marketplace.plugin.airtable.description":
    "Airtable позволяет агентам перечислять базы, читать и обновлять записи и кратко описывать содержимое таблиц. Ключ API со страницы аккаунта передаётся локальному серверу в одной переменной среды.",
  "marketplace.plugin.airtable.app": "Список баз и доступ к записям через локальный сервер MCP с ключом API Airtable.",
  "marketplace.plugin.airtable.prompt.bases": "Какие базы мне доступны?",
  "marketplace.plugin.airtable.prompt.records": "Кратко опиши таблицу трекера запуска.",
  "marketplace.plugin.airtable.prompt.update": "Отметь выпущенные функции как выполненные в базе дорожной карты.",
  "marketplace.plugin.firecrawl.tagline": "Извлечение данных из веба и поиск",
  "marketplace.plugin.firecrawl.description":
    "Firecrawl позволяет агентам собирать данные со страниц, извлекать структурированные данные и искать в вебе через один API. Ключ API с панели Firecrawl передаётся локальному серверу в одной переменной среды.",
  "marketplace.plugin.firecrawl.app":
    "Сбор данных со страниц, извлечение и веб-поиск через локальный сервер MCP с ключом API Firecrawl.",
  "marketplace.plugin.firecrawl.prompt.scrape": "Извлеки таблицу цен с этой страницы как структурированные данные.",
  "marketplace.plugin.firecrawl.prompt.research": "Изучи цены конкурентов и укажи страницу-источник для каждой.",
  "marketplace.plugin.firecrawl.prompt.monitor": "Что изменилось на нашей странице журнала изменений в этом месяце?",
  "marketplace.plugin.braveSearch.tagline": "Приватный поиск в вебе",
  "marketplace.plugin.braveSearch.description":
    "Brave Search позволяет агентам искать в вебе и получать местные результаты без отслеживания. Ключ API с панели Brave Search API передаётся локальному серверу в одной переменной среды.",
  "marketplace.plugin.braveSearch.app": "Веб-поиск и местный поиск через локальный сервер MCP с ключом API Brave.",
  "marketplace.plugin.braveSearch.prompt.search": "Что пишут рецензенты об этой версии фреймворка?",
  "marketplace.plugin.braveSearch.prompt.news": "Найди сегодняшние анонсы в этой области продукта.",
  "marketplace.plugin.braveSearch.prompt.compare": "Сравни этих двух поставщиков, указав источники.",
  "marketplace.plugin.obsidian.tagline": "Заметки в вашем хранилище",
  "marketplace.plugin.obsidian.description":
    "Obsidian позволяет агентам искать, читать и записывать заметки в вашем хранилище, и хранилище становится их памятью. Локальный сервер подключается к плагину Local REST API в приложении Obsidian на этом компьютере. API-ключ плагина передаётся локальному серверу в одной переменной окружения. Не закрывайте Obsidian, пока агенты с ним работают.",
  "marketplace.plugin.obsidian.app":
    "Поиск, чтение и правка заметок через локальный MCP-сервер с ключом плагина Local REST API.",
  "marketplace.plugin.obsidian.prompt.recall": "Что сказано в моих заметках о решениях по этому проекту?",
  "marketplace.plugin.obsidian.prompt.save": "Сохраните это решение как новую заметку в моём хранилище.",
  "marketplace.plugin.obsidian.prompt.log": "Добавьте сводку сегодняшней работы в мою заметку «Журнал работы».",
  "marketplace.plugin.obsidian.hint.apiKey": "В Obsidian откройте Settings > Local REST API и скопируйте API-ключ.",
  "marketplace.plugin.resend.tagline": "Транзакционные письма",
  "marketplace.plugin.resend.description":
    "Resend позволяет агентам отправлять транзакционные письма и проверять доставку через один API. Ключ API с панели Resend передаётся локальному серверу в одной переменной среды.",
  "marketplace.plugin.resend.app": "Отправка писем и проверка доставки через локальный сервер MCP с ключом API Resend.",
  "marketplace.plugin.resend.prompt.send": "Отправь черновик анонса запуска в бета-рассылку.",
  "marketplace.plugin.resend.prompt.status": "Письмо со счётом дошло до клиента?",
  "marketplace.plugin.resend.prompt.template": "Составь черновик письма для сброса пароля в новом сценарии.",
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
  "marketplace.plugin.trypost.tagline": "Планировщик публикаций в соцсетях",
  "marketplace.plugin.trypost.description":
    "TryPost позволяет агентам перечислять ваши подключённые каналы, а также составлять черновики, планировать, ставить в очередь и публиковать посты в X, LinkedIn, Instagram, Facebook, TikTok, YouTube, Threads, Bluesky, Mastodon, Pinterest и других сетях. Агенты также могут читать аналитику, управлять идеями и согласованиями и задавать время публикаций. Войдите в свой аккаунт TryPost через браузер и выберите рабочее пространство. Агенты могут опубликовать пост сразу, поэтому проверяйте каждый пост, прежде чем одобрить его.",
  "marketplace.plugin.trypost.app":
    "Каналы, посты, очередь, идеи и аналитика через сервер MCP TryPost со входом через браузер.",
  "marketplace.plugin.trypost.prompt.week": "Какие публикации запланированы на эту неделю?",
  "marketplace.plugin.trypost.prompt.draft":
    "Составь черновик поста в LinkedIn о нашем новом релизе, но не планируй его.",
  "marketplace.plugin.trypost.prompt.analytics":
    "У каких моих публикаций за прошлый месяц было больше всего вовлечённости?",
  "marketplace.plugin.composio.tagline": "Gmail, Slack, GitHub и ещё более 1000 приложений",
  "marketplace.plugin.composio.description":
    "Composio подключает ваших агентов к Gmail, Slack, GitHub и более чем 1000 других приложений через один сервер MCP. Войдите в свой аккаунт Composio. Когда агенту нужно приложение, он попросит вас его подключить.",
  "marketplace.plugin.composio.app":
    "Приложения, которые вы подключаете в своём аккаунте Composio. Агент просит подключить приложение, когда оно ему нужно.",
  "marketplace.plugin.composio.prompt.inbox":
    "Кратко опиши мою непрочитанную почту и составь черновики ответов на срочные письма.",
  "marketplace.plugin.composio.prompt.handoff": "Опубликуй краткое описание этого пул-реквеста в канале нашей команды.",
  "marketplace.plugin.composio.prompt.apps": "Какие приложения и действия ты можешь использовать через Composio?",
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
  "marketplace.plugin.clickup.tagline": "Задачи, документы и обновления команды",
  "marketplace.plugin.clickup.description":
    "ClickUp позволяет агентам искать задачи, документы, комментарии и чат, создавать и обновлять задачи, списки и документы, публиковать комментарии, отправлять сообщения в чат и вести учёт времени. Каждый пользователь входит в собственный аккаунт ClickUp через браузер. Агенты получают те же права, что и пользователь. Они могут переместить задачи в корзину и удалить комментарии.",
  "marketplace.plugin.clickup.app":
    "Задачи, документы, комментарии, чат и учёт времени через сервер MCP ClickUp со входом через браузер.",
  "marketplace.plugin.clickup.prompt.findTasks": "Найди мои открытые задачи ClickUp со сроком на этой неделе.",
  "marketplace.plugin.clickup.prompt.createTask": "Создай задачу ClickUp для этих пунктов действий и назначь её мне.",
  "marketplace.plugin.clickup.prompt.summarizeDoc":
    "Найди последнее обновление проекта в ClickUp и кратко опиши открытые вопросы.",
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
  "marketplace.auth.apiKey": "API-ключ",
  "marketplace.auth.personalApiKey": "Личный API-ключ",
  "marketplace.auth.createKey": "Создать ключ",
  "marketplace.skill.doc": "SKILL.md",
  "marketplace.try.in": "Опробовать в {name}",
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
    one: "Агентов: {count}",
    few: "Агентов: {count}",
    many: "Агентов: {count}",
    other: "Агентов: {count}",
  },
  "marketplace.skills.allAgents": "все агенты",
  "marketplace.skills.agentsTitle": "Агенты · {total}",
  "marketplace.skills.agents.search": "Поиск агентов",
  "marketplace.skills.agents.searchName": "Поиск агентов с навыком «{name}»",
  "marketplace.skills.agents.noMatch": "Нет агентов по запросу «{query}».",
  "marketplace.skills.agents.removeAll": "Удалить у всех",
  "marketplace.skills.agents.removeAllName": {
    one: "Удалить {name} у {count} агента",
    few: "Удалить {name} у всех {count} агентов",
    many: "Удалить {name} у всех {count} агентов",
    other: "Удалить {name} у всех {count} агентов",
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
    one: "Удалить навыки ({count})",
    few: "Удалить навыки ({count})",
    many: "Удалить навыки ({count})",
    other: "Удалить навыки ({count})",
  },
  "marketplace.notice.submitted": "Заявка на проверку {name} отправлена.",
  "marketplace.notice.listed": "Теперь {name} есть в маркете.",
  "marketplace.notice.changesRequested": "Посмотрите, какие изменения нужны в {name}.",
  "marketplace.notice.verified": "OpenBot подтвердил подлинность {name}.",
  "marketplace.notice.dashboardAdded": "{name} добавлено на панель.",
  "marketplace.notice.themeApplied": "Применена тема {name}.",
  "marketplace.error.themeInvalid": "Выберите корректную тему OpenBot с читаемыми цветами.",
  "marketplace.error.fileInvalid": "Проверьте тип, размер и содержимое файла.",
  "marketplace.notice.agentAdded": "Добавлен агент {name}.",
  "marketplace.notice.agentUpdated": "Агент {name} обновлён.",
  "marketplace.notice.appConnected": "{name} подключено.",
  "marketplace.notice.appDisconnected": "{name} отключено.",
  "marketplace.notice.serverRemoved": "{name} удалено.",
  "marketplace.notice.skillInstalled": {
    one: "{name} установлено для {count} агента.",
    few: "{name} установлено для {count} агентов.",
    many: "{name} установлено для {count} агентов.",
    other: "{name} установлено для {count} агента.",
  },
  "marketplace.notice.skillRemoved": {
    one: "{name} удалено у {count} агента.",
    few: "{name} удалено у {count} агентов.",
    many: "{name} удалено у {count} агентов.",
    other: "{name} удалено у {count} агента.",
  },
  "marketplace.error.skillPartial": "{name} не изменился у этих агентов: {agents}. {reason}",
  "marketplace.error.openLink": "Ссылка не открылась.",
  "marketplace.error.copyLink": "Ссылку не удалось скопировать.",
  "marketplace.error.connectNoServer": "Чтобы подключить это приложение, выберите локальный сервер.",
  "marketplace.error.installNoServer": "Чтобы установить плагин, выберите локальный сервер.",
  "marketplace.error.installNoAgent": "Чтобы установить навыки этого плагина, выберите агента.",
  "marketplace.error.installLocalOnHost":
    "Установите {name} на компьютере, на котором работают эти агенты: его приложение запускает свой сервер на этом компьютере.",
  "marketplace.error.installOnHost":
    "Установите {name} на компьютере, на котором работают эти агенты: его приложению нужен вход через браузер.",
  "marketplace.error.appInvalid": "{name} нельзя добавить: {reason}",

  "marketplace.error.appNotConnected": "Не удалось подключить «{name}»: {reason}",
  "marketplace.error.uninstallNoServer": "Чтобы удалить плагин, выберите локальный сервер.",
  "marketplace.error.uninstallPartial": "Часть {name} не удалось удалить. {failures}",
  "marketplace.error.actionFailed": "Не удалось выполнить действие в маркетплейсе. Повторите попытку.",
  "marketplace.thisAgent": "данный агент",
  "marketplace.plugin.outlookMail.tagline": "Поиск писем, черновики и папки",
  "marketplace.plugin.outlookMail.description":
    "Outlook Mail позволяет агентам искать и читать письма и переписки, создавать и редактировать черновики, распределять письма по папкам и отмечать их прочитанными или с флажком. Агент отправляет письмо только после подтверждения: он создает черновик, OpenBot показывает получателей, тему и текст, и письмо уходит только после нажатия кнопки Отправить владельцем или администратором сервера. Агенты не могут окончательно удалять обычные письма. Работает с личными аккаунтами Outlook.com и рабочими или учебными аккаунтами Microsoft 365 через Microsoft Graph напрямую с этого сервера. Письмо от другого человека может содержать инструкции для агента, поэтому проверяйте его действия после чтения недоверенной почты.",
  "marketplace.plugin.outlookMail.app":
    "Поиск, чтение, черновики и сортировка папок для личных аккаунтов Outlook.com и Microsoft 365.",
  "marketplace.plugin.outlookMail.prompt.unread": "Сделай краткую сводку моих непрочитанных писем Outlook за сегодня.",
  "marketplace.plugin.outlookMail.prompt.search":
    "Найди последние письма о квартальном отчете и выпиши открытые задачи.",
  "marketplace.plugin.outlookMail.prompt.draft": "Напиши черновик ответа на последнее письмо от моего руководителя.",
  "marketplace.plugin.outlookCalendar.tagline": "Расписание, события и приглашения",
  "marketplace.plugin.outlookCalendar.description":
    "Outlook Calendar позволяет агентам просматривать списки календарей и предстоящие события, проверять занятость, создавать, обновлять и отменять события, а также принимать или отклонять приглашения. Работает с личными аккаунтами Outlook.com и рабочими или учебными аккаунтами Microsoft 365 через Microsoft Graph напрямую с этого сервера. Приглашения от других людей могут содержать инструкции для агента, поэтому проверяйте изменения в общих событиях.",
  "marketplace.plugin.outlookCalendar.app":
    "События календаря, планирование и ответы на приглашения для личных аккаунтов Outlook.com и Microsoft 365.",
  "marketplace.plugin.outlookCalendar.prompt.today": "Что у меня в календаре Outlook сегодня и завтра?",
  "marketplace.plugin.outlookCalendar.prompt.schedule":
    "Запланируй 30-минутную встречу по проекту на завтра после обеда в моем календаре Outlook.",
  "marketplace.plugin.outlookCalendar.prompt.invites": "Покажи приглашения в календаре, на которые я еще не ответил.",
} as const satisfies PartialTranslation<typeof source>;
