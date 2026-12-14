import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/remote";

export const messages = {
  "status.remote.setupMacOnly": "Настройка разрешений доступна только в macOS.",
  "status.remote.setupInstallHost":
    "Сначала установите компонент хоста для удалённого рабочего стола, затем проверьте ещё раз.",
  "status.remote.setupUpdateRuntime":
    "Обновите среду выполнения удалённого рабочего стола, чтобы проверить разрешения macOS.",
  "status.remote.setupCheckFailed":
    "Sunshine не смог завершить проверку разрешений. Проверьте сеанс хоста и повторите попытку.",
  "status.remote.setupServiceFailed":
    "Не удалось запустить службу удалённого рабочего стола. Убедитесь, что у этого пользователя macOS есть активный графический сеанс.",
  "status.remote.connectingSunshine": "Устанавливается соединение через Sunshine…",
  "status.remote.switchingMonitor": "Общий монитор переключается…",
  "status.remote.controlConnected": "Удалённое управление включено.",
  "status.remote.controlFailed": "Сбой удалённого управления.",
  "status.remote.stagePreferences": "Загрузка локальных настроек чатов: {reason}",
  "status.remote.stageConnection": "Подключение к рабочему столу: {reason}",
  "status.remote.stageCompatibility": "Проверка совместимости рабочего стола: {reason}",
  "status.remote.stageAgents": "Агенты загружаются: {reason}",
  "status.remote.stageReads": "Статус прочтения загружается: {reason}",
  "status.remote.suspendedDetail": "Перед подключением обновите OpenBot Mobile или приложение на компьютере.\n{detail}",
  "status.remote.cooldownDetail":
    "Не удалось подключиться после стольких попыток: {limit}. Повтор через {minutes}:{seconds}.\n{detail}",
  "status.remote.cooldown":
    "Не удалось подключиться после стольких попыток: {limit}. Повтор через {minutes}:{seconds}.",
  "status.remote.connectionLostDetail": {
    one: "Соединение разорвано. Повторная попытка через {count} с.\n{detail}",
    few: "Соединение разорвано. Повторная попытка через {count} с.\n{detail}",
    many: "Соединение разорвано. Повторная попытка через {count} с.\n{detail}",
    other: "Соединение разорвано. Повторная попытка через {count} с.\n{detail}",
  },
  "status.remote.connectionLost": {
    one: "Соединение разорвано. Повторная попытка через {count} с.",
    few: "Соединение разорвано. Повторная попытка через {count} с.",
    many: "Соединение разорвано. Повторная попытка через {count} с.",
    other: "Соединение разорвано. Повторная попытка через {count} с.",
  },
  "status.remote.attemptFailedDetail": {
    one: "Не удалось подключиться. Повтор через {count} с.\n{detail}",
    few: "Не удалось подключиться. Повтор через {count} с.\n{detail}",
    many: "Не удалось подключиться. Повтор через {count} с.\n{detail}",
    other: "Не удалось подключиться. Повтор через {count} с.\n{detail}",
  },
  "status.remote.attemptFailed": {
    one: "Не удалось подключиться. Повтор через {count} с.",
    few: "Не удалось подключиться. Повтор через {count} с.",
    many: "Не удалось подключиться. Повтор через {count} с.",
    other: "Не удалось подключиться. Повтор через {count} с.",
  },
  "status.remote.reconnectingDetail": {
    one: "Переподключение {attempt}/{count}\n{detail}",
    few: "Переподключение {attempt}/{count}\n{detail}",
    many: "Переподключение {attempt}/{count}\n{detail}",
    other: "Переподключение {attempt}/{count}\n{detail}",
  },
  "status.remote.reconnecting": {
    one: "Переподключение {attempt}/{count}",
    few: "Переподключение {attempt}/{count}",
    many: "Переподключение {attempt}/{count}",
    other: "Переподключение {attempt}/{count}",
  },
  "status.remote.messageCut":
    "[{size} МБ этого сообщения не показаны на этом устройстве. Откройте его на компьютере, где работает сервер, чтобы прочитать полностью.]",
} as const satisfies PartialTranslation<typeof source>;
