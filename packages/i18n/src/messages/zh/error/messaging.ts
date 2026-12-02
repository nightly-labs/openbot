import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/messaging";

export const messages = {
  "error.messaging.notConnected": "此 Slack 工作区未连接。",
  "error.messaging.unsupported": "这台电脑连接不了 Slack。",
  "error.messaging.relayUnavailable": "OpenBot 无法在这台电脑上接收 Slack 事件。请登录，给这台电脑起个名字，然后重试。",
  "error.messaging.discordNotConnected": "此 Discord 服务器未连接。",
  "error.messaging.discordUnsupported": "这台电脑连接不了 Discord。",
  "error.messaging.discordRelayUnavailable":
    "OpenBot 无法在这台电脑上接收 Discord 事件。请登录，给这台电脑起个名字，然后重试。",
  "error.messaging.discordRolesUnsupported": "OpenBot 暂时无法列出 Discord 角色。请稍后再试。",
  "error.messaging.telegramNotConnected": "此 Telegram 聊天未连接。",
  "error.messaging.telegramUnsupported": "这台电脑连接不了 Telegram。",
  "error.messaging.telegramRelayUnavailable":
    "OpenBot 无法在这台电脑上连接 Telegram。请登录，给这台电脑起个名字，然后重试。",
  "error.messaging.telegramRelayUnreachable":
    "OpenBot 无法从这台电脑连接到它的服务。请检查网络连接、VPN、代理或防火墙，然后重试。",
  "error.messaging.telegramRelayCertificate":
    "OpenBot 无法从这台电脑与其服务建立安全连接。扫描 HTTPS 流量的安全软件，或这台电脑上错误的日期和时间，可能导致此问题。请检查后重试。",
  "error.messaging.telegramServiceUnavailable": "OpenBot 目前无法连接 Telegram。请稍后再试。",
  "error.messaging.whatsappNotConnected": "该 WhatsApp 号码未连接。",
  "error.messaging.wechatNotConnected": "此微信机器人未连接。",
  "error.messaging.whatsappUnsupported": "这台电脑无法连接 WhatsApp。",
  "error.messaging.whatsappTooManySenders": "一个 WhatsApp 号码最多可允许 200 个联系人和群组。",
  "error.messaging.whatsappNumberNotFound": "此号码没有 WhatsApp 账号。请连同国家代码一起输入，例如 +44 7700 900123。",
  "error.messaging.whatsappSenderNotFound": "此联系人或群组已不在列表中。",
  "error.messaging.whatsappRequestEnded": "该请求已结束。请让对方重新发消息以获取新代码。",
  "error.messaging.memoryLimit": "一个已连接的工作区最多可以有 {limit} 条记忆。请先删除一条。",
} as const satisfies PartialTranslation<typeof source>;
