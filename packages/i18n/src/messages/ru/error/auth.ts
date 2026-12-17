import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/auth";

export const messages = {
  "error.auth.serviceUnavailable":
    "OpenBot не смог связаться с сервисом аккаунтов. Проверьте, что API запущен, и повторите попытку.",
  "error.auth.sessionTimeout":
    "OpenBot не ответил вовремя. Проверьте подключение к интернету, затем повторите попытку.",
  "error.auth.networkBlocked":
    "Брандмауэр или прокси в этой сети не дал OpenBot связаться с {host}. Попросите администратора сети разрешить {host} и повторите попытку.",
  "error.auth.signInFirst": "Для начала войдите в OpenBot.",
  "error.auth.signInRequired": "Нужно войти в аккаунт.",
  "error.auth.chatColorUnavailable": "Служба учётных записей пока не поддерживает цвета чата. Повторите попытку позже.",
  "error.auth.accountChangedDuringRegister":
    "Аккаунт, в который вы вошли, изменился во время регистрации этого сервера.",
  "error.auth.hostCredentialUnavailable": "Учётные данные удалённого хоста недоступны. Зарегистрируйте хост снова.",
  "error.auth.codeNotVerified": "Не удалось проверить код для входа.",
  "error.auth.serviceError": "Сервис аккаунтов вернул ошибку.",
  "error.auth.serviceUnreachable":
    "OpenBot не смог связаться со службой аккаунтов. Проверьте подключение и повторите попытку.",
  "error.auth.serviceTimeout": "Служба аккаунтов не ответила вовремя. Повторите попытку.",
  "error.auth.serviceStatus": "Служба аккаунтов вернула ошибку ({status}). Повторите попытку позже.",
  "error.auth.invalidHostedServer": "Сервис аккаунтов вернул недопустимый размещённый сервер.",
  "error.auth.invalidServerClaim": "Служба аккаунтов вернула некорректный код сервера.",
  "error.auth.invalidAccountDeletion": "Служба аккаунтов вернула некорректный статус удаления аккаунта.",
  "error.auth.codeNotSent": "OpenBot не смог отправить код для входа.",
  "error.auth.emailUndeliverable": "Письмо на этот адрес не доставлено. Проверьте адрес или используйте другую почту.",
  "error.auth.hostedServerSessionProtected":
    "Сеанс этого сервера нельзя отключить. Чтобы удалить сервер, откройте Платежи.",
  "error.auth.deliveryTimeout":
    "OpenBot не смог вовремя подтвердить доставку. Код всё ещё может прийти; проверьте доставку, прежде чем отправлять снова.",
  "error.auth.deliveryInterrupted":
    "Соединение прервалось до того, как OpenBot подтвердил доставку. Проверьте доставку, чтобы не отправлять ещё один код.",
  "error.auth.deliveryUnknown":
    "OpenBot не смог подтвердить, был ли отправлен код для входа. Проверьте доставку, прежде чем отправлять снова.",
} as const satisfies PartialTranslation<typeof source>;
