import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/voice";

export const messages = {
  "error.voice.downloadFailed": "Tidak dapat mengunduh model suara. Coba lagi.",
  "error.voice.downloadUnreachable":
    "Tidak dapat terhubung ke huggingface.co untuk mengunduh model suara. Periksa koneksi internet dan pengaturan proxy, lalu coba lagi.",
  "error.voice.downloadDiskSpace":
    "Ruang disk kosong tidak cukup untuk model suara. Kosongkan sebagian ruang, lalu coba lagi.",
  "error.voice.downloadDamaged": "Unduhan model suara rusak. Coba lagi.",
  "error.voice.downloadUnavailable": "huggingface.co tidak dapat mengirim model suara saat ini. Coba lagi nanti.",
  "error.voice.downloadStopped": "Unduhan model suara dihentikan.",
  "error.voice.removeBusy": "Tunggu hingga transkripsi suara selesai, lalu hapus model.",
  "error.voice.removeFailed": "Tidak dapat menghapus model suara. Coba lagi.",
  "error.voice.runtimeUnavailable": "Transkripsi suara lokal tidak tersedia di platform ini.",
  "error.voice.modelUnavailable": "Model suara tidak tersedia.",
  "error.voice.transcriptionTimedOut": "Waktu transkripsi suara habis.",
  "error.voice.prepareRequired":
    "Transkripsi suara lokal tidak tersedia. Jalankan `bun run voice:prepare` dan mulai ulang OpenBot.",
  "error.voice.transcriptionFailed": "OpenBot tidak dapat mentranskripsi rekaman ini.",
  "error.voice.videoModelMissing":
    "Belum ada model pengenalan ucapan untuk rekaman yang disiapkan di Pengaturan → Suara.",
  "error.voice.videoModelMissingServer":
    "Belum ada model pengenalan ucapan yang disiapkan di server ini. Pemilik atau admin dapat menyiapkan model di pengaturan server, di Pengenalan ucapan.",
  "error.voice.cloud.keyRequired": "Tambahkan kunci API {provider} Anda di Pengaturan → Suara.",
  "error.voice.cloud.keyRejected": "{provider} tidak menerima kunci API. Periksa kunci di Pengaturan → Suara.",
  "error.voice.cloud.quotaExceeded": "Kuota {provider} Anda sudah habis.",
  "error.voice.cloud.rateLimited": "{provider} sedang sibuk. Coba lagi sebentar lagi.",
  "error.voice.cloud.termsRequired": "Setujui ketentuan ElevenLabs di akun ElevenLabs Anda, lalu coba lagi.",
  "error.voice.cloud.streamEnded": "Stream dikte berakhir. Rekam lagi.",
  "error.voice.cloud.tooLong": "Rekaman terlalu panjang.",
  "error.voice.cloud.keySaveFailed": "Tidak dapat menyimpan kunci API {provider}.",
  "error.voice.speech.runtimeUnavailable": "Ucapan lokal tidak tersedia di platform ini.",
  "error.voice.speech.modelRequired": "Unduh model ucapan di Pengaturan → Suara.",
  "error.voice.speech.timedOut": "Waktu membacakan balasan habis.",
  "error.voice.speech.failed": "OpenBot tidak dapat membacakan balasan.",
  "error.voice.speech.providerFailed": "{provider} tidak mengirim audio. Coba lagi.",
  "error.voice.speech.providerRefused": "{provider} menolak membuat audio: {reason}",
  "error.voice.speech.providerUnreachable": "Tidak dapat terhubung ke {provider}. Periksa koneksi.",
  "error.voice.recordingNotKept": "OpenBot tidak dapat menyimpan rekaman suara.",
  "error.voice.live.timedOut": "Suara live Codex tidak dimulai tepat waktu. Coba lagi.",
  "error.voice.live.failed": "Suara live berhenti: {reason}",
  "error.voice.live.disconnected": "Suara live terputus.",
  "error.voice.live.connectionLost": "Suara live kehilangan koneksi. Aktifkan mikrofon untuk memulainya lagi.",
  "error.voice.live.startFailed":
    "Suara live tidak dapat dimulai. Coba lagi nanti, atau nonaktifkan suara live di Pengaturan untuk berbicara dengan suara. Alasan: {reason}",
  "error.voice.live.hostFailed":
    "Server tidak dapat memulai suara live. Jika server menjalankan versi OpenBot yang lebih lama, minta pemiliknya memperbarui OpenBot di komputer tersebut, lalu coba lagi. Atau nonaktifkan suara live di Pengaturan untuk berbicara dengan suara.",
  "error.voice.live.signIn": "Masuk ke Codex dengan akun ChatGPT Anda untuk menggunakan suara live.",
  "error.voice.live.chooseAccount":
    "Akun ChatGPT ini tidak dapat menggunakan suara live. Di Pengaturan → Suara, pilih akun yang paketnya mencakup suara.",
  "error.voice.live.unavailable":
    "OpenAI tidak dapat memulai suara live. Masalahnya ada di pihak OpenAI. Coba lagi nanti.",
  "error.voice.live.refused":
    "OpenAI menolak memulai suara live. Coba lagi nanti, atau nonaktifkan suara live di Pengaturan untuk berbicara dengan suara.",
  "error.voice.live.off": "Suara live Codex nonaktif. Aktifkan di Pengaturan → Suara.",
  "error.voice.geminiLive.off": "Suara live Gemini nonaktif. Aktifkan di Pengaturan → Suara.",
  "error.voice.geminiLive.serverKeyRequired":
    "Server ini tidak memiliki kunci API Gemini. Pemilik atau admin dapat menambahkannya di Pengaturan server → Default agen.",
  "error.voice.geminiLive.serverKeyRejected":
    "Google tidak menerima kunci API Gemini server ini. Pemilik atau admin dapat mengubahnya di Pengaturan server → Default agen.",
  "error.voice.geminiLive.unavailable": "Kunci API Gemini ini tidak dapat menggunakan Gemini 4 Live.",
  "error.voice.geminiLive.failed": "Suara live Gemini tidak dapat dimulai: {reason}",
  "error.voice.geminiLive.badAnswer": "Google mengirim jawaban yang tidak dapat dibaca OpenBot. Coba lagi.",
  "error.voice.geminiLive.connectionLost":
    "Suara live Gemini kehilangan koneksi. Aktifkan mikrofon untuk memulainya lagi.",
  "error.voice.server.routeOff": "Server suara tidak disiapkan untuk ini. Periksa Pengaturan → Suara.",
  "error.voice.server.keyRefused": "{host} menolak kunci API.",
  "error.voice.server.invalidAnswer": "{host} tidak mengirim jawaban yang kompatibel dengan OpenAI.",
  "error.voice.server.invalidAudio":
    "{host} mengirim audio yang tidak dapat diputar OpenBot. Gunakan server yang mengirim WAV.",
  "error.voice.server.tooLarge": "Jawaban dari {host} terlalu besar.",
  "error.voice.server.modelUnsupported":
    "{host} tidak dapat mentranskripsi dengan {model}. Di Pengaturan → Suara, pilih model dikte lain untuk server suara.",
  "error.voice.host.preparing": "Server sedang mengunduh model pengenalan ucapannya. Coba lagi dalam beberapa menit.",
  "error.voice.host.notSetUp":
    "Pengenalan ucapan belum disiapkan di server ini. Minta pemiliknya untuk menyiapkannya di Pengaturan → Suara.",
  "error.voice.host.invalidRecording": "Rekaman tidak valid. Rekam lagi.",
  "error.voice.host.tooLong": "Rekaman terlalu panjang. Bicaralah selama 2 menit atau kurang.",
} as const satisfies PartialTranslation<typeof source>;
