import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/provider";

export const messages = {
  "status.provider.downloadStopped": "Muat turun dihentikan. Cuba lagi.",
  "status.provider.downloadFailed": "Muat turun gagal. Cuba lagi.",
  "status.provider.updateWaiting": "Kemas kini bermula apabila giliran semasa tamat.",
  "status.provider.confirmContinue": "Teruskan",
  "status.provider.confirmCancel": "Batal",
  "status.provider.retryUnreachable": "{provider} tidak dapat menyambung ke pelayannya. Cuba semula {attempt} daripada {maxAttempts}.",
  "status.provider.retryServerError":
    "Pelayan {provider} sedang sibuk atau mengalami ralat. Cuba semula {attempt} daripada {maxAttempts}.",
  "status.provider.modelRetryUnreachable":
    "{provider} tidak dapat menyambung ke penyedia model. Ia mencuba lagi: percubaan {attempt}.",
  "status.provider.modelRetryServerError":
    "Penyedia model sedang sibuk atau mengalami ralat. {provider} mencuba lagi: percubaan {attempt}.",
  "status.provider.modelRetryOutOfMemory":
    "Pelayan model kehabisan memori untuk sembang ini. {provider} mencuba lagi: percubaan {attempt}. Sembang baharu memerlukan kurang memori.",
  "status.provider.modelRetryRecovered": "Penyedia model menjawab semula.",
  "status.provider.modelAttemptRetried": "Model berhenti sebelum selesai. {provider} mencuba lagi.",
  "status.provider.retryRecovered": "{provider} mendapat jawapan daripada pelayannya semula.",
  "status.provider.claudeFastModeNeedsUsageCredits":
    "Claude menjawab pada kelajuan standard. Mod pantas dengan langganan Claude menggunakan kredit penggunaan. Hidupkannya dalam akaun Claude anda.",
  "status.provider.claudeFastModeNotOnPlan":
    "Claude menjawab pada kelajuan standard. Pelan Claude anda tidak menyertakan mod pantas.",
  "status.provider.claudeFastModeNotFirstParty":
    "Claude menjawab pada kelajuan standard. Mod pantas hanya berfungsi dengan kunci API Anthropic atau langganan Claude, bukan dengan Bedrock, Vertex, Foundry atau get laluan.",
  "status.provider.claudeFastModeModelNotAllowed":
    "Claude menjawab pada kelajuan standard. Model ini tidak boleh menggunakan mod pantas pada akaun anda.",
  "status.provider.claudeFastModeTurnedOff":
    "Claude menjawab pada kelajuan standard. Mod pantas dimatikan dalam tetapan Claude Code atau oleh organisasi anda.",
  "status.provider.claudeFastModeUnavailable":
    "Claude menjawab pada kelajuan standard. Claude Code tidak dapat menggunakan mod pantas untuk giliran ini.",
  "status.provider.claudeOwnApiKey":
    "Claude Code ditetapkan untuk menggunakan kunci API Anthropic. Anthropic mengebilkan setiap permintaan kepada kredit API kunci tersebut, bukan kepada pelan Claude anda. Untuk menggunakan pelan anda, buang kunci daripada tetapan Claude Code atau pemboleh ubah persekitaran, kemudian mulakan semula OpenBot.",
  "status.provider.accountRemovesAfterTurn":
    "OpenBot membuang akaun ini apabila giliran yang sedang berjalan tamat. Ejennya kemudian menggunakan akaun lain.",
} as const satisfies PartialTranslation<typeof source>;
