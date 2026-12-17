import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/email";

export const messages = {
  "error.email.serverTooOld":
    "이 서버는 이메일을 지원하지 않아요. 서버를 실행하는 컴퓨터에서 OpenBot을 업데이트하세요.",
  "error.email.tooLargeToSend": "이 이메일은 너무 커서 이 클라이언트로 보낼 수 없어요.",
  "error.email.auth": "메일 서버가 이 사용자 이름과 비밀번호를 받아들이지 않아요.",
  "error.email.appPassword":
    "이 제공자는 일반 비밀번호가 아닌 앱 비밀번호가 필요해요. 계정 설정에서 앱 비밀번호를 만들어 여기에 사용하세요.",
  "error.email.oauthOnly":
    "이 제공자는 비밀번호가 아닌 자체 로그인만 받아들여요. OpenBot은 아직 이 제공자에 연결할 수 없어요.",
  "error.email.network": "OpenBot이 메일 서버에 연결할 수 없어요. 서버 이름, 포트, 인터넷 연결을 확인하세요.",
  "error.email.tls": "메일 서버가 유효한 보안 연결을 제공하지 않았어요. 서버 이름과 보안 설정을 확인하세요.",
  "error.email.timeout": "메일 서버가 제시간에 응답하지 않았어요. 다시 시도하세요.",
  "error.email.server": "메일 서버가 요청을 거부했어요. 나중에 다시 시도하세요.",
  "error.email.senderRefused":
    "메일 서버가 이 메일함에서 이 주소로 보내는 것을 허용하지 않아요. 다른 보낸 사람 주소를 선택하세요.",
  "error.email.recipientRefused":
    "메일 서버가 받는 사람 한 명을 거부했어요. 받는 사람, 참조, 숨은 참조 주소를 확인하세요.",
  "error.email.messageRefused":
    "메일 서버가 이 메일을 거부해서 보내지 않았어요. 메일을 바꾸거나 메일 서비스 제공업체에 이유를 물어보세요.",
  "error.email.busy": "메일 서버가 지금은 이 메일을 받을 수 없어서 보내지 않았어요. 나중에 다시 시도하세요.",
  "error.email.maybeSent":
    "메일 서버가 이 메일을 확인하지 않아서 이미 보내졌을 수 있어요. 다시 보내기 전에 받는 사람에게 물어보세요.",
  "error.email.keywords": "이 메일 서버는 메시지에 태그를 저장할 수 없어요.",
  "error.email.duplicate": "이미 있어요.",
  "error.email.limit": "이 서버는 사서함의 최대 개수에 도달했습니다. 다른 사서함을 추가하기 전에 하나를 제거하세요.",
  "error.email.missing": "더 이상 존재하지 않아요. 메일을 다시 불러오세요.",
  "error.email.tooLarge": "파일이 너무 커요. 파일 수를 줄이거나 더 작은 파일을 보내세요.",
  "error.email.filesGone": "첨부한 파일이 더 이상 서버에 없어요. 파일을 제거하고 다시 첨부하세요.",
  "error.email.secretStorage": "OpenBot이 이 컴퓨터에 메일 비밀번호를 저장할 수 없어요.",
  "error.email.saveFailed": "OpenBot이 이 컴퓨터에 이메일 설정을 저장할 수 없어요.",
  "error.email.noReply": "모델이 답장을 작성하지 않았어요. 다시 시도하세요.",
} as const satisfies PartialTranslation<typeof source>;
