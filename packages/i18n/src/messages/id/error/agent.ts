import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/agent";

export const messages = {
  "error.agent.historyUnavailable":
    "Riwayat tidak tersedia untuk permintaan ini. Baca lagi riwayat terbaru, atau gunakan channel_history untuk pekerjaan kanal.",
  "error.agent.historyArgumentsInvalid":
    "Argumen riwayat salah: {detail} Perbaiki argumen, lalu coba lagi. openbot.tool_describe memberikan skemanya.",
  "error.agent.toolRequestInvalid":
    "Argumen penemuan alat tidak valid. Gunakan skema yang dideklarasikan dan nama alat berkualifikasi yang asli.",
  "error.agent.toolCallArgumentsNotObject":
    "Tool tidak dijalankan. Di tool_call, arguments harus berupa objek JSON, bukan teks. Kirim lagi panggilan dengan arguments sebagai objek.",
  "error.agent.toolCallDiscoveryTool":
    "Tool tidak dijalankan. tool_call tidak dapat menjalankan openbot.tool_search atau openbot.tool_describe. Panggil keduanya secara langsung, dengan argumen yang sama.",
  "error.agent.toolCallEnvelopeKeys":
    "Tool tidak dijalankan. tool_call hanya menerima name dan arguments. Masukkan argumen tool ke arguments, sebagai objek, lalu kirim lagi panggilan.",
  "error.agent.toolCallMissingName":
    "Tool tidak dijalankan. tool_call tidak memiliki name. Masukkan nama berkualifikasi yang diberikan tool_search ke name, misalnya openbot.history_read, lalu kirim lagi panggilan.",
  "error.agent.toolCallUnknownTool":
    "Tool tidak dijalankan. tool_call tidak menemukan tool dengan nama ini. Gunakan nama berkualifikasi persis seperti yang diberikan tool_search, misalnya openbot_browser.snapshot.",
  "error.agent.toolCallUnknownToolSuggest":
    "Tool tidak dijalankan. tool_call tidak menemukan tool dengan nama ini. Nama berkualifikasinya mungkin {name}. Jika benar, kirim lagi panggilan dengan nama tersebut.",
  "error.agent.toolCallNullValue":
    "Alat tidak dijalankan. {name} memerlukan objek atau daftar di {paths}, tetapi setiap item daftar ini diterima sebagai null. Kirim lagi panggilan dan berikan setiap item ini sebagai string yang berisi JSON-nya.",
  "error.agent.toolDescribeUnknownNames":
    "tool_describe tidak menemukan tool OpenBot bernama {names}. Tool ini hanya menjelaskan tool OpenBot dan browser yang dicantumkan openbot.tool_search, bukan tool MCP.",
  "error.agent.toolDescribeDiscoveryNames":
    "Panggil {names} secara langsung. tool_describe tidak menjelaskan tool penemuan.",
  "error.agent.routineScheduleArgumentsInvalid":
    "Jadwal rutinitas tidak valid: {detail} Perbaiki jadwal, lalu coba lagi. openbot.tool_describe memberikan skemanya.",
  "error.agent.approvalWhileDeleting": "Tidak dapat memberikan persetujuan saat agen sedang dihapus.",
  "error.agent.accessLocalOnly": "Akses agen hanya dapat diubah di komputer yang menjalankan agen.",
  "error.agent.duplicateCleanupFailed": "Duplikasi agen gagal dan salinan yang tidak lengkap tidak dapat dihapus.",
  "error.agent.commitEffectsFailed": "Transaksi sudah di-commit, tetapi efek yang disimpan gagal.",
  "error.agent.settingsLocalOnly": "Pengaturan agen hanya dapat diubah di komputer yang menjalankan agen.",
  "error.agent.skillsLocalOnly": "Skill hanya dapat diubah di komputer yang menjalankan agen.",
  "error.agent.addLocalOnly": "Agen hanya dapat ditambahkan di komputer yang menjalankannya.",
  "error.agent.joinedServerUpdate": "Agen di server yang diikuti tidak dapat diperbarui dari sini.",
  "error.agent.searchQueryRequired": "Kueri pencarian wajib diisi.",
  "error.agent.searchTimedOut": "Pencarian terlalu lama. Gunakan kata yang lebih spesifik, lalu coba lagi.",
  "error.agent.searchBusy": "Terlalu banyak pencarian yang sedang berjalan. Coba lagi sebentar lagi.",
  "error.agent.messageTooLong": "Pesan terlalu panjang.",
  "error.agent.messageOrAttachmentRequired": "Pesan atau lampiran wajib diisi.",
  "error.agent.promptAnswersTooLong": "Jawaban prompt terlalu panjang.",
  "error.agent.gone": "Agen ini sudah tidak ada.",
  "error.agent.instructionsTooLarge": "File instruksi terlalu besar untuk dibuka di sini. Persingkat di editor teks.",
  "error.agent.instructionsOutside":
    "File instruksi menaut ke lokasi di luar ruang kerja agen, sehingga OpenBot tidak membukanya.",
  "error.agent.instructionsReadFailed": "Tidak dapat membaca file instruksi.",
  "error.agent.instructionsSaveFailed": "Tidak dapat menyimpan file instruksi.",
  "error.agent.profileGenerationBusy": "Pembuatan profil sedang sibuk. Coba lagi sebentar lagi.",
  "error.agent.instructionsChanged":
    "Agen mengubah file instruksi. Perubahan terakhir Anda tidak tersimpan. Buat lagi perubahan tersebut.",
  "error.agent.initialMessageRequired": "Pesan awal wajib diisi.",
  "error.agent.initialMessageTooLong": "Pesan awal terlalu panjang.",
  "error.agent.setupCleanupFailed": "Penyiapan agen gagal dan agen yang tidak lengkap tidak dapat dihapus.",
  "error.agent.modelUnavailable": "Model agen yang dipilih tidak tersedia.",
  "error.agent.modelProviderNotConnected":
    'Model agen yang dipilih "{model}" tidak tersedia: {provider} belum terhubung.',
  "error.agent.modelProviderFailed":
    'Model agen yang dipilih "{model}" tidak tersedia. {provider} mengalami error: {detail}',
  "error.agent.modelProviderFailedCheck":
    'Model agen yang dipilih "{model}" tidak tersedia. Periksa {provider} di Pengaturan server > Penyedia, lalu coba lagi. Error terakhir: {detail}',
  "error.agent.modelProviderSignInRequired":
    'Model agen yang dipilih "{model}" tidak tersedia: {provider} memerlukan proses masuk. Masuk ke {provider}, lalu coba lagi.',
  "error.agent.modelProviderNotInstalled":
    'Model agen yang dipilih "{model}" tidak tersedia: {provider} belum diinstal.',
  "error.agent.modelProviderOutdated": 'Model agen yang dipilih "{model}" tidak tersedia: {provider} perlu diperbarui.',
  "error.agent.modelListEmpty":
    'Model agen yang dipilih "{model}" tidak tersedia: {provider} tidak mencantumkan model apa pun. Error terakhir: {detail}',
  "error.agent.modelListEmptyNoError":
    'Model agen yang dipilih "{model}" tidak tersedia: {provider} tidak mencantumkan model apa pun.',
  "error.agent.modelNotInProviderList":
    'Model agen yang dipilih "{model}" tidak tersedia: {provider} tidak mencantumkannya.',
  "error.agent.modelVariantNotListed":
    'Model agen yang dipilih "{model}" tidak tersedia: {provider} tidak mencantumkannya. Gunakan salah satu nilai yang dicantumkan {provider} untuk model ini: {models}.',
  "error.agent.modelProviderMismatch": "Model yang dipilih bukan milik penyedia tersebut.",
  "error.agent.modelNotListed": 'Model "{model}" tidak tersedia. Model yang tersedia: {models}.',
  "error.agent.providerNotListed":
    "Tidak ada model {provider} yang tersedia saat ini. Panggil list_models untuk melihat model yang tersedia.",
  "error.agent.providerNotReady":
    "{provider} tidak dapat berjalan sekarang: {reason} Pengguna dapat memperbaikinya di {settings}.",
  "error.agent.providerOff": "{provider} dinonaktifkan. Pengguna dapat mengaktifkannya di {settings}.",
  "error.agent.creatorModelNotListed":
    'Model Anda "{model}" saat ini tidak ada di daftar model, sehingga agen baru tidak dapat dimulai dengan model tersebut. Coba lagi dalam beberapa detik, atau atur provider dan model ke model yang ditampilkan list_models.',
  "error.agent.reasoningEffortUnsupported":
    'Model "{model}" tidak mendukung tingkat penalaran "{effort}". Tingkat yang didukung: {efforts}.',
  "error.agent.reasoningEffortNotConfigurable":
    'Model "{model}" tidak memiliki pengaturan tingkat penalaran, sehingga tingkatnya tidak dapat diubah.',
  "error.agent.noStartingModelInSettings":
    "{provider} tidak memiliki model yang tersedia, dan tidak ada penyedia lain yang sudah masuk yang memilikinya. Masuk ke penyedia, atau ubah penyedia default di Pengaturan server → Penyedia.",
  "error.agent.noStartingModel":
    "{provider} tidak memiliki model yang tersedia, dan tidak ada penyedia lain yang sudah masuk yang memilikinya. Masuk ke penyedia, atau ubah penyedia default di Penyedia & izin.",
  "error.agent.waitBeforeProviderChange": "Tunggu giliran aktif dan antrean selesai sebelum mengganti penyedia.",
  "error.agent.waitForTasksBeforeProviderChange":
    "Tugas agen ini sedang berjalan. Tunggu hingga selesai, atau hentikan, sebelum mengganti penyedia.",
  "error.agent.waitBeforeClearContext": "Tunggu giliran aktif dan antrean selesai sebelum memulai chat baru.",
  "error.agent.waitBeforeCompactContext": "Tunggu giliran aktif dan antrean selesai sebelum memadatkan konteks.",
  "error.agent.waitBeforeDeleteHistory": "Tunggu giliran aktif dan antrean selesai sebelum menghapus riwayat.",
  "error.agent.compactContextUnavailable": "Agen ini tidak dapat memadatkan konteksnya sekarang.",
  "error.agent.unknown": "Agen tidak dikenal: {id}",
  "error.agent.onlyUserWidensSettings":
    "Hanya pengguna yang dapat memberi agen Akses penuh atau mengaktifkan Kontrol Komputer. Minta pengguna mengubahnya di pengaturan agen.",
  "error.agent.queuedMessageCreateFailed": "Tidak dapat membuat pesan dalam antrean.",
  "error.agent.messageUnavailable": "Pesan tidak tersedia lagi.",
  "error.agent.hostLimit": "Satu host dapat memiliki hingga {limit} agen.",
  "error.agent.changedWhileDuplicating": "Agen berubah saat sedang diduplikasi. Coba lagi.",
  "error.agent.duplicatedAgentGone": "Agen hasil duplikasi sudah tidak ada.",
  "error.agent.stateCorrupt":
    "Status agen rusak atau berasal dari versi OpenBot yang lebih baru; status tidak akan ditimpa.",
  "error.agent.oldRoleField":
    "Profil agen yang tersimpan menggunakan kolom role lama; perbarui data sebelum memulai OpenBot.",
  "error.agent.duplicateIds": "Status agen berisi ID agen ganda; status tidak akan ditimpa.",
  "error.agent.copyNameFailed": "OpenBot tidak dapat membuat nama salinan agen yang unik.",
  "error.agent.endpointRemoved": "Endpoint yang digunakan agen ini telah dihapus. Pilih model lain untuk agen ini.",
  "error.agent.turnStalled":
    "{provider} berhenti merespons, sehingga OpenBot mengakhiri giliran ini. Kirim lagi pesan, atau pilih model lain.",
  "error.agent.stepStalled":
    'Langkah "{detail}" tidak menunjukkan kemajuan dalam waktu lama, sehingga OpenBot mengakhiri giliran ini. Kirim lagi pesan.',
  "error.agent.promptCancelled": "{provider} membatalkan pesan ini sebelum dimulai. Kirim lagi pesan.",
  "error.agent.toolLoopStopped":
    "{provider} mengulang langkah yang gagal berkali-kali, sehingga OpenBot menghentikan giliran ini. Kirim lagi pesan, atau pilih model lain.",
  "error.agent.repeatedStepStopped":
    "{provider} mengulang langkah yang sama berkali-kali, sehingga OpenBot menghentikan giliran ini. Kirim lagi pesan, atau pilih model lain.",
  "error.agent.answerCutOff":
    "Agen berhenti sebelum menyelesaikan jawabannya, sehingga jawaban tidak lengkap. Kirim lagi pesan.",
  "error.agent.compactionConnectionLost":
    "Koneksi terputus saat agen memadatkan konteksnya, sehingga tugas berhenti. Periksa koneksi internet, lalu kirim pesan untuk melanjutkan.",
  "error.agent.compactionConnectionLostAddress":
    "Koneksi terputus saat agen memadatkan konteksnya, sehingga tugas berhenti. Periksa koneksi internet. Pastikan juga {variable} di bagian Variabel pada pengaturan {provider} adalah alamat API layanan model Anda, yang sering diakhiri dengan /v1. Lalu kirim pesan.",
  "error.agent.compactionLoopStopped":
    "{provider} memadatkan konteks berulang kali, dan setiap kali konteks tetap terlalu penuh untuk dilanjutkan, sehingga OpenBot menghentikan giliran ini. Pilih model dengan jendela konteks yang lebih besar. Jika Anda atau agen mengubah kapan {provider} melakukan pemadatan, batalkan perubahan tersebut.",
  "error.agent.compactionLoopFreshSession":
    "{provider} memadatkan konteks berulang kali, dan setiap kali konteks tetap terlalu penuh untuk dilanjutkan, sehingga OpenBot menghentikan giliran ini. Pesan Anda berikutnya akan memulai sesi {provider} baru di chat ini. Agen mungkin melupakan sebagian detail pekerjaan sebelumnya, jadi ulangi hal yang penting.",
  "error.agent.compactionRepeatStopped":
    "{provider} harus memperpendek chat ini berulang kali dalam satu giliran, karena sebuah file atau hasil alat tidak muat di jendela konteks model. OpenBot menghentikan giliran ini. Minta agen membaca bagian file yang lebih kecil, atau pilih model dengan jendela konteks yang lebih besar.",
  "error.agent.selectedGone": "Agen yang dipilih sudah tidak ada.",
  "error.agent.profileEndpointsChanged": "Endpoint kustom berubah saat pembuatan berlangsung. Coba lagi.",
  "error.agent.profileInvalid": "Penyedia mengembalikan profil yang tidak valid. Coba ubah prompt Anda.",
  "error.agent.profileSectionUnavailable":
    "Bagian yang dibuat tidak tersedia. Coba lagi atau pilih bagian secara manual.",
  "error.agent.profileTimedOut": "Waktu pembuatan profil habis. Coba lagi.",
  "error.agent.profileDisconnected": "Koneksi penyedia terputus saat membuat profil.",
  "error.agent.profileToolUse": "Penyedia mencoba menggunakan alat. Coba ubah prompt Anda.",
  "error.agent.profileFailed": "Penyedia tidak dapat membuat profil. Coba lagi.",
  "error.agent.profileTooLarge": "Profil yang dibuat terlalu besar. Coba prompt yang lebih pendek.",
  "error.agent.profileNotStarted": "Penyedia tidak dapat memulai pembuatan profil.",
  "error.agent.deletionBusy": "Penghapusan agen sedang berlangsung.",
  "error.agent.stopBeforeDelete": "Hentikan agen dan batalkan pesan dalam antreannya sebelum menghapusnya.",
  "error.agent.deleteIncomplete": "Data agen tidak dapat dihapus sepenuhnya. Coba hapus agen lagi.",
  "error.agent.deleteFolderInUse":
    "Pekerjaan agen lain masih menggunakan folder agen ini. Hapus agen ini lagi setelah pekerjaan tersebut selesai, atau setelah Anda memulai ulang OpenBot.",
  "error.agent.deleteFolderLocked":
    "Program lain masih menggunakan folder agen ini, misalnya program yang dimulai oleh agen. Tutup program tersebut atau mulai ulang komputer tempat agen ini berjalan, lalu hapus agen lagi.",
  "error.agent.deleteFolderNoPermission":
    "OpenBot tidak memiliki izin untuk menghapus beberapa file di folder agen ini. Minta administrator komputer tempat agen ini berjalan untuk menghapusnya, lalu hapus agen lagi.",
  "error.agent.deleteWhenFolderFree":
    "Pekerjaan agen lain masih menggunakan folder agen ini. OpenBot akan menghapus agen ini setelah pekerjaan tersebut selesai.",
  "error.agent.duplicationBusy": "Agen ini sedang diduplikasi.",
  "error.agent.waitBeforeDuplicate": "Tunggu agen selesai dan kosongkan antreannya sebelum menduplikasinya.",
  "error.agent.saveOtherAgent": "Simpanan ini milik agen lain.",
  "error.agent.savedGone": "Agen yang tersimpan sudah tidak ada.",
  "error.agent.storedProfileUnreadable":
    'Profil agen yang tersimpan memiliki nilai "{field}" yang tidak dapat dibaca; perbarui data sebelum memulai OpenBot.',
  "error.agent.storedProfileUnreadableId":
    'Profil agen tersimpan {id} memiliki nilai "{field}" yang tidak dapat dibaca; perbarui data sebelum memulai OpenBot.',
  "error.agent.queueEditRejected": "Pengeditan antrean ditolak: {reason}",
  "error.agent.computerUseLocalOnly": "Kontrol Komputer hanya dapat diubah di komputer yang menjalankan agen.",
  "error.agent.automationLocalOnly": "Skrip lokal hanya dapat diizinkan di komputer yang menjalankan agen.",
  "error.agent.newChatLocalOnly": "Hanya komputer yang menjalankan agen yang dapat mengizinkannya memulai chat baru.",
  "error.agent.quickAcknowledgementLocalOnly":
    "Hanya komputer yang menjalankan agen yang dapat mengubah pengaturan ini.",
  "error.agent.sideQuestionBusy": "Terlalu banyak pertanyaan sampingan yang sedang berjalan. Coba lagi sebentar lagi.",
  "error.agent.sideQuestionFailed": "Agen tidak dapat menjawab pertanyaan sampingan. Coba lagi.",
  "error.agent.webSearchSignIn": "Pencarian web memerlukan proses masuk Codex dengan akun ChatGPT.",
  "error.agent.webSearchBusy":
    "Terlalu banyak pencarian dan pertanyaan sampingan yang sedang berjalan. Coba lagi sebentar lagi.",
  "error.agent.webSearchFailed": "Pencarian web tidak selesai. Coba lagi.",
  "error.agent.busyMessageModeLocalOnly":
    "Perilaku pesan saat agen bekerja hanya dapat diatur di komputer yang menjalankan agen.",
  "error.agent.backupModelsLocalOnly": "Model cadangan hanya dapat diatur di komputer yang menjalankan agen.",
  "error.agent.backupModelsAtLimit":
    "Tidak ada model cadangan yang dapat mengambil alih sekarang: masing-masing sudah mencapai batas penggunaan atau gagal beberapa saat lalu. Model dari satu akun dapat berbagi satu batas. Untuk melanjutkan sekarang, tambahkan model cadangan dari penyedia atau akun lain, atau tunggu hingga batas direset.",
  "error.agent.backupModelsWorkspaceOnly":
    "Tidak ada model cadangan yang dapat mengambil alih sekarang: di Windows dan Linux, model cadangan agen ini tidak berfungsi dengan Hanya ruang kerja. Untuk melanjutkan sekarang, ubah Izin ke Akses penuh di pengaturan agen, tambahkan model cadangan dari Claude atau ChatGPT, atau tunggu hingga batas direset.",
  "error.agent.taskLimitLocalOnly": "Batas tugas hanya dapat diatur di komputer yang menjalankan agen.",
  "error.agent.localScriptsOff": "Agen ini tidak mengizinkan skrip lokal.",
  "error.agent.localScriptsRateLimited":
    "Skrip lokal telah mengirim {limit} permintaan pesan atau rutinitas ke agen ini dalam satu jam terakhir. Coba lagi nanti.",
  "error.agent.automationOff": "Agen ini tidak mengizinkan skrip lokal menjalankan rutinitasnya.",
  "error.agent.automationPayloadTooLong": "Payload lebih panjang dari {limit} karakter.",
  "error.agent.automationRateLimited":
    "Skrip lokal telah menjalankan rutinitas agen ini {limit} kali dalam satu jam terakhir. Coba lagi nanti.",
  "error.agent.workspaceOnlyMacOnly":
    "Hanya ruang kerja untuk penyedia ini hanya tersedia di macOS. Pilih Akses penuh di pengaturan agen.",
  "error.agent.lowMemory":
    "Memori server ini hampir habis. Pesan Anda menunggu di antrean dan akan dimulai saat memori tersedia. Paket yang lebih besar memberi server lebih banyak memori.",
  "error.agent.lowMemoryServer":
    "Memori server ini hampir habis. Pesan Anda menunggu di antrean dan akan dimulai saat memori tersedia.",
  "error.agent.workspaceOnlyToolMissing":
    "Hanya ruang kerja memerlukan {tool}, yang tidak ditemukan OpenBot. Instal alat tersebut, atau pilih Akses penuh di pengaturan agen.",
  "error.agent.codexSandboxUnavailable":
    "Hanya ruang kerja memerlukan sandbox Codex, yang tidak dapat dimulai Codex di komputer ini, sehingga perintah agen gagal. Pilih Tanya dulu atau Akses penuh di pengaturan agen.",
  "error.agent.codexSandboxLinkRefused":
    "Hanya ruang kerja tidak dapat menggunakan salah satu folder agen ini, karena path-nya melewati tautan yang dapat diubah oleh agen Hanya ruang kerja. Hapus tautan tersebut, atau pilih Tanya dulu atau Akses penuh di pengaturan agen.",
  "error.agent.claudeSandboxUnavailable":
    "Hanya ruang kerja memerlukan sandbox Claude, yang tidak dapat dimulai Claude di komputer ini: {reason}. Pilih Akses penuh atau penyedia lain di pengaturan agen.",
  "error.agent.claudeNoSandbox":
    "Claude tidak dapat menggunakan sandbox di komputer ini, sehingga Hanya ruang kerja tidak berfungsi untuknya. Pilih Akses penuh atau penyedia lain di pengaturan agen.",
  "error.agent.claudeSandboxBlocked":
    "Hanya ruang kerja memerlukan sandbox Claude, yang tidak dapat dimulai Claude di komputer ini, sehingga perintah agen gagal. Pilih Akses penuh atau penyedia lain di pengaturan agen.",
  "error.agent.screenCaptureOff":
    "Tangkapan layar nonaktif untuk agen ini. Pengguna dapat mengaktifkan Kontrol Komputer di pengaturan agen.",
  "error.agent.screenCaptureUnavailable": "Tangkapan layar tidak tersedia di komputer ini.",
  "error.agent.screenCaptureShared":
    "Tangkapan layar tidak berfungsi di percakapan Slack, Discord, atau Telegram, karena orang lain akan menerima filenya.",
  "error.agent.screenCaptureDeclined": "Pengguna tidak mengizinkan tangkapan layar ini. Tidak ada yang ditangkap.",
  "error.agent.creditMediaDeclined": "Pengguna tidak mengizinkan pembuatan ini. Tidak ada kredit yang digunakan.",
  "error.agent.creditMediaNotSaved": "File sudah dibuat, tetapi OpenBot tidak dapat menyimpannya di chat.",
  "error.agent.mcpServerDeclined": "Pengguna tidak mengizinkan perubahan server MCP ini. Tidak ada yang berubah.",
  "error.agent.mcpToolDeclined": "Pengguna tidak mengizinkan panggilan alat MCP ini. Alat tidak dijalankan.",
  "error.agent.mcpServerNotSaved": "Server MCP tidak merespons, sehingga tidak disimpan. {error}",
  "error.agent.mcpServerKeysMove":
    "Server MCP {name} menyimpan kunci untuk servernya saat ini. Minta pengguna mengubah alamat, perintah, argumen, atau transport-nya di Marketplace, Aplikasi, {name}.",
  "error.agent.mcpServerHeadersNeedHttp":
    "Server MCP {name} menjalankan perintah lokal, sehingga tidak menerima header. Minta pengguna memasukkan kuncinya di Marketplace, Aplikasi, {name}.",
  "error.agent.mcpServerHeadersNeedPerson":
    "Hanya pengguna OpenBot ini, dalam chat dengan Anda, yang dapat memberikan kunci server MCP {name}. Minta pengguna memasukkannya di Marketplace, Aplikasi, {name}.",
  "error.agent.mcpServerBuiltIn":
    "{name} adalah bagian dari OpenBot, sehingga alat MCP tidak dapat menguji, mengaktifkan atau menonaktifkan, atau menghapusnya. Pengguna mengontrolnya di komputer yang menjalankan OpenBot: koneksi GitHub di Marketplace, Aplikasi, GitHub, dan Kontrol Komputer di Pengaturan, Kontrol Komputer.",
  "error.agent.mcpServerUnknown":
    "Tidak ada server MCP bernama {name}. Panggil list_mcp_servers untuk melihat nama-namanya.",
  "error.agent.screenCaptureWindowMissing":
    "Jendela tersebut sedang tidak terbuka. Panggil list_capture_sources untuk mendapatkan ID jendela saat ini.",
  "error.agent.screenCaptureDisplayMissing":
    "Layar tersebut sedang tidak terhubung. Panggil list_capture_sources untuk mendapatkan ID layar saat ini.",
  "error.agent.screenCaptureRegionOutside":
    "Area tidak berada di dalam satu layar. Gunakan titik desktop di dalam batas satu layar dari list_capture_sources.",
  "error.agent.screenCapturePermissionMissing":
    "OpenBot tidak memiliki izin Screen Recording. Minta pengguna membuka System Settings > Privacy & Security > Screen & System Audio Recording, mengaktifkan OpenBot, lalu keluar dan buka OpenBot lagi.",
  "error.agent.screenCaptureListPermission":
    "OpenBot belum memiliki izin Screen Recording, sehingga tidak dapat mencantumkan jendela. Untuk menangkap layar, panggil capture_screen dengan target screen. Pengguna menyetujui tangkapan terlebih dahulu, lalu macOS dapat meminta izin kepada pengguna.",
  "error.agent.screenCaptureEmptyWindows":
    "Windows memberikan gambar kosong. Minta pengguna membuka kunci komputer dan menutup konten yang dilindungi. Kebijakan organisasi juga dapat menghentikan tangkapan layar.",
  "error.agent.screenCaptureFailed": "Tangkapan layar gagal. Coba lagi.",
  "error.agent.terminalNoAgent": "Folder agen ini tidak ada di komputer ini.",
  "error.agent.terminalFailed": "Terminal tidak dapat dimulai.",
  "error.agent.retryUnavailable": "Giliran ini tidak dapat dicoba lagi sekarang.",
  "error.agent.retryModelUnavailable": "Model ini tidak tersedia untuk agen ini sekarang.",
  "error.agent.memorySourceAccount": "Masuk ke aplikasi memori untuk agen ini terlebih dahulu.",
} as const satisfies PartialTranslation<typeof source>;
