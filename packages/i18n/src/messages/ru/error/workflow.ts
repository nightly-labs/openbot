import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/workflow";

export const messages = {
  "error.workflow.missing": "Этого рабочего процесса больше нет.",
  "error.workflow.versionMissing": "Этой версии рабочего процесса больше нет.",
  "error.workflow.annotation": "У текста, заметок и фигур не может быть связей.",
  "error.workflow.port": "Шаг не может принимать такой тип входных данных.",
  "error.workflow.unknownValue":
    "Этот OpenBot не знает настройку одного из шагов. Обновите OpenBot и повторите попытку.",
  "error.workflow.branch": "Только у условия могут быть связи «да» и «нет».",
  "error.workflow.conditionBranch": "Каждая связь от условия должна быть «да» или «нет».",
  "error.workflow.duplicateEdge": "У этих двух шагов уже есть такая связь.",
  "error.workflow.serverTooOld":
    "Этот сервер не поддерживает рабочие процессы. Обновите OpenBot на компьютере, на котором он работает.",
  "error.workflow.newerSteps":
    "В этом рабочем процессе есть шаги из более новой версии OpenBot. Обновите OpenBot, чтобы изменить его.",
  "error.workflow.nodeUnsupported":
    "Эта версия OpenBot пока не может выполнять шаги с изображениями, файлами и сообщениями.",
  "error.workflow.approvalAlone":
    "Шаг одобрения нельзя запустить отдельно. Запустите процесс целиком или запустите его с этого шага.",
  "error.workflow.interrupted": "OpenBot остановился во время этого шага. Запустите его снова.",
  "error.workflow.agentMissing": "Выберите агента для этого шага.",
  "error.workflow.handoffFailed": "OpenBot не смог отправить этот шаг агенту.",
  "error.workflow.agentStepEnded": "Сообщение агенту было удалено до его ответа.",
  "error.workflow.agentStepStopped": "Агент остановился, не ответив на этот шаг. Запустите шаг снова.",
  "error.workflow.conditionUnclear": "Модель не ответила «да» или «нет».",
  "error.workflow.answerInvalid": "В ответе нет полей, которые нужны этому шагу: {fields}. Запустите шаг снова.",
  "error.workflow.answerSetup":
    "С полями ответа этого рабочего процесса здесь проблема: {fields}. Исправьте рабочий процесс и снова запустите шаг.",
  "error.workflow.answerSourceEnded":
    "У этих полей нет значения, потому что шаг, который их даёт, не завершился: {fields}. Сначала снова запустите тот шаг.",
  "error.workflow.runInputInvalid":
    "Входные данные запуска не подходят к полям ответа триггера: {fields}. Отправьте один объект JSON с этими полями.",
  "error.workflow.sourceNotDone":
    "Предыдущий шаг завершился с ошибкой или был остановлен при последнем запуске. Сначала снова запустите тот шаг.",
  "error.workflow.checkInvalid": "Проверка этого шага недействительна. Исправьте её и запустите шаг снова.",
  "error.workflow.modelFailed": "Модель не смогла ответить. Запустите шаг снова.",
  "error.workflow.modelTimedOut":
    "Модель не ответила вовремя. Выберите меньшее усилие или более быструю модель для этого шага и запустите его снова.",
  "error.workflow.modelToolUse":
    "Модель попыталась использовать инструмент, но этот шаг может отвечать только текстом. Запустите шаг снова или выберите для него другую модель.",
  "error.workflow.modelImageUnsupported":
    "Модель этого шага не умеет читать изображения. Выберите модель, которая умеет, или удалите связь с изображением.",
  "error.workflow.modelImageType":
    "Шаг модели читает только изображения PNG, JPEG, GIF и WebP. Подключите изображение одного из этих типов.",
  "error.workflow.modelUnavailable": "Модель этого шага недоступна. Выберите другую модель для этого шага.",
  "error.workflow.providerBusy": "Провайдер занят. Подождите несколько минут и запустите шаг снова.",
  "error.workflow.providerOffline":
    "OpenBot не смог связаться с провайдером. Проверьте подключение к интернету и запустите шаг снова.",
  "error.workflow.providerBilling":
    "На счёте нет средств, или тариф не включает эту модель. Проверьте тариф или выберите другую модель.",
  "error.workflow.modelRefused": "Провайдер не разрешает эту модель для этого аккаунта. Выберите другую модель.",
  "error.workflow.modelRefusedReason":
    'Выберите другую модель. Провайдер не разрешает эту модель для этого аккаунта: "{reason}"',
  "error.workflow.contentBlocked":
    "Провайдер заблокировал входные данные. Измените их или промпт и запустите шаг снова.",
  "error.workflow.inputTooLong":
    "Входные данные слишком длинные для этой модели. Сократите их или выберите другую модель.",
  "error.workflow.requestRefused": "Провайдер не принял этот шаг. Выберите другую модель.",
  "error.workflow.requestRefusedReason": 'Выберите другую модель. Провайдер не принял этот шаг: "{reason}"',
  "error.workflow.providerRefused": 'Выберите другую модель или запустите шаг снова. Ответ провайдера: "{reason}"',
  "error.workflow.modelBusy": "Выполняется другой запрос к модели. Скоро запустите шаг снова.",
  "error.workflow.mediaFailed": "Модели не удалось создать изображение или видео. Запустите шаг снова.",
  "error.workflow.mediaNotMade": "Модель не создала изображение или видео. Её ответ: {answer}",
  "error.workflow.pictureMissing": "Изображения больше нет на сервере. Отправьте его снова.",
  "error.workflow.pictureType": "Используйте изображение PNG, JPEG или WebP.",
  "error.workflow.assetType":
    "Используйте изображение PNG, JPEG или WebP, видео MP4 или MOV либо аудиофайл MP3, M4A, WAV, AAC, OGG или FLAC.",
  "error.workflow.mediaInputMissing": "Изображение из предыдущего шага недоступно. Запустите этот шаг снова.",
  "error.workflow.mediaEmptyRequest":
    "Напишите описание или запустите предыдущие шаги, чтобы пришёл текст или изображение.",
  "error.workflow.mediaInputNotImage": "Этот шаг принимает только изображения, не видео. Удалите связь от видео.",
  "error.workflow.mediaInputNotClip": "Этот вход принимает только видео и аудиофайлы. Удалите связь от файла.",
  "error.workflow.stepMissing": "Этого шага больше нет.",
  "error.workflow.nodeMissing": "Этого шага нет в рабочем процессе.",
  "error.workflow.runMissing": "Этого запуска больше нет.",
  "error.workflow.queuedMissing": "Это событие в очереди больше не существует.",
  "error.workflow.githubItemBusy":
    "Запуск для этой задачи или пул-реквеста ещё открыт. Это событие начнётся, когда тот запуск закончится.",
  "error.workflow.notRetryable": "Снова можно запустить только шаг, который завершился ошибкой или был остановлен.",
  "error.workflow.noDecision": "Этот шаг не ждет решения.",
  "error.workflow.outputPlaceMissing": "Выберите место в мессенджере для этого вывода.",
  "error.workflow.outputChannelMissing": "Выберите канал для этого вывода.",
  "error.workflow.outputChannelFailed": "OpenBot не смог опубликовать результат в канале. Запустите шаг снова.",
  "error.workflow.discordNoMessage":
    "Этот вывод действует на сообщение Discord, которое запустило выполнение. Запустите его упоминанием в Discord или выберите «Опубликовать в канале».",
  "error.workflow.slackNoMessage":
    "Этот вывод действует на сообщение Slack, которое запустило выполнение. Запустите его упоминанием в Slack или выберите «Опубликовать в канале».",
  "error.workflow.telegramNoMessage":
    "Этот вывод действует на сообщение Telegram, которое запустило выполнение. Запустите его упоминанием в Telegram или выберите «Опубликовать в чате».",
  "error.workflow.emailNoMessage":
    "Этот вывод отвечает на письмо, которое запустило выполнение. Запустите его новым письмом в этом ящике или выберите «Новое письмо».",
  "error.workflow.emailNoRecipient": "Добавьте адрес в поле «Кому».",
  "error.workflow.emailNoSubject": "Добавьте тему письма.",
  "error.workflow.emailMailboxGone": "Ящик этого вывода удалён. Выберите ящик снова.",
  "error.workflow.emailOff":
    "OpenBot сейчас не может подключиться к ящику. Проверьте ящик в разделе «Почта» и повторите попытку.",
  "error.workflow.emailRefused": "Почтовый сервер отклонил письмо. Проверьте адреса и размер письма.",
  "error.workflow.emailUncertain":
    "Письмо остановилось в пути. Возможно, оно отправлено. Проверьте папку «Отправленные», прежде чем пробовать снова.",
  "error.workflow.emailDisabled":
    "Почта на этом сервере выключена. Владелец или администратор может включить её в настройках сервера.",
  "error.workflow.outputConnectionOff":
    "Подключение мессенджера для этого вывода выключено или удалено. Выберите место снова.",
  "error.workflow.outputNotRunning": "Подключение мессенджера сейчас не работает. Повторите, когда оно заработает.",
  "error.workflow.outputRefused": "Место отклонило публикацию. Убедитесь, что OpenBot может публиковать там.",
  "error.workflow.outputUncertain":
    "Публикация остановилась на полпути. Часть её может уже быть в этом месте. Проверьте перед повтором.",
  "error.workflow.tooLarge":
    "Этот рабочий процесс слишком большой для сохранения. Удалите часть рисунков или длинных текстов и повторите попытку.",
  "error.workflow.tooLargeToSend":
    "Этот рабочий процесс слишком большой, чтобы отправить его на другой компьютер. Откройте его на компьютере, где работает сервер.",
  "error.workflow.webhookMissing":
    "Этот шаг не является триггером веб-хука. Сохраните рабочий процесс и повторите попытку.",
  "error.workflow.githubActionMissing": "Выберите, что этот вывод делает на GitHub.",
  "error.workflow.githubRepositoryMissing": "Выберите репозиторий для этого вывода.",
  "error.workflow.githubItemMissing":
    "У этого вывода нет задачи или пул-реквеста. Запустите процесс из события GitHub или укажите номер на его входе.",
  "error.workflow.githubItemOtherRepository":
    "Событие GitHub пришло из {eventRepository}, но для этого вывода задан {repository}. Выберите для него репозиторий «Как в триггере» или укажите номер на его входе.",
  "error.workflow.githubPullRequestOnly": "Это действие работает только с пул-реквестами.",
  "error.workflow.githubTextMissing": "У этого вывода нет текста для отправки. Подключите шаг, который его пишет.",
  "error.workflow.githubEventText":
    "Этот вывод не может отправить необработанное событие триггера. Поставьте агента между триггером и этим выводом.",
  "error.workflow.githubChoiceMissing": "Выберите метки или человека для этого вывода.",
  "error.workflow.githubChoseNothing": "Модель не выбрала ни одной метки или человека из этого репозитория.",
  "error.workflow.githubNotConnected": "Подключите GitHub на компьютере, на котором работает этот рабочий процесс.",
  "error.workflow.githubNoAccess":
    "OpenBot GitHub App не видит этот репозиторий или элемент. Откройте GitHub и дайте приложению доступ.",
  "error.workflow.githubNoWrite":
    "OpenBot GitHub App не может изменять этот репозиторий. Откройте GitHub и дайте приложению доступ.",
  "error.workflow.githubLocked": "Это обсуждение заблокировано на GitHub.",
  "error.workflow.githubRefused": "GitHub отклонил изменение: {detail}",
  "error.workflow.githubUnreachable": "OpenBot не удалось связаться с GitHub. Запустите шаг снова.",
  "error.workflow.githubUncertain":
    "Изменение остановилось на полпути. Оно может уже быть на GitHub. Проверьте там, прежде чем запускать шаг снова.",
  "error.workflow.githubNoEvent": "На GitHub нет задачи или пул-реквеста, на которых запускается этот триггер.",
  "error.workflow.sunraSignIn": "Войдите в Sunra в разделе «Приложения», чтобы использовать модели Sunra.",
  "error.workflow.sunraNoCredits":
    "На вашем аккаунте Sunra недостаточно кредитов. Пополните кредиты на sunra.ai/pricing и запустите шаг снова.",
  "error.workflow.sunraNeedsPlan":
    "Для этой модели Sunra нужен тариф Sunra. Выберите тариф на sunra.ai/pricing или другую модель.",
  "error.workflow.sunraTeamInputs":
    "Sunra принимает входные изображения только с личным аккаунтом. Выберите личный аккаунт в Sunra или удалите связи с изображениями.",
  "error.workflow.sunraFailed": "Sunra не удалось создать файл: {reason}",
  "error.workflow.sunraTimeout":
    "Sunra не завершила файл вовремя. Проверьте проект OpenBot на sunra.ai, прежде чем запускать шаг снова.",
  "error.workflow.higgsfieldSignIn":
    "Войдите в Higgsfield в разделе «Приложения», чтобы использовать модели Higgsfield.",
  "error.workflow.higgsfieldNoCredits":
    "На вашем аккаунте Higgsfield недостаточно кредитов. Пополните кредиты на higgsfield.ai/pricing и запустите шаг снова.",
  "error.workflow.higgsfieldNeedsPlan":
    "Для этой модели Higgsfield нужен тариф Higgsfield. Выберите тариф на higgsfield.ai/pricing или другую модель.",
  "error.workflow.higgsfieldBlocked":
    "Higgsfield не создал файл: его остановила проверка содержимого. Измените промпт или входные изображения и запустите шаг снова.",
  "error.workflow.higgsfieldFailed": "Higgsfield не смог создать файл: {reason}",
  "error.workflow.higgsfieldTimeout":
    "Higgsfield не успел создать файл вовремя. Проверьте историю на higgsfield.ai, прежде чем запускать шаг снова.",
} as const satisfies PartialTranslation<typeof source>;
