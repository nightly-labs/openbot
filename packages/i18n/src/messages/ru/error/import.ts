import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/import";

export const messages = {
  "error.import.manifestNotJson": "{manifest} — некорректный JSON.",
  "error.import.notAgentExport": "{manifest} — не экспорт агента OpenBot.",
  "error.import.newerExportSkill":
    "Этот экспорт создан более новым навыком экспорта. Обновите OpenBot и повторите попытку.",
  "error.import.noAgents": "В экспорте нет агентов.",
  "error.import.tooManyAgents": "В экспорте больше {limit} агентов.",
  "error.import.tooManyChannels": "В экспорте больше {limit} каналов.",
  "error.import.channelSkipped": "{name}: канал пропущен, потому что ни одного из его агентов нет в экспорте.",
  "error.import.membersLeftOut": "{name}: участники, которые не являются агентами этого экспорта, пропущены.",
  "error.import.leadNotMember": "{name}: ведущий не входит в участников, поэтому у канала нет ведущего.",
  "error.import.routineLimit": "{name}: импортированы только первые {limit} регулярных задач.",
  "error.import.routineInvalid":
    "{name}: регулярная задача «{routine}» пропущена, потому что её имя, текст или расписание некорректны.",
  "error.import.memoriesSkipped":
    "{name}: записей памяти пропущено — {skipped}, потому что они пусты или длиннее {limit} символов.",
  "error.import.memoryLimit": "{name}: импортированы только первые {limit} записей памяти.",
  "error.import.manifestMissing": "Экспорт должен содержать {manifest}.",
  "error.import.skillFolderMissing": "{name}: в папке навыка {skill} нет SKILL.md.",
  "error.import.avatarSkipped": "{name}: аватар пропущен, потому что это не PNG, JPEG или WebP размером до 512 КБ.",
  "error.import.exportClosed": "Экспорт больше не открыт. Выберите его снова.",
  "error.import.agentNotInExport": "В выборе указан агент, которого нет в экспорте.",
  "error.import.channelNotInExport": "В выборе указан канал, которого нет в экспорте.",
  "error.import.serverAgentLimit": "На одном сервере может быть не более {limit} агентов.",
  "error.import.exportChanged": "Экспорт изменился после проверки. Выберите его снова.",
  "error.import.noMembersImported": "Ни один из его агентов не импортирован.",
  "error.import.leadNotImported": "{name}: его ведущий не импортирован, поэтому ведущего нет.",
  "error.import.routineSkipped": "{name}: регулярная задача «{routine}» пропущена. {reason}",
  "error.import.fileRenamed": "{name}: {file} уже существует, поэтому эта копия сохранена как {saved}.",
  "error.import.fileSkipped": "{name}: файл {file} пропущен. {reason}",
  "error.import.chooseZip": "Выберите файл .zip.",
  "error.import.unsafeFile": "В экспорте есть небезопасный файл: {name}",
  "error.import.tooManyFiles": "В экспорте должно быть не более {limit} файлов.",
  "error.import.diskSpace":
    "{name}: файлам нужно {size} ГБ свободного места на диске, а свободно {free} ГБ. Освободите место и импортируйте агента снова.",
  "error.import.remoteExpandedTooLarge":
    "После распаковки экспорт должен занимать менее 500 МБ и содержать не более {limit} файлов.",
  "error.import.zipInvalid":
    "Выбранный файл — некорректный .zip. Если Grok Bot ещё сохраняет его, подождите и выберите файл снова.",
  "error.import.entryDamaged": "Файл в экспорте повреждён.",
  "error.import.foldersSkipped":
    "Файлы в папках .git и node_modules не импортируются: {number}. Инструмент может создать их снова.",
  "error.import.fullPathsSkipped": {
    one: "{count} файл пропущен, потому что его имя — полный путь на компьютере.",
    few: "{count} файла пропущены, потому что их имена — полные пути на компьютере.",
    many: "{count} файлов пропущены, потому что их имена — полные пути на компьютере.",
    other: "{count} файла пропущены, потому что их имена — полные пути на компьютере.",
  },
  "error.import.fullPathSkillsSkipped": {
    one: "{name}: {count} навык пропущен, потому что имя его папки — полный путь на компьютере.",
    few: "{name}: {count} навыка пропущены, потому что имена их папок — полные пути на компьютере.",
    many: "{name}: {count} навыков пропущены, потому что имена их папок — полные пути на компьютере.",
    other: "{name}: {count} навыка пропущены, потому что имена их папок — полные пути на компьютере.",
  },
  "error.import.onlyFullPaths":
    "Все имена файлов в экспорте — полные пути на компьютере, поэтому ничего нельзя импортировать. Создайте экспорт заново с помощью агента экспорта OpenBot.",
  "error.import.empty": "Экспорт пуст.",
  "error.import.remoteZipTooLarge":
    "Чтобы импортировать на подключённый сервер, экспорт должен быть файлом .zip размером до 100 МБ.",
  "error.import.hostBusy": "Сервер читает другие экспорты. Повторите попытку через несколько минут.",
  "error.import.uploadDiskSpace":
    "Для экспорта нужно {size} ГБ свободного места на сервере, а свободно {free} ГБ. Освободите место на сервере и выберите экспорт снова.",
  "error.import.remoteZipTooLargeOldHost":
    "Этот сервер принимает экспорт размером до 100 МБ. Обновите OpenBot на сервере, чтобы импортировать экспорт большего размера.",
  "error.import.skillKept":
    "{name}: на сервере уже есть навык «{skill}», поэтому агент использует его. Попросите администратора обновить его.",
  "error.import.skillRenamed":
    "{name}: имя навыка «{skill}» слишком похоже на имя другого навыка, поэтому он сохранён как «{renamed}».",
  "error.import.transferRemoteTooLarge":
    "Файл переноса для присоединённого сервера должен быть меньше 100 МБ. Выключите файлы рабочих пространств или экспортируйте меньше агентов.",
  "error.import.transferNotFile": "Это не файл переноса OpenBot.",
  "error.import.transferNewer": "Этот файл создан более новой версией OpenBot. Обновите OpenBot и повторите попытку.",
  "error.import.transferEmpty": "В файле нет ни агентов, ни настроек.",
  "error.import.transferTooLarge":
    "Файл переноса должен быть меньше 2 ГБ и содержать меньше 50 000 файлов. Выключите файлы рабочих пространств или экспортируйте меньше агентов.",
  "error.import.transferAgentInvalid": "Агент {number} в файле некорректен, поэтому он пропущен.",
  "error.import.transferSettingsInvalid": "Настройки приложения в файле некорректны, поэтому они не импортированы.",
  "error.import.transferModelMissing":
    "{name}: модель «{model}» здесь пока недоступна, поэтому агент использует модель по умолчанию. Выберите модель снова, когда её провайдер будет готов.",
  "error.import.transferSettingSkipped": "{name}: не импортировано. {reason}",
  "error.import.transferRunsSkipped": "{name}: история запусков регулярной задачи «{routine}» не импортирована.",
  "error.import.transferSharedSkillsSkipped": "Не удалось прочитать общие навыки, поэтому их нет в файле.",
  "error.import.transferSharedSkillsNotAdded": "Не удалось добавить на этот сервер общие навыки из файла.",
  "error.import.transferMemberPreferencesSkipped": {
    one: "Не удалось сохранить выбор {count} участника.",
    few: "Не удалось сохранить выбор {count} участников.",
    many: "Не удалось сохранить выбор {count} участников.",
    other: "Не удалось сохранить выбор {count} участника.",
  },
  "error.import.transferSharedSkillExists": "На этом сервере уже есть общий навык с таким названием и другими файлами.",
  "error.import.transferServerPreferencesSkipped": {
    one: "{count} параметр сервера в файле здесь недопустим, поэтому он не импортируется.",
    few: "{count} параметра сервера в файле здесь недопустимы, поэтому они не импортируются.",
    many: "{count} параметров сервера в файле здесь недопустимы, поэтому они не импортируются.",
    other: "{count} параметра сервера в файле здесь недопустимы, поэтому они не импортируются.",
  },
  "error.import.transferRoutineFlowSkipped": "Схема регулярной задачи не импортирована. {reason}",
  "error.import.transferCustomAgentCommand":
    "{name}: собственные агенты не импортируются, потому что они запускают команду. Проверьте команду «{command}» и снова добавьте агента в настройках.",
  "error.import.transferSkillLimit":
    "{name}: в файле только первые {limit} из {total} навыков, потому что у агента может быть не больше {limit} навыков.",
  "error.import.transferFilesGone": "Файлы ({number}) были удалены во время экспорта, поэтому их нет в файле.",
  "error.import.transferProviderKey": "{name}: снова введите API-ключ в настройках.",
  "error.import.transferAgentEnv": "{name}: снова введите значения {names} в настройках.",
  "error.import.transferMcpValues":
    "{name}: сервер MCP добавлен выключенным. Проверьте его команду, снова введите значения и полный адрес и включите его в разделе Каталог, Приложения.",
  "error.import.transferMcpSignIn":
    "{name}: приложение добавлено выключенным. Подключите его снова и включите в разделе Каталог, Приложения.",
  "error.import.transferValuesCleared":
    "{name}: значения, которые могут содержать секрет, удалены из аргументов или адреса. Снова введите их в настройках.",
  "error.import.transferSharedKept":
    "Файлы в общей папке ({number}) уже есть здесь, поэтому они оставлены без изменений.",
  "error.import.transferPartSkipped":
    "Некоторые части файла не удалось импортировать. Остальные части уже на этом сервере, поэтому не импортируйте файл повторно.",
} as const satisfies PartialTranslation<typeof source>;
