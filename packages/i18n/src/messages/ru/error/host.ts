import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/host";

export const messages = {
  "error.host.iceServersMissing": "Удалённый Signal не передал серверы ICE.",
  "error.host.keyRotationUnavailable": "Этот сервер не может сменить ключ без службы учётных записей.",
  "error.host.keyRotationRefused":
    "Служба учётных записей не приняла новый ключ сервера. Текущий ключ остаётся в работе.",
  "error.host.webRtcNotConfigured": "Сервис хоста WebRTC не настроен.",
  "error.host.runtimeNotInstalled": "Среда удалённого рабочего стола ещё не установлена.",
  "error.host.setupUnavailable": "Настроить разрешения сейчас нельзя.",
  "error.host.accountChangedDuringUpdate": "Аккаунт, в который вы вошли, изменился во время обновления этого сервера.",
  "error.host.nameBeforePublish": "Перед публикацией назовите этот OpenBot.",
  "error.host.memberNotFound": "Такого удалённого участника нет.",
  "error.host.publishBeforeInvite": "Перед созданием приглашения сделайте этот OpenBot публичным.",
  "error.host.teamAccessUnavailable": "Доступ вашей команды сейчас недоступен.",
  "error.host.ownerIdentityUnavailable": "Удостоверение владельца хоста недоступно.",
  "error.host.reserveAddressFailed": "Публичный адрес зарезервировать не удалось.",
  "error.host.publishFailed": "Этот OpenBot опубликовать не удалось.",
  "error.host.mobileConnectPublishFailed": "Этот OpenBot не удалось опубликовать для Mobile Connect.",
  "error.host.mobileConnectHostChanged": "Хост Mobile Connect изменился. Попробуйте ещё раз.",
  "error.host.mobileConnectHostMismatch": "В вашем аккаунте другой ключ для этого сервера. Повторите попытку.",
  "error.host.noServer": "На этом компьютере нет сервера, который можно было бы изменить.",
  "error.host.identityLocalOnly": "Имя и логотип сервера можно изменить только на компьютере, где он запущен.",
  "error.host.timezoneInvalid": "Этот часовой пояс неизвестен.",
  "error.host.signalHomeUnknown": "Этот сервер Signal недоступен.",
  "error.host.turnLimitInvalid": "Это ограничение потоков недопустимо.",
  "error.host.agentLimitInvalid": "Это ограничение числа агентов недопустимо.",
  "error.host.maintenanceInterrupted":
    "Обслуживание хоста прервалось. Прежде чем пробовать снова, проверьте приложение и сбросьте состояние хоста.",
  "error.host.updateFailed":
    "Не удалось обновить хост на этапе «{phase}». Проверьте владельца пакета, подпись, состояние тенантов и свободное место на диске, прежде чем сбрасывать состояние.",
  "error.host.tenantsNotIdle": "Тенанты не простаивали пять минут подряд в течение двух часов.",
  "error.host.tenantShutdownTimeout": "Время остановки тенантов истекло. Замена приложения не начиналась.",
  "error.host.tenantHealthMissing":
    "После перезапуска нет отчётов о состоянии тенантов или они показывают сбой. Проверьте сеансы тенантов, прежде чем обновлять снова.",
  "error.host.sharedInstructionsInvalid": "Этот текст недопустим или слишком длинный.",
  "error.host.personalityInvalid": "Этот стиль ответов неизвестен.",
} as const satisfies PartialTranslation<typeof source>;
