import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/voice";

export const messages = {
  "error.voice.downloadFailed": "Tidak dapat memuat turun model suara. Cuba lagi.",
  "error.voice.downloadStopped": "Muat turun model suara telah dihentikan.",
  "error.voice.removeBusy": "Tunggu sehingga transkripsi suara tamat, kemudian buang model tersebut.",
  "error.voice.removeFailed": "Tidak dapat membuang model suara. Cuba lagi.",
  "error.voice.runtimeUnavailable": "Transkripsi suara setempat tidak tersedia pada platform ini.",
  "error.voice.modelUnavailable": "Model suara tidak tersedia.",
  "error.voice.transcriptionTimedOut": "Transkripsi suara tamat masa.",
  "error.voice.prepareRequired":
    "Transkripsi suara setempat tidak tersedia. Jalankan `bun run voice:prepare` dan mulakan semula OpenBot.",
  "error.voice.transcriptionFailed": "OpenBot tidak dapat mentranskripsikan rakaman ini.",
  "error.voice.videoModelMissing": "Tiada model pengecaman pertuturan untuk rakaman disediakan dalam Tetapan → Suara.",
  "error.voice.videoModelMissingServer":
    "Tiada model pengecaman pertuturan disediakan pada pelayan ini. Pemilik atau pentadbir boleh menyediakan model dalam tetapan pelayan, di Pengecaman pertuturan.",
  "error.voice.cloud.keyRequired": "Tambahkan kunci API {provider} anda dalam Tetapan → Suara.",
  "error.voice.cloud.keyRejected": "{provider} tidak menerima kunci API tersebut. Semak kunci dalam Tetapan → Suara.",
  "error.voice.cloud.quotaExceeded": "Kuota {provider} anda telah habis digunakan.",
  "error.voice.cloud.rateLimited": "{provider} sedang sibuk. Cuba lagi sebentar lagi.",
  "error.voice.cloud.termsRequired": "Terima terma ElevenLabs dalam akaun ElevenLabs anda, kemudian cuba lagi.",
  "error.voice.cloud.streamEnded": "Strim imlak telah tamat. Rakam semula.",
  "error.voice.cloud.tooLong": "Rakaman terlalu panjang.",
  "error.voice.cloud.keySaveFailed": "Tidak dapat menyimpan kunci API {provider}.",
  "error.voice.speech.runtimeUnavailable": "Pertuturan setempat tidak tersedia pada platform ini.",
  "error.voice.speech.modelRequired": "Muat turun model pertuturan dalam Tetapan → Suara.",
  "error.voice.speech.timedOut": "Membaca balasan dengan kuat telah tamat masa.",
  "error.voice.speech.failed": "OpenBot tidak dapat membaca balasan dengan kuat.",
  "error.voice.speech.providerFailed": "{provider} tidak menghantar audio tersebut. Cuba lagi.",
  "error.voice.speech.providerRefused": "{provider} enggan membuat audio tersebut: {reason}",
  "error.voice.speech.providerUnreachable": "Tidak dapat menyambung ke {provider}. Semak sambungan.",
  "error.voice.recordingNotKept": "OpenBot tidak dapat menyimpan rakaman suara.",
  "error.voice.live.timedOut": "Suara langsung Codex tidak bermula tepat pada masanya. Cuba lagi.",
  "error.voice.live.failed": "Suara langsung terhenti: {reason}",
  "error.voice.live.disconnected": "Suara langsung terputus sambungan.",
  "error.voice.live.connectionLost": "Suara langsung kehilangan sambungannya. Nyahbisukan mikrofon untuk memulakannya semula.",
  "error.voice.live.startFailed":
    "Suara langsung tidak dapat dimulakan. Cuba lagi nanti, atau matikan suara langsung dalam Tetapan untuk bercakap melalui suara. Sebab: {reason}",
  "error.voice.live.hostFailed":
    "Pelayan tidak dapat memulakan suara langsung. Jika ia menjalankan versi OpenBot yang lebih lama, minta pemiliknya mengemas kini OpenBot pada komputer itu, kemudian cuba lagi. Atau matikan suara langsung dalam Tetapan untuk bercakap melalui suara.",
  "error.voice.live.signIn": "Log masuk ke Codex dengan akaun ChatGPT anda untuk menggunakan suara langsung.",
  "error.voice.live.chooseAccount":
    "Akaun ChatGPT ini tidak boleh menggunakan suara langsung. Dalam Tetapan → Suara, pilih akaun yang pelannya menyertakan suara.",
  "error.voice.live.unavailable":
    "OpenAI tidak dapat memulakan suara langsung. Masalah berlaku di pihak OpenAI. Cuba lagi nanti.",
  "error.voice.live.refused":
    "OpenAI enggan memulakan suara langsung. Cuba lagi nanti, atau matikan suara langsung dalam Tetapan untuk bercakap melalui suara.",
  "error.voice.live.off": "Suara langsung Codex dimatikan. Hidupkannya dalam Tetapan → Suara.",
  "error.voice.server.routeOff": "Pelayan suara tidak disediakan untuk ini. Semak Tetapan → Suara.",
  "error.voice.server.keyRefused": "{host} menolak kunci API tersebut.",
  "error.voice.server.invalidAnswer": "{host} tidak menghantar jawapan yang serasi dengan OpenAI.",
  "error.voice.server.invalidAudio": "{host} menghantar audio yang tidak dapat dimainkan oleh OpenBot. Gunakan pelayan yang menghantar WAV.",
  "error.voice.server.tooLarge": "Jawapan daripada {host} terlalu besar.",
  "error.voice.server.modelUnsupported":
    "{host} tidak dapat mentranskripsikan dengan {model}. Dalam Tetapan → Suara, pilih model imlak yang berbeza untuk pelayan suara.",
  "error.voice.host.preparing": "Pelayan sedang memuat turun model pengecaman pertuturannya. Cuba lagi dalam beberapa minit.",
  "error.voice.host.notSetUp":
    "Pengecaman pertuturan tidak disediakan pada pelayan ini. Minta pemiliknya menyediakannya dalam Tetapan → Suara.",
  "error.voice.host.invalidRecording": "Rakaman tidak sah. Rakam semula.",
  "error.voice.host.tooLong": "Rakaman terlalu panjang. Bercakap selama 2 minit atau kurang.",
} as const satisfies PartialTranslation<typeof source>;
