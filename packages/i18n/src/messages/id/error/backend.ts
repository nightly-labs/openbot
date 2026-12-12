import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/backend";

export const messages = {
  "error.backend.eventsUnavailable": "Peristiwa tidak tersedia di host ini.",
  "error.backend.databaseIntegrity": "Database OpenBot gagal dalam pemeriksaan integritas.",
  "error.backend.creditsHoldAdminOnly":
    "Hanya pemilik atau admin server ini yang dapat mengizinkan agen menggunakan kredit.",
  "error.backend.creditsHoldShort": "Kredit belum cukup.",
  "error.backend.creditsHoldAgentsOff":
    "Agen di server ini tidak dapat menggunakan kredit. Minta pemilik atau admin server untuk mengaktifkannya.",
  "error.backend.webhookRouteLimit": "Satu host dapat memiliki paling banyak {limit} rutinitas webhook.",
  "error.backend.webhookSettingsInvalid": "Periksa pengaturan webhook, lalu coba lagi.",
  "error.backend.webhookSenderSecretInvalid":
    "Tempel signing rahasia lengkap dari pengirim. Panjangnya 16 hingga 1024 karakter tanpa spasi.",
  "error.backend.webhookRouteUnavailable": "Rute webhook publik belum siap. Periksa koneksi host, lalu coba lagi.",
  "error.backend.webhookTestUnavailable":
    "Host tidak dapat menerima peristiwa uji sekarang. Pastikan host sudah masuk, lalu coba lagi.",
  "error.backend.webhookTestFailed": "Peristiwa uji tidak sampai ke rutinitas. Coba lagi.",
  "error.backend.browserViewRemoteOnly": "Tampilan browser langsung hanya untuk host jarak jauh.",
  "error.backend.browserViewUnsupported": "Host jarak jauh ini tidak mendukung tampilan browser langsung.",
  "error.backend.browserViewLimit": "Terlalu banyak tampilan browser yang terbuka di host ini.",
  "error.backend.browserViewEnded": "Tampilan langsung halaman ini berakhir.",
  "error.backend.browserViewFailed": "Tampilan langsung halaman ini gagal.",
  "error.backend.windowTemporarilyUnavailable": "Jendela OpenBot untuk sementara tidak tersedia.",
  "error.backend.windowUnavailable": "Jendela OpenBot tidak tersedia.",
  "error.backend.sunshineApiHttp": "Sunshine API gagal dengan HTTP {status}.",
  "error.backend.sunshinePortsUnavailable":
    "Tidak dapat mencadangkan rangkaian port Sunshine yang kosong untuk Desktop Jarak Jauh.",
  "error.backend.moonlightPortsUnavailable":
    "Tidak dapat mencadangkan rentang port WebRTC Moonlight yang kosong untuk Desktop Jarak Jauh.",
  "error.backend.iceServerNoPort": "Server ICE Desktop Jarak Jauh tidak mendapatkan port.",
  "error.backend.remoteDesktopStoppedWhileStarting": "Runtime desktop jarak jauh dihentikan saat sedang dimulai.",
  "error.backend.sunshineNotStarted": "Sunshine tidak dimulai pada rangkaian port yang dicadangkan.",
  "error.backend.moonlightNoHost": "Moonlight tidak memiliki host lokal yang dipasangkan.",
  "error.backend.sunshineNoDesktop": "Sunshine tidak memublikasikan aplikasi Desktop.",
  "error.backend.sunshineAmbiguousPairing": "Sunshine mengembalikan permintaan pemasangan lokal yang ambigu.",
  "error.backend.sunshineNoPairingRequest": "Sunshine tidak menerima permintaan pemasangan lokal yang diharapkan.",
  "error.backend.moonlightPairingHttp": "Pemasangan Moonlight gagal dengan HTTP {status}.",
  "error.backend.moonlightRejectedPairing": "Moonlight menolak pemasangan Sunshine.",
  "error.backend.moonlightNoPin": "Moonlight tidak mengembalikan PIN pemasangan.",
  "error.backend.moonlightPairingIncomplete": "Pemasangan Moonlight tidak selesai.",
  "error.backend.moonlightWebNotEmbedded": "Moonlight Web bukan build tersemat OpenBot.",
  "error.backend.moonlightEmptyResponse": "Moonlight mengembalikan respons kosong.",
  "error.backend.remoteDesktopTimeout": "Waktu permintaan desktop jarak jauh habis.",
  "error.backend.moonlightApiHttp": "Moonlight API gagal dengan HTTP {status}.",
  "error.backend.sunshineExited": "Sunshine keluar sebelum HTTPS API-nya di port {port} siap.",
  "error.backend.sunshineNoAnswer": "Sunshine tidak merespons.",
  "error.backend.sunshineTlsUnexpected": "Sunshine mengembalikan sertifikat TLS yang tidak terduga.",
  "error.backend.moonlightWebExited": "Moonlight Web keluar sebelum {url} siap.",
  "error.backend.moonlightWebNotReady": "Moonlight Web tidak siap.",
  "error.backend.channelDeleteUnsupported": "Server ini tidak mendukung penghapusan kanal.",
  "error.backend.browserNavigateUnsupported":
    "Host jarak jauh ini tidak mendukung navigasi bilah alamat di tab yang sudah ada.",
  "error.backend.browserUserControlBusy":
    "Tab browser ini sedang menunggu rahasia. Jawab permintaan rahasia terlebih dahulu.",
  "error.backend.browserTeachBusy": "Orang lain sedang mengontrol tab browser ini. Coba lagi setelah mereka selesai.",
  "error.backend.browserTeachUnavailable": "Tab browser ini tidak memiliki agen yang dapat mempelajari tugas.",
  "error.backend.browserTeachUnsupported": "Host jarak jauh ini tidak mendukung perekaman tugas.",
  "error.backend.browserUserControlUnsupported":
    "Host jarak jauh ini tidak mendukung pengambilalihan kontrol tab browser.",
  "error.backend.browserSignInUnsupported": "Host jarak jauh ini tidak dapat menerima data masuk dari komputer ini.",
  "error.backend.browserSignInOpenFailed": "OpenBot tidak dapat membuka jendela masuk.",
  "error.backend.browserSignInLoadFailed":
    "OpenBot tidak dapat memuat halaman di jendela masuk. Periksa koneksi internet, lalu buka lagi jendela masuk.",
  "error.backend.browserSignInReadFailed": "OpenBot tidak dapat membaca data masuk dari jendela.",
  "error.backend.browserSignInSitePrompt":
    "Situs ini meminta nama pengguna dan kata sandinya sendiri. OpenBot tidak dapat mengirim jenis data masuk tersebut dari komputer ini.",
  "error.backend.browserStopUnsupported": "Host jarak jauh ini tidak dapat menghentikan pemuatan halaman.",
  "error.backend.browserLocationFailed": "Tidak dapat mengatur lokasi untuk halaman.",
  "error.backend.browserPermissionsUnsupported": "Host jarak jauh ini tidak dapat menjawab permintaan lokasi.",
  "error.backend.browserLocationRequired": "Kirim lokasi perangkat untuk mengizinkan permintaan.",
  "error.backend.browserHttpSignInInactive":
    "Situs ini tidak lagi meminta proses masuk. Muat ulang halaman untuk mencoba lagi.",
  "error.backend.browserHttpSignInUnsupported": "Host jarak jauh ini tidak dapat menerima data masuk situs.",
  "error.backend.browserElementNotesUnavailable": "Catatan pada elemen halaman tidak tersedia di tab atau host ini.",
  "error.backend.sharedDataLocalOnly": "Data bersama dikelola di komputer yang menjalankan agen-agen ini.",
  "error.backend.browserUrlProtocol": "Hanya URL browser HTTP(S) yang diizinkan.",
  "error.backend.sunshineNotReady": "Sunshine tidak siap.",
  "error.backend.sunshineNotReadyReason": "Sunshine tidak siap. {reason}",
  "error.backend.channelLeadModelUnavailable": "Model pemimpin kanal tidak tersedia.",
  "error.backend.contextCompactionIneffective":
    "Pemadatan tidak membuat chat ini lebih kecil: setelah dua kali pemadatan, chat masih menggunakan {percent}% jendela konteks model, sehingga OpenBot berhenti memadatkannya. Alat dan instruksi menggunakan sebagian besar jendela. Nonaktifkan server MCP atau Kontrol Komputer yang tidak diperlukan agen ini, atau pilih model dengan jendela yang lebih besar. Lalu mulai chat baru.",
  "error.backend.contextCompactionStopped":
    "Dua pemadatan chat ini gagal berturut-turut, sehingga OpenBot berhenti memadatkannya secara otomatis. Setiap percobaan mengirim seluruh chat ke model dan menggunakan batas paket Anda. Pilih Padatkan sekarang untuk mencoba lagi, atau mulai chat baru.",
  "error.backend.contextCompactionRetrying":
    "Penyedia tidak dapat memadatkan chat ini dan sedang mencoba lagi. Pesan baru di chat ini menunggu hingga pemadatan selesai. Jika tidak segera selesai, OpenBot akan menghentikannya dan mengirim pesan Anda.",
  "error.backend.contextCompactionFailed":
    "Pemadatan chat ini gagal. Chat tidak berubah. Pesan yang menunggu kini dikirim ke agen.",
  "error.backend.contextCompactionTimedOut":
    "Waktu pemadatan chat ini habis, sehingga OpenBot menghentikannya. Chat tidak berubah. Pesan yang menunggu kini dikirim ke agen.",
  "error.backend.providerModelAtCapacity":
    "Kapasitas model sedang penuh. Penyedia akan mencoba lagi dalam beberapa menit. Untuk melanjutkan sekarang, hentikan giliran dan pilih model lain.",
  "error.backend.providerRetrying":
    "Penyedia gagal memproses permintaan ini {attempts} kali dan sedang mencoba lagi. Jika agen tidak melanjutkan, hentikan giliran.",
  "error.backend.providerRetryingLargeContext":
    "Penyedia gagal memproses permintaan ini {attempts} kali dan sedang mencoba lagi. Chat ini menggunakan {percent}% jendela konteks model. Jika agen tidak melanjutkan, hentikan giliran: OpenBot lalu akan memadatkan chat sebelum pesan berikutnya.",
  "error.backend.sharedDataUnavailable": "Data bersama tidak tersedia.",
  "error.backend.shuttingDown": "OpenBot sedang dimatikan.",
  "error.backend.channelUnconfirmedStart":
    "Kanal memiliki awal penugasan yang belum dikonfirmasi. Periksa hasilnya sebelum menghapus kanal.",
  "error.backend.channelNotFound": "Kanal tidak ditemukan.",
  "error.backend.channelMemberUnavailable": "Salah satu anggota kanal tidak tersedia.",
  "error.backend.channelInstructionsTooLong":
    "Persingkat instruksi menjadi 2.000 karakter. Instruksi yang lebih panjang tidak disimpan.",
  "error.backend.channelWaitBeforeNewConversation":
    "Tunggu hingga pekerjaan di kanal ini berhenti, lalu mulai percakapan baru.",
  "error.backend.channelWaitBeforeCompact": "Tunggu hingga pekerjaan di kanal ini berhenti, lalu padatkan.",
  "error.backend.channelWaitBeforeDeleteHistory":
    "Tunggu hingga pekerjaan di kanal ini berhenti, lalu hapus riwayatnya.",
  "error.backend.channelCompactUnavailable":
    "Tidak ada anggota kanal ini yang dapat memadatkan konteksnya sekarang. Anggota harus menjawab di kanal terlebih dahulu, dan penyedianya harus mendukung pemadatan.",
  "error.backend.channelCompactNoSession":
    "Anggota kanal ini belum memiliki percakapan untuk dipadatkan. Padatkan setelah ada anggota yang menjawab di kanal.",
  "error.backend.channelCompactNotSupported":
    "Tidak ada anggota kanal ini yang dapat memadatkan sesuai permintaan. Anggota yang mendukungnya akan memadatkan konteks secara otomatis saat hampir penuh.",
  "error.backend.channelCompactProviderUnavailable":
    "Penyedia anggota kanal sedang tidak berfungsi. Muat ulang penyedia, lalu padatkan kanal lagi.",
  "error.backend.channelArchived": "Pulihkan kanal ini sebelum mengirim pesan atau mengubah tugas.",
  "error.backend.channelArchiveRunning": "Hentikan pekerjaan yang sedang berjalan di kanal ini, lalu hapus kanal.",
  "error.backend.channelReferenceUnavailable": "Pesan kanal yang dirujuk tidak tersedia.",
  "error.backend.channelTaskNotFound": "Tugas kanal tidak ditemukan.",
  "error.backend.channelTaskComplete": "Tugas ini sudah selesai.",
  "error.backend.channelTaskNotStopped": "Hanya tugas yang dihentikan atau gagal yang dapat dibatalkan.",
  "error.backend.channelSelectAgent": "Pilih agen.",
  "error.backend.channelLeadRequired": "Pilih pemimpin kanal yang tersedia atau tetapkan tugas ini ke anggota.",
  "error.backend.channelRoutingTooLong":
    "Permintaan ini melebihi batas konteks perutean. Pilih anggota atau kirim permintaan yang lebih pendek.",
  "error.backend.channelTaskMemberRequired": "Pilih anggota untuk tugas ini.",
  "error.backend.channelTaskStopped": "Dihentikan. Lanjutkan atau tetapkan ulang tugas ini.",
  "error.backend.channelSteerUnconfirmed":
    "Agen tidak mengonfirmasi bahwa pesan baru Anda sudah diterima. Periksa balasan terakhirnya, lalu lanjutkan atau tetapkan ulang tugas ini.",
  "error.backend.channelRoutingUnreadable": "Pemimpin tidak dapat merutekan pesan ini. Tetapkan ulang ke anggota.",
  "error.backend.channelRoutingFailed": "Perutean gagal. Pilih anggota atau coba lagi.",
  "error.backend.channelLeadTimedOut": "Pemimpin kanal tidak merespons tepat waktu. Pilih anggota atau coba lagi.",
  "error.backend.channelLeadFailed": "Pemimpin kanal tidak dapat merutekan pesan ini. Pilih anggota atau coba lagi.",
  "error.backend.channelLeadBusy": "Model pemimpin sedang sibuk. Coba lagi dalam beberapa menit, atau pilih anggota.",
  "error.backend.channelLeadOffline": "Model pemimpin kehilangan koneksi. Coba lagi, atau pilih anggota.",
  "error.backend.channelLeadSignIn": "Sesi masuk penyedia pemimpin kedaluwarsa. Masuk lagi, atau pilih anggota.",
  "error.backend.channelLeadModelGone":
    "Model pemimpin tidak tersedia. Pilih model lain untuk pemimpin, atau pilih anggota.",
  "error.backend.channelLeadRefused":
    "Model pemimpin menolak permintaan ini. Pilih anggota, atau pilih model lain untuk pemimpin.",
  "error.backend.channelLeadNotPermitted":
    "Penyedia pemimpin menolak akses untuk akun ini. Periksa akun, atau pilih anggota.",
  "error.backend.channelLeadBilling":
    "Akun pemimpin tidak memiliki kredit, atau paketnya tidak mencakup model ini. Periksa paket, atau pilih anggota.",
  "error.backend.channelLeadUsageLimit":
    "Model pemimpin telah mencapai batas penggunaan. Pilih anggota, atau pilih model lain untuk pemimpin.",
  "error.backend.channelLeadBlocked":
    "Penyedia pemimpin memblokir permintaan ini. Ubah permintaan, atau pilih anggota.",
  "error.backend.channelLeadNoAnswer": "Model pemimpin tidak memberikan jawaban. Coba lagi, atau pilih anggota.",
  "error.backend.channelLeadProviderError":
    "Penyedia pemimpin mengalami error. Coba lagi dalam beberapa menit, atau pilih anggota.",
  "error.backend.channelLeadStopped": "Model pemimpin berhenti sebelum menjawab. Coba lagi, atau pilih anggota.",
  "error.backend.channelRequestMemberRequired": "Pilih anggota untuk permintaan ini.",
  "error.backend.channelDeliveryNotCreated": "Pengiriman kanal tidak dibuat.",
  "error.backend.channelAssignmentStopped": "Penugasan kanal ini telah dihentikan atau diganti.",
  "error.backend.channelAssigneeUnavailable": "Agen yang ditugaskan tidak tersedia.",
  "error.backend.channelAssigneeRemoved": "Anggota yang ditugaskan telah dikeluarkan.",
  "error.backend.channelAssigneeReassign": "Anggota yang ditugaskan tidak tersedia. Tetapkan ulang tugas ini.",
  "error.backend.channelAssignmentChanged": "Penugasan kanal ini telah berubah.",
  "error.backend.channelMemberRequired": "Pilih anggota kanal ini yang tersedia.",
  "error.backend.memoryEssentialBudget":
    "Memori penting melebihi batas prompt. Atur satu entri agar dicari saat diperlukan, lalu coba lagi.",
  "error.backend.memorySelectionConflict": "Memori berubah. Muat ulang, lalu coba lagi.",
  "error.backend.memorySelectionUserControlled":
    "Pengguna mengontrol pilihan memori ini. Pertahankan pilihan pengguna.",
  "error.backend.memorySearchQuery": "Masukkan satu atau beberapa kata pencarian, hingga 256 karakter.",
  "error.backend.memoryOperationFailed": "Operasi memori gagal. Coba lagi.",
  "error.backend.memoryGone": "Memori ini sudah tidak ada.",
  "error.backend.routineGone": "Rutinitas ini sudah tidak ada.",
  "error.backend.routineCheckScriptInvalid": "Skrip pemeriksaan harus berupa nama file di folder scripts agen.",
  "error.backend.routineRunGone": "Proses rutinitas ini sudah tidak ada.",
  "error.backend.routineRunFailedNoReason":
    "Eksekusi berhenti karena error, tetapi tidak ada alasan yang disertakan. Buka eksekusi untuk melihat apa yang dilakukan agen.",
  "error.backend.turnNotStarted": "Penyedia tidak memulai giliran ini.",
  "error.backend.turnStartUnconfirmed":
    "{provider} tidak mengonfirmasi tepat waktu bahwa pesan ini sudah dimulai. OpenBot tidak mengirimnya lagi, agar pekerjaan tidak berjalan dua kali. OpenBot menunggu hingga 5 menit agar agen mulai.",
  "error.backend.turnStartAbandoned": "Agen tidak memulai pesan ini dalam 5 menit. Kirim lagi pesan.",
  "error.backend.routineResultConnectionOff": "Koneksi pesan ini nonaktif atau sudah dihapus. Pilih tempat lain.",
  "error.backend.routineResultNoDelivery": "Eksekusi ini tidak memiliki jawaban untuk dikirim lagi.",
  "error.backend.channelMemoryLimit": "Satu kanal dapat memiliki hingga {limit} memori.",
  "error.backend.channelRoutineLimit": "Satu kanal dapat memiliki paling banyak {limit} rutinitas.",
  "error.backend.agentRoutineLimit": "Satu agen dapat memiliki paling banyak {limit} rutinitas.",
  "error.backend.agentMemoryLimit": "Satu agen dapat memiliki hingga {limit} memori.",
  "error.backend.agentMemoryLimitReached":
    "Anda memiliki {saved} dari {limit} memori. Untuk mengosongkan tempat, perbarui satu memori berdasarkan memoryId dengan teks gabungan dari dua memori terkait, lalu lupakan yang lainnya, atau lupakan memori yang sudah tidak benar. Lalu coba lagi.",
  "error.backend.agentMemoryLimitExceeded":
    "Anda memiliki {saved} memori, dan batasnya adalah {limit}. Pengguna menetapkan batas di bawah jumlah memori yang tersimpan. Jangan melupakan memori untuk mengosongkan tempat. Beri tahu pengguna bahwa memori ini tidak disimpan.",
  "error.backend.channelHistoryArriving": "Pesan bersama masih sedang diterima. Lanjutkan setelah lengkap.",
  "error.backend.channelHistoryLeadRequired": "Pilih pemimpin kanal untuk menyiapkan riwayat bersama.",
  "error.backend.channelHistoryInvalid": "Ringkasan riwayat tidak valid. Lanjutkan untuk mencoba lagi.",
  "error.backend.channelContextTooLong":
    "Penugasan ini melebihi batas konteks bersama. Kirim permintaan yang lebih pendek atau tetapkan ulang.",
  "error.backend.draftAttachmentLimit": "Simpan paling banyak {limit} lampiran draf.",
  "error.backend.recipientRequired": "Minimal satu penerima wajib diisi.",
  "error.backend.recipientLimit": "Satu pesan dapat memiliki paling banyak {limit} penerima.",
  "error.backend.attachmentDraftGone": "File yang dilampirkan tidak tersedia lagi. Hapus, lalu lampirkan lagi.",
  "error.backend.attachmentInQueueEdit": "Sebuah lampiran merupakan bagian dari pengeditan antrean.",
  "error.backend.messageEmpty": "Pesan tidak boleh kosong.",
  "error.backend.attachLimit": "Lampirkan paling banyak {limit} file.",
  "error.backend.queuedMessageNotFound": "Pesan dalam antrean tidak ditemukan.",
  "error.backend.cancelQueuedOnly": "Hanya pesan dalam antrean yang dapat dibatalkan.",
  "error.backend.messageBeingEdited": "Pesan ini sedang diedit. Simpan atau batalkan pengeditan terlebih dahulu.",
  "error.backend.queuedMessageUnavailable": "Pesan dalam antrean ini tidak tersedia lagi.",
  "error.backend.editedOnOtherDevice": "Pesan ini sedang diedit di perangkat lain.",
  "error.backend.editUnavailable": "Pengeditan ini tidak tersedia lagi.",
  "error.backend.attachmentInOtherEdit": "Sebuah lampiran merupakan bagian dari pengeditan lain.",
  "error.backend.messageBeingSaved": "Pesan ini sedang disimpan. Coba lagi setelah selesai.",
  "error.backend.editQueuedOnly": "Hanya pesan dalam antrean yang dapat diedit.",
  "error.backend.attachmentNotInMessage": "Sebuah lampiran bukan bagian dari pesan dalam antrean.",
  "error.backend.queueOrderStale": "Urutan antrean sudah usang. Muat ulang antrean, lalu coba lagi.",
  "error.backend.fileGone": "File tidak ada atau sudah dihapus.",
  "error.backend.managedAttachmentChanged": "Lampiran terkelola hilang atau telah berubah: {name}",
  "error.backend.mailboxStateCorrupt":
    "Status kotak surat rusak atau berasal dari versi OpenBot yang lebih baru; status tidak akan ditimpa.",
  "error.backend.recipientDeleting": "Penerima sedang dihapus. Coba lagi setelah penghapusan selesai.",
  "error.backend.recipientHidden": "Agen ini disembunyikan. Pulihkan untuk mengirim pesan.",
  "error.backend.agentIdUnknown":
    "Tidak ada agen dengan ID {id}. Dapatkan ID dari openbot.list_agents, lalu coba lagi.",
  "error.backend.agentIdNear":
    "Tidak ada agen dengan ID {id}. Agen {name} memiliki ID {nearId}, yang hampir sama. Jika yang Anda maksud adalah agen tersebut, coba lagi dengan ID-nya.",
  "error.backend.replyReferenceUnknown":
    "replyToMessageId {id} tidak merujuk ke pesan apa pun. Gunakan Message ID dari pesan yang Anda jawab, atau hilangkan replyToMessageId.",
  "error.backend.replyReferenceRequests": "Pesan dari penerima ini pada giliran ini: {ids}.",
  "error.backend.attachBetween": "Lampirkan antara 1 dan {limit} file.",
  "error.backend.attachmentNotFile": "Lampiran bukan file: {path}",
  "error.backend.generatedImageTooLarge": "Gambar yang dibuat melebihi batas 100 MB.",
  "error.backend.generatedVideoTooLarge": "Video yang dibuat melebihi batas 100 MB.",
  "error.backend.videoGenerationFailed": "Pembuatan video gagal.",
  "error.backend.videoGenerationNoVideo": "Pembuatan video tidak menghasilkan video.",
  "error.backend.videoGenerationInterrupted": "Pembuatan video terganggu.",
  "error.backend.grokVideoNoQuota": "Akun Grok Anda tidak dapat membuat video. Buat video dengan kredit saja.",
  "error.backend.attachmentNotRegularFile": "Hanya file biasa yang dapat dilampirkan: {name}",
  "error.backend.attachmentCopyFailed": "OpenBot tidak dapat menyalin {name}.",
  "error.backend.routineNameRequired": "Nama rutinitas wajib diisi.",
  "error.backend.routineNameTooLong": "Nama rutinitas terlalu panjang.",
  "error.backend.routineInstructionRequired": "Instruksi rutinitas wajib diisi.",
  "error.backend.routineInstructionTooLong": "Instruksi rutinitas terlalu panjang.",
  "error.backend.routineScheduleInvalid": "Jadwal rutinitas tidak valid.",
  "error.backend.routineIntervalTooShort":
    "Interval rutinitas minimal {minutes} menit. Gunakan {minutes} menit atau lebih, atau jadwal harian, mingguan, atau cron.",
  "error.backend.routineIntervalTooShortFixed":
    "Interval rutinitas minimal {minutes} menit. Gunakan {minutes} menit atau lebih, atau waktu tetap.",
  "error.backend.routineCronTooOften": "Jadwal kustom tidak boleh berjalan lebih sering dari setiap {minutes} menit.",
  "error.backend.routineAnchorInvalid": "Anchor interval rutinitas tidak valid.",
  "error.backend.routineNoOccurrence": "Jadwal tidak memiliki kejadian dalam lima tahun ke depan.",
  "error.backend.routineOncePassed":
    "Waktu rutinitas sekali jalan ini sudah lewat. Pilih tanggal atau waktu yang lebih lambat.",
  "error.backend.routineTimezoneInvalid": "Zona waktu rutinitas tidak valid.",
  "error.backend.routineCronFields": "Jadwal kustom harus menggunakan lima kolom cron.",
  "error.backend.routineCronValueInvalid": "Nilai cron {field} tidak valid.",
  "error.backend.routineCronFieldEmpty": "Kolom cron {field} kosong.",
  "error.backend.routineDeletionBusy": "Penghapusan rutinitas lain sedang berlangsung untuk agen ini.",
  "error.backend.routineWaitForAgent": "Tunggu hingga operasi agen selesai sebelum menjalankan rutinitas.",
  "error.backend.routineRunStarting": "Eksekusi rutinitas ini masih dimulai. Coba lagi setelah gilirannya dimulai.",
  "error.backend.routineRunNoSession":
    "OpenBot tidak dapat menyela proses rutinitas yang aktif karena sesi penyedianya tidak tersedia.",
  "error.backend.interruptSelf": "Agen tidak dapat menyela dirinya sendiri.",
  "error.backend.interruptOtherWork":
    "Agen ini sedang mengerjakan tugas yang tidak dimulai oleh pesan Anda. Hanya pengguna atau pengirim tugas tersebut yang dapat menghentikannya.",
  "error.backend.interruptSharedWork":
    "Giliran agen ini mengerjakan pesan Anda dan juga pesan dari pengguna atau agen lain. Hanya pengguna yang dapat menghentikannya, dengan Hentikan agen di chat agen tersebut.",
  "error.backend.interruptStarting": "Agen ini masih memulai giliran. Coba lagi setelah giliran dimulai.",
  "error.backend.interruptNoSession": "OpenBot tidak dapat menyela agen ini karena sesi penyedianya tidak tersedia.",
  "error.backend.memoryTextRequired": "Teks memori wajib diisi.",
  "error.backend.memoryTextTooLong": "Teks memori terlalu panjang.",
  "error.backend.mcpServerGone": "Server MCP ini sudah tidak ada.",
  "error.backend.routineFlowLinkGone": "Koneksi ini sudah tidak ada.",
  "error.backend.routineFlowSameAgent": "Agen tidak dapat menyerahkan pekerjaan kepada dirinya sendiri.",
  "error.backend.routineFlowIntoOwner":
    "Rutinitas dimulai dengan agennya sendiri, sehingga agen tersebut tidak dapat menerima pekerjaan dari agen lain.",
  "error.backend.routineFlowNotOnPath":
    "Agen ini belum menjadi bagian dari rutinitas. Hubungkan ke rutinitas terlebih dahulu.",
  "error.backend.routineFlowDuplicate": "Agen-agen ini sudah terhubung dalam rutinitas ini.",
  "error.backend.routineFlowCycle": "Koneksi ini akan membuat perulangan.",
  "error.backend.routineFlowLinkLimit": "Satu rutinitas dapat memiliki paling banyak {limit} koneksi.",
  "error.backend.agentWaitLimit":
    "Agen ini sudah memiliki {count} penantian terbuka. Tutup satu penantian dengan openbot.close_wait sebelum membuka yang lain.",
  "error.backend.agentWaitGone": "Penantian ini tidak terbuka. Agen telah menutupnya, atau seseorang membatalkannya.",
  "error.backend.agentWaitNoRequest": "Penantian memerlukan pesan untuk dilanjutkan. Giliran ini tidak memiliki pesan.",
  "error.backend.agentWaitOwnChatOnly":
    "Buka penantian di chat Anda sendiri atau di utas samping. Kanal atau percakapan pesan tidak dapat menunggu.",
  "error.backend.agentWaitNoteRequired": "Beri catatan singkat yang menjelaskan tujuan penantian.",
  "error.backend.agentWaitRoutineGone": "Agen ini tidak memiliki rutinitas dengan ID ini.",
  "error.backend.agentWaitNoRoutine":
    "Hanya eksekusi dari salah satu rutinitas Anda yang dapat membangunkan penantian, dan Anda tidak memiliki rutinitas. Buat rutinitas dengan openbot.create_routine, lalu buka penantian.",
  "error.backend.markUnreadRemoteUnsupported":
    "Menandai pesan sebagai belum dibaca hanya tersedia untuk agen di komputer ini.",
  "error.backend.messageDeleteUnsupported": "Server ini tidak mendukung penghapusan pesan.",
  "error.backend.messageDeleteNotFound": "Pesan ini tidak ada di chat.",
  "error.backend.messageDeleteBusy":
    "Pesan ini adalah bagian dari giliran yang sedang berjalan. Hapus setelah giliran berakhir.",
  "error.backend.messageDeleteForbidden": "Anda hanya dapat menghapus pesan yang Anda kirim.",
  "error.backend.messagePinNotFound": "Pesan yang akan disematkan tidak ada di chat ini.",
  "error.backend.messagePinLimit":
    "Chat ini memiliki 50 pesan yang disematkan. Lepas sematan salah satunya sebelum menyematkan yang lain.",
  "error.backend.routineFlowHandoffFailed": "Rutinitas tidak dapat meneruskan pekerjaan ke agen ini.",
  "error.backend.mcpServerLimit": "OpenBot menyimpan hingga {limit} server MCP.",
  "error.backend.mcpServerNameTaken": "Server MCP bernama {name} sudah ada.",
  "error.backend.mcpServerInvalid": "OpenBot tidak dapat menyimpan konfigurasi server MCP ini.",
  "error.backend.mcpHeaderNameInvalid":
    "Nama header tidak boleh berisi spasi atau simbol seperti : ( ) /. Gunakan nama seperti Authorization, dan masukkan kunci atau token di Nilai.",
  "error.backend.mcpServerNoAnswer": "Server tidak merespons dalam {seconds} detik.",
  "error.backend.mcpSignInNotAccepted": "Server tidak menerima proses masuk tersebut.",
  "error.backend.mcpSignInGrantRefused":
    "Server tidak menerima proses masuk. Masuk lagi. Jika masalah berlanjut, pastikan akun Anda berada di situs atau wilayah yang sama dengan aplikasi ini.",
  "error.backend.mcpSignInAccountRefused":
    "Server menolak akun yang Anda gunakan untuk masuk. Pastikan akun ini dapat menggunakan layanan tersebut. Untuk menggunakan akun lain, keluar, lalu masuk lagi.",
  "error.backend.mcpSignInClientRefused":
    "Server masuk tidak menerima OpenBot saat menyelesaikan proses masuk. Masuk lagi: OpenBot akan mendaftar ulang ke server.",
  "error.backend.googleSignInNeedsAccount":
    "Masuk ke akun OpenBot Anda terlebih dahulu. OpenBot memerlukannya untuk menyelesaikan proses masuk Google.",
  "error.backend.googleSignInUnavailable": "OpenBot tidak dapat menyelesaikan proses masuk Google. Coba lagi nanti.",
  "error.backend.googleMcpDailyLimit":
    "{service} telah mencapai batas OpenBot hari ini untuk akun Google ini. Layanan akan berfungsi lagi besok.",
  "error.backend.googleMcpLimited": "Google membatasi penggunaan {service} untuk saat ini. Coba lagi nanti.",
  "error.backend.googleAppsLimitReached":
    "{service} berhenti: server ini telah menggunakan batas kredit bulanannya untuk aplikasi Google. Pemilik atau admin dapat mengubah batas di Pengaturan server > Aplikasi Google.",
  "error.backend.googleAppsNoCredits":
    "{service} berhenti: server ini tidak memiliki cukup kredit untuk panggilan aplikasi Google lainnya. Pemilik atau admin dapat membeli kredit di Pengaturan server > Aplikasi Google.",
  "error.backend.googleAppsCreditsUnavailable":
    "OpenBot tidak dapat memperoleh kredit untuk panggilan {service} sekarang. Coba lagi nanti.",
  "error.backend.googleAppsMonthlyLimit":
    "Server ini tidak memiliki sisa panggilan aplikasi Google berbayar bulan ini. Tambahkan kredit, lalu coba lagi.",
  "error.backend.mcpSignInAppRefused":
    "Server masuk tidak menerima aplikasi masuk server ini. Periksa client ID dan client secret aplikasi masuk, lalu masuk lagi.",
  "error.backend.mcpSignInAppSecretMissing":
    "Server masuk memerlukan client secret. Masukkan client secret di aplikasi masuk server ini, lalu masuk lagi.",
  "error.backend.mcpCommandNotFound": "Perintah tidak ditemukan: {command}",
  "error.backend.mcpProviderLimit":
    "Agen ini hanya dapat menggunakan server MCP dalam jumlah terbatas. Untuk menggunakan server ini, nonaktifkan server MCP yang tidak diperlukan agen.",
  "error.backend.mcpRegistrationRefused":
    "Server masuk belum menerima OpenBot sebagai aplikasi. Penyebabnya bukan akun Anda. Gunakan cara lain untuk terhubung, misalnya server MCP lokal.",
  "error.backend.mcpRegistrationUnavailable":
    "Server masuk tidak dapat mendaftarkan OpenBot sebagai aplikasi. Penyebabnya bukan akun Anda. Untuk terhubung, simpan server ini di Marketplace, Aplikasi, lalu tambahkan aplikasi masuk ke server tersebut.",
  "error.backend.mcpSignInAppNeeded":
    "Server masuk tidak dapat mendaftarkan OpenBot sebagai aplikasi. Penyebabnya bukan akun Anda. Untuk terhubung, buka server ini di Marketplace, Aplikasi, klik Uji koneksi, lalu tambahkan aplikasi masuk.",
  "error.backend.mcpSignInAbandonedGeneric": "Proses masuk ditinggalkan.",
  "error.backend.mcpSignInForgotten": "Proses masuk MCP dilupakan saat sedang berjalan.",
  "error.backend.mcpSignInAbandoned": "Proses masuk MCP ditinggalkan.",
  "error.backend.mcpSignInNoBrowser": "Proses masuk MCP ini tidak dapat membuka browser.",
  "error.backend.mcpSignInNotWebPage": "Alamat masuk bukan halaman web.",
  "error.backend.mcpSignInRequired": "Server ini meminta Anda untuk masuk. Pilih Masuk untuk melanjutkan di browser.",
  "error.backend.mcpSignInOnHost":
    "Server ini meminta proses masuk. Masuk ke server ini di OpenBot pada komputer host.",
  "error.backend.mcpSignInNeedsHttps":
    "Server ini meminta proses masuk, dan OpenBot hanya masuk melalui https. Ubah URL menjadi {url}.",
  "error.backend.mcpSignInOtherAddress":
    "Server ini hanya menerima proses masuk di {url}. Ubah URL ke alamat ini, lalu masuk lagi.",
  "error.backend.mcpSignInCancelled": "Proses masuk dibatalkan.",
  "error.backend.mcpSignInTimedOut": "Proses masuk tidak diselesaikan di browser.",
  "error.backend.mcpSignInRefused": "Halaman masuk menolak akses. Masuk lagi.",
  "error.backend.mcpSignInResponseTimedOut": "Respons masuk tidak tiba tepat waktu.",
  "error.backend.mcpSignInMetadataUnreadable":
    "OpenBot tidak dapat membaca informasi masuk server ini. Periksa alamat server, lalu coba lagi.",
  "error.backend.mcpSignInAnswerUnreadable":
    "Server masuk mengirim jawaban yang tidak dapat dibaca OpenBot. Jika layanan memberi Anda kunci API atau token, tambahkan ke pengaturan server ini, lalu uji koneksi lagi.",
  "error.backend.mcpServerExited":
    "Server berhenti sebelum merespons. Jalankan perintah di terminal untuk melihat error-nya.",
  "error.backend.mcpServerExitedWithOutput": "Server berhenti sebelum merespons. Server menulis: {detail}",
  "error.backend.mcpServerDownloadFailed":
    "Server tidak dimulai karena unduhannya gagal. Periksa koneksi internet, lalu coba lagi.",
  "error.backend.mcpServerFailedToStart": "Server tidak dimulai: {reason}",
  "error.backend.mcpServerProgramMissing":
    "OpenBot tidak dapat memulai server MCP {name} karena programnya tidak terinstal di komputer yang menjalankan OpenBot. Instal aplikasi yang menyediakan {name} di komputer tersebut, atau nonaktifkan {name} di Marketplace, Aplikasi.",
  "error.backend.mcpServerToolSchemaUnsupported":
    "{provider} tidak dapat menggunakan server MCP {name} karena alat {tool} miliknya memiliki format input yang tidak didukung {provider}. Agen {provider} bekerja tanpa {name}. Agen dengan penyedia lain tetap dapat menggunakannya.",
  "error.backend.mcpServerToolCheckPending":
    "Agen {provider} tidak menggunakan server MCP {name} di chat ini karena {name} tidak mengirim daftar alat-nya tepat waktu. Chat berikutnya dapat menggunakan {name} setelah OpenBot memeriksa alat-nya.",
  "error.backend.mcpServerStartAbandoned":
    "{provider} berhenti menunggu sebelum server dimulai, sehingga agennya tidak mendapatkan alat dari server ini.",
  "error.backend.mcpServerStoppedDuringCall": "Server MCP berhenti sebelum merespons panggilan ini.",
  "error.backend.mcpToolSchemaRefused":
    "Alat {tool} miliknya memiliki format input yang tidak dapat dibaca penyedia ini. Agen pada penyedia lain tetap mendapatkan server ini.",
  "error.backend.mcpServerSignInForProvider":
    "{provider} tidak dapat menggunakan server MCP {name} karena server meminta proses masuk. Buka {name} di Marketplace, Aplikasi, lalu pilih Masuk.",
  "error.backend.mcpServerKeyForProvider":
    "{provider} tidak dapat menggunakan server MCP {name} karena server meminta kunci. Buka {name} di Marketplace, Aplikasi, pilih Edit, lalu masukkan kunci yang benar di Headers.",
  "error.backend.mcpServerFailedForProvider":
    "{provider} tidak dapat memulai server MCP {name}. Buka {name} di Marketplace, Aplikasi, lalu pilih Uji koneksi untuk melihat penyebabnya.",
  "error.backend.mcpServerFailedInProvider":
    "{provider} tidak dapat memulai server MCP {name}. Alat-nya tidak tersedia untuk {provider}. {provider} memulai server itu sendiri, sehingga uji koneksi di OpenBot bisa saja berhasil. Mulai chat baru untuk mencoba lagi.",
  "error.backend.mcpServerTimedOutInProvider":
    "{provider} tidak dapat memulai server MCP {name} karena server tidak merespons tepat waktu. Mulai chat baru untuk mencoba lagi.",
  "error.backend.mcpServerUnavailableInProvider":
    "{provider} tidak dapat memulai server MCP {name} karena server sedang tidak tersedia. Tunggu beberapa menit, lalu mulai chat baru untuk mencoba lagi.",
  "error.backend.mcpServerUnreachableInProvider":
    "{provider} tidak dapat menjangkau server MCP {name}. Buka {name} di Marketplace, Aplikasi, dan pastikan alamatnya benar dan server sedang berjalan. Lalu mulai chat baru untuk mencoba lagi.",
  "error.backend.githubToolsNotStarted":
    "{provider} tidak dapat memperoleh alat GitHub karena GitHub tidak merespons. Buka GitHub di Marketplace, Aplikasi, dan hubungkan lagi jika diminta. Lalu mulai chat baru untuk mencoba lagi.",
  "error.backend.computerUseNotStarted":
    "{provider} tidak dapat memulai Kontrol Komputer, sehingga agen tidak dapat menggunakan aplikasi lain sekarang. Mulai chat baru untuk mencoba lagi. Jika gagal lagi, mulai ulang OpenBot dan periksa penyiapan di Pengaturan, Kontrol Komputer.",
  "error.backend.mcpAppReconnect":
    "{name} di ChatGPT meminta Anda untuk masuk lagi. Hubungkan ulang {name} di ChatGPT, lalu minta agen lagi.",
  "error.backend.mcpAppAutoReview":
    "Aplikasi ChatGPT ini tidak berjalan saat agen memiliki Tanya dulu atau Akses penuh. Aplikasi ini memerlukan tinjauan persetujuan otomatis Codex, yang belum didukung OpenBot. Anda dapat mencoba Hanya ruang kerja untuk Akses di pengaturan agen, lalu minta agen lagi.",
  "error.backend.mcpServerSignInPage":
    "Server MCP {name} meminta Anda masuk di halaman web. OpenBot tidak membuka halaman ini untuk server, sehingga permintaan ditolak. Buka {name} di Marketplace, Aplikasi, lalu masuk, kemudian minta agen lagi.",
  "error.backend.mcpServerRequestDeclined":
    "Server MCP {name} meminta sesuatu yang tidak dapat ditampilkan OpenBot, sehingga OpenBot menolaknya.",
  "error.backend.mcpRequestDeclined":
    "Server MCP meminta sesuatu yang tidak dapat ditampilkan OpenBot, sehingga OpenBot menolaknya.",
  "error.backend.mcpOAuthProxyUnavailable":
    "OpenBot tidak dapat memulai koneksi masuk lokalnya untuk server ini. Mulai ulang OpenBot, lalu coba lagi.",
  "error.backend.mcpOAuthSignInNeeded":
    "Sesi masuk ke server MCP ini telah berakhir. Pengguna harus masuk lagi ke server ini di OpenBot.",
  "error.backend.mcpOAuthRequestRefused":
    "Server MCP menolak permintaan ini, tetapi sesi masuknya masih aktif. Mungkin akun tidak dapat menggunakan alat ini, atau proses masuk tidak memberikan semua akses yang diperlukan. Pengguna dapat memeriksa paket dan akses akun di layanan tersebut, atau masuk lagi ke server di OpenBot dan mengizinkan semua akses yang diminta.",
  "error.backend.mcpOAuthScopeNeeded":
    "Server MCP memerlukan akses lebih untuk permintaan ini daripada yang diberikan sesi masuk. Sesi masuk tetap dipertahankan untuk alat lainnya. Pengguna harus masuk lagi ke server di OpenBot dan mengizinkan akses yang diminta.",
  "error.backend.mcpServerUnreachable": "OpenBot tidak dapat menjangkau server. Periksa URL dan jaringan Anda.",
  "error.backend.mcpServerCertificateUntrusted":
    "OpenBot tidak memercayai sertifikat keamanan server ini. Pastikan komputer yang menjalankan OpenBot memercayainya. Jika Anda memercayainya setelah OpenBot dimulai, keluar dari OpenBot di komputer tersebut dan buka lagi.",
  "error.backend.mcpLocalServerOff":
    "Tidak ada server yang merespons di {address} pada komputer ini. Mulai server, atau aktifkan di aplikasi yang menjalankannya, lalu coba lagi.",
  "error.backend.mcpServerBlocked":
    "Komputer ini memblokir koneksi ke server. Periksa firewall atau software keamanan Anda, lalu coba lagi.",
  "error.backend.mcpServerIncompatible":
    "Ada yang merespons di alamat ini, tetapi bukan sebagai server MCP melalui Streamable HTTP. Periksa URL, dan perbarui aplikasi yang menjalankan server.",
  "error.backend.mcpServerKeyNotAccepted": "Server tidak menerima kunci API. Periksa kunci, lalu coba lagi.",
  "error.backend.mcpRemoteBridge":
    "{reason} Perintah ini menjalankan bridge mcp-remote. Pilih Streamable HTTP dengan URL {url}, dan OpenBot akan memproses masuk untuk Anda.",
  "error.backend.oauthNotHttps": "Endpoint OAuth {origin} bukan https, sehingga kredensial tidak dikirim.",
  "error.backend.oauthTooManyRedirects": "Endpoint OAuth terlalu sering melakukan pengalihan.",
  "error.backend.oauthRedirectOrigin": "Endpoint OAuth mengalihkan ke {origin}, sehingga kredensial tidak diteruskan.",
  "error.backend.oauthTimedOut": "Tidak ada jawaban dari endpoint OAuth {origin} tepat waktu.",
  "error.backend.oauthResponseTooLarge": "Endpoint OAuth {origin} mengirim respons yang terlalu besar.",
  "error.backend.oauthResponseUnreadable": "Respons endpoint OAuth {origin} tidak dapat dibaca.",
  "error.backend.mcpOAuthPrivateEndpoint":
    "Endpoint OAuth {origin} berada di jaringan pribadi, tetapi server MCP bersifat publik, sehingga kredensial tidak dikirim.",
  "error.backend.sidebarSectionLimit": "Satu server dapat memiliki hingga {limit} bagian sidebar.",
  "error.backend.sectionNameRequired": "Nama bagian wajib diisi.",
  "error.backend.sectionNameTooLong": "Nama bagian terlalu panjang.",
  "error.backend.sidebarFolderTooDeep": "Folder hanya dapat bertingkat hingga tiga level.",
  "error.backend.sidebarFolderMoveInvalid": "Folder ini tidak dapat dipindahkan ke sana.",
  "error.backend.libraryFolderName": "Nama folder harus terdiri dari 1 hingga {limit} karakter.",
  "error.backend.libraryFolderLimit": "Satu server dapat memiliki hingga {limit} folder Pustaka.",
  "error.backend.libraryFolderFileLimit": "Terlalu banyak file di folder Pustaka.",
  "error.backend.libraryFolderTooDeep": "Folder Pustaka hanya dapat bertingkat hingga {limit} level.",
  "error.backend.libraryFolderGone": "Folder tidak ada atau sudah dihapus.",
  "error.backend.libraryFolderOtherAgent": "File hanya dapat dimasukkan ke folder milik agennya.",
  "error.backend.libraryFolderMoveInvalid": "Folder ini tidak dapat dipindahkan ke sana.",
  "error.backend.dashboardCardLimit": "Dasbor hanya dapat memuat {limit} kartu.",
  "error.backend.dashboardCardGone": "Kartu tidak ada atau sudah dihapus.",
  "error.backend.dashboardCardSize": "Kartu tidak dapat memiliki ukuran ini.",
  "error.backend.dashboardChart": "Grafik pada kartu tidak valid.",
  "error.backend.dashboardContent": "Judul atau konten kartu kosong atau terlalu panjang.",
  "error.backend.dashboardRefresh":
    "Pembaruan otomatis memerlukan perintah dan interval antara 10 detik hingga 1 hari.",
  "error.backend.workflowFolderLimit": "Satu server dapat memiliki hingga {limit} folder alur kerja.",
  "error.backend.workflowFolderPlacementLimit": "Terlalu banyak alur kerja di folder.",
  "error.backend.sectionNameDuplicate": "Nama bagian harus unik.",
  "error.backend.directMessageRequired": "Tulis pesan terlebih dahulu.",
  "error.backend.directMessageTooLong": "Pesan langsung dapat berisi hingga {limit} karakter.",
  "error.backend.directMessageSelf": "Anda tidak dapat mengirim pesan langsung ke diri sendiri.",
  "error.backend.readBoundaryUnavailable": "Batas baca tidak tersedia lagi.",
  "error.backend.sharedFileOutside": "File bersama harus berada di dalam direktori bersama.",
  "error.backend.sharedPathIsFolder": "Path bersama adalah folder, bukan file.",
  "error.backend.pathIsFolder":
    "Tautan ini mengarah ke folder, bukan file. Minta agen memberikan tautan ke file di folder tersebut.",
  "error.backend.sharedPathNotFile": "Path bersama bukan file.",
  "error.backend.workspaceFileOutside": "File ruang kerja harus berada di dalam ruang kerja agen.",
  "error.backend.workspacePathNotFile": "Path ruang kerja bukan file.",
  "error.backend.workspacePathNotDirectory": "Path ruang kerja bukan folder.",
  "error.backend.workspacePathMissing": "Tidak ada apa pun di {path} dalam ruang kerja agen {root}.",
  "error.backend.workspacePathMissingForMember": "Tidak ada apa pun di {path} dalam ruang kerja agen.",
  "error.backend.useChannelTaskControls": "Gunakan kontrol tugas kanal untuk penugasan ini.",
  "error.backend.editFinished": "Pengeditan ini sudah selesai.",
  "error.backend.editCancelled": "Pengeditan ini dibatalkan, sehingga pesan tetap menggunakan teks aslinya.",
  "error.backend.editSaved": "Pengeditan ini sudah disimpan.",
  "error.backend.editSavedDifferent":
    "Pengeditan ini sudah disimpan dengan isi yang berbeda. Perubahan Anda tidak disimpan.",
  "error.backend.useChannelTaskControlsWork": "Gunakan kontrol tugas kanal untuk pekerjaan kanal.",
  "error.backend.steerTurnChanged": "Giliran aktif berubah sebelum pesan ini dapat diarahkan.",
  "error.backend.steerUnsupported":
    "Penyedia ini tidak dapat mengarahkan giliran yang sedang berjalan. Pesan Anda tetap di antrean.",
  "error.backend.steerRoutineRun":
    "Rutinitas sedang berjalan. Pesan Anda tetap di antrean dan dimulai setelah rutinitas selesai.",
  "error.backend.steerQueuedOnly": "Hanya pesan dalam antrean yang dapat diarahkan.",
  "error.backend.promptInactive": "Prompt ini tidak aktif lagi.",
  "error.backend.promptAnswerMismatch": "Jawaban prompt tidak cocok dengan pertanyaan yang aktif.",
  "error.backend.uiBlockAnswerInvalid": "Jawaban ini tidak sesuai dengan blok agen.",
  "error.backend.uiBlockActionNotAllowed": "Hanya pemilik server atau admin yang dapat memilih tindakan ini.",
  "error.backend.approvalInactive": "Persetujuan ini tidak aktif lagi.",
  "error.backend.approvalOwnerOnly": "Hanya pemilik server yang dapat menyetujui tindakan ini.",
  "error.backend.feedbackNeedsPhone":
    "Hanya aplikasi ponsel OpenBot yang dapat mengirim laporan ini, karena aplikasi tersebut menambahkan versi ponsel dan log dukungan. Buka chat ini di ponsel. Jika Anda melihat pesan ini di sana, perbarui aplikasi ponsel.",
  "error.backend.takeoverInactive": "Pengambilalihan browser ini tidak aktif lagi.",
  "error.backend.authSubmitting": "Pengiriman autentikasi sedang berlangsung.",
  "error.backend.apiKeyListFailed": "OpenBot tidak dapat membaca kunci API yang tersimpan.",
  "error.backend.apiKeySaveFailed": "OpenBot tidak dapat menyimpan kunci API. Coba lagi.",
  "error.backend.apiKeySaving": "Kunci API sedang disimpan.",
  "error.backend.apiKeyAnswerUnreadable":
    "OpenBot tidak dapat membaca kunci API. Masukkan kunci dengan panjang maksimal 8.000 karakter, lalu pilih siapa yang dapat menggunakannya.",
  "error.backend.vaultItemSaving": "Item Brankas sedang disimpan.",
  "error.backend.authRequestInactive": "Permintaan autentikasi aman ini tidak aktif lagi.",
  "error.backend.secureAuthUnavailable": "Autentikasi aman tidak tersedia.",
  "error.backend.browserUrlRequired": "URL browser wajib diisi.",
  "error.backend.browserUrlTooLong": "URL browser terlalu panjang.",
  "error.backend.browserTabLimit": "Browser dapat memiliki hingga {limit} tab terbuka.",
  "error.backend.browserProfileMissing":
    "Profil browser agen ini sudah tidak ada. Pilih profil lain di pengaturan agen.",
  "error.backend.browserProfileNotFound": "Profil browser ini sudah tidak ada.",
  "error.backend.browserProfileNameTaken": "Profil browser dengan nama ini sudah ada.",
  "error.backend.browserSessionInUse": "Masih ada tab yang menggunakan sesi browser ini. Coba lagi.",
  "error.backend.browserProfileLimit": "Anda dapat memiliki hingga {limit} profil browser.",
  "error.backend.browserProxyNotFound": "Proxy ini sudah tidak ada.",
  "error.backend.browserProxyAddressInvalid":
    "Ketik alamat proxy seperti socks5://host:1080 atau http://user:password@host:3128.",
  "error.backend.browserProxyLimit": "Anda dapat memiliki hingga {limit} proxy.",
  "error.backend.browserProxyTaken": "Proxy dengan alamat ini sudah ada.",
  "error.backend.browserProxyChanged": "Proxy ini berubah setelah Anda membukanya. Periksa lagi, lalu coba lagi.",
  "error.backend.browserProxyUnreachable": "Proxy {name} tidak merespons, sehingga halaman tidak terbuka.",
  "error.backend.browserProxySignInRefused": "Proxy {name} menolak proses masuk, sehingga halaman tidak terbuka.",
  "error.backend.browserSystemProxyFailed":
    "Proxy di pengaturan komputer yang menjalankan OpenBot tidak merespons atau menolak koneksi, sehingga halaman tidak terbuka. Periksa pengaturan proxy komputer tersebut.",
  "error.backend.browserSystemProxyOrSiteClosed":
    "Situs atau proxy di pengaturan komputer yang menjalankan OpenBot menutup koneksi tanpa jawaban, sehingga halaman tidak terbuka. Jika tidak ada situs yang terbuka, periksa pengaturan proxy komputer tersebut.",
  "error.backend.browserProfileProxyOrSiteClosed":
    "Situs atau proxy profil browser ini menutup koneksi tanpa jawaban, sehingga halaman tidak terbuka. Jika tidak ada situs yang terbuka, periksa proxy profil.",
  "error.backend.browserProxyComputerUnreachable":
    "Komputer yang digunakan profil ini tidak merespons, sehingga halaman tidak terbuka.",
  "error.backend.browserProxyMemberComputerOffline":
    "Komputer {name} sedang offline, sehingga halaman tidak terbuka. Buka OpenBot di komputer tersebut. Pemilik atau admin juga dapat mengubah proxy profil browser ini ke Otomatis.",
  "error.backend.browserProxyComputerOffline":
    "Komputer yang digunakan profil ini sedang offline, sehingga halaman tidak terbuka. Buka OpenBot di komputer tersebut. Pemilik atau admin juga dapat mengubah proxy profil browser ini ke Otomatis.",
  "error.backend.browserProxyComputerSiteNotFound":
    "Komputer yang digunakan profil ini tidak dapat menemukan situs ini, sehingga halaman tidak terbuka. Periksa alamatnya. Jika tidak ada situs yang terbuka, periksa koneksi internet komputer tersebut.",
  "error.backend.browserProxyComputerSiteNoAnswer":
    "Situs ini tidak merespons komputer yang digunakan profil ini, sehingga halaman tidak terbuka. Coba lagi nanti. Jika tidak ada situs yang terbuka, periksa koneksi internet komputer tersebut.",
  "error.backend.browserProxyComputerLocalAddress":
    "Komputer yang digunakan profil ini hanya membuka situs publik. Komputer tersebut tidak membuka alamat di jaringan lokal, sehingga halaman tidak terbuka.",
  "error.backend.browserCertificateUntrusted":
    "Sertifikat keamanan situs ini tidak tepercaya, sehingga halaman tidak terbuka.",
  "error.backend.browserLowMemory":
    "Memori server ini hampir habis, sehingga browser tidak dapat membuka tab lain. Tutup satu tab, atau tunggu agen lain selesai.",
  "error.backend.browserNoMemory":
    "Memori server ini hampir habis, sehingga browser tidak dapat membuka tab sekarang. Tunggu agen lain selesai, lalu coba lagi.",
  "error.backend.browserOpenFailed": "Tidak dapat membuka {url}: {reason}",
  "error.backend.popupSecureInput":
    "Popup diblokir selama input aman. Selesaikan atau batalkan input aman, lalu coba lagi dari halaman.",
  "error.backend.popupUnsupportedType":
    "Jenis popup ini tidak didukung. Gunakan tautan biasa atau tombol masuk di halaman.",
  "error.backend.popupUnsupportedAddress":
    "Popup ini menggunakan alamat yang tidak didukung. Gunakan opsi masuk HTTP atau HTTPS di halaman.",
  "error.backend.popupTabLimit": "Batas tab browser tercapai. Tutup satu tab, lalu coba lagi dari halaman.",
  "error.backend.popupLoadFailed": "Popup tidak dapat dimuat. Coba masuk lagi dari halaman asal.",
  "error.backend.browserTabNotFound": "Tab browser tidak ditemukan.",
  "error.backend.authActive": "Autentikasi sudah aktif.",
  "error.backend.authWebPageRequired": "Autentikasi aman memerlukan HTTP atau HTTPS.",
  "error.backend.authDigitsRange": "Kode autentikasi harus terdiri dari 4–12 digit.",
  "error.backend.authExpired": "Permintaan autentikasi kedaluwarsa.",
  "error.backend.authDigitsRequired": "Masukkan jumlah digit yang diminta.",
  "error.backend.browserViewProtected": "Tampilan browser dilindungi selama autentikasi.",
  "error.backend.browserPreviewPageChanged": "Halaman browser berubah selama pratinjau. Coba lagi.",
  "error.backend.browserInputProtected": "Input browser dilindungi selama autentikasi.",
  "error.backend.browserClickMoved":
    "Tidak ada yang diklik. Halaman memindahkan target saat penunjuk mendekat, dan tekanan mengenai {element}. Ambil snapshot baru.",
  "error.backend.browserTypingFocusMoved":
    "Halaman memindahkan fokus dari target sebelum mengetik. Tidak ada yang diketik. Ambil snapshot baru.",
  "error.backend.browserTypingFocusMovedWhileTyping":
    "Halaman memindahkan fokus sebelum semua teks diketik. Hanya bagian awal teks yang ada di kolom. Ambil snapshot baru dan periksa kolom sebelum mengetik lagi.",
  "error.backend.browserTypingSubmitSkipped":
    "Teks sudah ada di kolom, tetapi halaman memindahkan fokus, sehingga Enter tidak dikirim. Jangan ketik teks itu lagi. Ambil snapshot baru.",
  "error.backend.mcpServerHttpCredentials": "Server merespons {status}. Periksa kunci API atau kredensial lainnya.",
  "error.backend.mcpServerHttpUrl":
    "Server merespons {status}. Periksa URL. Tautan mungkin salah, kedaluwarsa, atau sudah dihapus.",
  "error.backend.mcpServerTemporaryFailure": "{host} sedang bermasalah. Coba lagi dalam beberapa menit.",
  "error.backend.mcpServerBlocksNetwork":
    "{host} memblokir koneksi dari jaringan komputer yang menjalankan OpenBot. Masuk lagi tidak akan membantu. Coba lagi nanti, atau gunakan jaringan lain.",
  "error.backend.mcpServerBearerKey":
    "Server ini menggunakan kunci API, bukan proses masuk. Di Headers, isi kunci dengan Authorization dan nilai dengan Bearer, spasi, lalu kunci API Anda.",
  "error.backend.mcpSignInAppUrl": "Aplikasi masuk memerlukan URL server yang valid.",
  "error.backend.mcpSignInAppClientId": "Masukkan client ID aplikasi masuk.",
  "error.backend.mcpSignInAppIssuerChanged":
    "Server masuk untuk server MCP ini berubah, sehingga OpenBot tidak mengirimkan aplikasi masuk ke server tersebut. Jika perubahan ini benar, hapus aplikasi masuk lalu tambahkan lagi.",
  "error.backend.mcpSignInAppNoServer": "Simpan server MCP ini sebagai server URL sebelum menambahkan aplikasi masuk.",
  "error.backend.mcpSignInAppUnavailable": "Komputer ini tidak dapat menyimpan aplikasi masuk.",
  "error.backend.taskMoveRefused":
    "Hanya pesan yang Anda kirim khusus ke agen ini yang dapat dijalankan sebagai tugas.",
  "error.backend.taskNotFound": "Tugas ini tidak tersedia.",
  "error.backend.taskClosed": "Tugas ini sudah ditutup. Buka lagi untuk mengirim pesan.",
  "error.backend.taskStillRunning": "Tugas ini masih berjalan. Tunggu hingga berhenti, lalu tutup.",
  "error.backend.threadNotFound": "Utas ini tidak tersedia.",
  "error.backend.threadStillRunning": "Utas ini masih berjalan. Hentikan, lalu coba lagi.",
  "error.backend.threadArchived": "Utas ini diarsipkan. Pulihkan untuk mengirim pesan.",
  "error.backend.threadTitleRequired": "Beri utas judul singkat.",
  "error.backend.threadOpenLimitReached":
    "Agen ini memiliki {count} utas terbuka. Arsipkan satu utas, lalu mulai atau pulihkan utas lain.",
  "error.backend.threadRemoteUnsupported": "Utas hanya tersedia untuk agen di komputer ini.",
  "error.backend.branchSourceBusy": "Hentikan giliran saat ini sebelum membuat cabang chat ini.",
  "error.backend.branchMessageNotFound": "Anda hanya dapat membuat cabang dari jawaban agen yang sudah selesai.",
  "error.backend.branchRemoteUnsupported": "Cabang hanya tersedia untuk agen di komputer ini.",
  "error.backend.feedbackWithdrawRemoteUnsupported": "Untuk menghapus laporan ini, minta agen menghapusnya.",
  "error.backend.threadMoveRefused":
    "Hanya pesan yang Anda kirim khusus ke agen ini yang dapat dijalankan di utas baru.",
  "error.backend.taskTitleRequired": "Beri tugas judul singkat.",
  "error.backend.taskToolInvalid":
    "Beri tugas judul maksimal 120 karakter dan brief yang menjelaskan apa yang harus dilakukan.",
  "error.backend.taskControlInvalid": "Berikan taskId dari tugas yang Anda mulai. Pesan juga harus berisi teks.",
  "error.backend.taskOwnChatOnly":
    "Mulai tugas hanya dari chat Anda sendiri. Kanal, percakapan pesan, atau tugas lain tidak dapat memulai tugas.",
  "error.backend.taskUnfinishedLimit":
    "Agen ini sudah memiliki {count} tugas yang belum selesai. Mulai tugas lain setelah salah satunya berakhir.",
  "error.backend.taskOpenLimitReached":
    "Agen ini memiliki {count} tugas terbuka. Tutup satu tugas, lalu mulai atau buka tugas lain.",
  "error.backend.taskRemoteUnsupported": "Tugas hanya tersedia untuk agen di komputer ini.",
  "error.backend.taskMessageFailed": "OpenBot tidak dapat mengirim pesan ke tugas. Coba lagi nanti.",
  "error.backend.taskStartFailed": "OpenBot tidak dapat memulai tugas. Kerjakan pekerjaan ini pada giliran ini saja.",
  "error.backend.uiBlockActionRunning": "OpenBot masih memproses ini. Tunggu hingga selesai.",
  "error.backend.gmailDraftChanged":
    "Draf berubah setelah OpenBot menampilkannya, sehingga tidak dikirim. Minta agen menampilkannya lagi.",
  "error.backend.gmailSendFailed": "Gmail tidak mengirim draf: {reason}",
  "error.backend.memorySourceSignedOut":
    "{name} belum masuk untuk agen ini. Minta pengguna untuk masuk lagi di pengaturan Anda.",
  "error.backend.webhookDomainInvalid": "Masukkan nama domain, misalnya hooks.example.com.",
  "error.backend.webhookDomainUnreachable":
    "OpenBot tidak dapat menjangkau https://{domain}. Periksa record DNS dan sertifikat TLS, lalu coba lagi.",
  "error.backend.webhookDomainNotForwarded":
    "{domain} tidak meneruskan permintaan webhook tanpa perubahan ke hooks.openbot.run. Periksa proxy, lalu coba lagi.",
} as const satisfies PartialTranslation<typeof source>;
