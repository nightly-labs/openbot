import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/messaging";

export const messages = {
  "messaging.help.invalid_token":
    "Slack перестал принимать OpenBot в этом рабочем пространстве. Возможно, приложение было удалено. Подключите рабочее пространство ещё раз.",
  "messaging.help.secret_storage_unavailable":
    "OpenBot не может прочитать сохранённые токены на этом компьютере. Отключите рабочее пространство, затем подключите его заново.",
  "messaging.help.relay_unavailable":
    "OpenBot не может получать события Slack на этом компьютере. Войдите в аккаунт, задайте этому компьютеру имя в настройках сервера и не закрывайте OpenBot.",
  "messaging.help.not_linked":
    "Это рабочее пространство не связано с этим сервером. Выберите «Переподключить», чтобы связать его.",
  "messaging.discordHelp.invalid_token":
    "Discord больше не принимает OpenBot на этом сервере Discord. Возможно, приложение убрали. Подключите сервер Discord заново.",
  "messaging.discordHelp.secret_storage_unavailable":
    "OpenBot не может прочитать сохранённые токены на этом компьютере. Отключите сервер Discord, затем подключите его заново.",
  "messaging.discordHelp.relay_unavailable":
    "OpenBot не может получать события Discord на этом компьютере. Войдите в аккаунт, задайте этому компьютеру имя в настройках сервера и не закрывайте OpenBot.",
  "messaging.discordHelp.not_linked":
    "Этот сервер Discord не связан с этим сервером OpenBot. Выберите «Переподключить», чтобы связать его.",
} as const satisfies PartialTranslation<typeof source>;
