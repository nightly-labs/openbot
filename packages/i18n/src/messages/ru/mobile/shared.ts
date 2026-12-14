import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/mobile/shared";

export const messages = {
  "mobile.shared.crop.choose": "Применить",
  "mobile.shared.crop.label": "Обрезка фото",
  "mobile.shared.crop.hint": "Перетаскивайте, чтобы сдвинуть фото. Сводите пальцы, чтобы изменить масштаб.",
  "mobile.shared.splash.loading": "Аккаунт загружается",
  "mobile.shared.photo.openFailed": "Не удалось открыть это фото. Повторите попытку.",
  "mobile.shared.photo.tooLarge": "OpenBot не смог уменьшить это фото до нужного размера. Выберите другое, попроще.",
  "mobile.shared.save.changes": "Сохранить правки",
  "mobile.shared.permission.openSettings": "Открыть Настройки",
  "mobile.shared.permission.notNow": "Не сейчас",
  "mobile.shared.permission.camera.title": "Доступ к камере выключен",
  "mobile.shared.permission.camera.body":
    "Включите камеру для OpenBot в Настройках, чтобы сканировать коды и делать фото.",
  "mobile.shared.permission.microphone.title": "Микрофон выключен",
  "mobile.shared.permission.microphone.body": "Включите микрофон для OpenBot в Настройках, чтобы диктовать и говорить.",
  "mobile.shared.permission.photos.title": "Доступ к фото выключен",
  "mobile.shared.permission.photos.body":
    "Включите доступ к фото для OpenBot в Настройках, чтобы сохранять и прикреплять фото.",
  "mobile.shared.permission.notifications.title": "Уведомления выключены",
  "mobile.shared.permission.notifications.body":
    "Включите уведомления для OpenBot в Настройках, чтобы получать ответы и запросы.",
  "mobile.shared.permission.location.title": "Доступ к геопозиции выключен",
  "mobile.shared.permission.location.body":
    "Включите доступ к геопозиции для OpenBot в Настройках, чтобы делиться местоположением.",
  "mobile.shared.unavailable.permissionTitle": "Недоступно для вашей роли",
  "mobile.shared.unavailable.permissionBody": "Обратитесь к владельцу или администратору этого сервера.",
  "mobile.shared.unavailable.updateTitle": "Этот сервер нужно обновить",
  "mobile.shared.unavailable.updateBody": "Обновите OpenBot на этом сервере, чтобы пользоваться этим на телефоне.",
  "mobile.shared.unavailable.offlineTitle": "Этот сервер не в сети",
  "mobile.shared.unavailable.offlineBody": "Это появится, когда сервер подключится.",
} as const satisfies PartialTranslation<typeof source>;
