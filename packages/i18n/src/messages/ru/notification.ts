import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/notification";

export const messages = {
  "notification.needsInput": "Требуется ваш ответ.",
  "notification.needsApproval": "Нужно ваше одобрение.",
  "notification.needsBrowserStep": "Нужно, чтобы вы завершили шаг в браузере.",
  "notification.waitsForSignIn": "Ждёт входа в {provider}.",
  "notification.needsApprovalFor": "Нужно ваше подтверждение: {action}",
  "notification.finished": "Работа закончена.",
  "notification.workflowApproval": "Шаг ждет вашего одобрения.",
  "notification.workflowOutput": "У рабочего процесса есть новый результат.",
  "notification.failed": "Остановлено с ошибкой.",
  "notification.subagentFailed": "Субагент остановлен из-за ошибки.",
  "notification.subagentFailedFor": "Субагент остановлен из-за ошибки: {task}",
  "notification.channelTitle": "{agent} в канале {channel}",
  "notification.channelMessage": "Новое сообщение.",
  "notification.usageLimit.title": "Лимит аккаунта {provider} исчерпан",
  "notification.usageLimit.body": {
    one: "{count} агент ждёт. OpenBot повторит попытку позже.",
    few: "{count} агента ждут. OpenBot повторит попытку позже.",
    many: "{count} агентов ждут. OpenBot повторит попытку позже.",
    other: "{count} агента ждут. OpenBot повторит попытку позже.",
  },
  "notification.usageLimit.bodyResets": {
    one: "{count} агент ждёт. Лимит обновится: {reset}.",
    few: "{count} агента ждут. Лимит обновится: {reset}.",
    many: "{count} агентов ждут. Лимит обновится: {reset}.",
    other: "{count} агента ждут. Лимит обновится: {reset}.",
  },
  "notification.machineAlert.disk": "{server}: диск заполнен на {percent}",
  "notification.machineAlert.memory": "{server}: память занята на {percent}",
  "notification.machineAlert.cpu": "{server}: CPU загружен на {percent}",
  "notification.machineAlert.body": "Превышен порог оповещения {level}. См. «Настройки сервера» → «Хранилище».",
  "notification.test": "Уведомления работают исправно.",
  "notification.welcome": "Здесь OpenBot сообщит, когда вы понадобитесь агенту.",
  "notification.toast.region": "Уведомления",
  "notification.toast.close": "Скрыть уведомление",
} as const satisfies PartialTranslation<typeof source>;
