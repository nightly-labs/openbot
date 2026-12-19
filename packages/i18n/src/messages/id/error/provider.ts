import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/provider";

export const messages = {
  "error.provider.mcpConfig":
    "OpenBot tidak dapat mendaftarkan server MCP di konfigurasi Codex. Pastikan config.toml Codex Anda valid dan dapat ditulisi, lalu mulai ulang OpenBot.",
  "error.provider.computerUseConfig":
    "OpenBot tidak dapat mendaftarkan Kontrol Komputer di konfigurasi Codex. Pastikan config.toml Codex Anda valid dan dapat ditulisi, lalu mulai ulang OpenBot. Anda dapat menonaktifkan Kontrol Komputer di pengaturan rekan tim untuk melanjutkan tanpa fitur ini.",
  "error.provider.codexUnresponsive": "Codex berhenti merespons, jadi OpenBot menghentikan prosesnya.",
  "error.provider.acpUnresponsive": "{provider} tidak menjawab tepat waktu, jadi OpenBot menghentikan prosesnya.",
  "error.provider.acpSignInLost":
    "{provider} kehilangan status masuknya, jadi OpenBot menghentikan prosesnya. Kirim ulang pesan Anda.",
  "error.provider.acpRefusedUntilRestart":
    "{provider} menolak sebuah pesan, jadi OpenBot menghentikan prosesnya. Kirim ulang pesan Anda.",
  "error.provider.acpServerLost": "{provider} kehilangan koneksinya. Kirim ulang pesan Anda.",
  "error.provider.acpServerLostEnded": "{provider} kehilangan koneksinya, jadi OpenBot menghentikan prosesnya.",
  "error.provider.acpSettingsTimedOut": "{provider} tidak menjawab tepat waktu. Coba lagi sebentar lagi.",
  "error.provider.acpPlanUsedUp":
    "{provider} menyatakan bahwa paket Anda sudah habis. Pilih model lain, atau upgrade paket {provider} Anda.",
  "error.provider.acpMcpNotLoaded":
    "{provider} tidak memuat alat OpenBot, jadi agen ini tidak dapat menggunakannya atau menjangkau rekan timnya. Kebijakan tim {provider} dapat memblokir server MCP lokal. Minta admin tim Anda untuk mengizinkannya, lalu coba lagi.",
  "error.provider.acpToolsNotLoaded":
    "{provider} menjalankan pesan ini tanpa alat OpenBot, jadi agen tidak dapat menjangkau rekan timnya, menggunakan browser, atau melampirkan file. Coba lagi.",
  "error.provider.acpOwnMcpServerFailed":
    "{provider} tidak dapat memulai server MCP {name}, jadi balasan terhenti. Server ini ada di pengaturan {provider} Anda sendiri, bukan di OpenBot. Hapus atau perbaiki server tersebut di sana, lalu mulai chat baru.",
  "error.provider.endpointsReadOnly":
    "Endpoint yang tersimpan ditulis oleh versi OpenBot yang lebih baru, atau file-nya tidak dapat dibaca. Perbarui OpenBot untuk mengubahnya.",
  "error.provider.endpointNoSecureStorage":
    "Komputer ini tidak memiliki penyimpanan aman, jadi kunci API atau header tidak dapat disimpan. Hapus keduanya, atau gunakan endpoint yang tidak memerlukan kredensial.",
  "error.provider.endpointDuplicate":
    "Endpoint dengan ID penyedia ini sudah tersimpan. Hapus terlebih dahulu, atau gunakan ID lain.",
  "error.provider.endpointNotSaved": "Endpoint ini tidak tersimpan. Muat ulang daftar, lalu coba lagi.",
  "error.provider.endpointKeyForNewAddress":
    "Alamat memiliki host atau port baru. Masukkan lagi kunci API dan header agar yang tersimpan tidak dikirim ke alamat tersebut.",
  "error.provider.endpointSecretUnreadable":
    "Komputer ini tidak dapat membaca kunci API dan header yang tersimpan. Masukkan lagi kunci API dan header agar tidak ada yang hilang.",
  "error.provider.discoveryTimeout": "{host} tidak menjawab tepat waktu.",
  "error.provider.discoveryUnreachable": "OpenBot tidak dapat terhubung ke {host}.",
  "error.provider.discoveryRedirect": "{host} mengirim pengalihan. Masukkan alamat akhir server.",
  "error.provider.discoveryRefused": "{host} menolak permintaan. Periksa kunci API dan header.",
  "error.provider.discoveryHttp": "{host} menjawab dengan HTTP {status}.",
  "error.provider.discoveryTooLarge": "Daftar model dari {host} terlalu besar.",
  "error.provider.discoveryInvalid": "{host} tidak mengirim daftar model yang kompatibel dengan OpenAI.",
  "error.provider.detectionSettingsReadOnly":
    "Pengaturan deteksi ditulis oleh versi OpenBot yang lebih baru, atau file-nya tidak dapat dibaca. Perbarui OpenBot untuk mengubahnya.",
  "error.provider.detectionEntryInvalid":
    "Alamat harus berupa URL http:// atau https:// tanpa kata sandi, dan folder harus berupa path absolut.",
  "error.provider.detectionEntriesTooMany": "Terlalu banyak alamat atau folder.",
  "error.provider.credentialFileUnreadable": "File kredensial penyedia tidak dapat dibaca.",
  "error.provider.credentialFileTooLarge": "File kredensial penyedia terlalu besar.",
  "error.provider.environmentNameInvalid":
    "{name} bukan nama variabel yang valid. Gunakan huruf, angka, dan _, dan jangan diawali angka.",
  "error.provider.environmentNameReserved": "OpenBot sudah menetapkan {name} untuk penyedia ini. Hapus variabel ini.",
  "error.provider.environmentNameDuplicate": "{name} ada di daftar lebih dari satu kali.",
  "error.provider.environmentValueTooLong": "Nilai {name} terlalu panjang.",
  "error.provider.environmentTooMany": "Penyedia dapat memiliki paling banyak {limit} variabel.",
  "error.provider.environmentSecretsTooLarge":
    "Total nilai sensitif terlalu panjang. Simpan nilai yang lebih pendek atau lebih sedikit.",
  "error.provider.archiveSpecialFile": "Arsip runtime berisi tautan atau file khusus.",
  "error.provider.archiveUnsafePath": "Arsip runtime berisi path yang tidak aman.",
  "error.provider.runtimeSpecialFile": "Runtime berisi tautan atau file khusus.",
  "error.provider.codexArchivePath": "Arsip Codex memiliki path yang tidak terduga.",
  "error.provider.codexVersionUnexpected": "Versi runtime Codex tidak terduga.",
  "error.provider.claudeArchivePath": "Arsip Claude memiliki path yang tidak terduga.",
  "error.provider.claudePackageMismatch": "Paket Claude tidak cocok dengan katalog runtime.",
  "error.provider.claudeChecksum": "Checksum runtime Claude tidak cocok.",
  "error.provider.claudeLicenseChecksum": "Checksum lisensi Claude tidak cocok.",
  "error.provider.opencodeArchivePath": "Arsip OpenCode memiliki path yang tidak terduga.",
  "error.provider.opencodePackageMismatch": "Paket OpenCode tidak cocok dengan katalog runtime.",
  "error.provider.opencodeChecksum": "Checksum runtime OpenCode tidak cocok.",
  "error.provider.opencodeLicenseChecksum": "Checksum lisensi OpenCode tidak cocok.",
  "error.provider.grokChecksum": "Checksum runtime Grok tidak cocok.",
  "error.provider.grokLicenseChecksum": "Checksum lisensi Grok tidak cocok.",
  "error.provider.grokNoticesChecksum": "Checksum pemberitahuan Grok tidak cocok.",
  "error.provider.bunArchivePath": "Arsip Bun memiliki path yang tidak terduga.",
  "error.provider.bunPackageMismatch": "Paket Bun tidak cocok dengan katalog runtime.",
  "error.provider.bunChecksum": "Checksum runtime Bun tidak cocok.",
  "error.provider.bunLicenseChecksum": "Checksum lisensi Bun tidak cocok.",
  "error.provider.bunxDamaged": "Runner pengelola paket Bun tidak ada atau rusak.",
  "error.provider.releaseSourcesUnreachable":
    "OpenBot tidak dapat menjangkau sumber rilis penyedia. Periksa koneksi, lalu coba lagi.",
  "error.provider.runtimesUnsupported": "Runtime penyedia tidak tersedia di platform ini.",
  "error.provider.closing": "OpenBot sedang ditutup.",
  "error.provider.removeWhileOn": "Nonaktifkan penyedia sebelum menghapus unduhannya.",
  "error.provider.removeWhileDownloading": "Tunggu hingga unduhan selesai, lalu hapus.",
  "error.provider.removeIncomplete":
    "Ada program yang menggunakan beberapa file CLI ini. Tutup program tersebut, lalu coba lagi.",
  "error.provider.removeDownloadsFailed": "Tidak dapat menghapus unduhan CLI {providers}.",
  "error.provider.cliOverride": "Hapus penggantian path CLI eksplisit sebelum memperbarui di OpenBot.",
  "error.provider.runtimeUpdateIncomplete": "Pembaruan runtime tidak selesai.",
  "error.provider.downloadHttp": "Unduhan runtime gagal dengan HTTP {status}.",
  "error.provider.downloadNoData": "Unduhan runtime tidak menghasilkan data.",
  "error.provider.downloadStalled":
    "Unduhan berhenti karena tidak ada data yang diterima selama satu menit. Periksa koneksi internet, lalu coba lagi.",
  "error.provider.downloadUnreachable": "Sebuah file runtime tidak terunduh. Periksa koneksi internet, lalu coba lagi.",
  "error.provider.downloadSize": "Unduhan runtime memiliki ukuran yang tidak terduga.",
  "error.provider.downloadIntegrity": "Unduhan runtime gagal dalam pemeriksaan integritas.",
  "error.provider.runtimeReplacing": "Runtime tidak dapat diinstal karena instans lain sedang menggantinya.",
  "error.provider.runtimeFilesInUse":
    "Runtime tidak dapat diinstal karena program lain sedang membuka file-nya. Tutup program tersebut, lalu coba lagi.",
  "error.provider.runtimeInstallFailed":
    "Unduhan selesai, tetapi OpenBot tidak dapat menginstal file-nya. Software antivirus atau program lain dapat memblokirnya. Coba lagi.",
  "error.provider.runtimeSetupFailed": "OpenBot tidak dapat menyelesaikan penyiapan. Coba lagi.",
  "error.provider.metadataHttp": "Unduhan metadata runtime gagal dengan HTTP {status}.",
  "error.provider.metadataIntegrity": "Metadata runtime gagal dalam pemeriksaan integritas.",
  "error.provider.diskSpace": "Ruang disk kosong tidak cukup untuk penyedia ini.",
  "error.provider.unexpectedVersion": "Runtime penyedia mengembalikan versi yang tidak terduga.",
  "error.provider.metadataNoData": "Unduhan metadata runtime tidak menghasilkan data.",
  "error.provider.metadataTooLarge": "Metadata runtime terlalu besar.",
  "error.provider.requestFailed": "OpenBot tidak dapat mengunduh {url}. {reason}",
  "error.provider.installRecordMismatch": "Catatan instalasi runtime tidak cocok.",
  "error.provider.runtimeChecksum": "Checksum runtime penyedia tidak cocok.",
  "error.provider.codexReleaseShape": "Rilis Codex memiliki struktur yang tidak terduga.",
  "error.provider.codexReleaseNoDownload":
    "Rilis Codex tidak memiliki unduhan yang dapat diverifikasi untuk komputer ini.",
  "error.provider.claudeReleaseShape": "Rilis Claude memiliki struktur yang tidak terduga.",
  "error.provider.grokReleaseVersion": "Rilis Grok memiliki versi yang tidak terduga.",
  "error.provider.blockedListShape": "Daftar versi yang diblokir memiliki struktur yang tidak terduga.",
  "error.provider.releaseNoDownload": "Rilis {name} tidak memiliki unduhan yang dapat diverifikasi.",
  "error.provider.releaseSizeUnknown": "Ukuran unduhan rilis tidak diketahui.",
  "error.provider.releaseMetadataNotObject": "Metadata rilis bukan objek JSON.",
  "error.provider.releaseCheckHttp": "Pemeriksaan rilis gagal dengan HTTP {status}.",
  "error.provider.releaseMetadataTooLarge": "Metadata rilis terlalu besar.",
  "error.provider.idInvalid": "ID penyedia harus terdiri dari huruf kecil, angka, `-`, atau `_`.",
  "error.provider.baseUrlInvalid": "URL dasar bukan URL.",
  "error.provider.baseUrlProtocol": "URL dasar harus diawali http:// atau https://.",
  "error.provider.baseUrlCredentials":
    "URL dasar tidak boleh berisi nama pengguna atau kata sandi. Masukkan kredensial di header.",
  "error.provider.modelsRequired": "Minimal satu model diperlukan.",
  "error.provider.modelsTooMany": "Terlalu banyak model.",
  "error.provider.modelIdCharacter": "ID model memiliki karakter yang tidak dapat digunakan.",
  "error.provider.modelIdDuplicate": "Dua model memiliki ID yang sama.",
  "error.provider.contextWindowInvalid":
    "Jendela konteks model harus berupa bilangan bulat token dari {min} hingga {max}.",
  "error.provider.maxOutputInvalid": "Output maksimum model harus berupa bilangan bulat token dari {min} hingga {max}.",
  "error.provider.reasoningEffortsInvalid": "Tingkat penalaran model tidak valid.",
  "error.provider.inputsInvalid": "Jenis input model tidak valid.",
  "error.provider.headersTooMany": "Terlalu banyak header.",
  "error.provider.headerNameCharacter": "Nama header memiliki karakter yang tidak diizinkan HTTP.",
  "error.provider.headerNameTooLong": "Nama header terlalu panjang.",
  "error.provider.headerNameDuplicate": "Dua header memiliki nama yang sama.",
  "error.provider.headerValueInvalid": "Nilai header tidak ada atau terlalu panjang.",
  "error.provider.headerValueMissing": "Header {name} memerlukan nilai.",
  "error.provider.apiKeyTooLong": "Kunci API terlalu panjang.",
  "error.provider.localOnly": "Penyedia hanya dapat diubah di komputer yang menjalankan agen.",
  "error.provider.keyRequired": "Kunci penyedia wajib diisi.",
  "error.provider.keyTooLong": "Kunci penyedia terlalu panjang.",
  "error.provider.keyInvalidCharacters": "Kunci penyedia berisi spasi atau karakter yang tidak boleh ada dalam kunci.",
  "error.provider.noModel": "Penyedia yang dipilih tidak memiliki model yang tersedia.",
  "error.provider.noModelNamed": "{provider} tidak memiliki model yang tersedia.",
  "error.provider.acpModelsNotLoaded": "{provider} tidak dapat memuat modelnya. Kirim ulang pesan Anda.",
  "error.provider.acpNoModels":
    "ACP CLI tidak menawarkan model ACP apa pun. OpenBot tidak akan menebak model cadangan.",
  "error.provider.endpointRemoveBusy":
    "Tunggu hingga giliran aktif dan antrean selesai sebelum menghapus endpoint ini.",
  "error.provider.codexOutdated": "Codex CLI {version} terlalu lama. OpenBot memerlukan 0.156.0 atau yang lebih baru.",
  "error.provider.codexNotStarted": "Codex CLI ditemukan tetapi tidak dapat dimulai.",
  "error.provider.codexNotStartedHint":
    "Codex CLI ditemukan tetapi tidak dapat dimulai. Jalankan `codex --version` di terminal baru.",
  "error.provider.codexManagedNotStarted": "ChatGPT sudah diunduh tetapi tidak dapat dimulai. Unduh lagi di OpenBot.",
  "error.provider.codexMissing": "ChatGPT belum diunduh. Unduh di OpenBot untuk melanjutkan.",
  "error.provider.claudeOutdated":
    "Claude Code {version} terlalu lama. OpenBot memerlukan 2.1.232 atau yang lebih baru.",
  "error.provider.claudeNotStarted": "Claude CLI ditemukan tetapi tidak dapat dimulai.",
  "error.provider.claudeNotStartedHint":
    "Claude CLI ditemukan tetapi tidak dapat dimulai. Jalankan `claude --version` di terminal baru.",
  "error.provider.claudeManagedNotStarted": "Claude sudah diunduh tetapi tidak dapat dimulai. Unduh lagi di OpenBot.",
  "error.provider.claudeMissing": "Claude belum diunduh. Unduh di OpenBot untuk melanjutkan.",
  "error.provider.grokOutdated": "Grok CLI {version} terlalu lama. OpenBot memerlukan 1.0.5 atau yang lebih baru.",
  "error.provider.grokNotStarted": "Grok CLI ditemukan tetapi tidak dapat dimulai.",
  "error.provider.grokNotStartedHint":
    "Grok CLI ditemukan tetapi tidak dapat dimulai. Jalankan `grok --version` di terminal baru.",
  "error.provider.grokMissing": "Grok belum diunduh. Unduh di OpenBot untuk melanjutkan.",
  "error.provider.opencodeNotStarted": "OpenCode tidak dapat dimulai. Jalankan `opencode --version` di terminal.",
  "error.provider.opencodeMissing": "OpenCode belum diunduh. Unduh di OpenBot untuk melanjutkan.",
  "error.provider.codexVersionUnreadable": "Tidak dapat membaca versi Codex CLI.",
  "error.provider.claudeVersionUnreadable": "Tidak dapat membaca versi Claude CLI.",
  "error.provider.grokVersionUnreadable": "Tidak dapat membaca versi Grok CLI.",
  "error.provider.opencodeVersionUnreadable": "Tidak dapat membaca versi OpenCode CLI.",
  "error.provider.bunVersionUnreadable": "Tidak dapat membaca versi runtime Bun.",
  "error.provider.connectBeforeProfile": "Hubungkan penyedia yang dipilih sebelum membuat profil.",
  "error.provider.cliNotReady": "{provider} CLI belum siap atau belum masuk.",
  "error.provider.cliTimedOut":
    "{provider} tidak menjawab tepat waktu. Komputer mungkin sedang sibuk. OpenBot akan mencoba lagi.",
  "error.provider.cliTimedOutRefresh":
    "{provider} tidak menjawab tepat waktu. Komputer mungkin sedang sibuk. Muat ulang penyedia untuk mencoba lagi.",
  "error.provider.stoppedBeforeStart": "{provider} berhenti sebelum pesan ini dimulai. Kirim ulang pesan.",
  "error.provider.sessionStartTimedOut":
    "{provider} tidak membuka chat baru tepat waktu, jadi pesan ini tidak dimulai. Di komputer yang menjalankan OpenBot, buka Penyedia, pilih {provider}, lalu klik Mulai ulang. Kemudian coba lagi.",
  "error.provider.sessionResumeTimedOut":
    "{provider} tidak membuka chat ini tepat waktu, jadi pesan ini tidak dimulai. Di komputer yang menjalankan OpenBot, buka Penyedia, pilih {provider}, lalu klik Mulai ulang. Kemudian coba lagi.",
  "error.provider.acpSessionOpenTimedOut":
    "{provider} tidak membuka chat ini tepat waktu, jadi pesan ini tidak dimulai. Kirim ulang pesan.",
  "error.provider.serviceUnreachable":
    "{provider} tidak dapat terhubung ke layanannya. Periksa koneksi internet Anda. OpenBot akan mencoba lagi.",
  "error.provider.serviceUnreachableRefresh":
    "{provider} tidak dapat terhubung ke layanannya. Periksa koneksi internet Anda, lalu muat ulang penyedia.",
  "error.provider.serviceUnreachableTryAgain":
    "{provider} tidak dapat terhubung ke layanannya. Periksa koneksi internet Anda, lalu coba lagi.",
  "error.provider.acpStartTimedOut":
    "{provider} tidak selesai dimulai dalam {seconds} detik. Komputer mungkin sedang sibuk.",
  "error.provider.acpModelsTimedOut":
    "{provider} tidak menampilkan daftar modelnya dalam {seconds} detik. Komputer mungkin sedang sibuk.",
  "error.provider.startStopped":
    "{provider} gagal dimulai beberapa kali berturut-turut, jadi OpenBot berhenti mencoba. Muat ulang penyedia untuk mencoba lagi.",
  "error.provider.startPaused":
    "{provider} gagal dimulai beberapa kali berturut-turut. OpenBot akan mencoba lagi pada pesan atau rutinitas berikutnya. Untuk mencoba sekarang, muat ulang penyedia.",
  "error.provider.tempDiskSpace":
    "{provider} memerlukan ruang disk kosong minimal 1 GB untuk dimulai. Kosongkan ruang, lalu muat ulang penyedia.",
  "error.provider.noCodeSignIn": "{provider} tidak dapat dimasuki dengan kode.",
  "error.provider.codeLoginNoLink": "Penyedia tidak menampilkan tautan masuk. Coba lagi.",
  "error.provider.hostSignInEnded": "{provider} tidak menyelesaikan proses masuk. Coba lagi.",
  "error.provider.codeLoginNotWaiting": "Tidak ada proses masuk yang menunggu kode. Mulai proses masuk lagi.",
  "error.provider.codeLoginBadCode": "Tempel kode yang ditampilkan di halaman masuk.",
  "error.provider.codeLoginRefused": "Penyedia tidak menerima kode tersebut. Mulai proses masuk lagi.",
  "error.provider.codeLoginUnsupported":
    "Server ini tidak dapat masuk dengan kode yang ditempel. Masuk di komputer server, melalui browser-nya.",
  "error.provider.claudeLoginNotSaved":
    "Claude tidak dapat menyimpan status masuknya di Mac. Mulai ulang Mac yang menjalankan OpenBot, lalu hubungkan Claude lagi.",
  "error.provider.cliBusyRetry": "{provider} CLI sedang memproses giliran. Tunggu hingga selesai, lalu coba lagi.",
  "error.provider.cliSigningIn": "{provider} CLI sedang masuk. Selesaikan atau batalkan proses masuk, lalu perbarui.",
  "error.provider.cliBusyUpdate": "{provider} CLI sedang memproses giliran. Tunggu hingga selesai, lalu perbarui.",
  "error.provider.cliSelectFailed": "OpenBot tidak dapat memilih CLI terkelola yang terinstal.",
  "error.provider.noAuthenticatedAccount": "{provider} tidak mengembalikan akun yang terautentikasi.",
  "error.provider.codexModelProvider":
    "Codex di komputer ini menggunakan penyedia model lain, dan penyedia tersebut tidak menggunakan akun ChatGPT atau kunci API OpenAI. Agen ChatGPT kini dapat menggunakan penyedia tersebut. Untuk menggunakan akun ChatGPT Anda, kembalikan penyedia model Codex ke OpenAI.",
  "error.provider.signInExpired": "Sesi masuk {provider} Anda telah kedaluwarsa. Masuk lagi untuk melanjutkan.",
  "error.provider.cliActivateFailed": "OpenBot tidak dapat mengaktifkan CLI terkelola.",
  "error.provider.noMainlandChinaSignIn": "{provider} tidak menyediakan metode masuk untuk Tiongkok daratan.",
  "error.provider.cliNewVersionNotStarted": "Versi baru tidak dapat dimulai.",
  "error.provider.cliBusyReconnect":
    "{provider} CLI sedang memproses giliran. Tunggu hingga selesai, lalu hubungkan ulang.",
  "error.provider.cliBusySignOut": "{provider} CLI sedang memproses giliran. Tunggu hingga selesai, lalu putuskan.",
  "error.provider.opencodeCredentialsRejected":
    "Penyedia model menolak kunci API. Perbaiki kunci OpenCode di Pengaturan, atau kunci penyedia dengan `opencode auth login`. Lalu coba lagi atau pilih model lain.\n{detail}",
  "error.provider.opencodeAuthRequired":
    'OpenCode belum masuk ke penyedia model "{provider}". Pilih model dengan label Gratis, atau hubungkan penyedia: tempel kunci OpenCode Go di pengaturan OpenCode, atau jalankan `opencode auth login` di terminal. Lalu coba lagi.',
  "error.provider.opencodeAuthRequiredUnknown":
    "OpenCode belum masuk ke penyedia model ini. Pilih model dengan label Gratis, atau hubungkan penyedia: tempel kunci OpenCode Go di pengaturan OpenCode, atau jalankan `opencode auth login` di terminal. Lalu coba lagi.",
  "error.provider.opencodeProviderRefused":
    'Penyedia model "{provider}" menolak permintaan. OpenCode memiliki kunci untuk penyedia ini, jadi penyebabnya mungkin jaringan Anda: beberapa penyedia memblokir VPN, proxy, atau negara tertentu. Nonaktifkan VPN atau gunakan jaringan lain, lalu coba lagi. Jika error berlanjut, kuncinya mungkin salah: jalankan `opencode auth login` di terminal dan masukkan kunci lagi.',
  "error.provider.opencodeProviderKeyRefused":
    'Penyedia model "{provider}" menolak kunci API yang dimiliki OpenCode untuknya. Jalankan `opencode auth login` di terminal dan masukkan kunci yang benar untuk penyedia ini. Lalu coba lagi.',
  "error.provider.opencodeFreeModelRefused":
    "OpenCode menolak model gratis ini. Beberapa model gratis tidak tersedia di semua negara. Pilih model lain dengan label Gratis, atau tempel kunci OpenCode Go di pengaturan OpenCode dan pilih model OpenCode Go.",
  "error.provider.customEndpointKeyRefused":
    'Endpoint "{provider}" menolak kunci API atau header-nya. Masukkan lagi di Pengaturan server → Penyedia, lalu coba lagi.',
  "error.provider.customEndpointAccessRefused":
    'Endpoint "{provider}" menolak permintaan. Kunci API atau header-nya mungkin salah, atau akunnya tidak dapat menggunakan model ini. Periksa di Pengaturan server → Penyedia, atau pilih model lain. Lalu coba lagi.',
  "error.provider.customEndpointKeyMissing":
    'Endpoint "{provider}" memerlukan kunci API. Tambahkan kunci di Pengaturan server → Penyedia, lalu coba lagi.',
  "error.provider.customEndpointEffortRefused":
    'Endpoint "{provider}" menolak tingkat penalaran model ini. Di Pengaturan server → Penyedia, edit "{provider}". Di bagian Tingkat, pertahankan hanya tingkat yang diterima model ini, atau pilih Tanpa penalaran. Lalu coba lagi.',
  "error.provider.customEndpointNotFound":
    'OpenBot tidak dapat menemukan {host}, alamat endpoint "{provider}". Periksa URL Dasar-nya di Pengaturan server → Penyedia. Jika alamatnya benar, periksa koneksi jaringan komputer yang menjalankan OpenBot. Lalu coba lagi.\n{detail}',
  "error.provider.customEndpointRefused":
    'Endpoint "{provider}" di {host} tidak menerima koneksi, atau menutupnya. Pastikan server-nya berjalan dan tidak diblokir oleh firewall atau proxy. Lalu coba lagi.\n{detail}',
  "error.provider.customEndpointCertificate":
    'Sertifikat keamanan endpoint "{provider}" di {host} tidak dipercaya di komputer yang menjalankan OpenBot. Di Pengaturan server → Penyedia, gunakan alamat dengan sertifikat tepercaya, atau tambahkan sertifikat tersebut ke komputer itu. Lalu coba lagi.\n{detail}',
  "error.provider.customEndpointUnreachable":
    'OpenBot tidak dapat terhubung ke endpoint "{provider}" di {host}. Periksa URL Dasar-nya di Pengaturan server → Penyedia, dan koneksi jaringan komputer yang menjalankan OpenBot. Lalu coba lagi.\n{detail}',
  "error.provider.opencodeKeyExpired":
    "Kunci API OpenCode Anda telah kedaluwarsa. Buat kunci baru di OpenCode Console, tempel di pengaturan OpenCode, lalu coba lagi.",
  "error.provider.opencodeKeyRefused":
    "OpenCode Go menolak kunci API yang tersimpan. Kunci mungkin sudah kedaluwarsa. Buat kunci baru di OpenCode Console, tempel di pengaturan OpenCode, lalu coba lagi.",
  "error.provider.opencodeOwnGoKeyRefused":
    "OpenCode tidak menggunakan kunci yang Anda simpan di OpenBot. OpenCode menggunakan kunci OpenCode Go lain yang disimpannya sendiri, dan OpenCode Go menolak kunci tersebut. Untuk menghapus kunci itu, jalankan `opencode auth logout opencode-go` di terminal pada komputer yang menjalankan agen, lalu pilih kuncinya. Kemudian coba lagi.",
  "error.provider.opencodeGoRequestRefused":
    "OpenCode Go menolak permintaan. Kunci API baru tidak akan memperbaikinya. Paket OpenCode Go Anda mungkin tidak aktif, atau OpenCode Go mungkin memblokir jaringan Anda: beberapa layanan memblokir VPN, proxy, atau negara tertentu. Pastikan paket Anda aktif di OpenCode Console, atau nonaktifkan VPN, lalu coba lagi. Anda juga dapat memilih model lain.",
  "error.provider.opencodeServiceFailure":
    "OpenCode tidak dapat menyelesaikan giliran ini karena layanan lokalnya gagal. Coba lagi. Jika error berlanjut, hubungkan ulang OpenCode di Pengaturan.",
  "error.provider.opencodeStorageFailure":
    "OpenCode tidak dapat menyimpan giliran ini di penyimpanannya sendiri, jadi giliran terhenti. Kirim ulang pesan Anda. Jika ini sering terjadi, kurangi jumlah agen OpenCode yang bekerja bersamaan, dan pastikan disk memiliki ruang kosong.",
  "error.provider.opencodeEventTooLarge":
    "OpenCode berhenti karena sebuah agen membuka file yang terlalu besar untuknya. Hal ini menghentikan pekerjaan semua agen OpenCode sekaligus. Kirim ulang pesan Anda. Minta agen Anda untuk tidak membuka file yang lebih besar dari sekitar 7 MB.",
  "error.provider.opencodeStillStarting": "OpenCode tidak selesai dimuat tepat waktu. OpenBot akan mencoba lagi.",
  "error.provider.opencodeRateLimited":
    "Penyedia model menolak permintaan karena batas laju permintaannya. Tunggu beberapa menit atau pilih model lain, lalu coba lagi.\n{detail}",
  "error.provider.opencodeBilling":
    "Penyedia model menolak permintaan karena masalah tagihan akun. Menunggu tidak akan memperbaikinya. Tambahkan metode pembayaran atau dana di akun penyedia, atau pilih model lain.\n{detail}",
  "error.provider.opencodeInvalidUpload":
    "Penyedia model OpenCode melaporkan permintaan unggahan yang tidak valid. Pilih model lain dan lanjutkan. Periksa rutinitas yang tersimpan sebelum Anda membuatnya lagi.\n{detail}",
  "error.provider.opencodeUnreadableContent":
    "Model ini tidak dapat membaca file atau gambar di chat ini. OpenBot memulai sesi OpenCode baru dengan riwayat chat. Kirim ulang pesan Anda tanpa file tersebut, atau pilih model yang dapat membaca file. Jika Anda menambahkan model ini ke penyedia kustom, hapus centang Gambar di Menerima pada pengaturannya.",
  "error.provider.opencodeOutOfMemory":
    "Server model kehabisan memori untuk chat ini. Mulai chat baru, atau muat model dengan panjang konteks yang lebih kecil dan masukkan jendela yang sama di pengaturan penyedia OpenBot-nya.",
  "error.provider.opencodeContextTooSmall":
    "Chat ini tidak muat di jendela konteks model. Di Ollama atau LM Studio, muat model dengan panjang konteks yang lebih besar, dan masukkan jendela yang sama di pengaturan penyedia OpenBot-nya. Atau pilih model yang lebih besar.",
  "error.provider.opencodeTokensPerMinuteTooSmall":
    "Paket penyedia model hanya menerima {limit} token per menit. Pesan ini memerlukan {requested} token, karena juga berisi instruksi dan alat agen. Menunggu atau mempersingkat pesan tidak akan membantu. Pilih model lain, atau paket yang lebih besar di akun penyedia.",
  "error.provider.opencodeFreeLimit":
    "Model OpenCode gratis telah mencapai batas penggunaannya. Semua model gratis berbagi batas ini. Untuk melanjutkan, tempel kunci OpenCode Go di pengaturan OpenCode, atau pilih model dari penyedia lain.",
  "error.provider.opencodeProviderFailed":
    "Penyedia model mengalami kegagalan di pihaknya. Koneksi Anda bukan penyebabnya. Coba lagi nanti atau pilih model lain.\n{detail}",
  "error.provider.opencodeModelUnavailable":
    "Model ini tidak tersedia untuk Anda. Pilih model lain untuk agen ini.\n{detail}",
  "error.provider.opencodeIncompleteReply":
    "Balasan model terpotong atau tidak valid. Kirim ulang pesan Anda, atau pilih model lain.\n{detail}",
  "error.provider.opencodeOutputLimit":
    "Balasan model melebihi batas output-nya tiga kali, jadi giliran terhenti. Pilih tingkat penalaran yang lebih rendah atau model lain, lalu kirim ulang pesan Anda.",
  "error.provider.opencodeOutputLimitEndpoint":
    "Balasan model melebihi batas output-nya tiga kali, jadi giliran terhenti. Di Pengaturan, buka Penyedia kustom, klik Edit pada endpoint ini, lalu tetapkan Output maksimum yang lebih besar untuk model ini. Atau pilih tingkat penalaran yang lebih rendah atau model lain.",
  "error.provider.opencodeReasoningOverlap":
    "OpenCode tidak dapat membaca penalaran model ini pada tingkat ini. Pilih tingkat yang lebih rendah atau model lain, lalu kirim ulang pesan Anda.",
  "error.provider.opencodeModelNotServed":
    "Penyedia model saat ini tidak menawarkan model ini untuk akun Anda. Pilih model lain, lalu kirim ulang pesan Anda.",
  "error.provider.opencodeSafetyBlocked":
    "Penyedia model memblokir pesan ini karena aturan keamanannya. Kirim ulang permintaan Anda dengan kata-kata yang berbeda. Jika pesan berikutnya juga diblokir, mulai chat baru atau pilih model lain.",
  "error.provider.opencodeNetwork":
    "OpenCode tidak dapat terhubung ke penyedia model. Periksa koneksi jaringan komputer yang menjalankan OpenBot, lalu coba lagi.\n{detail}",
  "error.provider.codexStateBusy":
    "ChatGPT masih menyiapkan riwayat lokalnya setelah dimulai sebelumnya. Tunggu beberapa menit, lalu coba lagi.",
  "error.provider.codexWorkspaceMissing":
    "{provider} tidak menerima ruang kerja yang Anda pilih. Masuk lagi dan pilih akun pribadi Anda atau ruang kerja lain.",
  "error.provider.codexThreadInUse":
    "Aplikasi Codex lain sedang membuka chat ini, seperti aplikasi desktop Codex, Codex CLI, atau ekstensi IDE. Hanya satu aplikasi yang dapat menulis ke chat Codex pada satu waktu. Tutup chat di aplikasi tersebut, lalu kirim ulang pesan Anda.",
  "error.provider.realtimeLimitZero":
    "Linux menghentikan penyedia karena OpenBot memiliki batas CPU real-time 0. Batas ini berasal dari sistem Anda. Instal dan jalankan rtkit (`rtkit-daemon`), jalankan `systemctl --user restart xdg-desktop-portal`, lalu mulai ulang OpenBot. Memulai ulang xdg-desktop-portal saja tidak membantu selama rtkit tidak ada.",
  "error.provider.cpuUnsupported": "Prosesor komputer ini tidak dapat menjalankan penyedia ini. Gunakan penyedia lain.",
  "error.provider.largeMemoryPages":
    "Penyedia ini tidak dapat berjalan di kernel Linux ini, karena kernel menggunakan halaman memori yang lebih besar dari 4 KiB, seperti pada Raspberry Pi 5 atau Asahi Linux. Gunakan kernel dengan halaman 4 KiB atau penyedia lain.",
  "error.provider.ipv6Missing":
    "Penyedia ini memerlukan IPv6, dan IPv6 nonaktif di komputer ini. Aktifkan IPv6, lalu coba lagi. Di WSL, hapus ipv6.disable=1 dari .wslconfig dan jalankan wsl --shutdown.",
  "error.provider.windowsBlocked":
    "Pengaturan keamanan Windows, seperti Smart App Control, mencegah penyedia ini dimulai. Gunakan penyedia lain.",
  "error.provider.opencodeDatabaseNewer":
    "OpenCode tidak dapat membuka database-nya karena versi OpenCode yang lebih baru telah mengubahnya. Perbarui OpenCode ke versi 2 atau yang lebih baru, lalu coba lagi.",
  "error.provider.grokDefaultModelNotAllowed":
    "Grok tidak dimulai karena pengaturan allowed_models di konfigurasinya tidak menyertakan model default-nya. Tambahkan model default ke allowed_models, atau hapus allowed_models, lalu coba lagi.",
  "error.provider.opencodeNoAnswer":
    "Model OpenCode mengakhiri giliran tanpa jawaban. Coba lagi, atau pilih model lain.",
  "error.provider.opencodeReasoningWithoutAnswer":
    "Model OpenCode mengakhiri giliran setelah penalarannya, tanpa jawaban. Coba lagi, atau pilih model lain.",
  "error.provider.opencodeToolCallsAsText":
    "Model OpenCode menulis tindakannya sebagai teks dan tidak menjalankannya. Coba lagi, atau pilih model lain.",
  "error.provider.acpNoAnswer": "{provider} mengakhiri giliran tanpa jawaban. Kirim ulang pesan, atau mulai chat baru.",
  "error.provider.teammateResultsNoAnswer":
    "{provider} menerima hasil dari rekan timnya, lalu mengakhiri giliran tanpa jawaban. Minta agen untuk melanjutkan.",
  "error.provider.noAnswerAfterSteps":
    "{provider} menjalankan beberapa langkah, lalu mengakhiri giliran tanpa jawaban. Tanyakan kepada agen apa yang telah dilakukannya sebelum Anda mengirim permintaan yang sama lagi.",
  "error.provider.stepsWithoutAnswer":
    "{provider} menjalankan beberapa langkah tetapi tidak menjawab. Tanyakan kepada agen apa yang telah dilakukannya sebelum Anda mencoba lagi.",
  "error.provider.acpRefusedNoReason": "{provider} berhenti tanpa jawaban. Kirim ulang pesan.",
  "error.provider.channelNoAnswer":
    "{provider} mengakhiri giliran tanpa jawaban. Di kanal, klik Lanjutkan untuk menjalankan tugas lagi, atau Tugaskan ulang untuk memberikannya kepada anggota lain.",
  "error.provider.acpProcessStopped": "{provider} berhenti sebelum menjawab. Kirim ulang pesan.",
  "error.provider.lowMemoryStopped":
    "{provider} berhenti saat memori server ini hampir habis. Kurangi jumlah agen yang bekerja bersamaan, lalu kirim ulang pesan.",
  "error.provider.lowMemoryStoppedHosted":
    "{provider} berhenti saat memori server ini hampir habis. Kurangi jumlah agen yang bekerja bersamaan, lalu kirim ulang pesan. Paket yang lebih besar memberi server lebih banyak memori.",
  "error.provider.chatgptPageFailed": "OpenBot tidak dapat membuka halaman koneksi ChatGPT.",
  "error.provider.noneReady": "Belum ada penyedia agen yang siap.",
  "error.provider.claudeTurnActive": "Tunggu giliran Claude yang aktif selesai sebelum memuat ulang konteksnya.",
  "error.provider.codexLoginRequired": "Codex memerlukan login langganan ChatGPT. Jalankan `codex login`.",
  "error.provider.cliUpdateFailed": "OpenBot tidak dapat memperbarui {provider} CLI. {reason}",
  "error.provider.tryAgain": "Coba lagi.",
  "error.provider.noAgentProcess": "{provider} tidak memiliki proses yang berjalan untuk agen ini.",
  "error.provider.stoppedBeforeAgentProcess": "{provider} berhenti sebelum proses agen dimulai.",
  "error.provider.archiveUnreadable": "Arsip runtime tidak dapat dibaca atau menggunakan format yang tidak didukung.",
  "error.provider.antigravityMissing": "Gemini belum diunduh. Unduh di OpenBot untuk melanjutkan.",
  "error.provider.antigravityNotStarted": "Server Gemini ditemukan, tetapi versinya tidak dapat dibaca.",
  "error.provider.antigravityOverrideInvalid":
    "Server Gemini di OPENBOT_ANTIGRAVITY_PATH tidak ada atau tidak dapat dieksekusi. Perbaiki path atau hapus variabel tersebut, lalu mulai ulang OpenBot.",
  "error.provider.antigravityVersionUnreadable": "Tidak dapat membaca versi server Gemini.",
  "error.provider.antigravitySignIn": "Masuk dengan Google untuk menggunakan Gemini.",
  "error.provider.antigravityModelAtCapacity":
    "Google saat ini tidak memiliki kapasitas kosong untuk model Gemini ini. Kuota paket Anda bukan penyebabnya. Coba lagi dalam beberapa menit, atau pilih model lain.\n{detail}",
  "error.provider.antigravityRateLimited":
    "Gemini menolak permintaan karena batas laju permintaan atau kuota paket telah tercapai. Tunggu beberapa menit atau pilih model lain, lalu coba lagi.\n{detail}",
  "error.provider.antigravityQuotaReached":
    "Google menyatakan batas penggunaan Gemini telah tercapai. Batas ini dapat berlaku untuk satu model, jadi halaman penggunaan paket Anda mungkin menunjukkan sisa yang lebih banyak. Pilih model Gemini lain, atau tunggu hingga direset.\n{detail}",
  "error.provider.antigravityQuotaLocked":
    "Google menghentikan sekelompok model di paket Anda hingga batasnya direset. Model Gemini lain mungkin memiliki batas yang sama. Tunggu hingga direset, atau pilih model dari penyedia lain.\n{detail}",
  "error.provider.antigravityModelUnavailable":
    "Gemini tidak dapat menggunakan model ini sekarang. Pilih model lain, lalu coba lagi.\n{detail}",
  "error.provider.antigravityServiceFailure":
    "Layanan Gemini dari Google tidak menyelesaikan permintaan. Coba lagi dalam beberapa menit.\n{detail}",
  "error.provider.antigravitySignInRefused":
    "Google tidak menerima status masuk Gemini untuk permintaan ini. Kirim ulang pesan Anda. Jika error berlanjut, hubungkan ulang Gemini di Pengaturan.\n{detail}",
  "error.provider.antigravityToolFormatRefused":
    "Gemini tidak dapat membaca format input alat dari salah satu aplikasi Anda, jadi agen ini tidak menjawab. Di Marketplace, Aplikasi, nonaktifkan satu aplikasi setiap kali lalu kirim ulang pesan Anda, atau pilih model dari penyedia lain.",
  "error.provider.antigravityRequestRejected":
    "Gemini menolak permintaan ini. Pilih model lain, lalu kirim ulang pesan Anda. Jika gagal lagi, mulai chat baru.\n{detail}",
  "error.provider.antigravityNetwork": "Gemini kehilangan koneksinya ke Google. Kirim ulang pesan Anda. ({cause})",
  "error.provider.antigravitySessionRejected":
    "Gemini menolak permintaan ini tanpa menyebutkan penyebabnya. Item dalam riwayat chat dapat menjadi penyebabnya, seperti gambar yang dibuka agen. OpenBot memulai sesi Gemini baru dengan riwayat chat. Coba lagi. Jika error berlanjut, pilih model lain.",
  "error.provider.antigravityHistoryUnreadable":
    "Gemini tidak dapat membaca riwayat tersimpan chat ini. OpenBot memulai sesi Gemini baru dengan riwayat chat. Kirim ulang pesan Anda.",
  "error.provider.acpTurnStuck":
    "{provider} tidak mengakhiri giliran sebelumnya, jadi tidak menerima pesan ini. OpenBot memulai sesi {provider} baru dengan riwayat chat. Kirim ulang pesan Anda.",
  "error.provider.antigravityLicenseRefused":
    "Google menyatakan bahwa akun Anda tidak memiliki lisensi untuk menggunakan model ini. Pilih model lain, lalu kirim ulang pesan Anda.\n{detail}",
  "error.provider.antigravityLocationUnsupported":
    "Google tidak mengizinkan Gemini bekerja dari lokasi jaringan komputer yang menjalankan agen ini. Gunakan Gemini di komputer lain, atau pilih penyedia lain untuk agen ini.\n{detail}",
  "error.provider.antigravityTurnStopped":
    "Gemini berhenti karena terjadi error. Kirim ulang pesan Anda. Jika berhenti lagi, pilih model atau penyedia lain.",
  "error.provider.antigravityConnectionLost":
    "Gemini kehilangan koneksi ke agennya dan berhenti. Kirim pesan untuk melanjutkan.",
  "error.provider.grokServiceFailure":
    "Layanan Grok sedang sibuk atau mengalami error. Coba lagi dalam beberapa menit, atau pilih model lain.",
  "error.provider.grokConnectionFailed":
    "Grok tidak dapat terhubung ke layanannya. Periksa koneksi internet Anda, lalu kirim ulang pesan.",
  "error.provider.grokRefused":
    "Model Grok menolak permintaan ini. Ubah permintaan, atau pilih model lain untuk agen ini, lalu coba lagi.\n{detail}",
  "error.provider.antigravityRemoteWindowsSignIn":
    "Di host Windows, Gemini membuka halaman Google di host itu sendiri. Hubungkan Gemini di komputer host.",
  "error.provider.cursorArchivePath": "Arsip Cursor memiliki file yang tidak terduga.",
  "error.provider.cursorChecksum": "Checksum runtime Cursor tidak cocok.",
  "error.provider.cursorReleaseShape": "Rilis Cursor memiliki struktur yang tidak terduga.",
  "error.provider.cursorMissing": "Cursor belum diunduh. Unduh di OpenBot untuk melanjutkan.",
  "error.provider.cursorNotStarted": "Agen Cursor ditemukan, tetapi versinya tidak dapat dibaca.",
  "error.provider.cursorVersionUnreadable": "Tidak dapat membaca versi agen Cursor.",
  "error.provider.cursorSignIn": "Masuk dengan Cursor atau tetapkan CURSOR_API_KEY untuk menggunakan Cursor.",
  "error.provider.cursorSignInUnusable":
    "Cursor tidak dapat terhubung ke server-nya dengan akun Anda. Periksa koneksi internet Anda, lalu masuk ke Cursor lagi.",
  "error.provider.copilotAccountRefused":
    "GitHub tidak mengizinkan akun ini menggunakan Copilot CLI. Masuk lagi tidak akan membantu. Minta administrator organisasi GitHub Anda untuk mengaktifkan kebijakan Copilot CLI, atau periksa paket Copilot Anda.",
  "error.provider.cursorNoModels":
    "Cursor tidak mengirim daftar modelnya. Pilih Hubungkan untuk masuk ke Cursor lagi. Jika pesan ini tetap muncul, pastikan paket Cursor Anda menyertakan model.",
  "error.provider.geminiNoModels":
    "Gemini tidak mengirim daftar modelnya. Pilih Hubungkan untuk masuk dengan Google lagi. Jika pesan ini tetap muncul, pastikan akun Google Anda dapat menggunakan Gemini.",
  "error.provider.clineArchivePath": "Arsip Cline memiliki path yang tidak terduga.",
  "error.provider.clinePackageMismatch": "Paket Cline tidak cocok dengan katalog runtime.",
  "error.provider.clineChecksum": "Checksum runtime Cline tidak cocok.",
  "error.provider.clineLicenseChecksum": "Checksum lisensi Cline tidak cocok.",
  "error.provider.clineMissing": "Cline belum diunduh. Unduh di OpenBot untuk melanjutkan.",
  "error.provider.clineOutdated": "Cline CLI {version} terlalu lama. OpenBot memerlukan 3.0.68 atau yang lebih baru.",
  "error.provider.clineNotStarted": "Cline tidak dapat dimulai. Jalankan `cline --version` di terminal.",
  "error.provider.clineVersionUnreadable": "Tidak dapat membaca versi Cline CLI.",
  "error.provider.clineSignIn": "Masuk dengan Cline atau tetapkan CLINE_API_KEY untuk menggunakan Cline.",
  "error.provider.kimiArchivePath": "Arsip Kimi memiliki path yang tidak terduga.",
  "error.provider.kimiChecksum": "Checksum runtime Kimi tidak cocok.",
  "error.provider.kimiLicenseChecksum": "Checksum lisensi Kimi tidak cocok.",
  "error.provider.kimiMissing": "Kimi belum diunduh. Unduh di OpenBot untuk melanjutkan.",
  "error.provider.kimiOutdated": "Kimi CLI {version} terlalu lama. OpenBot memerlukan 1.52.0 atau yang lebih baru.",
  "error.provider.kimiNotStarted": "Kimi tidak dapat dimulai. Jalankan `kimi --version` di terminal.",
  "error.provider.kimiVersionUnreadable": "Tidak dapat membaca versi Kimi CLI.",
  "error.provider.kimiSignIn": "Masuk dengan Kimi Code untuk menggunakan Kimi.",
  "error.provider.devinSignIn": "Masuk dengan Devin untuk menggunakan Devin.",
  "error.provider.copilotSignIn":
    "Masuk dengan GitHub atau tetapkan COPILOT_GITHUB_TOKEN untuk menggunakan GitHub Copilot.",
  "error.provider.mistralSignIn": "Masuk dengan Mistral atau tetapkan MISTRAL_API_KEY untuk menggunakan Mistral.",
  "error.provider.hermesMissing": "Hermes Agent belum diinstal. Instal, lalu coba lagi.",
  "error.provider.hermesNotStarted": "Hermes Agent tidak dapat dimulai. Jalankan `hermes --version` di terminal.",
  "error.provider.hermesVersionUnreadable": "Tidak dapat membaca versi Hermes Agent.",
  "error.provider.hermesSignIn":
    "Masuk dengan Nous Portal, atau jalankan `hermes setup` di terminal, untuk menggunakan Hermes.",
  "error.provider.hermesTurnFailed":
    "Hermes tidak dapat menyelesaikan giliran ini. Jika balasannya menyebutkan alasan, ikuti petunjuknya. Jika tidak, mungkin ada server MCP agen ini yang tidak tersedia: periksa di Marketplace, Aplikasi, lalu kirim ulang pesan Anda.",
  "error.provider.hermesProviderFailed":
    "Hermes tidak dapat menyelesaikan giliran ini karena penyedia modelnya mengembalikan error. Ikuti petunjuk dalam pesan penyedia di bawah, atau pilih model lain untuk agen ini, lalu kirim ulang pesan Anda.\n{detail}",
  "error.provider.hermesRefused":
    "Hermes menolak pesan ini sebelum dimulai. Kirim ulang. Jika Hermes menolak setiap pesan, mulai ulang OpenBot di komputer yang menjalankan agen ini.",
  "error.provider.hermesConnectionLost":
    "Hermes kehilangan koneksi selama pesan ini, jadi tidak diketahui apakah pekerjaan sudah selesai. Periksa apa yang telah dilakukan agen sebelum Anda mengirim ulang pesan.",
  "error.provider.hermesModelSwitchFailed":
    "Hermes tidak dapat beralih ke model tersebut. Periksa nama model dan penyedia dalam pesan Anda, atau pilih model untuk agen ini di pemilih model.",
  "error.provider.copilotThinkingRejected":
    "GitHub Copilot tidak dapat menggunakan model ini: model tidak menerima pengaturan penalarannya. Pilih model lain untuk agen ini, lalu kirim ulang pesan Anda.",
  "error.provider.copilotAnswerIncomplete":
    "Model berhenti sebelum jawabannya selesai. Kirim ulang pesan Anda, atau pilih model lain untuk agen ini.",
  "error.provider.usageLimitReached": "Akun telah mencapai batas penggunaannya.",
  "error.provider.claudeContextFull":
    "Chat ini terlalu panjang untuk Claude. OpenBot memulai sesi Claude Code baru dengan riwayat chat. Coba lagi.",
  "error.provider.codexContextFull":
    "Chat ini terlalu panjang untuk {provider}. OpenBot memulai sesi {provider} baru dengan riwayat chat terbaru. Kirim ulang pesan Anda. Jika pesan ini muncul lagi, buka pengaturan agen dan mulai chat baru.",
  "error.provider.codexContextRestarted":
    "Chat ini terlalu panjang untuk {provider}. OpenBot memulai sesi {provider} baru dengan riwayat chat terbaru dan mengirim ulang pesan Anda.",
  "error.provider.claudeApiKeyNoCredit":
    "Saldo kredit kunci API Anthropic terlalu rendah. Paket Claude tidak membayar permintaan yang menggunakan kunci API. Tambahkan kredit di Anthropic Console, atau masuk ke Claude di Pengaturan dan pilih akun Claude di menu model agen.",
  "error.provider.claudeAccountNoCredit":
    "Saldo kredit akun Claude Anda terlalu rendah. Beberapa permintaan, seperti mode cepat, juga menggunakan kredit penggunaan meskipun paket Claude Anda masih memiliki sisa penggunaan. Tambahkan kredit penggunaan di akun Claude Anda, atau pilih model lain di menu model agen.",
  "error.provider.claudeExternalApiKeyRefused":
    "Claude Code menggunakan kunci API Anthropic yang tidak valid, bukan paket Claude Anda. Hapus kunci tersebut dari pengaturan Claude Code atau variabel lingkungan, lalu mulai ulang OpenBot.",
  "error.provider.claudeCustomEndpointBilling":
    "Claude Code mengirim permintaan ke {host}, bukan ke Anthropic: pengaturan Claude Code atau variabel lingkungan menetapkan alamat API ini. {host} menolak permintaan karena saldo akun, bukan karena paket Claude Anda. Tambahkan dana ke akun {host} Anda, atau pilih model lain di menu model agen.\n{detail}",
  "error.provider.claudeServiceBlocked":
    "Layanan Claude memblokir permintaan ini. Biasanya ini masalah singkat di pihak Claude, bukan masalah pada akun Anda. Kirim pesan lagi dalam beberapa menit.",
  "error.provider.foreignReasoning":
    "{provider} tidak menerima penalaran sebelumnya dalam chat ini, karena akun atau kunci API lain yang menerimanya. OpenBot memulai sesi {provider} baru dengan riwayat chat. Coba lagi.",
  "error.provider.blankHistoryText":
    "Model tidak menerima chat ini, karena riwayat tersimpannya berisi pesan kosong. OpenBot memulai sesi {provider} baru dengan riwayat chat. Coba lagi.",
  "error.provider.codexHistoryItemMissing":
    "Codex tidak dapat melanjutkan chat ini, karena ada item yang hilang dari riwayat tersimpannya. OpenBot memulai sesi Codex baru dengan riwayat chat. Coba lagi.",
  "error.provider.codexRequestRefused":
    "{provider} menolak permintaan untuk chat ini tanpa memberikan penyebabnya. Ini dapat terjadi pada chat panjang dengan banyak gambar. OpenBot memulai sesi {provider} baru dengan riwayat chat. Coba lagi.",
  "error.provider.codexSafetyBlocked":
    "{provider} memblokir pesan ini karena aturan keamanannya: {reason} Agen sekarang tidak melihat pesan ini, jadi pesan ini tidak menghalangi pesan Anda berikutnya. Kirim lagi permintaan Anda dengan kata-kata yang berbeda.",
  "error.provider.codexSafetyBlockedKept":
    "{provider} memblokir pesan ini karena aturan keamanannya: {reason} Jika {provider} juga memblokir pesan Anda berikutnya, mulai chat baru.",
  "error.provider.claudeSafetyBlocked":
    "{provider} memblokir pesan ini karena aturan keamanannya. Agen sekarang tidak melihat pesan ini, jadi pesan ini tidak menghalangi pesan Anda berikutnya. Kirim lagi permintaan Anda dengan kata-kata yang berbeda.",
  "error.provider.claudeSafetyBlockedKept":
    "{provider} memblokir pesan ini karena aturan keamanannya. Jika {provider} juga memblokir pesan Anda berikutnya, mulai chat baru.",
  "error.provider.codexAudioRefused":
    "Model ini tidak dapat mendengarkan audio, jadi model tidak menerima suara dalam chat ini. OpenBot memulai sesi Codex baru dengan riwayat chat. Untuk melanjutkan, kirim lagi permintaan Anda dan minta agen bekerja tanpa suara. Untuk memeriksa suara, pilih model yang dapat mendengarkan audio di menu model agen.",
  "error.provider.codexAccountSettingsUnreadable":
    "Codex tidak dapat memuat pengaturan akun ChatGPT Anda, jadi agen berhenti. Coba lagi. Jika agen berhenti lagi, pilih Hubungkan ulang untuk ChatGPT di Pengaturan server → Penyedia.",
  "error.provider.imageTooSmall":
    "Model tidak menerima gambar dalam chat ini karena gambarnya terlalu kecil. OpenBot memulai sesi {provider} baru dengan riwayat chat. Coba lagi.",
  "error.provider.imageTooLarge":
    "Model tidak menerima gambar dalam chat ini karena gambarnya terlalu besar. OpenBot memulai sesi {provider} baru dengan riwayat chat. Coba lagi.",
  "error.provider.imageCountLimit":
    "Model tidak menerima chat ini karena chat berisi terlalu banyak gambar. OpenBot memulai sesi {provider} baru dengan riwayat chat. Coba lagi.",
  "error.provider.imageCountLimitRepeated":
    "Model kembali tidak menerima chat ini: terlalu banyak gambar. Satu tugas membuka lebih banyak gambar daripada yang diterima model ini, jadi sesi baru tidak membantu. Pilih Chat baru dan minta agen membuka lebih sedikit gambar di setiap langkah, atau pilih model yang menerima lebih banyak gambar.",
  "error.provider.imageUnreadable":
    "Model tidak dapat membaca gambar dalam chat ini. OpenBot memulai sesi {provider} baru dengan riwayat chat. Coba lagi. Jika Anda mengirim gambar, kirim gambar lain.",
  "error.provider.requestTooLarge":
    "Chat ini menjadi terlalu besar untuk dikirim ke model. Gambar dalam chat sering menjadi penyebabnya. OpenBot memulai sesi {provider} baru dengan riwayat chat. Coba lagi.",
  "error.provider.opencodeSessionRejected":
    "OpenCode menolak permintaan tanpa memberikan penyebabnya. Ini dapat terjadi pada chat panjang atau setelah model diganti. OpenBot memulai sesi OpenCode baru dengan riwayat chat. Coba lagi. Jika error berlanjut, pilih model lain atau tingkat penalaran yang lebih rendah.",
  "error.provider.opencodeInputRefused":
    "Model menolak konten chat ini tanpa memberikan penyebabnya. File dalam chat, seperti PDF atau gambar, dapat menjadi penyebabnya. OpenBot memulai sesi OpenCode baru dengan riwayat chat. Kirim lagi pesan Anda tanpa file tersebut, atau pilih model lain.",
  "error.provider.opencodeCompactionFailed":
    "Model tidak dapat meringkas chat panjang ini untuk memberi ruang di jendela konteksnya. OpenBot memulai sesi OpenCode baru dengan riwayat chat. Coba lagi. Jika error berlanjut, pilih model yang lebih kuat.",
  "error.provider.museMcpStartupFault":
    "Muse tidak dapat memulai server MCP dan memblokir MCP di sesi ini. OpenBot memulai sesi Muse baru dengan riwayat chat. Coba lagi. Jika error berlanjut, nonaktifkan Kontrol Komputer atau server MCP yang gagal untuk agen ini.",
  "error.provider.claudeSessionMissing":
    "Claude Code tidak dapat menemukan sesi tersimpan chat ini. OpenBot memulai sesi Claude Code baru dengan riwayat chat. Coba lagi.",
  "error.provider.claudeMcpHistoryRefused":
    "Model tidak dapat membaca panggilan alat sebelumnya dalam chat ini. OpenBot memulai sesi Claude Code baru dengan riwayat chat. Coba lagi. Jika error berlanjut, pilih model lain.",
  "error.provider.opencodeSessionMissing":
    "OpenCode tidak dapat menemukan sesi tersimpan chat ini. OpenBot memulai sesi OpenCode baru dengan riwayat chat. Coba lagi.",
  "error.provider.sessionTurnLimit":
    "Layanan model hanya mengizinkan sejumlah giliran tertentu dalam satu sesi, dan chat ini sudah mencapainya. OpenBot memulai sesi {provider} baru dengan riwayat chat. Coba lagi.",
  "error.provider.grokSignIn": "Jalankan `grok login` atau setel XAI_API_KEY untuk menggunakan Grok.",
  "error.provider.acpSignInNoStart":
    "Penyedia tidak dimulai, jadi proses masuk tidak dapat dimulai. Coba lagi, atau mulai ulang OpenBot.",
  "error.provider.acpSignInTimedOut": "Waktu proses masuk habis.",
  "error.provider.acpSignInStopped": "Proses masuk berhenti sebelum selesai.",
  "error.provider.geminiNoBrowserUseCode":
    "Komputer ini tidak memiliki browser untuk masuk dengan Google. Pilih Masuk dengan kode, buka tautan di perangkat apa pun, lalu tempel kodenya.",
  "error.provider.geminiBrowserUnavailable":
    "Gemini tidak dapat membuka halaman masuk. Instal browser dan xdg-utils, lalu hubungkan dari sesi desktop di host ini. Server tanpa desktop tidak dapat menyelesaikan proses masuk ini.",
  "error.provider.geminiBrowserOpenFailed":
    "Gemini tidak dapat membuka halaman masuk di browser Anda. Periksa browser default Anda, lalu hubungkan lagi.",
  "error.provider.acpSignInFailed": "Proses masuk tidak selesai.",
  "error.provider.acpSignInFailedReason": "Proses masuk tidak selesai: {reason}",
  "error.provider.acpSignInNetwork":
    "Proses masuk tidak dapat menjangkau server penyedia. Periksa koneksi jaringan dan pengaturan DNS komputer yang menjalankan OpenBot, lalu coba lagi.",
  "error.provider.acpSignOutFailed": "Proses keluar tidak selesai.",
  "error.provider.acpSignOutFailedReason": "Proses keluar tidak selesai: {reason}",
  "error.provider.acpSignInMethodMissing":
    "Penyedia ini tidak menawarkan cara masuk ini di komputer ini. Perbarui penyedia, lalu coba lagi.",
  "error.provider.httpsSignInLinkOnly": "Hanya tautan masuk HTTPS yang dapat dibuka di browser.",
  "error.provider.geminiKeyRefused":
    "Gemini menolak kunci API tersimpan. Ganti atau hapus kunci di Pengaturan, lalu hubungkan lagi.",
  "error.provider.geminiKeyRateLimited":
    "Gemini menolak permintaan karena kunci API Gemini tersimpan Anda mencapai batas laju atau kuotanya. Kunci ini digunakan sebagai pengganti paket Google Anda. Tunggu beberapa menit atau pilih model lain, lalu coba lagi. Untuk menggunakan paket Google Anda, hapus kunci di Pengaturan.\n{detail}",
  "error.provider.geminiKeyQuotaZero":
    "Kunci API Gemini tersimpan Anda tidak memiliki kuota untuk model ini. Kunci ini digunakan sebagai pengganti paket Google Anda. Pilih model lain, atau hapus kunci di Pengaturan untuk menggunakan paket Google Anda.\n{detail}",
  "error.provider.geminiAccountSettingsUnreadable":
    "Gemini tidak dapat membuka file pengaturan akun ini, jadi tidak dapat masuk. Hapus akun ini dan tambahkan lagi.",
  "error.provider.geminiSettingsUnreadable":
    "Gemini tidak dapat membuka file pengaturannya di komputer ini, jadi tidak dapat masuk. Tutup aplikasi lain yang menggunakan Gemini, lalu keluar dari OpenBot dan buka lagi.",
  "error.provider.geminiVerificationRequired":
    "Google harus memverifikasi akun Anda sebelum Gemini dapat menjawab. Verifikasi akun Google Anda di browser, lalu kirim pesan Anda lagi.",
  "error.provider.keyProviderRefused":
    "{provider} menolak kunci API tersimpan. Ganti atau hapus kunci di Pengaturan, lalu coba lagi.",
  "error.provider.keyProviderNoBalance":
    "Akun {provider} dari kunci API tersimpan tidak memiliki saldo. Tambahkan kredit ke akun, lalu coba lagi.",
  "error.provider.keyProviderLowCredit":
    "Akun {provider} dari kunci API tersimpan tidak memiliki cukup kredit untuk balasan dari model ini. Tambahkan kredit ke akun, atau pilih model lain, lalu coba lagi.",
  "error.provider.modelServiceRefused":
    "Layanan model menolak permintaan. Pilih model lain, atau periksa akses Anda ke model ini di layanan tersebut.",
  "error.provider.modelServiceRefusedReason":
    "Layanan model menolak permintaan: {reason}. Pilih model lain, atau periksa akses Anda ke model ini di layanan tersebut.",
  "error.provider.messageTooLarge":
    "OpenBot menghentikan {provider} karena mengirim pesan yang lebih besar dari {limit} MB.",
  "error.provider.customAgentIdInvalid":
    "ID agen harus berupa huruf kecil, angka, atau `-`, dan tidak boleh sama dengan ID penyedia bawaan.",
  "error.provider.customAgentEnvInvalid":
    "Nama variabel harus berupa huruf, angka, atau `_`, dan tidak boleh diawali angka. Gunakan setiap nama satu kali, maksimal 16 nama.",
  "error.provider.customAgentUsagePromptInvalid":
    "Perintah penggunaan harus berupa satu baris dengan maksimal 256 karakter.",
  "error.provider.customAgentCommandInvalid":
    "Perintah harus berupa path lengkap, path yang diawali ~/, atau nama perintah tanpa spasi.",
  "error.provider.customAgentArgsInvalid": "Argumen tidak boleh berisi baris baru. Gunakan maksimal 32 argumen.",
  "error.provider.customAgentWindowsScript":
    "Perintah .cmd atau .bat hanya dapat menerima huruf, angka, dan - _ . , : = @ + / \\ dalam argumennya.",
  "error.provider.customAgentNotFound": "OpenBot tidak dapat menemukan {command}. Masukkan path lengkap perintah.",
  "error.provider.customAgentCheckTimedOut": "Agen tidak menjawab dalam 20 detik.",
  "error.provider.customAgentCheckStopped": "Agen berhenti sebelum menjawab.",
  "error.provider.customAgentProtocolVersion": "Agen menggunakan ACP versi {version}. OpenBot menggunakan versi 1.",
  "error.provider.customAgentCheckFailed": "Agen tidak menjawab sebagai agen ACP.",
  "error.provider.customAgentRemoveBusy":
    "Tunggu hingga giliran aktif dan antrean selesai sebelum menghapus agen kustom ini.",
  "error.provider.customAgentNone": "Belum ada agen kustom yang disimpan.",
  "error.provider.customAgentsUnavailable":
    "Server ini tidak dapat mengubah agen kustomnya. Perbarui OpenBot di server tersebut.",
  "error.provider.customAgentMissing": "Agen kustom ini sudah tidak tersimpan. Pilih model lain.",
  "error.provider.customAgentSignIn": "Masuk dengan perintah milik agen itu sendiri, lalu coba lagi.",
  "error.provider.customAgentsReadOnly":
    "Agen kustom tersimpan ditulis oleh OpenBot versi yang lebih baru, atau file-nya tidak dapat dibaca. Perbarui OpenBot untuk mengubahnya.",
  "error.provider.customAgentNoSecureStorage":
    "Komputer ini tidak memiliki penyimpanan aman, jadi nilai lingkungan tidak dapat disimpan. Hapus nilai tersebut dan coba lagi.",
  "error.provider.customAgentNotSaved": "Agen kustom ini tidak tersimpan. Muat ulang daftar dan coba lagi.",
  "error.provider.customAgentWorkspaceOnly": "{reason}. Mode Hanya ruang kerja memblokir ini. Coba Akses penuh.",
  "error.provider.customAgentModelsNotListed": "{agent} tidak mencantumkan modelnya. {reason}",
  "error.provider.customAgentTooMany": "Anda dapat menyimpan maksimal {count} agen kustom.",
  "error.provider.customAgentEnvValueMissing": "Masukkan nilai untuk {name}.",
  "error.provider.off": "{provider} nonaktif di OpenBot. Aktifkan terlebih dahulu di pengaturan penyedia.",
  "error.provider.inUse": "Ada agen yang menggunakan {provider}. Ganti modelnya sebelum menonaktifkan penyedia ini.",
  "error.provider.useBusy": "Tunggu hingga pemeriksaan penyedia atau proses masuk selesai, lalu coba lagi.",
  "error.provider.useSettingsReadOnly":
    "Pengaturan penyedia tersimpan tidak dapat dibaca. Perbarui OpenBot sebelum mengubahnya.",
  "error.provider.useChangeFailed": "OpenBot tidak dapat mengubah pengaturan penyedia.",
  "error.provider.accountsUnsupported": "{provider} hanya dapat menampung satu akun.",
  "error.provider.accountPoolUnsupported":
    "{provider} tidak dapat berbagi agen antar-akun. Pilih akun untuk setiap agen.",
  "error.provider.accountNeedsConnection": "Hubungkan {provider} sebelum menambahkan akun lain.",
  "error.provider.usageResetUnsupported": "{provider} tidak dapat mereset batas penggunaan.",
  "error.provider.signOutUnsupported": "OpenBot tidak dapat memutuskan proses masuk {provider}.",
  "error.provider.usageResetNotConnected": "Masuk lagi ke akun {provider} ini sebelum mereset penggunaannya.",
  "error.provider.accountLimit": "{provider} dapat menampung maksimal {limit} akun.",
  "error.provider.accountNotFound": "Akun {provider} ini tidak ada di komputer ini. Muat ulang dan coba lagi.",
  "error.provider.accountAlreadyAdded": "Akun {provider} ini sudah terhubung.",
  "error.provider.accountDefault": "Akun {provider} pertama tidak dapat dihapus.",
  "error.provider.accountUsesKey":
    "Akun {provider} ini menggunakan kunci API tersimpan dan tidak memiliki proses masuk. Ubah kunci di Pengaturan server → Penyedia.",
  "error.provider.accountNeedsKey":
    "Akun {provider} setelah akun pertama menggunakan kunci API. Perbarui OpenBot di perangkat ini, lalu coba lagi.",
  "error.provider.accountKeyRefused": "{provider} tidak menerima kunci API ini. Periksa kunci, lalu coba lagi.",
  "error.provider.accountKeyUnreachable":
    "OpenBot tidak dapat menjangkau {provider} untuk memeriksa kunci API. Periksa koneksi internet, lalu coba lagi.",
  "error.provider.accountKeySignedOut":
    "{provider} tidak lagi menerima kunci API akun ini. Berikan kunci baru untuk akun tersebut.",
  "error.provider.accountInUse": "Ada agen di akun ini yang sedang bekerja. Coba lagi setelah agen berhenti.",
  "error.provider.accountsReadOnly":
    "Akun penyedia tersimpan tidak dapat dibaca. Perbarui OpenBot sebelum mengubahnya.",
  "error.provider.accountSignedOut": "Akun {provider} ini sudah keluar. Masuk lagi.",
  "error.provider.sessionSettingUnavailable": "Pengaturan ini tidak tersedia di sesi penyedia saat ini.",
  "error.provider.sessionSettingInvalid": "Nilai ini tidak tersedia untuk pengaturan tersebut.",
  "error.provider.sessionSettingsBusy": "Tunggu hingga giliran saat ini selesai sebelum mengubah pengaturan sesi.",
  "error.provider.sessionSettingsTimedOut": "Sesi agen tidak menjawab tepat waktu. Coba lagi.",
  "error.provider.piOutdated":
    "Pi {version} terlalu lama. Instal Pi 1.1.0 atau yang lebih baru untuk dukungan RPC dan MCP native.",
  "error.provider.nativeMissing": "CLI {provider} belum terinstal. Unduh di Pengaturan.",
  "error.provider.nativeNotStarted":
    "OpenBot menemukan {provider} yang Anda instal, tetapi tidak dapat dimulai. Perbarui atau instal ulang {provider} Anda, lalu coba lagi.",
  "error.provider.nativeManagedNotStarted":
    "{provider} tidak dimulai di komputer yang menjalankan server ini. Mulai ulang OpenBot di komputer tersebut. Jika masih tidak dimulai, pilih Bantuan > Laporkan masalah.",
  "error.provider.nativeVersionUnreadable": "Versi CLI {provider} tidak dapat dibaca.",
  "error.provider.piSessionBusy": "Tunggu hingga giliran Pi saat ini selesai.",
  "error.provider.acpSessionBusy": "{provider} masih menyelesaikan giliran yang dihentikan. Coba lagi sebentar lagi.",
  "error.provider.acpSettingsConflict":
    "{provider} mengubah chat ini saat OpenBot menerapkan pengaturannya. Coba lagi.",
  "error.provider.acpSessionStale": "{provider} tidak dapat memuat versi terbaru chat ini. Kirim pesan Anda lagi.",
  "error.provider.acpModelNotOffered":
    "{provider} saat ini tidak menawarkan {model}. Pilih model lain untuk agen ini, lalu coba lagi.",
  "error.provider.piStopped": "Pi tidak berjalan. Hubungkan Pi dan coba lagi.",
  "error.provider.piStartTimeout": "{provider} terlalu lama dimulai. Mulai ulang {provider} untuk mencoba lagi.",
  "error.provider.piSessionMissing": "File sesi Pi tidak tersedia di komputer ini.",
  "error.provider.piResumeCancelled": "Pi membatalkan pelanjutan sesi. Coba lagi.",
  "error.provider.piSessionIdentity": "Pi mengembalikan sesi yang berbeda. Sesi tersimpan tidak diganti.",
  "error.provider.piExtensionFailed":
    "Pi berhenti karena tidak dapat memuat ekstensi. Hapus atau perbarui ekstensi ini, lalu coba lagi. {detail}",
  "error.provider.piThreadStopped":
    "Pi berhenti secara tak terduga sebelum menyelesaikan giliran ini. Kirim pesan untuk melanjutkan.",
  "error.provider.piModelInvalid": "Pilih model Pi yang menyertakan penyedianya.",
  "error.provider.piToolInvalid": "Alat mengembalikan hasil yang tidak valid.",
  "error.provider.piSignIn": "Gunakan /login di Pi pada komputer host. Tutup Pi setelah proses masuk selesai.",
  "error.provider.museBusy": "Sesi Muse sedang sibuk.",
  "error.provider.museStopped": "Klien Muse tidak berjalan.",
  "error.provider.museUnexpectedProvider": "Muse mengembalikan penyedia model yang tidak terduga.",
  "error.provider.museNoActiveTurn": "Muse tidak memiliki giliran aktif untuk diarahkan.",
  "error.provider.museInvalidProtocol": "Muse mengembalikan respons protokol yang tidak valid.",
  "error.provider.museNotStarted": "Muse tidak dimulai.",
  "error.provider.museNativeWindows": "Muse memerlukan executable native di Windows.",
  "error.provider.museStartTimeout": "Waktu inisialisasi Muse habis.",
  "error.provider.museStartStopped": "Muse berhenti saat inisialisasi.",
  "error.provider.museProtocolVersion": "Versi protokol Muse tidak didukung.",
  "error.provider.museHistoryRequired": "Muse harus menyimpan riwayat sesi.",
  "error.provider.museRequestUnsupported": "Permintaan server Muse tidak didukung.",
  "error.provider.museConnectionFailed":
    "Koneksi Muse gagal. Lanjutkan percakapan untuk memulihkan riwayat tersimpannya.",
  "error.provider.museUnknownSession": "Sesi Muse tidak dikenal.",
  "error.provider.museInvalidToolResult": "Hasil alat OpenBot tidak valid.",
  "error.provider.museMcpRequired": "Muse harus mendukung server MCP sesi.",
  "error.provider.museSessionMismatch": "Muse mengembalikan sesi yang berbeda.",
  "error.provider.museCompactRejected": "Muse tidak menerima pemadatan.",
  "error.provider.museTurnMismatch": "Muse mengembalikan giliran yang berbeda.",
  "error.provider.museHistoryMismatch": "Riwayat Muse melintasi sesi.",
  "error.provider.museRecoveryFailed": "Muse tidak dapat memulihkan peristiwa yang hilang.",
  "error.provider.museHistoryStalled": "Kursor riwayat Muse tidak bergerak maju.",
  "error.provider.museApprovalUnavailable": "Muse tidak menawarkan respons persetujuan ini.",
  "error.provider.museHistoryOwner": "Riwayat Muse milik sesi lain.",
  "error.provider.museHistoryMissing": "Muse tidak mengembalikan riwayat sesi.",
  "error.provider.museEmptyInput": "Muse memerlukan teks atau gambar.",
  "error.provider.museMethodUnsupported": "Muse tidak mendukung {method}.",
  "error.provider.museTurnFailed": "Giliran Muse gagal.",
  "error.provider.museModelUnavailable":
    "Muse tidak dapat menggunakan model ini. Muse mungkin tidak tersedia di negara tempat agen ini berjalan, atau akun ini tidak memiliki akses ke model tersebut. Pilih model lain, lalu coba lagi.\n{detail}",
  "error.provider.museSavedKeyFailed":
    "Muse tidak dapat menyelesaikan permintaan ini. Muse menggunakan kunci API Meta tersimpan Anda, bukan akun masuk Anda. Ganti kunci, atau hapus kunci di Pengaturan untuk menggunakan akun masuk Anda.\n{detail}",
  "error.provider.museProfileUnsupported":
    "Muse tidak dapat membuat profil tanpa akses ke alat eksternal. Gunakan penyedia lain untuk membuat profil, lalu pilih Muse untuk agen.",
  "error.provider.museAuthUnverified":
    "Autentikasi Muse belum diverifikasi. Hubungkan di komputer host, atau setel kunci API Meta.",
  "error.provider.museSignIn": "Masuk ke Muse di komputer host untuk melanjutkan.",
  "error.provider.inceptionSignIn": "Tambahkan kunci API Inception untuk melanjutkan.",
  "error.provider.deepseekSignIn": "Tambahkan kunci API DeepSeek untuk melanjutkan.",
  "error.provider.openrouterSignIn": "Tambahkan kunci API OpenRouter untuk melanjutkan.",
  "error.provider.terminalLoginFailed":
    "Terminal masuk tidak dapat dibuka. Buka CLI penyedia di host ini dan masuk di sana, lalu muat ulang penyedia.",
  "error.provider.nativeArchiveInvalid": "Unduhan penyedia tidak berisi instalasi yang valid.",
  "error.provider.nativeChecksum": "Instalasi penyedia tidak lolos pemeriksaan integritas.",
  "error.provider.registryUnavailable": "Registri ACP tidak tersedia. Coba lagi.",
  "error.provider.registryInvalid": "Registri ACP mengembalikan data yang tidak valid.",
  "error.provider.registryMissing": "Agen ini tidak ada di registri ACP.",
  "error.provider.registryBusy": "Instalasi untuk agen ini sedang berlangsung.",
  "error.provider.registryCancelled": "Instalasi agen dibatalkan.",
  "error.provider.registryPrerequisite": "Instal {tool} di host sebelum menginstal agen ini.",
  "error.provider.registryBindingChanged": "Agen kustom berubah saat instalasi. Coba lagi.",
  "error.provider.registryInstallFailed": "Instalasi agen gagal. Instalasi sebelumnya tidak berubah.",
  "error.provider.hermesInstallFailed": "Hermes Agent tidak terinstal. Coba lagi, atau gunakan panduan instalasi.",
  "error.provider.hermesNeedsGitCurl": "Hermes Agent memerlukan git dan curl. Instal keduanya, lalu coba lagi.",
  "error.provider.registryRemoveBusy":
    "Tunggu hingga instalasi agen dan pekerjaan ACP aktif selesai sebelum menghapusnya.",
} as const satisfies PartialTranslation<typeof source>;
