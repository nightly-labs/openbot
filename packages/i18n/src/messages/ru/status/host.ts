import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/host";

export const messages = {
  "status.host.sessionRecovery":
    "OpenBot не может прочитать сохранённый сеанс. Исходная связка ключей может быть заблокирована или отсутствовать. Восстановите доступ к ней и перезапустите сервер, прежде чем снова войти в аккаунт или сбросить хранилище.",
  "status.host.registered": "Этот OpenBot зарегистрирован, теперь к нему есть доступ через WebRTC.",
  "status.host.keyRotated": "Ключ сервера изменён. Связанные устройства остаются связанными.",
  "status.host.identityUpdated": "Идентификатор сервера изменён.",
  "status.host.starting": "Хост WebRTC запускается…",
  "status.host.ready": "Этот OpenBot готов к подключениям через WebRTC.",
  "status.host.readyEmailSubject": "Ваш сервер OpenBot готов",
  "status.host.readyEmailTitle": "Ваш сервер готов",
  "status.host.readyEmailInstructions":
    "Войдите в OpenBot с этим адресом электронной почты. Затем выберите {name} в списке серверов.",
  "status.host.readyEmailOpen": "Перейти в OpenBot",
  "status.host.readyEmailHelp": "Нужна помощь? Ответьте на это письмо.",
  "status.host.readyEmailFooter": "Вы получили это письмо, потому что заказали сервер с индивидуальной конфигурацией.",
  "status.host.signalLost": "Другие устройства сейчас не могут подключиться к этому OpenBot. Он подключается снова.",
  "status.host.stopping": "Перевод этого OpenBot в приватный режим…",
  "status.host.private": "Этот OpenBot закрыт для подключений.",
  "status.host.removed": "Этот OpenBot удалён из вашего аккаунта. Опубликуйте его снова, чтобы открыть доступ.",
} as const satisfies PartialTranslation<typeof source>;
