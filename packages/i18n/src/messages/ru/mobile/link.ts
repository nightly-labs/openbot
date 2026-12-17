import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/mobile/link";

export const messages = {
  "mobile.link.connectFailed": "OpenBot не смог подключиться. Попробуйте ещё раз.",
  "mobile.link.invite.signInTitle": "Войдите, чтобы присоединиться к этому серверу",
  "mobile.link.invite.signInDescription":
    "Отсканируйте QR-код в OpenBot на компьютере. После этого можно посмотреть приглашение.",
  "mobile.link.invite.cancel": "Отклонить приглашение",
  "mobile.link.pairing.title": "Подключение этого телефона",
  "mobile.link.pairing.alreadySignedIn":
    "Вы уже вошли в аккаунт. Выйдите в настройках, прежде чем подключать другой аккаунт.",
  "mobile.link.pairing.description":
    "Продолжайте, только если вы сами запросили ссылку Mobile Connect на своём компьютере.",
  "mobile.link.pairing.accountService":
    "Эта ссылка подключает к сервису аккаунтов {origin}, а не к сервису аккаунтов OpenBot.",
  "mobile.link.pairing.connect": "Подключиться",
  "mobile.link.plugin.title": "Страница плагина",
  "mobile.link.plugin.description": "Посмотрите этот плагин на сайте OpenBot.",
  "mobile.link.plugin.openFailed": "Страница плагина не открылась.",
  "mobile.link.plugin.view": "Посмотреть плагин",
  "mobile.link.email.title": "Откройте это письмо на компьютере",
  "mobile.link.email.description":
    "Страница почты есть в OpenBot на компьютере. Письмо также можно открыть в браузере.",
  "mobile.link.email.browser": "Открыть в браузере",
  "mobile.link.email.openFailed": "Не удалось открыть письмо в браузере.",
  "mobile.link.unavailable.title": "Ссылка не работает",
  "mobile.link.unavailable.description":
    "Эта ссылка недействительна, больше недоступна или не поддерживается на телефоне.",
  "mobile.link.unavailable.home": "На главную",
  "mobile.link.template.signInTitle": "Чтобы добавить этого агента, войдите в аккаунт",
  "mobile.link.template.signInDescription":
    "Отсканируйте QR-код в OpenBot на компьютере. После этого можно посмотреть агента, прежде чем добавлять его.",
  "mobile.link.template.loading": "Агент загружается…",
  "mobile.link.template.creator": "Автор — {name}",
  "mobile.link.template.section.instructions": "Указания",
  "mobile.link.template.section.skills": "Навыки",
  "mobile.link.template.section.noSkills": "Нет навыков.",
  "mobile.link.template.section.routines": "Автозадачи",
  "mobile.link.template.section.noRoutines": "Нет автозадач.",
  "mobile.link.template.skill.local": "Локальный навык, только файл SKILL.md",
  "mobile.link.template.skill.marketplace": "Навык из Маркетплейса, версия {version}",
  "mobile.link.template.server.title": "Добавление на сервер",
  "mobile.link.template.server.footer": "В списке только серверы, где вы владелец или администратор.",
  "mobile.link.template.server.updateRequired": "Обновите OpenBot на этом сервере, чтобы добавлять общие агенты.",
  "mobile.link.template.server.none": "Добавлять общих агентов могут только владельцы и администраторы сервера.",
  "mobile.link.template.install.action": "Добавить",
  "mobile.link.template.install.pending": "Добавляем…",
  "mobile.link.template.install.failed": "Агента добавить не удалось.",
  "mobile.link.template.notFound.title": "Такого агента нет",
  "mobile.link.template.notFound.description": "Этого общего агента нет, или автор снял его с публикации.",
  "mobile.link.template.error.title": "Агент не загрузился",
  "mobile.link.template.error.loadFailed": "Общего агента прочитать не удалось. Попробуйте ещё раз.",
  "mobile.link.template.error.unsupported":
    "Этот сервер не умеет добавлять общих агентов. Обновите OpenBot на компьютере, на котором работает сервер.",
} as const satisfies PartialTranslation<typeof source>;
