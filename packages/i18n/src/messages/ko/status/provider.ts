import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/provider";

export const messages = {
  "status.provider.downloadStopped": "다운로드가 중지되었어요. 다시 시도해 주세요.",
  "status.provider.downloadFailed": "다운로드에 실패했어요. 다시 시도해 주세요.",
  "status.provider.updateWaiting": "현재 턴이 끝나면 업데이트가 시작돼요.",
  "status.provider.confirmContinue": "계속",
  "status.provider.confirmCancel": "취소",
  "status.provider.retryUnreachable": "{provider}이(가) 서버에 연결할 수 없습니다. 재시도 {attempt}/{maxAttempts}.",
  "status.provider.retryServerError": "{provider} 서버가 혼잡하거나 오류가 있습니다. 재시도 {attempt}/{maxAttempts}.",
  "status.provider.retryUnreachableAgain": "{provider}이(가) 서버에 연결할 수 없어 다시 시도하는 중입니다.",
  "status.provider.retryServerErrorAgain":
    "{provider} 서버가 혼잡하거나 오류가 있습니다. {provider}이(가) 다시 시도하는 중입니다.",
  "status.provider.retryEmptyAnswer": "모델이 {provider}에 빈 응답을 보냈습니다. 재시도 {attempt}/{maxAttempts}.",
  "status.provider.retryEmptyAnswerAgain":
    "모델이 {provider}에 빈 응답을 보냈습니다. {provider}이(가) 다시 시도하는 중입니다.",
  "status.provider.modelRetryUnreachable":
    "{provider}이(가) 모델 제공자에 연결할 수 없습니다. 다시 시도하는 중: {attempt}번째.",
  "status.provider.modelRetryServerError":
    "모델 제공자가 혼잡하거나 오류가 있습니다. {provider}이(가) 다시 시도하는 중: {attempt}번째.",
  "status.provider.modelRetryOutOfMemory":
    "모델 서버의 메모리가 이 채팅에 부족합니다. {provider}이(가) 다시 시도하는 중: {attempt}번째. 새 채팅은 메모리가 덜 필요합니다.",
  "status.provider.modelRetryRateLimited":
    "모델 제공자가 요청 수를 제한하고 있습니다. {provider}이(가) 다시 시도하는 중: {attempt}번째.",
  "status.provider.endpointRetryNotFound":
    'OpenBot이 "{provider}"의 주소 {host}을(를) 찾을 수 없습니다. 다시 시도하는 중: {attempt}번째.',
  "status.provider.endpointRetryRefused":
    '{host}의 "{provider}"이(가) 연결을 받지 않습니다. OpenBot이 다시 시도하는 중: {attempt}번째.',
  "status.provider.endpointRetryCertificate":
    '{host}의 "{provider}" 보안 인증서를 신뢰할 수 없습니다. OpenBot이 다시 시도하는 중: {attempt}번째.',
  "status.provider.endpointRetryUnreachable":
    'OpenBot이 {host}의 "{provider}"에 연결할 수 없습니다. 다시 시도하는 중: {attempt}번째.',
  "status.provider.modelRetryRecovered": "모델 제공자가 다시 응답합니다.",
  "status.provider.modelAttemptRetried": "모델이 끝나기 전에 멈췄습니다. {provider}이(가) 다시 시도했습니다.",
  "status.provider.retryRecovered": "{provider}이(가) 서버에서 다시 응답을 받고 있습니다.",
  "status.provider.claudeFastModeNeedsUsageCredits":
    "Claude가 표준 속도로 답했어요. Claude 구독에서 빠른 모드는 사용 크레딧을 써요. Claude 계정에서 켜 주세요.",
  "status.provider.claudeFastModeNotOnPlan":
    "Claude가 표준 속도로 답했어요. 사용 중인 Claude 요금제에는 빠른 모드가 없어요.",
  "status.provider.claudeFastModeNotFirstParty":
    "Claude가 표준 속도로 답했어요. 빠른 모드는 Anthropic API 키나 Claude 구독에서만 쓸 수 있고, Bedrock, Vertex, Foundry, 게이트웨이에서는 쓸 수 없어요.",
  "status.provider.claudeFastModeModelNotAllowed":
    "Claude가 표준 속도로 답했어요. 이 모델은 계정에서 빠른 모드를 쓸 수 없어요.",
  "status.provider.claudeFastModeTurnedOff":
    "Claude가 표준 속도로 답했어요. 빠른 모드가 Claude Code 설정에서 또는 조직에 의해 꺼져 있어요.",
  "status.provider.claudeFastModeUnavailable":
    "Claude가 표준 속도로 답했어요. Claude Code가 이번 턴에서 빠른 모드를 쓸 수 없었어요.",
  "status.provider.claudeOwnApiKey":
    "Claude Code가 Anthropic API 키를 사용하도록 설정되어 있습니다. Anthropic은 각 요청을 Claude 플랜이 아니라 키의 API 크레딧으로 청구합니다. 플랜을 사용하려면 Claude Code 설정 또는 환경 변수에서 키를 제거한 다음 OpenBot을 다시 시작하세요.",
  "status.provider.accountRemovesAfterTurn":
    "진행 중인 턴이 끝나면 OpenBot이 이 계정을 제거해요. 그다음 에이전트는 다른 계정을 써요.",
} as const satisfies PartialTranslation<typeof source>;
