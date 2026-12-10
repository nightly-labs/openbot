import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/dialog";

export const messages = {
  "dialog.chooseSiteDirectory": "Укажите папку статического сайта",
  "dialog.chooseAgentFolder": "Выберите папку для агента {agent}",
  "dialog.chooseChannelFolder": "Выберите папку для канала {channel}",
  "dialog.chooseAgentExclusion": "Выберите папку, которую {agent} не должен изменять",
  "dialog.chooseSkill": "Укажите папку навыка или файл ZIP",
  "dialog.filter.skillPackages": "Пакеты с навыками",
  "dialog.filter.images": "Картинки",
  "dialog.filter.supportedFiles": "Допустимые файлы",
  "dialog.filter.attachment": "Вложение",
  "dialog.filter.zipArchive": "ZIP-архив",
  "dialog.filter.jsonDocument": "Файл JSON",
  "dialog.chooseAgentExport": "Укажите экспорт агента",
  "dialog.filter.agentExports": "Экспортированные агенты",
  "dialog.saveExportSkill": "Сохраните навык экспорта",
  "dialog.saveTransfer": "Сохранение файла переноса",
  "dialog.chooseTransfer": "Выбор файла переноса",
  "dialog.filter.transfer": "Файлы переноса OpenBot",
  "dialog.saveWorkflow": "Сохранить файл рабочего процесса",
  "dialog.filter.workflow": "Файлы рабочих процессов OpenBot",
  "dialog.chooseExternalLinkApp": "Выберите браузер",
  "dialog.filter.applications": "Приложения",
} as const satisfies PartialTranslation<typeof source>;
