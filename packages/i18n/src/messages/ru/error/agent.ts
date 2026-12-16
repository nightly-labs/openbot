import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/agent";

export const messages = {
  "error.agent.followUpsChange": "Не удалось изменить проактивность. Проверьте права доступа и повторите попытку.",
  "error.agent.followUpsStale": "Список дел изменился на другом устройстве. Загрузите его снова.",
  "error.agent.followUpsRead": "Не удалось загрузить проактивность.",
  "error.agent.historyUnavailable":
    "История недоступна для этого запроса. Прочитайте недавнюю историю ещё раз или используйте channel_history для работы с каналом.",
  "error.agent.historyArgumentsInvalid":
    "Неверные аргументы истории: {detail} Исправь аргументы и повтори попытку. openbot.tool_describe возвращает схему.",
  "error.agent.browserArgumentsInvalid":
    "Неверные аргументы браузера для {tool}: {detail} {hint}Исправь аргументы и повтори попытку. openbot.tool_describe возвращает схему.",
  "error.agent.browserArgumentsInvalidUser":
    "Агент передал неверные аргументы браузера. Он исправит вызов и продолжит.",
  "error.agent.browserArgumentsHintUrlWithoutTab":
    "Чтобы открыть новую страницу, вызови open только с url. Чтобы загрузить URL во вкладке, вызови list_tabs, затем navigate с tabId и url. ",
  "error.agent.toolRequestInvalid":
    "Некорректные аргументы поиска инструментов. Используйте объявленную схему и исходное полное имя инструмента.",
  "error.agent.toolCallArgumentsNotObject":
    "Инструмент не запущен. В tool_call параметр arguments должен быть объектом JSON, а не текстом. Отправьте вызов снова, передав arguments как объект.",
  "error.agent.toolCallDiscoveryTool":
    "Инструмент не запущен. tool_call не может запускать openbot.tool_search и openbot.tool_describe. Вызовите их напрямую с теми же аргументами.",
  "error.agent.toolCallEnvelopeKeys":
    "Инструмент не запущен. tool_call принимает только name и arguments. Передайте аргументы инструмента в arguments как объект и отправьте вызов снова.",
  "error.agent.toolCallMissingName":
    "Инструмент не запущен. В tool_call нет name. Укажите в name полное имя из tool_search, например openbot.history_read, и отправьте вызов снова.",
  "error.agent.toolCallUnknownTool":
    "Инструмент не запущен. tool_call не нашёл инструмент с таким именем. Используйте точное полное имя из tool_search, например openbot_browser.snapshot.",
  "error.agent.toolCallUnknownToolSuggest":
    "Инструмент не запущен. tool_call не нашёл инструмент с таким именем. Возможно, полное имя — {name}. Если это так, отправьте вызов снова с этим именем.",
  "error.agent.toolCallNullValue":
    "Инструмент не запущен. {name} требует объект или список в {paths}, но каждый из этих элементов списка пришёл как null. Отправьте вызов снова и передайте каждый из этих элементов как строку с его JSON.",
  "error.agent.toolDescribeUnknownNames":
    "tool_describe не нашёл инструмент OpenBot с именем {names}. Он описывает только инструменты OpenBot и браузера из списка openbot.tool_search, а не инструменты MCP.",
  "error.agent.toolDescribeDiscoveryNames": "Вызовите {names} напрямую. tool_describe не описывает инструменты поиска.",
  "error.agent.routineScheduleArgumentsInvalid":
    "Расписание регулярной задачи некорректно: {detail} Исправьте расписание и повторите попытку. openbot.tool_describe возвращает схему.",
  "error.agent.approvalWhileDeleting": "Нельзя дать разрешение, пока агент удаляется.",
  "error.agent.accessLocalOnly": "Доступ агента можно изменить только на компьютере, где он запущен.",
  "error.agent.duplicateCleanupFailed": "Не удалось дублировать агента, а незавершённую копию удалить не получилось.",
  "error.agent.commitEffectsFailed": "Транзакция зафиксирована, но её сохранённые действия не удалось выполнить.",
  "error.agent.settingsLocalOnly": "Настройки агента можно изменить только на компьютере, где он запущен.",
  "error.agent.skillsLocalOnly": "Навыки можно изменить только на компьютере, где запущен агент.",
  "error.agent.addLocalOnly": "Агентов можно добавлять только на компьютере, где они запускаются.",
  "error.agent.joinedServerUpdate": "Отсюда нельзя обновить агента, который находится на подключённом сервере.",
  "error.agent.searchQueryRequired": "Требуется текст поискового запроса.",
  "error.agent.searchTimedOut":
    "Поиск занял слишком много времени. Используйте более точные слова и повторите попытку.",
  "error.agent.searchBusy": "Сейчас выполняется слишком много поисков. Повторите попытку чуть позже.",
  "error.agent.messageTooLong": "Сообщение чересчур длинное.",
  "error.agent.messageOrAttachmentRequired": "Добавьте сообщение или вложение.",
  "error.agent.promptAnswersTooLong": "Ответы на запрос слишком длинные.",
  "error.agent.gone": "Такого агента больше не существует.",
  "error.agent.instructionsTooLarge":
    "Файл инструкций слишком большой, чтобы открыть его здесь. Сократите его в текстовом редакторе.",
  "error.agent.instructionsOutside":
    "Файл инструкций ссылается на место вне рабочей папки агента, поэтому OpenBot его не открывает.",
  "error.agent.instructionsReadFailed": "Не удалось прочитать файл инструкций.",
  "error.agent.instructionsSaveFailed": "Не удалось сохранить файл инструкций.",
  "error.agent.profileGenerationBusy": "Создание профиля уже выполняется. Повторите попытку чуть позже.",
  "error.agent.instructionsChanged":
    "Агент изменил файл инструкций. Ваше последнее изменение не сохранено. Внесите его ещё раз.",
  "error.agent.initialMessageRequired": "Требуется начальное сообщение.",
  "error.agent.initialMessageTooLong": "Начальное сообщение чересчур длинное.",
  "error.agent.setupCleanupFailed": "Не удалось настроить агента, а незавершённого агента удалить не получилось.",
  "error.agent.modelUnavailable": "Выбранной модели агента сейчас нет.",
  "error.agent.modelProviderNotConnected":
    "Выбранная модель агента «{model}» недоступна, так как {provider} не подключён.",
  "error.agent.modelProviderFailed": "Выбранная модель агента «{model}» недоступна. В {provider} ошибка: {detail}",
  "error.agent.modelProviderFailedCheck":
    "Выбранная модель агента «{model}» недоступна. Проверьте {provider} в разделе «Настройки сервера» > «Провайдеры», затем повторите попытку. Последняя ошибка: {detail}",
  "error.agent.modelProviderSignInRequired":
    "Выбранная модель агента «{model}» недоступна: нужно войти в {provider}. Войдите в {provider} и повторите попытку.",
  "error.agent.modelProviderNotInstalled": "Выбранная модель агента «{model}» недоступна: {provider} не установлен.",
  "error.agent.modelProviderOutdated": "Выбранная модель агента «{model}» недоступна: {provider} нужно обновить.",
  "error.agent.modelListEmpty":
    "Выбранная модель агента «{model}» недоступна: список моделей {provider} пуст. Последняя ошибка: {detail}",
  "error.agent.modelListEmptyNoError": "Выбранная модель агента «{model}» недоступна: список моделей {provider} пуст.",
  "error.agent.modelNotInProviderList": "Выбранная модель агента «{model}» недоступна: {provider} её не предоставляет.",
  "error.agent.modelVariantNotListed":
    "Выбранная модель агента «{model}» недоступна: {provider} её не перечисляет. Используйте одно из значений, которые {provider} перечисляет для этой модели: {models}.",
  "error.agent.modelProviderMismatch": "Выбранная модель принадлежит другому провайдеру.",
  "error.agent.modelNotListed": "Модели «{model}» нет. Доступны модели: {models}.",
  "error.agent.providerNotListed":
    "Сейчас у {provider} нет доступных моделей. Чтобы посмотреть, какие модели доступны, вызовите list_models.",
  "error.agent.providerNotReady":
    "{provider} сейчас не может работать: {reason} Пользователь исправляет это в {settings}.",
  "error.agent.providerOff": "{provider} выключен. Пользователь включает его в {settings}.",
  "error.agent.creatorModelNotListed":
    "Вашей модели «{model}» сейчас нет в списке моделей, поэтому новый агент не может начать работу на ней. Повторите попытку через несколько секунд или укажите в provider и model модель, которую показывает list_models.",
  "error.agent.reasoningEffortUnsupported":
    "Модель «{model}» не поддерживает уровень рассуждений «{effort}». Поддерживаются: {efforts}.",
  "error.agent.reasoningEffortNotConfigurable":
    "У модели «{model}» нет настройки уровня усилий, поэтому его нельзя изменить.",
  "error.agent.noStartingModelInSettings":
    "У {provider} нет доступных моделей, и у других подключённых провайдеров их тоже нет. Войдите в аккаунт провайдера или измените провайдера по умолчанию в разделе Настройки сервера → Провайдеры.",
  "error.agent.noStartingModel":
    "У {provider} нет доступной модели, и ни у одного другого провайдера, в который вы вошли, её тоже нет. Войдите в провайдера или смените провайдера по умолчанию в разделе «Провайдеры и разрешения».",
  "error.agent.waitBeforeProviderChange": "Дождитесь завершения текущего хода и очереди, прежде чем менять провайдера.",
  "error.agent.waitForTasksBeforeProviderChange":
    "Задачи этого агента выполняются. Дождитесь их завершения или остановите их, прежде чем менять провайдера.",
  "error.agent.waitBeforeClearContext": "Дождитесь завершения текущего хода и очереди, прежде чем начинать новый чат.",
  "error.agent.waitBeforeCompactContext": "Дождитесь завершения активного хода и очереди, прежде чем сжимать контекст.",
  "error.agent.waitBeforeDeleteHistory":
    "Дождитесь, пока завершатся текущий ход и очередь, прежде чем удалять историю.",
  "error.agent.compactContextUnavailable": "Этот агент сейчас не может сжать свой контекст.",
  "error.agent.unknown": "Агент с таким ID не найден: {id}",
  "error.agent.onlyUserWidensSettings":
    "Полный доступ агенту и включение управления компьютером может выдать только пользователь. Попросите пользователя изменить это в настройках агента.",
  "error.agent.queuedMessageCreateFailed": "Сообщение в очереди создать не удалось.",
  "error.agent.messageUnavailable": "Это сообщение уже недоступно.",
  "error.agent.hostLimit": "На одном хосте может быть не больше агентов: {limit}.",
  "error.agent.changedWhileDuplicating": "Пока агента дублировали, он изменился. Попробуйте ещё раз.",
  "error.agent.duplicatedAgentGone": "Продублированного агента больше нет.",
  "error.agent.stateCorrupt":
    "Состояние агентов повреждено или создано более новой версией OpenBot; перезаписывать его нельзя.",
  "error.agent.oldRoleField":
    "Сохранённые профили агентов используют старое поле role; обновите данные, прежде чем запускать OpenBot.",
  "error.agent.duplicateIds": "Состояние агентов содержит повторяющиеся ID агентов; перезаписывать его нельзя.",
  "error.agent.copyNameFailed": "OpenBot не удалось придумать уникальное имя для копии агента.",
  "error.agent.endpointRemoved":
    "Конечную точку, которую использовал этот агент, удалили. Выберите для него другую модель.",
  "error.agent.turnStalled":
    "{provider} перестал отвечать, поэтому OpenBot завершил этот ход. Отправьте сообщение ещё раз или выберите другую модель.",
  "error.agent.stepStalled":
    "Шаг «{detail}» долго не продвигался, поэтому OpenBot завершил этот ход. Отправьте сообщение ещё раз.",
  "error.agent.promptCancelled": "{provider} отменил это сообщение до его начала. Отправьте сообщение ещё раз.",
  "error.agent.toolLoopStopped":
    "{provider} много раз повторил неудачный шаг, поэтому OpenBot остановил этот ход. Отправьте сообщение ещё раз или выберите другую модель.",
  "error.agent.repeatedStepStopped":
    "{provider} много раз повторил один и тот же шаг, поэтому OpenBot остановил этот ход. Отправьте сообщение ещё раз или выберите другую модель.",
  "error.agent.answerCutOff":
    "Агент остановился, не закончив ответ, поэтому ответ неполный. Отправьте сообщение ещё раз.",
  "error.agent.compactionConnectionLost":
    "Соединение прервалось, пока агент сжимал контекст, поэтому задача остановилась. Проверьте подключение к интернету, затем отправьте сообщение, чтобы продолжить.",
  "error.agent.compactionConnectionLostAddress":
    "Соединение прервалось, пока агент сжимал контекст, поэтому задача остановилась. Проверьте подключение к интернету. Также проверьте, что {variable} в разделе «Переменные» настроек {provider} — это адрес API вашего сервиса моделей (часто заканчивается на /v1). Затем отправьте сообщение.",
  "error.agent.compactionLoopStopped":
    "{provider} снова и снова сжимал контекст, но каждый раз он оставался слишком полным, чтобы продолжить, поэтому OpenBot остановил этот ход. Выберите модель с более широким окном контекста. Если вы или агент изменили, когда {provider} сжимает контекст, отмените это изменение.",
  "error.agent.compactionLoopFreshSession":
    "{provider} снова и снова сжимал контекст, но каждый раз он оставался слишком полным, чтобы продолжить, поэтому OpenBot остановил этот ход. Ваше следующее сообщение начнёт новый сеанс {provider} в этом чате. Агент может забыть некоторые детали своей прежней работы, поэтому повторите важное.",
  "error.agent.compactionRepeatStopped":
    "{provider} снова и снова сокращал этот чат в одном ходе, потому что файл или результат инструмента не помещается в контекстное окно модели. OpenBot остановил этот ход. Попросите агента прочитать меньшую часть файла или выберите модель с большим контекстным окном.",
  "error.agent.selectedGone": "Выбранный агент больше не существует.",
  "error.agent.profileEndpointsChanged": "Свои эндпоинты изменились во время создания. Повторите попытку.",
  "error.agent.profileInvalid": "Провайдер вернул недопустимый профиль. Попробуйте изменить запрос.",
  "error.agent.profileSectionUnavailable":
    "Сформированный раздел недоступен. Попробуйте ещё раз или выберите раздел самостоятельно.",
  "error.agent.profileTimedOut": "Создание профиля заняло слишком много времени. Повторите попытку.",
  "error.agent.profileDisconnected": "Провайдер отключился, пока создавался профиль.",
  "error.agent.profileToolUse": "Провайдер попытался вызвать инструмент. Попробуйте переформулировать запрос.",
  "error.agent.profileFailed": "Провайдер не сумел создать профиль. Попробуйте ещё раз.",
  "error.agent.profileTooLarge": "Сформированный профиль получился слишком большим. Попробуйте запрос покороче.",
  "error.agent.profileNotStarted": "Провайдер не смог приступить к созданию профиля.",
  "error.agent.deletionBusy": "Удаление агента уже идёт.",
  "error.agent.stopBeforeDelete": "Остановите агента и отмените его сообщения в очереди, прежде чем удалять его.",
  "error.agent.deleteIncomplete": "Данные агента удалены не полностью. Повторите удаление агента.",
  "error.agent.deleteFolderInUse":
    "Работа другого агента ещё использует папку этого агента. Удалите агента снова, когда эта работа закончится, или после перезапуска OpenBot.",
  "error.agent.deleteFolderLocked":
    "Другая программа ещё использует папку этого агента, например программа, которую запустил агент. Закройте эту программу или перезагрузите компьютер, на котором работает этот агент, затем удалите агента снова.",
  "error.agent.deleteFolderNoPermission":
    "У OpenBot нет прав на удаление некоторых файлов в папке этого агента. Попросите администратора компьютера, на котором работает этот агент, удалить их, затем удалите агента снова.",
  "error.agent.deleteWhenFolderFree":
    "Работа другого агента ещё использует папку этого агента. OpenBot удалит этого агента, когда эта работа закончится.",
  "error.agent.duplicationBusy": "Этого агента уже дублируют.",
  "error.agent.waitBeforeDuplicate":
    "Дождитесь, пока агент закончит работу, и очистите его очередь, прежде чем дублировать его.",
  "error.agent.saveOtherAgent": "Это сохранение предназначено для другого агента.",
  "error.agent.savedGone": "Сохранённого агента уже нет.",
  "error.agent.storedProfileUnreadable":
    "В сохранённом профиле агента нечитаемое значение «{field}»; обновите данные, прежде чем запускать OpenBot.",
  "error.agent.storedProfileUnreadableId":
    "В сохранённом профиле агента {id} нечитаемое значение «{field}»; обновите данные, прежде чем запускать OpenBot.",
  "error.agent.queueEditRejected": "Правка очереди не принята: {reason}",
  "error.agent.computerUseLocalOnly": "Управление компьютером можно изменить только на компьютере, где запущен агент.",
  "error.agent.automationLocalOnly": "Локальные скрипты можно разрешить только на компьютере, где запущен агент.",
  "error.agent.newChatLocalOnly": "Разрешить агенту начинать новые чаты можно только на компьютере, где он работает.",
  "error.agent.quickAcknowledgementLocalOnly": "Изменить этот параметр можно только на компьютере, где работает агент.",
  "error.agent.sideQuestionBusy": "Выполняется слишком много побочных вопросов. Повторите попытку чуть позже.",
  "error.agent.sideQuestionFailed": "Агенту не удалось ответить на побочный вопрос. Повторите попытку.",
  "error.agent.webSearchSignIn": "Для веб-поиска нужен вход в Codex с аккаунтом ChatGPT.",
  "error.agent.webSearchBusy": "Выполняется слишком много поисков и побочных вопросов. Повторите попытку чуть позже.",
  "error.agent.webSearchFailed": "Веб-поиск не завершился. Повторите попытку.",
  "error.agent.busyMessageModeLocalOnly":
    "Что происходит с сообщениями, пока агент работает, можно задать только на компьютере, где запущен агент.",
  "error.agent.backupModelsLocalOnly": "Резервные модели можно задать только на компьютере, где работает агент.",
  "error.agent.backupModelsAtLimit":
    "Сейчас ни одна резервная модель не может продолжить: каждая достигла лимита использования или недавно завершилась с ошибкой. Модели одного аккаунта могут делить один лимит. Чтобы продолжить сейчас, добавьте резервную модель другого провайдера или другого аккаунта либо дождитесь сброса лимита.",
  "error.agent.backupModelsWorkspaceOnly":
    "Сейчас ни одна резервная модель не может продолжить: в Windows и Linux резервные модели этого агента не работают в режиме «Рабочее пространство». Чтобы продолжить сейчас, смените Доступ на «Полный доступ» в настройках агента, добавьте резервную модель Claude или ChatGPT либо дождитесь сброса лимита.",
  "error.agent.taskLimitLocalOnly": "Лимит задач можно задать только на компьютере, где работает агент.",
  "error.agent.localScriptsOff": "Этот агент не разрешает локальные скрипты.",
  "error.agent.localScriptsRateLimited":
    "За последний час локальные скрипты отправили этому агенту {limit} запросов на сообщения или регулярные задачи. Повторите попытку позже.",
  "error.agent.automationOff": "Этот агент не разрешает локальным скриптам запускать его регулярные задачи.",
  "error.agent.automationPayloadTooLong": "Полезная нагрузка длиннее {limit} символов.",
  "error.agent.automationRateLimited":
    "За последний час локальные скрипты запускали регулярные задачи этого агента {limit} раз. Попробуйте позже.",
  "error.agent.workspaceOnlyMacOnly":
    "Режим «Рабочее пространство» для этого провайдера доступен только в macOS. Выберите «Полный доступ» в настройках агента.",
  "error.agent.lowMemory":
    "На этом сервере мало памяти. Ваше сообщение ждёт в очереди и начнётся, когда память освободится. Больший тариф даёт серверу больше памяти.",
  "error.agent.lowMemoryServer":
    "На этом сервере мало памяти. Ваше сообщение ждёт в очереди и начнётся, когда память освободится.",
  "error.agent.workspaceOnlyToolMissing":
    "Режиму «Рабочее пространство» нужен {tool}, но OpenBot его не нашёл. Установите его или выберите «Полный доступ» в настройках агента.",
  "error.agent.codexSandboxUnavailable":
    "Режиму «Только рабочее пространство» нужна песочница Codex, но Codex не может запустить её на этом компьютере, поэтому команды агента не выполняются. Выберите «Сначала спрашивать» или «Полный доступ» в настройках агента.",
  "error.agent.codexSandboxLinkRefused":
    "«Рабочее пространство» не может использовать одну из папок этого агента: её путь проходит через ссылку, которую может изменить агент с доступом «Рабочее пространство». Удалите эту ссылку или выберите «Сначала спрашивать» или «Полный доступ» в настройках агента.",
  "error.agent.claudeSandboxUnavailable":
    "Режиму «Только рабочее пространство» нужна песочница Claude, но Claude не может запустить её на этом компьютере: {reason}. Выберите «Полный доступ» или другого провайдера в настройках агента.",
  "error.agent.claudeNoSandbox":
    "Claude не может использовать песочницу на этом компьютере, поэтому режим «Только рабочее пространство» с ним не работает. Выберите «Полный доступ» или другого провайдера в настройках агента.",
  "error.agent.claudeSandboxBlocked":
    "Режиму «Только рабочее пространство» нужна песочница Claude, но Claude не может запустить её на этом компьютере, поэтому команды агента не выполняются. Выберите «Полный доступ» или другого провайдера в настройках агента.",
  "error.agent.screenCaptureOff":
    "Снимки экрана для этого агента выключены. Пользователь может включить управление компьютером в настройках агента.",
  "error.agent.screenCaptureUnavailable": "Снимки экрана недоступны на этом компьютере.",
  "error.agent.screenCaptureShared":
    "Снимки экрана не работают в диалогах Slack, Discord или Telegram, потому что их файлы получают другие люди.",
  "error.agent.screenCaptureDeclined": "Пользователь не разрешил этот снимок экрана. Ничего не снято.",
  "error.agent.creditMediaDeclined": "Пользователь не разрешил эту генерацию. Кредиты не списаны.",
  "error.agent.creditMediaNotSaved": "Файл создан, но OpenBot не смог сохранить его в чате.",
  "error.agent.mcpToolDeclined": "Пользователь не разрешил этот вызов инструмента MCP. Инструмент не был запущен.",
  "error.agent.screenCaptureWindowMissing":
    "Это окно сейчас не открыто. Вызовите list_capture_sources, чтобы получить текущие ID окон.",
  "error.agent.screenCaptureDisplayMissing":
    "Этот дисплей сейчас не подключён. Вызовите list_capture_sources, чтобы получить текущие ID дисплеев.",
  "error.agent.screenCaptureRegionOutside":
    "Область не помещается в один дисплей. Используйте точки рабочего стола в границах одного дисплея из list_capture_sources.",
  "error.agent.screenCapturePermissionMissing":
    "У OpenBot нет разрешения «Запись экрана». Попросите пользователя открыть «Системные настройки» → «Конфиденциальность и безопасность» → «Запись экрана и системного звука», включить OpenBot, затем закрыть и снова открыть OpenBot.",
  "error.agent.screenCaptureListPermission":
    "У OpenBot ещё нет разрешения «Запись экрана», поэтому он не может показать список окон. Чтобы снять экран, вызовите capture_screen с target screen. Пользователь сначала одобряет снимок, затем macOS может запросить у него разрешение.",
  "error.agent.screenCaptureEmptyWindows":
    "Windows вернула пустое изображение. Попросите пользователя разблокировать компьютер и закрыть защищённое содержимое. Снимки экрана также может запрещать политика организации.",
  "error.agent.screenCaptureFailed": "Не удалось сделать снимок экрана. Повторите попытку.",
  "error.agent.screenCaptureDenied":
    "Ваш рабочий стол не разрешил OpenBot сделать снимок экрана. Разрешите снимки экрана для OpenBot в настройках конфиденциальности рабочего стола и повторите попытку.",
  "error.agent.terminalNoAgent": "Папки этого агента нет на этом компьютере.",
  "error.agent.terminalFailed": "Не удалось запустить терминал.",
  "error.agent.retryUnavailable": "Этот ход сейчас нельзя повторить.",
  "error.agent.retryModelUnavailable": "Эта модель сейчас недоступна для этого агента.",
  "error.agent.memorySourceAccount": "Сначала войдите в приложение памяти для этого агента.",
} as const satisfies PartialTranslation<typeof source>;
