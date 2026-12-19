import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/marketplace";

export const messages = {
  "error.marketplace.timezoneInvalid": "Местный часовой пояс недопустим.",
  "error.marketplace.installedAgentMissing": "Установленного агента уже нет.",
  "error.marketplace.differentListing": "Этот локальный агент установлен из другого агента маркетплейса.",
  "error.marketplace.marketplaceAvatarInvalid": "Аватар агента маркетплейса недопустим.",
  "error.marketplace.shareCardInvalid": "Карточка для публикации недопустима.",
  "error.marketplace.cannotPublish": "Опубликовать этого агента нельзя.",
  "error.marketplace.templateName": {
    one: "Имя агента должно содержать от 1 до {count} символа.",
    few: "Имя агента должно содержать от 1 до {count} символов.",
    many: "Имя агента должно содержать от 1 до {count} символов.",
    other: "Имя агента должно содержать от 1 до {count} символа.",
  },
  "error.marketplace.templateRole": {
    one: "В описании роли больше {count} символа. Сократите его.",
    few: "В описании роли больше {count} символов. Сократите его.",
    many: "В описании роли больше {count} символов. Сократите его.",
    other: "В описании роли больше {count} символа. Сократите его.",
  },
  "error.marketplace.templateNoInstructions": "Добавьте этому агенту инструкции, прежде чем публиковать его.",
  "error.marketplace.templateInstructions": {
    one: "В инструкциях больше {count} символа. Сократите их.",
    few: "В инструкциях больше {count} символов. Сократите их.",
    many: "В инструкциях больше {count} символов. Сократите их.",
    other: "В инструкциях больше {count} символа. Сократите их.",
  },
  "error.marketplace.templateAvatar": "Аватар этого агента недопустим. Выберите его снова в настройках агента.",
  "error.marketplace.templateSkills": {
    one: "Агент может опубликовать не больше {count} навыка. Уберите лишние.",
    few: "Агент может опубликовать не больше {count} навыков. Уберите лишние.",
    many: "Агент может опубликовать не больше {count} навыков. Уберите лишние.",
    other: "Агент может опубликовать не больше {count} навыка. Уберите лишние.",
  },
  "error.marketplace.templateLocalSkills": {
    one: "Агент может опубликовать не больше {count} локального навыка. Уберите лишние.",
    few: "Агент может опубликовать не больше {count} локальных навыков. Уберите лишние.",
    many: "Агент может опубликовать не больше {count} локальных навыков. Уберите лишние.",
    other: "Агент может опубликовать не больше {count} локального навыка. Уберите лишние.",
  },
  "error.marketplace.templateSkill": "Навык «{name}» нельзя опубликовать. Проверьте его название и SKILL.md.",
  "error.marketplace.templateRoutines": {
    one: "Агент может опубликовать не больше {count} регулярной задачи. Уберите лишние.",
    few: "Агент может опубликовать не больше {count} регулярных задач. Уберите лишние.",
    many: "Агент может опубликовать не больше {count} регулярных задач. Уберите лишние.",
    other: "Агент может опубликовать не больше {count} регулярной задачи. Уберите лишние.",
  },
  "error.marketplace.templateRoutine": {
    one: "У регулярной задачи «{name}» должно быть имя до {count} символа и инструкция.",
    few: "У регулярной задачи «{name}» должно быть имя до {count} символов и инструкция.",
    many: "У регулярной задачи «{name}» должно быть имя до {count} символов и инструкция.",
    other: "У регулярной задачи «{name}» должно быть имя до {count} символа и инструкция.",
  },
  "error.marketplace.templateRoutineNoName": "без названия",
  "error.marketplace.templateTooLarge":
    "Этот агент слишком велик для публикации. Сократите его инструкции, навыки или регулярные задачи.",
  "error.marketplace.linkInvalid": "Ссылка на агента недопустима.",
  "error.marketplace.changedSinceOpened":
    "Этот агент изменился после того, как вы его открыли. Откройте ссылку снова, чтобы посмотреть новую версию.",
  "error.marketplace.avatarInvalid": "Аватар агента недопустим.",
  "error.marketplace.secretInName": "Уберите секрет или адрес электронной почты из названия, прежде чем публиковать.",
  "error.marketplace.secretInTitle": "Удалите секрет или адрес электронной почты из должности, прежде чем публиковать.",
  "error.marketplace.secretInInstructions":
    "Уберите секрет или адрес электронной почты из инструкций, прежде чем публиковать.",
  "error.marketplace.secretInRoutine":
    "Уберите секрет или адрес электронной почты из регулярной задачи «{name}», прежде чем публиковать.",
  "error.marketplace.secretInSkill":
    "Уберите секрет или адрес электронной почты из навыка «{name}», прежде чем публиковать.",
  "error.marketplace.savedSecretInName":
    "Слово в имени совпадает с паролем или другим секретом, который хранит OpenBot, или содержит его. Измените это слово или этот секрет, затем опубликуйте снова.",
  "error.marketplace.savedSecretInTitle":
    "Слово в названии совпадает с паролем или другим секретом, который хранит OpenBot, или содержит его. Измените это слово или этот секрет, затем опубликуйте снова.",
  "error.marketplace.savedSecretInInstructions":
    "Слово в инструкциях совпадает с паролем или другим секретом, который хранит OpenBot, или содержит его. Измените это слово или этот секрет, затем опубликуйте снова.",
  "error.marketplace.savedSecretInRoutine":
    "Слово в регулярной задаче «{name}» совпадает с паролем или другим секретом, который хранит OpenBot, или содержит его. Измените это слово или этот секрет, затем опубликуйте снова.",
  "error.marketplace.savedSecretInSkill":
    "Слово в навыке «{name}» совпадает с паролем или другим секретом, который хранит OpenBot, или содержит его. Измените это слово или этот секрет, затем опубликуйте снова.",
  "error.marketplace.submissionInvalid": "Проверьте поля заявки и повторите попытку.",
  "error.marketplace.submissionPrivate": "Перед отправкой удалите секретные данные и адреса электронной почты.",
  "error.marketplace.submissionConflict": "Обновите список заявок перед следующим изменением.",
  "error.marketplace.submissionVersion": "Введите версию выше опубликованной.",
  "error.marketplace.listingLimit":
    "Можно отправить до 5 позиций каждого типа. Чтобы отправить новую версию, откройте существующую заявку.",
  "error.marketplace.submissionLimit": "Достигнут лимит заявок. Повторите попытку позже.",
  "error.marketplace.submissionUnavailable": "Сервис проверки недоступен. Повторите попытку позже.",
  "error.marketplace.catalogLoadFailed": "Не удалось загрузить маркетплейс. Повторите попытку.",
  "error.marketplace.templateUnreadable": "Не удалось прочитать этого общего агента. Возможно, владелец его удалил.",
} as const satisfies PartialTranslation<typeof source>;
