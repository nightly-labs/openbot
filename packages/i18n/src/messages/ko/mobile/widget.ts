import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/mobile/widget";

export const messages = {
  "mobile.widget.needsYou.title": "확인 필요",
  "mobile.widget.needsYou.inline": "확인 필요: {number}",
  "mobile.widget.needsYou.clear": "모두 처리됨",
  "mobile.widget.needsYou.clearDetail": "지금 확인이 필요한 에이전트가 없습니다.",
  "mobile.widget.state.approval": "승인",
  "mobile.widget.state.question": "질문",
  "mobile.widget.state.takeover": "브라우저",
  "mobile.widget.state.working": "작업 중",
  "mobile.widget.state.idle": "대기",
  "mobile.widget.updated": "{time}에 업데이트됨",
  "mobile.widget.agents.title": "에이전트",
  "mobile.widget.agents.empty": "아직 에이전트가 없습니다. OpenBot에서 에이전트를 추가하세요.",
  "mobile.widget.agents.first": "첫 번째 고정 에이전트",
  "mobile.widget.agents.waiting": "확인 필요: {names}",
  "mobile.widget.chats.title": "최근 채팅",
  "mobile.widget.chats.noReply": "아직 답장이 없습니다.",
  "mobile.widget.routines.title": "루틴",
  "mobile.widget.routines.next": "다음 루틴",
  "mobile.widget.routines.empty": "예정된 루틴이 없습니다.",
  "mobile.widget.routines.failed": "마지막 실행 실패: {name}",
  "mobile.widget.locked.title": "OpenBot이 잠겨 있습니다",
  "mobile.widget.locked.detail": "에이전트를 보려면 OpenBot을 열고 잠금을 해제하세요.",
  "mobile.widget.signedOut.title": "OpenBot에 로그인",
  "mobile.widget.signedOut.detail": "로그인하면 여기에서 에이전트를 볼 수 있습니다.",
} as const satisfies PartialTranslation<typeof source>;
