import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/provider";

export const messages = {
  "status.provider.downloadStopped": "Загрузка прервана. Попробуйте ещё раз.",
  "status.provider.downloadFailed": "Не удалось загрузить. Повторите попытку.",
  "status.provider.updateWaiting": "Обновление начнётся, когда завершится текущий ход.",
  "status.provider.confirmContinue": "Продолжить",
  "status.provider.confirmCancel": "Отмена",
  "status.provider.retryUnreachable":
    "{provider} не может подключиться к своему серверу. Повтор {attempt} из {maxAttempts}.",
  "status.provider.retryServerError":
    "Сервер {provider} перегружен или вернул ошибку. Повтор {attempt} из {maxAttempts}.",
  "status.provider.retryUnreachableAgain": "{provider} не может подключиться к своему серверу и пробует снова.",
  "status.provider.retryServerErrorAgain": "Сервер {provider} перегружен или вернул ошибку. {provider} пробует снова.",
  "status.provider.retryEmptyAnswer": "Модель отправила {provider} пустой ответ. Повтор {attempt} из {maxAttempts}.",
  "status.provider.retryEmptyAnswerAgain": "Модель отправила {provider} пустой ответ. {provider} пробует снова.",
  "status.provider.modelRetryUnreachable":
    "{provider} не может подключиться к поставщику модели. Новая попытка: {attempt}.",
  "status.provider.modelRetryServerError":
    "Поставщик модели перегружен или вернул ошибку. {provider} пробует снова: попытка {attempt}.",
  "status.provider.modelRetryOutOfMemory":
    "Серверу модели не хватило памяти для этого чата. {provider} пробует снова: попытка {attempt}. Новому чату нужно меньше памяти.",
  "status.provider.modelRetryRateLimited":
    "Поставщик модели ограничивает число запросов. {provider} пробует снова: попытка {attempt}.",
  "status.provider.endpointRetryNotFound":
    "OpenBot не может найти {host} — адрес «{provider}». Новая попытка: {attempt}.",
  "status.provider.endpointRetryRefused":
    "«{provider}» по адресу {host} не принимает подключение. OpenBot пробует снова: попытка {attempt}.",
  "status.provider.endpointRetryCertificate":
    "Сертификат безопасности «{provider}» по адресу {host} не считается доверенным. OpenBot пробует снова: попытка {attempt}.",
  "status.provider.endpointRetryUnreachable":
    "OpenBot не может подключиться к «{provider}» по адресу {host}. Новая попытка: {attempt}.",
  "status.provider.modelRetryRecovered": "Поставщик модели снова отвечает.",
  "status.provider.modelAttemptRetried": "Модель остановилась, не закончив ответ. {provider} попробовал снова.",
  "status.provider.retryRecovered": "{provider} снова получает ответы от своего сервера.",
  "status.provider.claudeFastModeNeedsUsageCredits":
    "Claude ответил на стандартной скорости. С подпиской Claude быстрый режим расходует кредиты использования. Включите их в аккаунте Claude.",
  "status.provider.claudeFastModeNotOnPlan":
    "Claude ответил на стандартной скорости. Ваш тариф Claude не включает быстрый режим.",
  "status.provider.claudeFastModeNotFirstParty":
    "Claude ответил на стандартной скорости. Быстрый режим работает только с ключом API Anthropic или подпиской Claude, но не с Bedrock, Vertex, Foundry или шлюзом.",
  "status.provider.claudeFastModeModelNotAllowed":
    "Claude ответил на стандартной скорости. Эта модель не может использовать быстрый режим в вашем аккаунте.",
  "status.provider.claudeFastModeTurnedOff":
    "Claude ответил на стандартной скорости. Быстрый режим выключен в настройках Claude Code или вашей организацией.",
  "status.provider.claudeFastModeUnavailable":
    "Claude ответил на стандартной скорости. Claude Code не смог использовать быстрый режим в этом ходе.",
  "status.provider.claudeOwnApiKey":
    "Claude Code настроен на использование ключа API Anthropic. Anthropic списывает каждый запрос с кредита API этого ключа, а не с вашего плана Claude. Чтобы использовать план, удалите ключ из настроек Claude Code или из переменных среды, затем перезапустите OpenBot.",
  "status.provider.accountRemovesAfterTurn":
    "OpenBot удалит этот аккаунт, когда закончатся текущие ходы. Затем его агенты будут использовать другие аккаунты.",
} as const satisfies PartialTranslation<typeof source>;
