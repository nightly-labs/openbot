import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/backend";

export const messages = {
  "error.backend.eventsUnavailable": "Acara tidak tersedia pada hos ini.",
  "error.backend.databaseIntegrity": "Pangkalan data OpenBot gagal dalam semakan integritinya.",
  "error.backend.creditsHoldAdminOnly": "Hanya pemilik atau pentadbir pelayan ini boleh membenarkan ejen menggunakan kredit.",
  "error.backend.creditsHoldShort": "Kredit belum mencukupi lagi.",
  "error.backend.webhookRouteLimit": "Satu hos boleh mempunyai paling banyak {limit} rutin webhook.",
  "error.backend.webhookSettingsInvalid": "Semak tetapan webhook dan cuba lagi.",
  "error.backend.webhookSenderSecretInvalid":
    "Tampal rahsia tandatangan lengkap daripada penghantar. Ia mempunyai 16 hingga 1024 aksara dan tiada ruang.",
  "error.backend.webhookRouteUnavailable":
    "Laluan webhook awam belum bersedia. Semak sambungan hos dan cuba lagi.",
  "error.backend.webhookTestUnavailable":
    "Hos tidak dapat menerima acara ujian sekarang. Pastikan ia dilog masuk, kemudian cuba lagi.",
  "error.backend.webhookTestFailed": "Acara ujian tidak sampai ke rutin. Cuba lagi.",
  "error.backend.browserViewRemoteOnly": "Paparan pelayar langsung hanya untuk hos jauh.",
  "error.backend.browserViewUnsupported": "Hos jauh ini tidak menyokong paparan pelayar langsung.",
  "error.backend.browserViewLimit": "Terlalu banyak paparan pelayar terbuka pada hos ini.",
  "error.backend.browserViewEnded": "Paparan langsung halaman ini telah tamat.",
  "error.backend.browserViewFailed": "Paparan langsung halaman ini gagal.",
  "error.backend.windowTemporarilyUnavailable": "Tetingkap OpenBot tidak tersedia buat sementara waktu.",
  "error.backend.windowUnavailable": "Tetingkap OpenBot tidak tersedia.",
  "error.backend.sunshineApiHttp": "API Sunshine gagal dengan HTTP {status}.",
  "error.backend.sunshinePortsUnavailable": "Tidak dapat menempah keluarga port Sunshine yang bebas untuk Desktop Jauh.",
  "error.backend.moonlightPortsUnavailable": "Tidak dapat menempah julat port WebRTC Moonlight yang bebas untuk Desktop Jauh.",
  "error.backend.iceServerNoPort": "Pelayan ICE Desktop Jauh tidak mendapat port.",
  "error.backend.remoteDesktopStoppedWhileStarting": "Masa jalan desktop jauh dihentikan semasa ia bermula.",
  "error.backend.sunshineNotStarted": "Sunshine tidak bermula pada keluarga port yang ditempah.",
  "error.backend.moonlightNoHost": "Moonlight tiada hos setempat berpasangan.",
  "error.backend.sunshineNoDesktop": "Sunshine tidak menerbitkan aplikasi Desktop.",
  "error.backend.sunshineAmbiguousPairing": "Sunshine mengembalikan permintaan berpasangan setempat yang kabur.",
  "error.backend.sunshineNoPairingRequest": "Sunshine tidak menerima permintaan berpasangan setempat yang dijangkakan.",
  "error.backend.moonlightPairingHttp": "Berpasangan Moonlight gagal dengan HTTP {status}.",
  "error.backend.moonlightRejectedPairing": "Moonlight menolak berpasangan Sunshine.",
  "error.backend.moonlightNoPin": "Moonlight tidak mengembalikan PIN berpasangan.",
  "error.backend.moonlightPairingIncomplete": "Berpasangan Moonlight tidak selesai.",
  "error.backend.moonlightWebNotEmbedded": "Moonlight Web bukan binaan terbenam OpenBot.",
  "error.backend.moonlightEmptyResponse": "Moonlight mengembalikan respons kosong.",
  "error.backend.remoteDesktopTimeout": "Permintaan desktop jauh tamat masa.",
  "error.backend.moonlightApiHttp": "API Moonlight gagal dengan HTTP {status}.",
  "error.backend.sunshineExited": "Sunshine keluar sebelum API HTTPS-nya pada port {port} menjadi sedia.",
  "error.backend.sunshineNoAnswer": "Sunshine tidak menjawab.",
  "error.backend.sunshineTlsUnexpected": "Sunshine mengembalikan sijil TLS yang tidak dijangka.",
  "error.backend.moonlightWebExited": "Moonlight Web keluar sebelum {url} menjadi sedia.",
  "error.backend.moonlightWebNotReady": "Moonlight Web tidak menjadi sedia.",
  "error.backend.channelDeleteUnsupported": "Pemadaman saluran tidak disokong oleh pelayan ini.",
  "error.backend.browserNavigateUnsupported":
    "Hos jauh ini tidak menyokong navigasi bar alamat dalam tab sedia ada.",
  "error.backend.browserUserControlBusy": "Tab pelayar ini menunggu rahsia. Jawab permintaan rahsia dahulu.",
  "error.backend.browserTeachBusy": "Orang lain mengawal tab pelayar ini. Cuba lagi apabila mereka selesai.",
  "error.backend.browserTeachUnavailable": "Tab pelayar ini tiada ejen yang boleh mempelajari tugas.",
  "error.backend.browserTeachUnsupported": "Hos jauh ini tidak menyokong rakaman tugas.",
  "error.backend.browserUserControlUnsupported": "Hos jauh ini tidak menyokong pengambilalihan kawalan tab pelayar.",
  "error.backend.browserSignInUnsupported": "Hos jauh ini tidak dapat menerima log masuk daripada komputer ini.",
  "error.backend.browserSignInOpenFailed": "OpenBot tidak dapat membuka tetingkap log masuk.",
  "error.backend.browserSignInLoadFailed":
    "OpenBot tidak dapat memuatkan halaman dalam tetingkap log masuk. Semak sambungan internet, kemudian buka tetingkap log masuk semula.",
  "error.backend.browserSignInReadFailed": "OpenBot tidak dapat membaca log masuk daripada tetingkap.",
  "error.backend.browserSignInSitePrompt":
    "Tapak ini meminta nama pengguna dan kata laluannya sendiri. OpenBot tidak dapat menghantar log masuk jenis itu daripada komputer ini.",
  "error.backend.browserStopUnsupported": "Hos jauh ini tidak dapat menghentikan muat turun halaman.",
  "error.backend.browserLocationFailed": "Tidak dapat menetapkan lokasi untuk halaman.",
  "error.backend.browserPermissionsUnsupported": "Hos jauh ini tidak dapat menjawab permintaan lokasi.",
  "error.backend.browserLocationRequired": "Hantar lokasi peranti untuk membenarkan permintaan.",
  "error.backend.browserHttpSignInInactive": "Tapak ini tidak lagi meminta log masuk. Muat semula halaman untuk mencuba lagi.",
  "error.backend.browserHttpSignInUnsupported": "Hos jauh ini tidak dapat menerima log masuk tapak.",
  "error.backend.browserElementNotesUnavailable": "Nota pada elemen halaman tidak tersedia pada tab atau hos ini.",
  "error.backend.sharedDataLocalOnly": "Data kongsi diuruskan pada komputer yang menjalankan ejen ini.",
  "error.backend.browserUrlProtocol": "Hanya URL pelayar HTTP(S) dibenarkan.",
  "error.backend.sunshineNotReady": "Sunshine tidak menjadi sedia.",
  "error.backend.sunshineNotReadyReason": "Sunshine tidak menjadi sedia. {reason}",
  "error.backend.channelLeadModelUnavailable": "Model ketua saluran tidak tersedia.",
  "error.backend.contextCompactionIneffective":
    "Pemadatan tidak menjadikan sembang ini lebih kecil: selepas dua pemadatan ia masih menggunakan {percent}% daripada tetingkap konteks model, jadi OpenBot berhenti memadatkannya. Alat dan arahan menggunakan sebahagian besar tetingkap. Matikan pelayan MCP atau kawalan komputer yang tidak diperlukan oleh ejen ini, atau pilih model dengan tetingkap yang lebih besar. Kemudian mulakan sembang baharu.",
  "error.backend.contextCompactionStopped":
    "Dua pemadatan sembang ini gagal berturut-turut, jadi OpenBot berhenti memadatkannya secara automatik. Setiap percubaan menghantar keseluruhan sembang kepada model dan menggunakan had pelan anda. Pilih Padatkan sekarang untuk mencuba lagi, atau mulakan sembang baharu.",
  "error.backend.contextCompactionRetrying":
    "Penyedia tidak dapat memadatkan sembang ini dan mencuba lagi. Mesej baharu dalam sembang ini menunggu sehingga pemadatan tamat. Jika ia tidak tamat tidak lama lagi, OpenBot menghentikannya dan menghantar mesej anda.",
  "error.backend.contextCompactionFailed":
    "Memadatkan sembang ini gagal. Sembang tidak berubah. Mesej yang menunggu dihantar kepada ejen sekarang.",
  "error.backend.contextCompactionTimedOut":
    "Memadatkan sembang ini tamat masa, jadi OpenBot menghentikannya. Sembang tidak berubah. Mesej yang menunggu dihantar kepada ejen sekarang.",
  "error.backend.providerModelAtCapacity":
    "Model berada pada kapasiti penuh. Penyedia mencuba lagi dalam beberapa minit. Untuk meneruskan sekarang, hentikan giliran dan pilih model yang berbeza.",
  "error.backend.providerRetrying":
    "Penyedia gagal permintaan ini sebanyak {attempts} kali dan mencuba lagi. Jika ejen tidak meneruskan, hentikan giliran.",
  "error.backend.providerRetryingLargeContext":
    "Penyedia gagal permintaan ini sebanyak {attempts} kali dan mencuba lagi. Sembang ini menggunakan {percent}% daripada tetingkap konteks model. Jika ejen tidak meneruskan, hentikan giliran: OpenBot kemudian memadatkan sembang sebelum mesej seterusnya.",
  "error.backend.sharedDataUnavailable": "Data kongsi tidak tersedia.",
  "error.backend.shuttingDown": "OpenBot sedang ditutup.",
  "error.backend.channelUnconfirmedStart":
    "Saluran mempunyai permulaan tugasan yang belum disahkan. Semak hasilnya sebelum memadamkannya.",
  "error.backend.channelNotFound": "Saluran tidak ditemui.",
  "error.backend.channelMemberUnavailable": "Ahli saluran tidak tersedia.",
  "error.backend.channelInstructionsTooLong":
    "Pendekkan arahan kepada 2,000 aksara. Arahan yang lebih panjang tidak disimpan.",
  "error.backend.channelWaitBeforeNewConversation":
    "Tunggu sehingga kerja dalam saluran ini berhenti, kemudian mulakan perbualan baharu.",
  "error.backend.channelWaitBeforeCompact": "Tunggu sehingga kerja dalam saluran ini berhenti, kemudian padatkannya.",
  "error.backend.channelWaitBeforeDeleteHistory": "Tunggu sehingga kerja dalam saluran ini berhenti, kemudian padamkan sejarahnya.",
  "error.backend.channelCompactUnavailable":
    "Tiada ahli saluran ini boleh memadatkan konteksnya sekarang. Ahli mesti menjawab dalam saluran dahulu, dan penyedianya mesti menyokong pemadatan.",
  "error.backend.channelCompactNoSession":
    "Ahli saluran ini belum mempunyai perbualan untuk dipadatkan lagi. Padatkannya selepas ahli menjawab dalam saluran.",
  "error.backend.channelCompactNotSupported":
    "Tiada ahli saluran ini boleh memadatkan atas permintaan. Ahli yang menyokongnya memadatkan konteks mereka secara automatik apabila hampir penuh.",
  "error.backend.channelCompactProviderUnavailable":
    "Penyedia ahli saluran tidak berfungsi sekarang. Muat semula penyedia, kemudian padatkan saluran semula.",
  "error.backend.channelArchived": "Pulihkan saluran ini sebelum menghantar mesej atau menukar tugas.",
  "error.backend.channelArchiveRunning": "Hentikan kerja yang berjalan dalam saluran ini, kemudian padamkannya.",
  "error.backend.channelReferenceUnavailable": "Mesej saluran yang dirujuk tidak tersedia.",
  "error.backend.channelTaskNotFound": "Tugas saluran tidak ditemui.",
  "error.backend.channelTaskComplete": "Tugas ini sudah selesai.",
  "error.backend.channelTaskNotStopped": "Hanya tugas yang dihentikan atau gagal boleh dibatalkan.",
  "error.backend.channelSelectAgent": "Pilih ejen.",
  "error.backend.channelLeadRequired": "Pilih ketua saluran yang tersedia atau tugaskan tugas ini kepada ahli.",
  "error.backend.channelRoutingTooLong":
    "Permintaan ini melebihi had konteks penghalaan. Pilih ahli atau hantar permintaan yang lebih pendek.",
  "error.backend.channelTaskMemberRequired": "Pilih ahli untuk tugas ini.",
  "error.backend.channelTaskStopped": "Dihentikan. Teruskan atau tugaskan semula tugas ini.",
  "error.backend.channelRoutingUnreadable": "Ketua tidak dapat menghalakan mesej ini. Tugaskannya semula kepada ahli.",
  "error.backend.channelRoutingFailed": "Penghalaan gagal. Pilih ahli atau cuba lagi.",
  "error.backend.channelLeadTimedOut": "Ketua saluran tidak menjawab dalam masa yang ditetapkan. Pilih ahli atau cuba lagi.",
  "error.backend.channelLeadFailed": "Ketua saluran tidak dapat menghalakan mesej ini. Pilih ahli atau cuba lagi.",
  "error.backend.channelLeadBusy": "Model ketua sedang sibuk sekarang. Cuba lagi dalam beberapa minit, atau pilih ahli.",
  "error.backend.channelLeadOffline": "Model ketua kehilangan sambungannya. Cuba lagi, atau pilih ahli.",
  "error.backend.channelLeadSignIn": "Log masuk penyedia ketua telah tamat tempoh. Log masuk semula, atau pilih ahli.",
  "error.backend.channelLeadModelGone":
    "Model ketua tidak tersedia. Pilih model lain untuk ketua, atau pilih ahli.",
  "error.backend.channelLeadRefused":
    "Model ketua menolak permintaan ini. Pilih ahli, atau pilih model lain untuk ketua.",
  "error.backend.channelLeadNotPermitted":
    "Penyedia ketua menolak akses untuk akaun ini. Semak akaun, atau pilih ahli.",
  "error.backend.channelLeadBilling":
    "Akaun ketua tiada kredit, atau pelannya tidak menyertakan model ini. Semak pelan, atau pilih ahli.",
  "error.backend.channelLeadUsageLimit":
    "Model ketua telah mencapai had penggunaannya. Pilih ahli, atau pilih model lain untuk ketua.",
  "error.backend.channelLeadBlocked":
    "Penyedia ketua menyekat permintaan ini. Tukar permintaan, atau pilih ahli.",
  "error.backend.channelLeadNoAnswer": "Model ketua tidak memberikan jawapan. Cuba lagi, atau pilih ahli.",
  "error.backend.channelLeadProviderError":
    "Penyedia ketua mengalami ralat. Cuba lagi dalam beberapa minit, atau pilih ahli.",
  "error.backend.channelLeadStopped": "Model ketua berhenti sebelum menjawab. Cuba lagi, atau pilih ahli.",
  "error.backend.channelRequestMemberRequired": "Pilih ahli untuk permintaan ini.",
  "error.backend.channelDeliveryNotCreated": "Penghantaran saluran tidak dicipta.",
  "error.backend.channelAssignmentStopped": "Tugasan saluran ini telah dihentikan atau digantikan.",
  "error.backend.channelAssigneeUnavailable": "Ejen yang ditugaskan tidak tersedia.",
  "error.backend.channelAssigneeRemoved": "Ahli yang ditugaskan telah dibuang.",
  "error.backend.channelAssigneeReassign": "Ahli yang ditugaskan tidak tersedia. Tugaskan semula tugas ini.",
  "error.backend.channelAssignmentChanged": "Tugasan saluran ini telah berubah.",
  "error.backend.channelMemberRequired": "Pilih ahli saluran ini yang tersedia.",
  "error.backend.memoryEssentialBudget":
    "Ingatan penting melebihi had gesaan. Tetapkan entri untuk mencari apabila diperlukan, kemudian cuba lagi.",
  "error.backend.memorySelectionConflict": "Ingatan berubah. Muatkannya semula dan cuba lagi.",
  "error.backend.memorySelectionUserControlled": "Pengguna mengawal pemilihan ingatan ini. Kekalkan pilihan pengguna.",
  "error.backend.memorySearchQuery": "Masukkan satu atau lebih perkataan carian, sehingga 256 aksara.",
  "error.backend.memoryOperationFailed": "Operasi ingatan gagal. Cuba lagi.",
  "error.backend.memoryGone": "Ingatan ini tidak lagi wujud.",
  "error.backend.routineGone": "Rutin ini tidak lagi wujud.",
  "error.backend.routineRunGone": "Larian rutin ini tidak lagi wujud.",
  "error.backend.routineRunFailedNoReason":
    "Larian berhenti dengan ralat, tetapi tiada sebab disertakan. Buka larian untuk melihat perkara yang dilakukan oleh ejen.",
  "error.backend.turnNotStarted": "Penyedia tidak memulakan giliran ini.",
  "error.backend.turnStartUnconfirmed":
    "{provider} tidak mengesahkan tepat pada masanya bahawa ia memulakan mesej ini. OpenBot tidak menghantarnya semula, supaya kerja tidak berjalan dua kali. OpenBot menunggu sehingga 5 minit untuk ejen bermula.",
  "error.backend.turnStartAbandoned": "Ejen tidak memulakan mesej ini dalam 5 minit. Hantar mesej semula.",
  "error.backend.routineResultConnectionOff": "Sambungan pemesejan ini dimatikan atau dibuang. Pilih tempat lain.",
  "error.backend.routineResultNoDelivery": "Larian ini tiada jawapan untuk dihantar semula.",
  "error.backend.channelMemoryLimit": "Satu saluran boleh mempunyai sehingga {limit} ingatan.",
  "error.backend.channelRoutineLimit": "Satu saluran boleh mempunyai paling banyak {limit} rutin.",
  "error.backend.agentRoutineLimit": "Satu ejen boleh mempunyai paling banyak {limit} rutin.",
  "error.backend.agentMemoryLimit": "Satu ejen boleh mempunyai sehingga {limit} ingatan.",
  "error.backend.agentMemoryLimitReached":
    "Anda mempunyai {saved} daripada {limit} ingatan. Untuk membuat ruang, kemas kini satu ingatan mengikut memoryId dengan teks gabungan dua ingatan yang berkaitan, kemudian lupakan yang satu lagi, atau lupakan ingatan yang tidak lagi benar. Kemudian cuba lagi.",
  "error.backend.agentMemoryLimitExceeded":
    "Anda mempunyai {saved} ingatan, dan hadnya ialah {limit}. Pengguna menetapkan had di bawah bilangan ingatan yang disimpan. Jangan lupakan ingatan untuk membuat ruang. Beritahu pengguna bahawa ingatan ini tidak disimpan.",
  "error.backend.channelHistoryArriving": "Mesej kongsi masih tiba. Sambung semula apabila ia lengkap.",
  "error.backend.channelHistoryLeadRequired": "Pilih ketua saluran untuk menyediakan sejarah kongsi.",
  "error.backend.channelHistoryInvalid": "Ringkasan sejarah tidak sah. Sambung semula untuk mencuba lagi.",
  "error.backend.channelContextTooLong":
    "Tugasan ini melebihi had konteks kongsi. Hantar permintaan yang lebih pendek atau tugaskannya semula.",
  "error.backend.draftAttachmentLimit": "Simpan paling banyak {limit} lampiran draf.",
  "error.backend.recipientRequired": "Sekurang-kurangnya seorang penerima diperlukan.",
  "error.backend.recipientLimit": "Satu mesej boleh mempunyai paling banyak {limit} penerima.",
  "error.backend.attachmentDraftGone": "Draf lampiran tidak lagi wujud: {id}",
  "error.backend.attachmentInQueueEdit": "Lampiran milik suntingan baris gilir.",
  "error.backend.messageEmpty": "Mesej tidak boleh kosong.",
  "error.backend.attachLimit": "Lampirkan paling banyak {limit} fail.",
  "error.backend.queuedMessageNotFound": "Mesej berbaris gilir tidak ditemui.",
  "error.backend.cancelQueuedOnly": "Hanya mesej berbaris gilir boleh dibatalkan.",
  "error.backend.messageBeingEdited": "Mesej ini sedang disunting. Simpan atau batalkan suntingan dahulu.",
  "error.backend.queuedMessageUnavailable": "Mesej berbaris gilir ini tidak lagi tersedia.",
  "error.backend.editedOnOtherDevice": "Mesej ini sedang disunting pada peranti lain.",
  "error.backend.editUnavailable": "Suntingan ini tidak lagi tersedia.",
  "error.backend.attachmentInOtherEdit": "Lampiran milik suntingan lain.",
  "error.backend.messageBeingSaved": "Mesej ini sedang disimpan. Cuba lagi selepas ia selesai.",
  "error.backend.editQueuedOnly": "Hanya mesej berbaris gilir boleh disunting.",
  "error.backend.attachmentNotInMessage": "Lampiran bukan milik mesej berbaris gilir.",
  "error.backend.queueOrderStale": "Susunan baris gilir sudah lapuk. Muat semula baris gilir dan cuba lagi.",
  "error.backend.fileGone": "Fail tidak wujud atau sudah dipadamkan.",
  "error.backend.managedAttachmentChanged": "Lampiran terurus tiada atau telah berubah: {name}",
  "error.backend.mailboxStateCorrupt":
    "Keadaan peti mel rosak atau daripada versi OpenBot yang lebih baharu; enggan menimpanya.",
  "error.backend.recipientDeleting": "Penerima sedang dipadamkan. Cuba lagi selepas pemadaman selesai.",
  "error.backend.recipientHidden": "Ejen ini tersembunyi. Pulihkannya untuk menghantar mesej.",
  "error.backend.agentIdUnknown": "Tiada ejen mempunyai ID {id}. Dapatkan ID daripada openbot.list_agents, kemudian cuba lagi.",
  "error.backend.agentIdNear":
    "Tiada ejen mempunyai ID {id}. Ejen {name} mempunyai ID {nearId}, yang hampir sama. Jika anda maksudkan ejen itu, cuba lagi dengan ID-nya.",
  "error.backend.replyReferenceUnknown":
    "replyToMessageId {id} tidak menamakan sebarang mesej. Gunakan ID Mesej bagi mesej yang anda jawab, atau tinggalkan replyToMessageId.",
  "error.backend.replyReferenceRequests": "Mesej daripada penerima ini dalam giliran ini: {ids}.",
  "error.backend.attachBetween": "Lampirkan antara 1 hingga {limit} fail.",
  "error.backend.attachmentNotFile": "Lampiran bukan fail: {path}",
  "error.backend.generatedImageTooLarge": "Imej yang dijana melebihi had 100 MB.",
  "error.backend.generatedVideoTooLarge": "Video yang dijana melebihi had 100 MB.",
  "error.backend.videoGenerationFailed": "Penjanaan video gagal.",
  "error.backend.videoGenerationNoVideo": "Penjanaan video tidak mengembalikan video.",
  "error.backend.videoGenerationInterrupted": "Penjanaan video telah terganggu.",
  "error.backend.grokVideoNoQuota": "Akaun Grok anda tidak boleh membuat video. Jana video dengan kredit sahaja.",
  "error.backend.attachmentNotRegularFile": "Hanya fail biasa boleh dilampirkan: {name}",
  "error.backend.attachmentCopyFailed": "OpenBot tidak dapat menyalin {name}.",
  "error.backend.routineNameRequired": "Nama rutin diperlukan.",
  "error.backend.routineNameTooLong": "Nama rutin terlalu panjang.",
  "error.backend.routineInstructionRequired": "Arahan rutin diperlukan.",
  "error.backend.routineInstructionTooLong": "Arahan rutin terlalu panjang.",
  "error.backend.routineScheduleInvalid": "Jadual rutin tidak sah.",
  "error.backend.routineIntervalTooShort":
    "Selang rutin mestilah sekurang-kurangnya {minutes} minit. Gunakan {minutes} minit atau lebih, atau jadual harian, mingguan atau cron.",
  "error.backend.routineIntervalTooShortFixed":
    "Selang rutin mestilah sekurang-kurangnya {minutes} minit. Gunakan {minutes} minit atau lebih, atau masa tetap.",
  "error.backend.routineCronTooOften": "Jadual tersuai mesti dijalankan tidak lebih kerap daripada setiap {minutes} minit.",
  "error.backend.routineAnchorInvalid": "Penambat selang rutin tidak sah.",
  "error.backend.routineNoOccurrence": "Jadual tiada kejadian dalam tempoh lima tahun akan datang.",
  "error.backend.routineOncePassed": "Masa rutin sekali ini sudah berlalu. Pilih tarikh atau masa yang lebih lewat.",
  "error.backend.routineTimezoneInvalid": "Zon waktu rutin tidak sah.",
  "error.backend.routineCronFields": "Jadual tersuai mesti menggunakan lima medan cron.",
  "error.backend.routineCronValueInvalid": "Nilai cron {field} tidak sah.",
  "error.backend.routineCronFieldEmpty": "Medan cron {field} kosong.",
  "error.backend.routineDeletionBusy": "Pemadaman rutin lain sedang dijalankan untuk ejen ini.",
  "error.backend.routineWaitForAgent": "Tunggu sehingga operasi ejen selesai sebelum menjalankan rutin.",
  "error.backend.routineRunStarting": "Larian rutin ini masih bermula. Cuba lagi selepas gilirannya bermula.",
  "error.backend.routineRunNoSession":
    "OpenBot tidak dapat mengganggu larian rutin aktif kerana sesi penyedianya tidak tersedia.",
  "error.backend.interruptSelf": "Ejen tidak boleh mengganggu dirinya sendiri.",
  "error.backend.interruptOtherWork":
    "Ejen ini sedang mengerjakan tugas yang tidak dimulakan oleh mesej anda. Hanya pengguna atau penghantar tugas itu boleh menghentikannya.",
  "error.backend.interruptSharedWork":
    "Giliran ejen ini mengerjakan mesej anda dan juga mesej daripada pengguna atau ejen lain. Hanya pengguna boleh menghentikannya, dengan Hentikan ejen dalam sembang ejen itu.",
  "error.backend.interruptStarting": "Ejen ini masih memulakan giliran. Cuba lagi selepas giliran bermula.",
  "error.backend.interruptNoSession":
    "OpenBot tidak dapat mengganggu ejen ini kerana sesi penyedianya tidak tersedia.",
  "error.backend.memoryTextRequired": "Teks ingatan diperlukan.",
  "error.backend.memoryTextTooLong": "Teks ingatan terlalu panjang.",
  "error.backend.mcpServerGone": "Pelayan MCP ini tidak lagi wujud.",
  "error.backend.routineFlowLinkGone": "Sambungan ini tidak lagi wujud.",
  "error.backend.routineFlowSameAgent": "Ejen tidak boleh menyerahkan kerja kepada dirinya sendiri.",
  "error.backend.routineFlowIntoOwner":
    "Rutin bermula dengan ejennya sendiri, jadi ejen itu tidak boleh mengambil kerja daripada ejen lain.",
  "error.backend.routineFlowNotOnPath": "Ejen ini belum menjadi sebahagian daripada rutin. Sambungkannya ke rutin dahulu.",
  "error.backend.routineFlowDuplicate": "Ejen-ejen ini sudah disambungkan dalam rutin ini.",
  "error.backend.routineFlowCycle": "Sambungan ini akan membuat gelung.",
  "error.backend.routineFlowLinkLimit": "Satu rutin boleh mempunyai paling banyak {limit} sambungan.",
  "error.backend.agentWaitLimit":
    "Ejen ini sudah mempunyai {count} penantian terbuka. Tutup penantian dengan openbot.close_wait sebelum anda membuka yang lain.",
  "error.backend.agentWaitGone": "Penantian ini tidak terbuka. Ejen menutupnya, atau seseorang membatalkannya.",
  "error.backend.agentWaitNoRequest": "Penantian memerlukan mesej untuk diteruskan. Giliran ini tiada mesej.",
  "error.backend.agentWaitOwnChatOnly":
    "Buka penantian dalam sembang anda sendiri atau dalam bebenang sampingan. Saluran atau perbualan pemesejan tidak boleh menunggu.",
  "error.backend.agentWaitNoteRequired": "Berikan nota ringkas yang menyatakan tujuan penantian itu.",
  "error.backend.agentWaitRoutineGone": "Ejen ini tiada rutin dengan ID ini.",
  "error.backend.agentWaitNoRoutine":
    "Hanya larian salah satu rutin anda membangunkan penantian, dan anda tiada rutin. Cipta satu dengan openbot.create_routine, kemudian buka penantian.",
  "error.backend.markUnreadRemoteUnsupported":
    "Menandakan mesej sebagai belum dibaca hanya tersedia untuk ejen pada komputer ini.",
  "error.backend.messageDeleteUnsupported": "Memadamkan mesej tidak disokong oleh pelayan ini.",
  "error.backend.messageDeleteNotFound": "Mesej ini tiada dalam sembang.",
  "error.backend.messageDeleteBusy": "Mesej ini ialah sebahagian daripada giliran yang sedang berjalan. Padamkannya apabila giliran tamat.",
  "error.backend.messageDeleteForbidden": "Anda hanya boleh memadamkan mesej yang anda hantar.",
  "error.backend.messagePinNotFound": "Mesej untuk disemat tiada dalam sembang ini.",
  "error.backend.messagePinLimit": "Sembang ini mempunyai 50 mesej bersemat. Nyahsemat satu sebelum anda menyemat yang lain.",
  "error.backend.routineFlowHandoffFailed": "Rutin tidak dapat menyerahkan kerja kepada ejen ini.",
  "error.backend.mcpServerLimit": "OpenBot menyimpan sehingga {limit} pelayan MCP.",
  "error.backend.mcpServerNameTaken": "Pelayan MCP bernama {name} sudah wujud.",
  "error.backend.mcpServerInvalid": "OpenBot tidak dapat menyimpan konfigurasi pelayan MCP ini.",
  "error.backend.mcpHeaderNameInvalid":
    "Nama pengepala tidak boleh mengandungi ruang atau simbol seperti : ( ) /. Gunakan nama seperti Authorization, dan letakkan kunci atau token dalam Nilai.",
  "error.backend.mcpServerNoAnswer": "Pelayan tidak menjawab dalam {seconds} saat.",
  "error.backend.mcpSignInNotAccepted": "Pelayan tidak menerima log masuk itu.",
  "error.backend.mcpSignInGrantRefused":
    "Pelayan tidak menerima log masuk tersebut. Log masuk semula. Jika masalah berterusan, pastikan akaun anda berada di tapak atau rantau yang sama dengan aplikasi ini.",
  "error.backend.mcpSignInAccountRefused":
    "Pelayan menolak akaun yang anda gunakan untuk log masuk. Pastikan akaun ini boleh menggunakan perkhidmatan tersebut. Untuk menggunakan akaun lain, log keluar, kemudian log masuk semula.",
  "error.backend.mcpSignInClientRefused":
    "Pelayan log masuk tidak menerima OpenBot apabila ia melengkapkan log masuk. Log masuk semula: OpenBot mendaftar dengan pelayan semula.",
  "error.backend.mcpSignInAppRefused":
    "Pelayan log masuk tidak menerima aplikasi log masuk pelayan ini. Semak ID klien dan rahsia klien aplikasi log masuk, kemudian log masuk semula.",
  "error.backend.mcpCommandNotFound": "Perintah tidak ditemui: {command}",
  "error.backend.mcpProviderLimit":
    "Ejen ini hanya boleh menggunakan bilangan pelayan MCP yang terhad. Untuk menggunakan pelayan ini, matikan pelayan MCP yang tidak diperlukan oleh ejen.",
  "error.backend.mcpRegistrationRefused":
    "Pelayan log masuk belum menerima OpenBot sebagai aplikasi lagi. Akaun anda bukan puncanya. Gunakan cara lain untuk menyambung, seperti pelayan MCP setempat.",
  "error.backend.mcpRegistrationUnavailable":
    "Pelayan log masuk tidak dapat mendaftarkan OpenBot sebagai aplikasi. Akaun anda bukan puncanya. Untuk menyambung, simpan pelayan ini dalam Pasaran, Aplikasi, kemudian tambahkan aplikasi log masuk kepadanya.",
  "error.backend.mcpSignInAppNeeded":
    "Pelayan log masuk tidak dapat mendaftarkan OpenBot sebagai aplikasi. Akaun anda bukan puncanya. Untuk menyambung, buka pelayan ini dalam Pasaran, Aplikasi, klik Uji sambungan, kemudian tambahkan aplikasi log masuk.",
  "error.backend.mcpSignInAbandonedGeneric": "Log masuk telah ditinggalkan.",
  "error.backend.mcpSignInForgotten": "Log masuk MCP telah dilupakan semasa ia berjalan.",
  "error.backend.mcpSignInAbandoned": "Log masuk MCP telah ditinggalkan.",
  "error.backend.mcpSignInNoBrowser": "Log masuk MCP ini tidak dapat membuka pelayar.",
  "error.backend.mcpSignInNotWebPage": "Alamat log masuk bukan halaman web.",
  "error.backend.mcpSignInRequired": "Pelayan ini meminta anda log masuk. Pilih Log masuk untuk meneruskan dalam pelayar anda.",
  "error.backend.mcpSignInOnHost": "Pelayan ini meminta log masuk. Log masuk kepadanya dalam OpenBot pada komputer hos.",
  "error.backend.mcpSignInNeedsHttps":
    "Pelayan ini meminta log masuk, dan OpenBot hanya log masuk melalui https. Tukar URL kepada {url}.",
  "error.backend.mcpSignInOtherAddress":
    "Pelayan ini hanya log masuk di {url}. Tukar URL kepada alamat ini, kemudian log masuk semula.",
  "error.backend.mcpSignInCancelled": "Log masuk telah dibatalkan.",
  "error.backend.mcpSignInTimedOut": "Log masuk tidak diselesaikan dalam pelayar.",
  "error.backend.mcpSignInRefused": "Halaman log masuk menolak akses. Log masuk semula.",
  "error.backend.mcpSignInResponseTimedOut": "Respons log masuk tidak tiba tepat pada masanya.",
  "error.backend.mcpSignInMetadataUnreadable":
    "OpenBot tidak dapat membaca maklumat log masuk pelayan ini. Semak alamat pelayan dan cuba lagi.",
  "error.backend.mcpSignInAnswerUnreadable":
    "Pelayan log masuk menghantar jawapan yang tidak dapat dibaca oleh OpenBot. Jika perkhidmatan memberikan kunci API atau token kepada anda, tambahkannya pada tetapan pelayan ini, kemudian uji sambungan semula.",
  "error.backend.mcpServerExited":
    "Pelayan berhenti sebelum ia menjawab. Jalankan perintah dalam terminal untuk melihat ralatnya.",
  "error.backend.mcpServerExitedWithOutput": "Pelayan berhenti sebelum ia menjawab. Ia menulis: {detail}",
  "error.backend.mcpServerDownloadFailed":
    "Pelayan tidak bermula, kerana muat turunnya gagal. Semak sambungan internet, kemudian cuba lagi.",
  "error.backend.mcpServerFailedToStart": "Pelayan tidak bermula: {reason}",
  "error.backend.mcpServerProgramMissing":
    "OpenBot tidak dapat memulakan pelayan MCP {name}, kerana programnya tidak dipasang pada komputer yang menjalankan OpenBot. Pasang aplikasi yang menyediakan {name} pada komputer itu, atau matikan {name} dalam Pasaran, Aplikasi.",
  "error.backend.mcpServerStartAbandoned":
    "{provider} berhenti menunggu sebelum pelayan bermula, jadi ejennya tidak mendapat alat pelayan ini.",
  "error.backend.mcpServerStoppedDuringCall": "Pelayan MCP berhenti sebelum ia menjawab panggilan ini.",
  "error.backend.mcpToolSchemaRefused":
    "Alatnya {tool} mempunyai format input yang tidak dapat dibaca oleh penyedia ini. Ejen pada penyedia lain masih mendapat pelayan tersebut.",
  "error.backend.mcpServerSignInForProvider":
    "{provider} tidak dapat menggunakan pelayan MCP {name}, kerana pelayan meminta log masuk. Buka {name} dalam Pasaran, Aplikasi, dan pilih Log masuk.",
  "error.backend.mcpServerKeyForProvider":
    "{provider} tidak dapat menggunakan pelayan MCP {name}, kerana pelayan meminta kunci. Buka {name} dalam Pasaran, Aplikasi, pilih Sunting, dan masukkan kunci yang betul di bawah Pengepala.",
  "error.backend.mcpServerFailedForProvider":
    "{provider} tidak dapat memulakan pelayan MCP {name}. Buka {name} dalam Pasaran, Aplikasi, dan pilih Uji sambungan untuk melihat puncanya.",
  "error.backend.mcpServerFailedInProvider":
    "{provider} tidak dapat memulakan pelayan MCP {name}. Alatnya tidak tersedia untuk {provider}. {provider} memulakan pelayan itu sendiri, jadi ujian sambungan dalam OpenBot boleh lulus. Mulakan sembang baharu untuk mencuba lagi.",
  "error.backend.mcpServerTimedOutInProvider":
    "{provider} tidak dapat memulakan pelayan MCP {name}, kerana pelayan tidak menjawab dalam masa yang ditetapkan. Mulakan sembang baharu untuk mencuba lagi.",
  "error.backend.mcpServerUnavailableInProvider":
    "{provider} tidak dapat memulakan pelayan MCP {name}, kerana pelayan tidak tersedia sekarang. Tunggu beberapa minit, kemudian mulakan sembang baharu untuk mencuba lagi.",
  "error.backend.mcpServerUnreachableInProvider":
    "{provider} tidak dapat menghubungi pelayan MCP {name}. Buka {name} dalam Pasaran, Aplikasi, dan pastikan alamatnya betul serta pelayan sedang berjalan. Kemudian mulakan sembang baharu untuk mencuba lagi.",
  "error.backend.githubToolsNotStarted":
    "{provider} tidak dapat mendapatkan alat GitHub, kerana GitHub tidak menjawab. Buka GitHub dalam Pasaran, Aplikasi, dan sambungkannya semula jika ia meminta anda berbuat demikian. Kemudian mulakan sembang baharu untuk mencuba lagi.",
  "error.backend.computerUseNotStarted":
    "{provider} tidak dapat memulakan Kawalan Komputer, jadi ejen tidak boleh menggunakan aplikasi lain sekarang. Mulakan sembang baharu untuk mencuba lagi. Jika ia gagal lagi, mulakan semula OpenBot dan semak persediaan dalam Tetapan, Kawalan Komputer.",
  "error.backend.mcpAppReconnect":
    "{name} pada ChatGPT meminta anda log masuk semula. Sambungkan {name} pada ChatGPT semula, kemudian tanya ejen itu lagi.",
  "error.backend.mcpAppAutoReview":
    "Aplikasi ChatGPT ini tidak berjalan apabila ejen mempunyai Tanya dahulu atau Akses penuh. Aplikasi memerlukan semakan kelulusan automatik Codex, yang belum disokong oleh OpenBot lagi. Anda boleh mencuba Ruang kerja sahaja untuk Akses dalam tetapan ejen, kemudian tanya ejen itu lagi.",
  "error.backend.mcpServerSignInPage":
    "Pelayan MCP {name} meminta anda log masuk pada halaman web. OpenBot tidak membuka halaman ini untuk pelayan, jadi ia menolaknya. Buka {name} dalam Pasaran, Aplikasi, dan log masuk, kemudian tanya ejen itu lagi.",
  "error.backend.mcpServerRequestDeclined":
    "Pelayan MCP {name} meminta sesuatu yang tidak dapat ditunjukkan oleh OpenBot, jadi OpenBot menolaknya.",
  "error.backend.mcpRequestDeclined":
    "Pelayan MCP meminta sesuatu yang tidak dapat ditunjukkan oleh OpenBot, jadi OpenBot menolaknya.",
  "error.backend.mcpOAuthProxyUnavailable":
    "OpenBot tidak dapat memulakan sambungan log masuk setempatnya untuk pelayan ini. Mulakan semula OpenBot, kemudian cuba lagi.",
  "error.backend.mcpOAuthSignInNeeded":
    "Log masuk ke pelayan MCP ini telah tamat. Pengguna mesti log masuk kepadanya semula dalam OpenBot.",
  "error.backend.mcpOAuthRequestRefused":
    "Pelayan MCP menolak permintaan ini, tetapi log masuk kepadanya masih aktif. Mungkin akaun tidak dapat menggunakan alat ini, atau log masuk tidak memberikan semua akses yang diperlukan. Pengguna boleh memeriksa pelan dan akses akaun di perkhidmatan tersebut, atau log masuk ke pelayan semula dalam OpenBot dan membenarkan semua akses yang dimintanya.",
  "error.backend.mcpOAuthScopeNeeded":
    "Pelayan MCP memerlukan lebih banyak akses untuk permintaan ini daripada yang diberikan oleh log masuk. Log masuk dikekalkan untuk alat lain. Pengguna mesti log masuk ke pelayan semula dalam OpenBot dan membenarkan akses yang dimintanya.",
  "error.backend.mcpServerUnreachable": "OpenBot tidak dapat menghubungi pelayan. Semak URL dan rangkaian anda.",
  "error.backend.mcpServerCertificateUntrusted":
    "OpenBot tidak mempercayai sijil keselamatan pelayan ini. Pastikan komputer yang menjalankan OpenBot mempercayainya. Jika anda mempercayainya selepas OpenBot bermula, keluar dari OpenBot pada komputer itu dan bukanya semula.",
  "error.backend.mcpLocalServerOff":
    "Tiada pelayan menjawab di {address} pada komputer ini. Mulakan pelayan, atau hidupkannya dalam aplikasi yang menjalankannya, kemudian cuba lagi.",
  "error.backend.mcpServerBlocked":
    "Komputer ini menyekat sambungan ke pelayan. Semak tembok api atau perisian keselamatan anda, kemudian cuba lagi.",
  "error.backend.mcpServerIncompatible":
    "Sesuatu menjawab di alamat ini, tetapi bukan sebagai pelayan MCP melalui Streamable HTTP. Semak URL, dan kemas kini aplikasi yang menjalankan pelayan.",
  "error.backend.mcpServerKeyNotAccepted": "Pelayan tidak menerima kunci API. Semak kunci, kemudian cuba lagi.",
  "error.backend.mcpRemoteBridge":
    "{reason} Perintah ini menjalankan jambatan mcp-remote. Pilih Streamable HTTP dengan URL {url} sahaja, dan OpenBot akan melog masuk anda.",
  "error.backend.oauthNotHttps": "Titik akhir OAuth {origin} bukan https, jadi kelayakan tidak dihantar.",
  "error.backend.oauthTooManyRedirects": "Titik akhir OAuth mengubah hala terlalu banyak kali.",
  "error.backend.oauthRedirectOrigin":
    "Titik akhir OAuth mengubah hala ke {origin}, jadi kelayakan tidak dimajukan.",
  "error.backend.oauthTimedOut": "Tiada jawapan datang daripada titik akhir OAuth {origin} tepat pada masanya.",
  "error.backend.oauthResponseTooLarge": "Titik akhir OAuth {origin} menghantar respons yang terlalu besar.",
  "error.backend.oauthResponseUnreadable": "Respons titik akhir OAuth {origin} tidak dapat dibaca.",
  "error.backend.mcpOAuthPrivateEndpoint":
    "Titik akhir OAuth {origin} berada pada rangkaian peribadi, tetapi pelayan MCP adalah awam, jadi kelayakan tidak dihantar.",
  "error.backend.sidebarSectionLimit": "Satu pelayan boleh mempunyai sehingga {limit} bahagian bar sisi.",
  "error.backend.sectionNameRequired": "Nama bahagian diperlukan.",
  "error.backend.sectionNameTooLong": "Nama bahagian terlalu panjang.",
  "error.backend.sidebarFolderTooDeep": "Folder hanya boleh sedalam tiga peringkat.",
  "error.backend.sidebarFolderMoveInvalid": "Folder ini tidak boleh dipindahkan ke sana.",
  "error.backend.libraryFolderName": "Nama folder mesti mempunyai 1 hingga {limit} aksara.",
  "error.backend.libraryFolderLimit": "Satu pelayan boleh mempunyai sehingga {limit} folder Pustaka.",
  "error.backend.libraryFolderFileLimit": "Terlalu banyak fail berada dalam folder Pustaka.",
  "error.backend.libraryFolderTooDeep": "Folder Pustaka hanya boleh sedalam {limit} peringkat.",
  "error.backend.libraryFolderGone": "Folder tidak wujud atau sudah dipadamkan.",
  "error.backend.libraryFolderOtherAgent": "Fail hanya boleh dimasukkan ke dalam folder ejennya.",
  "error.backend.libraryFolderMoveInvalid": "Folder ini tidak boleh pergi ke sana.",
  "error.backend.dashboardCardLimit": "Papan Pemuka hanya boleh memuatkan {limit} kad.",
  "error.backend.dashboardCardGone": "Kad tidak wujud atau sudah dibuang.",
  "error.backend.dashboardCardSize": "Kad tidak boleh mempunyai saiz ini.",
  "error.backend.dashboardChart": "Carta pada kad tidak sah.",
  "error.backend.dashboardContent": "Tajuk atau kandungan kad kosong atau terlalu panjang.",
  "error.backend.dashboardRefresh": "Kemas kini automatik memerlukan perintah dan selang dari 10 saat hingga 1 hari.",
  "error.backend.workflowFolderLimit": "Satu pelayan boleh mempunyai sehingga {limit} folder aliran kerja.",
  "error.backend.workflowFolderPlacementLimit": "Terlalu banyak aliran kerja berada dalam folder.",
  "error.backend.sectionNameDuplicate": "Nama bahagian mestilah unik.",
  "error.backend.directMessageRequired": "Tulis mesej dahulu.",
  "error.backend.directMessageTooLong": "Mesej terus boleh mempunyai sehingga {limit} aksara.",
  "error.backend.directMessageSelf": "Anda tidak boleh menghantar mesej terus kepada diri sendiri.",
  "error.backend.readBoundaryUnavailable": "Sempadan bacaan tidak lagi tersedia.",
  "error.backend.sharedFileOutside": "Fail kongsi mestilah di dalam direktori kongsi.",
  "error.backend.sharedPathIsFolder": "Laluan kongsi ialah folder, bukan fail.",
  "error.backend.pathIsFolder":
    "Pautan ini menghala ke folder, bukan fail. Minta ejen memberikan pautan ke fail dalam folder tersebut.",
  "error.backend.sharedPathNotFile": "Laluan kongsi bukan fail.",
  "error.backend.workspaceFileOutside": "Fail ruang kerja mestilah di dalam ruang kerja ejen.",
  "error.backend.workspacePathNotFile": "Laluan ruang kerja bukan fail.",
  "error.backend.workspacePathNotDirectory": "Laluan ruang kerja bukan folder.",
  "error.backend.workspacePathMissing": "Tiada apa-apa wujud di {path} dalam ruang kerja ejen {root}.",
  "error.backend.workspacePathMissingForMember": "Tiada apa-apa wujud di {path} dalam ruang kerja ejen.",
  "error.backend.useChannelTaskControls": "Gunakan kawalan tugas saluran untuk tugasan ini.",
  "error.backend.editFinished": "Suntingan ini sudah selesai.",
  "error.backend.editCancelled": "Suntingan ini telah dibatalkan, jadi mesej mengekalkan teks asalnya.",
  "error.backend.editSaved": "Suntingan ini sudah disimpan.",
  "error.backend.editSavedDifferent":
    "Suntingan ini sudah disimpan dengan kandungan yang berbeza. Perubahan anda tidak disimpan.",
  "error.backend.useChannelTaskControlsWork": "Gunakan kawalan tugas saluran untuk kerja saluran.",
  "error.backend.steerTurnChanged": "Giliran aktif bertukar sebelum mesej ini dapat diarahkan.",
  "error.backend.steerUnsupported": "Penyedia ini tidak dapat mengarahkan giliran yang sedang berjalan. Mesej anda kekal dalam baris gilir.",
  "error.backend.steerRoutineRun":
    "Rutin sedang berjalan sekarang. Mesej anda kekal dalam baris gilir dan bermula selepas rutin.",
  "error.backend.steerQueuedOnly": "Hanya mesej berbaris gilir boleh diarahkan.",
  "error.backend.promptInactive": "Gesaan ini tidak lagi aktif.",
  "error.backend.promptAnswerMismatch": "Jawapan gesaan tidak sepadan dengan soalan aktif.",
  "error.backend.uiBlockAnswerInvalid": "Jawapan ini tidak sesuai dengan blok ejen.",
  "error.backend.uiBlockActionNotAllowed": "Hanya pemilik pelayan atau pentadbir boleh memilih tindakan ini.",
  "error.backend.approvalInactive": "Kelulusan ini tidak lagi aktif.",
  "error.backend.approvalOwnerOnly": "Hanya pemilik pelayan boleh meluluskan tindakan ini.",
  "error.backend.feedbackNeedsPhone":
    "Hanya aplikasi telefon OpenBot boleh menghantar laporan ini, kerana ia menambahkan versi dan log sokongan telefon. Buka sembang ini pada telefon. Jika anda melihat mesej ini di sana, kemas kini aplikasi telefon.",
  "error.backend.takeoverInactive": "Pengambilalihan pelayar ini tidak lagi aktif.",
  "error.backend.authSubmitting": "Penyerahan pengesahan sedang dijalankan.",
  "error.backend.apiKeyListFailed": "OpenBot tidak dapat membaca kunci API yang disimpan.",
  "error.backend.apiKeySaveFailed": "OpenBot tidak dapat menyimpan kunci API. Cuba lagi.",
  "error.backend.apiKeySaving": "Kunci API sedang disimpan.",
  "error.backend.apiKeyAnswerUnreadable":
    "OpenBot tidak dapat membaca kunci API. Masukkan kunci sepanjang 8,000 aksara atau kurang, dan pilih siapa yang boleh menggunakannya.",
  "error.backend.vaultItemSaving": "Item Bilik Kebal sedang disimpan.",
  "error.backend.authRequestInactive": "Permintaan pengesahan selamat ini tidak lagi aktif.",
  "error.backend.secureAuthUnavailable": "Pengesahan selamat tidak tersedia.",
  "error.backend.browserUrlRequired": "URL pelayar diperlukan.",
  "error.backend.browserUrlTooLong": "URL pelayar terlalu panjang.",
  "error.backend.browserTabLimit": "Pelayar boleh mempunyai sehingga {limit} tab terbuka.",
  "error.backend.browserProfileMissing":
    "Profil pelayar ejen ini tidak lagi wujud. Pilih profil lain dalam tetapan ejen.",
  "error.backend.browserProfileNotFound": "Profil pelayar ini tidak lagi wujud.",
  "error.backend.browserProfileNameTaken": "Profil pelayar dengan nama ini sudah wujud.",
  "error.backend.browserSessionInUse": "Satu tab masih menggunakan sesi pelayar ini. Cuba lagi.",
  "error.backend.browserProfileLimit": "Anda boleh mempunyai sehingga {limit} profil pelayar.",
  "error.backend.browserProxyNotFound": "Proksi ini tidak lagi wujud.",
  "error.backend.browserProxyAddressInvalid":
    "Taip alamat proksi seperti socks5://host:1080 atau http://user:password@host:3128.",
  "error.backend.browserProxyLimit": "Anda boleh mempunyai sehingga {limit} proksi.",
  "error.backend.browserProxyTaken": "Proksi dengan alamat ini sudah wujud.",
  "error.backend.browserProxyChanged": "Proksi ini berubah selepas anda membukanya. Lihatnya semula, kemudian cuba lagi.",
  "error.backend.browserProxyUnreachable": "Proksi {name} tidak menjawab, jadi halaman tidak dibuka.",
  "error.backend.browserProxySignInRefused": "Proksi {name} menolak log masuk, jadi halaman tidak dibuka.",
  "error.backend.browserSystemProxyFailed":
    "Proksi dalam tetapan komputer yang menjalankan OpenBot tidak menjawab atau menolak sambungan, jadi halaman tidak dibuka. Semak tetapan proksi komputer itu.",
  "error.backend.browserSystemProxyOrSiteClosed":
    "Tapak atau proksi dalam tetapan komputer yang menjalankan OpenBot menutup sambungan tanpa jawapan, jadi halaman tidak dibuka. Jika tiada tapak yang terbuka, semak tetapan proksi komputer itu.",
  "error.backend.browserProfileProxyOrSiteClosed":
    "Tapak atau proksi bagi profil pelayar ini menutup sambungan tanpa jawapan, jadi halaman tidak dibuka. Jika tiada tapak yang terbuka, semak proksi profil tersebut.",
  "error.backend.browserProxyComputerUnreachable":
    "Komputer yang digunakan oleh profil ini tidak menjawab, jadi halaman tidak dibuka.",
  "error.backend.browserProxyComputerLocalAddress":
    "Komputer yang digunakan oleh profil ini hanya membuka tapak awam. Ia tidak membuka alamat pada rangkaian setempat, jadi halaman tidak dibuka.",
  "error.backend.browserCertificateUntrusted":
    "Sijil keselamatan tapak ini tidak dipercayai, jadi halaman tidak dibuka.",
  "error.backend.browserLowMemory":
    "Pelayan ini kekurangan memori, jadi pelayar tidak dapat membuka tab lain. Tutup satu tab, atau tunggu ejen lain selesai.",
  "error.backend.browserNoMemory":
    "Pelayan ini hampir kehabisan memori, jadi pelayar tidak dapat membuka tab sekarang. Tunggu ejen lain selesai, kemudian cuba lagi.",
  "error.backend.browserOpenFailed": "Tidak dapat membuka {url}: {reason}",
  "error.backend.popupSecureInput":
    "Pop timbul disekat semasa input selamat. Selesaikan atau batalkan input selamat, kemudian cuba semula daripada halaman.",
  "error.backend.popupUnsupportedType":
    "Jenis pop timbul ini tidak disokong. Gunakan pautan biasa atau butang log masuk pada halaman.",
  "error.backend.popupUnsupportedAddress":
    "Pop timbul ini menggunakan alamat yang tidak disokong. Gunakan pilihan log masuk HTTP atau HTTPS pada halaman.",
  "error.backend.popupTabLimit": "Had tab pelayar telah dicapai. Tutup satu tab, kemudian cuba semula daripada halaman.",
  "error.backend.popupLoadFailed": "Pop timbul tidak dapat dimuatkan. Cuba log masuk semula daripada halaman asal.",
  "error.backend.browserTabNotFound": "Tab pelayar tidak ditemui.",
  "error.backend.authActive": "Pengesahan sudah aktif.",
  "error.backend.authWebPageRequired": "Pengesahan selamat memerlukan HTTP atau HTTPS.",
  "error.backend.authDigitsRange": "Kod pengesahan memerlukan 4–12 digit.",
  "error.backend.authExpired": "Permintaan pengesahan telah tamat tempoh.",
  "error.backend.authDigitsRequired": "Masukkan bilangan digit yang diminta.",
  "error.backend.browserViewProtected": "Paparan pelayar dilindungi semasa pengesahan.",
  "error.backend.browserPreviewPageChanged": "Halaman pelayar berubah semasa pratonton. Cuba lagi.",
  "error.backend.browserInputProtected": "Input pelayar dilindungi semasa pengesahan.",
  "error.backend.browserClickMoved":
    "Tiada apa yang diklik. Halaman menggerakkan sasaran apabila penuding menghampiri, dan tekanan terkena {element}. Ambil syot kilat baharu.",
  "error.backend.browserTypingFocusMoved":
    "Halaman mengalihkan fokus daripada sasaran sebelum menaip. Tiada apa yang ditaip. Ambil syot kilat baharu.",
  "error.backend.browserTypingFocusMovedWhileTyping":
    "Halaman mengalihkan fokus sebelum semua teks ditaip. Hanya bahagian pertama teks berada dalam medan. Ambil syot kilat baharu dan semak medan sebelum anda menaip lagi.",
  "error.backend.browserTypingSubmitSkipped":
    "Teks berada dalam medan, tetapi halaman mengalihkan fokus, jadi Enter tidak dihantar. Jangan taip teks itu lagi. Ambil syot kilat baharu.",
  "error.backend.mcpServerHttpCredentials": "Pelayan menjawab {status}. Semak kunci API atau kelayakan lain.",
  "error.backend.mcpServerHttpUrl":
    "Pelayan menjawab {status}. Semak URL. Pautan mungkin salah, tamat tempoh atau dipadamkan.",
  "error.backend.mcpServerTemporaryFailure": "{host} mengalami masalah sekarang. Cuba lagi dalam beberapa minit.",
  "error.backend.mcpServerBearerKey":
    "Pelayan ini menerima kunci API, bukan log masuk. Di bawah Pengepala, tetapkan kunci kepada Authorization dan nilai kepada Bearer, satu ruang, dan kunci API anda.",
  "error.backend.mcpSignInAppUrl": "Aplikasi log masuk memerlukan URL pelayan yang sah.",
  "error.backend.mcpSignInAppClientId": "Masukkan ID klien aplikasi log masuk.",
  "error.backend.mcpSignInAppIssuerChanged":
    "Pelayan log masuk bagi pelayan MCP ini berubah, jadi OpenBot tidak menghantar aplikasi log masuk kepadanya. Jika perubahan itu betul, buang aplikasi log masuk dan tambahkannya semula.",
  "error.backend.mcpSignInAppNoServer": "Simpan pelayan MCP ini sebagai pelayan URL sebelum anda menambahkan aplikasi log masuk.",
  "error.backend.mcpSignInAppUnavailable": "Komputer ini tidak dapat menyimpan aplikasi log masuk.",
  "error.backend.taskMoveRefused": "Hanya mesej yang anda hantar kepada ejen ini seorang diri boleh dijalankan sebagai tugas.",
  "error.backend.taskNotFound": "Tugas ini tidak tersedia.",
  "error.backend.taskClosed": "Tugas ini ditutup. Bukanya semula untuk menghantar mesej.",
  "error.backend.taskStillRunning": "Tugas ini masih berjalan. Tunggu sehingga ia berhenti, kemudian tutupnya.",
  "error.backend.threadNotFound": "Bebenang ini tidak tersedia.",
  "error.backend.threadStillRunning": "Bebenang ini masih berjalan. Hentikannya, kemudian cuba lagi.",
  "error.backend.threadArchived": "Bebenang ini diarkibkan. Pulihkannya untuk menghantar mesej.",
  "error.backend.threadTitleRequired": "Berikan bebenang tajuk ringkas.",
  "error.backend.threadOpenLimitReached":
    "Ejen ini mempunyai {count} bebenang terbuka. Arkibkan satu bebenang, kemudian mulakan atau pulihkan yang lain.",
  "error.backend.threadRemoteUnsupported": "Bebenang hanya tersedia untuk ejen pada komputer ini.",
  "error.backend.branchSourceBusy": "Hentikan giliran semasa sebelum anda mencabangkan sembang ini.",
  "error.backend.branchMessageNotFound": "Anda hanya boleh mencabang daripada jawapan ejen yang telah selesai.",
  "error.backend.branchRemoteUnsupported": "Cabang hanya tersedia untuk ejen pada komputer ini.",
  "error.backend.feedbackWithdrawRemoteUnsupported": "Untuk membuang laporan ini, minta ejen membuangnya.",
  "error.backend.threadMoveRefused": "Hanya mesej yang anda hantar kepada ejen ini seorang diri boleh dijalankan dalam bebenang baharu.",
  "error.backend.taskTitleRequired": "Berikan tugas tajuk ringkas.",
  "error.backend.taskToolInvalid": "Berikan tugas tajuk paling banyak 120 aksara dan ringkasan yang menyatakan perkara untuk dilakukan.",
  "error.backend.taskControlInvalid": "Berikan taskId bagi tugas yang anda mulakan. Mesej juga memerlukan teks.",
  "error.backend.taskOwnChatOnly":
    "Mulakan tugas hanya daripada sembang anda sendiri. Saluran, perbualan pemesejan atau tugas lain tidak boleh memulakannya.",
  "error.backend.taskUnfinishedLimit":
    "Ejen ini sudah mempunyai {count} tugas yang belum selesai. Mulakan tugas lain apabila salah satunya tamat.",
  "error.backend.taskOpenLimitReached":
    "Ejen ini mempunyai {count} tugas terbuka. Tutup satu tugas, kemudian mulakan atau buka yang lain.",
  "error.backend.taskRemoteUnsupported": "Tugas hanya tersedia untuk ejen pada komputer ini.",
  "error.backend.taskMessageFailed": "OpenBot tidak dapat menghantar mesej ke tugas. Cuba lagi nanti.",
  "error.backend.taskStartFailed": "OpenBot tidak dapat memulakan tugas. Lakukan kerja dalam giliran ini sahaja.",
} as const satisfies PartialTranslation<typeof source>;
