import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/extension";

export const messages = {
  "extension.home.settings": "Настройки",
  "extension.chat.queued": "В очереди",
  "extension.chat.sendNowFailed": "Сейчас не удалось отправить сообщение. Агент получит его, когда закончит.",
  "extension.browser.shareTabs": "Делиться вкладками браузера",
  "extension.browser.shareTabsDescription":
    "Разрешает агентам видеть заголовки открытых вкладок и адреса страниц без параметров запроса и спрашивать перед использованием вкладки.",
  "extension.signIn.withApp": "Отправить в мои приложения OpenBot",
  "extension.signIn.appDescription": "Мы отправим запрос на вход в OpenBot на вашем компьютере и телефоне.",
  "extension.signIn.email": "Эл. почта",
  "extension.signIn.approveTitle": "Подтвердите на устройстве",
  "extension.signIn.approveBody": "Откройте OpenBot на одном из своих устройств и выберите это число.",
  "extension.signIn.number": "Число {value}",
  "extension.signIn.deniedTitle": "Запрос отклонён",
  "extension.signIn.deniedBody": "Кто-то отклонил его в приложении OpenBot. Никто не вошёл.",
  "extension.signIn.blockedTitle": "Неверное число",
  "extension.signIn.blockedBody": "Кто-то выбрал другое число в приложении OpenBot. Никто не вошёл.",
  "extension.signIn.expiredTitle": "Срок запроса истёк",
  "extension.signIn.expiredBody": "Никто не ответил за 5 минут. Никто не вошёл.",
  "extension.signIn.rateLimited": "Слишком много запросов на вход. Повторите через {minutes} мин.",
} as const satisfies PartialTranslation<typeof source>;
