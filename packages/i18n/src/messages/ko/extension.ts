import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/extension";

export const messages = {
  "extension.home.settings": "설정",
  "extension.chat.queued": "대기 중",
  "extension.chat.sendNowFailed": "지금은 메시지를 보내지 못했어요. 에이전트가 작업을 마치면 받아요.",
  "extension.browser.shareTabs": "브라우저 탭 공유",
  "extension.browser.shareTabsDescription":
    "에이전트가 쿼리 매개변수 없이 열린 탭 제목과 페이지 주소를 보고, 탭을 사용하기 전에 확인을 요청해요.",
  "extension.signIn.withApp": "내 OpenBot 앱으로 보내기",
  "extension.signIn.appDescription": "컴퓨터와 휴대폰의 OpenBot으로 로그인 요청을 보내요.",
  "extension.signIn.email": "이메일",
  "extension.signIn.approveTitle": "기기에서 승인하세요",
  "extension.signIn.approveBody": "기기 중 하나에서 OpenBot을 열고 이 번호를 선택하세요.",
  "extension.signIn.number": "번호 {value}",
  "extension.signIn.deniedTitle": "요청 거부됨",
  "extension.signIn.deniedBody": "누군가 OpenBot 앱에서 거부했어요. 아무도 로그인하지 않았어요.",
  "extension.signIn.blockedTitle": "잘못된 번호",
  "extension.signIn.blockedBody": "누군가 OpenBot 앱에서 다른 번호를 선택했어요. 아무도 로그인하지 않았어요.",
  "extension.signIn.expiredTitle": "요청 만료됨",
  "extension.signIn.expiredBody": "5분 동안 아무도 응답하지 않았어요. 아무도 로그인하지 않았어요.",
  "extension.signIn.rateLimited": "로그인 요청이 너무 많아요. {minutes}분 후에 다시 시도하세요.",
} as const satisfies PartialTranslation<typeof source>;
