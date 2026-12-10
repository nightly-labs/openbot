import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/mobile/share";

export const messages = {
  "mobile.share.signInTitle": "Войдите, чтобы поделиться",
  "mobile.share.signInDescription":
    "Отсканируйте QR-код в OpenBot на компьютере. После этого вы сможете выбрать агента или канал, который получит то, чем вы поделились.",
  "mobile.share.reading": "Чтение того, чем вы поделились…",
  "mobile.share.readFailedTitle": "Не удалось прочитать общий доступ",
  "mobile.share.readFailed": "OpenBot не удалось прочитать то, чем вы поделились. Поделитесь ещё раз.",
  "mobile.share.content": "Что отправить",
  "mobile.share.footer":
    "Чат откроется с этим содержимым в поле сообщения. Ничего не будет отправлено, пока вы не отправите это.",
  "mobile.share.sendFooter": "OpenBot отправит это, затем откроет чат.",
  "mobile.share.lastUsed": "Последний использованный",
  "mobile.share.noAgents": "Нет агентов и каналов",
  "mobile.share.chooseAgent": "Выберите чат",
  "mobile.share.action": "Поделиться: {name}",
  "mobile.share.extension.send": "Отправить",
  "mobile.share.extension.footer": "OpenBot сейчас отправит это. Приложение не откроется.",
  "mobile.share.extension.message": "Добавить сообщение",
  "mobile.share.extension.sending": "Отправка: {name}…",
  "mobile.share.extension.sent": "Отправлено: {name}",
  "mobile.share.extension.failed": "OpenBot не смог это отправить. Откройте приложение и отправьте оттуда.",
  "mobile.share.extension.unconfirmed": "Сервер не подтвердил сообщение. Проверьте чат, прежде чем отправлять снова.",
  "mobile.share.extension.openApp": "Открыть OpenBot",
} as const satisfies PartialTranslation<typeof source>;
