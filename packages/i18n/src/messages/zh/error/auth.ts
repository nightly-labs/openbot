import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/auth";

export const messages = {
  "error.auth.serviceUnavailable": "OpenBot 无法连接账户服务。请检查 API 是否在运行，然后重试。",
  "error.auth.sessionTimeout": "OpenBot 未及时响应。请检查网络连接，然后重试。",
  "error.auth.networkBlocked":
    "此网络上的防火墙或代理阻止了 OpenBot 访问 {host}。请让网络管理员允许 {host}，然后重试。",
  "error.auth.signInFirst": "请先登录你的 OpenBot 账户。",
  "error.auth.signInRequired": "需要登录。",
  "error.auth.chatColorUnavailable": "账户服务暂不支持聊天颜色。请稍后重试。",
  "error.auth.accountChangedDuringRegister": "注册该服务器期间，已登录的账户发生了变化。",
  "error.auth.hostCredentialUnavailable": "远程主机的凭据不可用。请重新注册该主机。",
  "error.auth.codeNotVerified": "登录验证码验证未通过。",
  "error.auth.serviceError": "账户服务返回了错误。",
  "error.auth.serviceUnreachable": "OpenBot 无法连接账户服务。请检查你的网络连接，然后重试。",
  "error.auth.serviceTimeout": "账户服务未能及时响应。请重试。",
  "error.auth.serviceStatus": "账户服务返回了错误（{status}）。请稍后再试。",
  "error.auth.invalidHostedServer": "账户服务返回了无效的托管服务器。",
  "error.auth.invalidServerClaim": "账号服务返回了无效的服务器代码。",
  "error.auth.invalidAccountDeletion": "账号服务返回了无效的账号删除状态。",
  "error.auth.codeNotSent": "OpenBot 没能发出登录验证码。",
  "error.auth.emailUndeliverable": "发往此地址的邮件被退回。请检查地址或使用其他邮箱。",
  "error.auth.hostedServerSessionProtected": "无法断开此服务器的会话。要删除服务器，请打开账单与付款。",
  "error.auth.deliveryTimeout": "OpenBot 未能及时确认是否送达。验证码可能仍会到达；请先检查是否收到，再重新发送。",
  "error.auth.deliveryInterrupted": "在 OpenBot 确认送达之前，连接已中断。请检查是否收到，以免再发送一个验证码。",
  "error.auth.deliveryUnknown": "OpenBot 无法确认登录验证码是否已发送。请先检查是否收到，再重新发送。",
} as const satisfies PartialTranslation<typeof source>;
