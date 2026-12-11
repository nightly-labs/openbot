import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/site";

export const messages = {
  "status.site.protectedTitle": "보호된 페이지",
  "status.site.passwordPrompt": "이 페이지에는 비밀번호가 필요합니다.",
  "status.site.passwordLabel": "페이지 비밀번호",
  "status.site.open": "열기",
  "status.site.wrongPassword": "비밀번호가 올바르지 않습니다.",
  "status.site.unsupported": "이 브라우저에서는 이 페이지를 열 수 없습니다.",
  "status.site.showPassword": "비밀번호 표시",
  "status.site.hidePassword": "비밀번호 숨기기",
  "status.site.encryptedNote": "이 페이지는 암호화되어 있습니다. 비밀번호로만 열 수 있습니다.",
  "status.site.publishDashboard": "링크가 있는 모든 사람에게 ‘{title}’의 최신 버전을 공개할까요?",
  "status.site.publishLockedDashboard": "‘{title}’의 최신 버전에 비밀번호를 설정하여 게시할까요?",
  "status.site.stopDashboard": "‘{title}’ 게시를 중단할까요?",
  "status.site.deleteDashboard": "모든 멤버의 ‘{title}’ 페이지를 삭제할까요? 이 작업은 취소할 수 없습니다.",
} as const satisfies PartialTranslation<typeof source>;
