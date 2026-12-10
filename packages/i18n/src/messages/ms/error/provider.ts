import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/provider";

export const messages = {
  "error.provider.mcpConfig":
    "OpenBot tidak dapat mendaftarkan pelayan MCP dalam konfigurasi Codex. Pastikan config.toml Codex anda sah dan boleh ditulis, kemudian mulakan semula OpenBot.",
  "error.provider.computerUseConfig":
    "OpenBot tidak dapat mendaftarkan Kawalan Komputer dalam konfigurasi Codex. Pastikan config.toml Codex anda sah dan boleh ditulis, kemudian mulakan semula OpenBot. Anda boleh mematikan Kawalan Komputer dalam tetapan rakan sepasukan untuk meneruskan tanpanya.",
  "error.provider.codexUnresponsive": "Codex berhenti menjawab, jadi OpenBot menamatkan prosesnya.",
  "error.provider.acpUnresponsive": "{provider} tidak menjawab dalam masa yang ditetapkan, jadi OpenBot menamatkan prosesnya.",
  "error.provider.acpSignInLost": "{provider} kehilangan log masuknya, jadi OpenBot menamatkan prosesnya. Hantar mesej anda semula.",
  "error.provider.acpRefusedUntilRestart":
    "{provider} menolak satu mesej, jadi OpenBot menamatkan prosesnya. Hantar mesej anda semula.",
  "error.provider.acpServerLost": "{provider} kehilangan sambungannya. Hantar mesej anda semula.",
  "error.provider.acpServerLostEnded": "{provider} kehilangan sambungannya, jadi OpenBot menamatkan prosesnya.",
  "error.provider.acpSettingsTimedOut": "{provider} tidak menjawab dalam masa yang ditetapkan. Cuba lagi sebentar lagi.",
  "error.provider.acpPlanUsedUp":
    "{provider} menyatakan bahawa pelan anda sudah habis digunakan. Pilih model lain, atau naik taraf pelan {provider} anda.",
  "error.provider.acpMcpNotLoaded":
    "{provider} tidak memuatkan alat OpenBot, jadi ejen ini tidak boleh menggunakannya atau menghubungi rakan sepasukannya. Dasar pasukan {provider} boleh menyekat pelayan MCP setempat. Minta pentadbir pasukan anda membenarkannya, kemudian cuba lagi.",
  "error.provider.acpToolsNotLoaded":
    "{provider} menjalankan mesej ini tanpa alat OpenBot, jadi ejen tidak dapat menghubungi rakan sepasukannya, menggunakan pelayar atau melampirkan fail. Cuba lagi.",
  "error.provider.acpOwnMcpServerFailed":
    "{provider} tidak dapat memulakan pelayan MCP {name}, jadi balasan terhenti. Pelayan ini berada dalam tetapan {provider} anda sendiri, bukan dalam OpenBot. Buang pelayan itu di sana atau baikinya, kemudian mulakan sembang baharu.",
  "error.provider.endpointsReadOnly":
    "Titik akhir yang disimpan telah ditulis oleh versi OpenBot yang lebih baharu, atau fail tidak dapat dibaca. Kemas kini OpenBot untuk menukarnya.",
  "error.provider.endpointNoSecureStorage":
    "Komputer ini tiada storan selamat, jadi kunci API atau pengepala tidak dapat disimpan. Buangnya, atau gunakan titik akhir yang tidak memerlukan kelayakan.",
  "error.provider.endpointDuplicate":
    "Titik akhir dengan ID penyedia ini sudah disimpan. Buangnya dahulu, atau gunakan ID lain.",
  "error.provider.endpointNotSaved": "Titik akhir ini tidak disimpan. Muat semula senarai dan cuba lagi.",
  "error.provider.endpointKeyForNewAddress":
    "Alamat mempunyai hos atau port baharu. Masukkan kunci API dan pengepala semula, supaya yang disimpan tidak dihantar kepadanya.",
  "error.provider.endpointSecretUnreadable":
    "Komputer ini tidak dapat membaca kunci API dan pengepala yang disimpan. Masukkan kunci API dan pengepala semula, supaya tiada satu pun yang hilang.",
  "error.provider.discoveryTimeout": "{host} tidak menjawab dalam masa yang ditetapkan.",
  "error.provider.discoveryUnreachable": "OpenBot tidak dapat menyambung ke {host}.",
  "error.provider.discoveryRedirect": "{host} menghantar ubah hala. Masukkan alamat akhir pelayan.",
  "error.provider.discoveryRefused": "{host} menolak permintaan. Semak kunci API dan pengepala.",
  "error.provider.discoveryHttp": "{host} menjawab dengan HTTP {status}.",
  "error.provider.discoveryTooLarge": "Senarai model daripada {host} terlalu besar.",
  "error.provider.discoveryInvalid": "{host} tidak menghantar senarai model yang serasi dengan OpenAI.",
  "error.provider.detectionSettingsReadOnly":
    "Tetapan pengesanan telah ditulis oleh versi OpenBot yang lebih baharu, atau fail tidak dapat dibaca. Kemas kini OpenBot untuk menukarnya.",
  "error.provider.detectionEntryInvalid":
    "Alamat mestilah URL http:// atau https:// tanpa kata laluan, dan folder mestilah laluan mutlak.",
  "error.provider.detectionEntriesTooMany": "Terlalu banyak alamat atau folder.",
  "error.provider.credentialFileUnreadable": "Fail kelayakan penyedia tidak dapat dibaca.",
  "error.provider.credentialFileTooLarge": "Fail kelayakan penyedia terlalu besar.",
  "error.provider.environmentNameInvalid":
    "{name} bukan nama pemboleh ubah yang sah. Gunakan huruf, digit dan _, dan jangan bermula dengan digit.",
  "error.provider.environmentNameReserved": "OpenBot menetapkan {name} untuk penyedia ini. Buang pemboleh ubah ini.",
  "error.provider.environmentNameDuplicate": "{name} berada dalam senarai lebih daripada satu kali.",
  "error.provider.environmentValueTooLong": "Nilai bagi {name} terlalu panjang.",
  "error.provider.environmentTooMany": "Satu penyedia boleh mempunyai paling banyak {limit} pemboleh ubah.",
  "error.provider.environmentSecretsTooLarge":
    "Nilai sensitif terlalu panjang secara keseluruhan. Simpan nilai yang lebih pendek atau lebih sedikit.",
  "error.provider.archiveSpecialFile": "Arkib masa jalan mengandungi pautan atau fail khas.",
  "error.provider.archiveUnsafePath": "Arkib masa jalan mengandungi laluan yang tidak selamat.",
  "error.provider.runtimeSpecialFile": "Masa jalan mengandungi pautan atau fail khas.",
  "error.provider.codexArchivePath": "Arkib Codex mempunyai laluan yang tidak dijangka.",
  "error.provider.codexVersionUnexpected": "Versi masa jalan Codex yang tidak dijangka.",
  "error.provider.claudeArchivePath": "Arkib Claude mempunyai laluan yang tidak dijangka.",
  "error.provider.claudePackageMismatch": "Pakej Claude tidak sepadan dengan katalog masa jalan.",
  "error.provider.claudeChecksum": "Hasil tambah semak masa jalan Claude tidak sepadan.",
  "error.provider.claudeLicenseChecksum": "Hasil tambah semak lesen Claude tidak sepadan.",
  "error.provider.opencodeArchivePath": "Arkib OpenCode mempunyai laluan yang tidak dijangka.",
  "error.provider.opencodePackageMismatch": "Pakej OpenCode tidak sepadan dengan katalog masa jalan.",
  "error.provider.opencodeChecksum": "Hasil tambah semak masa jalan OpenCode tidak sepadan.",
  "error.provider.opencodeLicenseChecksum": "Hasil tambah semak lesen OpenCode tidak sepadan.",
  "error.provider.grokChecksum": "Hasil tambah semak masa jalan Grok tidak sepadan.",
  "error.provider.grokLicenseChecksum": "Hasil tambah semak lesen Grok tidak sepadan.",
  "error.provider.grokNoticesChecksum": "Hasil tambah semak notis Grok tidak sepadan.",
  "error.provider.bunArchivePath": "Arkib Bun mempunyai laluan yang tidak dijangka.",
  "error.provider.bunPackageMismatch": "Pakej Bun tidak sepadan dengan katalog masa jalan.",
  "error.provider.bunChecksum": "Hasil tambah semak masa jalan Bun tidak sepadan.",
  "error.provider.bunLicenseChecksum": "Hasil tambah semak lesen Bun tidak sepadan.",
  "error.provider.bunxDamaged": "Pelari pengurus pakej Bun tiada atau rosak.",
  "error.provider.releaseSourcesUnreachable":
    "OpenBot tidak dapat menghubungi sumber keluaran penyedia. Semak sambungan dan cuba lagi.",
  "error.provider.runtimesUnsupported": "Masa jalan penyedia tidak tersedia pada platform ini.",
  "error.provider.closing": "OpenBot sedang ditutup.",
  "error.provider.removeWhileOn": "Matikan penyedia sebelum anda membuang muat turunnya.",
  "error.provider.removeWhileDownloading": "Tunggu muat turun tamat, kemudian buangnya.",
  "error.provider.removeIncomplete": "Satu program menggunakan beberapa fail CLI ini. Tutupnya, kemudian cuba lagi.",
  "error.provider.removeDownloadsFailed": "Tidak dapat membuang muat turun CLI bagi {providers}.",
  "error.provider.cliOverride": "Buang penggantian laluan CLI eksplisit sebelum mengemas kini dalam OpenBot.",
  "error.provider.runtimeUpdateIncomplete": "Kemas kini masa jalan tidak selesai.",
  "error.provider.downloadHttp": "Muat turun masa jalan gagal dengan HTTP {status}.",
  "error.provider.downloadNoData": "Muat turun masa jalan tidak mengembalikan data.",
  "error.provider.downloadStalled":
    "Muat turun berhenti kerana tiada data tiba selama satu minit. Semak sambungan internet, kemudian cuba lagi.",
  "error.provider.downloadUnreachable":
    "Fail masa jalan tidak dimuat turun. Semak sambungan internet, kemudian cuba lagi.",
  "error.provider.downloadSize": "Muat turun masa jalan mempunyai saiz yang tidak dijangka.",
  "error.provider.downloadIntegrity": "Muat turun masa jalan gagal dalam semakan integritinya.",
  "error.provider.runtimeReplacing": "Masa jalan tidak dapat dipasang kerana tika lain sedang menggantikannya.",
  "error.provider.runtimeFilesInUse":
    "Masa jalan tidak dapat dipasang kerana program lain sedang membuka failnya. Tutupnya dan cuba lagi.",
  "error.provider.runtimeInstallFailed":
    "Muat turun selesai, tetapi OpenBot tidak dapat memasang fail tersebut. Perisian antivirus atau program lain boleh menyekatnya. Cuba lagi.",
  "error.provider.runtimeSetupFailed": "OpenBot tidak dapat menyelesaikan persediaan. Cuba lagi.",
  "error.provider.metadataHttp": "Muat turun metadata masa jalan gagal dengan HTTP {status}.",
  "error.provider.metadataIntegrity": "Metadata masa jalan gagal dalam semakan integritinya.",
  "error.provider.diskSpace": "Ruang cakera kosong tidak mencukupi untuk penyedia ini.",
  "error.provider.unexpectedVersion": "Masa jalan penyedia mengembalikan versi yang tidak dijangka.",
  "error.provider.metadataNoData": "Muat turun metadata masa jalan tidak mengembalikan data.",
  "error.provider.metadataTooLarge": "Metadata masa jalan terlalu besar.",
  "error.provider.requestFailed": "OpenBot tidak dapat memuat turun {url}. {reason}",
  "error.provider.installRecordMismatch": "Rekod pemasangan masa jalan tidak sepadan.",
  "error.provider.runtimeChecksum": "Hasil tambah semak masa jalan penyedia tidak sepadan.",
  "error.provider.codexReleaseShape": "Keluaran Codex mempunyai bentuk yang tidak dijangka.",
  "error.provider.codexReleaseNoDownload": "Keluaran Codex tiada muat turun yang boleh disahkan untuk komputer ini.",
  "error.provider.claudeReleaseShape": "Keluaran Claude mempunyai bentuk yang tidak dijangka.",
  "error.provider.grokReleaseVersion": "Keluaran Grok mempunyai versi yang tidak dijangka.",
  "error.provider.blockedListShape": "Senarai versi disekat mempunyai bentuk yang tidak dijangka.",
  "error.provider.releaseNoDownload": "Keluaran {name} tiada muat turun yang boleh disahkan.",
  "error.provider.releaseSizeUnknown": "Muat turun keluaran tiada saiz yang diketahui.",
  "error.provider.releaseMetadataNotObject": "Metadata keluaran bukan objek JSON.",
  "error.provider.releaseCheckHttp": "Semakan keluaran gagal dengan HTTP {status}.",
  "error.provider.releaseMetadataTooLarge": "Metadata keluaran terlalu besar.",
  "error.provider.idInvalid": "ID penyedia mestilah huruf kecil, digit, `-` atau `_`.",
  "error.provider.baseUrlInvalid": "URL asas bukan URL.",
  "error.provider.baseUrlProtocol": "URL asas mesti bermula dengan http:// atau https://.",
  "error.provider.baseUrlCredentials":
    "URL asas tidak boleh menyimpan nama pengguna atau kata laluan. Letakkan kelayakan dalam pengepala.",
  "error.provider.modelsRequired": "Sekurang-kurangnya satu model diperlukan.",
  "error.provider.modelsTooMany": "Terlalu banyak model.",
  "error.provider.modelIdCharacter": "ID model mempunyai aksara yang tidak boleh digunakan.",
  "error.provider.modelIdDuplicate": "Dua model mempunyai ID yang sama.",
  "error.provider.contextWindowInvalid":
    "Tetingkap konteks model mestilah nombor bulat token dari {min} hingga {max}.",
  "error.provider.maxOutputInvalid": "Output maksimum model mestilah nombor bulat token dari {min} hingga {max}.",
  "error.provider.reasoningEffortsInvalid": "Usaha penaakulan model tidak sah.",
  "error.provider.inputsInvalid": "Jenis input model tidak sah.",
  "error.provider.headersTooMany": "Terlalu banyak pengepala.",
  "error.provider.headerNameCharacter": "Nama pengepala mempunyai aksara yang tidak dibenarkan oleh HTTP.",
  "error.provider.headerNameTooLong": "Nama pengepala terlalu panjang.",
  "error.provider.headerNameDuplicate": "Dua pengepala mempunyai nama yang sama.",
  "error.provider.headerValueInvalid": "Nilai pengepala tiada atau terlalu panjang.",
  "error.provider.headerValueMissing": "Pengepala {name} memerlukan nilai.",
  "error.provider.apiKeyTooLong": "Kunci API terlalu panjang.",
  "error.provider.localOnly": "Penyedia hanya boleh ditukar pada komputer yang menjalankan ejen.",
  "error.provider.keyRequired": "Kunci penyedia diperlukan.",
  "error.provider.keyTooLong": "Kunci penyedia terlalu panjang.",
  "error.provider.keyInvalidCharacters": "Kunci penyedia mengandungi ruang atau aksara yang tidak boleh ada dalam kunci.",
  "error.provider.noModel": "Penyedia yang dipilih tiada model yang tersedia.",
  "error.provider.noModelNamed": "{provider} tiada model yang tersedia.",
  "error.provider.acpModelsNotLoaded": "{provider} tidak dapat memuatkan modelnya. Hantar mesej anda semula.",
  "error.provider.acpNoModels": "ACP CLI tidak mengiklankan sebarang model ACP. OpenBot tidak akan meneka model sandaran.",
  "error.provider.endpointRemoveBusy": "Tunggu giliran aktif dan baris gilir selesai sebelum anda membuang titik akhir ini.",
  "error.provider.codexOutdated": "Codex CLI {version} terlalu lama. OpenBot memerlukan 0.156.0 atau lebih baharu.",
  "error.provider.codexNotStarted": "Codex CLI ditemui tetapi tidak dapat dimulakan.",
  "error.provider.codexNotStartedHint":
    "Codex CLI ditemui tetapi tidak dapat dimulakan. Jalankan `codex --version` dalam terminal baharu.",
  "error.provider.codexManagedNotStarted":
    "ChatGPT telah dimuat turun tetapi tidak dapat dimulakan. Muat turunnya semula dalam OpenBot.",
  "error.provider.codexMissing": "ChatGPT belum dimuat turun. Muat turunnya dalam OpenBot untuk meneruskan.",
  "error.provider.claudeOutdated": "Claude Code {version} terlalu lama. OpenBot memerlukan 2.1.232 atau lebih baharu.",
  "error.provider.claudeNotStarted": "Claude CLI ditemui tetapi tidak dapat dimulakan.",
  "error.provider.claudeNotStartedHint":
    "Claude CLI ditemui tetapi tidak dapat dimulakan. Jalankan `claude --version` dalam terminal baharu.",
  "error.provider.claudeManagedNotStarted":
    "Claude telah dimuat turun tetapi tidak dapat dimulakan. Muat turunnya semula dalam OpenBot.",
  "error.provider.claudeMissing": "Claude belum dimuat turun. Muat turunnya dalam OpenBot untuk meneruskan.",
  "error.provider.grokOutdated": "Grok CLI {version} terlalu lama. OpenBot memerlukan 1.0.5 atau lebih baharu.",
  "error.provider.grokNotStarted": "Grok CLI ditemui tetapi tidak dapat dimulakan.",
  "error.provider.grokNotStartedHint":
    "Grok CLI ditemui tetapi tidak dapat dimulakan. Jalankan `grok --version` dalam terminal baharu.",
  "error.provider.grokMissing": "Grok belum dimuat turun. Muat turunnya dalam OpenBot untuk meneruskan.",
  "error.provider.opencodeNotStarted": "OpenCode tidak dapat dimulakan. Jalankan `opencode --version` dalam terminal.",
  "error.provider.opencodeMissing": "OpenCode belum dimuat turun. Muat turunnya dalam OpenBot untuk meneruskan.",
  "error.provider.codexVersionUnreadable": "Tidak dapat membaca versi Codex CLI.",
  "error.provider.claudeVersionUnreadable": "Tidak dapat membaca versi Claude CLI.",
  "error.provider.grokVersionUnreadable": "Tidak dapat membaca versi Grok CLI.",
  "error.provider.opencodeVersionUnreadable": "Tidak dapat membaca versi OpenCode CLI.",
  "error.provider.bunVersionUnreadable": "Tidak dapat membaca versi masa jalan Bun.",
  "error.provider.connectBeforeProfile": "Sambungkan penyedia yang dipilih sebelum menjana profil.",
  "error.provider.cliNotReady": "{provider} CLI belum bersedia atau belum dilog masuk.",
  "error.provider.cliTimedOut": "{provider} tidak menjawab tepat pada masanya. Komputer mungkin sibuk. OpenBot akan mencuba lagi.",
  "error.provider.cliTimedOutRefresh":
    "{provider} tidak menjawab tepat pada masanya. Komputer mungkin sibuk. Muat semula penyedia untuk mencuba lagi.",
  "error.provider.stoppedBeforeStart": "{provider} berhenti sebelum mesej ini bermula. Hantar mesej semula.",
  "error.provider.sessionStartTimedOut":
    "{provider} tidak membuka sembang baharu tepat pada masanya, jadi mesej ini tidak bermula. Pada komputer yang menjalankan OpenBot, buka Penyedia, pilih {provider} dan klik Mulakan semula. Kemudian cuba lagi.",
  "error.provider.sessionResumeTimedOut":
    "{provider} tidak membuka sembang ini tepat pada masanya, jadi mesej ini tidak bermula. Pada komputer yang menjalankan OpenBot, buka Penyedia, pilih {provider} dan klik Mulakan semula. Kemudian cuba lagi.",
  "error.provider.acpSessionOpenTimedOut":
    "{provider} tidak membuka sembang ini tepat pada masanya, jadi mesej ini tidak bermula. Hantar mesej semula.",
  "error.provider.serviceUnreachable":
    "{provider} tidak dapat menyambung ke perkhidmatannya. Semak sambungan internet anda. OpenBot akan mencuba lagi.",
  "error.provider.serviceUnreachableRefresh":
    "{provider} tidak dapat menyambung ke perkhidmatannya. Semak sambungan internet anda, kemudian muat semula penyedia.",
  "error.provider.serviceUnreachableTryAgain":
    "{provider} tidak dapat menyambung ke perkhidmatannya. Semak sambungan internet anda, kemudian cuba lagi.",
  "error.provider.acpStartTimedOut": "{provider} tidak selesai bermula dalam {seconds} s. Komputer mungkin sibuk.",
  "error.provider.acpModelsTimedOut":
    "{provider} tidak menyenaraikan modelnya dalam {seconds} s. Komputer mungkin sibuk.",
  "error.provider.startStopped":
    "{provider} tidak bermula beberapa kali berturut-turut, jadi OpenBot berhenti mencuba. Muat semula penyedia untuk mencuba lagi.",
  "error.provider.startPaused":
    "{provider} tidak bermula beberapa kali berturut-turut. OpenBot mencuba lagi dengan mesej atau rutin seterusnya. Untuk mencuba sekarang, muat semula penyedia.",
  "error.provider.tempDiskSpace":
    "{provider} memerlukan sekurang-kurangnya 1 GB ruang cakera kosong untuk bermula. Kosongkan ruang, kemudian muat semula penyedia.",
  "error.provider.noCodeSignIn": "{provider} tidak boleh dilog masuk dengan kod.",
  "error.provider.codeLoginNoLink": "Penyedia tidak menunjukkan pautan log masuk. Cuba lagi.",
  "error.provider.hostSignInEnded": "{provider} tidak selesai log masuk. Cuba lagi.",
  "error.provider.codeLoginNotWaiting": "Tiada log masuk yang menunggu kod. Mulakan log masuk semula.",
  "error.provider.codeLoginBadCode": "Tampal kod yang ditunjukkan oleh halaman log masuk.",
  "error.provider.codeLoginRefused": "Penyedia tidak menerima kod tersebut. Mulakan log masuk semula.",
  "error.provider.codeLoginUnsupported":
    "Pelayan ini tidak dapat log masuk dengan kod yang ditampal. Log masuk pada komputer pelayan, dalam pelayarnya.",
  "error.provider.claudeLoginNotSaved":
    "Claude tidak dapat menyimpan log masuknya pada Mac. Mulakan semula Mac yang menjalankan OpenBot, kemudian sambungkan Claude semula.",
  "error.provider.cliBusyRetry": "{provider} CLI sedang mengerjakan satu giliran. Tunggu sehingga selesai, kemudian cuba lagi.",
  "error.provider.cliSigningIn": "{provider} CLI sedang log masuk. Selesaikan atau batalkan log masuk, kemudian kemas kini.",
  "error.provider.cliBusyUpdate": "{provider} CLI sedang mengerjakan satu giliran. Tunggu sehingga selesai, kemudian kemas kini.",
  "error.provider.cliSelectFailed": "OpenBot tidak dapat memilih CLI terurus yang dipasang.",
  "error.provider.noAuthenticatedAccount": "{provider} tidak mengembalikan akaun yang disahkan.",
  "error.provider.codexModelProvider":
    "Codex pada komputer ini menggunakan penyedia model yang berbeza, dan penyedia itu tidak menggunakan log masuk ChatGPT atau kunci API OpenAI. Ejen ChatGPT boleh menggunakan penyedia itu sekarang. Untuk menggunakan akaun ChatGPT anda, tetapkan penyedia model Codex kembali kepada OpenAI.",
  "error.provider.signInExpired": "Log masuk {provider} anda telah tamat tempoh. Log masuk semula untuk meneruskan.",
  "error.provider.cliActivateFailed": "OpenBot tidak dapat mengaktifkan CLI terurus.",
  "error.provider.noMainlandChinaSignIn": "{provider} tiada log masuk untuk tanah besar China.",
  "error.provider.cliNewVersionNotStarted": "Versi baharu tidak bermula.",
  "error.provider.cliBusyReconnect": "{provider} CLI sedang mengerjakan satu giliran. Tunggu sehingga selesai, kemudian sambung semula.",
  "error.provider.cliBusySignOut": "{provider} CLI sedang mengerjakan satu giliran. Tunggu sehingga selesai, kemudian putuskan sambungan.",
  "error.provider.opencodeCredentialsRejected":
    "Penyedia model menolak kunci API. Betulkan kunci OpenCode dalam Tetapan, atau kunci penyedia dengan `opencode auth login`. Kemudian cuba lagi atau pilih model lain.\n{detail}",
  "error.provider.opencodeAuthRequired":
    'OpenCode tiada log masuk untuk penyedia model "{provider}". Pilih model dengan label Percuma, atau sambungkan penyedia: tampal kunci OpenCode Go dalam tetapan OpenCode, atau jalankan `opencode auth login` dalam terminal. Kemudian cuba lagi.',
  "error.provider.opencodeAuthRequiredUnknown":
    "OpenCode tiada log masuk untuk penyedia model ini. Pilih model dengan label Percuma, atau sambungkan penyedia: tampal kunci OpenCode Go dalam tetapan OpenCode, atau jalankan `opencode auth login` dalam terminal. Kemudian cuba lagi.",
  "error.provider.opencodeProviderRefused":
    'Penyedia model "{provider}" menolak permintaan. OpenCode mempunyai kunci untuk penyedia ini, jadi puncanya mungkin rangkaian anda: sesetengah penyedia menyekat VPN, proksi atau sesetengah negara. Matikan VPN atau gunakan rangkaian berbeza, kemudian cuba lagi. Jika ralat berterusan, kunci mungkin tidak betul: jalankan `opencode auth login` dalam terminal dan masukkan kunci semula.',
  "error.provider.opencodeProviderKeyRefused":
    'Penyedia model "{provider}" menolak kunci API yang dimiliki oleh OpenCode untuknya. Jalankan `opencode auth login` dalam terminal dan masukkan kunci yang betul untuk penyedia ini. Kemudian cuba lagi.',
  "error.provider.opencodeFreeModelRefused":
    "OpenCode menolak model percuma ini. Sesetengah model percuma tidak tersedia di setiap negara. Pilih model berbeza dengan label Percuma, atau tampal kunci OpenCode Go dalam tetapan OpenCode dan pilih model OpenCode Go.",
  "error.provider.customEndpointKeyRefused":
    'Titik akhir "{provider}" menolak kunci API atau pengepalanya. Masukkannya semula dalam Tetapan pelayan → Penyedia, kemudian cuba lagi.',
  "error.provider.customEndpointAccessRefused":
    'Titik akhir "{provider}" menolak permintaan. Kunci API atau pengepalanya mungkin salah, atau akaunnya tidak boleh menggunakan model ini. Semaknya dalam Tetapan pelayan → Penyedia, atau pilih model lain. Kemudian cuba lagi.',
  "error.provider.customEndpointKeyMissing":
    'Titik akhir "{provider}" memerlukan kunci API. Tambahkan kunci dalam Tetapan pelayan → Penyedia, kemudian cuba lagi.',
  "error.provider.customEndpointEffortRefused":
    'Titik akhir "{provider}" menolak usaha penaakulan model ini. Dalam Tetapan pelayan → Penyedia, sunting "{provider}". Di bawah Usaha, simpan hanya usaha yang diterima oleh model ini, atau pilih Tiada penaakulan. Kemudian cuba lagi.',
  "error.provider.opencodeKeyExpired":
    "Kunci API OpenCode anda telah tamat tempoh. Cipta kunci baharu dalam OpenCode Console, tampalkannya dalam tetapan OpenCode, kemudian cuba lagi.",
  "error.provider.opencodeKeyRefused":
    "OpenCode Go menolak kunci API yang anda simpan. Kunci mungkin telah tamat tempoh. Cipta kunci baharu dalam OpenCode Console, tampalkannya dalam tetapan OpenCode, kemudian cuba lagi.",
  "error.provider.opencodeOwnGoKeyRefused":
    "OpenCode tidak menggunakan kunci yang anda simpan dalam OpenBot. Ia menggunakan kunci OpenCode Go berbeza yang disimpan oleh OpenCode sendiri, dan OpenCode Go menolak kunci itu. Untuk membuang kunci itu, jalankan `opencode auth logout opencode-go` dalam terminal pada komputer yang menjalankan ejen, dan pilih kunci tersebut. Kemudian cuba lagi.",
  "error.provider.opencodeGoRequestRefused":
    "OpenCode Go menolak permintaan. Kunci API baharu tidak membetulkan perkara ini. Pelan OpenCode Go anda mungkin tidak aktif, atau OpenCode Go mungkin menyekat rangkaian anda: sesetengah perkhidmatan menyekat VPN, proksi atau sesetengah negara. Pastikan pelan anda aktif dalam OpenCode Console, atau matikan VPN, kemudian cuba lagi. Anda juga boleh memilih model yang berbeza.",
  "error.provider.opencodeServiceFailure":
    "OpenCode tidak dapat melengkapkan giliran ini kerana perkhidmatan setempatnya gagal. Cuba lagi. Jika ralat berterusan, sambungkan semula OpenCode dalam Tetapan.",
  "error.provider.opencodeEventTooLarge":
    "OpenCode berhenti kerana ejen membuka fail yang terlalu besar untuknya. Ini menghentikan kerja semua ejen OpenCode pada masa yang sama. Hantar mesej anda semula. Beritahu ejen anda supaya tidak membuka fail yang lebih besar daripada kira-kira 7 MB.",
  "error.provider.opencodeStillStarting": "OpenCode tidak selesai dimuatkan tepat pada masanya. OpenBot akan mencuba lagi.",
  "error.provider.opencodeRateLimited":
    "Penyedia model menolak permintaan kerana had kadarnya. Tunggu beberapa minit atau pilih model lain, kemudian cuba lagi.\n{detail}",
  "error.provider.opencodeBilling":
    "Penyedia model menolak permintaan kerana pengebilan akaun. Menunggu tidak membetulkan perkara ini. Tambahkan kaedah pembayaran atau dana dalam akaun penyedia, atau pilih model lain.\n{detail}",
  "error.provider.opencodeInvalidUpload":
    "Penyedia model OpenCode melaporkan permintaan muat naik yang tidak sah. Pilih model lain dan teruskan. Semak rutin yang disimpan sebelum anda menciptanya semula.\n{detail}",
  "error.provider.opencodeUnreadableContent":
    "Model ini tidak dapat membaca fail atau imej dalam sembang ini. OpenBot memulakan sesi OpenCode baharu dengan sejarah sembang. Hantar mesej anda semula tanpa fail, atau pilih model yang boleh membaca fail. Jika anda menambahkan model ini kepada penyedia tersuai, kosongkan Imej di Menerima dalam tetapannya.",
  "error.provider.opencodeOutOfMemory":
    "Pelayan model kehabisan memori untuk sembang ini. Mulakan sembang baharu, atau muatkan model dengan panjang konteks yang lebih kecil dan masukkan tetingkap yang sama dalam tetapan penyedia OpenBot-nya.",
  "error.provider.opencodeContextTooSmall":
    "Sembang ini tidak muat dalam tetingkap konteks model. Dalam Ollama atau LM Studio, muatkan model dengan panjang konteks yang lebih besar, dan masukkan tetingkap yang sama dalam tetapan penyedia OpenBot-nya. Atau pilih model yang lebih besar.",
  "error.provider.opencodeFreeLimit":
    "Model OpenCode percuma telah mencapai had penggunaannya. Semua model percuma berkongsi had ini. Untuk meneruskan, tampal kunci OpenCode Go dalam tetapan OpenCode, atau pilih model daripada penyedia lain.",
  "error.provider.opencodeProviderFailed":
    "Penyedia model gagal di pihaknya. Sambungan anda bukan puncanya. Cuba lagi nanti atau pilih model lain.\n{detail}",
  "error.provider.opencodeModelUnavailable":
    "Model ini tidak tersedia untuk anda. Pilih model yang berbeza untuk ejen ini.\n{detail}",
  "error.provider.opencodeIncompleteReply":
    "Balasan model terpotong atau tidak sah. Hantar mesej anda semula, atau pilih model lain.\n{detail}",
  "error.provider.opencodeOutputLimit":
    "Balasan model lebih panjang daripada had outputnya sebanyak tiga kali, jadi giliran berhenti. Pilih usaha yang lebih rendah atau model lain, kemudian hantar mesej anda semula.",
  "error.provider.opencodeOutputLimitEndpoint":
    "Balasan model lebih panjang daripada had outputnya sebanyak tiga kali, jadi giliran berhenti. Dalam Tetapan, buka Penyedia tersuai, klik Sunting pada titik akhir ini, dan tetapkan Output maksimum yang lebih besar untuk model ini. Atau pilih usaha yang lebih rendah atau model lain.",
  "error.provider.opencodeReasoningOverlap":
    "OpenCode tidak dapat membaca penaakulan model ini pada usaha ini. Pilih usaha yang lebih rendah atau model lain, kemudian hantar mesej anda semula.",
  "error.provider.opencodeModelNotServed":
    "Penyedia model tidak menawarkan model ini kepada akaun anda sekarang. Pilih model lain, kemudian hantar mesej anda semula.",
  "error.provider.opencodeSafetyBlocked":
    "Penyedia model menyekat mesej ini kerana peraturan keselamatannya. Hantar permintaan anda semula dengan perkataan yang berbeza. Jika ia juga menyekat mesej anda yang seterusnya, mulakan sembang baharu atau pilih model lain.",
  "error.provider.opencodeNetwork":
    "OpenCode tidak dapat menyambung ke penyedia model. Semak sambungan rangkaian komputer yang menjalankan OpenBot, kemudian cuba lagi.\n{detail}",
  "error.provider.codexStateBusy":
    "ChatGPT masih menyediakan sejarah setempatnya selepas permulaan awal. Tunggu beberapa minit, kemudian cuba lagi.",
  "error.provider.codexWorkspaceMissing":
    "{provider} tidak menerima ruang kerja yang anda pilih. Log masuk semula dan pilih akaun peribadi anda atau ruang kerja yang berbeza.",
  "error.provider.codexThreadInUse":
    "Aplikasi Codex lain sedang membuka sembang ini, seperti aplikasi desktop Codex, Codex CLI atau sambungan IDE. Hanya satu aplikasi pada satu masa boleh menulis ke sembang Codex. Tutup sembang dalam aplikasi itu, kemudian hantar mesej anda semula.",
  "error.provider.realtimeLimitZero":
    "Linux menghentikan penyedia kerana OpenBot mempunyai had CPU masa nyata sebanyak 0. Had tersebut datang daripada sistem anda. Pasang dan mulakan rtkit (`rtkit-daemon`), jalankan `systemctl --user restart xdg-desktop-portal`, kemudian mulakan semula OpenBot. Memulakan semula xdg-desktop-portal sahaja tidak membantu semasa rtkit tiada.",
  "error.provider.cpuUnsupported": "Pemproses komputer ini tidak dapat menjalankan penyedia ini. Gunakan penyedia yang berbeza.",
  "error.provider.largeMemoryPages":
    "Penyedia ini tidak dapat dijalankan pada kernel Linux ini, kerana kernel menggunakan halaman memori yang lebih besar daripada 4 KiB, seperti pada Raspberry Pi 5 atau Asahi Linux. Gunakan kernel dengan halaman 4 KiB atau penyedia yang berbeza.",
  "error.provider.ipv6Missing":
    "Penyedia ini memerlukan IPv6, dan IPv6 dimatikan pada komputer ini. Hidupkan IPv6, kemudian cuba lagi. Pada WSL, buang ipv6.disable=1 daripada .wslconfig dan jalankan wsl --shutdown.",
  "error.provider.windowsBlocked":
    "Tetapan keselamatan Windows, seperti Smart App Control, menghalang penyedia ini daripada bermula. Gunakan penyedia yang berbeza.",
  "error.provider.opencodeDatabaseNewer":
    "OpenCode tidak dapat membuka pangkalan datanya kerana versi OpenCode yang lebih baharu menukarnya. Kemas kini OpenCode kepada versi 2 atau lebih baharu, kemudian cuba lagi.",
  "error.provider.grokDefaultModelNotAllowed":
    "Grok tidak bermula kerana tetapan allowed_models dalam konfigurasinya tidak menyertakan model lalainya. Tambahkan model lalai ke allowed_models, atau buang allowed_models, kemudian cuba lagi.",
  "error.provider.opencodeNoAnswer":
    "Model OpenCode menamatkan giliran tanpa jawapan. Cuba lagi, atau pilih model lain.",
  "error.provider.opencodeReasoningWithoutAnswer":
    "Model OpenCode menamatkan giliran selepas penaakulannya, tanpa jawapan. Cuba lagi, atau pilih model lain.",
  "error.provider.opencodeToolCallsAsText":
    "Model OpenCode menulis tindakannya sebagai teks dan tidak melakukannya. Cuba lagi, atau pilih model lain.",
  "error.provider.acpNoAnswer":
    "{provider} menamatkan giliran tanpa jawapan. Hantar mesej semula, atau mulakan sembang baharu.",
  "error.provider.teammateResultsNoAnswer":
    "{provider} menerima hasil daripada rakan sepasukannya, kemudian menamatkan giliran tanpa jawapan. Minta ejen meneruskan.",
  "error.provider.noAnswerAfterSteps":
    "{provider} melakukan beberapa langkah, kemudian menamatkan giliran tanpa jawapan. Tanya ejen perkara yang dilakukannya sebelum anda menghantar permintaan yang sama sekali lagi.",
  "error.provider.stepsWithoutAnswer":
    "{provider} melakukan beberapa langkah tetapi tidak menjawab. Tanya ejen perkara yang dilakukannya sebelum anda mencuba lagi.",
  "error.provider.acpRefusedNoReason": "{provider} berhenti tanpa jawapan. Hantar mesej semula.",
  "error.provider.channelNoAnswer":
    "{provider} menamatkan giliran tanpa jawapan. Dalam saluran, klik Teruskan untuk menjalankan tugas semula, atau Tugaskan semula untuk memberikannya kepada ahli lain.",
  "error.provider.acpProcessStopped": "{provider} berhenti sebelum ia menjawab. Hantar mesej semula.",
  "error.provider.chatgptPageFailed": "OpenBot tidak dapat membuka halaman sambungan ChatGPT.",
  "error.provider.noneReady": "Tiada penyedia ejen yang bersedia.",
  "error.provider.claudeTurnActive": "Tunggu giliran Claude yang aktif sebelum memuat semula konteksnya.",
  "error.provider.codexLoginRequired": "Codex memerlukan log masuk langganan ChatGPT. Jalankan `codex login`.",
  "error.provider.cliUpdateFailed": "OpenBot tidak dapat mengemas kini {provider} CLI. {reason}",
  "error.provider.tryAgain": "Cuba lagi.",
  "error.provider.noAgentProcess": "{provider} tiada proses yang berjalan untuk ejen ini.",
  "error.provider.stoppedBeforeAgentProcess": "{provider} berhenti sebelum proses ejen bermula.",
  "error.provider.archiveUnreadable": "Arkib masa jalan tidak dapat dibaca atau menggunakan format yang tidak disokong.",
  "error.provider.antigravityMissing": "Gemini belum dimuat turun. Muat turunnya dalam OpenBot untuk meneruskan.",
  "error.provider.antigravityNotStarted": "Pelayan Gemini ditemui, tetapi versinya tidak dapat dibaca.",
  "error.provider.antigravityOverrideInvalid":
    "Pelayan Gemini dalam OPENBOT_ANTIGRAVITY_PATH tiada atau tidak boleh dilaksanakan. Betulkan laluan atau buang pemboleh ubah, kemudian mulakan semula OpenBot.",
  "error.provider.antigravityVersionUnreadable": "Tidak dapat membaca versi pelayan Gemini.",
  "error.provider.antigravitySignIn": "Log masuk dengan Google untuk menggunakan Gemini.",
  "error.provider.antigravityModelAtCapacity":
    "Google tiada kapasiti kosong untuk model Gemini ini sekarang. Kuota pelan anda bukan puncanya. Cuba lagi dalam beberapa minit, atau pilih model lain.\n{detail}",
  "error.provider.antigravityRateLimited":
    "Gemini menolak permintaan kerana had kadar atau kuota pelan telah dicapai. Tunggu beberapa minit atau pilih model lain, kemudian cuba lagi.\n{detail}",
  "error.provider.antigravityQuotaReached":
    "Google menyatakan had penggunaan Gemini telah dicapai. Had mungkin untuk satu model, jadi halaman penggunaan pelan anda boleh menunjukkan lebih banyak baki. Pilih model Gemini lain, atau tunggu tetapan semula.\n{detail}",
  "error.provider.antigravityQuotaLocked":
    "Google menghentikan sekumpulan model pada pelan anda sehingga had ditetapkan semula. Model Gemini lain mungkin mempunyai had yang sama. Tunggu tetapan semula, atau pilih model daripada penyedia yang berbeza.\n{detail}",
  "error.provider.antigravityModelUnavailable":
    "Gemini tidak dapat menggunakan model ini sekarang. Pilih model lain, kemudian cuba lagi.\n{detail}",
  "error.provider.antigravityServiceFailure":
    "Perkhidmatan Gemini Google tidak melengkapkan permintaan. Cuba lagi dalam beberapa minit.\n{detail}",
  "error.provider.antigravitySignInRefused":
    "Google tidak menerima log masuk Gemini untuk permintaan ini. Hantar mesej anda semula. Jika ralat berterusan, sambungkan semula Gemini dalam Tetapan.\n{detail}",
  "error.provider.antigravityToolFormatRefused":
    "Gemini tidak dapat membaca format input alat daripada salah satu aplikasi anda, jadi ejen ini tidak menjawab. Dalam Pasaran, Aplikasi, matikan satu aplikasi pada satu masa dan hantar mesej anda semula, atau pilih model daripada penyedia lain.",
  "error.provider.antigravityRequestRejected":
    "Gemini menolak permintaan ini. Pilih model lain, kemudian hantar mesej anda semula. Jika ia gagal lagi, mulakan sembang baharu.\n{detail}",
  "error.provider.antigravityNetwork": "Gemini kehilangan sambungannya ke Google. Hantar mesej anda semula. ({cause})",
  "error.provider.antigravitySessionRejected":
    "Gemini menolak permintaan ini dan tidak memberikan puncanya. Item dalam sejarah sembang boleh menyebabkan perkara ini, seperti imej yang dibuka oleh ejen. OpenBot memulakan sesi Gemini baharu dengan sejarah sembang. Cuba lagi. Jika ralat berterusan, pilih model lain.",
  "error.provider.antigravityHistoryUnreadable":
    "Gemini tidak dapat membaca sejarah yang disimpan bagi sembang ini. OpenBot memulakan sesi Gemini baharu dengan sejarah sembang. Hantar mesej anda semula.",
  "error.provider.acpTurnStuck":
    "{provider} tidak menamatkan gilirannya yang terdahulu, jadi ia tidak menerima mesej ini. OpenBot memulakan sesi {provider} baharu dengan sejarah sembang. Hantar mesej anda semula.",
  "error.provider.antigravityLicenseRefused":
    "Google menyatakan bahawa akaun anda tiada lesen untuk menggunakan model ini. Pilih model lain, kemudian hantar mesej anda semula.\n{detail}",
  "error.provider.antigravityLocationUnsupported":
    "Google tidak membenarkan Gemini berfungsi dari lokasi rangkaian komputer yang menjalankan ejen ini. Gunakan Gemini pada komputer lain, atau pilih penyedia lain untuk ejen ini.\n{detail}",
  "error.provider.antigravityTurnStopped":
    "Gemini berhenti kerana ralat. Hantar mesej anda semula. Jika ia berhenti lagi, pilih model atau penyedia lain.",
  "error.provider.antigravityConnectionLost":
    "Gemini kehilangan sambungan ke ejennya dan berhenti. Hantar mesej untuk meneruskan.",
  "error.provider.grokServiceFailure":
    "Perkhidmatan Grok sedang sibuk atau mengalami ralat. Cuba lagi dalam beberapa minit, atau pilih model lain.",
  "error.provider.grokConnectionFailed":
    "Grok tidak dapat menyambung ke perkhidmatannya. Semak sambungan internet anda, kemudian hantar mesej semula.",
  "error.provider.antigravityRemoteWindowsSignIn":
    "Pada hos Windows, Gemini membuka halaman Google pada hos itu sendiri. Sambungkan Gemini pada komputer hos.",
  "error.provider.cursorArchivePath": "Arkib Cursor mempunyai fail yang tidak dijangka.",
  "error.provider.cursorChecksum": "Hasil tambah semak masa jalan Cursor tidak sepadan.",
  "error.provider.cursorReleaseShape": "Keluaran Cursor mempunyai bentuk yang tidak dijangka.",
  "error.provider.cursorMissing": "Cursor belum dimuat turun. Muat turunnya dalam OpenBot untuk meneruskan.",
  "error.provider.cursorNotStarted": "Ejen Cursor ditemui, tetapi versinya tidak dapat dibaca.",
  "error.provider.cursorVersionUnreadable": "Tidak dapat membaca versi ejen Cursor.",
  "error.provider.cursorSignIn": "Log masuk dengan Cursor atau tetapkan CURSOR_API_KEY untuk menggunakan Cursor.",
  "error.provider.cursorSignInUnusable":
    "Cursor tidak dapat menyambung ke pelayannya dengan log masuk anda. Semak sambungan internet anda, kemudian log masuk ke Cursor semula.",
  "error.provider.cursorNoModels":
    "Cursor tidak menghantar senarai modelnya. Pilih Sambung untuk log masuk ke Cursor semula. Jika mesej ini kekal, pastikan pelan Cursor anda menyertakan model.",
  "error.provider.geminiNoModels":
    "Gemini tidak menghantar senarai modelnya. Pilih Sambung untuk log masuk dengan Google semula. Jika mesej ini kekal, pastikan akaun Google anda boleh menggunakan Gemini.",
  "error.provider.clineArchivePath": "Arkib Cline mempunyai laluan yang tidak dijangka.",
  "error.provider.clinePackageMismatch": "Pakej Cline tidak sepadan dengan katalog masa jalan.",
  "error.provider.clineChecksum": "Hasil tambah semak masa jalan Cline tidak sepadan.",
  "error.provider.clineLicenseChecksum": "Hasil tambah semak lesen Cline tidak sepadan.",
  "error.provider.clineMissing": "Cline belum dimuat turun. Muat turunnya dalam OpenBot untuk meneruskan.",
  "error.provider.clineOutdated": "Cline CLI {version} terlalu lama. OpenBot memerlukan 3.0.68 atau lebih baharu.",
  "error.provider.clineNotStarted": "Cline tidak dapat dimulakan. Jalankan `cline --version` dalam terminal.",
  "error.provider.clineVersionUnreadable": "Tidak dapat membaca versi Cline CLI.",
  "error.provider.clineSignIn": "Log masuk dengan Cline atau tetapkan CLINE_API_KEY untuk menggunakan Cline.",
  "error.provider.kimiArchivePath": "Arkib Kimi mempunyai laluan yang tidak dijangka.",
  "error.provider.kimiChecksum": "Hasil tambah semak masa jalan Kimi tidak sepadan.",
  "error.provider.kimiLicenseChecksum": "Hasil tambah semak lesen Kimi tidak sepadan.",
  "error.provider.kimiMissing": "Kimi belum dimuat turun. Muat turunnya dalam OpenBot untuk meneruskan.",
  "error.provider.kimiOutdated": "Kimi CLI {version} terlalu lama. OpenBot memerlukan 1.52.0 atau lebih baharu.",
  "error.provider.kimiNotStarted": "Kimi tidak dapat dimulakan. Jalankan `kimi --version` dalam terminal.",
  "error.provider.kimiVersionUnreadable": "Tidak dapat membaca versi Kimi CLI.",
  "error.provider.kimiSignIn": "Log masuk dengan Kimi Code untuk menggunakan Kimi.",
  "error.provider.devinSignIn": "Log masuk dengan Devin untuk menggunakan Devin.",
  "error.provider.copilotSignIn": "Log masuk dengan GitHub atau tetapkan COPILOT_GITHUB_TOKEN untuk menggunakan GitHub Copilot.",
  "error.provider.mistralSignIn": "Log masuk dengan Mistral atau tetapkan MISTRAL_API_KEY untuk menggunakan Mistral.",
  "error.provider.hermesMissing": "Hermes Agent belum dipasang. Pasangkannya, kemudian cuba lagi.",
  "error.provider.hermesNotStarted": "Hermes Agent tidak dapat dimulakan. Jalankan `hermes --version` dalam terminal.",
  "error.provider.hermesVersionUnreadable": "Tidak dapat membaca versi Hermes Agent.",
  "error.provider.hermesSignIn": "Log masuk dengan Nous Portal, atau jalankan `hermes setup` dalam terminal, untuk menggunakan Hermes.",
  "error.provider.hermesTurnFailed":
    "Hermes tidak dapat menyelesaikan giliran ini. Jika balasannya memberikan sebab, lakukan apa yang dikatakannya. Jika tidak, pelayan MCP ejen ini mungkin tidak tersedia: semaknya dalam Pasaran, Aplikasi, kemudian hantar mesej anda semula.",
  "error.provider.hermesProviderFailed":
    "Hermes tidak dapat menyelesaikan giliran ini kerana penyedia modelnya mengembalikan ralat. Lakukan apa yang dikatakan oleh mesej penyedia di bawah, atau pilih model yang berbeza untuk ejen ini, kemudian hantar mesej anda semula.\n{detail}",
  "error.provider.hermesRefused":
    "Hermes menolak mesej ini sebelum ia bermula. Hantarnya semula. Jika Hermes menolak setiap mesej, mulakan semula OpenBot pada komputer yang menjalankan ejen ini.",
  "error.provider.hermesConnectionLost":
    "Hermes kehilangan sambungannya semasa mesej ini, jadi ia tidak tahu sama ada kerja selesai. Semak perkara yang dilakukan oleh ejen sebelum anda menghantar mesej semula.",
  "error.provider.copilotThinkingRejected":
    "GitHub Copilot tidak dapat menggunakan model ini: model tidak menerima tetapan pemikirannya. Pilih model yang berbeza untuk ejen ini, kemudian hantar mesej anda semula.",
  "error.provider.copilotAnswerIncomplete":
    "Model berhenti sebelum jawapannya lengkap. Hantar mesej anda semula, atau pilih model yang berbeza untuk ejen ini.",
  "error.provider.usageLimitReached": "Akaun telah mencapai had penggunaannya.",
  "error.provider.claudeContextFull":
    "Sembang ini menjadi terlalu panjang untuk Claude. OpenBot memulakan sesi Claude Code baharu dengan sejarah sembang. Cuba lagi.",
  "error.provider.claudeApiKeyNoCredit":
    "Baki kredit kunci API Anthropic terlalu rendah. Pelan Claude tidak membayar permintaan dengan kunci API. Tambahkan kredit dalam Anthropic Console, atau log masuk ke Claude dalam Tetapan dan pilih akaun Claude dalam menu model ejen.",
  "error.provider.claudeAccountNoCredit":
    "Baki kredit akaun Claude anda terlalu rendah. Sesetengah permintaan, seperti mod pantas, menggunakan kredit penggunaan juga apabila pelan Claude anda masih mempunyai baki penggunaan. Tambahkan kredit penggunaan dalam akaun Claude anda, atau pilih model yang berbeza dalam menu model ejen.",
  "error.provider.claudeExternalApiKeyRefused":
    "Claude Code menggunakan kunci API Anthropic yang tidak sah, menggantikan pelan Claude anda. Buang kunci daripada tetapan Claude Code atau pemboleh ubah persekitaran, kemudian mulakan semula OpenBot.",
  "error.provider.claudeCustomEndpointBilling":
    "Claude Code menghantar permintaan ke {host}, bukan ke Anthropic: tetapan Claude Code atau pemboleh ubah persekitaran menetapkan alamat API ini. {host} menolak permintaan kerana baki akaun, bukan kerana pelan Claude anda. Tambahkan dana ke akaun {host} anda, atau pilih model yang berbeza dalam menu model ejen.\n{detail}",
  "error.provider.claudeServiceBlocked":
    "Perkhidmatan Claude menyekat permintaan ini. Ini biasanya masalah sementara di pihak Claude, bukan masalah dengan akaun anda. Hantar mesej semula dalam beberapa minit.",
  "error.provider.foreignReasoning":
    "{provider} tidak menerima penaakulan terdahulu dalam sembang ini, kerana akaun atau kunci API yang berbeza menerimanya. OpenBot memulakan sesi {provider} baharu dengan sejarah sembang. Cuba lagi.",
  "error.provider.blankHistoryText":
    "Model tidak menerima sembang ini, kerana sejarah yang disimpannya mempunyai mesej kosong. OpenBot memulakan sesi {provider} baharu dengan sejarah sembang. Cuba lagi.",
  "error.provider.codexHistoryItemMissing":
    "Codex tidak dapat meneruskan sembang ini, kerana item dalam sejarah yang disimpannya tiada. OpenBot memulakan sesi Codex baharu dengan sejarah sembang. Cuba lagi.",
  "error.provider.codexRequestRefused":
    "{provider} menolak permintaan untuk sembang ini dan tidak memberikan puncanya. Ini boleh berlaku dalam sembang panjang dengan banyak imej. OpenBot memulakan sesi {provider} baharu dengan sejarah sembang. Cuba lagi.",
  "error.provider.codexSafetyBlocked":
    "{provider} menyekat mesej ini kerana peraturan keselamatannya: {reason} Ejen tidak melihat mesej ini sekarang, jadi ia tidak menghentikan mesej anda yang seterusnya. Hantar permintaan anda semula dengan perkataan yang berbeza.",
  "error.provider.codexSafetyBlockedKept":
    "{provider} menyekat mesej ini kerana peraturan keselamatannya: {reason} Jika {provider} juga menyekat mesej anda yang seterusnya, mulakan sembang baharu.",
  "error.provider.claudeSafetyBlocked":
    "{provider} menyekat mesej ini kerana peraturan keselamatannya. Ejen tidak melihat mesej ini sekarang, jadi ia tidak menghentikan mesej anda yang seterusnya. Hantar permintaan anda semula dengan perkataan yang berbeza.",
  "error.provider.claudeSafetyBlockedKept":
    "{provider} menyekat mesej ini kerana peraturan keselamatannya. Jika {provider} juga menyekat mesej anda yang seterusnya, mulakan sembang baharu.",
  "error.provider.codexAudioRefused":
    "Model ini tidak dapat mendengar audio, jadi ia tidak menerima bunyi dalam sembang ini. OpenBot memulakan sesi Codex baharu dengan sejarah sembang. Untuk meneruskan, hantar permintaan anda semula dan minta ejen bekerja tanpa bunyi. Untuk menyemak bunyi, pilih model yang boleh mendengar audio dalam menu model ejen.",
  "error.provider.codexAccountSettingsUnreadable":
    "Codex tidak dapat memuatkan tetapan akaun ChatGPT anda, jadi ejen berhenti. Cuba lagi. Jika ia berhenti lagi, pilih Sambung semula untuk ChatGPT dalam Tetapan pelayan → Penyedia.",
  "error.provider.imageTooSmall":
    "Model tidak menerima imej dalam sembang ini kerana imej terlalu kecil. OpenBot memulakan sesi {provider} baharu dengan sejarah sembang. Cuba lagi.",
  "error.provider.imageTooLarge":
    "Model tidak menerima imej dalam sembang ini kerana imej terlalu besar. OpenBot memulakan sesi {provider} baharu dengan sejarah sembang. Cuba lagi.",
  "error.provider.imageCountLimit":
    "Model tidak menerima sembang ini kerana sembang mempunyai terlalu banyak imej. OpenBot memulakan sesi {provider} baharu dengan sejarah sembang. Cuba lagi.",
  "error.provider.imageCountLimitRepeated":
    "Model tidak menerima sembang ini lagi: ia mempunyai terlalu banyak imej. Satu tugas membuka lebih banyak imej daripada yang diterima oleh model ini, jadi sesi baharu tidak membantu. Pilih Sembang baharu dan minta ejen membuka lebih sedikit imej dalam setiap langkah, atau pilih model yang menerima lebih banyak imej.",
  "error.provider.imageUnreadable":
    "Model tidak dapat membaca imej dalam sembang ini. OpenBot memulakan sesi {provider} baharu dengan sejarah sembang. Cuba lagi. Jika anda menghantar imej, hantar yang berbeza.",
  "error.provider.requestTooLarge":
    "Sembang ini menjadi terlalu besar untuk dihantar kepada model. Imej dalam sembang sering menyebabkan perkara ini. OpenBot memulakan sesi {provider} baharu dengan sejarah sembang. Cuba lagi.",
  "error.provider.opencodeSessionRejected":
    "OpenCode menolak permintaan dan tidak memberikan puncanya. Ini boleh berlaku dalam sembang panjang atau selepas pertukaran model. OpenBot memulakan sesi OpenCode baharu dengan sejarah sembang. Cuba lagi. Jika ralat berterusan, pilih model yang berbeza atau usaha yang lebih rendah.",
  "error.provider.opencodeInputRefused":
    "Model menolak kandungan sembang ini dan tidak memberikan puncanya. Fail dalam sembang, seperti PDF atau imej, boleh menyebabkan perkara ini. OpenBot memulakan sesi OpenCode baharu dengan sejarah sembang. Hantar mesej anda semula tanpa fail, atau pilih model yang berbeza.",
  "error.provider.opencodeCompactionFailed":
    "Model tidak dapat meringkaskan sembang panjang ini untuk membuat ruang dalam tetingkap konteksnya. OpenBot memulakan sesi OpenCode baharu dengan sejarah sembang. Cuba lagi. Jika ralat berterusan, pilih model yang lebih kuat.",
  "error.provider.museMcpStartupFault":
    "Muse tidak dapat memulakan pelayan MCP dan menyekat MCP dalam sesi ini. OpenBot memulakan sesi Muse baharu dengan sejarah sembang. Cuba lagi. Jika ralat berterusan, matikan Kawalan Komputer atau pelayan MCP yang gagal untuk ejen ini.",
  "error.provider.claudeSessionMissing":
    "Claude Code tidak dapat mencari sesi yang disimpan bagi sembang ini. OpenBot memulakan sesi Claude Code baharu dengan sejarah sembang. Cuba lagi.",
  "error.provider.opencodeSessionMissing":
    "OpenCode tidak dapat mencari sesi yang disimpan bagi sembang ini. OpenBot memulakan sesi OpenCode baharu dengan sejarah sembang. Cuba lagi.",
  "error.provider.sessionTurnLimit":
    "Perkhidmatan model hanya membenarkan bilangan giliran yang ditetapkan dalam satu sesi, dan sembang ini telah mencapainya. OpenBot memulakan sesi {provider} baharu dengan sejarah sembang. Cuba lagi.",
  "error.provider.grokSignIn": "Jalankan `grok login` atau tetapkan XAI_API_KEY untuk menggunakan Grok.",
  "error.provider.acpSignInNoStart":
    "Penyedia tidak bermula, jadi log masuk tidak dapat dimulakan. Cuba lagi, atau mulakan semula OpenBot.",
  "error.provider.acpSignInTimedOut": "Log masuk tamat masa.",
  "error.provider.acpSignInStopped": "Log masuk berhenti sebelum ia selesai.",
  "error.provider.geminiNoBrowserUseCode":
    "Komputer ini tiada pelayar untuk log masuk Google. Pilih Log masuk dengan kod, buka pautan pada mana-mana peranti, kemudian tampal kod.",
  "error.provider.geminiBrowserUnavailable":
    "Gemini tidak dapat membuka halaman log masuk. Pasang pelayar dan xdg-utils, kemudian sambung daripada sesi desktop pada hos ini. Pelayan tanpa desktop tidak dapat melengkapkan log masuk ini.",
  "error.provider.geminiBrowserOpenFailed":
    "Gemini tidak dapat membuka halaman log masuk dalam pelayar anda. Semak pelayar lalai anda, kemudian sambung semula.",
  "error.provider.acpSignInFailed": "Log masuk tidak selesai.",
  "error.provider.acpSignInFailedReason": "Log masuk tidak selesai: {reason}",
  "error.provider.acpSignInNetwork":
    "Log masuk tidak dapat menghubungi pelayan penyedia. Semak sambungan rangkaian dan tetapan DNS komputer yang menjalankan OpenBot, kemudian cuba lagi.",
  "error.provider.acpSignOutFailed": "Log keluar tidak selesai.",
  "error.provider.acpSignOutFailedReason": "Log keluar tidak selesai: {reason}",
  "error.provider.acpSignInMethodMissing":
    "Penyedia ini tidak menawarkan log masuk ini pada komputer ini. Kemas kini penyedia, kemudian cuba lagi.",
  "error.provider.httpsSignInLinkOnly": "Hanya pautan log masuk HTTPS boleh dibuka dalam pelayar.",
  "error.provider.geminiKeyRefused":
    "Gemini menolak kunci API yang disimpan. Gantikan atau buang kunci dalam Tetapan, kemudian sambung semula.",
  "error.provider.geminiKeyRateLimited":
    "Gemini menolak permintaan kerana kunci API Gemini yang anda simpan mencapai had kadar atau kuotanya. Kunci digunakan menggantikan pelan Google anda. Tunggu beberapa minit atau pilih model lain, kemudian cuba lagi. Untuk menggunakan pelan Google anda, buang kunci dalam Tetapan.\n{detail}",
  "error.provider.geminiKeyQuotaZero":
    "Kunci API Gemini yang anda simpan tiada kuota untuk model ini. Kunci digunakan menggantikan pelan Google anda. Pilih model lain, atau buang kunci dalam Tetapan untuk menggunakan pelan Google anda.\n{detail}",
  "error.provider.geminiAccountSettingsUnreadable":
    "Gemini tidak dapat membuka fail tetapan akaun ini, jadi ia tidak dapat log masuk. Buang akaun ini dan tambahkannya semula.",
  "error.provider.geminiSettingsUnreadable":
    "Gemini tidak dapat membuka fail tetapannya pada komputer ini, jadi ia tidak dapat log masuk. Keluar daripada aplikasi lain yang menggunakan Gemini, kemudian keluar dan buka OpenBot semula.",
  "error.provider.geminiVerificationRequired":
    "Google mesti mengesahkan akaun anda sebelum Gemini boleh menjawab. Sahkan akaun Google anda dalam pelayar, kemudian hantar mesej anda semula.",
  "error.provider.keyProviderRefused":
    "{provider} menolak kunci API yang disimpan. Gantikan atau buang kunci dalam Tetapan, kemudian cuba lagi.",
  "error.provider.keyProviderNoBalance":
    "Akaun {provider} bagi kunci API yang disimpan tiada baki. Tambahkan kredit ke akaun, kemudian cuba lagi.",
  "error.provider.keyProviderLowCredit":
    "Akaun {provider} bagi kunci API yang disimpan tiada kredit yang mencukupi untuk balasan daripada model ini. Tambahkan kredit ke akaun, atau pilih model yang berbeza, kemudian cuba lagi.",
  "error.provider.modelServiceRefused":
    "Perkhidmatan model menolak permintaan. Pilih model yang berbeza, atau semak akses anda kepada model ini di perkhidmatan tersebut.",
  "error.provider.modelServiceRefusedReason":
    "Perkhidmatan model menolak permintaan: {reason}. Pilih model yang berbeza, atau semak akses anda kepada model ini di perkhidmatan tersebut.",
  "error.provider.messageTooLarge": "OpenBot menghentikan {provider} kerana ia menghantar mesej yang lebih besar daripada {limit} MB.",
  "error.provider.customAgentIdInvalid":
    "ID ejen mestilah huruf kecil, digit atau `-`, dan tidak boleh menjadi ID penyedia terbina dalam.",
  "error.provider.customAgentEnvInvalid":
    "Nama pemboleh ubah mestilah huruf, digit atau `_`, dan tidak bermula dengan digit. Gunakan setiap nama sekali, paling banyak 16 nama.",
  "error.provider.customAgentUsagePromptInvalid": "Perintah penggunaan mestilah satu baris paling banyak 256 aksara.",
  "error.provider.customAgentCommandInvalid":
    "Perintah mestilah laluan penuh, laluan yang bermula dengan ~/, atau nama perintah tanpa ruang.",
  "error.provider.customAgentArgsInvalid": "Argumen tidak boleh mengandungi pemisah baris. Gunakan paling banyak 32 argumen.",
  "error.provider.customAgentWindowsScript":
    "Perintah .cmd atau .bat hanya boleh menerima huruf, nombor dan - _ . , : = @ + / \\ dalam argumennya.",
  "error.provider.customAgentNotFound": "OpenBot tidak dapat mencari {command}. Masukkan laluan penuh perintah tersebut.",
  "error.provider.customAgentCheckTimedOut": "Ejen tidak menjawab dalam 20 saat.",
  "error.provider.customAgentCheckStopped": "Ejen berhenti sebelum ia menjawab.",
  "error.provider.customAgentProtocolVersion": "Ejen menggunakan ACP versi {version}. OpenBot menggunakan versi 1.",
  "error.provider.customAgentCheckFailed": "Ejen tidak menjawab sebagai ejen ACP.",
  "error.provider.customAgentRemoveBusy":
    "Tunggu giliran aktif dan baris gilir selesai sebelum anda membuang ejen tersuai ini.",
  "error.provider.customAgentNone": "Tiada ejen tersuai disimpan.",
  "error.provider.customAgentsUnavailable": "Pelayan ini tidak dapat menukar ejen tersuainya. Kemas kini OpenBot padanya.",
  "error.provider.customAgentMissing": "Ejen tersuai ini tidak disimpan sekarang. Pilih model lain.",
  "error.provider.customAgentSignIn": "Log masuk dengan perintah ejen itu sendiri, kemudian cuba lagi.",
  "error.provider.customAgentsReadOnly":
    "Ejen tersuai yang disimpan telah ditulis oleh versi OpenBot yang lebih baharu, atau fail tidak dapat dibaca. Kemas kini OpenBot untuk menukarnya.",
  "error.provider.customAgentNoSecureStorage":
    "Komputer ini tiada storan selamat, jadi nilai persekitaran tidak dapat disimpan. Buangnya dan cuba lagi.",
  "error.provider.customAgentNotSaved": "Ejen tersuai ini tidak disimpan. Muat semula senarai dan cuba lagi.",
  "error.provider.customAgentWorkspaceOnly": "{reason}. Ruang kerja sahaja menyekat ini. Cuba Akses penuh.",
  "error.provider.customAgentModelsNotListed": "{agent} tidak menyenaraikan modelnya. {reason}",
  "error.provider.customAgentTooMany": "Anda boleh menyimpan paling banyak {count} ejen tersuai.",
  "error.provider.customAgentEnvValueMissing": "Masukkan nilai untuk {name}.",
  "error.provider.off": "{provider} dimatikan dalam OpenBot. Hidupkannya dalam tetapan penyedia dahulu.",
  "error.provider.inUse": "Satu ejen menggunakan {provider}. Tukar modelnya sebelum anda mematikan penyedia ini.",
  "error.provider.useBusy": "Tunggu semakan penyedia atau log masuk selesai, kemudian cuba lagi.",
  "error.provider.useSettingsReadOnly":
    "Tetapan penyedia yang disimpan tidak dapat dibaca. Kemas kini OpenBot sebelum anda menukarnya.",
  "error.provider.useChangeFailed": "OpenBot tidak dapat menukar tetapan penyedia.",
  "error.provider.accountsUnsupported": "{provider} hanya boleh menyimpan satu akaun.",
  "error.provider.accountPoolUnsupported":
    "{provider} tidak boleh berkongsi ejen merentas akaun. Pilih akaun setiap ejen.",
  "error.provider.accountNeedsConnection": "Sambungkan {provider} sebelum anda menambahkan akaun lain.",
  "error.provider.usageResetUnsupported": "{provider} tidak dapat menetapkan semula had penggunaan.",
  "error.provider.signOutUnsupported": "OpenBot tidak dapat memutuskan log masuk {provider}.",
  "error.provider.usageResetNotConnected": "Log masuk ke akaun {provider} ini semula sebelum anda menetapkan semula penggunaannya.",
  "error.provider.accountLimit": "{provider} boleh menyimpan paling banyak {limit} akaun.",
  "error.provider.accountNotFound": "Akaun {provider} ini tiada pada komputer ini. Muat semula dan cuba lagi.",
  "error.provider.accountAlreadyAdded": "Akaun {provider} ini sudah disambungkan.",
  "error.provider.accountDefault": "Akaun {provider} pertama tidak boleh dibuang.",
  "error.provider.accountUsesKey":
    "Akaun {provider} ini menggunakan kunci API yang disimpan dan tiada log masuk. Tukar kunci dalam Tetapan pelayan → Penyedia.",
  "error.provider.accountNeedsKey":
    "Akaun {provider} selepas yang pertama menggunakan kunci API. Kemas kini OpenBot pada peranti ini, kemudian cuba lagi.",
  "error.provider.accountKeyRefused": "{provider} tidak menerima kunci API ini. Semak kunci, kemudian cuba lagi.",
  "error.provider.accountKeyUnreachable":
    "OpenBot tidak dapat menghubungi {provider} untuk menyemak kunci API. Semak sambungan internet, kemudian cuba lagi.",
  "error.provider.accountKeySignedOut":
    "{provider} tidak lagi menerima kunci API akaun ini. Berikan kunci baharu kepada akaun.",
  "error.provider.accountInUse": "Ejen pada akaun ini sedang bekerja. Cuba lagi apabila ejen berhenti.",
  "error.provider.accountsReadOnly":
    "Akaun penyedia yang disimpan tidak dapat dibaca. Kemas kini OpenBot sebelum anda menukarnya.",
  "error.provider.accountSignedOut": "Akaun {provider} ini telah log keluar. Log masuk semula.",
  "error.provider.sessionSettingUnavailable": "Tetapan ini tidak tersedia dalam sesi penyedia semasa.",
  "error.provider.sessionSettingInvalid": "Nilai ini tidak tersedia untuk tetapan tersebut.",
  "error.provider.sessionSettingsBusy": "Tunggu giliran semasa selesai sebelum menukar tetapan sesi.",
  "error.provider.sessionSettingsTimedOut": "Sesi ejen tidak menjawab tepat pada masanya. Cuba lagi.",
  "error.provider.piOutdated": "Pi {version} terlalu lama. Pasang Pi 1.1.0 atau lebih baharu untuk sokongan RPC asli dan MCP.",
  "error.provider.nativeMissing": "{provider} CLI belum dipasang. Muat turunnya dalam Tetapan.",
  "error.provider.nativeNotStarted":
    "OpenBot menemui {provider} yang anda pasang, tetapi ia tidak bermula. Kemas kini atau pasang semula {provider} anda, kemudian cuba lagi.",
  "error.provider.nativeManagedNotStarted":
    "{provider} tidak bermula pada komputer yang menjalankan pelayan ini. Mulakan semula OpenBot pada komputer itu. Jika ia masih tidak bermula, pilih Bantuan > Laporkan masalah.",
  "error.provider.nativeVersionUnreadable": "Versi {provider} CLI tidak dapat dibaca.",
  "error.provider.piSessionBusy": "Tunggu giliran Pi semasa selesai.",
  "error.provider.acpSessionBusy": "{provider} masih menyelesaikan giliran yang dihentikan. Cuba lagi sebentar lagi.",
  "error.provider.acpSettingsConflict": "{provider} menukar sembang ini semasa OpenBot menggunakan tetapannya. Cuba lagi.",
  "error.provider.acpSessionStale":
    "{provider} tidak dapat memuatkan versi terkini sembang ini. Hantar mesej anda semula.",
  "error.provider.acpModelNotOffered":
    "{provider} tidak menawarkan {model} sekarang. Pilih model lain untuk ejen ini, kemudian cuba lagi.",
  "error.provider.piStopped": "Pi tidak berjalan. Sambungkan Pi dan cuba lagi.",
  "error.provider.piStartTimeout": "{provider} mengambil masa terlalu lama untuk bermula. Mulakan semula {provider} untuk mencuba lagi.",
  "error.provider.piSessionMissing": "Fail sesi Pi tidak tersedia pada komputer ini.",
  "error.provider.piResumeCancelled": "Pi membatalkan sambung semula sesi. Cuba lagi.",
  "error.provider.piSessionIdentity": "Pi mengembalikan sesi yang berbeza. Sesi yang disimpan tidak digantikan.",
  "error.provider.piExtensionFailed":
    "Pi berhenti kerana ia tidak dapat memuatkan sambungan. Buang atau kemas kini sambungan ini, kemudian cuba lagi. {detail}",
  "error.provider.piThreadStopped": "Pi berhenti secara tidak dijangka sebelum ia menyiapkan giliran ini. Hantar mesej untuk meneruskan.",
  "error.provider.piModelInvalid": "Pilih model Pi yang menyertakan penyedianya.",
  "error.provider.piToolInvalid": "Alat mengembalikan hasil yang tidak sah.",
  "error.provider.piSignIn": "Gunakan /login dalam Pi pada komputer hos. Tutup Pi apabila log masuk selesai.",
  "error.provider.museBusy": "Sesi Muse sedang sibuk.",
  "error.provider.museStopped": "Klien Muse tidak berjalan.",
  "error.provider.museUnexpectedProvider": "Muse mengembalikan penyedia model yang tidak dijangka.",
  "error.provider.museNoActiveTurn": "Muse tiada giliran aktif untuk diarahkan.",
  "error.provider.museInvalidProtocol": "Muse mengembalikan respons protokol yang tidak sah.",
  "error.provider.museNotStarted": "Muse tidak bermula.",
  "error.provider.museNativeWindows": "Muse memerlukan boleh laku asli pada Windows.",
  "error.provider.museStartTimeout": "Permulaan Muse tamat masa.",
  "error.provider.museStartStopped": "Muse berhenti semasa permulaan.",
  "error.provider.museProtocolVersion": "Versi protokol Muse tidak disokong.",
  "error.provider.museHistoryRequired": "Muse mesti mengekalkan sejarah sesi.",
  "error.provider.museRequestUnsupported": "Permintaan pelayan Muse tidak disokong.",
  "error.provider.museConnectionFailed":
    "Sambungan Muse gagal. Sambung semula perbualan untuk memulihkan sejarahnya yang disimpan.",
  "error.provider.museUnknownSession": "Sesi Muse tidak dikenali.",
  "error.provider.museInvalidToolResult": "Hasil alat OpenBot tidak sah.",
  "error.provider.museMcpRequired": "Muse mesti menyokong pelayan MCP sesi.",
  "error.provider.museSessionMismatch": "Muse mengembalikan sesi yang berbeza.",
  "error.provider.museCompactRejected": "Muse tidak menerima pemadatan.",
  "error.provider.museTurnMismatch": "Muse mengembalikan giliran yang berbeza.",
  "error.provider.museHistoryMismatch": "Sejarah Muse merentasi sesi.",
  "error.provider.museRecoveryFailed": "Muse tidak dapat memulihkan acara yang hilang.",
  "error.provider.museHistoryStalled": "Kursor sejarah Muse tidak mara.",
  "error.provider.museApprovalUnavailable": "Muse tidak menawarkan respons kelulusan ini.",
  "error.provider.museHistoryOwner": "Sejarah Muse milik sesi lain.",
  "error.provider.museHistoryMissing": "Muse tidak mengembalikan sejarah sesi.",
  "error.provider.museEmptyInput": "Muse memerlukan teks atau imej.",
  "error.provider.museMethodUnsupported": "Muse tidak menyokong {method}.",
  "error.provider.museTurnFailed": "Giliran Muse gagal.",
  "error.provider.museModelUnavailable":
    "Muse tidak dapat menggunakan model ini. Muse mungkin tidak tersedia di negara tempat ejen ini berjalan, atau akaun ini tiada akses kepada model. Pilih model lain, kemudian cuba lagi.\n{detail}",
  "error.provider.museSavedKeyFailed":
    "Muse tidak dapat melengkapkan permintaan ini. Muse menggunakan kunci API Meta yang anda simpan, bukan log masuk anda. Gantikan kunci, atau buangnya dalam Tetapan untuk menggunakan log masuk anda.\n{detail}",
  "error.provider.museProfileUnsupported":
    "Muse tidak dapat menjana profil tanpa akses kepada alat luaran. Gunakan penyedia lain untuk menjana profil, kemudian pilih Muse untuk ejen.",
  "error.provider.museAuthUnverified":
    "Pengesahan Muse tidak disahkan. Sambung pada komputer hos, atau tetapkan kunci API Meta.",
  "error.provider.museSignIn": "Log masuk ke Muse pada komputer hos untuk meneruskan.",
  "error.provider.inceptionSignIn": "Tambahkan kunci API Inception untuk meneruskan.",
  "error.provider.deepseekSignIn": "Tambahkan kunci API DeepSeek untuk meneruskan.",
  "error.provider.openrouterSignIn": "Tambahkan kunci API OpenRouter untuk meneruskan.",
  "error.provider.terminalLoginFailed":
    "Terminal log masuk tidak dapat dibuka. Buka CLI penyedia pada hos ini dan log masuk di sana, kemudian muat semula penyedia.",
  "error.provider.nativeArchiveInvalid": "Muat turun penyedia tidak mengandungi pemasangan yang sah.",
  "error.provider.nativeChecksum": "Pemasangan penyedia tidak lulus semakan integritinya.",
  "error.provider.registryUnavailable": "Pendaftaran ACP tidak tersedia. Cuba lagi.",
  "error.provider.registryInvalid": "Pendaftaran ACP mengembalikan data yang tidak sah.",
  "error.provider.registryMissing": "Ejen ini tiada dalam pendaftaran ACP.",
  "error.provider.registryBusy": "Pemasangan sedang dijalankan untuk ejen ini.",
  "error.provider.registryCancelled": "Pemasangan ejen telah dibatalkan.",
  "error.provider.registryPrerequisite": "Pasang {tool} pada hos sebelum anda memasang ejen ini.",
  "error.provider.registryBindingChanged": "Ejen tersuai berubah semasa pemasangan. Cuba lagi.",
  "error.provider.registryInstallFailed": "Pemasangan ejen gagal. Pemasangan sebelumnya tidak berubah.",
  "error.provider.hermesInstallFailed": "Hermes Agent tidak dipasang. Cuba lagi, atau gunakan panduan pemasangan.",
  "error.provider.hermesNeedsGitCurl": "Hermes Agent memerlukan git dan curl. Pasangkannya, kemudian cuba lagi.",
  "error.provider.registryRemoveBusy":
    "Tunggu pemasangan ejen dan kerja ACP aktif selesai sebelum anda membuangnya.",
} as const satisfies PartialTranslation<typeof source>;
