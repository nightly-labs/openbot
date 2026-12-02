import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/email";

export const messages = {
  "error.email.serverTooOld": "Этот сервер не поддерживает почту. Обновите OpenBot на компьютере, где он работает.",
  "error.email.tooLargeToSend": "Это письмо слишком большое, чтобы отправить его этому клиенту.",
  "error.email.auth": "Почтовый сервер не принимает это имя пользователя и пароль.",
  "error.email.appPassword":
    "Этому провайдеру нужен пароль приложения, а не обычный пароль. Создайте пароль приложения в настройках аккаунта и используйте его здесь.",
  "error.email.oauthOnly":
    "Этот провайдер принимает только собственный вход, а не пароль. OpenBot пока не может к нему подключиться.",
  "error.email.network":
    "OpenBot не может подключиться к почтовому серверу. Проверьте имя сервера, порт и подключение к интернету.",
  "error.email.tls":
    "Почтовый сервер не предоставил действительное защищённое подключение. Проверьте имя сервера и настройку защиты.",
  "error.email.timeout": "Почтовый сервер не ответил вовремя. Повторите попытку.",
  "error.email.server": "Почтовый сервер отклонил запрос. Повторите попытку позже.",
  "error.email.keywords": "Этот почтовый сервер не может хранить метки писем.",
  "error.email.duplicate": "Это уже существует.",
  "error.email.missing": "Этого больше нет. Загрузите почту заново.",
  "error.email.tooLarge": "Файлы слишком большие. Отправьте меньше файлов или файлы меньшего размера.",
  "error.email.secretStorage": "OpenBot не может сохранить пароль почты на этом компьютере.",
  "error.email.saveFailed": "OpenBot не может сохранить настройки почты на этом компьютере.",
  "error.email.noReply": "Модель не написала ответ. Попробуйте ещё раз.",
} as const satisfies PartialTranslation<typeof source>;
