import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/provider";

export const messages = {
  "error.provider.mcpConfig":
    "OpenBot이 Codex 구성에 MCP 서버를 등록할 수 없었어요. Codex config.toml이 올바르고 쓰기 가능한지 확인한 후 OpenBot을 다시 시작하세요.",
  "error.provider.computerUseConfig":
    "OpenBot이 Codex 구성에 컴퓨터 제어를 등록할 수 없었어요. Codex config.toml이 올바르고 쓰기 가능한지 확인한 후 OpenBot을 다시 시작하세요. 에이전트 설정에서 컴퓨터 제어를 끄면 그 기능 없이 계속할 수 있어요.",
  "error.provider.codexUnresponsive": "Codex가 응답하지 않아 OpenBot이 프로세스를 종료했습니다.",
  "error.provider.acpUnresponsive": "{provider}가 제시간에 응답하지 않아 OpenBot이 프로세스를 종료했습니다.",
  "error.provider.acpSignInLost":
    "{provider}의 로그인이 끊어져 OpenBot이 프로세스를 종료했습니다. 메시지를 다시 보내세요.",
  "error.provider.acpRefusedUntilRestart":
    "{provider}이(가) 메시지를 거부하여 OpenBot이 프로세스를 종료했습니다. 메시지를 다시 보내세요.",
  "error.provider.acpServerLost": "{provider}의 연결이 끊겼습니다. 메시지를 다시 보내세요.",
  "error.provider.acpServerLostEnded": "{provider}의 연결이 끊겨 OpenBot이 프로세스를 종료했습니다.",
  "error.provider.acpSettingsTimedOut": "{provider}가 제시간에 응답하지 않았습니다. 잠시 후 다시 시도하세요.",
  "error.provider.acpPlanUsedUp":
    "{provider} 요금제 사용량을 모두 사용했습니다. 다른 모델을 선택하거나 {provider} 요금제를 업그레이드하세요.",
  "error.provider.acpMcpNotLoaded":
    "{provider}가 OpenBot 도구를 불러오지 않아 이 에이전트는 도구를 사용하거나 팀원에게 연락할 수 없습니다. {provider} 팀 정책이 로컬 MCP 서버를 차단할 수 있습니다. 팀 관리자에게 허용을 요청한 다음 다시 시도하세요.",
  "error.provider.acpToolsNotLoaded":
    "{provider}가 OpenBot 도구 없이 이 메시지를 실행해서 에이전트가 팀원에게 연락하거나 브라우저를 사용하거나 파일을 첨부할 수 없었습니다. 다시 시도하세요.",
  "error.provider.acpOwnMcpServerFailed":
    "{provider}가 MCP 서버 {name}을(를) 시작하지 못해 응답이 중단되었습니다. 이 서버는 OpenBot이 아니라 사용자의 {provider} 설정에 있습니다. 그곳에서 서버를 제거하거나 고친 다음 새 채팅을 시작하세요.",
  "error.provider.endpointsReadOnly":
    "저장된 엔드포인트가 더 새로운 버전의 OpenBot에서 작성되었거나 파일을 읽을 수 없어요. 변경하려면 OpenBot을 업데이트하세요.",
  "error.provider.endpointNoSecureStorage":
    "이 컴퓨터에는 보안 저장소가 없어서 API 키나 헤더를 저장할 수 없어요. 제거하거나 자격 증명이 필요 없는 엔드포인트를 사용하세요.",
  "error.provider.endpointDuplicate":
    "이 제공자 ID의 엔드포인트가 이미 저장되어 있어요. 먼저 제거하거나 다른 ID를 사용하세요.",
  "error.provider.endpointNotSaved": "이 엔드포인트는 저장되지 않았어요. 목록을 새로 고친 후 다시 시도해 주세요.",
  "error.provider.endpointKeyForNewAddress":
    "주소의 호스트나 포트가 바뀌었어요. 저장된 값이 새 주소로 전송되지 않도록 API 키와 헤더를 다시 입력하세요.",
  "error.provider.endpointSecretUnreadable":
    "이 컴퓨터에서 저장된 API 키와 헤더를 읽을 수 없어요. 아무것도 잃지 않도록 API 키와 헤더를 다시 입력하세요.",
  "error.provider.discoveryTimeout": "{host}이(가) 제시간에 응답하지 않았어요.",
  "error.provider.discoveryUnreachable": "OpenBot이 {host}에 연결할 수 없었어요.",
  "error.provider.discoveryRedirect": "{host}이(가) 리디렉션을 보냈어요. 서버의 최종 주소를 입력하세요.",
  "error.provider.discoveryRefused": "{host}이(가) 요청을 거부했어요. API 키와 헤더를 확인하세요.",
  "error.provider.discoveryHttp": "{host}이(가) HTTP {status}(으)로 응답했어요.",
  "error.provider.discoveryTooLarge": "{host}의 모델 목록이 너무 커요.",
  "error.provider.discoveryInvalid": "{host}이(가) OpenAI 호환 모델 목록을 보내지 않았어요.",
  "error.provider.detectionSettingsReadOnly":
    "감지 설정이 더 새로운 버전의 OpenBot에서 작성되었거나 파일을 읽을 수 없어요. 변경하려면 OpenBot을 업데이트하세요.",
  "error.provider.detectionEntryInvalid":
    "주소는 비밀번호가 없는 http:// 또는 https:// URL이어야 하고, 폴더는 절대 경로여야 해요.",
  "error.provider.detectionEntriesTooMany": "주소나 폴더가 너무 많아요.",
  "error.provider.credentialFileUnreadable": "제공자 자격 증명 파일을 읽을 수 없어요.",
  "error.provider.credentialFileTooLarge": "제공자 자격 증명 파일이 너무 커요.",
  "error.provider.environmentNameInvalid":
    "{name}은(는) 올바른 변수 이름이 아니에요. 영문자, 숫자, _를 쓰고 숫자로 시작하지 마세요.",
  "error.provider.environmentNameReserved": "OpenBot이 이 공급자의 {name}을(를) 설정해요. 이 변수를 제거하세요.",
  "error.provider.environmentNameDuplicate": "{name}이(가) 목록에 두 번 이상 있어요.",
  "error.provider.environmentValueTooLong": "{name}의 값이 너무 길어요.",
  "error.provider.environmentTooMany": "공급자는 변수를 최대 {limit}개까지 가질 수 있어요.",
  "error.provider.environmentSecretsTooLarge":
    "민감한 값들을 합치면 너무 길어요. 더 짧게 하거나 개수를 줄여 저장하세요.",
  "error.provider.archiveSpecialFile": "런타임 아카이브에 링크 또는 특수 파일이 있어요.",
  "error.provider.archiveUnsafePath": "런타임 아카이브에 안전하지 않은 경로가 있어요.",
  "error.provider.runtimeSpecialFile": "런타임에 링크 또는 특수 파일이 있어요.",
  "error.provider.codexArchivePath": "Codex 아카이브에 예상하지 못한 경로가 있어요.",
  "error.provider.codexVersionUnexpected": "예상하지 못한 Codex 런타임 버전이에요.",
  "error.provider.claudeArchivePath": "Claude 아카이브에 예상하지 못한 경로가 있어요.",
  "error.provider.claudePackageMismatch": "Claude 패키지가 런타임 카탈로그와 일치하지 않아요.",
  "error.provider.claudeChecksum": "Claude 런타임 체크섬이 일치하지 않아요.",
  "error.provider.claudeLicenseChecksum": "Claude 라이선스 체크섬이 일치하지 않아요.",
  "error.provider.opencodeArchivePath": "OpenCode 아카이브에 예상하지 못한 경로가 있어요.",
  "error.provider.opencodePackageMismatch": "OpenCode 패키지가 런타임 카탈로그와 일치하지 않아요.",
  "error.provider.opencodeChecksum": "OpenCode 런타임 체크섬이 일치하지 않아요.",
  "error.provider.opencodeLicenseChecksum": "OpenCode 라이선스 체크섬이 일치하지 않아요.",
  "error.provider.grokChecksum": "Grok 런타임 체크섬이 일치하지 않아요.",
  "error.provider.grokLicenseChecksum": "Grok 라이선스 체크섬이 일치하지 않아요.",
  "error.provider.grokNoticesChecksum": "Grok 고지문 체크섬이 일치하지 않아요.",
  "error.provider.bunArchivePath": "Bun 아카이브에 예상하지 못한 경로가 있어요.",
  "error.provider.bunPackageMismatch": "Bun 패키지가 런타임 카탈로그와 일치하지 않아요.",
  "error.provider.bunChecksum": "Bun 런타임 체크섬이 일치하지 않아요.",
  "error.provider.bunLicenseChecksum": "Bun 라이선스 체크섬이 일치하지 않아요.",
  "error.provider.bunxDamaged": "Bun 패키지 관리자 실행기가 없거나 손상되었어요.",
  "error.provider.releaseSourcesUnreachable":
    "OpenBot이 제공자 릴리스 소스에 연결할 수 없었어요. 연결을 확인한 후 다시 시도해 주세요.",
  "error.provider.runtimesUnsupported": "이 플랫폼에서는 제공자 런타임을 사용할 수 없어요.",
  "error.provider.closing": "OpenBot이 종료되는 중이에요.",
  "error.provider.removeWhileOn": "다운로드를 삭제하기 전에 제공자를 끄세요.",
  "error.provider.removeWhileDownloading": "다운로드가 끝난 뒤 삭제하세요.",
  "error.provider.removeIncomplete": "다른 프로그램이 이 CLI의 파일을 사용하고 있어요. 닫은 뒤 다시 시도하세요.",
  "error.provider.removeDownloadsFailed": "{providers}의 CLI 다운로드를 제거할 수 없었어요.",
  "error.provider.cliOverride": "OpenBot에서 업데이트하기 전에 명시적인 CLI 경로 재정의를 제거하세요.",
  "error.provider.runtimeUpdateIncomplete": "런타임 업데이트가 완료되지 않았어요.",
  "error.provider.downloadHttp": "런타임 다운로드가 HTTP {status}(으)로 실패했어요.",
  "error.provider.downloadNoData": "런타임 다운로드에서 데이터가 반환되지 않았어요.",
  "error.provider.downloadStalled":
    "1분 동안 데이터가 도착하지 않아 다운로드가 중지되었습니다. 인터넷 연결을 확인한 다음 다시 시도하세요.",
  "error.provider.downloadUnreachable":
    "OpenBot이 런타임 파일을 다운로드하지 못했습니다. 인터넷 연결을 확인한 다음 다시 시도하세요.",
  "error.provider.downloadSize": "런타임 다운로드의 크기가 예상과 달라요.",
  "error.provider.downloadIntegrity": "런타임 다운로드가 무결성 검사에 실패했어요.",
  "error.provider.runtimeReplacing": "다른 인스턴스가 런타임을 교체하는 중이어서 설치할 수 없었어요.",
  "error.provider.runtimeFilesInUse":
    "다른 프로그램이 런타임 파일을 열고 있어서 설치할 수 없었어요. 해당 프로그램을 닫은 후 다시 시도해 주세요.",
  "error.provider.runtimeInstallFailed":
    "다운로드는 완료되었지만 OpenBot이 파일을 설치하지 못했어요. 백신 프로그램이나 다른 프로그램이 파일을 차단할 수 있어요. 다시 시도해 주세요.",
  "error.provider.runtimeSetupFailed": "OpenBot이 설정을 마치지 못했어요. 다시 시도해 주세요.",
  "error.provider.metadataHttp": "런타임 메타데이터 다운로드가 HTTP {status}(으)로 실패했어요.",
  "error.provider.metadataIntegrity": "런타임 메타데이터가 무결성 검사에 실패했어요.",
  "error.provider.diskSpace": "이 제공자를 설치할 디스크 공간이 부족해요.",
  "error.provider.unexpectedVersion": "제공자 런타임이 예상하지 못한 버전을 반환했어요.",
  "error.provider.metadataNoData": "런타임 메타데이터 다운로드에서 데이터가 반환되지 않았어요.",
  "error.provider.metadataTooLarge": "런타임 메타데이터가 너무 커요.",
  "error.provider.requestFailed": "OpenBot이 {url}을(를) 다운로드할 수 없었어요. {reason}",
  "error.provider.installRecordMismatch": "런타임 설치 기록이 일치하지 않아요.",
  "error.provider.runtimeChecksum": "제공자 런타임 체크섬이 일치하지 않아요.",
  "error.provider.codexReleaseShape": "Codex 릴리스의 형식이 예상과 달라요.",
  "error.provider.codexReleaseNoDownload": "Codex 릴리스에 이 컴퓨터용으로 검증할 수 있는 다운로드가 없어요.",
  "error.provider.claudeReleaseShape": "Claude 릴리스의 형식이 예상과 달라요.",
  "error.provider.grokReleaseVersion": "Grok 릴리스의 버전이 예상과 달라요.",
  "error.provider.blockedListShape": "차단된 버전 목록의 형식이 예상과 달라요.",
  "error.provider.releaseNoDownload": "{name} 릴리스에 검증할 수 있는 다운로드가 없어요.",
  "error.provider.releaseSizeUnknown": "릴리스 다운로드의 크기를 알 수 없어요.",
  "error.provider.releaseMetadataNotObject": "릴리스 메타데이터가 JSON 객체가 아니에요.",
  "error.provider.releaseCheckHttp": "릴리스 확인이 HTTP {status}(으)로 실패했어요.",
  "error.provider.releaseMetadataTooLarge": "릴리스 메타데이터가 너무 커요.",
  "error.provider.idInvalid": "제공자 ID는 소문자, 숫자, `-` 또는 `_`만 사용할 수 있어요.",
  "error.provider.baseUrlInvalid": "기본 URL이 올바른 URL이 아니에요.",
  "error.provider.baseUrlProtocol": "기본 URL은 http:// 또는 https://로 시작해야 해요.",
  "error.provider.baseUrlCredentials":
    "기본 URL에는 사용자 이름이나 비밀번호를 넣을 수 없어요. 자격 증명은 헤더에 넣으세요.",
  "error.provider.modelsRequired": "모델이 하나 이상 필요해요.",
  "error.provider.modelsTooMany": "모델이 너무 많아요.",
  "error.provider.modelIdCharacter": "모델 ID에 사용할 수 없는 문자가 있어요.",
  "error.provider.modelIdDuplicate": "모델 두 개의 ID가 같아요.",
  "error.provider.contextWindowInvalid": "모델의 컨텍스트 창은 {min}에서 {max} 사이의 정수 토큰 수여야 해요.",
  "error.provider.maxOutputInvalid": "모델의 최대 출력은 {min}에서 {max} 사이의 정수 토큰 수여야 해요.",
  "error.provider.maxOutputAboveWindow": "모델의 최대 출력은 컨텍스트 창보다 작아야 해요.",
  "error.provider.reasoningEffortsInvalid": "모델의 추론 강도가 올바르지 않아요.",
  "error.provider.inputsInvalid": "모델의 입력 종류가 올바르지 않아요.",
  "error.provider.headersTooMany": "헤더가 너무 많아요.",
  "error.provider.headerNameCharacter": "헤더 이름에 HTTP에서 허용하지 않는 문자가 있어요.",
  "error.provider.headerNameTooLong": "헤더 이름이 너무 길어요.",
  "error.provider.headerNameDuplicate": "헤더 두 개의 이름이 같아요.",
  "error.provider.headerValueInvalid": "헤더 값이 없거나 너무 길어요.",
  "error.provider.headerValueMissing": "헤더 {name}의 값을 입력하세요.",
  "error.provider.apiKeyTooLong": "API 키가 너무 길어요.",
  "error.provider.localOnly": "제공자는 에이전트를 실행하는 컴퓨터에서만 변경할 수 있어요.",
  "error.provider.keyRequired": "제공자 키가 필요해요.",
  "error.provider.keyTooLong": "제공자 키가 너무 길어요.",
  "error.provider.keyInvalidCharacters": "제공자 키에 공백이나 키에 쓸 수 없는 문자가 있어요.",
  "error.provider.noModel": "선택한 제공자에 사용할 수 있는 모델이 없어요.",
  "error.provider.noModelNamed": "{provider}에 사용할 수 있는 모델이 없어요.",
  "error.provider.acpModelsNotLoaded": "{provider}에서 모델을 불러오지 못했어요. 메시지를 다시 보내 주세요.",
  "error.provider.acpNoModels": "ACP CLI가 ACP 모델을 알리지 않았어요. OpenBot은 대체 모델을 추측하지 않아요.",
  "error.provider.endpointRemoveBusy":
    "이 엔드포인트를 제거하기 전에 진행 중인 턴과 대기열이 끝날 때까지 기다려 주세요.",
  "error.provider.codexOutdated": "Codex CLI {version}이(가) 너무 오래되었어요. OpenBot에는 0.156.0 이상이 필요해요.",
  "error.provider.codexNotStarted": "Codex CLI를 찾았지만 시작할 수 없었어요.",
  "error.provider.codexNotStartedHint":
    "Codex CLI를 찾았지만 시작할 수 없었어요. 새 터미널에서 `codex --version`을 실행해 보세요.",
  "error.provider.codexManagedNotStarted":
    "ChatGPT를 다운로드했지만 시작할 수 없었어요. OpenBot에서 다시 다운로드하세요.",
  "error.provider.codexMissing": "ChatGPT가 다운로드되지 않았어요. 계속하려면 OpenBot에서 다운로드하세요.",
  "error.provider.claudeOutdated":
    "Claude Code {version}이(가) 너무 오래되었어요. OpenBot에는 2.1.232 이상이 필요해요.",
  "error.provider.claudeNotStarted": "Claude CLI를 찾았지만 시작할 수 없었어요.",
  "error.provider.claudeNotStartedHint":
    "Claude CLI를 찾았지만 시작할 수 없었어요. 새 터미널에서 `claude --version`을 실행해 보세요.",
  "error.provider.claudeManagedNotStarted":
    "Claude를 다운로드했지만 시작할 수 없었어요. OpenBot에서 다시 다운로드하세요.",
  "error.provider.claudeMissing": "Claude가 다운로드되지 않았어요. 계속하려면 OpenBot에서 다운로드하세요.",
  "error.provider.grokOutdated": "Grok CLI {version}이(가) 너무 오래되었어요. OpenBot에는 1.0.5 이상이 필요해요.",
  "error.provider.grokNotStarted": "Grok CLI를 찾았지만 시작할 수 없었어요.",
  "error.provider.grokNotStartedHint":
    "Grok CLI를 찾았지만 시작할 수 없었어요. 새 터미널에서 `grok --version`을 실행해 보세요.",
  "error.provider.grokMissing": "Grok이 다운로드되지 않았어요. 계속하려면 OpenBot에서 다운로드하세요.",
  "error.provider.opencodeNotStarted":
    "OpenCode를 시작할 수 없었어요. 터미널에서 `opencode --version`을 실행해 보세요.",
  "error.provider.opencodeMissing": "OpenCode가 다운로드되지 않았어요. 계속하려면 OpenBot에서 다운로드하세요.",
  "error.provider.codexVersionUnreadable": "Codex CLI 버전을 읽을 수 없어요.",
  "error.provider.claudeVersionUnreadable": "Claude CLI 버전을 읽을 수 없어요.",
  "error.provider.grokVersionUnreadable": "Grok CLI 버전을 읽을 수 없어요.",
  "error.provider.opencodeVersionUnreadable": "OpenCode CLI 버전을 읽을 수 없어요.",
  "error.provider.bunVersionUnreadable": "Bun 런타임 버전을 읽을 수 없어요.",
  "error.provider.connectBeforeProfile": "프로필을 생성하기 전에 선택한 제공자를 연결하세요.",
  "error.provider.cliNotReady": "{provider} CLI가 준비되지 않았거나 로그인되어 있지 않아요.",
  "error.provider.cliTimedOut":
    "{provider}이(가) 제시간에 응답하지 않았어요. 컴퓨터가 바쁜 것 같아요. OpenBot이 다시 시도할게요.",
  "error.provider.cliTimedOutRefresh":
    "{provider}이(가) 제시간에 응답하지 않았어요. 컴퓨터가 바쁜 것 같아요. 제공자를 새로 고쳐 다시 시도해 주세요.",
  "error.provider.stoppedBeforeStart":
    "이 메시지가 시작되기 전에 {provider}이(가) 멈췄어요. 메시지를 다시 보내 주세요.",
  "error.provider.sessionStartTimedOut":
    "{provider}이(가) 제시간에 새 채팅을 열지 못해서 이 메시지가 시작되지 않았어요. OpenBot을 실행하는 컴퓨터에서 제공자를 열고 {provider}을(를) 선택한 다음 다시 시작을 클릭하세요. 그런 다음 다시 시도해 주세요.",
  "error.provider.sessionResumeTimedOut":
    "{provider}이(가) 제시간에 이 채팅을 열지 못해서 이 메시지가 시작되지 않았어요. OpenBot을 실행하는 컴퓨터에서 제공자를 열고 {provider}을(를) 선택한 다음 다시 시작을 클릭하세요. 그런 다음 다시 시도해 주세요.",
  "error.provider.acpSessionOpenTimedOut":
    "{provider}이(가) 제시간에 이 채팅을 열지 못해서 이 메시지가 시작되지 않았어요. 메시지를 다시 보내 주세요.",
  "error.provider.serviceUnreachable":
    "{provider}이(가) 서비스에 연결할 수 없어요. 인터넷 연결을 확인해 주세요. OpenBot이 다시 시도할게요.",
  "error.provider.serviceUnreachableRefresh":
    "{provider}이(가) 서비스에 연결할 수 없어요. 인터넷 연결을 확인한 다음 제공자를 새로 고쳐 주세요.",
  "error.provider.serviceUnreachableTryAgain":
    "{provider}이(가) 서비스에 연결할 수 없어요. 인터넷 연결을 확인한 다음 다시 시도해 주세요.",
  "error.provider.acpStartTimedOut":
    "{provider}이(가) {seconds}초 안에 시작을 마치지 못했어요. 컴퓨터가 바쁜 것 같아요.",
  "error.provider.acpModelsTimedOut":
    "{provider}이(가) {seconds}초 안에 모델 목록을 가져오지 못했어요. 컴퓨터가 바쁜 것 같아요.",
  "error.provider.startStopped":
    "{provider}이(가) 연속으로 여러 번 시작되지 않아 OpenBot이 시도를 멈췄어요. 제공자를 새로 고쳐 다시 시도해 주세요.",
  "error.provider.startPaused":
    "{provider}이(가) 여러 번 연속으로 시작되지 않았습니다. OpenBot이 다음 메시지나 루틴에서 다시 시도합니다. 지금 시도하려면 제공자를 새로 고치세요.",
  "error.provider.tempDiskSpace":
    "{provider}을(를) 시작하려면 디스크 여유 공간이 1GB 이상 필요해요. 공간을 확보한 후 제공자를 새로 고치세요.",
  "error.provider.noCodeSignIn": "{provider}은(는) 코드로 로그인할 수 없어요.",
  "error.provider.codeLoginNoLink": "제공자가 로그인 링크를 표시하지 않았어요. 다시 시도해 주세요.",
  "error.provider.hostSignInEnded": "{provider} 로그인이 완료되지 않았어요. 다시 시도해 주세요.",
  "error.provider.codeLoginNotWaiting": "코드를 기다리는 로그인이 없어요. 로그인을 다시 시작하세요.",
  "error.provider.codeLoginBadCode": "로그인 페이지에 표시된 코드를 붙여넣으세요.",
  "error.provider.codeLoginRefused": "제공자가 코드를 수락하지 않았어요. 로그인을 다시 시작하세요.",
  "error.provider.codeLoginUnsupported":
    "이 서버는 붙여넣은 코드로 로그인할 수 없어요. 서버 컴퓨터의 브라우저에서 로그인하세요.",
  "error.provider.claudeLoginNotSaved":
    "Claude가 Mac에 로그인 정보를 저장하지 못했어요. OpenBot이 실행 중인 Mac을 재시동한 다음 Claude를 다시 연결하세요.",
  "error.provider.cliBusyRetry": "{provider} CLI가 턴을 처리하는 중이에요. 끝날 때까지 기다린 후 다시 시도해 주세요.",
  "error.provider.cliSigningIn": "{provider} CLI가 로그인하는 중이에요. 로그인을 마치거나 취소한 후 업데이트하세요.",
  "error.provider.cliBusyUpdate": "{provider} CLI가 턴을 처리하는 중이에요. 끝날 때까지 기다린 후 업데이트하세요.",
  "error.provider.cliSelectFailed": "OpenBot이 설치된 관리형 CLI를 선택할 수 없었어요.",
  "error.provider.noAuthenticatedAccount": "{provider}이(가) 인증된 계정을 반환하지 않았어요.",
  "error.provider.codexModelProvider":
    "이 컴퓨터의 Codex는 다른 모델 제공자를 사용하고, 이 제공자는 ChatGPT 로그인이나 OpenAI API 키를 사용하지 않아요. ChatGPT 에이전트는 지금 이 제공자를 사용할 수 있어요. ChatGPT 계정을 사용하려면 Codex의 모델 제공자를 OpenAI로 다시 설정하세요.",
  "error.provider.signInExpired": "{provider} 로그인이 만료되었어요. 계속하려면 다시 로그인하세요.",
  "error.provider.cliActivateFailed": "OpenBot이 관리형 CLI를 활성화할 수 없었어요.",
  "error.provider.noMainlandChinaSignIn": "{provider}에는 중국 본토용 로그인이 없습니다.",
  "error.provider.cliNewVersionNotStarted": "새 버전이 시작되지 않았어요.",
  "error.provider.cliBusyReconnect": "{provider} CLI가 턴을 처리하는 중이에요. 끝날 때까지 기다린 후 다시 연결하세요.",
  "error.provider.cliBusySignOut":
    "{provider} CLI가 턴을 처리하고 있습니다. 끝날 때까지 기다린 다음 연결을 해제하세요.",
  "error.provider.opencodeCredentialsRejected":
    "모델 제공자가 API 키를 거부했어요. 설정에서 OpenCode 키를 수정하거나 `opencode auth login`으로 제공자 키를 수정하세요. 그런 다음 다시 시도하거나 다른 모델을 선택하세요.\n{detail}",
  "error.provider.opencodeAuthRequired":
    'OpenCode에 모델 제공자 "{provider}"의 로그인 정보가 없어요. 무료 라벨이 있는 모델을 선택하거나 제공자를 연결하세요. OpenCode 설정에 OpenCode Go 키를 붙여넣거나 터미널에서 `opencode auth login`을 실행하면 돼요. 그런 다음 다시 시도해 주세요.',
  "error.provider.opencodeAuthRequiredUnknown":
    "OpenCode에 이 모델 제공자의 로그인 정보가 없어요. 무료 라벨이 있는 모델을 선택하거나 제공자를 연결하세요. OpenCode 설정에 OpenCode Go 키를 붙여넣거나 터미널에서 `opencode auth login`을 실행하면 돼요. 그런 다음 다시 시도해 주세요.",
  "error.provider.opencodeProviderRefused":
    '모델 제공자 "{provider}"이(가) 요청을 거부했어요. OpenCode에 이 제공자의 키가 있으므로 네트워크가 원인일 수 있어요. 일부 제공자는 VPN, 프록시 또는 일부 국가를 차단해요. VPN을 끄거나 다른 네트워크를 사용한 다음 다시 시도해 주세요. 오류가 계속되면 키가 올바르지 않을 수 있어요. 터미널에서 `opencode auth login`을 실행하고 키를 다시 입력하세요.',
  "error.provider.opencodeProviderKeyRefused":
    '모델 제공자 "{provider}"이(가) OpenCode에 저장된 API 키를 거부했어요. 터미널에서 `opencode auth login`을 실행하고 이 제공자의 올바른 키를 입력하세요. 그런 다음 다시 시도해 주세요.',
  "error.provider.opencodeFreeModelRefused":
    "OpenCode가 이 무료 모델을 거부했어요. 일부 무료 모델은 국가에 따라 사용할 수 없어요. 무료 라벨이 있는 다른 모델을 선택하거나, OpenCode 설정에 OpenCode Go 키를 붙여넣고 OpenCode Go 모델을 선택하세요.",
  "error.provider.customEndpointKeyRefused":
    '엔드포인트 "{provider}"이(가) API 키 또는 헤더를 거부했어요. 서버 설정 → 제공자에서 다시 입력한 다음 다시 시도해 주세요.',
  "error.provider.customEndpointAccessRefused":
    '엔드포인트 "{provider}"이(가) 요청을 거부했어요. API 키 또는 헤더가 잘못되었거나, 계정이 이 모델을 사용할 수 없을 수 있어요. 서버 설정 → 제공자에서 확인하거나 다른 모델을 선택한 다음 다시 시도해 주세요.',
  "error.provider.customEndpointKeyMissing":
    '엔드포인트 "{provider}"에는 API 키가 필요해요. 서버 설정 → 제공자에서 키를 추가한 다음 다시 시도해 주세요.',
  "error.provider.customEndpointEffortRefused":
    '엔드포인트 "{provider}"가 이 모델의 추론 강도를 거부했어요. 서버 설정 → 제공자에서 "{provider}"를 편집해 주세요. 추론 강도에서 이 모델이 받는 강도만 남기거나, 추론 안 함을 선택해 주세요. 그런 다음 다시 시도해 주세요.',
  "error.provider.customEndpointNotFound":
    'OpenBot이 엔드포인트 "{provider}"의 주소 {host}을(를) 찾을 수 없어요. 서버 설정 → 제공자에서 기본 URL을 확인해 주세요. 주소가 맞다면 OpenBot을 실행하는 컴퓨터의 네트워크 연결을 확인해 주세요. 그런 다음 다시 시도해 주세요.\n{detail}',
  "error.provider.customEndpointRefused":
    '{host}의 엔드포인트 "{provider}"이(가) 연결을 받지 않았거나 연결을 닫았어요. 서버가 실행 중인지, 방화벽이나 프록시가 막고 있지 않은지 확인해 주세요. 그런 다음 다시 시도해 주세요.\n{detail}',
  "error.provider.customEndpointCertificate":
    'OpenBot을 실행하는 컴퓨터가 {host}의 엔드포인트 "{provider}" 보안 인증서를 신뢰하지 않아요. 서버 설정 → 제공자에서 신뢰할 수 있는 인증서가 있는 주소를 사용하거나, 그 컴퓨터에 인증서를 추가해 주세요. 그런 다음 다시 시도해 주세요.\n{detail}',
  "error.provider.customEndpointUnreachable":
    'OpenBot이 {host}의 엔드포인트 "{provider}"에 연결하지 못했어요. 서버 설정 → 제공자에서 기본 URL을 확인하고, OpenBot을 실행하는 컴퓨터의 네트워크 연결도 확인해 주세요. 그런 다음 다시 시도해 주세요.\n{detail}',
  "error.provider.opencodeKeyExpired":
    "OpenCode API 키가 만료되었어요. OpenCode Console에서 새 키를 만들어 OpenCode 설정에 붙여넣은 후 다시 시도해 주세요.",
  "error.provider.opencodeKeyRefused":
    "OpenCode Go가 저장된 API 키를 거부했어요. 키가 만료되었을 수 있어요. OpenCode Console에서 새 키를 만들어 OpenCode 설정에 붙여넣은 후 다시 시도해 주세요.",
  "error.provider.opencodeOwnGoKeyRefused":
    "OpenCode가 OpenBot에 저장한 키를 사용하지 않았습니다. OpenCode가 직접 보관하는 다른 OpenCode Go 키를 사용했고, OpenCode Go가 그 키를 거부했습니다. 그 키를 삭제하려면 에이전트를 실행하는 컴퓨터의 터미널에서 `opencode auth logout opencode-go`를 실행하고 그 키를 선택하세요. 그런 다음 다시 시도하세요.",
  "error.provider.opencodeGoRequestRefused":
    "OpenCode Go가 요청을 거부했습니다. 새 API 키로는 해결되지 않습니다. OpenCode Go 플랜이 활성 상태가 아니거나 OpenCode Go가 네트워크를 차단했을 수 있습니다. 일부 서비스는 VPN, 프록시 또는 일부 국가를 차단합니다. OpenCode Console에서 플랜이 활성 상태인지 확인하거나 VPN을 끈 다음 다시 시도하세요. 다른 모델을 선택할 수도 있습니다.",
  "error.provider.opencodeServiceFailure":
    "로컬 서비스 오류로 OpenCode가 이 턴을 완료하지 못했어요. 다시 시도해 주세요. 오류가 계속되면 설정에서 OpenCode를 다시 연결하세요.",
  "error.provider.opencodeStorageFailure":
    "OpenCode가 이 턴을 자체 저장소에 저장하지 못해 턴이 멈췄어요. 메시지를 다시 보내 주세요. 자주 발생하면 동시에 작업하는 OpenCode 에이전트 수를 줄이고 디스크에 여유 공간이 있는지 확인하세요.",
  "error.provider.opencodeEventTooLarge":
    "에이전트가 OpenCode에서 처리하기에 너무 큰 파일을 열어서 OpenCode가 멈췄어요. 이 때문에 모든 OpenCode 에이전트의 작업이 동시에 멈췄어요. 메시지를 다시 보내 주세요. 에이전트에게 약 7MB보다 큰 파일은 열지 말라고 알려 주세요.",
  "error.provider.opencodeStillStarting": "OpenCode가 제시간에 로드를 마치지 못했습니다. OpenBot이 다시 시도합니다.",
  "error.provider.opencodeRateLimited":
    "모델 제공자가 속도 제한 때문에 요청을 거부했어요. 몇 분 기다리거나 다른 모델을 선택한 후 다시 시도해 주세요.\n{detail}",
  "error.provider.opencodeBilling":
    "모델 제공자가 계정 결제 문제 때문에 요청을 거부했어요. 기다려도 해결되지 않아요. 제공자 계정에 결제 수단이나 잔액을 추가하거나 다른 모델을 선택하세요.\n{detail}",
  "error.provider.opencodeInvalidUpload":
    "OpenCode의 모델 제공자가 올바르지 않은 업로드 요청이라고 알렸어요. 다른 모델을 선택해 계속하세요. 저장된 루틴을 다시 만들기 전에 확인하세요.\n{detail}",
  "error.provider.opencodeUnreadableContent":
    "이 모델은 이 채팅의 파일이나 이미지를 읽을 수 없어요. OpenBot이 채팅 기록으로 새 OpenCode 세션을 시작했어요. 파일 없이 메시지를 다시 보내거나, 파일을 읽을 수 있는 모델을 선택하세요. 이 모델을 사용자 지정 제공자에 추가했다면 설정의 '입력'에서 '이미지'를 해제하세요.",
  "error.provider.opencodeOutOfMemory":
    "모델 서버의 메모리가 이 채팅에 부족합니다. 새 채팅을 시작하거나, 더 작은 컨텍스트 길이로 모델을 불러오고 OpenBot의 제공자 설정에 같은 창을 입력하세요.",
  "error.provider.opencodeContextTooSmall":
    "이 채팅이 모델의 컨텍스트 창에 맞지 않습니다. Ollama 또는 LM Studio에서 더 큰 컨텍스트 길이로 모델을 불러오고, OpenBot의 제공자 설정에 같은 창을 입력하세요. 또는 더 큰 모델을 선택하세요.",
  "error.provider.opencodeTokensPerMinuteTooSmall":
    "모델 제공자의 요금제는 분당 {limit}개 토큰만 받아요. 이 메시지에는 에이전트의 지침과 도구도 들어 있어서 {requested}개 토큰이 필요해요. 기다리거나 메시지를 줄여도 해결되지 않아요. 다른 모델을 선택하거나 제공자 계정에서 더 큰 요금제를 선택하세요.",
  "error.provider.opencodeFreeLimit":
    "OpenCode 무료 모델이 사용 한도에 도달했어요. 모든 무료 모델이 이 한도를 함께 사용해요. 계속하려면 OpenCode 설정에 OpenCode Go 키를 붙여넣거나 다른 제공자의 모델을 선택하세요.",
  "error.provider.opencodeProviderFailed":
    "모델 제공자 쪽에서 오류가 났어요. 회원님의 연결 문제가 아니에요. 나중에 다시 시도하거나 다른 모델을 선택하세요.\n{detail}",
  "error.provider.opencodeModelUnavailable":
    "이 모델은 사용할 수 없어요. 이 에이전트에 다른 모델을 선택하세요.\n{detail}",
  "error.provider.opencodeIncompleteReply":
    "모델의 응답이 중간에 끊겼거나 올바르지 않았어요. 메시지를 다시 보내거나 다른 모델을 선택하세요.\n{detail}",
  "error.provider.opencodeOutputLimit":
    "모델의 응답이 출력 한도를 세 번 넘어서 턴이 중지되었습니다. 더 낮은 강도나 다른 모델을 선택한 다음 메시지를 다시 보내세요.",
  "error.provider.opencodeOutputLimitEndpoint":
    "모델의 응답이 출력 한도를 세 번 넘어서 턴이 중지되었습니다. 설정에서 사용자 지정 제공자를 열고 이 엔드포인트의 편집을 클릭한 다음 이 모델의 최대 출력을 더 크게 설정하세요. 또는 더 낮은 강도나 다른 모델을 선택하세요.",
  "error.provider.opencodeReasoningOverlap":
    "OpenCode가 이 강도에서 이 모델의 추론을 읽지 못했습니다. 더 낮은 강도나 다른 모델을 선택한 다음 메시지를 다시 보내세요.",
  "error.provider.opencodeModelNotServed":
    "모델 제공자가 지금 이 모델을 계정에 제공하지 않아요. 다른 모델을 선택한 다음 메시지를 다시 보내세요.",
  "error.provider.opencodeSafetyBlocked":
    "모델 제공자가 안전 규칙 때문에 이 메시지를 차단했습니다. 다른 표현으로 요청을 다시 보내세요. 다음 메시지도 차단되면 새 채팅을 시작하거나 다른 모델을 선택하세요.",
  "error.provider.opencodeNetwork":
    "OpenCode가 모델 제공자에 연결할 수 없었어요. OpenBot을 실행하는 컴퓨터의 네트워크 연결을 확인한 후 다시 시도해 주세요.\n{detail}",
  "error.provider.codexStateBusy":
    "ChatGPT가 이전 시작 후 아직 로컬 기록을 준비하고 있어요. 몇 분 기다린 후 다시 시도해 주세요.",
  "error.provider.codexWorkspaceMissing":
    "{provider}에서 선택한 워크스페이스를 받아들이지 않았어요. 다시 로그인하고 개인 계정이나 다른 워크스페이스를 선택하세요.",
  "error.provider.codexThreadInUse":
    "다른 Codex 앱(Codex 데스크톱 앱, Codex CLI, IDE 확장 프로그램 등)이 이 채팅을 열어 두었어요. Codex 채팅에는 한 번에 하나의 앱만 쓸 수 있어요. 그 앱에서 채팅을 닫은 후 메시지를 다시 보내 주세요.",
  "error.provider.realtimeLimitZero":
    "OpenBot의 실시간 CPU 제한이 0이어서 Linux가 공급자를 중지했습니다. 이 제한은 시스템에서 옵니다. rtkit을 설치하고 시작한 다음(`rtkit-daemon`), `systemctl --user restart xdg-desktop-portal`을 실행하고 OpenBot을 다시 시작하세요. rtkit이 없으면 xdg-desktop-portal만 다시 시작해서는 해결되지 않습니다.",
  "error.provider.cpuUnsupported":
    "이 컴퓨터의 프로세서에서는 이 제공자를 실행할 수 없어요. 다른 제공자를 사용해 주세요.",
  "error.provider.largeMemoryPages":
    "이 Linux 커널은 4 KiB보다 큰 메모리 페이지를 사용해서 이 제공자를 실행할 수 없어요. Raspberry Pi 5나 Asahi Linux가 그래요. 4 KiB 페이지 커널이나 다른 제공자를 사용해 주세요.",
  "error.provider.ipv6Missing":
    "이 제공자에는 IPv6가 필요한데, 이 컴퓨터에서 IPv6가 꺼져 있어요. IPv6를 켠 다음 다시 시도해 주세요. WSL에서는 .wslconfig에서 ipv6.disable=1을 지우고 wsl --shutdown을 실행해 주세요.",
  "error.provider.windowsBlocked":
    "스마트 앱 컨트롤 같은 Windows 보안 설정 때문에 이 공급자를 시작할 수 없습니다. 다른 공급자를 사용하세요.",
  "error.provider.opencodeDatabaseNewer":
    "더 새로운 OpenCode 버전이 데이터베이스를 변경해서 OpenCode가 데이터베이스를 열 수 없었어요. OpenCode를 버전 2 이상으로 업데이트한 후 다시 시도해 주세요.",
  "error.provider.grokDefaultModelNotAllowed":
    "Grok 설정의 allowed_models에 기본 모델이 없어서 Grok이 시작되지 않았습니다. 기본 모델을 allowed_models에 추가하거나 allowed_models를 삭제한 다음 다시 시도하세요.",
  "error.provider.opencodeNoAnswer": "OpenCode 모델이 답변 없이 턴을 끝냈어요. 다시 시도하거나 다른 모델을 선택하세요.",
  "error.provider.opencodeReasoningWithoutAnswer":
    "OpenCode 모델이 추론만 하고 답변 없이 턴을 끝냈어요. 다시 시도하거나 다른 모델을 선택하세요.",
  "error.provider.opencodeToolCallsAsText":
    "OpenCode 모델이 작업을 텍스트로만 쓰고 실행하지 않았어요. 다시 시도하거나 다른 모델을 선택하세요.",
  "error.provider.acpNoAnswer":
    "{provider}이(가) 답변 없이 턴을 끝냈어요. 메시지를 다시 보내거나 새 채팅을 시작해 주세요.",
  "error.provider.teammateResultsNoAnswer":
    "{provider}이(가) 팀원의 결과를 받은 뒤 답변 없이 턴을 끝냈어요. 에이전트에게 계속하라고 요청해 주세요.",
  "error.provider.noAnswerAfterSteps":
    "{provider}이(가) 몇 가지 단계를 실행한 뒤 답변 없이 턴을 끝냈어요. 같은 요청을 다시 보내기 전에 에이전트에게 무엇을 했는지 물어보세요.",
  "error.provider.stepsWithoutAnswer":
    "{provider}이(가) 몇 가지 단계를 실행했지만 답변하지 않았어요. 다시 시도하기 전에 에이전트에게 무엇을 했는지 물어보세요.",
  "error.provider.acpRefusedNoReason": "{provider}이(가) 답변 없이 멈췄어요. 메시지를 다시 보내 주세요.",
  "error.provider.channelNoAnswer":
    "{provider}이(가) 답변 없이 턴을 끝냈어요. 채널에서 '계속'을 눌러 작업을 다시 실행하거나, '다시 배정'을 눌러 다른 멤버에게 넘겨 주세요.",
  "error.provider.acpProcessStopped": "{provider}이(가) 답변하기 전에 멈췄어요. 메시지를 다시 보내 주세요.",
  "error.provider.acpProcessStoppedWithOutput":
    "{provider}이(가) 답변하기 전에 멈췄어요. 메시지를 다시 보내 주세요. 출력: {detail}",
  "error.provider.lowMemoryStopped":
    "이 서버의 메모리가 부족한 동안 {provider}이(가) 멈췄어요. 동시에 작업하는 에이전트 수를 줄인 다음 메시지를 다시 보내 주세요.",
  "error.provider.lowMemoryStoppedHosted":
    "이 서버의 메모리가 부족한 동안 {provider}이(가) 멈췄어요. 동시에 작업하는 에이전트 수를 줄인 다음 메시지를 다시 보내 주세요. 더 큰 플랜을 쓰면 서버 메모리가 늘어나요.",
  "error.provider.chatgptPageFailed": "OpenBot이 ChatGPT 연결 페이지를 열 수 없었어요.",
  "error.provider.noneReady": "준비된 에이전트 제공자가 없어요.",
  "error.provider.claudeTurnActive": "컨텍스트를 새로 고치기 전에 진행 중인 Claude 턴이 끝날 때까지 기다려 주세요.",
  "error.provider.codexLoginRequired": "Codex에는 ChatGPT 구독 로그인이 필요해요. `codex login`을 실행하세요.",
  "error.provider.cliUpdateFailed": "OpenBot이 {provider} CLI를 업데이트할 수 없었어요. {reason}",
  "error.provider.tryAgain": "다시 시도해 주세요.",
  "error.provider.noAgentProcess": "{provider}에서 이 에이전트를 위해 실행 중인 프로세스가 없어요.",
  "error.provider.stoppedBeforeAgentProcess": "에이전트의 프로세스가 시작되기 전에 {provider}이(가) 중지되었어요.",
  "error.provider.archiveUnreadable": "런타임 아카이브를 읽을 수 없거나 지원하지 않는 형식이에요.",
  "error.provider.antigravityMissing": "Gemini가 다운로드되지 않았어요. 계속하려면 OpenBot에서 다운로드하세요.",
  "error.provider.antigravityNotStarted": "Gemini 서버를 찾았지만 버전을 읽을 수 없어요.",
  "error.provider.antigravityOverrideInvalid":
    "OPENBOT_ANTIGRAVITY_PATH의 Gemini 서버가 없거나 실행할 수 없어요. 경로를 고치거나 변수를 삭제한 다음 OpenBot을 다시 시작하세요.",
  "error.provider.antigravityVersionUnreadable": "Gemini 서버 버전을 읽을 수 없어요.",
  "error.provider.antigravitySignIn": "Gemini를 사용하려면 Google로 로그인하세요.",
  "error.provider.antigravityModelAtCapacity":
    "지금 Google에 이 Gemini 모델의 여유 용량이 없어요. 요금제 할당량 때문은 아니에요. 몇 분 후 다시 시도하거나 다른 모델을 선택해 주세요.\n{detail}",
  "error.provider.antigravityRateLimited":
    "속도 제한 또는 요금제 할당량에 도달해서 Gemini가 요청을 거부했어요. 몇 분 기다리거나 다른 모델을 선택한 후 다시 시도해 주세요.\n{detail}",
  "error.provider.antigravityQuotaReached":
    "Google에 따르면 Gemini 사용 한도에 도달했어요. 한도가 모델별일 수 있어서 요금제의 사용량 페이지에는 더 많이 남아 있을 수 있어요. 다른 Gemini 모델을 선택하거나 초기화될 때까지 기다리세요.\n{detail}",
  "error.provider.antigravityQuotaLocked":
    "Google이 한도가 초기화될 때까지 요금제의 모델 그룹을 멈췄어요. 다른 Gemini 모델도 같은 한도를 쓸 수 있어요. 초기화될 때까지 기다리거나 다른 제공업체의 모델을 선택하세요.\n{detail}",
  "error.provider.antigravityModelUnavailable":
    "Gemini가 지금은 이 모델을 사용할 수 없어요. 다른 모델을 선택한 후 다시 시도해 주세요.\n{detail}",
  "error.provider.antigravityServiceFailure":
    "Google의 Gemini 서비스가 요청을 완료하지 못했어요. 몇 분 후 다시 시도해 주세요.\n{detail}",
  "error.provider.antigravitySignInRefused":
    "Google이 이 요청의 Gemini 로그인을 받아들이지 않았어요. 메시지를 다시 보내 주세요. 오류가 계속되면 설정에서 Gemini를 다시 연결하세요.\n{detail}",
  "error.provider.antigravityToolFormatRefused":
    "Gemini가 앱 중 하나에 있는 도구의 입력 형식을 읽을 수 없어 이 에이전트가 답하지 않았어요. 마켓플레이스의 앱에서 앱을 하나씩 끄고 메시지를 다시 보내거나, 다른 제공업체의 모델을 선택해 주세요.",
  "error.provider.antigravityRequestRejected":
    "Gemini가 이 요청을 거부했어요. 다른 모델을 선택한 후 메시지를 다시 보내 주세요. 다시 실패하면 새 채팅을 시작해 주세요.\n{detail}",
  "error.provider.antigravityNetwork": "Gemini와 Google의 연결이 끊겼어요. 메시지를 다시 보내 주세요. ({cause})",
  "error.provider.antigravitySessionRejected":
    "Gemini가 원인을 알리지 않고 이 요청을 거부했어요. 에이전트가 연 이미지처럼 채팅 기록의 항목 때문일 수 있어요. OpenBot이 채팅 기록으로 새 Gemini 세션을 시작했어요. 다시 시도해 주세요. 오류가 계속되면 다른 모델을 선택하세요.",
  "error.provider.antigravityHistoryUnreadable":
    "Gemini가 이 채팅의 저장된 기록을 읽지 못했습니다. OpenBot이 채팅 기록으로 새 Gemini 세션을 시작했습니다. 메시지를 다시 보내세요.",
  "error.provider.antigravityStoppedInNewSession":
    "Gemini가 답하기 전에 중지됐어요. 새 Gemini 세션에서도 같았어요. 이 에이전트를 실행하는 컴퓨터에서 Gemini가 시작하는 프로그램이 원인일 수 있어요. 다른 모델이나 제공자를 선택한 다음 메시지를 다시 보내 주세요.",
  "error.provider.acpTurnStuck":
    "{provider}이(가) 이전 턴을 끝내지 않아 이 메시지를 받지 않았습니다. OpenBot이 채팅 기록으로 새 {provider} 세션을 시작했습니다. 메시지를 다시 보내세요.",
  "error.provider.antigravityLicenseRefused":
    "Google에 따르면 이 계정에는 이 모델을 사용할 라이선스가 없어요. 다른 모델을 선택한 후 메시지를 다시 보내 주세요.\n{detail}",
  "error.provider.antigravityLocationUnsupported":
    "Google이 이 에이전트를 실행하는 컴퓨터의 네트워크 위치에서는 Gemini 사용을 허용하지 않아요. 다른 컴퓨터에서 Gemini를 사용하거나 이 에이전트에 다른 제공자를 선택하세요.\n{detail}",
  "error.provider.antigravityTurnStopped":
    "Gemini가 오류로 중지됐어요. 메시지를 다시 보내 주세요. 다시 중지되면 다른 모델이나 제공자를 선택해 주세요.",
  "error.provider.antigravityConnectionLost":
    "Gemini가 에이전트와의 연결이 끊겨 중지됐어요. 계속하려면 메시지를 보내 주세요.",
  "error.provider.grokServiceFailure":
    "Grok 서비스가 혼잡하거나 오류가 있어요. 몇 분 후 다시 시도하거나 다른 모델을 선택해 주세요.",
  "error.provider.grokConnectionFailed":
    "Grok이 서비스에 연결할 수 없어요. 인터넷 연결을 확인한 다음 메시지를 다시 보내 주세요.",
  "error.provider.grokRefused":
    "Grok 모델이 이 요청을 거부했어요. 요청을 바꾸거나 이 에이전트에 다른 모델을 선택한 다음 다시 시도해 주세요.\n{detail}",
  "error.provider.antigravityRemoteWindowsSignIn":
    "Windows 호스트에서는 Gemini가 Google 페이지를 호스트에서 직접 엽니다. 호스트 컴퓨터에서 Gemini를 연결하세요.",
  "error.provider.cursorArchivePath": "Cursor 아카이브에 예상하지 못한 파일이 있어요.",
  "error.provider.cursorChecksum": "Cursor 런타임 체크섬이 일치하지 않아요.",
  "error.provider.cursorReleaseShape": "Cursor 릴리스의 형식이 예상과 달라요.",
  "error.provider.cursorMissing": "Cursor가 다운로드되지 않았어요. 계속하려면 OpenBot에서 다운로드하세요.",
  "error.provider.cursorNotStarted": "Cursor 에이전트를 찾았지만 버전을 읽을 수 없어요.",
  "error.provider.cursorVersionUnreadable": "Cursor 에이전트 버전을 읽을 수 없어요.",
  "error.provider.cursorSignIn": "Cursor를 사용하려면 Cursor로 로그인하거나 CURSOR_API_KEY를 설정하세요.",
  "error.provider.cursorSignInUnusable":
    "Cursor가 로그인 정보로 서버에 연결하지 못했어요. 인터넷 연결을 확인한 다음 Cursor에 다시 로그인하세요.",
  "error.provider.copilotAccountRefused":
    "GitHub에서 이 계정의 Copilot CLI 사용을 허용하지 않아요. 다시 로그인해도 해결되지 않아요. GitHub 조직 관리자에게 Copilot CLI 정책을 켜 달라고 요청하거나 Copilot 플랜을 확인하세요.",
  "error.provider.cursorNoModels":
    "Cursor가 모델 목록을 보내지 않았습니다. '연결'을 선택해 Cursor에 다시 로그인하세요. 이 메시지가 계속 표시되면 Cursor 요금제에 모델이 포함되어 있는지 확인하세요.",
  "error.provider.geminiNoModels":
    "Gemini가 모델 목록을 보내지 않았습니다. '연결'을 선택해 Google로 다시 로그인하세요. 이 메시지가 계속 표시되면 Google 계정에서 Gemini를 사용할 수 있는지 확인하세요.",
  "error.provider.clineArchivePath": "Cline 아카이브에 예상하지 못한 경로가 있어요.",
  "error.provider.clinePackageMismatch": "Cline 패키지가 런타임 카탈로그와 일치하지 않아요.",
  "error.provider.clineChecksum": "Cline 런타임 체크섬이 일치하지 않아요.",
  "error.provider.clineLicenseChecksum": "Cline 라이선스 체크섬이 일치하지 않아요.",
  "error.provider.clineMissing": "Cline이 다운로드되지 않았어요. 계속하려면 OpenBot에서 다운로드하세요.",
  "error.provider.clineOutdated": "Cline CLI {version}이(가) 너무 오래되었어요. OpenBot에는 3.0.68 이상이 필요해요.",
  "error.provider.clineNotStarted": "Cline을 시작할 수 없었어요. 터미널에서 `cline --version`을 실행해 보세요.",
  "error.provider.clineVersionUnreadable": "Cline CLI 버전을 읽을 수 없어요.",
  "error.provider.clineSignIn": "Cline을 사용하려면 Cline으로 로그인하거나 CLINE_API_KEY를 설정하세요.",
  "error.provider.kimiArchivePath": "Kimi 아카이브에 예상하지 못한 경로가 있어요.",
  "error.provider.kimiChecksum": "Kimi 런타임 체크섬이 일치하지 않아요.",
  "error.provider.kimiLicenseChecksum": "Kimi 라이선스 체크섬이 일치하지 않아요.",
  "error.provider.kimiMissing": "Kimi가 다운로드되지 않았어요. 계속하려면 OpenBot에서 다운로드하세요.",
  "error.provider.kimiOutdated": "Kimi CLI {version}이(가) 너무 오래되었어요. OpenBot에는 1.52.0 이상이 필요해요.",
  "error.provider.kimiNotStarted": "Kimi를 시작할 수 없었어요. 터미널에서 `kimi --version`을 실행해 보세요.",
  "error.provider.kimiVersionUnreadable": "Kimi CLI 버전을 읽을 수 없어요.",
  "error.provider.kimiSignIn": "Kimi를 사용하려면 Kimi Code로 로그인하세요.",
  "error.provider.kimiAccessDenied":
    "Kimi가 액세스를 거부했습니다(HTTP 403). 요금제에 Kimi Code와 선택한 모델이 포함되어 있는지 확인하세요.",
  "error.provider.kimiRejectedRequest":
    "Kimi가 요청을 거부했습니다(HTTP {status}). 모델, 파일 및 연결된 앱을 확인한 후 다시 시도하세요.",
  "error.provider.devinSignIn": "Devin을 사용하려면 Devin으로 로그인하세요.",
  "error.provider.copilotSignIn":
    "GitHub Copilot을 사용하려면 GitHub로 로그인하거나 COPILOT_GITHUB_TOKEN을 설정하세요.",
  "error.provider.mistralSignIn": "Mistral을 사용하려면 Mistral로 로그인하거나 MISTRAL_API_KEY를 설정하세요.",
  "error.provider.hermesMissing": "Hermes Agent가 설치되어 있지 않습니다. 설치한 후 다시 시도하세요.",
  "error.provider.hermesNotStarted": "Hermes Agent를 시작할 수 없습니다. 터미널에서 `hermes --version`을 실행하세요.",
  "error.provider.hermesVersionUnreadable": "Hermes Agent 버전을 읽을 수 없습니다.",
  "error.provider.hermesSignIn":
    "Hermes를 사용하려면 Nous Portal로 로그인하거나 터미널에서 `hermes setup`을 실행하세요.",
  "error.provider.hermesImageRejected":
    "모델이 이 채팅의 이미지를 사용할 수 없습니다. 더 작은 이미지를 보내거나 다른 파일을 사용하세요.",
  "error.provider.hermesRequestInvalid":
    "모델이 Hermes의 요청 형식을 거부했습니다. 새 채팅을 시작하거나 다른 모델을 선택하세요.",
  "error.provider.hermesTurnFailed":
    "Hermes가 이번 턴을 완료하지 못했습니다. 응답에 이유가 있으면 그 안내를 따르세요. 없으면 이 에이전트의 MCP 서버를 사용할 수 없는 상태일 수 있습니다. 마켓플레이스, 앱에서 확인한 다음 메시지를 다시 보내세요.",
  "error.provider.hermesProviderFailed":
    "모델 제공자가 오류를 반환해서 Hermes가 이번 턴을 완료하지 못했습니다. 아래 제공자 메시지의 안내를 따르거나 이 에이전트에 다른 모델을 선택한 다음 메시지를 다시 보내세요.\n{detail}",
  "error.provider.hermesRefused":
    "Hermes가 시작하기 전에 이 메시지를 거부했습니다. 다시 보내세요. Hermes가 모든 메시지를 거부하면 이 에이전트를 실행하는 컴퓨터에서 OpenBot을 다시 시작하세요.",
  "error.provider.hermesConnectionLost":
    "이 메시지를 처리하는 중에 Hermes의 연결이 끊겨 작업이 완료되었는지 알 수 없습니다. 메시지를 다시 보내기 전에 에이전트가 한 일을 확인하세요.",
  "error.provider.hermesModelSwitchFailed":
    "Hermes가 해당 모델로 전환하지 못했습니다. 메시지의 모델 이름과 제공자 이름을 확인하거나, 모델 선택기에서 이 에이전트의 모델을 선택하세요.",
  "error.provider.copilotThinkingRejected":
    "GitHub Copilot이 이 모델을 사용할 수 없습니다. 모델이 사고 설정을 받아들이지 않았습니다. 이 에이전트에 다른 모델을 선택한 다음 메시지를 다시 보내세요.",
  "error.provider.copilotAnswerIncomplete":
    "모델이 답변을 끝내기 전에 멈췄습니다. 메시지를 다시 보내거나 이 에이전트에 다른 모델을 선택하세요.",
  "error.provider.usageLimitReached": "계정이 사용 한도에 도달했어요.",
  "error.provider.claudeContextFull":
    "이 채팅이 Claude가 처리하기에 너무 길어졌어요. OpenBot이 채팅 기록으로 새 Claude Code 세션을 시작했어요. 다시 시도해 주세요.",
  "error.provider.codexContextFull":
    "이 채팅이 {provider}에 비해 너무 길어졌습니다. OpenBot이 최근 채팅 기록으로 새 {provider} 세션을 시작했습니다. 메시지를 다시 보내세요. 이 메시지가 다시 표시되면 에이전트 설정을 열고 새 채팅을 시작하세요.",
  "error.provider.codexContextRestarted":
    "이 채팅이 {provider}에 비해 너무 길어졌습니다. OpenBot이 최근 채팅 기록으로 새 {provider} 세션을 시작하고 메시지를 다시 보냈습니다.",
  "error.provider.claudeApiKeyNoCredit":
    "Anthropic API 키에 API 크레딧이 없어요. Claude 플랜은 API 키로 보낸 요청에 사용되지 않아요. Anthropic Console에서 크레딧을 추가하거나, 설정에서 Claude에 로그인한 다음 에이전트의 모델 메뉴에서 Claude 계정을 선택하세요.",
  "error.provider.claudeAccountNoCredit":
    "Claude 계정의 크레딧 잔액이 너무 적어요. 빠른 모드 같은 일부 요청은 Claude 플랜에 사용량이 남아 있어도 사용 크레딧을 써요. Claude 계정에서 사용 크레딧을 추가하거나, 에이전트의 모델 메뉴에서 다른 모델을 선택하세요.",
  "error.provider.claudeExternalApiKeyRefused":
    "Claude Code가 Claude 플랜 대신 유효하지 않은 Anthropic API 키를 사용하고 있습니다. Claude Code 설정 또는 환경 변수에서 키를 제거한 다음 OpenBot을 다시 시작하세요.",
  "error.provider.claudeCustomEndpointBilling":
    "Claude Code가 Anthropic이 아닌 {host}(으)로 요청을 보내요. Claude Code 설정 또는 환경 변수에서 이 API 주소를 지정했어요. {host}에서 계정 잔액 때문에 요청을 거부했어요. Claude 플랜의 문제가 아니에요. {host} 계정에 잔액을 추가하거나, 에이전트의 모델 메뉴에서 다른 모델을 선택하세요.\n{detail}",
  "error.provider.claudeServiceBlocked":
    "Claude 서비스가 이 요청을 차단했어요. 보통 Claude 쪽의 일시적인 문제이며, 계정 문제가 아니에요. 몇 분 후에 메시지를 다시 보내세요.",
  "error.provider.foreignReasoning":
    "다른 계정이나 API 키가 받은 추론이라서 {provider}이(가) 이 채팅의 이전 추론을 수락하지 않았어요. OpenBot이 채팅 기록으로 새 {provider} 세션을 시작했어요. 다시 시도해 주세요.",
  "error.provider.blankHistoryText":
    "저장된 기록에 빈 메시지가 있어서 모델이 이 채팅을 수락하지 않았어요. OpenBot이 채팅 기록으로 새 {provider} 세션을 시작했어요. 다시 시도해 주세요.",
  "error.provider.codexHistoryItemMissing":
    "저장된 기록의 항목이 없어서 Codex가 이 채팅을 계속할 수 없었어요. OpenBot이 채팅 기록으로 새 Codex 세션을 시작했어요. 다시 시도해 주세요.",
  "error.provider.codexRequestRefused":
    "{provider}이(가) 원인을 알리지 않고 이 채팅의 요청을 거부했습니다. 이미지가 많은 긴 채팅에서 발생할 수 있습니다. OpenBot이 채팅 기록으로 새 {provider} 세션을 시작했습니다. 다시 시도하세요.",
  "error.provider.codexSafetyBlocked":
    "{provider}이(가) 안전 규칙 때문에 이 메시지를 차단했습니다: {reason} 에이전트가 이제 이 메시지를 보지 않으므로 다음 메시지는 막히지 않습니다. 다른 표현으로 요청을 다시 보내세요.",
  "error.provider.codexSafetyBlockedKept":
    "{provider}이(가) 안전 규칙 때문에 이 메시지를 차단했습니다: {reason} {provider}이(가) 다음 메시지도 차단하면 새 채팅을 시작하세요.",
  "error.provider.claudeSafetyBlocked":
    "{provider}이(가) 안전 규칙 때문에 이 메시지를 차단했습니다. 에이전트가 이제 이 메시지를 보지 않으므로 다음 메시지는 막히지 않습니다. 다른 표현으로 요청을 다시 보내세요.",
  "error.provider.claudeSafetyBlockedKept":
    "{provider}이(가) 안전 규칙 때문에 이 메시지를 차단했습니다. {provider}이(가) 다음 메시지도 차단하면 새 채팅을 시작하세요.",
  "error.provider.codexAudioRefused":
    "이 모델은 오디오를 들을 수 없어서 이 채팅의 소리를 받지 않았습니다. OpenBot이 채팅 기록으로 새 Codex 세션을 시작했습니다. 계속하려면 요청을 다시 보내고 에이전트에게 소리 없이 작업하라고 요청하세요. 소리를 확인하려면 에이전트의 모델 메뉴에서 오디오를 들을 수 있는 모델을 선택하세요.",
  "error.provider.codexAudioUnreadable":
    "모델이 이 채팅의 소리를 읽지 못했습니다. OpenBot이 채팅 기록으로 새 Codex 세션을 시작했습니다. 다시 시도하세요. 오디오 파일을 보냈다면 다른 파일을 보내세요.",
  "error.provider.codexAccountSettingsUnreadable":
    "Codex가 ChatGPT 계정 설정을 불러오지 못해서 에이전트가 멈췄어요. 다시 시도해 주세요. 다시 멈추면 서버 설정 → 제공자에서 ChatGPT의 다시 연결을 선택해 주세요.",
  "error.provider.imageTooSmall":
    "이미지가 너무 작아서 모델이 이 채팅의 이미지를 받지 않았습니다. OpenBot이 채팅 기록으로 새 {provider} 세션을 시작했습니다. 다시 시도하세요.",
  "error.provider.imageTooLarge":
    "이미지가 너무 커서 모델이 이 채팅의 이미지를 받지 않았습니다. OpenBot이 채팅 기록으로 새 {provider} 세션을 시작했습니다. 다시 시도하세요.",
  "error.provider.imageCountLimit":
    "이미지가 너무 많아서 모델이 이 채팅을 받지 않았습니다. OpenBot이 채팅 기록으로 새 {provider} 세션을 시작했습니다. 다시 시도하세요.",
  "error.provider.imageCountLimitRepeated":
    "이미지가 너무 많아서 모델이 이 채팅을 다시 받지 않았습니다. 한 작업이 이 모델이 받는 것보다 많은 이미지를 열기 때문에 새 세션으로는 해결되지 않습니다. 새 채팅을 선택하고 에이전트에게 각 단계에서 이미지를 더 적게 열라고 요청하거나, 이미지를 더 많이 받는 모델을 선택하세요.",
  "error.provider.imageUnreadable":
    "모델이 이 채팅의 이미지를 읽지 못했습니다. OpenBot이 채팅 기록으로 새 {provider} 세션을 시작했습니다. 다시 시도하세요. 이미지를 보냈다면 다른 이미지를 보내세요.",
  "error.provider.requestTooLarge":
    "이 채팅이 너무 커져서 모델에 보낼 수 없습니다. 채팅의 이미지가 원인인 경우가 많습니다. OpenBot이 채팅 기록으로 새 {provider} 세션을 시작했습니다. 다시 시도하세요.",
  "error.provider.opencodeSessionRejected":
    "OpenCode가 원인을 알리지 않고 요청을 거부했어요. 긴 채팅이나 모델 변경 후에 발생할 수 있어요. OpenBot이 채팅 기록으로 새 OpenCode 세션을 시작했어요. 다시 시도해 주세요. 오류가 계속되면 다른 모델이나 낮은 강도를 선택하세요.",
  "error.provider.opencodeInputRefused":
    "모델이 원인을 알리지 않고 이 채팅의 내용을 거부했어요. PDF나 이미지 같은 채팅 속 파일 때문일 수 있어요. OpenBot이 채팅 기록으로 새 OpenCode 세션을 시작했어요. 파일 없이 메시지를 다시 보내거나 다른 모델을 선택하세요.",
  "error.provider.opencodeCompactionFailed":
    "모델이 이 긴 채팅을 요약하지 못해 컨텍스트 창에 공간을 만들지 못했어요. OpenBot이 채팅 기록으로 새 OpenCode 세션을 시작했어요. 다시 시도해 주세요. 오류가 계속되면 더 강력한 모델을 선택하세요.",
  "error.provider.museMcpStartupFault":
    "Muse가 MCP 서버를 시작하지 못해서 이 세션에서 MCP를 차단했어요. OpenBot이 채팅 기록으로 새 Muse 세션을 시작했어요. 다시 시도해 주세요. 오류가 계속되면 이 에이전트의 컴퓨터 제어 또는 실패한 MCP 서버를 끄세요.",
  "error.provider.claudeSessionMissing":
    "Claude Code가 이 채팅의 저장된 세션을 찾지 못했어요. OpenBot이 채팅 기록으로 새 Claude Code 세션을 시작했어요. 다시 시도해 주세요.",
  "error.provider.claudeMcpHistoryRefused":
    "모델이 이 채팅의 이전 도구 호출을 읽지 못했습니다. OpenBot이 채팅 기록으로 새 Claude Code 세션을 시작했습니다. 다시 시도하세요. 오류가 계속되면 다른 모델을 선택하세요.",
  "error.provider.opencodeSessionMissing":
    "OpenCode가 이 채팅의 저장된 세션을 찾지 못했어요. OpenBot이 채팅 기록으로 새 OpenCode 세션을 시작했어요. 다시 시도해 주세요.",
  "error.provider.sessionTurnLimit":
    "모델 서비스는 한 세션에서 정해진 수의 턴만 허용하며, 이 채팅이 그 한도에 도달했어요. OpenBot이 채팅 기록으로 새 {provider} 세션을 시작했어요. 다시 시도해 주세요.",
  "error.provider.grokSignIn": "Grok을 사용하려면 `grok login`을 실행하거나 XAI_API_KEY를 설정하세요.",
  "error.provider.acpSignInNoStart":
    "제공자가 시작되지 않아 로그인을 시작할 수 없었어요. 다시 시도하거나 OpenBot을 다시 시작해 주세요.",
  "error.provider.acpSignInTimedOut": "로그인 시간이 초과되었어요.",
  "error.provider.acpSignInStopped": "로그인이 완료되기 전에 중단되었어요.",
  "error.provider.geminiNoBrowserUseCode":
    "이 컴퓨터에는 Google 로그인에 쓸 브라우저가 없어요. ‘코드로 로그인’을 선택하고 아무 기기에서 링크를 연 다음 코드를 붙여넣어 주세요.",
  "error.provider.geminiOtherDeviceUseCode":
    "Gemini 로그인 페이지는 Gemini를 실행하는 컴퓨터에서만 열 수 있어요. ‘코드로 로그인’을 선택하고 아무 기기에서 링크를 연 다음 코드를 붙여넣어 주세요.",
  "error.provider.geminiOtherDeviceAccount":
    "Gemini 로그인 페이지는 Gemini를 실행하는 컴퓨터에서만 열 수 있어요. ‘코드로 계정 추가’를 선택하고 아무 기기에서 링크를 연 다음 코드를 붙여넣어 주세요.",
  "error.provider.geminiBrowserUnavailable":
    "Gemini가 로그인 페이지를 열 수 없었어요. 브라우저와 xdg-utils를 설치한 후 이 호스트의 데스크톱 세션에서 연결하세요. 데스크톱이 없는 서버에서는 이 로그인을 완료할 수 없어요.",
  "error.provider.geminiBrowserOpenFailed":
    "Gemini가 브라우저에서 로그인 페이지를 열 수 없었어요. 기본 브라우저를 확인한 후 다시 연결하세요.",
  "error.provider.acpSignInFailed": "로그인이 완료되지 않았어요.",
  "error.provider.acpSignInFailedReason": "로그인이 완료되지 않았어요: {reason}",
  "error.provider.acpSignInNetwork":
    "로그인 중 제공업체 서버에 연결하지 못했어요. OpenBot을 실행하는 컴퓨터의 네트워크 연결과 DNS 설정을 확인한 다음 다시 시도하세요.",
  "error.provider.acpSignOutFailed": "로그아웃이 완료되지 않았어요.",
  "error.provider.acpSignOutFailedReason": "로그아웃이 완료되지 않았어요: {reason}",
  "error.provider.acpSignInMethodMissing":
    "이 제공자는 이 컴퓨터에서 이 로그인 방식을 제공하지 않아요. 제공자를 업데이트한 후 다시 시도해 주세요.",
  "error.provider.httpsSignInLinkOnly": "브라우저에서는 HTTPS 로그인 링크만 열 수 있어요.",
  "error.provider.geminiKeyRefused":
    "Gemini가 저장된 API 키를 거부했어요. 설정에서 키를 교체하거나 제거한 후 다시 연결하세요.",
  "error.provider.geminiKeyRateLimited":
    "저장된 Gemini API 키가 속도 제한 또는 할당량에 도달해서 Gemini가 요청을 거부했어요. 이 키는 Google 요금제 대신 사용돼요. 몇 분 기다리거나 다른 모델을 선택한 후 다시 시도해 주세요. Google 요금제를 사용하려면 설정에서 키를 제거하세요.\n{detail}",
  "error.provider.geminiKeyQuotaZero":
    "저장된 Gemini API 키에는 이 모델의 할당량이 없어요. 이 키는 Google 요금제 대신 사용돼요. 다른 모델을 선택하거나, Google 요금제를 사용하려면 설정에서 키를 제거하세요.\n{detail}",
  "error.provider.geminiAccountSettingsUnreadable":
    "Gemini가 이 계정의 설정 파일을 열 수 없어서 로그인할 수 없어요. 이 계정을 제거한 후 다시 추가하세요.",
  "error.provider.geminiSettingsUnreadable":
    "Gemini가 이 컴퓨터에서 설정 파일을 열 수 없어서 로그인할 수 없어요. Gemini를 사용하는 다른 앱을 종료한 후 OpenBot을 종료하고 다시 여세요.",
  "error.provider.geminiVerificationRequired":
    "Gemini가 답하려면 Google에서 계정을 인증해야 해요. 브라우저에서 Google 계정을 인증한 후 메시지를 다시 보내세요.",
  "error.provider.keyProviderRefused":
    "{provider}가 저장된 API 키를 거부했어요. 설정에서 키를 교체하거나 제거한 후 다시 시도하세요.",
  "error.provider.keyProviderNoBalance":
    "저장된 API 키의 {provider} 계정에 잔액이 없어요. 계정에 크레딧을 추가한 후 다시 시도하세요.",
  "error.provider.keyProviderLowCredit":
    "저장된 API 키의 {provider} 계정에 이 모델의 응답에 필요한 크레딧이 부족해요. 계정에 크레딧을 추가하거나 다른 모델을 선택한 후 다시 시도하세요.",
  "error.provider.modelServiceRefused":
    "모델 서비스가 요청을 거부했어요. 다른 모델을 선택하거나 서비스에서 이 모델에 대한 접근 권한을 확인하세요.",
  "error.provider.modelServiceRefusedReason":
    "모델 서비스가 요청을 거부했어요: {reason}. 다른 모델을 선택하거나 서비스에서 이 모델에 대한 접근 권한을 확인하세요.",
  "error.provider.messageTooLarge":
    "{provider}이(가) {limit}MB보다 큰 메시지를 보내서 OpenBot이 {provider}을(를) 중지했어요.",
  "error.provider.customAgentIdInvalid":
    "에이전트 ID는 소문자, 숫자, `-`만 사용할 수 있고 기본 제공 제공자의 ID와 같을 수 없어요.",
  "error.provider.customAgentEnvInvalid":
    "변수 이름은 문자, 숫자, `_`만 사용할 수 있고 숫자로 시작할 수 없어요. 이름은 한 번씩만, 최대 16개까지 사용하세요.",
  "error.provider.customAgentCommandInvalid":
    "명령은 전체 경로, ~/로 시작하는 경로, 또는 공백이 없는 명령 이름이어야 해요.",
  "error.provider.customAgentArgsInvalid": "인수에는 줄바꿈을 넣을 수 없어요. 인수는 최대 32개까지 사용하세요.",
  "error.provider.customAgentWindowsScript":
    ".cmd 또는 .bat 명령의 인수에는 문자, 숫자, - _ . , : = @ + / \\ 만 사용할 수 있어요.",
  "error.provider.customAgentNotFound": "OpenBot이 {command}을(를) 찾을 수 없어요. 명령의 전체 경로를 입력하세요.",
  "error.provider.customAgentCheckTimedOut": "에이전트가 20초 안에 응답하지 않았어요.",
  "error.provider.customAgentCheckStopped": "에이전트가 응답하기 전에 중지되었어요.",
  "error.provider.customAgentProtocolVersion":
    "에이전트가 ACP 버전 {version}을(를) 사용해요. OpenBot은 버전 1을 사용해요.",
  "error.provider.customAgentCheckFailed": "에이전트가 ACP 에이전트로 응답하지 않았어요.",
  "error.provider.customAgentRemoveBusy":
    "이 사용자 지정 에이전트를 제거하기 전에 진행 중인 턴과 대기열이 끝날 때까지 기다려 주세요.",
  "error.provider.customAgentNone": "저장된 사용자 지정 에이전트가 없어요.",
  "error.provider.customAgentMissing": "이 사용자 지정 에이전트는 지금 저장되어 있지 않아요. 다른 모델을 선택하세요.",
  "error.provider.customAgentSignIn": "에이전트 자체 명령으로 로그인한 후 다시 시도해 주세요.",
  "error.provider.customAgentsReadOnly":
    "저장된 사용자 지정 에이전트가 더 새로운 버전의 OpenBot에서 작성되었거나 파일을 읽을 수 없어요. 변경하려면 OpenBot을 업데이트하세요.",
  "error.provider.customAgentNoSecureStorage":
    "이 컴퓨터에는 보안 저장소가 없어서 환경 값을 저장할 수 없어요. 제거한 후 다시 시도해 주세요.",
  "error.provider.customAgentNotSaved":
    "이 사용자 지정 에이전트는 저장되지 않았어요. 목록을 새로 고친 후 다시 시도해 주세요.",
  "error.provider.customAgentWorkspaceOnly": "{reason}. '워크스페이스만'이 이를 막습니다. '전체 접근'을 사용해 보세요.",
  "error.provider.customAgentModelsNotListed": "{agent}이(가) 모델 목록을 보여 주지 않았어요. {reason}",
  "error.provider.customAgentTooMany": "사용자 지정 에이전트는 최대 {count}개까지 저장할 수 있어요.",
  "error.provider.customAgentEnvValueMissing": "{name}의 값을 입력하세요.",
  "error.provider.off": "OpenBot에서 {provider}이(가) 꺼져 있어요. 먼저 제공자 설정에서 켜세요.",
  "error.provider.inUse":
    "에이전트가 {provider}을(를) 사용 중이에요. 이 제공자를 끄기 전에 에이전트의 모델을 변경하세요.",
  "error.provider.useBusy": "제공자 확인이나 로그인이 끝날 때까지 기다린 후 다시 시도해 주세요.",
  "error.provider.useSettingsReadOnly": "저장된 제공자 설정을 읽을 수 없어요. 변경하기 전에 OpenBot을 업데이트하세요.",
  "error.provider.useChangeFailed": "OpenBot이 제공자 설정을 변경할 수 없었어요.",
  "error.provider.accountsUnsupported": "{provider}은(는) 계정을 하나만 둘 수 있어요.",
  "error.provider.accountPoolUnsupported":
    "{provider}은(는) 에이전트를 여러 계정에 나눌 수 없어요. 에이전트마다 계정을 고르세요.",
  "error.provider.accountNeedsConnection": "다른 계정을 추가하기 전에 {provider}을(를) 연결하세요.",
  "error.provider.usageResetUnsupported": "{provider}은(는) 사용 한도를 초기화할 수 없어요.",
  "error.provider.signOutUnsupported": "OpenBot은 {provider} 로그인의 연결을 해제할 수 없습니다.",
  "error.provider.usageResetNotConnected": "사용량을 초기화하기 전에 이 {provider} 계정에 다시 로그인하세요.",
  "error.provider.accountLimit": "{provider}은(는) 계정을 최대 {limit}개까지 둘 수 있어요.",
  "error.provider.accountNotFound": "이 {provider} 계정이 이 컴퓨터에 없어요. 새로 고친 후 다시 시도해 주세요.",
  "error.provider.accountAlreadyAdded": "이 {provider} 계정은 이미 연결되어 있어요.",
  "error.provider.accountAlreadyAddedFromBrowser":
    "Google이 이미 연결된 {provider} 계정으로 로그인했어요. Google은 웹 브라우저에 로그인된 계정을 사용해요. 다른 계정을 추가하려면 코드로 계정 추가를 선택한 다음 Google 페이지에서 계정을 선택하세요.",
  "error.provider.accountDefault": "첫 번째 {provider} 계정은 제거할 수 없어요.",
  "error.provider.accountUsesKey":
    "이 {provider} 계정은 저장된 API 키를 사용하므로 로그인이 없어요. 키는 서버 설정 → 제공자에서 변경하세요.",
  "error.provider.accountNeedsKey":
    "새 {provider} 계정에는 API 키가 필요해요. 이 기기의 OpenBot을 업데이트한 후 계정을 다시 추가하세요.",
  "error.provider.accountKeyRefused":
    "{provider}에서 이 API 키를 받아들이지 않았어요. 키를 확인한 후 다시 시도해 주세요.",
  "error.provider.accountKeyUnreachable":
    "API 키를 확인하려 했지만 OpenBot이 {provider}에 연결하지 못했어요. 인터넷 연결을 확인한 후 다시 시도해 주세요.",
  "error.provider.accountKeySignedOut":
    "{provider}에서 이 계정의 API 키를 더 이상 받아들이지 않아요. 계정에 새 키를 입력하세요.",
  "error.provider.accountInUse": "이 계정을 사용하는 에이전트가 작업 중이에요. 에이전트가 멈춘 후 다시 시도해 주세요.",
  "error.provider.accountsReadOnly": "저장된 제공자 계정을 읽을 수 없어요. 변경하기 전에 OpenBot을 업데이트하세요.",
  "error.provider.accountSignedOut": "이 {provider} 계정은 로그아웃되었어요. 다시 로그인하세요.",
  "error.provider.sessionSettingUnavailable": "현재 제공자 세션에서는 이 설정을 사용할 수 없어요.",
  "error.provider.sessionSettingInvalid": "이 설정에 사용할 수 없는 값이에요.",
  "error.provider.sessionSettingsBusy": "세션 설정을 변경하기 전에 현재 턴이 끝날 때까지 기다려 주세요.",
  "error.provider.sessionSettingsTimedOut": "에이전트 세션이 제시간에 응답하지 않았어요. 다시 시도하세요.",
  "error.provider.piOutdated":
    "Pi {version}이(가) 너무 오래되었어요. 네이티브 RPC 및 MCP 지원을 위해 Pi 1.1.0 이상을 설치하세요.",
  "error.provider.nativeMissing": "{provider} CLI가 설치되어 있지 않아요. 설정에서 다운로드하세요.",
  "error.provider.nativeNotStarted":
    "OpenBot이 설치된 {provider}를 찾았지만 시작되지 않았어요. {provider}를 업데이트하거나 다시 설치한 다음 다시 시도하세요.",
  "error.provider.nativeManagedNotStarted":
    "이 서버를 실행하는 컴퓨터에서 {provider}가 시작되지 않았어요. 그 컴퓨터에서 OpenBot을 다시 시작하세요. 그래도 시작되지 않으면 도움말 > 문제 신고를 선택하세요.",
  "error.provider.nativeVersionUnreadable": "{provider} CLI 버전을 읽을 수 없었어요.",
  "error.provider.piSessionBusy": "현재 Pi 턴이 끝날 때까지 기다려 주세요.",
  "error.provider.acpSessionBusy": "{provider}이(가) 중지된 턴을 아직 마무리하고 있습니다. 잠시 후 다시 시도해 주세요.",
  "error.provider.acpSettingsConflict":
    "OpenBot이 설정을 적용하는 동안 {provider}이(가) 이 채팅을 변경했습니다. 다시 시도하세요.",
  "error.provider.acpSessionStale":
    "{provider}이(가) 이 채팅의 최신 버전을 불러오지 못했어요. 메시지를 다시 보내 주세요.",
  "error.provider.acpModelNotOffered":
    "{provider}에서 지금 {model}을(를) 제공하지 않아요. 이 에이전트에 다른 모델을 선택한 후 다시 시도해 주세요.",
  "error.provider.piStopped": "Pi가 실행 중이 아니에요. Pi를 연결한 후 다시 시도해 주세요.",
  "error.provider.piStartTimeout":
    "{provider} 시작에 너무 오래 걸렸어요. {provider}을(를) 다시 시작한 후 다시 시도해 주세요.",
  "error.provider.piSessionMissing": "이 컴퓨터에서 Pi 세션 파일을 사용할 수 없어요.",
  "error.provider.piResumeCancelled": "Pi가 세션 재개를 취소했어요. 다시 시도해 주세요.",
  "error.provider.piSessionIdentity": "Pi가 다른 세션을 반환했어요. 저장된 세션은 교체되지 않았어요.",
  "error.provider.piExtensionFailed":
    "확장 프로그램을 불러올 수 없어 Pi가 중지되었습니다. 이 확장 프로그램을 제거하거나 업데이트한 후 다시 시도하세요. {detail}",
  "error.provider.piThreadStopped":
    "Pi가 이 턴을 마치기 전에 예기치 않게 중지되었습니다. 계속하려면 메시지를 보내세요.",
  "error.provider.piModelInvalid": "제공자가 포함된 Pi 모델을 선택하세요.",
  "error.provider.piToolInvalid": "도구가 올바르지 않은 결과를 반환했어요.",
  "error.provider.piSignIn": "호스트 컴퓨터의 Pi에서 /login을 사용하세요. 로그인이 끝나면 Pi를 닫으세요.",
  "error.provider.museBusy": "Muse 세션이 바빠요.",
  "error.provider.museStopped": "Muse 클라이언트가 실행 중이 아니에요.",
  "error.provider.museUnexpectedProvider": "Muse가 예상하지 못한 모델 제공자를 반환했어요.",
  "error.provider.museNoActiveTurn": "Muse에 방향을 지시할 진행 중인 턴이 없어요.",
  "error.provider.museInvalidProtocol": "Muse가 올바르지 않은 프로토콜 응답을 반환했어요.",
  "error.provider.museNotStarted": "Muse가 시작되지 않았어요.",
  "error.provider.museNativeWindows": "Muse에는 Windows용 네이티브 실행 파일이 필요해요.",
  "error.provider.museStartTimeout": "Muse 초기화 시간이 초과되었어요.",
  "error.provider.museStartStopped": "Muse가 초기화 중에 중지되었어요.",
  "error.provider.museProtocolVersion": "지원하지 않는 Muse 프로토콜 버전이에요.",
  "error.provider.museHistoryRequired": "Muse는 세션 기록을 유지해야 해요.",
  "error.provider.museRequestUnsupported": "지원하지 않는 Muse 서버 요청이에요.",
  "error.provider.museConnectionFailed": "Muse 연결에 실패했어요. 대화를 재개해서 저장된 기록을 복구하세요.",
  "error.provider.museChatStopped": "이 답변 중에 Muse가 멈췄어요. 메시지를 다시 보내 주세요.",
  "error.provider.museUnknownSession": "알 수 없는 Muse 세션이에요.",
  "error.provider.museInvalidToolResult": "올바르지 않은 OpenBot 도구 결과예요.",
  "error.provider.museMcpRequired": "Muse는 세션 MCP 서버를 지원해야 해요.",
  "error.provider.museSessionMismatch": "Muse가 다른 세션을 반환했어요.",
  "error.provider.museCompactRejected": "Muse가 압축을 수락하지 않았어요.",
  "error.provider.museTurnMismatch": "Muse가 다른 턴을 반환했어요.",
  "error.provider.museHistoryMismatch": "Muse 기록이 세션을 넘나들었어요.",
  "error.provider.museRecoveryFailed": "Muse가 누락된 이벤트를 복구할 수 없었어요.",
  "error.provider.museHistoryStalled": "Muse 기록 커서가 진행되지 않았어요.",
  "error.provider.museApprovalUnavailable": "Muse가 이 승인 응답을 제공하지 않았어요.",
  "error.provider.museHistoryOwner": "Muse 기록이 다른 세션에 속해 있어요.",
  "error.provider.museHistoryMissing": "Muse가 세션 기록을 반환하지 않았어요.",
  "error.provider.museEmptyInput": "Muse에는 텍스트나 이미지가 필요해요.",
  "error.provider.museMethodUnsupported": "Muse가 {method}을(를) 지원하지 않아요.",
  "error.provider.museTurnFailed": "Muse 턴에 실패했어요.",
  "error.provider.museModelUnavailable":
    "Muse에서 이 모델을 사용할 수 없어요. 이 에이전트가 실행되는 국가에서 Muse를 사용할 수 없거나, 이 계정에 모델 접근 권한이 없을 수 있어요. 다른 모델을 선택한 다음 다시 시도하세요.\n{detail}",
  "error.provider.museSavedKeyFailed":
    "Muse가 이 요청을 완료하지 못했어요. Muse는 로그인이 아닌 저장된 Meta API 키를 사용해요. 키를 교체하거나, 설정에서 키를 제거해 로그인을 사용하세요.\n{detail}",
  "error.provider.museProfileUnsupported":
    "Muse는 외부 도구에 접근하지 않고는 프로필을 생성할 수 없어요. 다른 제공자로 프로필을 생성한 후 에이전트에 Muse를 선택하세요.",
  "error.provider.museAuthUnverified":
    "Muse 인증이 확인되지 않았어요. 호스트 컴퓨터에서 연결하거나 Meta API 키를 설정하세요.",
  "error.provider.museSignIn": "계속하려면 호스트 컴퓨터에서 Muse에 로그인하세요.",
  "error.provider.inceptionSignIn": "계속하려면 Inception API 키를 추가하세요.",
  "error.provider.deepseekSignIn": "계속하려면 DeepSeek API 키를 추가하세요.",
  "error.provider.openrouterKeyLimit":
    "이 요청은 저장된 OpenRouter API 키의 지출 한도를 초과합니다. OpenRouter의 Keys 페이지에서 한도를 확인하세요.",
  "error.provider.openrouterInFlightBudget":
    "진행 중인 요청이 OpenRouter의 임시 지출 한도에 도달했습니다. 잠시 후 다시 시도하세요.",
  "error.provider.openrouterCreditLimit":
    "OpenRouter가 이 요청을 거부했습니다. OpenRouter의 Keys에서 API 키 한도를, Credits에서 잔액을 확인하세요. 더 저렴한 모델을 사용해 볼 수도 있습니다.",
  "error.provider.openrouterSignIn": "계속하려면 OpenRouter API 키를 추가하세요.",
  "error.provider.terminalLoginFailed":
    "로그인 터미널을 열 수 없었어요. 이 호스트에서 제공자 CLI를 열어 로그인한 후 제공자를 새로 고치세요.",
  "error.provider.nativeArchiveInvalid": "제공자 다운로드에 올바른 설치 파일이 없어요.",
  "error.provider.nativeChecksum": "제공자 설치 파일이 무결성 검사를 통과하지 못했어요.",
  "error.provider.registryUnavailable": "ACP 레지스트리를 사용할 수 없어요. 다시 시도해 주세요.",
  "error.provider.registryInvalid": "ACP 레지스트리가 올바르지 않은 데이터를 반환했어요.",
  "error.provider.registryMissing": "이 에이전트는 ACP 레지스트리에 없어요.",
  "error.provider.registryBusy": "이 에이전트의 설치가 이미 진행 중이에요.",
  "error.provider.registryCancelled": "에이전트 설치가 취소되었어요.",
  "error.provider.registryPrerequisite": "이 에이전트를 설치하기 전에 호스트에 {tool}을(를) 설치하세요.",
  "error.provider.registryBindingChanged": "설치 중에 사용자 지정 에이전트가 변경되었어요. 다시 시도해 주세요.",
  "error.provider.registryInstallFailed": "에이전트 설치에 실패했어요. 이전 설치는 변경되지 않았어요.",
  "error.provider.hermesInstallFailed":
    "Hermes Agent를 설치하지 못했어요. 다시 시도하거나 설치 가이드를 이용해 주세요.",
  "error.provider.hermesNeedsGitCurl": "Hermes Agent에는 git과 curl이 필요해요. 설치한 뒤 다시 시도해 주세요.",
  "error.provider.registryRemoveBusy":
    "에이전트를 제거하기 전에 에이전트 설치와 진행 중인 ACP 작업이 끝날 때까지 기다려 주세요.",
} as const satisfies PartialTranslation<typeof source>;
