import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/workflow";

export const messages = {
  "error.workflow.missing": "Aliran kerja ini tidak lagi wujud.",
  "error.workflow.versionMissing": "Versi aliran kerja ini tidak lagi wujud.",
  "error.workflow.annotation": "Teks, nota dan bentuk tidak boleh mempunyai sambungan.",
  "error.workflow.port": "Sesuatu langkah tidak boleh menerima jenis input ini.",
  "error.workflow.unknownValue": "OpenBot ini tidak mengenali tetapan sesuatu langkah. Kemas kini OpenBot, kemudian cuba lagi.",
  "error.workflow.branch": "Hanya syarat boleh mempunyai sambungan ya dan tidak.",
  "error.workflow.conditionBranch": "Setiap sambungan daripada syarat mestilah ya atau tidak.",
  "error.workflow.duplicateEdge": "Kedua-dua langkah ini sudah mempunyai sambungan ini.",
  "error.workflow.serverTooOld": "Pelayan ini tidak menyokong aliran kerja. Kemas kini OpenBot pada komputer yang menjalankannya.",
  "error.workflow.newerSteps": "Aliran kerja ini mempunyai langkah daripada OpenBot yang lebih baharu. Kemas kini OpenBot untuk menukarnya.",
  "error.workflow.nodeUnsupported": "Versi OpenBot ini belum dapat menjalankan langkah imej, fail dan mesej lagi.",
  "error.workflow.approvalAlone": "Langkah kelulusan tidak boleh dijalankan bersendirian. Jalankan aliran kerja, atau jalankannya dari langkah ini.",
  "error.workflow.interrupted": "OpenBot berhenti semasa langkah ini dijalankan. Jalankannya semula.",
  "error.workflow.agentMissing": "Pilih ejen untuk langkah ini.",
  "error.workflow.handoffFailed": "OpenBot tidak dapat menghantar langkah ini kepada ejennya.",
  "error.workflow.agentStepEnded": "Mesej ejen untuk langkah ini telah dibuang sebelum ia menjawab.",
  "error.workflow.agentStepStopped": "Ejen berhenti sebelum ia menjawab langkah ini. Jalankan langkah itu semula.",
  "error.workflow.conditionUnclear": "Model tidak menjawab ya atau tidak.",
  "error.workflow.answerInvalid":
    "Jawapan tidak mempunyai medan yang diminta oleh langkah ini: {fields}. Jalankan langkah itu semula.",
  "error.workflow.answerSetup":
    "Medan jawapan aliran kerja ini mempunyai masalah di sini: {fields}. Betulkan aliran kerja, kemudian jalankan langkah itu semula.",
  "error.workflow.answerSourceEnded":
    "Medan ini tiada nilai, kerana langkah yang memberikannya tidak selesai: {fields}. Jalankan langkah itu semula dahulu.",
  "error.workflow.runInputInvalid":
    "Input larian tidak sepadan dengan medan jawapan pencetus: {fields}. Hantar satu objek JSON dengan medan ini.",
  "error.workflow.sourceNotDone":
    "Langkah sebelum ini gagal atau berhenti pada kali terakhir ia dijalankan. Jalankan langkah itu semula dahulu.",
  "error.workflow.checkInvalid": "Semakan langkah ini tidak sah. Betulkannya, kemudian jalankan langkah itu semula.",
  "error.workflow.modelFailed": "Model tidak dapat menjawab. Jalankan langkah itu semula.",
  "error.workflow.modelTimedOut":
    "Model tidak menjawab dalam masa yang ditetapkan. Pilih usaha yang lebih rendah atau model yang lebih pantas untuk langkah ini, kemudian jalankannya semula.",
  "error.workflow.modelToolUse":
    "Model cuba menggunakan alat, tetapi langkah ini hanya boleh menjawab dengan teks. Jalankan langkah itu semula, atau pilih model yang berbeza untuknya.",
  "error.workflow.modelImageUnsupported":
    "Model langkah ini tidak dapat membaca gambar. Pilih model yang boleh, atau buang sambungan gambar.",
  "error.workflow.modelImageType":
    "Langkah model hanya boleh membaca gambar PNG, JPEG, GIF dan WebP. Sambungkan gambar daripada salah satu jenis ini.",
  "error.workflow.modelUnavailable": "Model langkah ini tidak tersedia. Pilih model yang berbeza untuk langkah ini.",
  "error.workflow.providerBusy": "Penyedia sedang sibuk. Tunggu beberapa minit, kemudian jalankan langkah itu semula.",
  "error.workflow.providerOffline":
    "OpenBot tidak dapat menghubungi penyedia. Semak sambungan internet, kemudian jalankan langkah itu semula.",
  "error.workflow.providerBilling":
    "Akaun tiada kredit, atau pelannya tidak menyertakan model ini. Semak pelan, atau pilih model yang berbeza.",
  "error.workflow.modelRefused": "Penyedia tidak membenarkan model ini untuk akaun ini. Pilih model yang berbeza.",
  "error.workflow.modelRefusedReason":
    'Pilih model yang berbeza. Penyedia tidak membenarkan model ini untuk akaun ini: "{reason}"',
  "error.workflow.contentBlocked":
    "Penyedia menyekat input. Tukar input atau gesaan, kemudian jalankan langkah itu semula.",
  "error.workflow.inputTooLong": "Input terlalu panjang untuk model ini. Pendekkannya, atau pilih model yang berbeza.",
  "error.workflow.requestRefused": "Penyedia tidak menerima langkah ini. Pilih model yang berbeza.",
  "error.workflow.requestRefusedReason": 'Pilih model yang berbeza. Penyedia tidak menerima langkah ini: "{reason}"',
  "error.workflow.providerRefused": 'Pilih model yang berbeza, atau jalankan langkah itu semula. Penyedia berkata: "{reason}"',
  "error.workflow.modelBusy": "Permintaan model lain sedang berjalan. Jalankan langkah itu semula tidak lama lagi.",
  "error.workflow.mediaFailed": "Model tidak dapat membuat imej atau video. Jalankan langkah itu semula.",
  "error.workflow.mediaNotMade": "Model tidak membuat imej atau video. Ia berkata: {answer}",
  "error.workflow.pictureMissing": "Gambar tidak lagi berada di pelayan. Hantarnya semula.",
  "error.workflow.pictureType": "Gunakan gambar PNG, JPEG atau WebP.",
  "error.workflow.assetType":
    "Gunakan gambar PNG, JPEG atau WebP, video MP4 atau MOV, atau fail audio MP3, M4A, WAV, AAC, OGG atau FLAC.",
  "error.workflow.mediaInputMissing": "Gambar daripada langkah sebelum ini tidak tersedia. Jalankan langkah itu semula.",
  "error.workflow.mediaEmptyRequest":
    "Tulis penerangan, atau jalankan langkah sebelum ini supaya teks atau gambar masuk.",
  "error.workflow.mediaInputNotImage":
    "Langkah ini hanya menerima gambar, bukan video. Buang sambungan daripada video.",
  "error.workflow.mediaInputTooLarge":
    "Gambar untuk langkah ini terlalu besar. Gunakan gambar 7 MB atau kurang setiap satu, dan 14 MB atau kurang kesemuanya.",
  "error.workflow.mediaInputType":
    "Model ini hanya menerima gambar PNG, JPEG dan WebP. Sambungkan gambar daripada salah satu jenis ini.",
  "error.workflow.creditMediaPictureRequired":
    "Model ini memerlukan gambar. Sambungkan langkah gambar ke langkah ini, kemudian jalankannya semula.",
  "error.workflow.creditMediaPromptRequired":
    "Model ini memerlukan penerangan. Tulis satu dalam langkah ini, atau sambungkan langkah teks kepadanya.",
  "error.workflow.mediaInputNotClip":
    "Input ini hanya menerima fail video dan audio. Buang sambungan daripada fail.",
  "error.workflow.stepMissing": "Langkah ini tidak lagi wujud.",
  "error.workflow.nodeMissing": "Langkah ini tiada dalam aliran kerja.",
  "error.workflow.runMissing": "Larian ini tidak lagi wujud.",
  "error.workflow.notRetryable": "Hanya langkah yang gagal atau berhenti boleh dijalankan semula.",
  "error.workflow.noDecision": "Langkah ini tidak menunggu keputusan.",
  "error.workflow.outputPlaceMissing": "Pilih tempat pemesejan untuk output ini.",
  "error.workflow.outputChannelMissing": "Pilih saluran untuk output ini.",
  "error.workflow.outputChannelFailed": "OpenBot tidak dapat menyiarkan hasil dalam saluran. Jalankan langkah itu semula.",
  "error.workflow.discordNoMessage":
    "Output ini bertindak pada mesej Discord yang memulakan larian. Mulakan larian daripada sebutan Discord, atau pilih Siar dalam saluran.",
  "error.workflow.slackNoMessage":
    "Output ini bertindak pada mesej Slack yang memulakan larian. Mulakan larian daripada sebutan Slack, atau pilih Siar dalam saluran.",
  "error.workflow.telegramNoMessage":
    "Output ini bertindak pada mesej Telegram yang memulakan larian. Mulakan larian daripada sebutan Telegram, atau pilih Siar dalam sembang.",
  "error.workflow.outputConnectionOff":
    "Sambungan pemesejan output ini dimatikan atau dibuang. Pilih tempat semula.",
  "error.workflow.outputNotRunning": "Sambungan pemesejan tidak berjalan sekarang. Cuba lagi apabila ia berjalan.",
  "error.workflow.outputRefused": "Tempat itu menolak siaran. Pastikan OpenBot boleh menyiarkan di sana.",
  "error.workflow.outputUncertain":
    "Siaran terhenti di pertengahan jalan. Sebahagian daripadanya mungkin berada di tempat itu. Semak di sana sebelum anda mencuba lagi.",
  "error.workflow.tooLarge": "Aliran kerja ini terlalu besar untuk disimpan. Buang beberapa lukisan atau teks panjang, kemudian cuba lagi.",
  "error.workflow.tooLargeToSend":
    "Aliran kerja ini terlalu besar untuk dihantar ke komputer lain. Bukanya pada komputer yang menjalankan pelayan.",
  "error.workflow.webhookMissing": "Langkah ini bukan pencetus webhook. Simpan aliran kerja, kemudian cuba lagi.",
  "error.workflow.githubActionMissing": "Pilih perkara yang dilakukan oleh output ini di GitHub.",
  "error.workflow.githubRepositoryMissing": "Pilih repositori untuk output ini.",
  "error.workflow.githubItemMissing":
    "Output ini tiada isu atau permintaan tarik. Mulakan larian daripada acara GitHub, atau letakkan nombor dalam inputnya.",
  "error.workflow.githubPullRequestOnly": "Tindakan ini hanya berfungsi pada permintaan tarik.",
  "error.workflow.githubTextMissing": "Output ini tiada teks untuk dihantar. Sambungkan langkah yang menulisnya.",
  "error.workflow.githubEventText":
    "Output ini tidak dapat menghantar acara mentah pencetus. Letakkan ejen di antara pencetus dan output ini.",
  "error.workflow.githubChoiceMissing": "Pilih label atau orang untuk output ini.",
  "error.workflow.githubChoseNothing": "Model tidak memilih label atau orang daripada repositori ini.",
  "error.workflow.githubNotConnected": "Sambungkan GitHub pada komputer yang menjalankan aliran kerja ini.",
  "error.workflow.githubNoAccess":
    "OpenBot GitHub App tidak dapat melihat repositori atau item ini. Buka GitHub dan berikannya akses.",
  "error.workflow.githubNoWrite":
    "OpenBot GitHub App tidak dapat menukar repositori ini. Buka GitHub dan berikannya akses.",
  "error.workflow.githubLocked": "Perbualan ini dikunci di GitHub.",
  "error.workflow.githubRefused": "GitHub menolak perubahan: {detail}",
  "error.workflow.githubUnreachable": "OpenBot tidak dapat menghubungi GitHub. Jalankan langkah itu semula.",
  "error.workflow.githubUncertain":
    "Perubahan terhenti di pertengahan jalan. Ia mungkin berada di GitHub. Semak di sana sebelum anda menjalankan langkah itu semula.",
  "error.workflow.githubNoEvent": "GitHub tiada isu atau permintaan tarik yang memulakan pencetus ini.",
  "error.workflow.sunraSignIn": "Log masuk ke Sunra dalam Aplikasi untuk menggunakan model Sunra.",
  "error.workflow.sunraNoCredits":
    "Akaun Sunra anda tidak mempunyai kredit yang mencukupi. Tambahkan kredit di sunra.ai/pricing, kemudian jalankan langkah itu semula.",
  "error.workflow.sunraNeedsPlan":
    "Model Sunra ini memerlukan pelan Sunra. Dapatkan pelan di sunra.ai/pricing, atau pilih model yang berbeza.",
  "error.workflow.sunraTeamInputs":
    "Sunra menggunakan gambar input hanya dengan akaun Peribadi. Pilih akaun Peribadi anda dalam Sunra, atau buang sambungan gambar.",
  "error.workflow.sunraFailed": "Sunra tidak dapat membuat fail: {reason}",
  "error.workflow.sunraTimeout":
    "Sunra tidak menyiapkan fail tepat pada masanya. Semak projek OpenBot di sunra.ai sebelum anda menjalankan langkah itu semula.",
  "error.workflow.higgsfieldSignIn": "Log masuk ke Higgsfield dalam Aplikasi untuk menggunakan model Higgsfield.",
  "error.workflow.higgsfieldNoCredits":
    "Akaun Higgsfield anda tidak mempunyai kredit yang mencukupi. Tambahkan kredit di higgsfield.ai/pricing, kemudian jalankan langkah itu semula.",
  "error.workflow.higgsfieldNeedsPlan":
    "Model Higgsfield ini memerlukan pelan Higgsfield. Dapatkan pelan di higgsfield.ai/pricing, atau pilih model yang berbeza.",
  "error.workflow.higgsfieldBlocked":
    "Higgsfield tidak membuat fail kerana semakan kandungannya menghentikannya. Tukar gesaan atau gambar input, kemudian jalankan langkah itu semula.",
  "error.workflow.higgsfieldFailed": "Higgsfield tidak dapat membuat fail: {reason}",
  "error.workflow.higgsfieldTimeout":
    "Higgsfield tidak menyiapkan fail tepat pada masanya. Semak sejarah anda di higgsfield.ai sebelum anda menjalankan langkah itu semula.",
} as const satisfies PartialTranslation<typeof source>;
