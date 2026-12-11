import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/billing";

export const messages = {
  "error.billing.lifecycleFailed": "Не удалось изменить тариф сервера. Обновите раздел «Оплата» и повторите попытку.",
  "error.billing.confirmMismatch": "Введите название сервера, чтобы удалить его.",
  "error.billing.restartBusy": "Сейчас сервер нельзя перезапустить. Повторите попытку через минуту.",
  "error.billing.restartUnavailable": "Этот сервер нельзя перезапустить отсюда. Обратитесь в поддержку.",
  "error.billing.planRequired": "Тариф этого сервера закончился. Продлите его, чтобы запустить сервер.",
  "error.billing.planSoldOut": "Этот тариф распродан. Выберите другой тариф.",
  "error.billing.storageUnavailable": "Это хранилище недоступно для этого сервера.",
  "error.billing.storagePaymentFailed": "Оплата хранилища не прошла. Обновите способ оплаты и попробуйте снова.",
  "error.billing.planChangeUnavailable": "Эта смена тарифа недоступна для этого сервера.",
  "error.billing.planPaymentFailed": "Оплата нового тарифа не прошла. Обновите способ оплаты и попробуйте снова.",
  "error.billing.planQuoteExpired": "Цена изменилась. Проверьте новую цену и попробуйте снова.",
  "error.billing.licenseExists": "У этого аккаунта уже есть лицензия. Вместо этого измените число пользователей.",
  "error.billing.licenseCurrency": "Лицензия должна использовать валюту ваших других планов.",
  "error.billing.planCurrency": "Новый план должен использовать валюту ваших других планов.",
  "error.billing.licenseUsersInUse":
    "В лицензии не может быть меньше пользователей, чем людей, которые сейчас ею пользуются.",
  "error.billing.licensePaymentFailed":
    "Оплата за добавленных пользователей не прошла. Обновите способ оплаты и попробуйте снова.",
  "error.billing.licensePaymentConfirmation":
    "Ваш банк должен подтвердить оплату за добавленных пользователей. Обновите OpenBot и попробуйте снова.",
  "error.billing.licenseUnavailable": "Лицензии сейчас недоступны.",
  "error.billing.googleAppsHostRequired": "Покупать вызовы приложений Google может только сервер OpenBot.",
  "error.billing.googleAppsRequestInvalid": "Запрос на вызовы приложений Google недействителен.",
  "error.billing.googleAppsMonthInvalid": "Вызовы приложений Google можно купить только на этот или прошлый месяц.",
  "error.billing.googleAppsBlockReleased":
    "Эта покупка вызовов приложений Google остановлена. Отправьте её снова с новым ID запроса.",
  "error.billing.mediaContentRefused":
    "Проверка безопасности модели отклонила запрос или изображения. Она часто отклоняет реальных людей, известных персонажей, бренды, насилие и контент для взрослых. Измените их и попробуйте снова. Кредиты не списаны.",
  "error.billing.licenseOneUser":
    "Эта лицензия рассчитана на 1 пользователя. Перейдите на Team, чтобы добавить пользователей.",
  "error.billing.licensePlanChange": "Эту лицензию нельзя перевести на этот тариф. Отмените её и купите новый тариф.",
  "error.billing.noLicense": "У этого аккаунта нет лицензии.",
  "error.billing.countryRequired":
    "Укажите страну для счёта перед оплатой. Обновите OpenBot, чтобы это сделать, и повторите попытку.",
  "error.billing.detailsInvalid": "Проверьте страну и номер НДС. Номер НДС должен относиться к выбранной стране.",
  "error.billing.vatIdInvalid":
    "Система НДС ЕС не знает этот номер НДС. Проверьте номер или продолжите без номера НДС.",
  "error.billing.vatUnavailable": "Оплата сейчас недоступна. Повторите попытку позже.",
  "error.billing.invalidRequest": "Некорректный запрос оплаты.",
  "error.billing.invalidResponse": "Некорректный ответ оплаты.",
  "error.billing.notStripePage": "Страница оплаты не принадлежит Stripe.",
  "error.billing.customServerOfferMissing": "У этого сервера нет тарифа для оплаты.",
  "error.billing.checkoutUnavailable": "Сейчас нельзя начать оплату. Повторите через минуту.",
} as const satisfies PartialTranslation<typeof source>;
