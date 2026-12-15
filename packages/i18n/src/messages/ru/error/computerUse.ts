import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/computerUse";

export const messages = {
  "error.computerUse.noAppToDrag": "В этой сборке OpenBot нет приложения, которое можно перетащить.",
  "error.computerUse.helpWindowChanged": "Окно справки по разрешениям изменилось до начала перетаскивания.",
  "error.computerUse.noAppToShow": "В этой сборке OpenBot нет приложения, которое можно показать.",
  "error.computerUse.noDriver": "Драйвера управления компьютером на этом компьютере нет.",
  "error.computerUse.socketPathTooLong":
    "Путь к сокету управления компьютером содержит {length} символов, а эта система допускает {limit}.",
  "error.computerUse.socketDirectoryNotDirectory": "Путь {path} к сокету управления компьютером ведёт не в каталог.",
  "error.computerUse.socketDirectoryOtherOwner":
    "Каталог сокета управления компьютером {path} принадлежит другой учётной записи.",
  "error.computerUse.socketDirectoryShared":
    "Каталог сокета управления компьютером {path} доступен другим пользователям.",
  "error.computerUse.socketNotReady": "Подключение не принято за {seconds} с. {reason}",
  "error.computerUse.stoppedByUser":
    "Пользователь остановил управление компьютером для этого агента. Не используйте управление компьютером снова в этом ходе.",
  "error.computerUse.pressUnconfirmed":
    "{detail}. Приложение не подтвердило это нажатие, поэтому оно могло уже сработать. Прежде чем нажать снова, прочитайте окно и проверьте результат, например очередь печати.",
} as const satisfies PartialTranslation<typeof source>;
