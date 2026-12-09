import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/provider";

export const messages = {
  "error.provider.mcpConfig":
    "OpenBot не удалось зарегистрировать серверы MCP в конфигурации Codex. Проверьте, что файл config.toml Codex корректен и доступен для записи, затем перезапустите OpenBot.",
  "error.provider.computerUseConfig":
    "OpenBot не смог зарегистрировать управление компьютером в конфигурации Codex. Убедитесь, что ваш config.toml для Codex корректен и доступен для записи, затем перезапустите OpenBot. Чтобы продолжить без него, отключите управление компьютером в настройках агента.",
  "error.provider.codexUnresponsive": "Codex перестал отвечать, поэтому OpenBot завершил его процесс.",
  "error.provider.acpUnresponsive": "{provider} не ответил вовремя, поэтому OpenBot завершил его процесс.",
  "error.provider.acpSignInLost":
    "{provider} потерял вход в аккаунт, поэтому OpenBot завершил его процесс. Отправьте сообщение ещё раз.",
  "error.provider.acpRefusedUntilRestart":
    "{provider} отклонил сообщение, поэтому OpenBot завершил его процесс. Отправьте сообщение ещё раз.",
  "error.provider.acpServerLost": "{provider} потерял соединение. Отправьте сообщение ещё раз.",
  "error.provider.acpServerLostEnded": "{provider} потерял соединение, поэтому OpenBot завершил его процесс.",
  "error.provider.acpSettingsTimedOut": "{provider} не ответил вовремя. Повторите попытку чуть позже.",
  "error.provider.acpPlanUsedUp":
    "{provider} сообщает, что лимит вашего тарифа исчерпан. Выберите другую модель или перейдите на более высокий тариф {provider}.",
  "error.provider.acpMcpNotLoaded":
    "{provider} не загрузил инструменты OpenBot, поэтому этот агент не может ими пользоваться и связываться с коллегами. Политика команды {provider} может блокировать локальные MCP-серверы. Попросите администратора команды разрешить их и повторите попытку.",
  "error.provider.acpToolsNotLoaded":
    "{provider} выполнил это сообщение без инструментов OpenBot, поэтому агент не смог связаться с коллегами, воспользоваться браузером или прикрепить файлы. Повторите попытку.",
  "error.provider.acpOwnMcpServerFailed":
    "{provider} не удалось запустить MCP-сервер {name}, поэтому ответ остановлен. Этот сервер находится в ваших собственных настройках {provider}, а не в OpenBot. Удалите или исправьте его там, затем начните новый чат.",
  "error.provider.endpointsReadOnly":
    "Сохранённые эндпоинты записаны более новой версией OpenBot, либо файл не читается. Чтобы изменить их, обновите OpenBot.",
  "error.provider.endpointNoSecureStorage":
    "На этом компьютере нет защищённого хранилища, поэтому API-ключ или заголовок сохранить нельзя. Удалите их или используйте эндпоинт без учётных данных.",
  "error.provider.endpointDuplicate":
    "Эндпоинт с таким ID провайдера уже сохранён. Сначала удалите его или используйте другой ID.",
  "error.provider.endpointNotSaved": "Этот эндпоинт не сохранён. Обновите список и повторите попытку.",
  "error.provider.endpointKeyForNewAddress":
    "У адреса новый хост или порт. Введите API-ключ и заголовки заново, чтобы сохранённые не попали на него.",
  "error.provider.endpointSecretUnreadable":
    "Этот компьютер не может прочитать сохранённые API-ключ и заголовки. Введите их заново, чтобы ничего не потерять.",
  "error.provider.discoveryTimeout": "{host} не ответил вовремя.",
  "error.provider.discoveryUnreachable": "OpenBot не смог подключиться к {host}.",
  "error.provider.discoveryRedirect": "{host} прислал перенаправление. Введите конечный адрес сервера.",
  "error.provider.discoveryRefused": "{host} отклонил запрос. Проверьте API-ключ и заголовки.",
  "error.provider.discoveryHttp": "{host} ответил с HTTP {status}.",
  "error.provider.discoveryTooLarge": "Список моделей от {host} слишком большой.",
  "error.provider.discoveryInvalid": "{host} не прислал список моделей, совместимый с OpenAI.",
  "error.provider.detectionSettingsReadOnly":
    "Настройки обнаружения записаны более новой версией OpenBot, либо файл не читается. Чтобы изменить их, обновите OpenBot.",
  "error.provider.detectionEntryInvalid":
    "Адрес должен быть URL http:// или https:// без пароля, а папка — абсолютным путём.",
  "error.provider.detectionEntriesTooMany": "Слишком много адресов или папок.",
  "error.provider.credentialFileUnreadable": "Файл учётных данных провайдера не читается.",
  "error.provider.credentialFileTooLarge": "Файл учётных данных провайдера слишком большой.",
  "error.provider.environmentNameInvalid":
    "{name} — недопустимое имя переменной. Используйте буквы, цифры и _ и не начинайте с цифры.",
  "error.provider.environmentNameReserved": "OpenBot задаёт {name} для этого провайдера. Удалите эту переменную.",
  "error.provider.environmentNameDuplicate": "{name} встречается в списке больше одного раза.",
  "error.provider.environmentValueTooLong": "Значение {name} слишком длинное.",
  "error.provider.environmentTooMany": "У провайдера может быть не больше {limit} переменных.",
  "error.provider.environmentSecretsTooLarge":
    "Секретные значения вместе слишком длинные. Сохраните более короткие значения или меньше значений.",
  "error.provider.archiveSpecialFile": "Архив среды выполнения содержит ссылку или специальный файл.",
  "error.provider.archiveUnsafePath": "Архив среды выполнения содержит небезопасный путь.",
  "error.provider.runtimeSpecialFile": "Среда выполнения содержит ссылку или специальный файл.",
  "error.provider.codexArchivePath": "В архиве Codex неожиданный путь.",
  "error.provider.codexVersionUnexpected": "Неожиданная версия среды выполнения Codex.",
  "error.provider.claudeArchivePath": "В архиве Claude неожиданный путь.",
  "error.provider.claudePackageMismatch": "Пакет Claude не соответствует каталогу сред выполнения.",
  "error.provider.claudeChecksum": "Контрольная сумма среды выполнения Claude не совпадает.",
  "error.provider.claudeLicenseChecksum": "Контрольная сумма лицензии Claude не совпадает.",
  "error.provider.opencodeArchivePath": "В архиве OpenCode неожиданный путь.",
  "error.provider.opencodePackageMismatch": "Пакет OpenCode не соответствует каталогу сред выполнения.",
  "error.provider.opencodeChecksum": "Контрольная сумма среды выполнения OpenCode не совпадает.",
  "error.provider.opencodeLicenseChecksum": "Контрольная сумма лицензии OpenCode не совпадает.",
  "error.provider.grokChecksum": "Контрольная сумма среды выполнения Grok не совпадает.",
  "error.provider.grokLicenseChecksum": "Контрольная сумма лицензии Grok не совпадает.",
  "error.provider.grokNoticesChecksum": "Контрольная сумма уведомлений Grok не совпадает.",
  "error.provider.bunArchivePath": "В архиве Bun неожиданный путь.",
  "error.provider.bunPackageMismatch": "Пакет Bun не соответствует каталогу сред выполнения.",
  "error.provider.bunChecksum": "Контрольная сумма среды выполнения Bun не совпадает.",
  "error.provider.bunLicenseChecksum": "Контрольная сумма лицензии Bun не совпадает.",
  "error.provider.bunxDamaged": "Запуск менеджера пакетов Bun отсутствует или повреждён.",
  "error.provider.releaseSourcesUnreachable":
    "OpenBot не смог связаться с источниками релизов провайдеров. Проверьте соединение и повторите попытку.",
  "error.provider.runtimesUnsupported": "Среды выполнения провайдеров недоступны на этой платформе.",
  "error.provider.closing": "OpenBot закрывается.",
  "error.provider.removeWhileOn": "Выключите провайдера, прежде чем удалять его загрузку.",
  "error.provider.removeWhileDownloading": "Дождитесь окончания загрузки, затем удалите её.",
  "error.provider.removeIncomplete": "Программа использует файлы этого CLI. Закройте её и повторите попытку.",
  "error.provider.removeDownloadsFailed": "Не удалось удалить загруженные CLI: {providers}.",
  "error.provider.cliOverride": "Удалите явно заданный путь к CLI, прежде чем обновлять в OpenBot.",
  "error.provider.runtimeUpdateIncomplete": "Обновление среды выполнения не завершено.",
  "error.provider.downloadHttp": "Загрузка среды выполнения не удалась: HTTP {status}.",
  "error.provider.downloadNoData": "Загрузка среды выполнения не вернула данных.",
  "error.provider.downloadStalled":
    "Загрузка остановилась, потому что данные не поступали в течение минуты. Проверьте подключение к интернету и повторите попытку.",
  "error.provider.downloadUnreachable":
    "OpenBot не смог скачать файл среды выполнения. Проверьте подключение к интернету и повторите попытку.",
  "error.provider.downloadSize": "У загруженной среды выполнения неожиданный размер.",
  "error.provider.downloadIntegrity": "Загруженная среда выполнения не прошла проверку целостности.",
  "error.provider.runtimeReplacing": "Не удалось установить среду выполнения, потому что другой экземпляр заменяет её.",
  "error.provider.runtimeFilesInUse":
    "Не удалось установить среду выполнения, потому что другая программа держит её файлы открытыми. Закройте её и повторите попытку.",
  "error.provider.runtimeInstallFailed":
    "Загрузка завершена, но OpenBot не смог установить файлы. Их может блокировать антивирус или другая программа. Повторите попытку.",
  "error.provider.runtimeSetupFailed": "OpenBot не смог завершить настройку. Повторите попытку.",
  "error.provider.metadataHttp": "Загрузка метаданных среды выполнения не удалась: HTTP {status}.",
  "error.provider.metadataIntegrity": "Метаданные среды выполнения не прошли проверку целостности.",
  "error.provider.diskSpace": "Для этого провайдера недостаточно свободного места на диске.",
  "error.provider.unexpectedVersion": "Среда выполнения провайдера вернула неожиданную версию.",
  "error.provider.metadataNoData": "Загрузка метаданных среды выполнения не вернула данных.",
  "error.provider.metadataTooLarge": "Метаданные среды выполнения слишком большие.",
  "error.provider.requestFailed": "OpenBot не удалось загрузить {url}. {reason}",
  "error.provider.installRecordMismatch": "Запись об установке среды выполнения не совпадает.",
  "error.provider.runtimeChecksum": "Контрольная сумма среды выполнения провайдера не совпадает.",
  "error.provider.codexReleaseShape": "У релиза Codex неожиданная структура.",
  "error.provider.codexReleaseNoDownload": "У релиза Codex нет проверяемой загрузки для этого компьютера.",
  "error.provider.claudeReleaseShape": "У релиза Claude неожиданная структура.",
  "error.provider.grokReleaseVersion": "У релиза Grok неожиданная версия.",
  "error.provider.blockedListShape": "У списка заблокированных версий неожиданная структура.",
  "error.provider.releaseNoDownload": "У релиза {name} нет проверяемой загрузки.",
  "error.provider.releaseSizeUnknown": "У загрузки релиза неизвестен размер.",
  "error.provider.releaseMetadataNotObject": "Метаданные релиза — не объект JSON.",
  "error.provider.releaseCheckHttp": "Проверка релиза не удалась: HTTP {status}.",
  "error.provider.releaseMetadataTooLarge": "Метаданные релиза слишком большие.",
  "error.provider.idInvalid": "ID провайдера должен состоять из строчных букв, цифр, `-` или `_`.",
  "error.provider.baseUrlInvalid": "Базовый URL — не URL.",
  "error.provider.baseUrlProtocol": "Базовый URL должен начинаться с http:// или https://.",
  "error.provider.baseUrlCredentials":
    "Базовый URL не должен содержать имя пользователя или пароль. Передайте учётные данные в заголовке.",
  "error.provider.modelsRequired": "Нужна хотя бы одна модель.",
  "error.provider.modelsTooMany": "Слишком много моделей.",
  "error.provider.modelIdCharacter": "В ID модели есть недопустимый символ.",
  "error.provider.modelIdDuplicate": "У двух моделей одинаковый ID.",
  "error.provider.contextWindowInvalid": "Контекстное окно модели должно быть целым числом токенов от {min} до {max}.",
  "error.provider.maxOutputInvalid": "Максимальный вывод модели должен быть целым числом токенов от {min} до {max}.",
  "error.provider.reasoningEffortsInvalid": "Уровни усилий модели недопустимы.",
  "error.provider.inputsInvalid": "Типы входных данных модели недопустимы.",
  "error.provider.headersTooMany": "Слишком много заголовков.",
  "error.provider.headerNameCharacter": "В имени заголовка есть символ, недопустимый в HTTP.",
  "error.provider.headerNameTooLong": "Имя заголовка слишком длинное.",
  "error.provider.headerNameDuplicate": "У двух заголовков одинаковое имя.",
  "error.provider.headerValueInvalid": "Значение заголовка отсутствует или слишком длинное.",
  "error.provider.headerValueMissing": "Введите значение заголовка {name}.",
  "error.provider.apiKeyTooLong": "API-ключ слишком длинный.",
  "error.provider.localOnly": "Провайдеров можно изменить только на компьютере, где работают агенты.",
  "error.provider.keyRequired": "Нужен ключ провайдера.",
  "error.provider.keyTooLong": "Ключ провайдера слишком длинный.",
  "error.provider.keyInvalidCharacters": "Ключ провайдера содержит пробел или символ, который не может быть в ключе.",
  "error.provider.noModel": "У выбранного провайдера нет доступной модели.",
  "error.provider.noModelNamed": "У {provider} нет доступной модели.",
  "error.provider.acpModelsNotLoaded": "{provider} не смог загрузить свои модели. Отправьте сообщение ещё раз.",
  "error.provider.acpNoModels":
    "ACP CLI не сообщил ни одной модели ACP. OpenBot не будет подбирать запасную модель наугад.",
  "error.provider.endpointRemoveBusy":
    "Дождитесь, пока завершатся текущий ход и очередь, прежде чем удалять этот эндпоинт.",
  "error.provider.codexOutdated": "Codex CLI {version} слишком старый. OpenBot требует версию 0.156.0 или новее.",
  "error.provider.codexNotStarted": "Codex CLI найден, но запустить его не удалось.",
  "error.provider.codexNotStartedHint":
    "Codex CLI найден, но запустить его не удалось. Выполните `codex --version` в новом терминале.",
  "error.provider.codexManagedNotStarted":
    "ChatGPT загружен, но запустить его не удалось. Загрузите его заново в OpenBot.",
  "error.provider.codexMissing": "ChatGPT не загружен. Загрузите его в OpenBot, чтобы продолжить.",
  "error.provider.claudeOutdated": "Claude Code {version} слишком старый. OpenBot требует версию 2.1.232 или новее.",
  "error.provider.claudeNotStarted": "Claude CLI найден, но запустить его не удалось.",
  "error.provider.claudeNotStartedHint":
    "Claude CLI найден, но запустить его не удалось. Выполните `claude --version` в новом терминале.",
  "error.provider.claudeManagedNotStarted":
    "Claude загружен, но запустить его не удалось. Загрузите его заново в OpenBot.",
  "error.provider.claudeMissing": "Claude не загружен. Загрузите его в OpenBot, чтобы продолжить.",
  "error.provider.grokOutdated": "Grok CLI {version} слишком старый. OpenBot требует версию 1.0.5 или новее.",
  "error.provider.grokNotStarted": "Grok CLI найден, но запустить его не удалось.",
  "error.provider.grokNotStartedHint":
    "Grok CLI найден, но запустить его не удалось. Выполните `grok --version` в новом терминале.",
  "error.provider.grokMissing": "Grok не загружен. Загрузите его в OpenBot, чтобы продолжить.",
  "error.provider.opencodeNotStarted": "OpenCode не удалось запустить. Выполните `opencode --version` в терминале.",
  "error.provider.opencodeMissing": "OpenCode не загружен. Загрузите его в OpenBot, чтобы продолжить.",
  "error.provider.codexVersionUnreadable": "Не удалось прочитать версию Codex CLI.",
  "error.provider.claudeVersionUnreadable": "Не удалось прочитать версию Claude CLI.",
  "error.provider.grokVersionUnreadable": "Не удалось прочитать версию Grok CLI.",
  "error.provider.opencodeVersionUnreadable": "Не удалось прочитать версию OpenCode CLI.",
  "error.provider.bunVersionUnreadable": "Не удалось прочитать версию среды выполнения Bun.",
  "error.provider.connectBeforeProfile": "Подключите выбранного провайдера, прежде чем создавать профиль.",
  "error.provider.cliNotReady": "{provider} CLI не готов или в нём не выполнен вход.",
  "error.provider.cliTimedOut": "{provider} не ответил вовремя. Возможно, компьютер занят. OpenBot повторит попытку.",
  "error.provider.cliTimedOutRefresh":
    "{provider} не ответил вовремя. Возможно, компьютер занят. Обновите провайдеров, чтобы повторить попытку.",
  "error.provider.stoppedBeforeStart": "{provider} остановился до начала этого сообщения. Отправьте сообщение ещё раз.",
  "error.provider.sessionStartTimedOut":
    "{provider} не открыл новый чат вовремя, поэтому это сообщение не началось. На компьютере, где работает OpenBot, откройте «Провайдеры», выберите {provider} и нажмите «Перезапустить». Затем попробуйте ещё раз.",
  "error.provider.sessionResumeTimedOut":
    "{provider} не открыл этот чат вовремя, поэтому это сообщение не началось. На компьютере, где работает OpenBot, откройте «Провайдеры», выберите {provider} и нажмите «Перезапустить». Затем попробуйте ещё раз.",
  "error.provider.acpSessionOpenTimedOut":
    "{provider} не открыл этот чат вовремя, поэтому это сообщение не началось. Отправьте сообщение ещё раз.",
  "error.provider.serviceUnreachable":
    "{provider} не может подключиться к своему сервису. Проверьте подключение к интернету. OpenBot повторит попытку.",
  "error.provider.serviceUnreachableRefresh":
    "{provider} не может подключиться к своему сервису. Проверьте подключение к интернету, затем обновите провайдеров.",
  "error.provider.serviceUnreachableTryAgain":
    "{provider} не может подключиться к своему сервису. Проверьте подключение к интернету, затем повторите попытку.",
  "error.provider.acpStartTimedOut": "{provider} не завершил запуск за {seconds} с. Возможно, компьютер занят.",
  "error.provider.acpModelsTimedOut": "{provider} не вывел список моделей за {seconds} с. Возможно, компьютер занят.",
  "error.provider.startStopped":
    "{provider} несколько раз подряд не запустился, поэтому OpenBot перестал пытаться. Обновите провайдеров, чтобы повторить попытку.",
  "error.provider.startPaused":
    "{provider} не запустился несколько раз подряд. OpenBot попробует снова при следующем сообщении или автозадаче. Чтобы попробовать сейчас, обновите провайдеров.",
  "error.provider.tempDiskSpace":
    "Для запуска {provider} нужно не меньше 1 ГБ свободного места на диске. Освободите место, затем обновите провайдеров.",
  "error.provider.noCodeSignIn": "В {provider} нельзя войти с помощью кода.",
  "error.provider.codeLoginNoLink": "Провайдер не показал ссылку для входа. Повторите попытку.",
  "error.provider.hostSignInEnded": "Вход в {provider} не завершён. Повторите попытку.",
  "error.provider.codeLoginNotWaiting": "Нет входа, который ждал бы код. Начните вход заново.",
  "error.provider.codeLoginBadCode": "Вставьте код, который показывает страница входа.",
  "error.provider.codeLoginRefused": "Провайдер не принял код. Начните вход заново.",
  "error.provider.codeLoginUnsupported":
    "Этот сервер не поддерживает вход по вставленному коду. Войдите на компьютере сервера в его браузере.",
  "error.provider.claudeLoginNotSaved":
    "Claude не удалось сохранить вход на Mac. Перезапустите Mac, на котором работает OpenBot, и снова подключите Claude.",
  "error.provider.cliBusyRetry": "{provider} CLI обрабатывает ход. Дождитесь его завершения и повторите попытку.",
  "error.provider.cliSigningIn": "{provider} CLI выполняет вход. Завершите или отмените вход, затем обновите.",
  "error.provider.cliBusyUpdate": "{provider} CLI обрабатывает ход. Дождитесь его завершения, затем обновите.",
  "error.provider.cliSelectFailed": "OpenBot не смог выбрать установленный управляемый CLI.",
  "error.provider.noAuthenticatedAccount": "{provider} не вернул аккаунт с выполненным входом.",
  "error.provider.codexModelProvider":
    "Codex на этом компьютере использует другого поставщика моделей, и этот поставщик не использует вход в ChatGPT или ключ API OpenAI. Агенты ChatGPT уже могут использовать этого поставщика. Чтобы использовать аккаунт ChatGPT, снова выберите OpenAI как поставщика моделей Codex.",
  "error.provider.signInExpired": "Срок входа в {provider} истёк. Войдите снова, чтобы продолжить.",
  "error.provider.cliActivateFailed": "OpenBot не смог активировать управляемый CLI.",
  "error.provider.noMainlandChinaSignIn": "У {provider} нет входа для материкового Китая.",
  "error.provider.cliNewVersionNotStarted": "Новая версия не запустилась.",
  "error.provider.cliBusyReconnect":
    "{provider} CLI обрабатывает ход. Дождитесь его завершения, затем подключитесь заново.",
  "error.provider.cliBusySignOut": "CLI {provider} обрабатывает ход. Дождитесь окончания, затем отключите.",
  "error.provider.opencodeCredentialsRejected":
    "Провайдер моделей отклонил API-ключ. Исправьте ключ OpenCode в настройках или ключ провайдера командой `opencode auth login`. Затем повторите попытку или выберите другую модель.\n{detail}",
  "error.provider.opencodeAuthRequired":
    "OpenCode не выполнил вход у провайдера модели «{provider}». Выберите модель с меткой «Бесплатно» или подключите провайдера: вставьте ключ OpenCode Go в настройках OpenCode или выполните `opencode auth login` в терминале. Затем повторите попытку.",
  "error.provider.opencodeAuthRequiredUnknown":
    "OpenCode не выполнил вход у провайдера этой модели. Выберите модель с меткой «Бесплатно» или подключите провайдера: вставьте ключ OpenCode Go в настройках OpenCode или выполните `opencode auth login` в терминале. Затем повторите попытку.",
  "error.provider.opencodeProviderRefused":
    "Провайдер модели «{provider}» отклонил запрос. У OpenCode есть ключ для этого провайдера, поэтому причина может быть в вашей сети: некоторые провайдеры блокируют VPN, прокси или некоторые страны. Отключите VPN или используйте другую сеть, затем повторите попытку. Если ошибка повторяется, ключ может быть неверным: выполните `opencode auth login` в терминале и введите ключ снова.",
  "error.provider.opencodeProviderKeyRefused":
    "Провайдер модели «{provider}» отклонил ключ API, который сохранён для него в OpenCode. Выполните `opencode auth login` в терминале и введите правильный ключ этого провайдера. Затем повторите попытку.",
  "error.provider.opencodeFreeModelRefused":
    "OpenCode отклонил эту бесплатную модель. Некоторые бесплатные модели доступны не во всех странах. Выберите другую модель с меткой «Бесплатно» или вставьте ключ OpenCode Go в настройках OpenCode и выберите модель OpenCode Go.",
  "error.provider.customEndpointKeyRefused":
    "Эндпоинт «{provider}» отклонил свой API-ключ или заголовки. Введите их снова в разделе «Настройки сервера → Провайдеры», затем повторите попытку.",
  "error.provider.customEndpointAccessRefused":
    "Эндпоинт «{provider}» отклонил запрос. Возможно, его API-ключ или заголовки неверны или его аккаунт не может использовать эту модель. Проверьте их в разделе «Настройки сервера → Провайдеры» или выберите другую модель. Затем повторите попытку.",
  "error.provider.customEndpointKeyMissing":
    "Эндпоинту «{provider}» нужен API-ключ. Добавьте ключ в разделе «Настройки сервера → Провайдеры», затем повторите попытку.",
  "error.provider.customEndpointEffortRefused":
    "Эндпоинт «{provider}» отклонил уровень усилий этой модели. В разделе «Настройки сервера → Провайдеры» измените «{provider}». В поле «Уровень усилий» оставьте только уровни, которые принимает эта модель, или выберите «Без рассуждений». Затем повторите попытку.",
  "error.provider.customEndpointNotFound":
    "OpenBot не может найти {host} — адрес эндпоинта «{provider}». Проверьте его базовый URL в разделе «Настройки сервера → Провайдеры». Если адрес верный, проверьте сетевое подключение компьютера, на котором работает OpenBot. Затем повторите попытку.\n{detail}",
  "error.provider.customEndpointRefused":
    "Эндпоинт «{provider}» по адресу {host} не принял подключение или закрыл его. Убедитесь, что его сервер работает и что брандмауэр или прокси его не блокирует. Затем повторите попытку.\n{detail}",
  "error.provider.customEndpointCertificate":
    "Компьютер, на котором работает OpenBot, не доверяет сертификату безопасности эндпоинта «{provider}» по адресу {host}. В разделе «Настройки сервера → Провайдеры» укажите адрес с доверенным сертификатом или добавьте сертификат на этот компьютер. Затем повторите попытку.\n{detail}",
  "error.provider.customEndpointUnreachable":
    "OpenBot не удалось подключиться к эндпоинту «{provider}» по адресу {host}. Проверьте его базовый URL в разделе «Настройки сервера → Провайдеры» и сетевое подключение компьютера, на котором работает OpenBot. Затем повторите попытку.\n{detail}",
  "error.provider.opencodeKeyExpired":
    "Срок действия API-ключа OpenCode истёк. Создайте новый ключ в OpenCode Console, вставьте его в настройках OpenCode, затем повторите попытку.",
  "error.provider.opencodeKeyRefused":
    "OpenCode Go отклонил сохранённый API-ключ. Возможно, срок действия ключа истёк. Создайте новый ключ в OpenCode Console, вставьте его в настройках OpenCode, затем повторите попытку.",
  "error.provider.opencodeOwnGoKeyRefused":
    "OpenCode не использовал ключ, сохранённый в OpenBot. Он использовал другой ключ OpenCode Go, который OpenCode хранит сам, и OpenCode Go отклонил этот ключ. Чтобы удалить этот ключ, выполните `opencode auth logout opencode-go` в терминале на компьютере, где работает агент, и выберите ключ. Затем повторите попытку.",
  "error.provider.opencodeGoRequestRefused":
    "OpenCode Go отклонил запрос. Новый API-ключ это не исправит. Возможно, ваш план OpenCode Go не активен или OpenCode Go блокирует вашу сеть: некоторые сервисы блокируют VPN, прокси или некоторые страны. Проверьте в OpenCode Console, что план активен, или отключите VPN, затем повторите попытку. Также можно выбрать другую модель.",
  "error.provider.opencodeServiceFailure":
    "OpenCode не смог завершить этот ход из-за сбоя локальной службы. Повторите попытку. Если ошибка повторяется, подключите OpenCode заново в настройках.",
  "error.provider.opencodeEventTooLarge":
    "OpenCode остановился, потому что агент открыл слишком большой для него файл. Из-за этого работа всех агентов OpenCode остановилась одновременно. Отправьте сообщение ещё раз. Попросите агентов не открывать файлы больше примерно 7 МБ.",
  "error.provider.opencodeStillStarting": "OpenCode не успел загрузиться. OpenBot попробует снова.",
  "error.provider.opencodeRateLimited":
    "Провайдер моделей отклонил запрос из-за ограничения частоты. Подождите несколько минут или выберите другую модель и повторите попытку.\n{detail}",
  "error.provider.opencodeBilling":
    "Провайдер моделей отклонил запрос из-за оплаты аккаунта. Ожидание не поможет. Добавьте способ оплаты или средства в аккаунте провайдера либо выберите другую модель.\n{detail}",
  "error.provider.opencodeInvalidUpload":
    "Провайдер моделей OpenCode сообщил о некорректном запросе на загрузку. Выберите другую модель и продолжайте. Проверьте сохранённые регулярные задачи, прежде чем создавать их заново.\n{detail}",
  "error.provider.opencodeUnreadableContent":
    "Эта модель не может прочитать файл или изображение в этом чате. OpenBot начал новый сеанс OpenCode с историей чата. Отправьте сообщение ещё раз без файла или выберите модель, которая читает файлы. Если вы добавили эту модель в своего провайдера, снимите отметку «Изображения» в разделе «Принимает» в его настройках.",
  "error.provider.opencodeOutOfMemory":
    "Серверу модели не хватило памяти для этого чата. Начните новый чат или загрузите модель с меньшей длиной контекста и укажите такое же окно в настройках её провайдера в OpenBot.",
  "error.provider.opencodeContextTooSmall":
    "Этот чат не помещается в контекстное окно модели. В Ollama или LM Studio загрузите модель с большей длиной контекста и укажите такое же окно в настройках её провайдера в OpenBot. Или выберите модель побольше.",
  "error.provider.opencodeFreeLimit":
    "Бесплатные модели OpenCode исчерпали лимит использования. Этот лимит общий для всех бесплатных моделей. Чтобы продолжить, вставьте ключ OpenCode Go в настройках OpenCode или выберите модель другого провайдера.",
  "error.provider.opencodeFreeLimitResetMinutes": {
    one: "Бесплатные модели OpenCode исчерпали лимит использования. Этот лимит общий для всех бесплатных моделей и не привязан к учётной записи. Он сбросится примерно через {count} минуту. Чтобы продолжить сейчас, вставьте ключ OpenCode Go в настройках OpenCode или выберите модель другого провайдера.",
    few: "Бесплатные модели OpenCode исчерпали лимит использования. Этот лимит общий для всех бесплатных моделей и не привязан к учётной записи. Он сбросится примерно через {count} минуты. Чтобы продолжить сейчас, вставьте ключ OpenCode Go в настройках OpenCode или выберите модель другого провайдера.",
    many: "Бесплатные модели OpenCode исчерпали лимит использования. Этот лимит общий для всех бесплатных моделей и не привязан к учётной записи. Он сбросится примерно через {count} минут. Чтобы продолжить сейчас, вставьте ключ OpenCode Go в настройках OpenCode или выберите модель другого провайдера.",
    other:
      "Бесплатные модели OpenCode исчерпали лимит использования. Этот лимит общий для всех бесплатных моделей и не привязан к учётной записи. Он сбросится примерно через {count} минуты. Чтобы продолжить сейчас, вставьте ключ OpenCode Go в настройках OpenCode или выберите модель другого провайдера.",
  },
  "error.provider.opencodeFreeLimitResetHours": {
    one: "Бесплатные модели OpenCode исчерпали лимит использования. Этот лимит общий для всех бесплатных моделей и не привязан к учётной записи. Он сбросится примерно через {count} час. Чтобы продолжить сейчас, вставьте ключ OpenCode Go в настройках OpenCode или выберите модель другого провайдера.",
    few: "Бесплатные модели OpenCode исчерпали лимит использования. Этот лимит общий для всех бесплатных моделей и не привязан к учётной записи. Он сбросится примерно через {count} часа. Чтобы продолжить сейчас, вставьте ключ OpenCode Go в настройках OpenCode или выберите модель другого провайдера.",
    many: "Бесплатные модели OpenCode исчерпали лимит использования. Этот лимит общий для всех бесплатных моделей и не привязан к учётной записи. Он сбросится примерно через {count} часов. Чтобы продолжить сейчас, вставьте ключ OpenCode Go в настройках OpenCode или выберите модель другого провайдера.",
    other:
      "Бесплатные модели OpenCode исчерпали лимит использования. Этот лимит общий для всех бесплатных моделей и не привязан к учётной записи. Он сбросится примерно через {count} часа. Чтобы продолжить сейчас, вставьте ключ OpenCode Go в настройках OpenCode или выберите модель другого провайдера.",
  },
  "error.provider.opencodeProviderFailed":
    "У провайдера моделей произошёл сбой на его стороне. Дело не в вашем соединении. Повторите попытку позже или выберите другую модель.\n{detail}",
  "error.provider.opencodeModelUnavailable":
    "Эта модель вам недоступна. Выберите другую модель для этого агента.\n{detail}",
  "error.provider.opencodeIncompleteReply":
    "Ответ модели оборвался или был некорректным. Отправьте сообщение ещё раз или выберите другую модель.\n{detail}",
  "error.provider.opencodeOutputLimit":
    "Ответ модели три раза превысил её лимит вывода, поэтому ход остановлен. Выберите меньшее усилие или другую модель и отправьте сообщение снова.",
  "error.provider.opencodeOutputLimitEndpoint":
    "Ответ модели три раза превысил её лимит вывода, поэтому ход остановлен. В Настройках откройте Свой провайдер, нажмите Изменить у этой конечной точки и задайте для модели больший Макс. вывод. Или выберите меньшее усилие или другую модель.",
  "error.provider.opencodeReasoningOverlap":
    "OpenCode не смог прочитать рассуждения этой модели при этом уровне усилий. Выберите меньший уровень усилий или другую модель, затем отправьте сообщение снова.",
  "error.provider.opencodeModelNotServed":
    "Провайдер модели сейчас не предоставляет эту модель вашему аккаунту. Выберите другую модель и отправьте сообщение ещё раз.",
  "error.provider.opencodeSafetyBlocked":
    "Провайдер модели заблокировал это сообщение из-за своих правил безопасности. Отправьте запрос снова другими словами. Если он заблокирует и следующие сообщения, начните новый чат или выберите другую модель.",
  "error.provider.opencodeNetwork":
    "OpenCode не смог подключиться к провайдеру моделей. Проверьте сетевое подключение компьютера, где работает OpenBot, и повторите попытку.\n{detail}",
  "error.provider.codexStateBusy":
    "ChatGPT ещё готовит локальную историю после предыдущего запуска. Подождите несколько минут и повторите попытку.",
  "error.provider.codexWorkspaceMissing":
    "{provider} не принял выбранное рабочее пространство. Войдите снова и выберите личный аккаунт или другое рабочее пространство.",
  "error.provider.codexThreadInUse":
    "Этот чат открыт в другом приложении Codex, например в приложении Codex для компьютера, Codex CLI или расширении IDE. Писать в чат Codex может только одно приложение одновременно. Закройте чат в том приложении, затем отправьте сообщение ещё раз.",
  "error.provider.realtimeLimitZero":
    "Linux остановил провайдера, потому что у OpenBot ограничение процессорного времени реального времени равно 0. Это ограничение задаёт ваша система. Установите и запустите rtkit (`rtkit-daemon`), выполните `systemctl --user restart xdg-desktop-portal`, затем перезапустите OpenBot. Один перезапуск xdg-desktop-portal не поможет, пока rtkit не установлен.",
  "error.provider.cpuUnsupported":
    "Процессор этого компьютера не может запустить этого провайдера. Используйте другого провайдера.",
  "error.provider.largeMemoryPages":
    "Этот провайдер не может работать на этом ядре Linux, потому что ядро использует страницы памяти больше 4 КиБ, как на Raspberry Pi 5 или в Asahi Linux. Используйте ядро со страницами 4 КиБ или другого провайдера.",
  "error.provider.ipv6Missing":
    "Этому провайдеру нужен IPv6, а на этом компьютере IPv6 выключен. Включите IPv6 и повторите попытку. В WSL удалите ipv6.disable=1 из .wslconfig и выполните wsl --shutdown.",
  "error.provider.windowsBlocked":
    "Параметры безопасности Windows, например интеллектуальное управление приложениями, не дали запустить этого провайдера. Используйте другого провайдера.",
  "error.provider.opencodeDatabaseNewer":
    "OpenCode не смог открыть свою базу данных, потому что её изменила более новая версия OpenCode. Обновите OpenCode до версии 2 или новее и повторите попытку.",
  "error.provider.grokDefaultModelNotAllowed":
    "Grok не запустился, потому что параметр allowed_models в его настройках не включает его модель по умолчанию. Добавьте модель по умолчанию в allowed_models или удалите allowed_models, затем повторите попытку.",
  "error.provider.opencodeNoAnswer":
    "Модель OpenCode завершила ход без ответа. Повторите попытку или выберите другую модель.",
  "error.provider.opencodeReasoningWithoutAnswer":
    "Модель OpenCode завершила ход после рассуждения, без ответа. Повторите попытку или выберите другую модель.",
  "error.provider.opencodeToolCallsAsText":
    "Модель OpenCode записала свои действия текстом и не выполнила их. Повторите попытку или выберите другую модель.",
  "error.provider.acpNoAnswer":
    "{provider} завершил ход без ответа. Отправьте сообщение ещё раз или начните новый чат.",
  "error.provider.teammateResultsNoAnswer":
    "{provider} получил результаты от коллег по команде, а затем завершил ход без ответа. Попросите агента продолжить.",
  "error.provider.noAnswerAfterSteps":
    "{provider} выполнил несколько шагов, а затем завершил ход без ответа. Прежде чем снова отправить тот же запрос, спросите агента, что он сделал.",
  "error.provider.stepsWithoutAnswer":
    "{provider} выполнил несколько шагов, но не ответил. Прежде чем пробовать снова, спросите агента, что он сделал.",
  "error.provider.acpRefusedNoReason": "{provider} остановился без ответа. Отправьте сообщение ещё раз.",
  "error.provider.channelNoAnswer":
    "{provider} завершил ход без ответа. В канале нажмите «Продолжить», чтобы снова запустить задачу, или «Переназначить», чтобы передать её другому участнику.",
  "error.provider.acpProcessStopped": "{provider} остановился, не успев ответить. Отправьте сообщение ещё раз.",
  "error.provider.chatgptPageFailed": "OpenBot не смог открыть страницу подключения ChatGPT.",
  "error.provider.noneReady": "Ни один провайдер агентов не готов.",
  "error.provider.claudeTurnActive": "Дождитесь завершения текущего хода Claude, прежде чем обновлять его контекст.",
  "error.provider.codexLoginRequired": "Codex требует входа с подпиской ChatGPT. Выполните `codex login`.",
  "error.provider.cliUpdateFailed": "OpenBot не смог обновить {provider} CLI. {reason}",
  "error.provider.tryAgain": "Повторите попытку.",
  "error.provider.noAgentProcess": "У {provider} нет запущенного процесса для этого агента.",
  "error.provider.stoppedBeforeAgentProcess": "{provider} остановился до запуска процесса агента.",
  "error.provider.archiveUnreadable": "Архив среды выполнения не читается или имеет неподдерживаемый формат.",
  "error.provider.antigravityMissing": "Gemini не загружен. Загрузите его в OpenBot, чтобы продолжить.",
  "error.provider.antigravityNotStarted": "Сервер Gemini найден, но его версию прочитать не удаётся.",
  "error.provider.antigravityOverrideInvalid":
    "Сервер Gemini из OPENBOT_ANTIGRAVITY_PATH не найден или не является исполняемым. Исправьте путь или удалите переменную, затем перезапустите OpenBot.",
  "error.provider.antigravityVersionUnreadable": "Не удалось прочитать версию сервера Gemini.",
  "error.provider.antigravitySignIn": "Войдите через Google, чтобы использовать Gemini.",
  "error.provider.antigravityModelAtCapacity":
    "Сейчас у Google нет свободных мощностей для этой модели Gemini. Квота тарифа здесь ни при чём. Повторите попытку через несколько минут или выберите другую модель.\n{detail}",
  "error.provider.antigravityRateLimited":
    "Gemini отклонил запрос: достигнут лимит частоты запросов или квота тарифа. Подождите несколько минут или выберите другую модель и повторите попытку.\n{detail}",
  "error.provider.antigravityQuotaReached":
    "Google сообщает, что достигнут лимит использования Gemini. Лимит может относиться к одной модели, поэтому на странице использования вашего тарифа может быть показан остаток. Выберите другую модель Gemini или дождитесь сброса.\n{detail}",
  "error.provider.antigravityQuotaLocked":
    "Google заблокировал группу моделей в вашем тарифе до сброса лимита. У другой модели Gemini может быть тот же лимит. Дождитесь сброса или выберите модель другого провайдера.\n{detail}",
  "error.provider.antigravityModelUnavailable":
    "Gemini сейчас не может использовать эту модель. Выберите другую модель и повторите попытку.\n{detail}",
  "error.provider.antigravityServiceFailure":
    "Сервис Gemini от Google не выполнил запрос. Повторите попытку через несколько минут.\n{detail}",
  "error.provider.antigravitySignInRefused":
    "Google не принял вход в Gemini для этого запроса. Отправьте сообщение ещё раз. Если ошибка повторяется, подключите Gemini заново в настройках.\n{detail}",
  "error.provider.antigravityToolFormatRefused":
    "Gemini не может прочитать формат входных данных инструмента из одного из ваших приложений, поэтому этот агент не ответил. В разделе «Маркетплейс», «Приложения» отключайте по одному приложению и отправляйте сообщение снова или выберите модель другого провайдера.",
  "error.provider.antigravityRequestRejected":
    "Gemini отклонил этот запрос. Выберите другую модель и отправьте сообщение снова. Если ошибка повторится, начните новый чат.\n{detail}",
  "error.provider.antigravityNetwork": "Gemini потерял соединение с Google. Отправьте сообщение ещё раз. ({cause})",
  "error.provider.antigravitySessionRejected":
    "Gemini отклонил этот запрос и не указал причину. Причиной может быть элемент истории чата, например изображение, которое открыл агент. OpenBot начал новый сеанс Gemini с историей чата. Повторите попытку. Если ошибка не исчезнет, выберите другую модель.",
  "error.provider.antigravityHistoryUnreadable":
    "Gemini не смог прочитать сохранённую историю этого чата. OpenBot начал новый сеанс Gemini с историей чата. Отправьте сообщение ещё раз.",
  "error.provider.acpTurnStuck":
    "{provider} не завершил предыдущий ход, поэтому не принял это сообщение. OpenBot начал новый сеанс {provider} с историей чата. Отправьте сообщение ещё раз.",
  "error.provider.antigravityLicenseRefused":
    "Google сообщает, что у вашего аккаунта нет лицензии на эту модель. Выберите другую модель и отправьте сообщение снова.\n{detail}",
  "error.provider.antigravityLocationUnsupported":
    "Google не разрешает Gemini работать из сетевого местоположения компьютера, на котором работает этот агент. Используйте Gemini на другом компьютере или выберите другого провайдера для этого агента.\n{detail}",
  "error.provider.antigravityTurnStopped":
    "Gemini остановился из-за ошибки. Отправьте сообщение ещё раз. Если он снова остановится, выберите другую модель или другого провайдера.",
  "error.provider.antigravityConnectionLost":
    "Gemini потерял соединение со своим агентом и остановился. Отправьте сообщение, чтобы продолжить.",
  "error.provider.grokServiceFailure":
    "Сервис Grok перегружен или выдаёт ошибку. Повторите попытку через несколько минут или выберите другую модель.",
  "error.provider.grokConnectionFailed":
    "Grok не может подключиться к своему сервису. Проверьте подключение к интернету и отправьте сообщение ещё раз.",
  "error.provider.grokRefused":
    "Модель Grok отказалась выполнить этот запрос. Измените запрос или выберите другую модель для этого агента, затем попробуйте ещё раз.\n{detail}",
  "error.provider.antigravityRemoteWindowsSignIn":
    "На хосте с Windows Gemini открывает страницу Google на самом хосте. Подключите Gemini на компьютере-хосте.",
  "error.provider.cursorArchivePath": "В архиве Cursor неожиданный файл.",
  "error.provider.cursorChecksum": "Контрольная сумма среды выполнения Cursor не совпадает.",
  "error.provider.cursorReleaseShape": "У релиза Cursor неожиданная структура.",
  "error.provider.cursorMissing": "Cursor не загружен. Загрузите его в OpenBot, чтобы продолжить.",
  "error.provider.cursorNotStarted": "Агент Cursor найден, но его версию прочитать не удаётся.",
  "error.provider.cursorVersionUnreadable": "Не удалось прочитать версию агента Cursor.",
  "error.provider.cursorSignIn": "Войдите через Cursor или задайте CURSOR_API_KEY, чтобы использовать Cursor.",
  "error.provider.cursorSignInUnusable":
    "Cursor не смог подключиться к своему серверу с вашим входом. Проверьте подключение к интернету, затем снова войдите в Cursor.",
  "error.provider.copilotAccountRefused":
    "GitHub не разрешает этой учётной записи использовать Copilot CLI. Повторный вход не поможет. Попросите администратора вашей организации GitHub включить политику Copilot CLI или проверьте свой план Copilot.",
  "error.provider.cursorNoModels":
    "Cursor не прислал список моделей. Выберите «Подключить», чтобы снова войти в Cursor. Если это сообщение не исчезает, проверьте, что ваш тариф Cursor включает модели.",
  "error.provider.geminiNoModels":
    "Gemini не прислал список моделей. Выберите «Подключить», чтобы снова войти через Google. Если это сообщение не исчезает, проверьте, что ваш аккаунт Google может использовать Gemini.",
  "error.provider.clineArchivePath": "В архиве Cline неожиданный путь.",
  "error.provider.clinePackageMismatch": "Пакет Cline не соответствует каталогу сред выполнения.",
  "error.provider.clineChecksum": "Контрольная сумма среды выполнения Cline не совпадает.",
  "error.provider.clineLicenseChecksum": "Контрольная сумма лицензии Cline не совпадает.",
  "error.provider.clineMissing": "Cline не загружен. Загрузите его в OpenBot, чтобы продолжить.",
  "error.provider.clineOutdated": "Cline CLI {version} слишком старый. OpenBot требует версию 3.0.68 или новее.",
  "error.provider.clineNotStarted": "Cline не удалось запустить. Выполните `cline --version` в терминале.",
  "error.provider.clineVersionUnreadable": "Не удалось прочитать версию Cline CLI.",
  "error.provider.clineSignIn": "Войдите через Cline или задайте CLINE_API_KEY, чтобы использовать Cline.",
  "error.provider.kimiArchivePath": "В архиве Kimi неожиданный путь.",
  "error.provider.kimiChecksum": "Контрольная сумма среды выполнения Kimi не совпадает.",
  "error.provider.kimiLicenseChecksum": "Контрольная сумма лицензии Kimi не совпадает.",
  "error.provider.kimiMissing": "Kimi не загружен. Загрузите его в OpenBot, чтобы продолжить.",
  "error.provider.kimiOutdated": "Kimi CLI {version} слишком старый. OpenBot требует версию 1.52.0 или новее.",
  "error.provider.kimiNotStarted": "Kimi не удалось запустить. Выполните `kimi --version` в терминале.",
  "error.provider.kimiVersionUnreadable": "Не удалось прочитать версию Kimi CLI.",
  "error.provider.kimiSignIn": "Войдите через Kimi Code, чтобы использовать Kimi.",
  "error.provider.devinSignIn": "Войдите через Devin, чтобы использовать Devin.",
  "error.provider.copilotSignIn":
    "Войдите через GitHub или задайте COPILOT_GITHUB_TOKEN, чтобы использовать GitHub Copilot.",
  "error.provider.mistralSignIn": "Войдите через Mistral или задайте MISTRAL_API_KEY, чтобы использовать Mistral.",
  "error.provider.hermesMissing": "Hermes Agent не установлен. Установите его и повторите попытку.",
  "error.provider.hermesNotStarted": "Не удалось запустить Hermes Agent. Выполните `hermes --version` в терминале.",
  "error.provider.hermesVersionUnreadable": "Не удаётся прочитать версию Hermes Agent.",
  "error.provider.hermesSignIn":
    "Войдите через Nous Portal или выполните `hermes setup` в терминале, чтобы использовать Hermes.",
  "error.provider.hermesTurnFailed":
    "Hermes не смог завершить этот ход. Если в его ответе указана причина, следуйте ему. Если нет, возможно, MCP-сервер этого агента недоступен: проверьте его в разделе Каталог, Приложения и отправьте сообщение ещё раз.",
  "error.provider.hermesProviderFailed":
    "Hermes не смог завершить этот ход, потому что провайдер модели вернул ошибку. Следуйте сообщению провайдера ниже или выберите другую модель для этого агента и отправьте сообщение ещё раз.\n{detail}",
  "error.provider.hermesRefused":
    "Hermes отклонил это сообщение до начала работы. Отправьте его ещё раз. Если Hermes отклоняет каждое сообщение, перезапустите OpenBot на компьютере, где работает этот агент.",
  "error.provider.hermesConnectionLost":
    "Hermes потерял соединение во время этого сообщения, поэтому не знает, завершена ли работа. Проверьте, что сделал агент, прежде чем отправить сообщение ещё раз.",
  "error.provider.hermesModelSwitchFailed":
    "Hermes не смог переключиться на эту модель. Проверьте названия модели и провайдера в сообщении или выберите модель для этого агента в списке моделей.",
  "error.provider.copilotThinkingRejected":
    "GitHub Copilot не смог использовать эту модель: модель не приняла его настройку размышлений. Выберите другую модель для этого агента и отправьте сообщение ещё раз.",
  "error.provider.copilotAnswerIncomplete":
    "Модель остановилась, не закончив ответ. Отправьте сообщение ещё раз или выберите другую модель для этого агента.",
  "error.provider.usageLimitReached": "Аккаунт достиг лимита использования.",
  "error.provider.claudeContextFull":
    "Этот чат стал слишком длинным для Claude. OpenBot начал новую сессию Claude Code с историей чата. Повторите попытку.",
  "error.provider.codexContextFull":
    "Этот чат стал слишком длинным для {provider}. OpenBot начал новый сеанс {provider} с недавней историей чата. Отправьте сообщение ещё раз. Если это сообщение появится снова, откройте настройки агента и начните новый чат.",
  "error.provider.codexContextRestarted":
    "Этот чат стал слишком длинным для {provider}. OpenBot начал новый сеанс {provider} с недавней историей чата и отправил ваше сообщение ещё раз.",
  "error.provider.claudeApiKeyNoCredit":
    "На API-ключе Anthropic нет кредитов API. Тариф Claude не оплачивает запросы с API-ключом. Пополните кредиты в Anthropic Console или войдите в Claude в настройках и выберите аккаунт Claude в меню моделей агента.",
  "error.provider.claudeAccountNoCredit":
    "На аккаунте Claude слишком мало кредитов. Некоторые запросы, например в быстром режиме, расходуют кредиты использования, даже когда в тарифе Claude ещё есть лимит. Пополните кредиты использования в аккаунте Claude или выберите другую модель в меню моделей агента.",
  "error.provider.claudeExternalApiKeyRefused":
    "Claude Code использует недействительный ключ API Anthropic вместо вашего плана Claude. Удалите ключ из настроек Claude Code или из переменных среды, затем перезапустите OpenBot.",
  "error.provider.claudeCustomEndpointBilling":
    "Claude Code отправляет запросы на {host}, а не в Anthropic: этот адрес API задан в настройках Claude Code или в переменных окружения. {host} отклонил запрос из-за баланса аккаунта, а не из-за тарифа Claude. Пополните баланс аккаунта {host} или выберите другую модель в меню моделей агента.\n{detail}",
  "error.provider.claudeServiceBlocked":
    "Сервис Claude заблокировал этот запрос. Обычно это короткий сбой на стороне Claude, а не проблема с вашим аккаунтом. Отправьте сообщение снова через несколько минут.",
  "error.provider.foreignReasoning":
    "{provider} не принял предыдущие рассуждения в этом чате, потому что их получил другой аккаунт или API-ключ. OpenBot начал новую сессию {provider} с историей чата. Повторите попытку.",
  "error.provider.blankHistoryText":
    "Модель не приняла этот чат, потому что в его сохранённой истории есть пустое сообщение. OpenBot начал новую сессию {provider} с историей чата. Повторите попытку.",
  "error.provider.codexHistoryItemMissing":
    "Codex не смог продолжить этот чат, потому что в его сохранённой истории не хватает элемента. OpenBot начал новую сессию Codex с историей чата. Повторите попытку.",
  "error.provider.codexRequestRefused":
    "{provider} отклонил запрос этого чата и не указал причину. Это может произойти в длинном чате с большим количеством изображений. OpenBot начал новый сеанс {provider} с историей чата. Попробуйте снова.",
  "error.provider.codexSafetyBlocked":
    "{provider} заблокировал это сообщение из-за своих правил безопасности: {reason} Агент больше не видит это сообщение, поэтому оно не мешает вашим следующим сообщениям. Отправьте запрос снова другими словами.",
  "error.provider.codexSafetyBlockedKept":
    "{provider} заблокировал это сообщение из-за своих правил безопасности: {reason} Если {provider} блокирует и ваши следующие сообщения, начните новый чат.",
  "error.provider.claudeSafetyBlocked":
    "{provider} заблокировал это сообщение из-за своих правил безопасности. Агент больше не видит это сообщение, поэтому оно не мешает вашим следующим сообщениям. Отправьте запрос снова другими словами.",
  "error.provider.claudeSafetyBlockedKept":
    "{provider} заблокировал это сообщение из-за своих правил безопасности. Если {provider} блокирует и ваши следующие сообщения, начните новый чат.",
  "error.provider.codexAudioRefused":
    "Эта модель не может слушать аудио, поэтому она не приняла звук в этом чате. OpenBot начал новый сеанс Codex с историей чата. Чтобы продолжить, отправьте запрос снова и попросите агента работать без звука. Чтобы проверить звук, выберите в меню моделей агента модель, которая может слушать аудио.",
  "error.provider.codexAccountSettingsUnreadable":
    "Codex не смог загрузить настройки вашего аккаунта ChatGPT, поэтому агент остановился. Повторите попытку. Если он снова остановится, выберите «Переподключить» для ChatGPT в разделе «Настройки сервера → Провайдеры».",
  "error.provider.imageTooSmall":
    "Модель не приняла изображение в этом чате, потому что изображение слишком маленькое. OpenBot начал новый сеанс {provider} с историей чата. Попробуйте снова.",
  "error.provider.imageTooLarge":
    "Модель не приняла изображение в этом чате, потому что изображение слишком большое. OpenBot начал новый сеанс {provider} с историей чата. Попробуйте снова.",
  "error.provider.imageCountLimit":
    "Модель не приняла этот чат, потому что в нем слишком много изображений. OpenBot начал новый сеанс {provider} с историей чата. Попробуйте снова.",
  "error.provider.imageCountLimitRepeated":
    "Модель снова не приняла этот чат: в нем слишком много изображений. Задача открывает больше изображений, чем принимает модель, и новый сеанс не поможет. Выберите «Новый чат» и попросите агента открывать меньше изображений на каждом шаге или выберите модель, которая принимает больше изображений.",
  "error.provider.imageUnreadable":
    "Модель не смогла прочитать изображение в этом чате. OpenBot начал новый сеанс {provider} с историей чата. Попробуйте снова. Если вы отправили изображение, отправьте другое.",
  "error.provider.requestTooLarge":
    "Этот чат стал слишком большим, чтобы отправить его модели. Часто причина — изображения в чате. OpenBot начал новый сеанс {provider} с историей чата. Попробуйте снова.",
  "error.provider.opencodeSessionRejected":
    "OpenCode отклонил запрос и не указал причину. Это может произойти в длинном чате или после смены модели. OpenBot начал новый сеанс OpenCode с историей чата. Повторите попытку. Если ошибка не исчезнет, выберите другую модель или меньший уровень усилий.",
  "error.provider.opencodeInputRefused":
    "Модель отклонила содержимое этого чата и не указала причину. Причиной может быть файл в чате, например PDF или изображение. OpenBot начал новый сеанс OpenCode с историей чата. Отправьте сообщение ещё раз без файла или выберите другую модель.",
  "error.provider.opencodeCompactionFailed":
    "Модель не смогла сжать этот длинный чат, чтобы освободить место в окне контекста. OpenBot начал новый сеанс OpenCode с историей чата. Повторите попытку. Если ошибка не исчезнет, выберите более сильную модель.",
  "error.provider.museMcpStartupFault":
    "Muse не удалось запустить сервер MCP, и он заблокировал MCP в этом сеансе. OpenBot начал новый сеанс Muse с историей чата. Повторите попытку. Если ошибка повторяется, отключите Управление компьютером или неисправный сервер MCP для этого агента.",
  "error.provider.claudeSessionMissing":
    "Claude Code не нашёл сохранённую сессию этого чата. OpenBot начал новую сессию Claude Code с историей чата. Повторите попытку.",
  "error.provider.opencodeSessionMissing":
    "OpenCode не нашёл сохранённую сессию этого чата. OpenBot начал новую сессию OpenCode с историей чата. Повторите попытку.",
  "error.provider.sessionTurnLimit":
    "Сервис модели допускает только определённое число ходов в одной сессии, и этот чат его достиг. OpenBot начал новую сессию {provider} с историей чата. Повторите попытку.",
  "error.provider.grokSignIn": "Выполните `grok login` или задайте XAI_API_KEY, чтобы использовать Grok.",
  "error.provider.acpSignInNoStart":
    "Провайдер не запустился, поэтому вход не смог начаться. Повторите попытку или перезапустите OpenBot.",
  "error.provider.acpSignInTimedOut": "Время входа истекло.",
  "error.provider.acpSignInStopped": "Вход прервался, не завершившись.",
  "error.provider.geminiNoBrowserUseCode":
    "На этом компьютере нет браузера для входа в Google. Выберите «Войти по коду», откройте ссылку на любом устройстве, затем вставьте код.",
  "error.provider.geminiBrowserUnavailable":
    "Gemini не удалось открыть страницу входа. Установите браузер и xdg-utils, затем подключитесь из сеанса рабочего стола на этом хосте. Сервер без рабочего стола не может завершить этот вход.",
  "error.provider.geminiBrowserOpenFailed":
    "Gemini не удалось открыть страницу входа в браузере. Проверьте браузер по умолчанию и подключитесь снова.",
  "error.provider.acpSignInFailed": "Вход не завершён.",
  "error.provider.acpSignInFailedReason": "Вход не завершён: {reason}",
  "error.provider.acpSignInNetwork":
    "Не удалось связаться с сервером провайдера при входе. Проверьте подключение к сети и настройки DNS компьютера, на котором работает OpenBot, и повторите попытку.",
  "error.provider.acpSignOutFailed": "Выход не завершён.",
  "error.provider.acpSignOutFailedReason": "Выход не завершён: {reason}",
  "error.provider.acpSignInMethodMissing":
    "Этот провайдер не предлагает такой вход на этом компьютере. Обновите провайдера и повторите попытку.",
  "error.provider.httpsSignInLinkOnly": "В браузере можно открыть только ссылки для входа по HTTPS.",
  "error.provider.geminiKeyRefused":
    "Gemini отклонил сохранённый ключ API. Замените или удалите ключ в настройках, затем подключитесь снова.",
  "error.provider.geminiKeyRateLimited":
    "Gemini отклонил запрос: сохранённый ключ Gemini API достиг лимита частоты запросов или своей квоты. Ключ используется вместо вашего тарифа Google. Подождите несколько минут или выберите другую модель и повторите попытку. Чтобы использовать тариф Google, удалите ключ в настройках.\n{detail}",
  "error.provider.geminiKeyQuotaZero":
    "У сохранённого ключа Gemini API нет квоты для этой модели. Ключ используется вместо вашего тарифа Google. Выберите другую модель или удалите ключ в настройках, чтобы использовать тариф Google.\n{detail}",
  "error.provider.geminiAccountSettingsUnreadable":
    "Gemini не может открыть файл настроек этого аккаунта, поэтому не может войти. Удалите этот аккаунт и добавьте его снова.",
  "error.provider.geminiSettingsUnreadable":
    "Gemini не может открыть свой файл настроек на этом компьютере, поэтому не может войти. Закройте другие приложения, которые используют Gemini, затем закройте и снова откройте OpenBot.",
  "error.provider.geminiVerificationRequired":
    "Google нужно подтвердить ваш аккаунт, прежде чем Gemini сможет ответить. Подтвердите аккаунт Google в браузере, затем отправьте сообщение снова.",
  "error.provider.keyProviderRefused":
    "{provider} отклонил сохранённый ключ API. Замените или удалите ключ в настройках, затем повторите попытку.",
  "error.provider.keyProviderNoBalance":
    "На аккаунте {provider} для сохранённого ключа API нет средств. Пополните баланс аккаунта, затем повторите попытку.",
  "error.provider.keyProviderLowCredit":
    "На аккаунте {provider} для сохранённого ключа API недостаточно средств для ответа этой модели. Пополните баланс аккаунта или выберите другую модель, затем повторите попытку.",
  "error.provider.modelServiceRefused":
    "Сервис модели отклонил запрос. Выберите другую модель или проверьте свой доступ к этой модели в сервисе.",
  "error.provider.modelServiceRefusedReason":
    "Сервис модели отклонил запрос: {reason}. Выберите другую модель или проверьте свой доступ к этой модели в сервисе.",
  "error.provider.messageTooLarge": "OpenBot остановил {provider}, потому что он отправил сообщение больше {limit} МБ.",
  "error.provider.customAgentIdInvalid":
    "ID агента должен состоять из строчных букв, цифр или `-` и не может совпадать с ID встроенного провайдера.",
  "error.provider.customAgentEnvInvalid":
    "Имя переменной должно состоять из букв, цифр или `_` и не начинаться с цифры. Каждое имя используйте один раз, всего не более 16 имён.",
  "error.provider.customAgentUsagePromptInvalid":
    "Команда использования должна быть одной строкой не длиннее 256 символов.",
  "error.provider.customAgentCommandInvalid":
    "Команда должна быть полным путём, путём, начинающимся с ~/, или именем команды без пробелов.",
  "error.provider.customAgentArgsInvalid":
    "Аргумент не может содержать перевод строки. Используйте не более 32 аргументов.",
  "error.provider.customAgentWindowsScript":
    "В аргументах команды .cmd или .bat допустимы только буквы, цифры и символы - _ . , : = @ + / \\.",
  "error.provider.customAgentNotFound": "OpenBot не находит {command}. Введите полный путь к команде.",
  "error.provider.customAgentCheckTimedOut": "Агент не ответил за 20 секунд.",
  "error.provider.customAgentCheckStopped": "Агент остановился, не ответив.",
  "error.provider.customAgentProtocolVersion": "Агент использует ACP версии {version}. OpenBot использует версию 1.",
  "error.provider.customAgentCheckFailed": "Агент не ответил как агент ACP.",
  "error.provider.customAgentRemoveBusy":
    "Дождитесь, пока завершатся текущий ход и очередь, прежде чем удалять этого своего агента.",
  "error.provider.customAgentNone": "Нет сохранённых своих агентов.",
  "error.provider.customAgentMissing": "Этот свой агент сейчас не сохранён. Выберите другую модель.",
  "error.provider.customAgentSignIn": "Войдите собственной командой агента и повторите попытку.",
  "error.provider.customAgentsReadOnly":
    "Сохранённые свои агенты записаны более новой версией OpenBot, либо файл не читается. Чтобы изменить их, обновите OpenBot.",
  "error.provider.customAgentNoSecureStorage":
    "На этом компьютере нет защищённого хранилища, поэтому значения среды сохранить нельзя. Удалите их и повторите попытку.",
  "error.provider.customAgentNotSaved": "Этот свой агент не сохранён. Обновите список и повторите попытку.",
  "error.provider.customAgentWorkspaceOnly":
    "{reason}. Режим «Рабочее пространство» блокирует это. Попробуйте «Полный доступ».",
  "error.provider.customAgentModelsNotListed": "{agent} не показал список своих моделей. {reason}",
  "error.provider.customAgentTooMany": "Можно сохранить не более {count} своих агентов.",
  "error.provider.customAgentEnvValueMissing": "Введите значение для {name}.",
  "error.provider.off": "{provider} выключен в OpenBot. Сначала включите его в настройках провайдеров.",
  "error.provider.inUse": "{provider} использует агент. Смените его модель, прежде чем выключать этого провайдера.",
  "error.provider.useBusy": "Дождитесь окончания проверки провайдера или входа и повторите попытку.",
  "error.provider.useSettingsReadOnly":
    "Не удаётся прочитать сохранённые настройки провайдеров. Обновите OpenBot, прежде чем их менять.",
  "error.provider.useChangeFailed": "OpenBot не удалось изменить настройку провайдера.",
  "error.provider.accountsUnsupported": "{provider} поддерживает только один аккаунт.",
  "error.provider.accountPoolUnsupported":
    "{provider} не может распределять агентов между аккаунтами. Выберите аккаунт для каждого агента.",
  "error.provider.accountNeedsConnection": "Подключите {provider}, прежде чем добавлять ещё один аккаунт.",
  "error.provider.usageResetUnsupported": "{provider} не может сбрасывать лимиты использования.",
  "error.provider.signOutUnsupported": "OpenBot не может отключить вход в {provider}.",
  "error.provider.usageResetNotConnected":
    "Снова войдите в этот аккаунт {provider}, прежде чем сбрасывать его использование.",
  "error.provider.accountLimit": "Максимум аккаунтов {provider}: {limit}.",
  "error.provider.accountNotFound":
    "Этого аккаунта {provider} нет на этом компьютере. Обновите список и повторите попытку.",
  "error.provider.accountAlreadyAdded": "Этот аккаунт {provider} уже подключён.",
  "error.provider.accountDefault": "Первый аккаунт {provider} нельзя удалить.",
  "error.provider.accountUsesKey":
    "Этот аккаунт {provider} использует сохранённый API-ключ и не имеет входа. Измените ключ в Настройки сервера → Провайдеры.",
  "error.provider.accountNeedsKey":
    "Новому аккаунту {provider} нужен API-ключ. Обновите OpenBot на этом устройстве, затем добавьте аккаунт ещё раз.",
  "error.provider.accountKeyRefused": "{provider} не принял этот API-ключ. Проверьте ключ и попробуйте ещё раз.",
  "error.provider.accountKeyUnreachable":
    "OpenBot не смог связаться с {provider}, чтобы проверить API-ключ. Проверьте подключение к интернету и попробуйте ещё раз.",
  "error.provider.accountKeySignedOut":
    "{provider} больше не принимает API-ключ этого аккаунта. Укажите для аккаунта новый ключ.",
  "error.provider.accountInUse": "Агент с этим аккаунтом сейчас работает. Попробуйте ещё раз, когда агент остановится.",
  "error.provider.accountsReadOnly":
    "Не удаётся прочитать сохранённые аккаунты провайдеров. Обновите OpenBot, прежде чем их менять.",
  "error.provider.accountSignedOut": "Выполнен выход из аккаунта {provider}. Войдите снова.",
  "error.provider.sessionSettingUnavailable": "Этот параметр недоступен в текущей сессии провайдера.",
  "error.provider.sessionSettingInvalid": "Это значение недоступно для параметра.",
  "error.provider.sessionSettingsBusy": "Дождитесь окончания текущего хода, прежде чем менять параметр сессии.",
  "error.provider.sessionSettingsTimedOut": "Сессия агента не ответила вовремя. Попробуйте ещё раз.",
  "error.provider.piOutdated":
    "Pi {version} слишком старый. Установите Pi 1.1.0 или новее для поддержки нативного RPC и MCP.",
  "error.provider.nativeMissing": "CLI {provider} не установлен. Скачайте его в настройках.",
  "error.provider.nativeNotStarted":
    "OpenBot нашёл установленный вами {provider}, но он не запустился. Обновите или переустановите {provider}, затем попробуйте снова.",
  "error.provider.nativeManagedNotStarted":
    "{provider} не запустился на компьютере, на котором работает этот сервер. Перезапустите OpenBot на этом компьютере. Если он всё ещё не запускается, выберите Справка > Сообщить о проблеме.",
  "error.provider.nativeVersionUnreadable": "Не удалось прочитать версию CLI {provider}.",
  "error.provider.piSessionBusy": "Дождитесь окончания текущего хода Pi.",
  "error.provider.acpSessionBusy": "{provider} ещё завершает остановленный ход. Повторите попытку чуть позже.",
  "error.provider.acpSettingsConflict":
    "{provider} изменил этот чат, пока OpenBot применял его настройки. Повторите попытку.",
  "error.provider.acpSessionStale":
    "{provider} не удалось загрузить последнюю версию этого чата. Отправьте сообщение ещё раз.",
  "error.provider.acpModelNotOffered":
    "{provider} сейчас не предлагает {model}. Выберите другую модель для этого агента и попробуйте снова.",
  "error.provider.piStopped": "Pi не запущен. Подключите Pi и повторите попытку.",
  "error.provider.piStartTimeout":
    "Запуск {provider} занял слишком много времени. Перезапустите {provider}, чтобы повторить попытку.",
  "error.provider.piSessionMissing": "Файл сессии Pi недоступен на этом компьютере.",
  "error.provider.piResumeCancelled": "Pi отменил возобновление сессии. Повторите попытку.",
  "error.provider.piSessionIdentity": "Pi вернул другую сессию. Сохранённая сессия не заменена.",
  "error.provider.piExtensionFailed":
    "Pi остановился, потому что не смог загрузить расширение. Удалите или обновите это расширение и повторите попытку. {detail}",
  "error.provider.piThreadStopped":
    "Pi неожиданно остановился, не завершив этот ход. Отправьте сообщение, чтобы продолжить.",
  "error.provider.piModelInvalid": "Выберите модель Pi с указанием её провайдера.",
  "error.provider.piToolInvalid": "Инструмент вернул некорректный результат.",
  "error.provider.piSignIn": "Выполните /login в Pi на компьютере-хосте. Закройте Pi, когда вход завершится.",
  "error.provider.museBusy": "Сессия Muse занята.",
  "error.provider.museStopped": "Клиент Muse не запущен.",
  "error.provider.museUnexpectedProvider": "Muse вернул неожиданного провайдера модели.",
  "error.provider.museNoActiveTurn": "У Muse нет активного хода, который можно направить.",
  "error.provider.museInvalidProtocol": "Muse вернул некорректный ответ протокола.",
  "error.provider.museNotStarted": "Muse не запустился.",
  "error.provider.museNativeWindows": "В Windows для Muse нужен нативный исполняемый файл.",
  "error.provider.museStartTimeout": "Истекло время инициализации Muse.",
  "error.provider.museStartStopped": "Muse остановился во время инициализации.",
  "error.provider.museProtocolVersion": "Неподдерживаемая версия протокола Muse.",
  "error.provider.museHistoryRequired": "Muse должен сохранять историю сессии.",
  "error.provider.museRequestUnsupported": "Неподдерживаемый запрос сервера Muse.",
  "error.provider.museConnectionFailed":
    "Не удалось подключиться к Muse. Возобновите диалог, чтобы восстановить его сохранённую историю.",
  "error.provider.museUnknownSession": "Неизвестная сессия Muse.",
  "error.provider.museInvalidToolResult": "Некорректный результат инструмента OpenBot.",
  "error.provider.museMcpRequired": "Muse должен поддерживать серверы MCP для сессии.",
  "error.provider.museSessionMismatch": "Muse вернул другую сессию.",
  "error.provider.museCompactRejected": "Muse не принял сжатие контекста.",
  "error.provider.museTurnMismatch": "Muse вернул другой ход.",
  "error.provider.museHistoryMismatch": "История Muse смешала разные сессии.",
  "error.provider.museRecoveryFailed": "Muse не удалось восстановить пропущенные события.",
  "error.provider.museHistoryStalled": "Курсор истории Muse не продвинулся.",
  "error.provider.museApprovalUnavailable": "Muse не предложил такой ответ на подтверждение.",
  "error.provider.museHistoryOwner": "История Muse принадлежит другой сессии.",
  "error.provider.museHistoryMissing": "Muse не вернул историю сессии.",
  "error.provider.museEmptyInput": "Muse нужен текст или изображение.",
  "error.provider.museMethodUnsupported": "Muse не поддерживает {method}.",
  "error.provider.museTurnFailed": "Ход Muse не удался.",
  "error.provider.museModelUnavailable":
    "Muse не может использовать эту модель. Возможно, Muse недоступен в стране, где работает этот агент, или у этой учётной записи нет доступа к модели. Выберите другую модель и повторите попытку.\n{detail}",
  "error.provider.museSavedKeyFailed":
    "Muse не удалось выполнить этот запрос. Muse использует сохранённый ключ Meta API, а не ваш вход. Замените ключ или удалите его в настройках, чтобы использовать вход.\n{detail}",
  "error.provider.museProfileUnsupported":
    "Muse не может создать профиль без доступа к внешним инструментам. Создайте профиль с другим провайдером, затем выберите Muse для агента.",
  "error.provider.museAuthUnverified":
    "Аутентификация Muse не подтверждена. Подключитесь на компьютере-хосте или задайте ключ API Meta.",
  "error.provider.museSignIn": "Чтобы продолжить, войдите в Muse на компьютере-хосте.",
  "error.provider.inceptionSignIn": "Чтобы продолжить, добавьте ключ API Inception.",
  "error.provider.deepseekSignIn": "Добавьте ключ API DeepSeek, чтобы продолжить.",
  "error.provider.openrouterSignIn": "Добавьте ключ API OpenRouter, чтобы продолжить.",
  "error.provider.terminalLoginFailed":
    "Не удалось открыть терминал для входа. Откройте CLI провайдера на этом хосте, войдите там, затем обновите список провайдеров.",
  "error.provider.nativeArchiveInvalid": "Загруженный файл провайдера не содержит корректной установки.",
  "error.provider.nativeChecksum": "Установка провайдера не прошла проверку целостности.",
  "error.provider.registryUnavailable": "Реестр ACP недоступен. Повторите попытку.",
  "error.provider.registryInvalid": "Реестр ACP вернул некорректные данные.",
  "error.provider.registryMissing": "Этого агента нет в реестре ACP.",
  "error.provider.registryBusy": "Для этого агента уже выполняется установка.",
  "error.provider.registryCancelled": "Установка агента отменена.",
  "error.provider.registryPrerequisite": "Установите {tool} на хост, прежде чем устанавливать этого агента.",
  "error.provider.registryBindingChanged": "Пользовательский агент изменился во время установки. Повторите попытку.",
  "error.provider.registryInstallFailed": "Не удалось установить агента. Предыдущая установка не изменена.",
  "error.provider.hermesInstallFailed":
    "Hermes Agent не установлен. Попробуйте ещё раз или воспользуйтесь инструкцией по установке.",
  "error.provider.hermesNeedsGitCurl": "Hermes Agent нужны git и curl. Установите их и попробуйте ещё раз.",
  "error.provider.registryRemoveBusy":
    "Дождитесь окончания установки агента и активной работы ACP, прежде чем удалять его.",
} as const satisfies PartialTranslation<typeof source>;
