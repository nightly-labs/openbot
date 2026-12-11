import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/site";

export const messages = {
  "status.site.protectedTitle": "Защищённая страница",
  "status.site.passwordPrompt": "Для этой страницы нужен пароль.",
  "status.site.passwordLabel": "Пароль страницы",
  "status.site.open": "Открыть",
  "status.site.wrongPassword": "Неверный пароль.",
  "status.site.unsupported": "Этот браузер не может открыть эту страницу.",
  "status.site.showPassword": "Показать пароль",
  "status.site.hidePassword": "Скрыть пароль",
  "status.site.encryptedNote": "Эта страница зашифрована. Открыть её можно только паролем.",
  "status.site.publishDashboard": "Опубликовать последнюю версию «{title}» для всех, у кого есть ссылка?",
  "status.site.publishLockedDashboard": "Опубликовать последнюю версию «{title}» с паролем?",
  "status.site.stopDashboard": "Прекратить публикацию «{title}»?",
  "status.site.deleteDashboard": "Удалить «{title}» для всех участников? Это действие нельзя отменить.",
} as const satisfies PartialTranslation<typeof source>;
