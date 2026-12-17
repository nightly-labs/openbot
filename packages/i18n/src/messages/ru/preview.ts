import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/preview";

export const messages = {
  "preview.panel.label": "Предпросмотр файла",
  "preview.panel.resize": "Изменить размер предпросмотра файла",
  "preview.panel.copy": "Копировать текст файла",
  "preview.panel.openExternally": "Открыть файл в другом приложении",
  "preview.panel.download": "Загрузить файл",
  "preview.panel.reveal": "Показать в Finder",
  "preview.panel.transfer.title": "Загрузка с сервера",
  "preview.panel.transfer.speed": "{size}/с",
  "preview.panel.transfer.timeLeft": "осталось {time}",
  "preview.panel.close": "Закрыть предпросмотр файла",
  "preview.panel.back": "Назад",
  "preview.panel.rawMarkdown": "Показать исходник Markdown",
  "preview.panel.rawHtml": "Показать исходник HTML",
  "preview.panel.wrapLines": "Переносить длинные строки",
  "preview.folder.empty": "В этой папке ничего нет.",
  "preview.folder.truncated": "Показаны только первые элементы: {limit}.",
  "preview.truncated": "Предпросмотр обрезан после {limit} символов.",
  "preview.unavailable": "Предпросмотр недоступен.",
  "preview.unsupported.title": "Предпросмотр недоступен",
  "preview.unsupported.description": "Файл этого типа можно открыть в приложении по умолчанию.",
  "preview.unsupported.openExternally": "Открыть в программе",
  "preview.tooLarge.title": "Файл слишком большой для просмотра",
  "preview.tooLarge.description": "Просмотр работает до 100 МБ. Этот файл можно открыть в программе по умолчанию.",
  "preview.tooLarge.pageDescription":
    "HTML-страницы показываются здесь до {megabytes} МБ. Откройте файл вне OpenBot, чтобы посмотреть его.",
  "preview.opening": "Открытие {name}…",
  "preview.spreadsheet.readFailed": "Эту таблицу прочитать не удалось.",
  "preview.spreadsheet.tooLarge":
    "Эта таблица слишком большая для просмотра. Откройте или скачайте файл, чтобы увидеть её целиком.",
  "preview.spreadsheet.truncated": "Предпросмотр ограничен первыми {rows} строками и {columns} столбцами.",
  "preview.document.readFailed": "Не удалось прочитать этот документ.",
  "preview.document.empty": "В этом документе нет текста для показа.",
  "preview.document.truncated": "Просмотр ограничен первой частью документа.",
} as const satisfies PartialTranslation<typeof source>;
