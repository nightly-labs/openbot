import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/messaging";

export const messages = {
  "status.messaging.working": "작업 중이에요…",
  "status.messaging.queued": "대기 중: 이전 요청이 끝나기를 기다리고 있어요. 답변은 여기에 올라와요.",
  "status.messaging.busy": "대기 중인 요청이 너무 많아요. 나중에 다시 시도해 주세요.",
  "status.messaging.requestRefused":
    "{name}님의 메시지가 에이전트에 전달되지 않았어요. 대기 중인 요청이 너무 많았어요. 에이전트가 한가할 때 다시 보내 주세요.",
  "status.messaging.failed": "OpenBot이 이 요청을 끝내지 못했어요. 자세한 내용은 OpenBot 호스트에서 확인하세요.",
  "status.messaging.stalled":
    "에이전트가 오랫동안 진행되지 않아 OpenBot이 이 요청을 끝냈어요. 메시지를 다시 보내 주세요.",
  "status.messaging.noAnswer": "OpenBot이 텍스트 답변 없이 작업을 마쳤어요.",
  "status.messaging.answerNotPosted":
    "에이전트가 작업을 마쳤지만 OpenBot이 답변이 여기에 게시되었는지 확인하지 못했어요. 답변이 보이지 않으면 메시지를 다시 보내 주세요.",
  "status.messaging.answerNotConfirmed":
    "OpenBot이 이 답변이 게시되었는지 확인하지 못했어요. 상대방이 답변을 받지 못했을 수 있어요.",
  "status.messaging.noAgent":
    "아직 여기서 답변할 수 있는 에이전트가 없어요. OpenBot에서 Slack Orchestrator를 추가하세요.",
  "status.messaging.delegated": "팀원이 작업 중이에요. 답변은 여기에 올라와요.",
  "status.messaging.delegatedBehindOtherWork": "팀원이 지금 하는 작업을 마치면 시작해요. 답변은 여기에 올라와요.",
  "status.messaging.delegatedTo": "팀원 {agent}이(가) 작업 중이에요. 답변은 여기에 올라와요.",
  "status.messaging.delegatedToBusy": "팀원 {agent}이(가) 지금 하는 작업을 마치면 시작해요. 답변은 여기에 올라와요.",
  "status.messaging.stopped": "중지됨",
  "status.messaging.stop": "중지",
  "status.messaging.approvalTitle": "OpenBot이 계속 진행하려면 승인이 필요해요.",
  "status.messaging.approvalTitleTeammate": "팀원 {agent}이(가) 계속 진행하려면 승인이 필요해요.",
  "status.messaging.approvalCommand": "명령 실행",
  "status.messaging.approvalFileChange": "파일 변경",
  "status.messaging.approvalPermissions": "추가 권한 받기",
  "status.messaging.approve": "승인",
  "status.messaging.deny": "거부",
  "status.messaging.approvedBy": "{user} 님이 승인했어요.",
  "status.messaging.deniedBy": "{user} 님이 거부했어요.",
  "status.messaging.answeredOnHost": "OpenBot 호스트에서 답변했어요.",
  "status.messaging.requestInactive": "이 요청은 더 이상 유효하지 않아요.",
  "status.messaging.onlyRequester": "{user} 님만 할 수 있어요. OpenBot 호스트에서도 답변할 수 있어요.",
  "status.messaging.hostOnly": "OpenBot 호스트에서만 이 요청에 답변할 수 있어요.",
  "status.messaging.filesSkipped": "일부 파일을 보내지 못했어요: {names}.",
  "status.messaging.orchestratorName": "Slack Orchestrator",
  "status.messaging.orchestratorTitle": "Slack에서 답변하고 팀에 요청해요",
  "status.messaging.discordNoAgent":
    "아직 여기서 답변할 수 있는 에이전트가 없어요. OpenBot에서 Discord Orchestrator를 추가하세요.",
  "status.messaging.discordOrchestratorName": "Discord Orchestrator",
  "status.messaging.discordOrchestratorTitle": "Discord에서 답변하고 팀에 요청해요",
  "status.messaging.integrationsSection": "연동",
  "status.messaging.signInReceived": "OpenBot이 Slack 설치를 받았어요. 이 탭을 닫아도 돼요.",
  "status.messaging.signInUnknown": "OpenBot이 시작한 Slack 설치가 아니에요. OpenBot에서 다시 시작해 주세요.",
  "status.messaging.telegramNoAgent":
    "아직 여기서 답변할 수 있는 에이전트가 없어요. OpenBot에서 마켓플레이스 > 앱 > Telegram을 열고 에이전트 추가를 클릭하세요.",
  "status.messaging.telegramLinked":
    "OpenBot이 이 채팅에 연결되었어요. {bot}을(를) 멘션하거나 OpenBot의 메시지에 답장해서 에이전트에게 요청하세요.",
  "status.messaging.telegramNotLinked":
    "OpenBot이 이 채팅에 연결되어 있지 않아요. 연결하려면 OpenBot 앱을 열고 마켓플레이스 → 앱 → Telegram에서 '그룹에 추가' 또는 '1:1 채팅 열기'를 선택하세요.",
  "status.messaging.telegramLinkTaken":
    "다른 OpenBot 계정이 이 채팅에 연결되어 있어요. 내 OpenBot에 연결하려면 먼저 다른 계정에서 연결을 해제하세요: 마켓플레이스 → 앱 → Telegram → '연결 해제'.",
  "status.messaging.telegramLinkLimit":
    "이 OpenBot 서버의 Telegram 채팅 수가 최대치에 도달했어요. 이 채팅을 연결하려면 OpenBot에서 다른 채팅의 연결을 해제하세요: 마켓플레이스 → 앱 → Telegram.",
  "status.messaging.telegramLinkExpired":
    "이 링크는 만료되었거나 이미 사용되었어요. OpenBot에서 마켓플레이스 → 앱 → Telegram으로 이동해 '1:1 채팅 열기' 또는 '그룹에 추가'를 다시 선택하세요.",
  "status.messaging.telegramLinkFailed":
    "OpenBot이 이 채팅을 연결하지 못했어요. 몇 분 기다린 다음 OpenBot에서 마켓플레이스 → 앱 → Telegram으로 이동해 '그룹에 추가' 또는 '1:1 채팅 열기'를 다시 선택하세요.",
  "status.messaging.telegramLinkRefusedGroup":
    "OpenBot이 이 그룹을 연결하지 못했어요. 가능한 원인: 링크가 만료되었거나, OpenBot 서버의 채팅 수가 최대치에 도달했거나, 다른 OpenBot 계정이 이 그룹에 연결되어 있어요. OpenBot에서 마켓플레이스 → 앱 → Telegram으로 이동해 '그룹에 추가'를 다시 선택하세요.",
  "status.messaging.telegramOrchestratorName": "Telegram Orchestrator",
  "status.messaging.telegramOrchestratorTitle": "Telegram에서 답변하고 팀에 요청해요",
  "status.messaging.whatsappNoAgent":
    "아직 여기서 답변할 수 있는 에이전트가 없어요. OpenBot에서 WhatsApp Orchestrator를 추가하세요.",
  "status.messaging.whatsappApprovalMenu": "승인하려면 1, 거부하려면 2로 답장하세요.",
  "status.messaging.whatsappStopMenu": "중지하려면 “stop”으로 답장하세요.",
  "status.messaging.whatsappPairingCode":
    "이 번호는 소유자가 허용한 사람에게만 답해요. 소유자에게 이 코드를 알려 주세요: {code}",
  "status.messaging.whatsappPairingApproved": "이제 이 번호로 요청을 보낼 수 있어요.",
  "status.messaging.whatsappOwnChat": "나에게 메시지 보내기",
  "status.messaging.whatsappWelcomeOwn":
    "👋 *OpenBot이 연결되었습니다*\n\n여기에 써서 에이전트에게 요청하세요. WhatsApp Orchestrator가 답하거나 알맞은 에이전트에게 작업을 넘깁니다.\n\n요청을 중지하려면 *stop*을 보내세요.",
  "status.messaging.whatsappWelcomeDedicated":
    "👋 *OpenBot이 연결되었습니다*\n\nOpenBot에서 허용한 사람은 이제 이 번호로 쓸 수 있습니다. 새로운 사람은 코드를 받습니다. OpenBot의 요청에서 승인하세요.\n\n요청을 중지하려면 *stop*을 보내세요.",
  "status.messaging.whatsappOtherOpenBot":
    "이 WhatsApp 번호에 다른 OpenBot도 연결되어 있어 답변이 두 개 올 수 있습니다. 해결하려면 휴대폰의 WhatsApp에서 ‘연결된 기기’를 열고 사용하지 않는 OpenBot을 로그아웃하세요.",
  "status.messaging.whatsappPaused":
    "짧은 시간에 메시지가 너무 많이 와서 OpenBot이 10분 동안 여기서 답변을 멈췄습니다. 이 번호에 다른 OpenBot도 연결되어 있다면 휴대폰의 WhatsApp에서 ‘연결된 기기’를 열고 사용하지 않는 OpenBot을 로그아웃하세요.",
  "status.messaging.whatsappNotDelivered": "WhatsApp이 이 답변을 받지 않아 상대방에게 전달되지 않았습니다.",
  "status.messaging.whatsappPartlyDelivered": "WhatsApp이 이 답변의 일부를 받지 않아 상대방에게 일부만 전달되었습니다.",
  "status.messaging.whatsappOrchestratorName": "WhatsApp Orchestrator",
  "status.messaging.whatsappOrchestratorTitle": "WhatsApp에서 답변하고 팀에 요청해요",
} as const satisfies PartialTranslation<typeof source>;
