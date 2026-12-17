import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/messaging";

export const messages = {
  "status.messaging.working": "Работаю…",
  "status.messaging.queued": "Ожидание: предыдущий запрос ещё выполняется. Ответ придёт сюда.",
  "status.messaging.busy": "В очереди слишком много запросов. Повторите попытку позже.",
  "status.messaging.requestRefused":
    "Сообщение от {name} не дошло до агента: в очереди было слишком много запросов. Отправьте его снова, когда агент освободится.",
  "status.messaging.failed": "OpenBot не смог выполнить этот запрос. Подробности есть на хосте OpenBot.",
  "status.messaging.stalled":
    "Агент долго не продвигался, поэтому OpenBot завершил этот запрос. Отправьте сообщение ещё раз.",
  "status.messaging.noAnswer": "OpenBot закончил без письменного ответа.",
  "status.messaging.answerNotPosted":
    "Агент закончил, но OpenBot не смог подтвердить, что ответ опубликован здесь. Если вы его не видите, отправьте сообщение ещё раз.",
  "status.messaging.answerNotConfirmed":
    "OpenBot не смог подтвердить, что этот ответ опубликован, поэтому человек мог его не получить.",
  "status.messaging.noAgent": "Пока нет агента, который мог бы здесь ответить. Добавьте Оркестратора Slack в OpenBot.",
  "status.messaging.delegated": "Над этим работает один из агентов. Ответ придёт сюда.",
  "status.messaging.delegatedBehindOtherWork":
    "Один из агентов возьмётся за это, когда закончит текущую работу. Ответ придёт сюда.",
  "status.messaging.delegatedTo": "Агент {agent} работает над этим. Ответ придёт сюда.",
  "status.messaging.delegatedToBusy":
    "Агент {agent} возьмётся за это, когда закончит текущую работу. Ответ придёт сюда.",
  "status.messaging.stopped": "Работа остановлена.",
  "status.messaging.stop": "Стоп",
  "status.messaging.approvalTitle": "OpenBot просит подтверждения, чтобы продолжить.",
  "status.messaging.approvalTitleTeammate": "Агент {agent} просит подтверждения, чтобы продолжить.",
  "status.messaging.approvalCommand": "Запустить команду",
  "status.messaging.approvalFileChange": "Править файлы",
  "status.messaging.approvalPermissions": "Получить больше разрешений",
  "status.messaging.approve": "Разрешить",
  "status.messaging.deny": "Запретить",
  "status.messaging.approvedBy": "Разрешил(а): {user}.",
  "status.messaging.deniedBy": "Отклонил(а): {user}.",
  "status.messaging.answeredOnHost": "Ответ дан на хосте OpenBot.",
  "status.messaging.requestInactive": "Этот запрос уже неактуален.",
  "status.messaging.onlyRequester": "Это может сделать только {user}. Ответить может и хост OpenBot.",
  "status.messaging.hostOnly": "Ответить на этот запрос может только хост OpenBot.",
  "status.messaging.filesSkipped": "Часть файлов не отправлена: {names}.",
  "status.messaging.orchestratorName": "Slack-оркестратор",
  "status.messaging.orchestratorTitle": "Отвечает в Slack и спрашивает команду",
  "status.messaging.discordNoAgent":
    "Пока нет агента, который мог бы здесь ответить. Добавьте оркестратор Discord в OpenBot.",
  "status.messaging.discordOrchestratorName": "Discord-оркестратор",
  "status.messaging.discordOrchestratorTitle": "Отвечает в Discord и спрашивает команду",
  "status.messaging.integrationsSection": "Интеграции",
  "status.messaging.signInReceived": "OpenBot получил подтверждение установки Slack. Эту вкладку можно закрыть.",
  "status.messaging.signInUnknown": "OpenBot не начинал эту установку Slack. Начните её снова в OpenBot.",
  "status.messaging.telegramNoAgent":
    "Пока нет агента, который мог бы здесь ответить. В OpenBot откройте Маркетплейс > Приложения > Telegram и нажмите «Добавить агента».",
  "status.messaging.telegramLinked":
    "OpenBot подключён к этому чату. Упомяните {bot} или ответьте на сообщение OpenBot, чтобы обратиться к агентам.",
  "status.messaging.telegramNotLinked":
    "OpenBot не подключён к этому чату. Чтобы подключить его, откройте приложение OpenBot, перейдите в Каталог → Приложения → Telegram и выберите «Добавить в группу» или «Открыть личный чат».",
  "status.messaging.telegramLinkTaken":
    "К этому чату подключён другой аккаунт OpenBot. Чтобы подключить его к вашему OpenBot, сначала отключите его в другом аккаунте: Каталог → Приложения → Telegram → «Отключить».",
  "status.messaging.telegramLinkLimit":
    "На этом сервере OpenBot уже максимальное число чатов Telegram. Чтобы подключить этот чат, отключите другой чат в OpenBot: Каталог → Приложения → Telegram.",
  "status.messaging.telegramLinkExpired":
    "Срок действия этой ссылки истёк, или она уже использована. В OpenBot перейдите в Каталог → Приложения → Telegram и снова выберите «Открыть личный чат» или «Добавить в группу».",
  "status.messaging.telegramLinkFailed":
    "OpenBot не удалось подключить этот чат. Подождите несколько минут. Затем в OpenBot перейдите в Каталог → Приложения → Telegram и снова выберите «Добавить в группу» или «Открыть личный чат».",
  "status.messaging.telegramLinkRefusedGroup":
    "OpenBot не удалось подключить эту группу. Возможные причины: срок действия ссылки истёк, на сервере OpenBot уже максимальное число чатов, или к этой группе подключён другой аккаунт OpenBot. В OpenBot перейдите в Каталог → Приложения → Telegram и снова выберите «Добавить в группу».",
  "status.messaging.telegramOrchestratorName": "Оркестратор Telegram",
  "status.messaging.telegramOrchestratorTitle": "Отвечает в Telegram и обращается к команде",
  "status.messaging.whatsappNoAgent":
    "Пока нет агента, который мог бы здесь ответить. Добавьте Оркестратора WhatsApp в OpenBot.",
  "status.messaging.whatsappApprovalMenu": "Ответьте 1, чтобы одобрить, или 2, чтобы отклонить.",
  "status.messaging.whatsappStopMenu": "Ответьте «stop», чтобы остановить.",
  "status.messaging.whatsappPairingCode":
    "Этот номер отвечает только людям, которым разрешил владелец. Передайте владельцу этот код: {code}",
  "status.messaging.whatsappPairingApproved": "Теперь вы можете отправлять запросы на этот номер.",
  "status.messaging.whatsappOwnChat": "Сообщение себе",
  "status.messaging.whatsappWelcomeOwn":
    "👋 *OpenBot подключён*\n\nПишите сюда, чтобы обратиться к своим агентам. WhatsApp Orchestrator отвечает сам или передаёт работу нужному агенту.\n\nОтправьте *stop*, чтобы остановить запрос.",
  "status.messaging.whatsappWelcomeDedicated":
    "👋 *OpenBot подключён*\n\nЛюди, которым вы разрешите в OpenBot, теперь могут писать на этот номер. Новый человек получит код: одобрите его в OpenBot в разделе «Запросы».\n\nОтправьте *stop*, чтобы остановить запрос.",
  "status.messaging.whatsappOtherOpenBot":
    "К этому номеру WhatsApp привязан ещё один OpenBot, поэтому вы можете получать два ответа. Чтобы это исправить, откройте «Связанные устройства» в WhatsApp на телефоне и выйдите из OpenBot, которым вы не пользуетесь.",
  "status.messaging.whatsappPaused":
    "OpenBot перестал отвечать здесь на 10 минут: за короткое время пришло слишком много сообщений. Если к этому номеру привязан ещё один OpenBot, откройте «Связанные устройства» в WhatsApp на телефоне и выйдите из OpenBot, которым вы не пользуетесь.",
  "status.messaging.whatsappNotDelivered": "WhatsApp не принял этот ответ, поэтому человек его не получил.",
  "status.messaging.whatsappPartlyDelivered":
    "WhatsApp принял этот ответ не полностью, поэтому человек получил только его часть.",
  "status.messaging.whatsappOrchestratorName": "Оркестратор WhatsApp",
  "status.messaging.whatsappOrchestratorTitle": "Отвечает в WhatsApp и обращается к команде",
} as const satisfies PartialTranslation<typeof source>;
