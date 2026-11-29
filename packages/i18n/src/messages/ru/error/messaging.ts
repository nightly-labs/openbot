import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/messaging";

export const messages = {
  "error.messaging.notConnected": "Эта рабочая область Slack не подключена.",
  "error.messaging.unsupported": "Подключить Slack на этом компьютере нельзя.",
  "error.messaging.relayUnavailable":
    "OpenBot не может получать события Slack на этом компьютере. Войдите в аккаунт, дайте компьютеру имя и повторите попытку.",
  "error.messaging.discordNotConnected": "Сервер Discord ещё не подключён.",
  "error.messaging.discordUnsupported": "Подключить Discord на этом компьютере нельзя.",
  "error.messaging.discordRelayUnavailable":
    "OpenBot не может получать события Discord на этом компьютере. Войдите в аккаунт, дайте компьютеру имя и повторите попытку.",
  "error.messaging.discordRolesUnsupported": "OpenBot пока не может показать роли Discord. Повторите попытку позже.",
  "error.messaging.telegramNotConnected": "Этот чат Telegram не подключён.",
  "error.messaging.telegramUnsupported": "Этот компьютер не может подключиться к Telegram.",
  "error.messaging.telegramRelayUnavailable":
    "OpenBot не может связаться с Telegram на этом компьютере. Войдите в аккаунт, задайте компьютеру имя и повторите попытку.",
  "error.messaging.telegramRelayUnreachable":
    "OpenBot не может подключиться к своему сервису с этого компьютера. Проверьте подключение к интернету, VPN, прокси или брандмауэр и повторите попытку.",
  "error.messaging.telegramRelayCertificate":
    "OpenBot не может установить защищённое соединение со своим сервисом с этого компьютера. Причиной может быть защитная программа, которая проверяет HTTPS-трафик, или неверные дата и время на этом компьютере. Проверьте их и повторите попытку.",
  "error.messaging.telegramServiceUnavailable": "OpenBot сейчас не может подключить Telegram. Повторите попытку позже.",
  "error.messaging.whatsappNotConnected": "Этот номер WhatsApp не подключён.",
  "error.messaging.whatsappUnsupported": "Этот компьютер не может подключиться к WhatsApp.",
  "error.messaging.whatsappTooManySenders": "Номер WhatsApp может разрешить не более 200 контактов и групп.",
  "error.messaging.whatsappNumberNotFound":
    "У этого номера нет аккаунта WhatsApp. Введите его с кодом страны, например +44 7700 900123.",
  "error.messaging.whatsappSenderNotFound": "Этого контакта или группы больше нет в списке.",
  "error.messaging.whatsappRequestEnded":
    "Срок этого запроса истёк. Попросите человека написать снова, чтобы получить новый код.",
  "error.messaging.memoryLimit":
    "В подключённом рабочем пространстве может быть не более {limit} записей памяти. Сначала удалите одну.",
  "error.messaging.wechatNotConnected": "Этот бот WeChat не подключён.",
} as const satisfies PartialTranslation<typeof source>;
