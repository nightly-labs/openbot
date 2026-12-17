import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/startup";

export const messages = {
  "startup.failedTitle": "Не удалось запустить OpenBot",
  "startup.failedBody":
    "{message}\n\nВаши локальные данные не сброшены и не перезаписаны. Шаги восстановления описаны в руководстве по устранению неполадок.",
  "startup.damagedDataBody":
    "Данные OpenBot на этом компьютере повреждены, и OpenBot не может их открыть. Ваши локальные данные не были сброшены или перезаписаны.\n\nНе удаляйте папку данных OpenBot. Сделайте её копию, прежде чем пробовать снова. Если OpenBot не откроется после нескольких попыток, он покажет окно восстановления. Там можно экспортировать диагностику и отправить файл вместе с отчётом.",
  "startup.archiveChangedTitle": "Файлы OpenBot изменены",
  "startup.archiveChangedBody":
    "Другая программа изменила файл OpenBot app.asar. Сейчас OpenBot работает, но после выхода он больше не запустится.\n\nЧтобы исправить это, установите OpenBot заново. Ваши локальные данные сохранятся.",
  "startup.archiveChangedDownload": "Скачать OpenBot",
  "startup.filesDamagedBody":
    "Некоторые файлы OpenBot повреждены или отсутствуют.\n\nЧтобы исправить это, установите OpenBot заново. Ваши локальные данные сохранятся.",
  "startup.newerDataUpdatingTitle": "Обновление OpenBot",
  "startup.newerDataUpdatingBody":
    "Более новая версия OpenBot сохранила ваши данные. OpenBot устанавливает последнюю версию и затем откроется снова.\n\nВаши локальные данные не были сброшены или перезаписаны.",
  "startup.newerDataTitle": "Установите последнюю версию OpenBot",
  "startup.newerDataBody":
    "Более новая версия OpenBot сохранила ваши данные, и эта версия ({version}) не может их открыть. Установите последнюю версию, чтобы открыть данные.\n\nВаши локальные данные не были сброшены или перезаписаны.",
  "startup.newerDataDownload": "Скачать OpenBot",
  "startup.newerDataGuide": "Открыть руководство",
  "startup.newerDataQuit": "Выйти",
  "startup.newerDataLoopTitle": "Последняя версия OpenBot не открылась",
  "startup.newerDataLoopBody":
    "Более новая версия OpenBot сохранила ваши данные, и эта версия ({version}) не может их открыть. OpenBot {loopVersion} несколько раз подряд останавливался до открытия, поэтому он не будет установлен снова.\n\nУстановите версию новее {loopVersion}, когда она появится. Чтобы получить помощь, откройте руководство.\n\nВаши локальные данные не были сброшены или перезаписаны.",
  "startup.newerDataReleases": "Показать версии",
  "startup.windowBlockedTitle": "OpenBot не смог открыть окно",
  "startup.windowBlockedBody":
    "Вероятно, защитная программа на этом компьютере остановила окно OpenBot. Установите последнюю версию OpenBot и запустите его снова. Если OpenBot всё ещё не открывается, добавьте OpenBot.exe в доверенные программы в защитной программе. У интеллектуального управления приложениями в «Безопасности Windows» нет такой настройки.\n\nВаши локальные данные не были сброшены или перезаписаны.",
  "startup.windowBlockedUpdatingBody":
    "Вероятно, защитная программа на этом компьютере остановила окно OpenBot. OpenBot устанавливает последнюю версию и затем откроется снова.\n\nВаши локальные данные не были сброшены или перезаписаны.",
  "startup.recoveryWindowTitle": "Восстановление OpenBot",
  "startup.recoveryTitle": "OpenBot не открылся",
  "startup.recoveryBody": {
    one: "OpenBot {version} остановился до открытия {count} раз подряд. Ваши локальные данные не сброшены и не перезаписаны.",
    few: "OpenBot {version} остановился до открытия {count} раза подряд. Ваши локальные данные не сброшены и не перезаписаны.",
    many: "OpenBot {version} остановился до открытия {count} раз подряд. Ваши локальные данные не сброшены и не перезаписаны.",
    other:
      "OpenBot {version} остановился до открытия {count} раза подряд. Ваши локальные данные не сброшены и не перезаписаны.",
  },
  "startup.recoveryHint":
    "Попробуйте снова или установите последнюю версию, которая открывалась. Чтобы получить помощь, экспортируйте диагностику и отправьте файл вместе с отчётом.",
  "startup.recoveryHintLatest":
    "OpenBot не нашёл более раннюю версию, которая может открыть ваши данные. Попробуйте снова или установите последнюю версию. Чтобы получить помощь, экспортируйте диагностику и отправьте файл вместе с отчётом.",
  "startup.recoveryHintDamagedData":
    "Данные OpenBot на этом компьютере повреждены. Другая версия OpenBot тоже не сможет их открыть. Не удаляйте папку данных: откройте её и сделайте копию. Затем экспортируйте диагностику и отправьте файл вместе с отчётом.",
  "startup.recoveryRetry": "Повторить",
  "startup.recoveryPreviousVersion": "Скачать прошлую версию",
  "startup.recoveryLatestVersion": "Скачать последнюю версию",
  "startup.recoveryExportDiagnostics": "Экспорт диагностики",
  "startup.recoveryOpenDataFolder": "Открыть папку данных",
  "startup.recoveryQuit": "Выйти",
  "startup.recoveryDiagnosticsSaved": "Файл диагностики сохранён.",
  "startup.recoveryActionFailed": "OpenBot не удалось выполнить это действие.",
  "startup.databaseCheckTitle": "Проверка базы данных",
  "startup.databaseCheckBody":
    "OpenBot проверяет ваши данные перед запуском. Для большой базы данных это может занять несколько минут.",
} as const satisfies PartialTranslation<typeof source>;
