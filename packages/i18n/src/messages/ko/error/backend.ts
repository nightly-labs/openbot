import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/backend";

export const messages = {
  "error.backend.eventsUnavailable": "이 호스트에서는 이벤트를 사용할 수 없어요.",
  "error.backend.databaseIntegrity": "OpenBot 데이터베이스가 무결성 검사에 실패했어요.",
  "error.backend.creditsHoldAdminOnly": "이 서버의 소유자나 관리자만 에이전트가 크레딧을 사용하도록 허용할 수 있어요.",
  "error.backend.creditsHoldShort": "크레딧이 아직 충분하지 않아요.",
  "error.backend.creditsHoldAgentsOff":
    "이 서버의 에이전트는 크레딧을 사용할 수 없습니다. 서버의 소유자나 관리자에게 켜 달라고 요청하세요.",
  "error.backend.webhookRouteLimit": "호스트 하나에는 웹훅 루틴을 최대 {limit}개까지 둘 수 있어요.",
  "error.backend.webhookSettingsInvalid": "웹훅 설정을 확인한 후 다시 시도해 주세요.",
  "error.backend.webhookSenderSecretInvalid":
    "보낸 쪽의 서명 시크릿 전체를 붙여 넣으세요. 16~1024자이며 공백이 없습니다.",
  "error.backend.webhookRouteUnavailable":
    "공개 웹훅 경로가 아직 준비되지 않았어요. 호스트 연결을 확인한 후 다시 시도해 주세요.",
  "error.backend.webhookTestUnavailable":
    "호스트가 지금 테스트 이벤트를 받을 수 없어요. 로그인되어 있는지 확인한 후 다시 시도해 주세요.",
  "error.backend.webhookTestFailed": "테스트 이벤트가 루틴에 도착하지 않았어요. 다시 시도해 주세요.",
  "error.backend.browserViewRemoteOnly": "실시간 브라우저 보기는 원격 호스트에서만 사용할 수 있어요.",
  "error.backend.browserViewUnsupported": "이 원격 호스트는 실시간 브라우저 보기를 지원하지 않아요.",
  "error.backend.browserViewLimit": "이 호스트에서 열린 브라우저 보기가 너무 많아요.",
  "error.backend.browserViewEnded": "이 페이지의 실시간 보기가 종료되었어요.",
  "error.backend.browserViewFailed": "이 페이지의 실시간 보기에 실패했어요.",
  "error.backend.windowTemporarilyUnavailable": "OpenBot 창을 일시적으로 사용할 수 없어요.",
  "error.backend.windowUnavailable": "OpenBot 창을 사용할 수 없어요.",
  "error.backend.sunshineApiHttp": "Sunshine API가 HTTP {status}(으)로 실패했어요.",
  "error.backend.sunshinePortsUnavailable": "원격 데스크톱용으로 사용 가능한 Sunshine 포트 그룹을 확보할 수 없었어요.",
  "error.backend.moonlightPortsUnavailable":
    "원격 데스크톱용으로 사용 가능한 Moonlight WebRTC 포트 범위를 확보할 수 없었어요.",
  "error.backend.iceServerNoPort": "원격 데스크톱 ICE 서버가 포트를 받지 못했어요.",
  "error.backend.remoteDesktopStoppedWhileStarting": "원격 데스크톱 런타임이 시작하는 중에 중지되었어요.",
  "error.backend.sunshineNotStarted": "Sunshine이 예약된 포트 그룹에서 시작되지 않았어요.",
  "error.backend.moonlightNoHost": "Moonlight에 페어링된 로컬 호스트가 없어요.",
  "error.backend.sunshineNoDesktop": "Sunshine이 데스크톱 애플리케이션을 게시하지 않았어요.",
  "error.backend.sunshineAmbiguousPairing": "Sunshine이 모호한 로컬 페어링 요청을 반환했어요.",
  "error.backend.sunshineNoPairingRequest": "Sunshine이 예상한 로컬 페어링 요청을 받지 못했어요.",
  "error.backend.moonlightPairingHttp": "Moonlight 페어링이 HTTP {status}(으)로 실패했어요.",
  "error.backend.moonlightRejectedPairing": "Moonlight이 Sunshine 페어링을 거부했어요.",
  "error.backend.moonlightNoPin": "Moonlight이 페어링 PIN을 반환하지 않았어요.",
  "error.backend.moonlightPairingIncomplete": "Moonlight 페어링이 완료되지 않았어요.",
  "error.backend.moonlightWebNotEmbedded": "Moonlight Web이 OpenBot 내장 빌드가 아니에요.",
  "error.backend.moonlightEmptyResponse": "Moonlight이 빈 응답을 반환했어요.",
  "error.backend.remoteDesktopTimeout": "원격 데스크톱 요청 시간이 초과되었어요.",
  "error.backend.moonlightApiHttp": "Moonlight API가 HTTP {status}(으)로 실패했어요.",
  "error.backend.sunshineExited": "포트 {port}의 HTTPS API가 준비되기 전에 Sunshine이 종료되었어요.",
  "error.backend.sunshineNoAnswer": "Sunshine이 응답하지 않았어요.",
  "error.backend.sunshineTlsUnexpected": "Sunshine이 예상하지 못한 TLS 인증서를 반환했어요.",
  "error.backend.moonlightWebExited": "{url}이(가) 준비되기 전에 Moonlight Web이 종료되었어요.",
  "error.backend.moonlightWebNotReady": "Moonlight Web이 준비되지 않았어요.",
  "error.backend.channelDeleteUnsupported": "이 서버는 채널 삭제를 지원하지 않아요.",
  "error.backend.browserNavigateUnsupported": "이 원격 호스트는 기존 탭에서 주소 표시줄 이동을 지원하지 않아요.",
  "error.backend.browserUserControlBusy": "이 브라우저 탭이 비밀 값을 기다리고 있어요. 먼저 비밀 값 요청에 답하세요.",
  "error.backend.browserTeachBusy":
    "다른 사용자가 이 브라우저 탭을 제어하고 있습니다. 상대방이 마친 후 다시 시도하세요.",
  "error.backend.browserTeachUnavailable": "이 브라우저 탭에는 작업을 배울 수 있는 에이전트가 없습니다.",
  "error.backend.browserTeachUnsupported": "이 원격 호스트는 작업 기록을 지원하지 않습니다.",
  "error.backend.browserUserControlUnsupported": "이 원격 호스트는 브라우저 탭 제어권 가져오기를 지원하지 않아요.",
  "error.backend.browserSignInUnsupported": "이 원격 호스트는 이 컴퓨터에서 로그인을 받을 수 없어요.",
  "error.backend.browserSignInOpenFailed": "OpenBot이 로그인 창을 열 수 없었어요.",
  "error.backend.browserSignInLoadFailed":
    "OpenBot이 로그인 창에서 페이지를 불러올 수 없었어요. 인터넷 연결을 확인한 다음 로그인 창을 다시 열어 주세요.",
  "error.backend.browserSignInReadFailed": "OpenBot이 창에서 로그인 정보를 읽을 수 없었어요.",
  "error.backend.browserSignInSitePrompt":
    "이 사이트는 자체 사용자 이름과 비밀번호를 요청합니다. OpenBot은 이 컴퓨터에서 이런 종류의 로그인을 보낼 수 없습니다.",
  "error.backend.browserStopUnsupported": "이 원격 호스트는 페이지 로딩을 중지할 수 없어요.",
  "error.backend.browserLocationFailed": "페이지의 위치를 설정할 수 없습니다.",
  "error.backend.browserPermissionsUnsupported": "이 원격 호스트는 위치 요청에 응답할 수 없습니다.",
  "error.backend.browserLocationRequired": "요청을 허용하려면 기기 위치를 보내세요.",
  "error.backend.browserHttpSignInInactive":
    "이 사이트는 더 이상 로그인을 요구하지 않아요. 다시 시도하려면 페이지를 새로고침하세요.",
  "error.backend.browserHttpSignInUnsupported": "이 원격 호스트는 사이트 로그인을 받을 수 없어요.",
  "error.backend.browserElementNotesUnavailable": "이 탭 또는 호스트에서는 페이지 요소 메모를 사용할 수 없습니다.",
  "error.backend.sharedDataLocalOnly": "공유 데이터는 이 에이전트를 실행하는 컴퓨터에서 관리해요.",
  "error.backend.browserUrlProtocol": "브라우저 URL은 HTTP(S)만 사용할 수 있어요.",
  "error.backend.sunshineNotReady": "Sunshine이 준비되지 않았어요.",
  "error.backend.sunshineNotReadyReason": "Sunshine이 준비되지 않았어요. {reason}",
  "error.backend.channelLeadModelUnavailable": "채널 리더 모델을 사용할 수 없어요.",
  "error.backend.contextCompactionIneffective":
    "압축해도 이 채팅이 작아지지 않아요. 두 번 압축한 뒤에도 모델 컨텍스트 창의 {percent}%를 사용해서 OpenBot이 압축을 멈춰요. 창의 대부분은 도구와 지침이 사용해요. 이 에이전트에 필요 없는 MCP 서버나 컴퓨터 사용을 끄거나, 창이 더 큰 모델을 선택하세요. 그런 다음 새 채팅을 시작하세요.",
  "error.backend.contextCompactionStopped":
    '이 채팅의 압축이 두 번 연속 실패하여 OpenBot이 자동 압축을 중지합니다. 시도할 때마다 채팅 전체가 모델로 전송되어 요금제 한도를 사용합니다. 다시 시도하려면 "지금 압축"을 선택하거나 새 채팅을 시작하세요.',
  "error.backend.contextCompactionRetrying":
    "공급자가 이 채팅을 압축하지 못해 다시 시도하고 있습니다. 압축이 끝날 때까지 이 채팅의 새 메시지는 대기합니다. 곧 끝나지 않으면 OpenBot이 압축을 중지하고 메시지를 보냅니다.",
  "error.backend.contextCompactionFailed":
    "이 채팅을 압축하지 못했습니다. 채팅은 변경되지 않았습니다. 대기 중인 메시지가 이제 에이전트로 전송됩니다.",
  "error.backend.contextCompactionTimedOut":
    "이 채팅의 압축 시간이 너무 오래 걸려 OpenBot이 중지했습니다. 채팅은 변경되지 않았습니다. 대기 중인 메시지가 이제 에이전트로 전송됩니다.",
  "error.backend.providerModelAtCapacity":
    "모델 용량이 가득 찼습니다. 제공업체가 몇 분 후에 다시 시도합니다. 지금 계속하려면 턴을 중지하고 다른 모델을 선택하세요.",
  "error.backend.providerRetrying":
    "제공자가 이 요청에 {attempts}번 실패해서 다시 시도하고 있어요. 에이전트가 계속하지 않으면 턴을 중지하세요.",
  "error.backend.providerRetryingLargeContext":
    "제공자가 이 요청에 {attempts}번 실패해서 다시 시도하고 있어요. 이 채팅은 모델 컨텍스트 창의 {percent}%를 사용해요. 에이전트가 계속하지 않으면 턴을 중지하세요. 그러면 OpenBot이 다음 메시지 전에 채팅을 압축해요.",
  "error.backend.sharedDataUnavailable": "공유 데이터를 사용할 수 없어요.",
  "error.backend.shuttingDown": "OpenBot이 종료되는 중이에요.",
  "error.backend.channelUnconfirmedStart":
    "채널에 시작을 확인하지 못한 배정이 있어요. 삭제하기 전에 결과를 확인하세요.",
  "error.backend.channelNotFound": "채널을 찾을 수 없어요.",
  "error.backend.channelMemberUnavailable": "채널 멤버를 사용할 수 없어요.",
  "error.backend.channelInstructionsTooLong": "지침을 2,000자 이내로 줄이세요. 더 긴 지침은 저장되지 않아요.",
  "error.backend.channelWaitBeforeNewConversation": "이 채널의 작업이 끝날 때까지 기다린 다음 새 대화를 시작하세요.",
  "error.backend.channelWaitBeforeCompact": "이 채널의 작업이 끝날 때까지 기다린 다음 압축하세요.",
  "error.backend.channelWaitBeforeDeleteHistory": "이 채널의 작업이 끝날 때까지 기다린 다음 기록을 삭제하세요.",
  "error.backend.channelCompactUnavailable":
    "지금은 이 채널의 어떤 멤버도 컨텍스트를 압축할 수 없습니다. 먼저 멤버가 채널에서 답해야 하고, 그 제공자가 압축을 지원해야 합니다.",
  "error.backend.channelCompactNoSession":
    "이 채널의 멤버에게는 아직 압축할 대화가 없습니다. 멤버가 채널에서 답한 후에 압축하세요.",
  "error.backend.channelCompactNotSupported":
    "이 채널의 어떤 멤버도 요청 시 압축할 수 없습니다. 지원하는 멤버는 컨텍스트가 거의 가득 차면 자동으로 압축합니다.",
  "error.backend.channelCompactProviderUnavailable":
    "채널 멤버의 제공자가 지금 작동하지 않아요. 제공자를 새로 고친 다음 채널을 다시 압축해 주세요.",
  "error.backend.channelArchived": "메시지를 보내거나 작업을 변경하려면 먼저 이 채널을 복원하세요.",
  "error.backend.channelArchiveRunning": "이 채널에서 실행 중인 작업을 중지한 다음 삭제하세요.",
  "error.backend.channelReferenceUnavailable": "참조한 채널 메시지를 사용할 수 없어요.",
  "error.backend.channelTaskNotFound": "채널 작업을 찾을 수 없어요.",
  "error.backend.channelTaskComplete": "이 작업은 이미 완료되었어요.",
  "error.backend.channelTaskNotStopped": "중지되었거나 실패한 작업만 취소할 수 있어요.",
  "error.backend.channelSelectAgent": "에이전트를 선택하세요.",
  "error.backend.channelLeadRequired": "사용 가능한 채널 리더를 선택하거나 이 작업을 멤버에게 배정하세요.",
  "error.backend.channelRoutingTooLong":
    "이 요청이 라우팅 컨텍스트 한도를 넘었어요. 멤버를 선택하거나 더 짧은 요청을 보내세요.",
  "error.backend.channelTaskMemberRequired": "이 작업을 맡을 멤버를 선택하세요.",
  "error.backend.channelTaskStopped": "중지됨. 이 작업을 계속하거나 다시 배정하세요.",
  "error.backend.channelSteerUnconfirmed":
    "에이전트가 새 메시지를 받았는지 확인하지 않았습니다. 마지막 답변을 확인한 다음 이 작업을 계속하거나 다시 배정하세요.",
  "error.backend.channelRoutingUnreadable": "리더가 이 메시지를 배정하지 못했어요. 멤버에게 다시 배정하세요.",
  "error.backend.channelRoutingFailed": "라우팅에 실패했어요. 멤버를 선택하거나 다시 시도해 주세요.",
  "error.backend.channelLeadTimedOut": "채널 리더가 제시간에 답하지 않았어요. 멤버를 선택하거나 다시 시도해 주세요.",
  "error.backend.channelLeadFailed": "채널 리더가 이 메시지를 전달하지 못했어요. 멤버를 선택하거나 다시 시도해 주세요.",
  "error.backend.channelLeadBusy": "채널 리더의 모델이 지금 바빠요. 몇 분 뒤에 다시 시도하거나 멤버를 선택해 주세요.",
  "error.backend.channelLeadOffline": "채널 리더의 모델 연결이 끊겼어요. 다시 시도하거나 멤버를 선택해 주세요.",
  "error.backend.channelLeadSignIn":
    "채널 리더의 제공업체 로그인이 만료되었어요. 다시 로그인하거나 멤버를 선택해 주세요.",
  "error.backend.channelLeadModelGone":
    "채널 리더의 모델을 사용할 수 없어요. 리더에게 다른 모델을 고르거나 멤버를 선택해 주세요.",
  "error.backend.channelLeadRefused":
    "채널 리더의 모델이 이 요청을 거부했어요. 멤버를 선택하거나 리더에게 다른 모델을 골라 주세요.",
  "error.backend.channelLeadNotPermitted":
    "채널 리더의 제공업체가 이 계정의 접근을 거부했어요. 계정을 확인하거나 멤버를 선택해 주세요.",
  "error.backend.channelLeadBilling":
    "채널 리더의 계정에 크레딧이 없거나 요금제에 이 모델이 포함되지 않아요. 요금제를 확인하거나 멤버를 선택해 주세요.",
  "error.backend.channelLeadUsageLimit":
    "채널 리더의 모델이 사용 한도에 도달했어요. 멤버를 선택하거나 리더에게 다른 모델을 선택해 주세요.",
  "error.backend.channelLeadBlocked":
    "채널 리더의 제공업체가 이 요청을 차단했어요. 요청을 바꾸거나 멤버를 선택해 주세요.",
  "error.backend.channelLeadNoAnswer": "채널 리더의 모델이 답하지 않았어요. 다시 시도하거나 멤버를 선택해 주세요.",
  "error.backend.channelLeadProviderError":
    "채널 리더의 제공업체에 오류가 생겼어요. 몇 분 뒤에 다시 시도하거나 멤버를 선택해 주세요.",
  "error.backend.channelLeadStopped": "채널 리더의 모델이 답하기 전에 멈췄어요. 다시 시도하거나 멤버를 선택해 주세요.",
  "error.backend.channelRequestMemberRequired": "이 요청을 맡을 멤버를 선택하세요.",
  "error.backend.channelDeliveryNotCreated": "채널 전달이 만들어지지 않았어요.",
  "error.backend.channelAssignmentStopped": "이 채널 배정은 중지되었거나 다른 배정으로 바뀌었어요.",
  "error.backend.channelAssigneeUnavailable": "배정된 에이전트를 사용할 수 없어요.",
  "error.backend.channelAssigneeRemoved": "배정된 멤버가 제거되었어요.",
  "error.backend.channelAssigneeReassign": "배정된 멤버를 사용할 수 없어요. 이 작업을 다시 배정하세요.",
  "error.backend.channelAssignmentChanged": "이 채널 배정이 변경되었어요.",
  "error.backend.channelMemberRequired": "이 채널에서 사용 가능한 멤버를 선택하세요.",
  "error.backend.memoryEssentialBudget":
    "필수 메모리가 프롬프트 한도를 넘었어요. 항목 하나를 필요할 때 검색하도록 설정한 후 다시 시도해 주세요.",
  "error.backend.memorySelectionConflict": "메모리가 변경되었어요. 다시 불러온 후 시도해 주세요.",
  "error.backend.memorySelectionUserControlled": "이 메모리 선택은 사용자가 관리해요. 사용자의 선택을 유지하세요.",
  "error.backend.memorySearchQuery": "검색어를 하나 이상 입력하세요. 최대 256자까지 가능해요.",
  "error.backend.memoryOperationFailed": "메모리 작업에 실패했어요. 다시 시도해 주세요.",
  "error.backend.memoryGone": "이 메모리는 더 이상 없어요.",
  "error.backend.routineGone": "이 루틴은 더 이상 없어요.",
  "error.backend.routineCheckScriptInvalid": "확인 스크립트는 에이전트의 scripts 폴더에 있는 파일 이름이어야 해요.",
  "error.backend.routineRunGone": "이 루틴 실행은 더 이상 없어요.",
  "error.backend.routineRunFailedNoReason":
    "실행이 오류로 멈췄지만 이유가 전달되지 않았습니다. 실행을 열어 에이전트가 한 일을 확인하세요.",
  "error.backend.turnNotStarted": "제공자가 이 턴을 시작하지 않았어요.",
  "error.backend.turnStartUnconfirmed":
    "{provider}이(가) 이 메시지를 시작했는지 제때 확인하지 않았어요. 작업이 두 번 실행되지 않도록 OpenBot은 메시지를 다시 보내지 않아요. OpenBot은 에이전트가 시작할 때까지 최대 5분 기다려요.",
  "error.backend.turnStartAbandoned": "에이전트가 5분 안에 이 메시지를 시작하지 않았어요. 메시지를 다시 보내 주세요.",
  "error.backend.routineResultConnectionOff": "이 메시징 연결이 꺼져 있거나 제거되었어요. 다른 위치를 선택하세요.",
  "error.backend.routineResultNoDelivery": "이 실행에는 다시 보낼 답변이 없어요.",
  "error.backend.channelMemoryLimit": "채널 하나에는 메모리를 최대 {limit}개까지 둘 수 있어요.",
  "error.backend.channelRoutineLimit": "채널 하나에는 루틴을 최대 {limit}개까지 둘 수 있어요.",
  "error.backend.agentRoutineLimit": "에이전트 하나에는 루틴을 최대 {limit}개까지 둘 수 있어요.",
  "error.backend.agentMemoryLimit": "에이전트 하나에는 메모리를 최대 {limit}개까지 둘 수 있어요.",
  "error.backend.agentMemoryLimitReached":
    "메모리가 {limit}개 중 {saved}개예요. 공간을 만들려면 관련된 메모리 두 개의 내용을 합쳐 memoryId로 메모리 하나를 업데이트한 후 나머지 하나를 삭제하거나, 더 이상 사실이 아닌 메모리를 삭제하세요. 그런 다음 다시 시도해 주세요.",
  "error.backend.agentMemoryArchivesLeastUsed":
    "메모리가 {limit}개 중 {saved}개예요. 이 메모리를 저장하면 가장 오래 사용하지 않은 메모리가 보관함으로 이동해요. search_memories는 보관된 메모리도 찾아서 복원해요.",
  "error.backend.agentMemoryArchiveFull":
    "이 에이전트에는 메모리가 {limit}개 있고, 어느 것도 보관함으로 옮길 수 없어요. 먼저 메모리를 삭제하거나 보관하세요.",
  "error.backend.agentMemoryLimitExceeded":
    "메모리가 {saved}개인데 한도는 {limit}개예요. 사용자가 한도를 저장된 메모리 수보다 낮게 설정했어요. 공간을 만들려고 메모리를 삭제하지 마세요. 사용자에게 이 메모리가 저장되지 않았다고 알리세요.",
  "error.backend.channelHistoryArriving": "공유 메시지가 아직 도착하는 중이에요. 완료되면 재개하세요.",
  "error.backend.channelHistoryLeadRequired": "공유 기록을 준비하려면 채널 리더를 선택하세요.",
  "error.backend.channelHistoryInvalid": "기록 요약이 올바르지 않아요. 재개해서 다시 시도해 주세요.",
  "error.backend.channelContextTooLong":
    "이 배정이 공유 컨텍스트 한도를 넘었어요. 더 짧은 요청을 보내거나 다시 배정하세요.",
  "error.backend.draftAttachmentLimit": "임시 저장 첨부 파일은 최대 {limit}개까지 둘 수 있어요.",
  "error.backend.recipientRequired": "받는 사람이 한 명 이상 필요해요.",
  "error.backend.recipientLimit": "메시지 하나에는 받는 사람을 최대 {limit}명까지 지정할 수 있어요.",
  "error.backend.attachmentDraftGone": "첨부한 파일을 더 이상 사용할 수 없어요. 파일을 제거하고 다시 첨부해 주세요.",
  "error.backend.attachmentInQueueEdit": "첨부 파일이 대기열 수정에 속해 있어요.",
  "error.backend.messageEmpty": "메시지를 비워 둘 수 없어요.",
  "error.backend.attachLimit": "파일은 최대 {limit}개까지 첨부할 수 있어요.",
  "error.backend.queuedMessageNotFound": "대기 중인 메시지를 찾을 수 없어요.",
  "error.backend.cancelQueuedOnly": "대기 중인 메시지만 취소할 수 있어요.",
  "error.backend.messageBeingEdited": "이 메시지를 수정하는 중이에요. 먼저 수정을 저장하거나 취소하세요.",
  "error.backend.queuedMessageUnavailable": "이 대기 중인 메시지를 더 이상 사용할 수 없어요.",
  "error.backend.editedOnOtherDevice": "이 메시지를 다른 기기에서 수정하는 중이에요.",
  "error.backend.editUnavailable": "이 수정을 더 이상 사용할 수 없어요.",
  "error.backend.attachmentInOtherEdit": "첨부 파일이 다른 수정에 속해 있어요.",
  "error.backend.messageBeingSaved": "이 메시지를 저장하는 중이에요. 끝난 후 다시 시도해 주세요.",
  "error.backend.editQueuedOnly": "대기 중인 메시지만 수정할 수 있어요.",
  "error.backend.attachmentNotInMessage": "첨부 파일이 대기 중인 메시지에 속하지 않아요.",
  "error.backend.queueOrderStale": "대기열 순서가 오래되었어요. 대기열을 새로 고친 후 다시 시도해 주세요.",
  "error.backend.fileGone": "파일이 없거나 이미 삭제되었어요.",
  "error.backend.managedAttachmentChanged": "관리 중인 첨부 파일이 없거나 변경되었어요: {name}",
  "error.backend.mailboxStateCorrupt": "메일함 상태가 손상되었거나 더 새로운 OpenBot 버전의 것이에요. 덮어쓰지 않아요.",
  "error.backend.recipientDeleting": "받는 사람을 삭제하는 중이에요. 삭제가 끝난 후 다시 시도해 주세요.",
  "error.backend.recipientHidden": "이 에이전트는 숨겨져 있어요. 메시지를 보내려면 복원하세요.",
  "error.backend.agentIdUnknown":
    "ID가 {id}인 에이전트가 없어요. openbot.list_agents에서 ID를 가져온 후 다시 시도해 주세요.",
  "error.backend.agentIdNear":
    "ID가 {id}인 에이전트가 없어요. 에이전트 {name}의 ID {nearId}가 거의 같아요. 이 에이전트를 말한 거라면 해당 ID로 다시 시도해 주세요.",
  "error.backend.attachBetween": "파일을 1개에서 {limit}개 사이로 첨부하세요.",
  "error.backend.attachmentNotFile": "첨부 파일이 파일이 아니에요: {path}",
  "error.backend.generatedImageTooLarge": "생성된 이미지가 100MB 한도를 넘었어요.",
  "error.backend.generatedVideoTooLarge": "생성된 동영상이 100MB 한도를 넘었어요.",
  "error.backend.videoGenerationFailed": "동영상을 생성하지 못했어요.",
  "error.backend.videoGenerationNoVideo": "동영상 생성 결과로 동영상이 오지 않았어요.",
  "error.backend.videoGenerationInterrupted": "동영상 생성이 중단됐어요.",
  "error.backend.grokVideoNoQuota": "이 Grok 계정으로는 동영상을 만들 수 없어요. 대신 크레딧으로 동영상을 생성하세요.",
  "error.backend.attachmentNotRegularFile": "일반 파일만 첨부할 수 있어요: {name}",
  "error.backend.attachmentCopyFailed": "OpenBot이 {name}을(를) 복사할 수 없었어요.",
  "error.backend.routineNameRequired": "루틴 이름이 필요해요.",
  "error.backend.routineNameTooLong": "루틴 이름이 너무 길어요.",
  "error.backend.routineInstructionRequired": "루틴 지침이 필요해요.",
  "error.backend.routineInstructionTooLong": "루틴 지침이 너무 길어요.",
  "error.backend.routineScheduleInvalid": "루틴 일정이 올바르지 않아요.",
  "error.backend.routineIntervalTooShort":
    "루틴 간격은 {minutes}분 이상이어야 해요. {minutes}분 이상으로 설정하거나 매일, 매주, cron 일정을 사용하세요.",
  "error.backend.routineIntervalTooShortFixed":
    "루틴 간격은 {minutes}분 이상이어야 해요. {minutes}분 이상으로 설정하거나 고정 시간을 사용하세요.",
  "error.backend.routineCronTooOften": "사용자 지정 일정은 {minutes}분보다 자주 실행할 수 없어요.",
  "error.backend.routineAnchorInvalid": "루틴 간격 기준 시점이 올바르지 않아요.",
  "error.backend.routineNoOccurrence": "향후 5년 안에 실행되는 일정이 없어요.",
  "error.backend.routineOncePassed": "이 일회성 루틴의 시간이 이미 지났어요. 이후 날짜나 시간을 선택하세요.",
  "error.backend.routineTimezoneInvalid": "루틴 시간대가 올바르지 않아요.",
  "error.backend.routineCronFields": "사용자 지정 일정은 cron 필드 5개를 사용해야 해요.",
  "error.backend.routineCronValueInvalid": "cron {field} 값이 올바르지 않아요.",
  "error.backend.routineCronFieldEmpty": "cron {field} 필드가 비어 있어요.",
  "error.backend.routineDeletionBusy": "이 에이전트의 다른 루틴을 이미 삭제하는 중이에요.",
  "error.backend.routineWaitForAgent": "루틴을 실행하기 전에 에이전트 작업이 끝날 때까지 기다려 주세요.",
  "error.backend.routineRunStarting": "이 루틴 실행이 아직 시작되는 중이에요. 턴이 시작된 후 다시 시도해 주세요.",
  "error.backend.routineRunNoSession":
    "제공자 세션을 사용할 수 없어서 OpenBot이 진행 중인 루틴 실행을 중단할 수 없어요.",
  "error.backend.interruptSelf": "에이전트는 자기 자신을 중단할 수 없어요.",
  "error.backend.interruptOtherWork":
    "이 에이전트는 회원님의 메시지로 시작되지 않은 작업을 하고 있어요. 사용자 또는 해당 작업을 보낸 쪽만 중지할 수 있어요.",
  "error.backend.interruptSharedWork":
    "이 에이전트의 턴은 회원님의 메시지와 함께 사용자 또는 다른 에이전트의 메시지도 처리하고 있어요. 사용자만 해당 에이전트 채팅의 에이전트 중지로 멈출 수 있어요.",
  "error.backend.interruptStarting": "이 에이전트가 아직 턴을 시작하는 중이에요. 턴이 시작된 후 다시 시도해 주세요.",
  "error.backend.interruptNoSession": "제공자 세션을 사용할 수 없어서 OpenBot이 이 에이전트를 중단할 수 없어요.",
  "error.backend.memoryTextRequired": "메모리 내용이 필요해요.",
  "error.backend.memoryTextTooLong": "메모리 내용이 너무 길어요.",
  "error.backend.mcpServerGone": "이 MCP 서버는 더 이상 없어요.",
  "error.backend.routineFlowLinkGone": "이 연결은 더 이상 없어요.",
  "error.backend.routineFlowSameAgent": "에이전트는 자기 자신에게 작업을 넘길 수 없어요.",
  "error.backend.routineFlowIntoOwner":
    "루틴이 해당 에이전트로 시작하므로 그 에이전트는 다른 에이전트의 작업을 받을 수 없어요.",
  "error.backend.routineFlowNotOnPath": "이 에이전트는 아직 루틴에 속해 있지 않아요. 먼저 루틴에 연결하세요.",
  "error.backend.routineFlowDuplicate": "이 에이전트들은 이 루틴에서 이미 연결되어 있어요.",
  "error.backend.routineFlowCycle": "이 연결은 순환을 만들어요.",
  "error.backend.routineFlowLinkLimit": "루틴 하나에는 연결을 최대 {limit}개까지 둘 수 있어요.",
  "error.backend.agentWaitLimit":
    "이 에이전트에는 이미 대기가 {count}개 열려 있어요. 다른 대기를 열기 전에 openbot.close_wait로 대기 하나를 닫으세요.",
  "error.backend.agentWaitGone": "이 대기는 열려 있지 않아요. 에이전트가 닫았거나 누군가 취소했어요.",
  "error.backend.agentWaitNoRequest": "대기를 이어가려면 메시지가 필요한데, 이 턴에는 메시지가 없어요.",
  "error.backend.agentWaitOwnChatOnly":
    "대기는 자신의 채팅이나 사이드 스레드에서 열 수 있어요. 채널이나 메시징 대화에서는 대기할 수 없어요.",
  "error.backend.agentWaitNoteRequired": "대기 목적을 알려 주는 짧은 메모를 입력하세요.",
  "error.backend.agentWaitRoutineGone": "이 에이전트에는 이 ID의 루틴이 없어요.",
  "error.backend.agentWaitNoRoutine":
    "대기를 깨우는 것은 내 루틴의 실행뿐인데, 루틴이 없어요. openbot.create_routine으로 루틴을 만든 후 대기를 여세요.",
  "error.backend.markUnreadRemoteUnsupported":
    "메시지를 읽지 않음으로 표시하는 기능은 이 컴퓨터의 에이전트에서만 사용할 수 있어요.",
  "error.backend.messageDeleteUnsupported": "이 서버는 메시지 삭제를 지원하지 않아요.",
  "error.backend.messageDeleteNotFound": "이 메시지는 채팅에 없어요.",
  "error.backend.messageDeleteBusy": "이 메시지는 실행 중인 턴의 일부예요. 턴이 끝나면 삭제하세요.",
  "error.backend.messageDeleteForbidden": "내가 보낸 메시지만 삭제할 수 있어요.",
  "error.backend.messagePinNotFound": "이 메시지는 채팅에 없습니다.",
  "error.backend.messagePinLimit":
    "이 채팅에는 고정된 메시지가 50개 있습니다. 다른 메시지를 고정하려면 먼저 하나를 해제하세요.",
  "error.backend.routineFlowHandoffFailed": "루틴이 이 에이전트에게 작업을 넘기지 못했어요.",
  "error.backend.mcpServerLimit": "OpenBot은 MCP 서버를 최대 {limit}개까지 유지해요.",
  "error.backend.mcpServerNameTaken": "{name}(이)라는 MCP 서버가 이미 있어요.",
  "error.backend.mcpServerInvalid": "OpenBot이 이 MCP 서버 설정을 저장할 수 없어요.",
  "error.backend.mcpHeaderNameInvalid":
    "헤더 이름에는 공백이나 : ( ) / 같은 기호를 쓸 수 없어요. Authorization 같은 이름을 쓰고 키나 토큰은 값에 넣어 주세요.",
  "error.backend.mcpServerNoAnswer": "서버가 {seconds}초 안에 응답하지 않았어요.",
  "error.backend.mcpServerNoAnswerWithOutput": "서버가 {seconds}초 안에 응답하지 않았어요. 출력: {detail}",
  "error.backend.mcpSignInNotAccepted": "서버가 해당 로그인을 수락하지 않았어요.",
  "error.backend.mcpSignInGrantRefused":
    "서버가 로그인을 받아들이지 않았습니다. 다시 로그인하세요. 문제가 계속되면 계정이 이 앱과 같은 사이트 또는 리전에 있는지 확인하세요.",
  "error.backend.mcpSignInAccountRefused":
    "서버가 로그인한 계정을 거부했어요. 이 계정이 서비스를 사용할 수 있는지 확인하세요. 다른 계정을 사용하려면 로그아웃한 다음 다시 로그인하세요.",
  "error.backend.mcpSignInClientRefused":
    "로그인을 완료할 때 로그인 서버가 OpenBot을 받아들이지 않았어요. 다시 로그인하세요. OpenBot이 서버에 다시 등록해요.",
  "error.backend.googleSignInNeedsAccount":
    "먼저 OpenBot 계정에 로그인하세요. Google 로그인을 완료하려면 이 계정이 필요해요.",
  "error.backend.googleSignInUnavailable": "OpenBot이 Google 로그인을 완료하지 못했어요. 나중에 다시 시도하세요.",
  "error.backend.googleMcpDailyLimit":
    "{service}이(가) 이 Google 계정의 오늘 OpenBot 한도에 도달했어요. 내일 다시 사용할 수 있어요.",
  "error.backend.googleMcpLimited": "Google이 {service} 사용을 잠시 제한했어요. 나중에 다시 시도하세요.",
  "error.backend.googleAppsLimitReached":
    "{service}이(가) 멈췄어요: 이 서버가 Google 앱의 월간 크레딧 한도를 다 썼어요. 소유자나 관리자가 서버 설정 > Google 앱에서 한도를 바꿀 수 있어요.",
  "error.backend.googleAppsNoCredits":
    "{service}이(가) 멈췄어요: 이 서버에 Google 앱을 더 호출할 크레딧이 부족해요. 소유자나 관리자가 서버 설정 > Google 앱에서 크레딧을 구매할 수 있어요.",
  "error.backend.googleAppsCreditsUnavailable":
    "지금은 OpenBot이 {service} 호출에 쓸 크레딧을 받을 수 없어요. 나중에 다시 시도해 주세요.",
  "error.backend.googleAppsMonthlyLimit":
    "이 서버는 이번 달에 남은 유료 Google 앱 호출이 없어요. 크레딧을 추가한 다음 다시 시도해 주세요.",
  "error.backend.mcpSignInAppRefused":
    "로그인 서버가 이 서버의 로그인 앱을 받아들이지 않았어요. 로그인 앱의 클라이언트 ID와 클라이언트 시크릿을 확인한 후 다시 로그인하세요.",
  "error.backend.mcpSignInAppSecretMissing":
    "로그인 서버에 클라이언트 시크릿이 필요해요. 이 서버의 로그인 앱에 클라이언트 시크릿을 입력한 후 다시 로그인하세요.",
  "error.backend.mcpCommandNotFound": "명령을 찾을 수 없어요: {command}",
  "error.backend.mcpProviderLimit":
    "이 에이전트는 정해진 수의 MCP 서버만 쓸 수 있어요. 이 서버를 쓰려면 에이전트에 필요 없는 MCP 서버를 꺼 주세요.",
  "error.backend.mcpRegistrationRefused":
    "로그인 서버가 아직 OpenBot을 앱으로 허용하지 않아요. 계정 문제가 아니에요. 로컬 MCP 서버처럼 다른 방법으로 연결하세요.",
  "error.backend.mcpRegistrationUnavailable":
    "로그인 서버가 OpenBot을 앱으로 등록할 수 없어요. 계정 문제가 아니에요. 연결하려면 마켓플레이스, 앱에서 이 서버를 저장한 다음 로그인 앱을 추가하세요.",
  "error.backend.mcpSignInAppNeeded":
    "로그인 서버가 OpenBot을 앱으로 등록할 수 없어요. 계정 문제가 아니에요. 연결하려면 마켓플레이스, 앱에서 이 서버를 열고 연결 테스트를 클릭한 다음 로그인 앱을 추가하세요.",
  "error.backend.mcpSignInAbandonedGeneric": "로그인이 중단되었어요.",
  "error.backend.mcpSignInForgotten": "MCP 로그인이 진행 중에 삭제되었어요.",
  "error.backend.mcpSignInAbandoned": "MCP 로그인이 중단되었어요.",
  "error.backend.mcpSignInNoBrowser": "이 MCP 로그인에서는 브라우저를 열 수 없어요.",
  "error.backend.mcpSignInNotWebPage": "로그인 주소가 웹 페이지가 아니에요.",
  "error.backend.mcpSignInRequired": "이 서버에 로그인해야 해요. 로그인을 선택해 브라우저에서 계속하세요.",
  "error.backend.mcpSignInOnHost": "이 서버에 로그인해야 해요. 호스트 컴퓨터의 OpenBot에서 로그인하세요.",
  "error.backend.mcpSignInNeedsHttps":
    "이 서버에 로그인해야 하는데, OpenBot은 https로만 로그인해요. URL을 {url}(으)로 변경하세요.",
  "error.backend.mcpSignInOtherAddress":
    "이 서버는 {url}에서만 로그인할 수 있습니다. URL을 이 주소로 바꾼 다음 다시 로그인하세요.",
  "error.backend.mcpSignInCancelled": "로그인이 취소되었어요.",
  "error.backend.mcpSignInTimedOut": "브라우저에서 로그인을 마치지 않았어요.",
  "error.backend.mcpSignInRefused": "로그인 페이지에서 접근을 거부했어요. 다시 로그인하세요.",
  "error.backend.mcpSignInResponseTimedOut": "로그인 응답이 제시간에 도착하지 않았어요.",
  "error.backend.mcpSignInMetadataUnreadable":
    "OpenBot이 이 서버의 로그인 정보를 읽을 수 없었어요. 서버 주소를 확인한 후 다시 시도해 주세요.",
  "error.backend.mcpSignInAnswerUnreadable":
    "로그인 서버가 OpenBot이 읽을 수 없는 응답을 보냈어요. 서비스에서 API 키나 토큰을 제공한다면 이 서버의 설정에 추가한 후 다시 연결을 테스트해 주세요.",
  "error.backend.mcpServerExited": "서버가 응답하기 전에 중지되었어요. 터미널에서 명령을 실행해 오류를 확인하세요.",
  "error.backend.mcpServerExitedWithOutput": "서버가 응답하기 전에 중지되었어요. 출력: {detail}",
  "error.backend.mcpServerDownloadFailed":
    "다운로드에 실패해서 서버가 시작되지 않았어요. 인터넷 연결을 확인한 다음 다시 시도하세요.",
  "error.backend.mcpServerFailedToStart": "서버가 시작되지 않았어요: {reason}",
  "error.backend.mcpServerProgramMissing":
    "OpenBot을 실행하는 컴퓨터에 MCP 서버 {name}의 프로그램이 설치되어 있지 않아서 OpenBot이 시작할 수 없었어요. 그 컴퓨터에 {name}을(를) 제공하는 앱을 설치하거나, 마켓플레이스, 앱에서 {name}을(를) 끄세요.",
  "error.backend.mcpServerToolSchemaUnsupported":
    "{provider}은(는) MCP 서버 {name}을(를) 사용할 수 없어요. 도구 {tool}의 입력 형식을 {provider}이(가) 지원하지 않기 때문이에요. {provider} 에이전트는 {name} 없이 작동해요. 다른 제공자의 에이전트는 계속 사용할 수 있어요.",
  "error.backend.mcpServerToolCheckPending":
    "{name}이(가) 도구 목록을 제때 보내지 않아서 {provider} 에이전트는 이 채팅에서 MCP 서버 {name}을(를) 사용하지 않아요. OpenBot이 도구를 확인한 뒤의 채팅에서는 {name}을(를) 사용할 수 있어요.",
  "error.backend.mcpServerStartAbandoned":
    "서버가 시작되기 전에 {provider}가 기다리기를 멈췄어요. 그래서 {provider} 에이전트는 이 서버의 도구를 받지 못해요.",
  "error.backend.mcpServerStoppedDuringCall": "MCP 서버가 이 호출에 응답하기 전에 멈췄어요.",
  "error.backend.mcpToolSchemaRefused":
    "이 서버의 도구 {tool}의 입력 형식을 이 제공자가 읽을 수 없어요. 다른 제공자의 에이전트는 계속 이 서버를 받아요.",
  "error.backend.mcpServerSignInForProvider":
    "{provider}이(가) MCP 서버 {name}을(를) 사용할 수 없었어요. 서버가 로그인을 요청해요. 마켓플레이스, 앱에서 {name}을(를) 열고 로그인을 선택해 주세요.",
  "error.backend.mcpServerKeyForProvider":
    "{provider}이(가) MCP 서버 {name}을(를) 사용할 수 없었어요. 서버가 키를 요청해요. 마켓플레이스, 앱에서 {name}을(를) 열고 편집을 선택한 뒤 헤더에 올바른 키를 입력해 주세요.",
  "error.backend.mcpServerFailedForProvider":
    "{provider}이(가) MCP 서버 {name}을(를) 시작할 수 없었어요. 마켓플레이스, 앱에서 {name}을(를) 열고 연결 테스트를 선택하면 원인을 확인할 수 있어요.",
  "error.backend.mcpServerFailedInProvider":
    "{provider}이(가) MCP 서버 {name}을(를) 시작할 수 없었어요. {provider}은(는) 이 서버의 도구를 사용할 수 없어요. {provider}은(는) 서버를 직접 시작하므로 OpenBot의 연결 테스트는 성공할 수 있어요. 새 채팅을 시작해 다시 시도하세요.",
  "error.backend.mcpServerTimedOutInProvider":
    "서버가 제시간에 응답하지 않아 {provider}이(가) MCP 서버 {name}을(를) 시작할 수 없었어요. 새 채팅을 시작해 다시 시도하세요.",
  "error.backend.mcpServerUnavailableInProvider":
    "서버를 지금 사용할 수 없어 {provider}이(가) MCP 서버 {name}을(를) 시작할 수 없었어요. 몇 분 기다린 후 새 채팅을 시작해 다시 시도하세요.",
  "error.backend.mcpServerUnreachableInProvider":
    "{provider}이(가) MCP 서버 {name}에 연결할 수 없었어요. 마켓플레이스, 앱에서 {name}을(를) 열고 주소가 올바른지, 서버가 실행 중인지 확인하세요. 그런 다음 새 채팅을 시작해 다시 시도하세요.",
  "error.backend.mcpServerProgramNotFoundForProvider":
    "OpenBot이 프로그램을 찾지 못해서 {provider}이(가) MCP 서버 {name}을(를) 시작할 수 없었어요. 새 채팅을 시작해서 다시 시도해 주세요. 그래도 시작되지 않으면 마켓플레이스, 앱에서 {name}을(를) 열고 편집을 선택한 뒤 명령을 확인해 주세요.",
  "error.backend.mcpServerNameConflictForProvider":
    "다른 MCP 서버가 {provider}에서 같은 이름을 쓰고 있어서 {provider}은(는) MCP 서버 {name}을(를) 사용할 수 없어요. 마켓플레이스, 앱에서 {name}을(를) 열고 편집을 선택한 뒤 다른 이름을 지정해 주세요.",
  "error.backend.mcpServerWorkingDirectoryForProvider":
    "{provider}은(는) 작업 폴더에서 서버를 시작할 수 없어서 MCP 서버 {name}을(를) 시작할 수 없어요. 다른 제공자의 에이전트는 계속 {name}을(를) 사용할 수 있어요.",
  "error.backend.mcpServerOverLimitForProvider":
    "{provider} 에이전트는 정해진 수의 MCP 서버만 쓸 수 있어서 MCP 서버 {name}을(를) 받지 못해요. {name}을(를) 쓰려면 에이전트에 필요 없는 MCP 서버를 꺼 주세요.",
  "error.backend.mcpServerConnectionForProvider":
    "OpenBot이 연결을 준비할 수 없어서 {provider}이(가) MCP 서버 {name}을(를) 사용할 수 없었어요. OpenBot을 다시 시작한 후 시도해 주세요.",
  "error.backend.githubToolsNotStarted":
    "GitHub가 응답하지 않아 {provider}이(가) GitHub 도구를 가져올 수 없었어요. 마켓플레이스, 앱에서 GitHub를 열고, 요청하면 다시 연결하세요. 그런 다음 새 채팅을 시작해 다시 시도하세요.",
  "error.backend.computerUseNotStarted":
    "{provider}이(가) 컴퓨터 제어를 시작하지 못해서 지금은 에이전트가 다른 앱을 사용할 수 없어요. 새 채팅을 시작해서 다시 시도하세요. 다시 실패하면 OpenBot을 다시 시작하고 설정, 컴퓨터 제어에서 설정 상태를 확인하세요.",
  "error.backend.mcpOAuthProxyUnavailable":
    "OpenBot이 이 서버용 로컬 로그인 연결을 시작할 수 없었어요. OpenBot을 다시 시작한 후 시도해 주세요.",
  "error.backend.mcpOAuthSignInNeeded":
    "이 MCP 서버의 로그인이 종료되었어요. 사용자가 OpenBot에서 다시 로그인해야 해요.",
  "error.backend.mcpServerUnreachable": "OpenBot이 서버에 연결할 수 없었어요. URL과 네트워크를 확인하세요.",
  "error.backend.mcpServerCertificateUntrusted":
    "OpenBot이 이 서버의 보안 인증서를 신뢰하지 않아요. OpenBot을 실행하는 컴퓨터가 이 인증서를 신뢰하는지 확인하세요. OpenBot을 시작한 후에 신뢰하도록 설정했다면, 그 컴퓨터에서 OpenBot을 종료하고 다시 여세요.",
  "error.backend.mcpLocalServerOff":
    "이 컴퓨터의 {address}에서 응답하는 서버가 없어요. 서버를 시작하거나 서버를 실행하는 앱에서 켠 후 다시 시도해 주세요.",
  "error.backend.mcpServerBlocked":
    "이 컴퓨터가 서버 연결을 차단했어요. 방화벽이나 보안 소프트웨어를 확인한 후 다시 시도해 주세요.",
  "error.backend.mcpServerIncompatible":
    "이 주소에서 응답은 있지만 Streamable HTTP 기반 MCP 서버가 아니에요. URL을 확인하고 서버를 실행하는 앱을 업데이트하세요.",
  "error.backend.mcpServerKeyNotAccepted": "서버가 API 키를 받아들이지 않았어요. 키를 확인한 다음 다시 시도하세요.",
  "error.backend.mcpRemoteBridge":
    "{reason} 이 명령은 mcp-remote 브리지를 실행해요. 대신 Streamable HTTP를 선택하고 URL {url}을(를) 사용하면 OpenBot이 로그인해 줘요.",
  "error.backend.oauthNotHttps": "OAuth 엔드포인트 {origin}이(가) https가 아니어서 자격 증명을 보내지 않았어요.",
  "error.backend.oauthTooManyRedirects": "OAuth 엔드포인트가 너무 많이 리디렉션했어요.",
  "error.backend.oauthRedirectOrigin": "OAuth 엔드포인트가 {origin}(으)로 리디렉션해서 자격 증명을 전달하지 않았어요.",
  "error.backend.oauthTimedOut": "OAuth 엔드포인트 {origin}에서 제시간에 응답이 오지 않았어요.",
  "error.backend.oauthResponseTooLarge": "OAuth 엔드포인트 {origin}이(가) 너무 큰 응답을 보냈어요.",
  "error.backend.oauthResponseUnreadable": "OAuth 엔드포인트 {origin}의 응답을 읽을 수 없었어요.",
  "error.backend.mcpOAuthPrivateEndpoint":
    "OAuth 엔드포인트 {origin}은(는) 사설 네트워크에 있지만 MCP 서버는 공개 서버여서 자격 증명을 보내지 않았어요.",
  "error.backend.sidebarSectionLimit": "서버 하나에는 사이드바 섹션을 최대 {limit}개까지 둘 수 있어요.",
  "error.backend.sectionNameRequired": "섹션 이름이 필요해요.",
  "error.backend.sectionNameTooLong": "섹션 이름이 너무 길어요.",
  "error.backend.sidebarFolderTooDeep": "폴더는 3단계까지만 만들 수 있습니다.",
  "error.backend.sidebarFolderMoveInvalid": "이 폴더는 그곳으로 옮길 수 없습니다.",
  "error.backend.libraryFolderName": "폴더 이름은 1~{limit}자여야 해요.",
  "error.backend.libraryFolderLimit": "서버 하나에는 라이브러리 폴더를 최대 {limit}개까지 둘 수 있어요.",
  "error.backend.libraryFolderFileLimit": "라이브러리 폴더에 파일이 너무 많아요.",
  "error.backend.libraryFolderTooDeep": "라이브러리 폴더는 {limit}단계까지만 만들 수 있어요.",
  "error.backend.libraryFolderGone": "폴더가 없거나 이미 삭제되었어요.",
  "error.backend.libraryFolderOtherAgent": "파일은 해당 에이전트의 폴더에만 넣을 수 있어요.",
  "error.backend.libraryFolderMoveInvalid": "이 폴더는 그곳으로 옮길 수 없어요.",
  "error.backend.dashboardCardLimit": "대시보드에는 카드를 {limit}개까지만 둘 수 있어요.",
  "error.backend.dashboardCardGone": "카드가 없거나 이미 삭제되었어요.",
  "error.backend.customWidgetLimit": "이 서버에는 홈 화면 위젯을 {limit}개까지만 저장할 수 있습니다.",
  "error.backend.customWidgetGone": "위젯이 없거나 이미 삭제되었습니다.",
  "error.backend.customWidgetPictureGone": "위젯 사진이 없거나 이미 바뀌었습니다.",
  "error.backend.dashboardCardSize": "카드를 이 크기로 할 수 없어요.",
  "error.backend.dashboardChart": "카드의 차트가 올바르지 않아요.",
  "error.backend.dashboardContent": "카드 제목이나 내용이 비어 있거나 너무 길어요.",
  "error.backend.dashboardRefresh": "자동 업데이트에는 명령과 10초에서 1일 사이의 간격이 필요해요.",
  "error.backend.dashboardPageLimit": "대시보드에는 페이지를 {limit}개까지만 둘 수 있어요.",
  "error.backend.dashboardPageGone": "페이지가 없거나 이미 삭제되었어요.",
  "error.backend.dashboardPagePublishUnavailable": "페이지를 게시하려면 OpenBot에 로그인하세요.",
  "error.backend.dashboardPageContent":
    "페이지 제목이나 본문이 비어 있거나 너무 길어요. 또는 출처나 루틴이 올바르지 않아요.",
  "error.backend.dashboardPageMasked":
    "OpenBot은 페이지를 보여 줄 때 비밀 값을 숨기므로 {field} 텍스트의 {line}번째 줄, {column}번째 문자부터 일부가 숨겨져요. 그곳에서 저장된 비밀번호, PIN 또는 키가 단어나 색상의 일부이거나, 필드 이름이 key 같은 비밀 이름일 수 있어요. 그 부분을 바꾼 다음 페이지를 다시 작성하세요.",
  "error.backend.workflowFolderLimit": "서버 하나에는 워크플로 폴더를 최대 {limit}개까지 둘 수 있어요.",
  "error.backend.workflowFolderPlacementLimit": "폴더에 있는 워크플로가 너무 많아요.",
  "error.backend.sectionNameDuplicate": "섹션 이름은 고유해야 해요.",
  "error.backend.directMessageRequired": "먼저 메시지를 작성하세요.",
  "error.backend.directMessageTooLong": "다이렉트 메시지는 최대 {limit}자까지 쓸 수 있어요.",
  "error.backend.directMessageSelf": "자기 자신에게 다이렉트 메시지를 보낼 수 없어요.",
  "error.backend.readBoundaryUnavailable": "읽기 경계를 더 이상 사용할 수 없어요.",
  "error.backend.sharedFileOutside": "공유 파일은 공유 디렉터리 안에 있어야 해요.",
  "error.backend.sharedPathIsFolder": "공유 경로가 파일이 아니라 폴더예요.",
  "error.backend.pathIsFolder":
    "이 링크는 파일이 아니라 폴더를 가리킵니다. 폴더 안의 파일 링크를 에이전트에게 요청하세요.",
  "error.backend.spreadsheetTooLarge": "이 통합 문서는 너무 커서 여기에서 편집할 수 없습니다. 다른 앱에서 여세요.",
  "error.backend.spreadsheetSheetMissing": "이 시트가 더 이상 통합 문서에 없습니다. 파일을 다시 여세요.",
  "error.backend.spreadsheetEditFailed": "OpenBot이 이 통합 문서를 변경할 수 없습니다.",
  "error.backend.sharedPathNotFile": "공유 경로가 파일이 아니에요.",
  "error.backend.workspaceFileOutside": "워크스페이스 파일은 에이전트 워크스페이스 안에 있어야 해요.",
  "error.backend.workspacePathNotFile": "워크스페이스 경로가 파일이 아니에요.",
  "error.backend.workspacePathNotDirectory": "워크스페이스 경로가 폴더가 아니에요.",
  "error.backend.workspacePathMissing": "에이전트 워크스페이스 {root}의 {path}에 아무것도 없어요.",
  "error.backend.workspacePathMissingForMember": "에이전트 워크스페이스의 {path}에 아무것도 없어요.",
  "error.backend.useChannelTaskControls": "이 배정에는 채널 작업 컨트롤을 사용하세요.",
  "error.backend.editFinished": "이 수정은 이미 끝났어요.",
  "error.backend.editCancelled": "이 수정이 취소되어 메시지는 원래 내용을 유지해요.",
  "error.backend.editSaved": "이 수정은 이미 저장되었어요.",
  "error.backend.editSavedDifferent":
    "이 수정은 다른 내용으로 이미 저장되었어요. 회원님의 변경 사항은 저장되지 않았어요.",
  "error.backend.useChannelTaskControlsWork": "채널 작업에는 채널 작업 컨트롤을 사용하세요.",
  "error.backend.steerTurnChanged": "이 메시지로 방향을 지시하기 전에 진행 중인 턴이 바뀌었어요.",
  "error.backend.steerUnsupported": "이 제공자는 실행 중인 턴에 방향을 지시할 수 없어요. 메시지는 대기열에 남아요.",
  "error.backend.steerRoutineRun": "지금 루틴이 실행 중이에요. 메시지는 대기열에 남아 있다가 루틴이 끝난 후 시작돼요.",
  "error.backend.steerQueuedOnly": "대기 중인 메시지만 방향 지시에 사용할 수 있어요.",
  "error.backend.promptInactive": "이 프롬프트는 더 이상 활성 상태가 아니에요.",
  "error.backend.promptAnswerMismatch": "프롬프트 답변이 진행 중인 질문과 맞지 않아요.",
  "error.backend.uiBlockAnswerInvalid": "이 답변은 에이전트의 블록과 맞지 않아요.",
  "error.backend.uiBlockActionNotAllowed": "서버 소유자 또는 관리자만 이 작업을 선택할 수 있어요.",
  "error.backend.approvalInactive": "이 승인은 더 이상 활성 상태가 아니에요.",
  "error.backend.feedbackNeedsPhone":
    "이 신고는 OpenBot 휴대폰 앱에서만 보낼 수 있어요. 휴대폰의 버전과 지원 로그를 추가하기 때문이에요. 휴대폰에서 이 채팅을 열어 주세요. 거기서도 이 메시지가 보이면 휴대폰 앱을 업데이트해 주세요.",
  "error.backend.takeoverInactive": "이 브라우저 제어권 가져오기는 더 이상 활성 상태가 아니에요.",
  "error.backend.authSubmitting": "인증을 이미 제출하는 중이에요.",
  "error.backend.apiKeyListFailed": "OpenBot이 저장된 API 키를 읽을 수 없었어요.",
  "error.backend.apiKeySaveFailed": "OpenBot이 API 키를 저장할 수 없었어요. 다시 시도해 주세요.",
  "error.backend.apiKeySaving": "API 키를 이미 저장하는 중이에요.",
  "error.backend.apiKeyAnswerUnreadable":
    "OpenBot이 API 키를 읽지 못했어요. 8,000자 이하의 키를 입력하고 키를 사용할 대상을 선택하세요.",
  "error.backend.authRequestInactive": "이 보안 인증 요청은 더 이상 활성 상태가 아니에요.",
  "error.backend.secureAuthUnavailable": "보안 인증을 사용할 수 없어요.",
  "error.backend.browserUrlRequired": "브라우저 URL이 필요해요.",
  "error.backend.browserUrlTooLong": "브라우저 URL이 너무 길어요.",
  "error.backend.browserTabLimit": "브라우저에는 탭을 최대 {limit}개까지 열 수 있어요.",
  "error.backend.browserProfileMissing":
    "이 에이전트의 브라우저 프로필이 더 이상 없어요. 에이전트 설정에서 다른 프로필을 선택하세요.",
  "error.backend.browserProfileNotFound": "이 브라우저 프로필은 더 이상 없어요.",
  "error.backend.browserProfileNameTaken": "같은 이름의 브라우저 프로필이 이미 있어요.",
  "error.backend.browserSessionInUse": "탭 하나가 아직 이 브라우저 세션을 사용 중이에요. 다시 시도해 주세요.",
  "error.backend.browserProfileLimit": "브라우저 프로필은 최대 {limit}개까지 만들 수 있어요.",
  "error.backend.browserProxyNotFound": "이 프록시는 더 이상 없어요.",
  "error.backend.browserProxyAddressInvalid":
    "socks5://host:1080 또는 http://user:password@host:3128 같은 프록시 주소를 입력하세요.",
  "error.backend.browserProxyLimit": "프록시는 최대 {limit}개까지 만들 수 있어요.",
  "error.backend.browserProxyTaken": "이 주소를 사용하는 프록시가 이미 있어요.",
  "error.backend.browserProxyChanged": "이 프록시를 연 뒤에 변경되었어요. 다시 확인한 다음 다시 시도해 주세요.",
  "error.backend.browserProxyUnreachable": "프록시 {name}이(가) 응답하지 않아 페이지를 열지 못했어요.",
  "error.backend.browserProxySignInRefused": "프록시 {name}이(가) 로그인을 거부해 페이지를 열지 못했어요.",
  "error.backend.browserSystemProxyFailed":
    "OpenBot을 실행하는 컴퓨터 설정의 프록시가 응답하지 않거나 연결을 거부해 페이지를 열지 못했어요. 그 컴퓨터의 프록시 설정을 확인하세요.",
  "error.backend.browserSystemProxyOrSiteClosed":
    "사이트 또는 OpenBot을 실행하는 컴퓨터 설정의 프록시가 응답 없이 연결을 닫아 페이지를 열지 못했어요. 어떤 사이트도 열리지 않으면 그 컴퓨터의 프록시 설정을 확인하세요.",
  "error.backend.browserProfileProxyOrSiteClosed":
    "사이트 또는 이 브라우저 프로필의 프록시가 응답 없이 연결을 닫아 페이지를 열지 못했어요. 어떤 사이트도 열리지 않으면 프로필의 프록시를 확인하세요.",
  "error.backend.browserProxyComputerUnreachable":
    "이 프로필이 사용하는 컴퓨터가 응답하지 않아 페이지를 열지 못했어요.",
  "error.backend.browserProxyMemberComputerOffline":
    "{name}의 컴퓨터가 오프라인이라 페이지를 열지 못했어요. 그 컴퓨터에서 OpenBot을 여세요. 소유자나 관리자는 이 브라우저 프로필의 프록시를 '자동'으로 바꿀 수도 있어요.",
  "error.backend.browserProxyComputerOffline":
    "이 프로필이 사용하는 컴퓨터가 오프라인이라 페이지를 열지 못했어요. 그 컴퓨터에서 OpenBot을 여세요. 소유자나 관리자는 이 브라우저 프로필의 프록시를 '자동'으로 바꿀 수도 있어요.",
  "error.backend.browserProxyComputerSiteNotFound":
    "이 프로필이 사용하는 컴퓨터가 이 사이트를 찾지 못해 페이지를 열지 못했어요. 주소를 확인하세요. 어떤 사이트도 열리지 않으면 그 컴퓨터의 인터넷 연결을 확인하세요.",
  "error.backend.browserProxyComputerSiteNoAnswer":
    "이 사이트가 이 프로필이 사용하는 컴퓨터에 응답하지 않아 페이지를 열지 못했어요. 나중에 다시 시도하세요. 어떤 사이트도 열리지 않으면 그 컴퓨터의 인터넷 연결을 확인하세요.",
  "error.backend.browserProxyComputerLocalAddress":
    "이 프로필이 사용하는 컴퓨터는 공개 사이트만 열어요. 로컬 네트워크의 주소는 열지 않아 페이지를 열지 못했어요.",
  "error.backend.browserCertificateUntrusted": "이 사이트의 보안 인증서를 신뢰할 수 없어 페이지를 열지 못했어요.",
  "error.backend.browserLowMemory":
    "이 서버의 메모리가 부족해서 브라우저에서 탭을 더 열 수 없어요. 탭을 닫거나 다른 에이전트가 끝날 때까지 기다리세요.",
  "error.backend.browserNoMemory":
    "이 서버의 메모리가 거의 없어서 지금은 브라우저에서 탭을 열 수 없어요. 다른 에이전트가 끝난 뒤 다시 시도하세요.",
  "error.backend.browserOpenFailed": "{url}을(를) 열 수 없어요: {reason}",
  "error.backend.popupSecureInput":
    "보안 입력 중에는 팝업이 차단돼요. 보안 입력을 마치거나 취소한 후 페이지에서 다시 시도하세요.",
  "error.backend.popupUnsupportedType":
    "이 팝업 유형은 지원하지 않아요. 페이지의 일반 링크나 로그인 버튼을 사용하세요.",
  "error.backend.popupUnsupportedAddress":
    "이 팝업은 지원하지 않는 주소를 사용해요. 페이지에서 HTTP 또는 HTTPS 로그인 옵션을 사용하세요.",
  "error.backend.popupTabLimit": "브라우저 탭 한도에 도달했어요. 탭을 닫은 후 페이지에서 다시 시도하세요.",
  "error.backend.popupLoadFailed": "팝업을 불러올 수 없어요. 원래 페이지에서 로그인을 다시 시도하세요.",
  "error.backend.browserTabNotFound": "브라우저 탭을 찾을 수 없어요.",
  "error.backend.authActive": "인증이 이미 진행 중이에요.",
  "error.backend.authWebPageRequired": "보안 인증에는 HTTP/HTTPS가 필요해요.",
  "error.backend.authDigitsRange": "인증 코드는 4~12자리여야 해요.",
  "error.backend.authExpired": "인증 요청이 만료되었어요.",
  "error.backend.authDigitsRequired": "요청된 자릿수만큼 숫자를 입력하세요.",
  "error.backend.browserViewProtected": "인증 중에는 브라우저 보기가 보호돼요.",
  "error.backend.browserPreviewPageChanged": "미리보기 중에 브라우저 페이지가 바뀌었어요. 다시 시도해 주세요.",
  "error.backend.browserInputProtected": "인증 중에는 브라우저 입력이 보호돼요.",
  "error.backend.mcpServerHttpCredentials": "서버가 {status}(으)로 응답했어요. API 키나 다른 자격 증명을 확인하세요.",
  "error.backend.mcpServerHttpUrl":
    "서버가 {status}(으)로 응답했어요. URL을 확인하세요. 링크가 잘못되었거나 만료되었거나 삭제되었을 수 있어요.",
  "error.backend.mcpServerTemporaryFailure": "{host}에 지금 문제가 있어요. 몇 분 후에 다시 시도하세요.",
  "error.backend.mcpServerBlocksNetwork":
    "{host}에서 OpenBot을 실행하는 컴퓨터의 네트워크 연결을 차단하고 있어요. 다시 로그인해도 해결되지 않아요. 나중에 다시 시도하거나 다른 네트워크를 사용하세요.",
  "error.backend.mcpServerBearerKey":
    "이 서버는 로그인이 아니라 API 키를 사용해요. 헤더에서 키를 Authorization으로, 값을 Bearer, 공백, API 키 순서로 입력하세요.",
  "error.backend.mcpSignInAppUrl": "로그인 앱에는 올바른 서버 URL이 필요해요.",
  "error.backend.mcpSignInAppClientId": "로그인 앱의 클라이언트 ID를 입력하세요.",
  "error.backend.mcpSignInAppIssuerChanged":
    "이 MCP 서버의 로그인 서버가 바뀌어서 OpenBot이 로그인 앱을 보내지 않았어요. 변경이 맞다면 로그인 앱을 제거한 후 다시 추가하세요.",
  "error.backend.mcpSignInAppNoServer": "로그인 앱을 추가하기 전에 이 MCP 서버를 URL 서버로 저장하세요.",
  "error.backend.mcpSignInAppUnavailable": "이 컴퓨터에서는 로그인 앱을 보관할 수 없어요.",
  "error.backend.taskMoveRefused": "이 에이전트에게만 보낸 메시지만 작업으로 실행할 수 있어요.",
  "error.backend.taskNotFound": "이 작업을 사용할 수 없어요.",
  "error.backend.taskClosed": "이 작업은 닫혀 있어요. 메시지를 보내려면 다시 여세요.",
  "error.backend.taskStillRunning": "이 작업이 아직 실행 중이에요. 중지될 때까지 기다린 후 닫으세요.",
  "error.backend.threadNotFound": "이 스레드를 사용할 수 없어요.",
  "error.backend.threadStillRunning": "이 스레드가 아직 실행 중이에요. 중지한 다음 다시 시도하세요.",
  "error.backend.threadArchived": "이 스레드는 보관되어 있어요. 메시지를 보내려면 복원하세요.",
  "error.backend.threadTitleRequired": "스레드에 짧은 제목을 지정하세요.",
  "error.backend.threadOpenLimitReached":
    "이 에이전트에는 열린 스레드가 {count}개 있어요. 스레드 하나를 보관한 후 다른 스레드를 시작하거나 복원하세요.",
  "error.backend.threadRemoteUnsupported": "스레드는 이 컴퓨터의 에이전트에서만 사용할 수 있어요.",
  "error.backend.branchSourceBusy": "이 채팅을 분기하기 전에 현재 턴을 중지하세요.",
  "error.backend.branchMessageNotFound": "에이전트의 완료된 답변에서만 분기할 수 있어요.",
  "error.backend.branchRemoteUnsupported": "분기는 이 컴퓨터의 에이전트에서만 사용할 수 있어요.",
  "error.backend.feedbackWithdrawRemoteUnsupported": "이 보고서를 삭제하려면 에이전트에게 요청하세요.",
  "error.backend.threadMoveRefused": "이 에이전트에게만 보낸 메시지만 새 스레드에서 실행할 수 있어요.",
  "error.backend.taskTitleRequired": "작업에 짧은 제목을 지정하세요.",
  "error.backend.taskToolInvalid": "작업에 120자 이하의 제목과 할 일을 설명하는 지시문을 지정하세요.",
  "error.backend.taskControlInvalid": "시작한 작업의 taskId를 지정하세요. 메시지에는 텍스트도 필요해요.",
  "error.backend.taskOwnChatOnly":
    "작업은 자신의 채팅에서만 시작할 수 있어요. 채널, 메시징 대화, 다른 작업에서는 시작할 수 없어요.",
  "error.backend.taskUnfinishedLimit":
    "이 에이전트에는 이미 끝나지 않은 작업이 {count}개 있어요. 그중 하나가 끝나면 다른 작업을 시작하세요.",
  "error.backend.taskOpenLimitReached":
    "이 에이전트에는 열린 작업이 {count}개 있어요. 작업 하나를 닫은 후 다른 작업을 시작하거나 여세요.",
  "error.backend.taskRemoteUnsupported": "작업은 이 컴퓨터의 에이전트에서만 사용할 수 있어요.",
  "error.backend.taskMessageFailed": "OpenBot이 작업에 메시지를 보낼 수 없었어요. 나중에 다시 시도하세요.",
  "error.backend.taskStartFailed": "OpenBot이 작업을 시작할 수 없었어요. 대신 이 턴에서 작업을 처리하세요.",
  "error.backend.uiBlockActionRunning": "OpenBot이 아직 처리 중입니다. 끝날 때까지 기다리세요.",
  "error.backend.gmailDraftChanged":
    "OpenBot이 표시한 후 초안이 바뀌어 보내지 않았습니다. 에이전트에게 다시 표시해 달라고 요청하세요.",
  "error.backend.gmailSendFailed": "Gmail이 초안을 보내지 않았습니다: {reason}",
  "error.backend.outlookSendFailed": "Outlook이 초안을 보내지 않았습니다: {reason}",
  "error.backend.memorySourceSignedOut":
    "이 에이전트는 {name}에 로그인되어 있지 않습니다. 사용자에게 설정에서 다시 로그인해 달라고 요청하세요.",
  "error.backend.memorySourceUnavailable":
    "이 에이전트에서 {name}을(를) 사용할 수 없습니다. 사용자에게 설정에서 다시 연결해 달라고 요청하세요.",
  "error.backend.webhookDomainInvalid": "도메인 이름을 입력하세요. 예: hooks.example.com.",
  "error.backend.webhookDomainUnreachable":
    "OpenBot이 https://{domain}에 연결하지 못했습니다. DNS 레코드와 TLS 인증서를 확인한 후 다시 시도하세요.",
  "error.backend.webhookDomainNotForwarded":
    "{domain}이(가) 웹훅 요청을 변경하지 않고 hooks.openbot.run으로 보내지 않습니다. 프록시를 확인한 후 다시 시도하세요.",
  "error.backend.dashboardPageChanged": "대시보드 페이지가 변경되었습니다. 확인하고 다시 시도하세요.",
} as const satisfies PartialTranslation<typeof source>;
