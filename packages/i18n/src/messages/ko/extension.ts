import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/extension";

export const messages = {
  "extension.signIn.unreachable":
    "이 브라우저에서 OpenBot이 {host}에 연결할 수 없습니다. 확장 프로그램의 사이트 액세스 설정에서 {host}에 액세스할 수 있는지, 방화벽, VPN 또는 회사 정책이 차단하지 않는지 확인한 후 다시 시도하세요.",
  "extension.signIn.accessOff": "Chrome이 OpenBot을 차단함",
  "extension.signIn.accessOffDetail": "{host} 액세스가 꺼져 있습니다.",
  "extension.signIn.allow": "허용",
  "extension.signIn.cannotReach": "OpenBot에 연결할 수 없음",
  "extension.signIn.tipVpn": "VPN 또는 프록시를 끄세요.",
  "extension.signIn.tipIt": "IT 팀에 {host} 허용을 요청하세요.",
  "extension.signIn.tipFirewall": "방화벽에서 Chrome을 허용하세요.",
  "extension.signIn.connected": "OpenBot에 연결됨",
  "extension.home.settings": "설정",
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
  "extension.signIn.appHint":
    "입력한 이메일을 쓰는 OpenBot 앱만 요청을 받아요. OpenBot의 설정 → 프로필에서 이메일을 확인하세요. 거기서 로그인 요청이 일시 중지되어 있으면 다시 켜기를 클릭하세요.",
} as const satisfies PartialTranslation<typeof source>;
