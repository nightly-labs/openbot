import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/workflow";

export const messages = {
  "error.workflow.missing": "Alur kerja ini sudah tidak ada.",
  "error.workflow.versionMissing": "Versi alur kerja ini sudah tidak ada.",
  "error.workflow.annotation": "Teks, catatan, dan bentuk tidak dapat memiliki sambungan.",
  "error.workflow.port": "Langkah tidak dapat menerima jenis input ini.",
  "error.workflow.unknownValue":
    "OpenBot ini tidak mengenali salah satu pengaturan langkah. Perbarui OpenBot, lalu coba lagi.",
  "error.workflow.branch": "Hanya kondisi yang dapat memiliki sambungan ya dan tidak.",
  "error.workflow.conditionBranch": "Setiap sambungan dari kondisi harus ya atau tidak.",
  "error.workflow.duplicateEdge": "Kedua langkah ini sudah memiliki sambungan ini.",
  "error.workflow.serverTooOld":
    "Server ini tidak mendukung alur kerja. Perbarui OpenBot di komputer yang menjalankannya.",
  "error.workflow.newerSteps":
    "Alur kerja ini memiliki langkah dari OpenBot versi lebih baru. Perbarui OpenBot untuk mengubahnya.",
  "error.workflow.nodeUnsupported": "Versi OpenBot ini belum dapat menjalankan langkah gambar, file, dan pesan.",
  "error.workflow.approvalAlone":
    "Langkah persetujuan tidak dapat dijalankan sendiri. Jalankan alur kerja, atau jalankan dari langkah ini.",
  "error.workflow.interrupted": "OpenBot berhenti saat langkah ini berjalan. Jalankan lagi.",
  "error.workflow.agentMissing": "Pilih agen untuk langkah ini.",
  "error.workflow.handoffFailed": "OpenBot tidak dapat mengirim langkah ini ke agennya.",
  "error.workflow.agentStepEnded": "Pesan agen untuk langkah ini dihapus sebelum agen menjawab.",
  "error.workflow.agentStepStopped": "Agen berhenti sebelum menjawab langkah ini. Jalankan langkah lagi.",
  "error.workflow.conditionUnclear": "Model tidak menjawab ya atau tidak.",
  "error.workflow.answerInvalid":
    "Jawaban tidak memiliki kolom yang diminta langkah ini: {fields}. Jalankan langkah lagi.",
  "error.workflow.answerSetup":
    "Kolom jawaban alur kerja ini bermasalah di sini: {fields}. Perbaiki alur kerja, lalu jalankan langkah lagi.",
  "error.workflow.answerSourceEnded":
    "Kolom ini tidak memiliki nilai, karena langkah yang mengisinya tidak selesai: {fields}. Jalankan langkah tersebut lagi terlebih dahulu.",
  "error.workflow.runInputInvalid":
    "Input eksekusi tidak sesuai dengan kolom jawaban pemicu: {fields}. Kirim satu objek JSON dengan kolom-kolom ini.",
  "error.workflow.sourceNotDone":
    "Langkah sebelum langkah ini gagal atau berhenti saat terakhir dijalankan. Jalankan langkah tersebut lagi terlebih dahulu.",
  "error.workflow.checkInvalid": "Pemeriksaan langkah ini tidak valid. Perbaiki, lalu jalankan langkah lagi.",
  "error.workflow.modelFailed": "Model tidak dapat menjawab. Jalankan langkah lagi.",
  "error.workflow.modelTimedOut":
    "Model tidak menjawab tepat waktu. Pilih tingkat penalaran yang lebih rendah atau model yang lebih cepat untuk langkah ini, lalu jalankan lagi.",
  "error.workflow.modelToolUse":
    "Model mencoba menggunakan alat, tetapi langkah ini hanya dapat menjawab dengan teks. Jalankan langkah lagi, atau pilih model lain untuknya.",
  "error.workflow.modelImageUnsupported":
    "Model langkah ini tidak dapat membaca gambar. Pilih model yang bisa, atau hapus sambungan gambar.",
  "error.workflow.modelImageType":
    "Langkah model hanya dapat membaca gambar PNG, JPEG, GIF, dan WebP. Sambungkan gambar dengan salah satu jenis ini.",
  "error.workflow.modelUnavailable": "Model langkah ini tidak tersedia. Pilih model lain untuk langkah ini.",
  "error.workflow.providerBusy": "Penyedia sedang sibuk. Tunggu beberapa menit, lalu jalankan langkah lagi.",
  "error.workflow.providerOffline":
    "OpenBot tidak dapat menjangkau penyedia. Periksa koneksi internet, lalu jalankan langkah lagi.",
  "error.workflow.providerBilling":
    "Akun tidak memiliki kredit, atau paketnya tidak mencakup model ini. Periksa paket, atau pilih model lain.",
  "error.workflow.modelRefused": "Penyedia tidak mengizinkan model ini untuk akun ini. Pilih model lain.",
  "error.workflow.modelRefusedReason":
    'Pilih model lain. Penyedia tidak mengizinkan model ini untuk akun ini: "{reason}"',
  "error.workflow.contentBlocked": "Penyedia memblokir input. Ubah input atau prompt, lalu jalankan langkah lagi.",
  "error.workflow.inputTooLong": "Input terlalu panjang untuk model ini. Persingkat, atau pilih model lain.",
  "error.workflow.requestRefused": "Penyedia tidak menerima langkah ini. Pilih model lain.",
  "error.workflow.requestRefusedReason": 'Pilih model lain. Penyedia tidak menerima langkah ini: "{reason}"',
  "error.workflow.providerRefused": 'Pilih model lain, atau jalankan langkah lagi. Kata penyedia: "{reason}"',
  "error.workflow.modelBusy": "Permintaan model lain sedang berjalan. Jalankan langkah lagi sebentar lagi.",
  "error.workflow.mediaFailed": "Model tidak dapat membuat gambar atau video. Jalankan langkah lagi.",
  "error.workflow.mediaNotMade": "Model tidak membuat gambar atau video. Kata model: {answer}",
  "error.workflow.pictureMissing": "Gambar sudah tidak ada di server. Kirim lagi.",
  "error.workflow.pictureType": "Gunakan gambar PNG, JPEG, atau WebP.",
  "error.workflow.assetType":
    "Gunakan gambar PNG, JPEG, atau WebP, video MP4 atau MOV, atau file audio MP3, M4A, WAV, AAC, OGG, atau FLAC.",
  "error.workflow.mediaInputMissing": "Gambar dari langkah sebelumnya tidak tersedia. Jalankan langkah tersebut lagi.",
  "error.workflow.mediaEmptyRequest":
    "Tulis deskripsi, atau jalankan langkah-langkah sebelumnya agar teks atau gambar masuk.",
  "error.workflow.mediaInputNotImage": "Langkah ini hanya menerima gambar, bukan video. Hapus sambungan dari video.",
  "error.workflow.mediaInputTooLarge":
    "Gambar untuk langkah ini terlalu besar. Gunakan gambar maksimal 7 MB per gambar, dan maksimal 14 MB secara keseluruhan.",
  "error.workflow.mediaInputType":
    "Model ini hanya menerima gambar PNG, JPEG, dan WebP. Sambungkan gambar dengan salah satu jenis ini.",
  "error.workflow.creditMediaPictureRequired":
    "Model ini memerlukan gambar. Sambungkan langkah gambar ke langkah ini, lalu jalankan lagi.",
  "error.workflow.creditMediaPromptRequired":
    "Model ini memerlukan deskripsi. Tulis deskripsi di langkah ini, atau sambungkan langkah teks ke langkah ini.",
  "error.workflow.mediaInputNotClip": "Input ini hanya menerima video dan file audio. Hapus sambungan dari file.",
  "error.workflow.stepMissing": "Langkah ini sudah tidak ada.",
  "error.workflow.nodeMissing": "Langkah ini tidak ada di alur kerja.",
  "error.workflow.runMissing": "Eksekusi ini sudah tidak ada.",
  "error.workflow.notRetryable": "Hanya langkah yang gagal atau berhenti yang dapat dijalankan lagi.",
  "error.workflow.noDecision": "Langkah ini tidak menunggu keputusan.",
  "error.workflow.outputPlaceMissing": "Pilih tempat perpesanan untuk output ini.",
  "error.workflow.outputChannelMissing": "Pilih kanal untuk output ini.",
  "error.workflow.outputChannelFailed": "OpenBot tidak dapat memposting hasil di kanal. Jalankan langkah lagi.",
  "error.workflow.discordNoMessage":
    "Output ini bertindak pada pesan Discord yang memulai eksekusi. Mulai eksekusi dari sebutan Discord, atau pilih Posting di kanal.",
  "error.workflow.slackNoMessage":
    "Output ini bertindak pada pesan Slack yang memulai eksekusi. Mulai eksekusi dari sebutan Slack, atau pilih Posting di kanal.",
  "error.workflow.telegramNoMessage":
    "Output ini bertindak pada pesan Telegram yang memulai eksekusi. Mulai eksekusi dari sebutan Telegram, atau pilih Posting di chat.",
  "error.workflow.outputConnectionOff": "Koneksi perpesanan output ini nonaktif atau sudah dihapus. Pilih tempat lagi.",
  "error.workflow.outputNotRunning": "Koneksi perpesanan sedang tidak berjalan. Coba lagi saat koneksi berjalan.",
  "error.workflow.outputRefused": "Tempat tersebut menolak postingan. Pastikan OpenBot dapat memposting di sana.",
  "error.workflow.outputUncertain":
    "Postingan terhenti di tengah jalan. Sebagian mungkin sudah ada di tempat tujuan. Periksa di sana sebelum mencoba lagi.",
  "error.workflow.tooLarge":
    "Alur kerja ini terlalu besar untuk disimpan. Hapus beberapa gambar atau teks panjang, lalu coba lagi.",
  "error.workflow.tooLargeToSend":
    "Alur kerja ini terlalu besar untuk dikirim ke komputer lain. Buka di komputer yang menjalankan server.",
  "error.workflow.webhookMissing": "Langkah ini bukan pemicu webhook. Simpan alur kerja, lalu coba lagi.",
  "error.workflow.githubActionMissing": "Pilih apa yang dilakukan output ini di GitHub.",
  "error.workflow.githubRepositoryMissing": "Pilih repositori untuk output ini.",
  "error.workflow.githubItemMissing":
    "Output ini tidak memiliki issue atau pull request. Mulai eksekusi dari peristiwa GitHub, atau masukkan nomornya di input.",
  "error.workflow.githubPullRequestOnly": "Tindakan ini hanya berfungsi pada pull request.",
  "error.workflow.githubTextMissing":
    "Output ini tidak memiliki teks untuk dikirim. Sambungkan langkah yang menulisnya.",
  "error.workflow.githubEventText":
    "Output ini tidak dapat mengirim peristiwa mentah dari pemicu. Tempatkan agen di antara pemicu dan output ini.",
  "error.workflow.githubChoiceMissing": "Pilih label atau orang untuk output ini.",
  "error.workflow.githubChoseNothing": "Model tidak memilih label atau orang dari repositori ini.",
  "error.workflow.githubNotConnected": "Hubungkan GitHub di komputer yang menjalankan alur kerja ini.",
  "error.workflow.githubNoAccess":
    "OpenBot GitHub App tidak dapat melihat repositori atau item ini. Buka GitHub dan berikan akses.",
  "error.workflow.githubNoWrite":
    "OpenBot GitHub App tidak dapat mengubah repositori ini. Buka GitHub dan berikan akses.",
  "error.workflow.githubLocked": "Percakapan ini dikunci di GitHub.",
  "error.workflow.githubRefused": "GitHub menolak perubahan: {detail}",
  "error.workflow.githubUnreachable": "OpenBot tidak dapat menjangkau GitHub. Jalankan langkah lagi.",
  "error.workflow.githubUncertain":
    "Perubahan terhenti di tengah jalan. Perubahan mungkin sudah ada di GitHub. Periksa di sana sebelum menjalankan langkah lagi.",
  "error.workflow.githubNoEvent": "GitHub tidak memiliki issue atau pull request yang dapat memicu pemicu ini.",
  "error.workflow.sunraSignIn": "Masuk ke Sunra di Aplikasi untuk menggunakan model Sunra.",
  "error.workflow.sunraNoCredits":
    "Akun Sunra Anda tidak memiliki kredit yang cukup. Tambahkan kredit di sunra.ai/pricing, lalu jalankan langkah lagi.",
  "error.workflow.sunraNeedsPlan":
    "Model Sunra ini memerlukan paket Sunra. Dapatkan paket di sunra.ai/pricing, atau pilih model lain.",
  "error.workflow.sunraTeamInputs":
    "Sunra hanya menggunakan gambar input dengan akun Personal. Pilih akun Personal Anda di Sunra, atau hapus sambungan gambar.",
  "error.workflow.sunraFailed": "Sunra tidak dapat membuat file: {reason}",
  "error.workflow.sunraTimeout":
    "Sunra tidak menyelesaikan file tepat waktu. Periksa proyek OpenBot di sunra.ai sebelum menjalankan langkah lagi.",
  "error.workflow.higgsfieldSignIn": "Masuk ke Higgsfield di Aplikasi untuk menggunakan model Higgsfield.",
  "error.workflow.higgsfieldNoCredits":
    "Akun Higgsfield Anda tidak memiliki kredit yang cukup. Tambahkan kredit di higgsfield.ai/pricing, lalu jalankan langkah lagi.",
  "error.workflow.higgsfieldNeedsPlan":
    "Model Higgsfield ini memerlukan paket Higgsfield. Dapatkan paket di higgsfield.ai/pricing, atau pilih model lain.",
  "error.workflow.higgsfieldBlocked":
    "Higgsfield tidak membuat file karena pemeriksaan kontennya menghentikannya. Ubah prompt atau gambar input, lalu jalankan langkah lagi.",
  "error.workflow.higgsfieldFailed": "Higgsfield tidak dapat membuat file: {reason}",
  "error.workflow.higgsfieldTimeout":
    "Higgsfield tidak menyelesaikan file tepat waktu. Periksa riwayat Anda di higgsfield.ai sebelum menjalankan langkah lagi.",
} as const satisfies PartialTranslation<typeof source>;
