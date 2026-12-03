import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/messaging";

export const messages = {
  "messaging.help.invalid_token": "Slack 已不再接受该工作区中的 OpenBot，可能它被卸载了。请重新连接该工作区。",
  "messaging.help.secret_storage_unavailable": "OpenBot 无法在这台电脑上读取已保存的令牌。请断开该工作区后重新连接。",
  "messaging.help.relay_unavailable":
    "OpenBot 无法在这台电脑上接收 Slack 事件。请登录，在服务器设置中为这台电脑命名，并保持 OpenBot 开着。",
  "messaging.help.not_linked": "此工作区未关联到此服务器。选择“重新连接”进行关联。",
  "messaging.discordHelp.invalid_token":
    "Discord 已不再接受该 Discord 服务器中的 OpenBot，可能已被移除。请重新连接该 Discord 服务器。",
  "messaging.discordHelp.secret_storage_unavailable":
    "OpenBot 无法在这台电脑上读取已保存的令牌。请断开该 Discord 服务器后重新连接。",
  "messaging.discordHelp.relay_unavailable":
    "OpenBot 无法在这台电脑上接收 Discord 事件。请登录，在服务器设置中为这台电脑命名，并保持 OpenBot 开着。",
  "messaging.discordHelp.not_linked": "此 Discord 服务器未关联到此 OpenBot 服务器。选择“重新连接”进行关联。",
  "messaging.help.connecting": "OpenBot 正在连接 Slack。完成之前，OpenBot 不会回复 Slack 中的消息。",
  "messaging.discordHelp.connecting": "OpenBot 正在连接 Discord。完成之前，OpenBot 不会回复 Discord 中的消息。",
} as const satisfies PartialTranslation<typeof source>;
