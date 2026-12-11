import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/provider";

export const messages = {
  "status.provider.downloadStopped": "Unduhan berhenti. Coba lagi.",
  "status.provider.downloadFailed": "Unduhan gagal. Coba lagi.",
  "status.provider.updateWaiting": "Pembaruan dimulai saat giliran saat ini berakhir.",
  "status.provider.confirmContinue": "Lanjutkan",
  "status.provider.confirmCancel": "Batal",
  "status.provider.retryUnreachable":
    "{provider} tidak dapat terhubung ke servernya. Percobaan ulang {attempt} dari {maxAttempts}.",
  "status.provider.retryServerError":
    "Server {provider} sedang sibuk atau mengalami error. Percobaan ulang {attempt} dari {maxAttempts}.",
  "status.provider.retryUnreachableAgain": "{provider} tidak dapat terhubung ke servernya dan mencoba lagi.",
  "status.provider.retryServerErrorAgain":
    "Server {provider} sedang sibuk atau mengalami error. {provider} mencoba lagi.",
  "status.provider.modelRetryUnreachable":
    "{provider} tidak dapat terhubung ke penyedia model. Mencoba lagi: percobaan {attempt}.",
  "status.provider.modelRetryServerError":
    "Penyedia model sedang sibuk atau mengalami error. {provider} mencoba lagi: percobaan {attempt}.",
  "status.provider.modelRetryOutOfMemory":
    "Server model kehabisan memori untuk chat ini. {provider} mencoba lagi: percobaan {attempt}. Chat baru membutuhkan lebih sedikit memori.",
  "status.provider.modelRetryRateLimited":
    "Penyedia model membatasi jumlah permintaan. {provider} mencoba lagi: percobaan {attempt}.",
  "status.provider.endpointRetryNotFound":
    'OpenBot tidak dapat menemukan {host}, alamat "{provider}". Mencoba lagi: percobaan {attempt}.',
  "status.provider.endpointRetryRefused":
    '"{provider}" di {host} tidak menerima koneksi. OpenBot mencoba lagi: percobaan {attempt}.',
  "status.provider.endpointRetryCertificate":
    'Sertifikat keamanan "{provider}" di {host} tidak tepercaya. OpenBot mencoba lagi: percobaan {attempt}.',
  "status.provider.endpointRetryUnreachable":
    'OpenBot tidak dapat terhubung ke "{provider}" di {host}. Mencoba lagi: percobaan {attempt}.',
  "status.provider.modelRetryRecovered": "Penyedia model menjawab lagi.",
  "status.provider.modelAttemptRetried": "Model berhenti sebelum selesai. {provider} mencoba lagi.",
  "status.provider.retryRecovered": "{provider} kembali mendapatkan jawaban dari servernya.",
  "status.provider.claudeFastModeNeedsUsageCredits":
    "Claude menjawab dengan kecepatan standar. Mode cepat dengan langganan Claude menggunakan kredit penggunaan. Aktifkan kredit tersebut di akun Claude Anda.",
  "status.provider.claudeFastModeNotOnPlan":
    "Claude menjawab dengan kecepatan standar. Paket Claude Anda tidak mencakup mode cepat.",
  "status.provider.claudeFastModeNotFirstParty":
    "Claude menjawab dengan kecepatan standar. Mode cepat hanya berfungsi dengan kunci API Anthropic atau langganan Claude, tidak dengan Bedrock, Vertex, Foundry, atau gateway.",
  "status.provider.claudeFastModeModelNotAllowed":
    "Claude menjawab dengan kecepatan standar. Model ini tidak dapat menggunakan mode cepat di akun Anda.",
  "status.provider.claudeFastModeTurnedOff":
    "Claude menjawab dengan kecepatan standar. Mode cepat dinonaktifkan di pengaturan Claude Code atau oleh organisasi Anda.",
  "status.provider.claudeFastModeUnavailable":
    "Claude menjawab dengan kecepatan standar. Claude Code tidak dapat menggunakan mode cepat untuk giliran ini.",
  "status.provider.claudeOwnApiKey":
    "Claude Code diatur untuk menggunakan kunci API Anthropic. Anthropic menagih setiap permintaan ke kredit API kunci tersebut, bukan ke paket Claude Anda. Untuk menggunakan paket Anda, hapus kunci dari pengaturan Claude Code atau variabel lingkungan, lalu mulai ulang OpenBot.",
  "status.provider.accountRemovesAfterTurn":
    "OpenBot menghapus akun ini saat giliran yang sedang berjalan berakhir. Agennya kemudian menggunakan akun lain.",
} as const satisfies PartialTranslation<typeof source>;
