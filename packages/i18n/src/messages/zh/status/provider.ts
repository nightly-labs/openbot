import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/provider";

export const messages = {
  "status.provider.downloadStopped": "下载已停止。请重试。",
  "status.provider.downloadFailed": "下载失败。请重试。",
  "status.provider.updateWaiting": "当前回合结束后，更新才会开始。",
  "status.provider.confirmContinue": "继续操作",
  "status.provider.confirmCancel": "取消操作",
  "status.provider.retryUnreachable": "{provider} 无法连接到其服务器。第 {attempt}/{maxAttempts} 次重试。",
  "status.provider.retryServerError": "{provider} 服务器繁忙或出错。第 {attempt}/{maxAttempts} 次重试。",
  "status.provider.retryUnreachableAgain": "{provider} 无法连接到其服务器，正在重试。",
  "status.provider.retryServerErrorAgain": "{provider} 服务器繁忙或出错。{provider} 正在重试。",
  "status.provider.retryEmptyAnswer": "模型向 {provider} 发送了空回复。第 {attempt}/{maxAttempts} 次重试。",
  "status.provider.retryEmptyAnswerAgain": "模型向 {provider} 发送了空回复。{provider} 正在重试。",
  "status.provider.modelRetryUnreachable": "{provider} 无法连接到模型提供商。正在重试：第 {attempt} 次。",
  "status.provider.modelRetryServerError": "模型提供商繁忙或出错。{provider} 正在重试：第 {attempt} 次。",
  "status.provider.modelRetryOutOfMemory":
    "模型服务器的内存不足以处理此聊天。{provider} 正在重试：第 {attempt} 次。新的聊天需要的内存更少。",
  "status.provider.modelRetryRateLimited": "模型提供商限制了请求次数。{provider} 正在重试：第 {attempt} 次。",
  "status.provider.endpointRetryNotFound": "OpenBot 找不到“{provider}”的地址 {host}。正在重试：第 {attempt} 次。",
  "status.provider.endpointRetryRefused": "{host} 上的“{provider}”不接受连接。OpenBot 正在重试：第 {attempt} 次。",
  "status.provider.endpointRetryCertificate":
    "{host} 上的“{provider}”的安全证书不受信任。OpenBot 正在重试：第 {attempt} 次。",
  "status.provider.endpointRetryUnreachable": "OpenBot 无法连接到 {host} 上的“{provider}”。正在重试：第 {attempt} 次。",
  "status.provider.modelRetryRecovered": "模型提供商已恢复响应。",
  "status.provider.modelAttemptRetried": "模型在完成前停止了。{provider} 已重新尝试。",
  "status.provider.retryRecovered": "{provider} 已重新从其服务器收到响应。",
  "status.provider.claudeFastModeNeedsUsageCredits":
    "Claude 以标准速度回答。使用 Claude 订阅时，快速模式使用用量额度。请在你的 Claude 账户中开启。",
  "status.provider.claudeFastModeNotOnPlan": "Claude 以标准速度回答。你的 Claude 套餐不包含快速模式。",
  "status.provider.claudeFastModeNotFirstParty":
    "Claude 以标准速度回答。快速模式仅适用于 Anthropic API 密钥或 Claude 订阅，不适用于 Bedrock、Vertex、Foundry 或网关。",
  "status.provider.claudeFastModeModelNotAllowed": "Claude 以标准速度回答。此模型无法在你的账户中使用快速模式。",
  "status.provider.claudeFastModeTurnedOff": "Claude 以标准速度回答。快速模式已在 Claude Code 设置中或由你的组织关闭。",
  "status.provider.claudeFastModeUnavailable": "Claude 以标准速度回答。Claude Code 无法在本轮使用快速模式。",
  "status.provider.claudeOwnApiKey":
    "Claude Code 已设置为使用 Anthropic API 密钥。Anthropic 会从该密钥的 API 额度中扣除每次请求的费用，而不是从你的 Claude 套餐中扣除。要使用你的套餐，请从 Claude Code 设置或环境变量中移除该密钥，然后重启 OpenBot。",
  "status.provider.accountRemovesAfterTurn": "当前轮次结束后，OpenBot 会移除这个账号。之后它的助手使用其他账号。",
} as const satisfies PartialTranslation<typeof source>;
