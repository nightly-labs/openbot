import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/host";

export const messages = {
  "status.host.registered": "Этот OpenBot зарегистрирован, теперь к нему есть доступ через WebRTC.",
  "status.host.keyRotated": "Ключ сервера изменён. Связанные устройства остаются связанными.",
  "status.host.identityUpdated": "Идентификатор сервера изменён.",
  "status.host.starting": "Хост WebRTC запускается…",
  "status.host.ready": "Этот OpenBot готов к подключениям через WebRTC.",
  "status.host.signalLost": "Другие устройства сейчас не могут подключиться к этому OpenBot. Он подключается снова.",
  "status.host.stopping": "Перевод этого OpenBot в приватный режим…",
  "status.host.private": "Этот OpenBot закрыт для подключений.",
  "status.host.removed": "Этот OpenBot удалён из вашего аккаунта. Опубликуйте его снова, чтобы открыть доступ.",
} as const satisfies PartialTranslation<typeof source>;
