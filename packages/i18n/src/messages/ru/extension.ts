import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/extension";

export const messages = {
  "extension.signIn.unreachable":
    "OpenBot не может подключиться к {host} из этого браузера. Проверьте, что в настройках доступа к сайтам расширению разрешён доступ к {host} и что его не блокируют брандмауэр, VPN или политика компании. Затем повторите попытку.",
  "extension.signIn.accessOff": "Chrome блокирует OpenBot",
  "extension.signIn.accessOffDetail": "Доступ к {host} выключен.",
  "extension.signIn.allow": "Разрешить",
  "extension.signIn.cannotReach": "Нет связи с OpenBot",
  "extension.signIn.tipVpn": "Выключите VPN или прокси.",
  "extension.signIn.tipIt": "Попросите IT-отдел разрешить {host}.",
  "extension.signIn.tipFirewall": "Разрешите Chrome в брандмауэре.",
  "extension.signIn.connected": "Подключено к OpenBot",
  "extension.home.settings": "Настройки",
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
  "extension.signIn.appHint":
    "Запрос получают только приложения OpenBot с введённой почтой. В OpenBot проверьте почту в разделе Настройки → Профиль. Если запросы на вход там отложены, нажмите «Включить снова».",
} as const satisfies PartialTranslation<typeof source>;
