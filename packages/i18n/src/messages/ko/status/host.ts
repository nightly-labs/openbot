import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/host";

export const messages = {
  "status.host.sessionRecovery":
    "OpenBot이 저장된 세션을 읽을 수 없습니다. 기존 키링이 잠겨 있거나 없을 수 있습니다. 다시 로그인하거나 보관함을 초기화하기 전에 기존 키링에 다시 액세스할 수 있도록 설정하고 서버를 재시작하세요.",
  "status.host.registered": "이 OpenBot을 WebRTC 접속용으로 등록했어요.",
  "status.host.keyRotated": "서버 키가 바뀌었어요. 페어링된 기기는 그대로 유지돼요.",
  "status.host.identityUpdated": "서버 ID를 업데이트했어요.",
  "status.host.starting": "WebRTC 호스트를 시작하는 중…",
  "status.host.ready": "이 OpenBot은 WebRTC 연결을 받을 준비가 됐어요.",
  "status.host.readyEmailSubject": "OpenBot 서버가 준비되었습니다",
  "status.host.readyEmailTitle": "서버가 준비되었습니다",
  "status.host.readyEmailInstructions":
    "이 이메일 주소로 OpenBot에 로그인하세요. 그런 다음 서버 목록에서 {name}을 선택하세요.",
  "status.host.readyEmailOpen": "OpenBot으로 이동",
  "status.host.readyEmailHelp": "도움이 필요하시면 이 이메일에 답장해 주세요.",
  "status.host.readyEmailFooter": "사용자 지정 서버를 주문하셔서 이 이메일을 보내드립니다.",
  "status.host.signalLost": "지금은 다른 기기에서 이 OpenBot에 연결할 수 없어요. 다시 연결하는 중이에요.",
  "status.host.stopping": "이 OpenBot을 비공개로 전환하는 중…",
  "status.host.private": "이 OpenBot은 비공개예요.",
  "status.host.removed": "이 OpenBot이 계정에서 삭제되었어요. 공유하려면 다시 게시하세요.",
} as const satisfies PartialTranslation<typeof source>;
