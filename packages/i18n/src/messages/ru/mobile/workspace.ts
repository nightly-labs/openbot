import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/mobile/workspace";

export const messages = {
  "mobile.workspace.status.notConnected": "Не подключено",
  "mobile.workspace.status.online": "Онлайн",
  "mobile.workspace.status.offline": "Офлайн",
  "mobile.workspace.status.error": "Сбой подключения",
  "mobile.workspace.status.reconnecting": "Повторное подключение",
  "mobile.workspace.status.unreachable": "Сервер недоступен",
  "mobile.workspace.status.unreachableHint": "Проверьте, что сервер включён и подключён к сети.",
  "mobile.workspace.status.attempt": "Попытка №{attempt} из {limit}",
  "mobile.workspace.status.attemptPrefix": "Попытка № ",
  "mobile.workspace.status.retryIn": "Новая попытка через {seconds} с",
  "mobile.workspace.status.savedCopy": "Сохранённая копия",
  "mobile.workspace.status.tryNow": "Повторить",
  "mobile.workspace.section.agents": "Агенты",
  "mobile.workspace.error.directoryUnavailable": "Каталог этого сервера недоступен.",
  "mobile.workspace.error.sectionsLoadFailed": "Не удалось загрузить папки. Повторите попытку.",
  "mobile.workspace.error.transportNotReady": "Мобильный канал связи не готов.",
  "mobile.workspace.error.sectionsUnsupported": "Этот хост не поддерживает изменение папок.",
  "mobile.workspace.error.sidebarOffline": "Подключитесь к серверу, чтобы изменить его папки.",
  "mobile.workspace.error.leaveOwnServer": "Выйти можно только из удалённых серверов, к которым вы присоединились.",
  "mobile.workspace.error.removeOwnedServerOnly": "Удалить этот сервер может только владелец.",
  "mobile.workspace.error.agentNotOnHost": "Этого агента нет на этом хосте.",
  "mobile.workspace.error.filesUnsupported":
    "Управление файлами на этом хосте не поддерживается. Обновите OpenBot на хосте.",
  "mobile.workspace.error.agentUnavailableOnHost": "На этом хосте агент недоступен.",
  "mobile.workspace.error.agentUnavailable": "Агент сейчас недоступен.",
  "mobile.workspace.error.formUnavailable": "Эта форма уже недоступна.",
  "mobile.workspace.error.approvalInactive":
    "Этот запрос больше не ждёт ответа. Другое устройство уже ответило, или задача остановилась.",
  "mobile.workspace.error.approvalOffline": "Подключитесь к серверу, чтобы ответить на этот запрос.",
  "mobile.workspace.alert.preferencesTitle": "Настройки чата сохранить не удалось",
  "mobile.workspace.alert.preferencesBody": "Прежние настройки сохранены. Попробуйте ещё раз.",
  "mobile.workspace.alert.updateRequiredTitle": "Требуется обновление",
  "mobile.workspace.alert.updateRequiredUnread":
    "Обновите этот настольный сервер, чтобы отмечать диалоги непрочитанными.",
  "mobile.workspace.alert.markUnreadTitle": "Не удалось отметить непрочитанным",
  "mobile.workspace.alert.markUnreadBody": "Подключитесь к серверу снова и повторите попытку.",
  "mobile.workspace.alert.markAllReadTitle": "Не удалось отметить все прочитанными",
  "mobile.workspace.alert.markAllReadBody":
    "Некоторые чаты остались непрочитанными. Переподключитесь к серверу и повторите попытку.",
  "mobile.workspace.alert.serverOrderTitle": "Порядок серверов сохранить не удалось",
  "mobile.workspace.alert.serverOrderBody": "Прежний порядок сохранён. Попробуйте ещё раз.",
  "mobile.workspace.error.connectFailed": "Подключиться к серверу не удалось.",
  "mobile.workspace.error.disconnectFailed": "Сервер отключился с ошибкой.",
  "mobile.workspace.error.queueEditRejected": "Хост не принял эту правку.",
} as const satisfies PartialTranslation<typeof source>;
