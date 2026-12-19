import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/voice";

export const messages = {
  "error.voice.downloadFailed": "Не удалось скачать голосовую модель. Повторите попытку.",
  "error.voice.downloadUnreachable":
    "OpenBot не удалось подключиться к huggingface.co, чтобы загрузить голосовую модель. Проверьте подключение к интернету и настройки прокси, затем повторите попытку.",
  "error.voice.downloadDiskSpace":
    "Недостаточно свободного места на диске для голосовой модели. Освободите место, затем повторите попытку.",
  "error.voice.downloadDamaged": "Загруженная голосовая модель повреждена. Повторите попытку.",
  "error.voice.downloadUnavailable":
    "huggingface.co сейчас не может отправить голосовую модель. Повторите попытку позже.",
  "error.voice.downloadStopped": "Скачивание голосовой модели остановлено.",
  "error.voice.removeBusy": "Дождитесь окончания расшифровки голоса, затем удалите модель.",
  "error.voice.removeFailed": "Не удалось удалить голосовую модель. Повторите попытку.",
  "error.voice.runtimeUnavailable": "На этой платформе локальное распознавание голоса недоступно.",
  "error.voice.modelUnavailable": "Модель для голоса недоступна.",
  "error.voice.transcriptionTimedOut": "Время ожидания расшифровки голоса истекло.",
  "error.voice.prepareRequired":
    "Локальное распознавание голоса недоступно. Запустите `bun run voice:prepare` и перезапустите OpenBot.",
  "error.voice.runtimeLoadFailed":
    "Не удалось запустить локальное распознавание голоса. Обновите OpenBot или выберите облачную модель диктовки или голосовой сервер в разделе «Настройки» → «Голос».",
  "error.voice.transcriptionFailed": "OpenBot не удалось расшифровать эту запись.",
  "error.voice.notUnderstood":
    "OpenBot не удалось разобрать эту запись. Скажите ещё раз или проверьте язык и модель распознавания речи в разделе «Настройки» → «Голос».",
  "error.voice.videoModelMissing":
    "В разделе «Настройки» → «Голос» не настроена модель распознавания речи для записей.",
  "error.voice.videoModelMissingServer":
    "На этом сервере не настроена модель распознавания речи. Владелец или администратор может настроить модель в настройках сервера, в разделе «Распознавание речи».",
  "error.voice.videoModelLiveOnly":
    "ElevenLabs работает только для диктовки в реальном времени, поэтому не может расшифровывать видео. В разделе «Настройки» → «Голос» → «Распознавание речи» выберите модель на этом компьютере или модель Groq с вашим API-ключом Groq.",
  "error.voice.videoModelLiveOnlyServer":
    "Этот сервер использует ElevenLabs для распознавания речи. ElevenLabs работает только для диктовки в реальном времени, поэтому не может расшифровывать видео. Владелец или администратор может выбрать модель в настройках сервера, в разделе «Распознавание речи».",
  "error.voice.cloud.keyRequired": "Добавьте API-ключ {provider} в разделе «Настройки» → «Голос».",
  "error.voice.cloud.keyRejected": "{provider} не принял API-ключ. Проверьте ключ в разделе «Настройки» → «Голос».",
  "error.voice.cloud.quotaExceeded": "Квота {provider} исчерпана.",
  "error.voice.cloud.rateLimited": "{provider} перегружен. Повторите попытку чуть позже.",
  "error.voice.cloud.termsRequired": "Примите условия ElevenLabs в своём аккаунте ElevenLabs и повторите попытку.",
  "error.voice.cloud.streamEnded": "Передача диктовки прервалась. Запишите ещё раз.",
  "error.voice.cloud.tooLong": "Запись слишком длинная.",
  "error.voice.cloud.keySaveFailed": "Не удалось сохранить API-ключ {provider}.",
  "error.voice.speech.runtimeUnavailable": "Локальный синтез речи недоступен на этой платформе.",
  "error.voice.speech.modelRequired": "Скачайте модель синтеза речи в разделе «Настройки» → «Голос».",
  "error.voice.speech.timedOut": "Время чтения ответа вслух истекло.",
  "error.voice.speech.failed": "OpenBot не смог прочитать ответ вслух.",
  "error.voice.speech.providerRefused": "{provider} отказался создать аудио: {reason}",
  "error.voice.recordingNotKept": "OpenBot не смог сохранить голосовую запись.",
  "error.voice.live.timedOut": "Живой голос Codex не запустился вовремя. Попробуйте ещё раз.",
  "error.voice.live.failed": "Живой голос остановлен: {reason}",
  "error.voice.live.disconnected": "Живой голос отключён.",
  "error.voice.live.connectionLost": "Живой голос потерял соединение. Включите микрофон, чтобы запустить его снова.",
  "error.voice.live.startFailed":
    "Не удалось запустить живой голос. Повторите попытку позже или выключите живой голос в Настройках, чтобы говорить голосом. Причина: {reason}",
  "error.voice.live.hostFailed":
    "Сервер не смог запустить живой голос. Если на нём старая версия OpenBot, попросите владельца обновить OpenBot на этом компьютере, затем попробуйте снова. Или выключите живой голос в Настройках, чтобы говорить голосом.",
  "error.voice.live.signIn": "Войдите в Codex с аккаунтом ChatGPT, чтобы использовать живой голос.",
  "error.voice.live.chooseAccount":
    "Этот аккаунт ChatGPT не может использовать живой голос. В разделе Настройки → Голос выберите аккаунт, тариф которого включает голос.",
  "error.voice.live.unavailable":
    "OpenAI не удалось запустить живой голос. Проблема на стороне OpenAI. Повторите попытку позже.",
  "error.voice.live.refused":
    "Запуск живого голоса отклонён на стороне OpenAI. Повторите попытку позже или выключите живой голос в Настройках, чтобы говорить голосом.",
  "error.voice.live.off": "Живой голос Codex выключен. Включите его в Настройки → Голос.",
  "error.voice.geminiLive.off": "Живой голос Gemini выключен. Включите его в Настройки → Голос.",
  "error.voice.geminiLive.serverKeyRequired":
    "На этом сервере нет ключа Gemini API. Владелец или администратор добавляет его в разделе Настройки сервера → Настройки агентов по умолчанию.",
  "error.voice.geminiLive.serverKeyRejected":
    "Google не принял ключ Gemini API этого сервера. Владелец или администратор меняет его в разделе Настройки сервера → Настройки агентов по умолчанию.",
  "error.voice.geminiLive.unavailable": "Этот ключ Gemini API не может использовать Gemini 4 Live.",
  "error.voice.geminiLive.failed": "Не удалось запустить живой голос Gemini: {reason}",
  "error.voice.geminiLive.badAnswer": "Google прислал ответ, который OpenBot не может прочитать. Попробуйте ещё раз.",
  "error.voice.geminiLive.connectionLost":
    "Живой голос Gemini потерял соединение. Включите микрофон, чтобы запустить его снова.",
  "error.voice.server.modelUnsupported":
    "{host} не может распознавать речь с моделью {model}. В Настройки → Голос выберите другую модель диктовки для голосового сервера.",
} as const satisfies PartialTranslation<typeof source>;
