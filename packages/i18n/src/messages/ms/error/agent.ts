import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/agent";

export const messages = {
  "error.agent.historyUnavailable":
    "Sejarah tidak tersedia untuk permintaan ini. Baca sejarah terkini semula, atau gunakan channel_history untuk kerja saluran.",
  "error.agent.historyArgumentsInvalid":
    "Argumen sejarah tidak betul: {detail} Betulkan argumen dan cuba lagi. openbot.tool_describe memberikan skema.",
  "error.agent.toolRequestInvalid":
    "Argumen penemuan alat tidak sah. Gunakan skema yang diisytiharkan dan nama alat berkelayakan asal.",
  "error.agent.toolCallArgumentsNotObject":
    "Alat tidak dijalankan. Dalam tool_call, argumen mestilah objek JSON, bukan teks. Hantar panggilan itu semula dengan argumen sebagai objek.",
  "error.agent.toolCallDiscoveryTool":
    "Alat tidak dijalankan. tool_call tidak dapat menjalankan openbot.tool_search atau openbot.tool_describe. Panggil terus dengan argumen yang sama.",
  "error.agent.toolCallEnvelopeKeys":
    "Alat tidak dijalankan. tool_call hanya menerima name dan arguments. Letakkan argumen alat dalam arguments, sebagai objek, dan hantar panggilan itu semula.",
  "error.agent.toolCallMissingName":
    "Alat tidak dijalankan. tool_call tiada nama. Letakkan nama berkelayakan yang diberikan oleh tool_search dalam name, seperti openbot.history_read, dan hantar panggilan itu semula.",
  "error.agent.toolCallUnknownTool":
    "Alat tidak dijalankan. tool_call tidak menemui alat dengan nama ini. Gunakan nama berkelayakan tepat yang diberikan oleh tool_search, seperti openbot_browser.snapshot.",
  "error.agent.toolCallUnknownToolSuggest":
    "Alat tidak dijalankan. tool_call tidak menemui alat dengan nama ini. Nama berkelayakan itu mungkin {name}. Jika ya, hantar panggilan itu semula dengan nama tersebut.",
  "error.agent.toolCallNullValue":
    "Alat tidak dijalankan. {name} memerlukan objek atau senarai pada {paths}, tetapi setiap item senarai ini tiba sebagai null. Hantar panggilan itu semula dan berikan setiap item ini sebagai rentetan yang menyimpan JSON-nya.",
  "error.agent.toolDescribeUnknownNames":
    "tool_describe tidak menemui alat OpenBot bernama {names}. Ia hanya menerangkan alat OpenBot dan pelayar yang disenaraikan oleh openbot.tool_search, bukan alat MCP.",
  "error.agent.toolDescribeDiscoveryNames":
    "Panggil {names} secara terus. tool_describe tidak menerangkan alat penemuan.",
  "error.agent.routineScheduleArgumentsInvalid":
    "Jadual rutin tidak sah: {detail} Betulkan jadual dan cuba lagi. openbot.tool_describe memberikan skema.",
  "error.agent.approvalWhileDeleting": "Tidak dapat memberikan kelulusan semasa ejen sedang dipadamkan.",
  "error.agent.accessLocalOnly": "Akses ejen hanya boleh ditukar pada komputer yang menjalankan ejen.",
  "error.agent.duplicateCleanupFailed": "Penduaan ejen gagal dan salinan yang tidak lengkap tidak dapat dibuang.",
  "error.agent.commitEffectsFailed": "Transaksi telah disahkan, tetapi kesan yang disimpannya gagal.",
  "error.agent.settingsLocalOnly": "Tetapan ejen hanya boleh ditukar pada komputer yang menjalankan ejen.",
  "error.agent.skillsLocalOnly": "Kemahiran hanya boleh ditukar pada komputer yang menjalankan ejen.",
  "error.agent.addLocalOnly": "Ejen hanya boleh ditambahkan pada komputer yang menjalankannya.",
  "error.agent.joinedServerUpdate": "Ejen pada pelayan yang disertai tidak boleh dikemas kini dari sini.",
  "error.agent.searchQueryRequired": "Pertanyaan carian diperlukan.",
  "error.agent.messageTooLong": "Mesej terlalu panjang.",
  "error.agent.messageOrAttachmentRequired": "Mesej atau lampiran diperlukan.",
  "error.agent.promptAnswersTooLong": "Jawapan gesaan terlalu panjang.",
  "error.agent.gone": "Ejen ini tidak lagi wujud.",
  "error.agent.instructionsTooLarge": "Fail arahan terlalu besar untuk dibuka di sini. Pendekkannya dalam editor teks.",
  "error.agent.instructionsOutside":
    "Fail arahan memaut ke tempat di luar ruang kerja ejen, jadi OpenBot tidak membukanya.",
  "error.agent.instructionsReadFailed": "Tidak dapat membaca fail arahan.",
  "error.agent.instructionsSaveFailed": "Tidak dapat menyimpan fail arahan.",
  "error.agent.profileGenerationBusy": "Penjanaan profil sedang sibuk. Cuba lagi sebentar lagi.",
  "error.agent.instructionsChanged":
    "Ejen telah menukar fail arahan. Perubahan terakhir anda tidak disimpan. Buatnya semula.",
  "error.agent.initialMessageRequired": "Mesej awal diperlukan.",
  "error.agent.initialMessageTooLong": "Mesej awal terlalu panjang.",
  "error.agent.setupCleanupFailed": "Persediaan ejen gagal dan ejen yang tidak lengkap tidak dapat dibuang.",
  "error.agent.modelUnavailable": "Model ejen yang dipilih tidak tersedia.",
  "error.agent.modelProviderNotConnected":
    'Model ejen yang dipilih "{model}" tidak tersedia: {provider} tidak disambungkan.',
  "error.agent.modelProviderFailed":
    'Model ejen yang dipilih "{model}" tidak tersedia. {provider} mengalami ralat: {detail}',
  "error.agent.modelProviderFailedCheck":
    'Model ejen yang dipilih "{model}" tidak tersedia. Semak {provider} dalam Tetapan pelayan > Penyedia, kemudian cuba lagi. Ralat terakhir: {detail}',
  "error.agent.modelProviderSignInRequired":
    'Model ejen yang dipilih "{model}" tidak tersedia: {provider} memerlukan log masuk. Log masuk ke {provider}, kemudian cuba lagi.',
  "error.agent.modelProviderNotInstalled":
    'Model ejen yang dipilih "{model}" tidak tersedia: {provider} belum dipasang.',
  "error.agent.modelProviderOutdated": 'Model ejen yang dipilih "{model}" tidak tersedia: {provider} memerlukan kemas kini.',
  "error.agent.modelListEmpty":
    'Model ejen yang dipilih "{model}" tidak tersedia: {provider} tidak menyenaraikan model. Ralat terakhir: {detail}',
  "error.agent.modelListEmptyNoError":
    'Model ejen yang dipilih "{model}" tidak tersedia: {provider} tidak menyenaraikan model.',
  "error.agent.modelNotInProviderList":
    'Model ejen yang dipilih "{model}" tidak tersedia: {provider} tidak menyenaraikannya.',
  "error.agent.modelVariantNotListed":
    'Model ejen yang dipilih "{model}" tidak tersedia: {provider} tidak menyenaraikannya. Gunakan salah satu nilai yang disenaraikan oleh {provider} untuk model ini: {models}.',
  "error.agent.modelProviderMismatch": "Model yang dipilih bukan milik penyedia itu.",
  "error.agent.modelNotListed": 'Model "{model}" tidak tersedia. Model tersedia: {models}.',
  "error.agent.providerNotListed":
    "Tiada model {provider} tersedia sekarang. Panggil list_models untuk melihat model yang tersedia.",
  "error.agent.providerNotReady": "{provider} tidak dapat berjalan sekarang: {reason} Pengguna membetulkannya dalam {settings}.",
  "error.agent.providerOff": "{provider} dimatikan. Pengguna menghidupkannya dalam {settings}.",
  "error.agent.creatorModelNotListed":
    'Model anda "{model}" tiada dalam senarai model sekarang, jadi ejen baharu tidak dapat bermula padanya. Cuba lagi dalam beberapa saat, atau tetapkan penyedia dan model kepada model yang ditunjukkan oleh list_models.',
  "error.agent.reasoningEffortUnsupported":
    'Model "{model}" tidak menyokong usaha penaakulan "{effort}". Usaha disokong: {efforts}.',
  "error.agent.reasoningEffortNotConfigurable":
    'Model "{model}" tiada tetapan usaha penaakulan, jadi anda tidak boleh menukar usahanya.',
  "error.agent.noStartingModelInSettings":
    "{provider} tiada model tersedia, dan tiada penyedia lain yang dilog masuk mempunyainya. Log masuk ke penyedia, atau tukar penyedia lalai dalam Tetapan pelayan → Penyedia.",
  "error.agent.noStartingModel":
    "{provider} tiada model tersedia, dan tiada penyedia lain yang dilog masuk mempunyainya. Log masuk ke penyedia, atau tukar penyedia lalai dalam Penyedia & kebenaran.",
  "error.agent.waitBeforeProviderChange": "Tunggu giliran aktif dan baris gilir selesai sebelum menukar penyedia.",
  "error.agent.waitForTasksBeforeProviderChange":
    "Tugas ejen ini sedang berjalan. Tunggu sehingga selesai, atau hentikannya, sebelum menukar penyedia.",
  "error.agent.waitBeforeClearContext": "Tunggu giliran aktif dan baris gilir selesai sebelum memulakan sembang baharu.",
  "error.agent.waitBeforeCompactContext": "Tunggu giliran aktif dan baris gilir selesai sebelum memadatkan konteks.",
  "error.agent.waitBeforeDeleteHistory": "Tunggu giliran aktif dan baris gilir selesai sebelum memadamkan sejarah.",
  "error.agent.compactContextUnavailable": "Ejen ini tidak dapat memadatkan konteksnya sekarang.",
  "error.agent.unknown": "Ejen tidak dikenali: {id}",
  "error.agent.onlyUserWidensSettings":
    "Hanya pengguna boleh memberikan akses Penuh kepada ejen atau menghidupkan Kawalan Komputer. Minta pengguna menukarnya dalam tetapan ejen.",
  "error.agent.queuedMessageCreateFailed": "Tidak dapat mencipta mesej berbaris gilir.",
  "error.agent.messageUnavailable": "Mesej tidak lagi tersedia.",
  "error.agent.hostLimit": "Satu hos boleh mempunyai sehingga {limit} ejen.",
  "error.agent.changedWhileDuplicating": "Ejen berubah semasa sedang diduakan. Cuba lagi.",
  "error.agent.duplicatedAgentGone": "Ejen yang diduakan tidak lagi wujud.",
  "error.agent.stateCorrupt": "Keadaan ejen rosak atau daripada versi OpenBot yang lebih baharu; enggan menimpanya.",
  "error.agent.oldRoleField": "Profil ejen yang disimpan menggunakan medan peranan lama; kemas kini data sebelum memulakan OpenBot.",
  "error.agent.duplicateIds": "Keadaan ejen mengandungi ID ejen pendua; enggan menimpanya.",
  "error.agent.copyNameFailed": "OpenBot tidak dapat mencipta nama salinan ejen yang unik.",
  "error.agent.endpointRemoved": "Titik akhir yang digunakan oleh ejen ini telah dibuang. Pilih model lain untuknya.",
  "error.agent.turnStalled":
    "{provider} berhenti bertindak balas, jadi OpenBot menamatkan giliran ini. Hantar mesej semula, atau pilih model lain.",
  "error.agent.stepStalled":
    'Langkah "{detail}" tidak menunjukkan kemajuan untuk masa yang lama, jadi OpenBot menamatkan giliran ini. Hantar mesej semula.',
  "error.agent.promptCancelled": "{provider} membatalkan mesej ini sebelum ia bermula. Hantar mesej semula.",
  "error.agent.toolLoopStopped":
    "{provider} mengulangi langkah yang gagal berkali-kali, jadi OpenBot menghentikan giliran ini. Hantar mesej semula, atau pilih model lain.",
  "error.agent.answerCutOff":
    "Ejen berhenti sebelum ia menyiapkan jawapannya, jadi jawapan tidak lengkap. Hantar mesej semula.",
  "error.agent.compactionConnectionLost":
    "Sambungan terhenti semasa ejen memadatkan konteksnya, jadi tugas berhenti. Semak sambungan internet anda, kemudian hantar mesej untuk meneruskan.",
  "error.agent.compactionConnectionLostAddress":
    "Sambungan terhenti semasa ejen memadatkan konteksnya, jadi tugas berhenti. Semak sambungan internet anda. Pastikan juga {variable} di bawah Pemboleh ubah dalam tetapan {provider} ialah alamat API perkhidmatan model anda, yang selalunya berakhir dengan /v1. Kemudian hantar mesej.",
  "error.agent.compactionLoopStopped":
    "{provider} memadatkan konteks berulang kali, dan setiap kali ia kekal terlalu penuh untuk diteruskan, jadi OpenBot menghentikan giliran ini. Matikan pelayan MCP atau kawalan komputer yang tidak diperlukan oleh ejen ini, kemudian hantar mesej. Jika anda atau ejen menukar waktu {provider} memadat, buat asal perubahan itu.",
  "error.agent.compactionRepeatStopped":
    "{provider} terpaksa memendekkan sembang ini berulang kali dalam satu giliran, kerana fail atau hasil alat tidak muat dalam tetingkap konteks model. OpenBot menghentikan giliran ini. Minta ejen membaca bahagian fail yang lebih kecil, atau pilih model dengan tetingkap konteks yang lebih besar.",
  "error.agent.selectedGone": "Ejen yang dipilih tidak lagi wujud.",
  "error.agent.profileEndpointsChanged": "Titik akhir tersuai berubah semasa ini sedang dijana. Cuba lagi.",
  "error.agent.profileInvalid": "Penyedia mengembalikan profil yang tidak sah. Cuba semak semula gesaan anda.",
  "error.agent.profileSectionUnavailable":
    "Bahagian yang dijana tidak tersedia. Cuba lagi atau pilih bahagian secara manual.",
  "error.agent.profileTimedOut": "Penjanaan profil tamat masa. Cuba lagi.",
  "error.agent.profileDisconnected": "Penyedia terputus sambungan semasa menjana profil.",
  "error.agent.profileToolUse": "Penyedia cuba menggunakan alat. Cuba semak semula gesaan anda.",
  "error.agent.profileFailed": "Penyedia tidak dapat menjana profil. Cuba lagi.",
  "error.agent.profileTooLarge": "Profil yang dijana terlalu besar. Cuba gesaan yang lebih pendek.",
  "error.agent.profileNotStarted": "Penyedia tidak dapat memulakan penjanaan profil.",
  "error.agent.deletionBusy": "Pemadaman ejen sedang dijalankan.",
  "error.agent.stopBeforeDelete": "Hentikan ejen dan batalkan mesej berbaris gilirnya sebelum memadamkannya.",
  "error.agent.deleteIncomplete": "Data ejen tidak dapat dibuang sepenuhnya. Cuba padam ejen sekali lagi.",
  "error.agent.deleteFolderInUse":
    "Kerja ejen lain masih menggunakan folder ejen ini. Padam ejen ini semula apabila kerja itu tamat, atau selepas anda memulakan semula OpenBot.",
  "error.agent.deleteFolderLocked":
    "Program lain masih menggunakan folder ejen ini, contohnya program yang dimulakan oleh ejen. Tutup program itu atau mulakan semula komputer tempat ejen ini berjalan, kemudian padam ejen itu semula.",
  "error.agent.deleteFolderNoPermission":
    "OpenBot tiada kebenaran untuk membuang beberapa fail dalam folder ejen ini. Minta pentadbir komputer tempat ejen ini berjalan membuangnya, kemudian padam ejen itu semula.",
  "error.agent.deleteWhenFolderFree":
    "Kerja ejen lain masih menggunakan folder ejen ini. OpenBot memadam ejen ini apabila kerja itu tamat.",
  "error.agent.duplicationBusy": "Ejen ini sedang diduakan.",
  "error.agent.waitBeforeDuplicate": "Tunggu ejen selesai dan kosongkan baris gilirnya sebelum menduakannyanya.",
  "error.agent.saveOtherAgent": "Simpanan ini milik ejen lain.",
  "error.agent.savedGone": "Ejen yang disimpan tidak lagi wujud.",
  "error.agent.storedProfileUnreadable":
    'Profil ejen yang disimpan mempunyai nilai "{field}" yang tidak dapat dibaca; kemas kini data sebelum memulakan OpenBot.',
  "error.agent.storedProfileUnreadableId":
    'Profil ejen yang disimpan {id} mempunyai nilai "{field}" yang tidak dapat dibaca; kemas kini data sebelum memulakan OpenBot.',
  "error.agent.queueEditRejected": "Suntingan baris gilir ditolak: {reason}",
  "error.agent.computerUseLocalOnly": "Kawalan Komputer hanya boleh ditukar pada komputer yang menjalankan ejen.",
  "error.agent.automationLocalOnly": "Skrip setempat hanya boleh dibenarkan pada komputer yang menjalankan ejen.",
  "error.agent.newChatLocalOnly": "Hanya komputer yang menjalankan ejen boleh membenarkannya memulakan sembang baharu.",
  "error.agent.quickAcknowledgementLocalOnly": "Hanya komputer yang menjalankan ejen boleh menukar tetapan ini.",
  "error.agent.sideQuestionBusy": "Terlalu banyak soalan sampingan sedang berjalan. Cuba lagi sebentar lagi.",
  "error.agent.sideQuestionFailed": "Ejen tidak dapat menjawab soalan sampingan. Cuba lagi.",
  "error.agent.webSearchSignIn": "Carian web memerlukan log masuk Codex dengan akaun ChatGPT.",
  "error.agent.webSearchBusy": "Terlalu banyak carian dan soalan sampingan sedang berjalan. Cuba lagi sebentar lagi.",
  "error.agent.webSearchFailed": "Carian web tidak selesai. Cuba lagi.",
  "error.agent.busyMessageModeLocalOnly":
    "Perkara yang dilakukan oleh mesej semasa ejen bekerja hanya boleh ditetapkan pada komputer yang menjalankan ejen.",
  "error.agent.backupModelsLocalOnly": "Model sandaran hanya boleh ditetapkan pada komputer yang menjalankan ejen.",
  "error.agent.backupModelsAtLimit":
    "Tiada model sandaran boleh mengambil alih sekarang: setiap satunya telah mencapai had penggunaannya atau gagal sebentar tadi. Model daripada satu akaun boleh berkongsi satu had. Untuk meneruskan sekarang, tambahkan model sandaran daripada penyedia lain atau akaun lain, atau tunggu tetapan semula.",
  "error.agent.taskLimitLocalOnly": "Had tugas hanya boleh ditetapkan pada komputer yang menjalankan ejen.",
  "error.agent.localScriptsOff": "Ejen ini tidak membenarkan skrip setempat.",
  "error.agent.localScriptsRateLimited":
    "Skrip setempat menghantar {limit} permintaan mesej atau rutin kepada ejen ini dalam sejam yang lalu. Cuba lagi nanti.",
  "error.agent.automationOff": "Ejen ini tidak membenarkan skrip setempat menjalankan rutinnya.",
  "error.agent.automationPayloadTooLong": "Muatan lebih panjang daripada {limit} aksara.",
  "error.agent.automationRateLimited":
    "Skrip setempat menjalankan rutin ejen ini sebanyak {limit} kali dalam sejam yang lalu. Cuba lagi nanti.",
  "error.agent.workspaceOnlyMacOnly":
    "Ruang kerja sahaja tersedia untuk penyedia ini pada macOS sahaja. Pilih Akses penuh dalam tetapan ejen.",
  "error.agent.lowMemory":
    "Pelayan ini kekurangan memori. Mesej anda menunggu dalam baris gilir dan bermula apabila memori kosong. Pelan yang lebih besar memberikan pelayan lebih banyak memori.",
  "error.agent.lowMemoryServer":
    "Pelayan ini kekurangan memori. Mesej anda menunggu dalam baris gilir dan bermula apabila memori kosong.",
  "error.agent.workspaceOnlyToolMissing":
    "Ruang kerja sahaja memerlukan {tool}, yang tidak ditemui oleh OpenBot. Pasangkannya, atau pilih Akses penuh dalam tetapan ejen.",
  "error.agent.codexSandboxUnavailable":
    "Ruang kerja sahaja memerlukan kotak pasir Codex, yang tidak dapat dimulakan oleh Codex pada komputer ini, jadi perintah ejen gagal. Pilih Tanya dahulu atau Akses penuh dalam tetapan ejen.",
  "error.agent.codexSandboxLinkRefused":
    "Ruang kerja sahaja tidak dapat menggunakan salah satu folder ejen ini, kerana laluannya melalui pautan yang boleh diubah oleh ejen Ruang kerja sahaja. Buang pautan itu, atau pilih Tanya dahulu atau Akses penuh dalam tetapan ejen.",
  "error.agent.claudeSandboxUnavailable":
    "Ruang kerja sahaja memerlukan kotak pasir Claude, yang tidak dapat dimulakan oleh Claude pada komputer ini: {reason}. Pilih Akses penuh atau penyedia lain dalam tetapan ejen.",
  "error.agent.claudeNoSandbox":
    "Claude tidak dapat menggunakan kotak pasir pada komputer ini, jadi Ruang kerja sahaja tidak berfungsi untuknya. Pilih Akses penuh atau penyedia lain dalam tetapan ejen.",
  "error.agent.claudeSandboxBlocked":
    "Ruang kerja sahaja memerlukan kotak pasir Claude, yang tidak dapat dimulakan oleh Claude pada komputer ini, jadi perintah ejen gagal. Pilih Akses penuh atau penyedia lain dalam tetapan ejen.",
  "error.agent.screenCaptureOff":
    "Tangkapan skrin dimatikan untuk ejen ini. Pengguna boleh menghidupkan Kawalan Komputer dalam tetapan ejen.",
  "error.agent.screenCaptureUnavailable": "Tangkapan skrin tidak tersedia pada komputer ini.",
  "error.agent.screenCaptureShared":
    "Tangkapan skrin tidak berfungsi dalam perbualan Slack, Discord atau Telegram, kerana orang lain menerima failnya.",
  "error.agent.screenCaptureDeclined": "Pengguna tidak membenarkan tangkapan skrin ini. Tiada apa yang dirakam.",
  "error.agent.creditMediaDeclined": "Pengguna tidak membenarkan penjanaan ini. Tiada kredit dibelanjakan.",
  "error.agent.creditMediaNotSaved": "Fail telah dibuat, tetapi OpenBot tidak dapat menyimpannya dalam sembang.",
  "error.agent.mcpServerDeclined": "Pengguna tidak membenarkan perubahan pelayan MCP ini. Tiada apa yang berubah.",
  "error.agent.mcpToolDeclined": "Pengguna tidak membenarkan panggilan alat MCP ini. Alat tidak dijalankan.",
  "error.agent.mcpServerNotSaved": "Pelayan MCP tidak menjawab, jadi ia tidak disimpan. {error}",
  "error.agent.mcpServerKeysMove":
    "Pelayan MCP {name} menyimpan kunci untuk pelayan semasanya. Minta pengguna menukar alamat, perintah, argumen atau pengangkutannya dalam Pasaran, Aplikasi, {name}.",
  "error.agent.mcpServerHeadersNeedHttp":
    "Pelayan MCP {name} menjalankan perintah setempat, jadi ia tidak menerima pengepala. Minta pengguna memasukkan kuncinya dalam Pasaran, Aplikasi, {name}.",
  "error.agent.mcpServerHeadersNeedPerson":
    "Hanya pengguna OpenBot ini, dalam sembang dengan anda, boleh memberikan kunci pelayan MCP {name}. Minta pengguna memasukkannya dalam Pasaran, Aplikasi, {name}.",
  "error.agent.mcpServerBuiltIn":
    "{name} ialah sebahagian daripada OpenBot, jadi alat MCP tidak dapat menguji, menghidupkan atau mematikan, atau membuangnya. Pengguna mengawalnya pada komputer yang menjalankan OpenBot: sambungan GitHub dalam Pasaran, Aplikasi, GitHub, dan Kawalan Komputer dalam Tetapan, Kawalan Komputer.",
  "error.agent.mcpServerUnknown": "Tiada pelayan MCP bernama {name}. Panggil list_mcp_servers untuk mendapatkan nama.",
  "error.agent.screenCaptureWindowMissing":
    "Tetingkap itu tidak terbuka sekarang. Panggil list_capture_sources untuk mendapatkan ID tetingkap semasa.",
  "error.agent.screenCaptureDisplayMissing":
    "Paparan itu tidak disambungkan sekarang. Panggil list_capture_sources untuk mendapatkan ID paparan semasa.",
  "error.agent.screenCaptureRegionOutside":
    "Kawasan tidak berada di dalam satu paparan. Gunakan titik desktop di dalam sempadan satu paparan daripada list_capture_sources.",
  "error.agent.screenCapturePermissionMissing":
    "OpenBot tiada kebenaran Rakaman Skrin. Minta pengguna membuka Tetapan Sistem > Privasi & Keselamatan > Rakaman Skrin & Audio Sistem, hidupkan OpenBot, kemudian keluar dan buka OpenBot semula.",
  "error.agent.screenCaptureListPermission":
    "OpenBot belum mempunyai kebenaran Rakaman Skrin lagi, jadi ia tidak dapat menyenaraikan tetingkap. Untuk merakam paparan, panggil capture_screen dengan skrin sasaran. Pengguna meluluskan rakaman dahulu, dan kemudian macOS boleh meminta kebenaran daripada pengguna.",
  "error.agent.screenCaptureEmptyWindows":
    "Windows memberikan imej kosong. Minta pengguna menyahkunci komputer dan menutup kandungan dilindungi. Dasar organisasi juga boleh menghentikan tangkapan skrin.",
  "error.agent.screenCaptureFailed": "Tangkapan skrin gagal. Cuba lagi.",
  "error.agent.terminalNoAgent": "Folder ejen ini tiada pada komputer ini.",
  "error.agent.terminalFailed": "Terminal tidak dapat dimulakan.",
} as const satisfies PartialTranslation<typeof source>;
