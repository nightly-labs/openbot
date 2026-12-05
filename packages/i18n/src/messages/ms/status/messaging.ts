import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/messaging";

export const messages = {
  "status.messaging.working": "Sedang mengusahakannya…",
  "status.messaging.queued": "Menunggu permintaan terdahulu selesai. Jawapan akan datang ke sini.",
  "status.messaging.busy": "Terlalu banyak permintaan sedang menunggu. Cuba lagi nanti.",
  "status.messaging.failed": "OpenBot tidak dapat menyelesaikan permintaan ini. Hos OpenBot mempunyai butirannya.",
  "status.messaging.noAnswer": "OpenBot selesai tanpa jawapan bertulis.",
  "status.messaging.noAgent": "Tiada ejen boleh menjawab di sini lagi. Tambahkan Orkestrator Slack dalam OpenBot.",
  "status.messaging.delegated": "Rakan sepasukan sedang mengusahakannya. Jawapan akan datang ke sini.",
  "status.messaging.delegatedBehindOtherWork":
    "Rakan sepasukan memulakannya selepas menyelesaikan kerja semasanya. Jawapan akan datang ke sini.",
  "status.messaging.delegatedTo": "Rakan sepasukan {agent} sedang mengusahakannya. Jawapan akan datang ke sini.",
  "status.messaging.delegatedToBusy":
    "Rakan sepasukan {agent} memulakannya selepas menyelesaikan kerja semasanya. Jawapan akan datang ke sini.",
  "status.messaging.stopped": "Dihentikan.",
  "status.messaging.stop": "Henti",
  "status.messaging.approvalTitle": "OpenBot meminta kelulusan untuk meneruskan.",
  "status.messaging.approvalTitleTeammate": "Rakan sepasukan {agent} meminta kelulusan untuk meneruskan.",
  "status.messaging.approvalCommand": "Jalankan perintah",
  "status.messaging.approvalFileChange": "Tukar fail",
  "status.messaging.approvalPermissions": "Dapatkan lebih banyak kebenaran",
  "status.messaging.approve": "Luluskan",
  "status.messaging.deny": "Tolak",
  "status.messaging.approvedBy": "Diluluskan oleh {user}.",
  "status.messaging.deniedBy": "Ditolak oleh {user}.",
  "status.messaging.answeredOnHost": "Dijawab pada hos OpenBot.",
  "status.messaging.requestInactive": "Permintaan ini tidak lagi aktif.",
  "status.messaging.onlyRequester": "Hanya {user} boleh melakukan perkara ini. Hos OpenBot juga boleh menjawab.",
  "status.messaging.hostOnly": "Hanya hos OpenBot boleh menjawab permintaan ini.",
  "status.messaging.filesSkipped": "Beberapa fail tidak dihantar: {names}.",
  "status.messaging.orchestratorName": "Orkestrator Slack",
  "status.messaging.orchestratorTitle": "Menjawab dalam Slack dan bertanya kepada pasukan",
  "status.messaging.discordNoAgent": "Tiada ejen boleh menjawab di sini lagi. Tambahkan Orkestrator Discord dalam OpenBot.",
  "status.messaging.discordOrchestratorName": "Orkestrator Discord",
  "status.messaging.discordOrchestratorTitle": "Menjawab dalam Discord dan bertanya kepada pasukan",
  "status.messaging.integrationsSection": "Penyepaduan",
  "status.messaging.signInReceived": "OpenBot menerima pemasangan Slack. Anda boleh menutup tab ini.",
  "status.messaging.signInUnknown": "OpenBot tidak memulakan pemasangan Slack ini. Mulakannya semula dalam OpenBot.",
  "status.messaging.telegramNoAgent":
    "Tiada ejen boleh menjawab di sini lagi. Dalam OpenBot, buka Pasaran > Aplikasi > Telegram dan klik Tambah ejen.",
  "status.messaging.telegramLinked":
    "OpenBot disambungkan ke sembang ini. Sebut {bot} atau balas mesej OpenBot untuk bertanya kepada ejen.",
  "status.messaging.telegramNotLinked":
    "OpenBot tidak disambungkan ke sembang ini. Untuk menyambungkannya, buka aplikasi OpenBot, pergi ke Pasaran → Aplikasi → Telegram, dan pilih Tambah ke kumpulan atau Buka sembang terus.",
  "status.messaging.telegramLinkTaken":
    "Akaun OpenBot lain disambungkan ke sembang ini. Untuk menyambungkannya ke OpenBot anda, putuskan sambungannya dahulu dalam akaun lain: Pasaran → Aplikasi → Telegram → Putuskan sambungan.",
  "status.messaging.telegramLinkLimit":
    "Pelayan OpenBot ini mempunyai bilangan maksimum sembang Telegram. Untuk menyambungkan sembang ini, putuskan sambungan sembang lain dalam OpenBot: Pasaran → Aplikasi → Telegram.",
  "status.messaging.telegramLinkExpired":
    "Pautan ini telah tamat tempoh atau sudah digunakan. Dalam OpenBot, pergi ke Pasaran → Aplikasi → Telegram dan pilih Buka sembang terus atau Tambah ke kumpulan semula.",
  "status.messaging.telegramLinkFailed":
    "OpenBot tidak dapat menyambungkan sembang ini. Tunggu beberapa minit. Kemudian, dalam OpenBot, pergi ke Pasaran → Aplikasi → Telegram dan pilih Tambah ke kumpulan atau Buka sembang terus semula.",
  "status.messaging.telegramLinkRefusedGroup":
    "OpenBot tidak dapat menyambungkan kumpulan ini. Punca yang mungkin: pautan tamat tempoh, pelayan OpenBot mempunyai bilangan sembang maksimum, atau akaun OpenBot lain disambungkan ke kumpulan ini. Dalam OpenBot, pergi ke Pasaran → Aplikasi → Telegram dan pilih Tambah ke kumpulan semula.",
  "status.messaging.telegramOrchestratorName": "Orkestrator Telegram",
  "status.messaging.telegramOrchestratorTitle": "Menjawab dalam Telegram dan bertanya kepada pasukan",
  "status.messaging.whatsappNoAgent": "Tiada ejen boleh menjawab di sini lagi. Tambahkan Orkestrator WhatsApp dalam OpenBot.",
  "status.messaging.whatsappApprovalMenu": "Balas 1 untuk meluluskan atau 2 untuk menolak.",
  "status.messaging.whatsappStopMenu": "Balas stop untuk berhenti.",
  "status.messaging.whatsappPairingCode":
    "Nombor ini hanya menjawab orang yang dibenarkan oleh pemiliknya. Berikan kod ini kepada pemilik: {code}",
  "status.messaging.whatsappPairingApproved": "Anda kini boleh menghantar permintaan ke nombor ini.",
  "status.messaging.whatsappOwnChat": "Mesej diri sendiri",
  "status.messaging.whatsappWelcomeOwn":
    "👋 *OpenBot telah disambungkan*\n\nTulis di sini untuk bertanya kepada ejen anda. Orkestrator WhatsApp menjawab, atau memberikan kerja kepada ejen yang betul.\n\nHantar *stop* untuk menghentikan permintaan.",
  "status.messaging.whatsappWelcomeDedicated":
    "👋 *OpenBot telah disambungkan*\n\nOrang yang anda benarkan dalam OpenBot kini boleh menulis ke nombor ini. Orang baharu mendapat kod: luluskannya dalam OpenBot di bawah Permintaan.\n\nHantar *stop* untuk menghentikan permintaan.",
  "status.messaging.whatsappOtherOpenBot":
    "OpenBot lain dipautkan ke nombor WhatsApp ini, jadi anda boleh mendapat dua jawapan. Untuk membetulkannya, buka Peranti terpaut dalam WhatsApp pada telefon anda dan log keluar OpenBot yang tidak anda gunakan.",
  "status.messaging.whatsappPaused":
    "OpenBot berhenti menjawab di sini selama 10 minit: terlalu banyak mesej masuk dalam masa yang singkat. Jika OpenBot lain dipautkan ke nombor ini, buka Peranti terpaut dalam WhatsApp pada telefon anda dan log keluar OpenBot yang tidak anda gunakan.",
  "status.messaging.whatsappNotDelivered": "WhatsApp tidak menerima jawapan ini, jadi orang itu tidak menerimanya.",
  "status.messaging.whatsappPartlyDelivered":
    "WhatsApp tidak menerima semua jawapan ini, jadi orang itu hanya menerima sebahagian daripadanya.",
  "status.messaging.whatsappOrchestratorName": "Orkestrator WhatsApp",
  "status.messaging.whatsappOrchestratorTitle": "Menjawab dalam WhatsApp dan bertanya kepada pasukan",
} as const satisfies PartialTranslation<typeof source>;
