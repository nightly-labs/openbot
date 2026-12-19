import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/voice";

export const messages = {
  "error.voice.downloadFailed": "음성 모델을 다운로드할 수 없어요. 다시 시도해 주세요.",
  "error.voice.downloadUnreachable":
    "음성 모델을 다운로드하려고 huggingface.co에 연결할 수 없어요. 인터넷 연결과 프록시 설정을 확인한 후 다시 시도해 주세요.",
  "error.voice.downloadDiskSpace": "음성 모델을 저장할 디스크 공간이 부족해요. 공간을 확보한 후 다시 시도해 주세요.",
  "error.voice.downloadDamaged": "다운로드한 음성 모델이 손상되었어요. 다시 시도해 주세요.",
  "error.voice.downloadUnavailable": "huggingface.co가 지금 음성 모델을 보낼 수 없어요. 나중에 다시 시도해 주세요.",
  "error.voice.downloadStopped": "음성 모델 다운로드가 중지되었어요.",
  "error.voice.removeBusy": "음성 받아쓰기가 끝날 때까지 기다린 후 모델을 삭제해 주세요.",
  "error.voice.removeFailed": "음성 모델을 삭제할 수 없어요. 다시 시도해 주세요.",
  "error.voice.runtimeUnavailable": "이 플랫폼에서는 로컬 음성 받아쓰기를 사용할 수 없어요.",
  "error.voice.modelUnavailable": "음성 모델을 사용할 수 없어요.",
  "error.voice.transcriptionTimedOut": "음성 받아쓰기 시간이 초과되었어요.",
  "error.voice.prepareRequired":
    "로컬 음성 받아쓰기를 사용할 수 없어요. `bun run voice:prepare`를 실행한 후 OpenBot을 다시 시작해 주세요.",
  "error.voice.runtimeLoadFailed":
    "로컬 음성 받아쓰기를 시작하지 못했어요. OpenBot을 업데이트하거나, 설정 → 음성에서 클라우드 받아쓰기 모델 또는 음성 서버를 선택해 주세요.",
  "error.voice.transcriptionFailed": "OpenBot이 이 녹음을 받아쓰지 못했어요.",
  "error.voice.notUnderstood":
    "OpenBot이 이 녹음을 알아듣지 못했어요. 다시 말하거나 설정 → 음성에서 언어와 음성 인식 모델을 확인해 주세요.",
  "error.voice.videoModelMissing": "설정 → 음성에 녹음용 음성 인식 모델이 설정되어 있지 않아요.",
  "error.voice.videoModelMissingServer":
    "이 서버에 음성 인식 모델이 설정되어 있지 않아요. 소유자나 관리자가 서버 설정의 음성 인식에서 모델을 설정할 수 있어요.",
  "error.voice.videoModelLiveOnly":
    "ElevenLabs는 실시간 받아쓰기에만 쓸 수 있어서 동영상을 받아 적을 수 없어요. 설정 → 음성 → 음성 인식에서 이 컴퓨터의 모델이나 Groq API 키를 쓰는 Groq 모델을 선택해 주세요.",
  "error.voice.videoModelLiveOnlyServer":
    "이 서버는 음성 인식에 ElevenLabs를 써요. ElevenLabs는 실시간 받아쓰기에만 쓸 수 있어서 동영상을 받아 적을 수 없어요. 소유자나 관리자가 서버 설정의 음성 인식에서 모델을 선택할 수 있어요.",
  "error.voice.cloud.keyRequired": "설정 → 음성에서 {provider} API 키를 추가해 주세요.",
  "error.voice.cloud.keyRejected": "{provider}가 API 키를 받아들이지 않았어요. 설정 → 음성에서 키를 확인해 주세요.",
  "error.voice.cloud.quotaExceeded": "{provider} 사용량을 모두 소진했어요.",
  "error.voice.cloud.rateLimited": "{provider}가 바빠요. 잠시 후 다시 시도해 주세요.",
  "error.voice.cloud.termsRequired": "ElevenLabs 계정에서 약관에 동의한 후 다시 시도해 주세요.",
  "error.voice.cloud.streamEnded": "받아쓰기 스트림이 종료되었어요. 다시 녹음해 주세요.",
  "error.voice.cloud.tooLong": "녹음이 너무 길어요.",
  "error.voice.cloud.keySaveFailed": "{provider} API 키를 저장할 수 없어요.",
  "error.voice.speech.runtimeUnavailable": "이 플랫폼에서는 로컬 음성 읽기를 사용할 수 없어요.",
  "error.voice.speech.modelRequired": "설정 → 음성에서 음성 읽기 모델을 다운로드해 주세요.",
  "error.voice.speech.timedOut": "답변을 소리 내어 읽는 시간이 초과되었어요.",
  "error.voice.speech.failed": "OpenBot이 답변을 소리 내어 읽지 못했어요.",
  "error.voice.speech.providerRefused": "{provider}가 오디오 생성을 거부했어요: {reason}",
  "error.voice.recordingNotKept": "OpenBot이 음성 녹음을 보관하지 못했어요.",
  "error.voice.live.timedOut": "Codex 라이브 음성이 제시간에 시작되지 않았어요. 다시 시도하세요.",
  "error.voice.live.failed": "라이브 음성이 중지되었어요: {reason}",
  "error.voice.live.disconnected": "라이브 음성 연결이 끊어졌어요.",
  "error.voice.live.connectionLost": "라이브 음성 연결이 끊어졌어요. 마이크 음소거를 해제하면 다시 시작해요.",
  "error.voice.live.startFailed":
    "라이브 음성을 시작하지 못했어요. 나중에 다시 시도하거나, 음성으로 대화하려면 설정에서 라이브 음성을 끄세요. 이유: {reason}",
  "error.voice.live.hostFailed":
    "서버가 라이브 음성을 시작하지 못했어요. 서버의 OpenBot이 이전 버전이면 소유자에게 그 컴퓨터의 OpenBot을 업데이트해 달라고 요청한 다음 다시 시도하세요. 또는 음성으로 대화하려면 설정에서 라이브 음성을 끄세요.",
  "error.voice.live.signIn": "라이브 음성을 사용하려면 ChatGPT 계정으로 Codex에 로그인하세요.",
  "error.voice.live.chooseAccount":
    "이 ChatGPT 계정은 라이브 음성을 사용할 수 없습니다. 설정 → 음성에서 요금제에 음성이 포함된 계정을 선택하세요.",
  "error.voice.live.unavailable":
    "OpenAI가 라이브 음성을 시작하지 못했습니다. OpenAI 측 문제입니다. 나중에 다시 시도하세요.",
  "error.voice.live.refused":
    "OpenAI가 라이브 음성 시작을 거부했습니다. 나중에 다시 시도하거나, 음성으로 대화하려면 설정에서 라이브 음성을 끄세요.",
  "error.voice.live.off": "Codex 라이브 음성이 꺼져 있습니다. 설정 → 음성에서 켜세요.",
  "error.voice.geminiLive.off": "Gemini 라이브 음성이 꺼져 있어요. 설정 → 음성에서 켜세요.",
  "error.voice.geminiLive.serverKeyRequired":
    "이 서버에는 Gemini API 키가 없어요. 소유자나 관리자가 서버 설정 → 에이전트 기본값에서 추가할 수 있어요.",
  "error.voice.geminiLive.serverKeyRejected":
    "Google이 이 서버의 Gemini API 키를 받아들이지 않았어요. 소유자나 관리자가 서버 설정 → 에이전트 기본값에서 변경할 수 있어요.",
  "error.voice.geminiLive.unavailable": "이 Gemini API 키로는 Gemini 4 Live를 사용할 수 없어요.",
  "error.voice.geminiLive.failed": "Gemini 라이브 음성을 시작하지 못했어요: {reason}",
  "error.voice.geminiLive.badAnswer": "Google이 OpenBot이 읽을 수 없는 응답을 보냈어요. 다시 시도하세요.",
  "error.voice.geminiLive.connectionLost":
    "Gemini 라이브 음성 연결이 끊어졌어요. 마이크 음소거를 해제하면 다시 시작해요.",
  "error.voice.server.modelUnsupported":
    "{host}에서 {model}(으)로 받아쓰기를 할 수 없습니다. 설정 → 음성에서 음성 서버의 다른 받아쓰기 모델을 선택하세요.",
} as const satisfies PartialTranslation<typeof source>;
