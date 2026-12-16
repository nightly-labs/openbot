import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/plugin";

export const messages = {
  "plugin.link.website": "Веб-сайт",
  "plugin.link.privacyPolicy": "Политика приватности",
  "plugin.link.terms": "Условия сервиса",
  "plugin.copyLink": "Скопировать ссылку",
  "plugin.askPrompt": "Спросите {name}: {prompt}",
  "plugin.section.skills": "Навыки",
  "plugin.section.information": "Сведения",
  "plugin.info.developer": "Разработчик",
  "plugin.info.category": "Категория",
  "plugin.info.version": "Версия",
  "plugin.uninstallDialog.title": "Отсоединить {name}?",
  "plugin.uninstallDialog.description":
    "Будет удалено всё, что {name} установил на этом компьютере. Остальное на этом хосте и у этого агента не изменится.",
  "plugin.uninstallDialog.confirm": "Отсоединить",
  "plugin.uninstallDialog.appsLabel": "Будут удалены приложения: {number}",
  "plugin.uninstallDialog.appsTitle": "Приложения, удаляемые с этого хоста",
  "plugin.uninstallDialog.appsNote":
    "Их инструменты перестанут быть доступны, а сохранённый OpenBot вход для них будет забыт.",
  "plugin.uninstallDialog.skillsLabel": "Будут удалены навыки: {number}",
  "plugin.uninstallDialog.skillsTitle": "Навыки, удаляемые у агента {agentName}",
} as const satisfies PartialTranslation<typeof source>;
