import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/preview";

export const messages = {
  "preview.panel.label": "파일 미리 보기",
  "preview.panel.resize": "파일 미리 보기 크기 조절",
  "preview.panel.copy": "파일 텍스트 복사",
  "preview.panel.openExternally": "외부 앱에서 파일 열기",
  "preview.panel.download": "파일 다운로드",
  "preview.panel.reveal": "Finder에서 파일 보기",
  "preview.panel.transfer.title": "서버에서 다운로드 중",
  "preview.panel.transfer.speed": "{size}/초",
  "preview.panel.transfer.timeLeft": "{time} 남음",
  "preview.panel.close": "파일 미리 보기 닫기",
  "preview.panel.back": "뒤로",
  "preview.panel.rawMarkdown": "Markdown 소스 보기",
  "preview.panel.rawHtml": "HTML 소스 보기",
  "preview.panel.wrapLines": "긴 줄 줄바꿈",
  "preview.folder.empty": "이 폴더는 비어 있어요.",
  "preview.folder.truncated": "처음 {limit}개 항목만 표시해요.",
  "preview.truncated": "{limit}자 이후는 미리 보기에서 잘렸어요.",
  "preview.unavailable": "미리 볼 수 없어요.",
  "preview.unsupported.title": "미리 볼 수 없음",
  "preview.unsupported.description": "이 파일 형식은 기본 앱에서 열 수 있어요.",
  "preview.unsupported.openExternally": "외부 앱에서 열기",
  "preview.tooLarge.title": "파일이 너무 커서 미리 볼 수 없음",
  "preview.tooLarge.description": "미리 보기는 100MB까지 가능해요. 이 파일은 기본 앱에서 열 수 있어요.",
  "preview.tooLarge.pageDescription":
    "HTML 페이지는 여기에서 {megabytes}MB까지 보여요. 파일을 보려면 OpenBot 밖에서 열어 주세요.",
  "preview.opening": "{name} 여는 중…",
  "preview.spreadsheet.readFailed": "이 스프레드시트를 읽을 수 없어요.",
  "preview.spreadsheet.tooLarge":
    "이 스프레드시트는 너무 커서 미리 볼 수 없어요. 전체를 보려면 파일을 열거나 다운로드하세요.",
  "preview.spreadsheet.truncated": "처음 {rows}행, {columns}열까지만 미리 볼 수 있어요.",
  "preview.document.readFailed": "이 문서를 읽을 수 없어요.",
  "preview.document.empty": "이 문서에는 표시할 텍스트가 없어요.",
  "preview.document.truncated": "문서의 앞부분까지만 미리 볼 수 있어요.",
} as const satisfies PartialTranslation<typeof source>;
