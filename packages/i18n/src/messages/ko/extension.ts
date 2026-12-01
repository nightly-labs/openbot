import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/extension";

export const messages = {
  "extension.home.settings": "설정",
  "extension.browser.shareTabs": "브라우저 탭 공유",
  "extension.browser.shareTabsDescription":
    "에이전트가 쿼리 매개변수 없이 열린 탭 제목과 페이지 주소를 보고, 탭을 사용하기 전에 확인을 요청해요.",
} as const satisfies PartialTranslation<typeof source>;
