import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/attachment";

export const messages = {
  "attachment.openFile": "Открыть этот файл",
  "attachment.preview": "Просмотр: {name}",
  "attachment.notFound": "Файла нет на месте",
  "attachment.download": "Загрузить {name}",
  "attachment.downloadProgress": "{received} из {total}",
  "attachment.stopDownload": "Остановить скачивание {name}, {percent} %",
  "attachment.downloadFailed": "Не удалось скачать",
  "attachment.retryDownload": "Повторить скачивание {name}",
  "attachment.open": "Открыть «{name}»",
  "attachment.loadMedia": "Воспроизвести {name}",
  "attachment.showPicture": "Показать {name}",
  "attachment.previewUnavailable": "Просмотр недоступен.",
  "attachment.error.preview": "Не удалось показать предпросмотр «{name}». Повторите попытку.",
  "attachment.error.download": "Не удалось скачать вложения. Повторите попытку.",
  "attachment.error.open": "Не удалось открыть или сохранить это вложение. Повторите попытку.",
  "attachment.error.openFile": "Не удалось открыть этот файл. Повторите попытку.",
  "attachment.error.fileFallback": "Файл",
  "attachment.error.fileNotFound": "Файла «{name}» нет по этому пути. Возможно, его переместили или удалили.",
  "attachment.error.linkBesideOriginal":
    "Эта ссылка указана относительно исходного файла, а вложение не сохраняет его папку. Попросите агента отправить и связанный файл или откройте исходный файл из папки агента.",
  "attachment.error.previewFile": "Не удалось показать предпросмотр «{name}». Повторите попытку.",
} as const satisfies PartialTranslation<typeof source>;
