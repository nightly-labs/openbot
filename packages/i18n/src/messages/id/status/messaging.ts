import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/messaging";

export const messages = {
  "status.messaging.working": "Sedang dikerjakan…",
  "status.messaging.queued": "Menunggu permintaan sebelumnya selesai. Jawabannya akan muncul di sini.",
  "status.messaging.busy": "Terlalu banyak permintaan yang menunggu. Coba lagi nanti.",
  "status.messaging.requestRefused":
    "Pesan dari {name} tidak sampai ke agen karena terlalu banyak permintaan yang menunggu. Kirim lagi saat agen sudah tidak sibuk.",
  "status.messaging.failed": "OpenBot tidak dapat menyelesaikan permintaan ini. Detailnya ada di host OpenBot.",
  "status.messaging.noAnswer": "OpenBot selesai tanpa jawaban tertulis.",
  "status.messaging.noAgent": "Belum ada agen yang dapat menjawab di sini. Tambahkan Slack Orchestrator di OpenBot.",
  "status.messaging.delegated": "Rekan tim sedang mengerjakannya. Jawabannya akan muncul di sini.",
  "status.messaging.delegatedBehindOtherWork":
    "Rekan tim akan mengerjakannya setelah menyelesaikan pekerjaan saat ini. Jawabannya akan muncul di sini.",
  "status.messaging.delegatedTo": "Rekan tim {agent} sedang mengerjakannya. Jawabannya akan muncul di sini.",
  "status.messaging.delegatedToBusy":
    "Rekan tim {agent} akan mengerjakannya setelah menyelesaikan pekerjaan saat ini. Jawabannya akan muncul di sini.",
  "status.messaging.stopped": "Dihentikan.",
  "status.messaging.stop": "Hentikan",
  "status.messaging.approvalTitle": "OpenBot meminta persetujuan untuk melanjutkan.",
  "status.messaging.approvalTitleTeammate": "Rekan tim {agent} meminta persetujuan untuk melanjutkan.",
  "status.messaging.approvalCommand": "Jalankan perintah",
  "status.messaging.approvalFileChange": "Ubah file",
  "status.messaging.approvalPermissions": "Dapatkan lebih banyak izin",
  "status.messaging.approve": "Setujui",
  "status.messaging.deny": "Tolak",
  "status.messaging.approvedBy": "Disetujui oleh {user}.",
  "status.messaging.deniedBy": "Ditolak oleh {user}.",
  "status.messaging.answeredOnHost": "Dijawab di host OpenBot.",
  "status.messaging.requestInactive": "Permintaan ini sudah tidak aktif.",
  "status.messaging.onlyRequester": "Hanya {user} yang dapat melakukan ini. Host OpenBot juga dapat menjawab.",
  "status.messaging.hostOnly": "Hanya host OpenBot yang dapat menjawab permintaan ini.",
  "status.messaging.filesSkipped": "Beberapa file tidak terkirim: {names}.",
  "status.messaging.orchestratorName": "Slack Orchestrator",
  "status.messaging.orchestratorTitle": "Menjawab di Slack dan bertanya ke tim",
  "status.messaging.discordNoAgent":
    "Belum ada agen yang dapat menjawab di sini. Tambahkan Discord Orchestrator di OpenBot.",
  "status.messaging.discordOrchestratorName": "Discord Orchestrator",
  "status.messaging.discordOrchestratorTitle": "Menjawab di Discord dan bertanya ke tim",
  "status.messaging.integrationsSection": "Integrasi",
  "status.messaging.signInReceived": "OpenBot menerima instalasi Slack. Anda dapat menutup tab ini.",
  "status.messaging.signInUnknown": "OpenBot tidak memulai instalasi Slack ini. Mulai lagi di OpenBot.",
  "status.messaging.telegramNoAgent":
    "Belum ada agen yang dapat menjawab di sini. Di OpenBot, buka Marketplace > Aplikasi > Telegram, lalu klik Tambah agen.",
  "status.messaging.telegramLinked":
    "OpenBot terhubung ke chat ini. Sebut {bot} atau balas pesan OpenBot untuk bertanya kepada agen.",
  "status.messaging.telegramNotLinked":
    "OpenBot tidak terhubung ke chat ini. Untuk menghubungkannya, buka aplikasi OpenBot, buka Marketplace → Aplikasi → Telegram, lalu pilih Tambahkan ke grup atau Buka chat langsung.",
  "status.messaging.telegramLinkTaken":
    "Akun OpenBot lain terhubung ke chat ini. Untuk menghubungkannya ke OpenBot Anda, putuskan dulu di akun lain tersebut: Marketplace → Aplikasi → Telegram → Putuskan.",
  "status.messaging.telegramLinkLimit":
    "Server OpenBot ini sudah mencapai jumlah maksimum chat Telegram. Untuk menghubungkan chat ini, putuskan chat lain di OpenBot: Marketplace → Aplikasi → Telegram.",
  "status.messaging.telegramLinkExpired":
    "Tautan ini kedaluwarsa atau sudah digunakan. Di OpenBot, buka Marketplace → Aplikasi → Telegram, lalu pilih Buka chat langsung atau Tambahkan ke grup lagi.",
  "status.messaging.telegramLinkFailed":
    "OpenBot tidak dapat menghubungkan chat ini. Tunggu beberapa menit. Lalu, di OpenBot, buka Marketplace → Aplikasi → Telegram, lalu pilih Tambahkan ke grup atau Buka chat langsung lagi.",
  "status.messaging.telegramLinkRefusedGroup":
    "OpenBot tidak dapat menghubungkan grup ini. Kemungkinan penyebabnya: tautan kedaluwarsa, server OpenBot sudah mencapai jumlah maksimum chat, atau akun OpenBot lain terhubung ke grup ini. Di OpenBot, buka Marketplace → Aplikasi → Telegram, lalu pilih Tambahkan ke grup lagi.",
  "status.messaging.telegramOrchestratorName": "Telegram Orchestrator",
  "status.messaging.telegramOrchestratorTitle": "Menjawab di Telegram dan bertanya ke tim",
  "status.messaging.whatsappNoAgent":
    "Belum ada agen yang dapat menjawab di sini. Tambahkan WhatsApp Orchestrator di OpenBot.",
  "status.messaging.whatsappApprovalMenu": "Balas 1 untuk menyetujui atau 2 untuk menolak.",
  "status.messaging.whatsappStopMenu": "Balas stop untuk menghentikan.",
  "status.messaging.whatsappPairingCode":
    "Nomor ini hanya menjawab orang yang diizinkan pemiliknya. Berikan kode ini kepada pemilik: {code}",
  "status.messaging.whatsappPairingApproved": "Sekarang Anda dapat mengirim permintaan ke nomor ini.",
  "status.messaging.whatsappOwnChat": "Kirim pesan ke diri sendiri",
  "status.messaging.whatsappWelcomeOwn":
    "👋 *OpenBot terhubung*\n\nTulis di sini untuk bertanya kepada agen Anda. WhatsApp Orchestrator akan menjawab, atau memberikan pekerjaan ke agen yang tepat.\n\nKirim *stop* untuk menghentikan permintaan.",
  "status.messaging.whatsappWelcomeDedicated":
    "👋 *OpenBot terhubung*\n\nOrang yang Anda izinkan di OpenBot sekarang dapat menulis ke nomor ini. Orang baru akan mendapatkan kode: setujui di OpenBot pada bagian Permintaan.\n\nKirim *stop* untuk menghentikan permintaan.",
  "status.messaging.whatsappOtherOpenBot":
    "OpenBot lain tertaut ke nomor WhatsApp ini, sehingga Anda bisa mendapatkan dua jawaban. Untuk memperbaikinya, buka Perangkat tertaut di WhatsApp pada ponsel Anda, lalu keluarkan OpenBot yang tidak Anda gunakan.",
  "status.messaging.whatsappPaused":
    "OpenBot berhenti menjawab di sini selama 10 menit: terlalu banyak pesan masuk dalam waktu singkat. Jika OpenBot lain tertaut ke nomor ini, buka Perangkat tertaut di WhatsApp pada ponsel Anda, lalu keluarkan OpenBot yang tidak Anda gunakan.",
  "status.messaging.whatsappNotDelivered":
    "WhatsApp tidak menerima jawaban ini, jadi orang tersebut tidak menerimanya.",
  "status.messaging.whatsappPartlyDelivered":
    "WhatsApp tidak menerima seluruh jawaban ini, jadi orang tersebut hanya menerima sebagian.",
  "status.messaging.whatsappOrchestratorName": "WhatsApp Orchestrator",
  "status.messaging.whatsappOrchestratorTitle": "Menjawab di WhatsApp dan bertanya ke tim",
} as const satisfies PartialTranslation<typeof source>;
