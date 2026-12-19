import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/import";

export const messages = {
  "error.import.manifestNotJson": "{manifest} bukan JSON yang valid.",
  "error.import.notAgentExport": "{manifest} bukan ekspor agen OpenBot.",
  "error.import.newerExportSkill":
    "Ekspor ini dibuat oleh skill ekspor yang lebih baru. Perbarui OpenBot, lalu coba lagi.",
  "error.import.noAgents": "Ekspor tidak berisi agen.",
  "error.import.tooManyAgents": "Ekspor berisi lebih dari {limit} agen.",
  "error.import.tooManyChannels": "Ekspor berisi lebih dari {limit} kanal.",
  "error.import.channelSkipped": "{name}: kanal dilewati karena tidak ada agennya yang ada di ekspor.",
  "error.import.membersLeftOut": "{name}: anggota yang bukan agen dalam ekspor ini tidak disertakan.",
  "error.import.leadNotMember": "{name}: pemimpin bukan anggota, jadi kanal tidak memiliki pemimpin.",
  "error.import.routineLimit": "{name}: hanya {limit} rutinitas pertama yang diimpor.",
  "error.import.routineInvalid":
    '{name}: rutinitas "{routine}" dilewati karena nama, teks, atau jadwalnya tidak valid.',
  "error.import.memoriesSkipped":
    "{name}: {skipped} memori dilewati karena kosong atau lebih panjang dari {limit} karakter.",
  "error.import.memoryLimit": "{name}: hanya {limit} memori pertama yang diimpor.",
  "error.import.manifestMissing": "Ekspor harus berisi {manifest}.",
  "error.import.skillFolderMissing": "{name}: folder skill {skill} tidak memiliki SKILL.md.",
  "error.import.avatarSkipped": "{name}: avatar dilewati karena bukan PNG, JPEG, atau WebP di bawah 512 KB.",
  "error.import.exportClosed": "Ekspor sudah tidak terbuka. Pilih lagi.",
  "error.import.agentNotInExport": "Pilihan menyebut agen yang tidak ada di ekspor.",
  "error.import.channelNotInExport": "Pilihan menyebut kanal yang tidak ada di ekspor.",
  "error.import.serverAgentLimit": "Server dapat memiliki paling banyak {limit} agen.",
  "error.import.exportChanged": "Ekspor berubah setelah diperiksa. Pilih lagi.",
  "error.import.noMembersImported": "Tidak ada agennya yang diimpor.",
  "error.import.leadNotImported": "{name}: pemimpinnya tidak diimpor, jadi tidak memiliki pemimpin.",
  "error.import.routineSkipped": '{name}: rutinitas "{routine}" dilewati. {reason}',
  "error.import.fileRenamed": "{name}: {file} sudah ada, jadi salinan ini disimpan sebagai {saved}.",
  "error.import.fileSkipped": "{name}: file {file} dilewati. {reason}",
  "error.import.chooseZip": "Pilih file .zip.",
  "error.import.unsafeFile": "Ekspor berisi file yang tidak aman: {name}",
  "error.import.tooManyFiles": "Ekspor harus berisi {limit} file atau kurang.",
  "error.import.diskSpace":
    "{name}: file-filenya memerlukan ruang disk kosong {size} GB, sedangkan yang tersedia {free} GB. Kosongkan ruang, lalu impor agen lagi.",
  "error.import.remoteExpandedTooLarge": "Ekspor harus berukuran di bawah 500 MB dan {limit} file setelah diekstrak.",
  "error.import.zipInvalid":
    "File yang dipilih bukan .zip yang valid. Jika Grok Bot masih menyimpannya, tunggu lalu pilih lagi.",
  "error.import.entryDamaged": "File di dalam ekspor rusak.",
  "error.import.foldersSkipped":
    "{number} file di folder .git dan node_modules tidak disertakan. Alat dapat membuatnya lagi.",
  "error.import.empty": "Ekspor kosong.",
  "error.import.remoteZipTooLarge": "Untuk mengimpor ke server yang diikuti, ekspor harus berupa .zip di bawah 100 MB.",
  "error.import.hostBusy": "Server sedang membaca ekspor lain. Coba lagi dalam beberapa menit.",
  "error.import.uploadDiskSpace":
    "Ekspor memerlukan ruang disk kosong {size} GB di server, sedangkan yang tersedia {free} GB. Kosongkan ruang di server, lalu pilih ekspor lagi.",
  "error.import.remoteZipTooLargeOldHost":
    "Server ini menerima ekspor hingga 100 MB. Perbarui OpenBot di server untuk mengimpor ekspor yang lebih besar.",
  "error.import.skillKept":
    '{name}: server sudah memiliki skill "{skill}", jadi agen menggunakan skill tersebut. Minta admin untuk memperbaruinya.',
  "error.import.skillRenamed":
    '{name}: nama skill "{skill}" terlalu mirip dengan nama skill lain, jadi disimpan sebagai "{renamed}".',
  "error.import.hermesNoProfiles":
    "Folder ini tidak memiliki profil Hermes. Pilih folder Hermes yang berisi config.yaml atau SOUL.md.",
  "error.import.hermesClosed": "Profil Hermes sudah tidak terbuka. Baca lagi.",
  "error.import.hermesProfileMissing": "Pilihan menyebut profil Hermes yang belum dibaca.",
  "error.import.hermesSoulLong":
    "{name}: SOUL.md lebih panjang dari {limit} karakter, jadi instruksi hanya menyimpan bagian awalnya. File lengkapnya ada di imported/hermes/SOUL.md.",
  "error.import.hermesSkillSkipped": '{name}: skill "{skill}" dilewati. {reason}',
  "error.import.hermesSkillCodeAdded":
    "Skill ini memiliki kode yang belum ada saat profil dibaca. Baca lagi untuk mengizinkannya.",
  "error.import.hermesLinkNotSaved":
    "{name}: OpenBot tidak dapat menyimpan agen mana yang berasal dari profil ini, jadi impor berikutnya akan menambahkannya sebagai agen baru.",
  "error.import.transferRemoteTooLarge":
    "File transfer untuk server yang diikuti harus di bawah 100 MB. Nonaktifkan file ruang kerja, atau ekspor lebih sedikit agen.",
  "error.import.transferNotFile": "File ini bukan file transfer OpenBot.",
  "error.import.transferNewer": "File ini dibuat oleh versi OpenBot yang lebih baru. Perbarui OpenBot, lalu coba lagi.",
  "error.import.transferEmpty": "File tidak berisi agen maupun pengaturan.",
  "error.import.transferTooLarge":
    "File transfer harus di bawah 2 GB dan 50,000 file. Nonaktifkan file ruang kerja, atau ekspor lebih sedikit agen.",
  "error.import.transferAgentInvalid": "Agen {number} dalam file tidak valid, jadi dilewati.",
  "error.import.transferSettingsInvalid": "Pengaturan aplikasi dalam file tidak valid, jadi tidak diimpor.",
  "error.import.transferModelMissing":
    '{name}: model "{model}" belum tersedia di sini, jadi agen menggunakan model default. Pilih model lagi saat penyedianya siap.',
  "error.import.transferAgentSettingSkipped": "{name}: salah satu pengaturan agen tidak diterapkan. {reason}",
  "error.import.transferChannelInstructionsCut":
    "{name}: hanya {limit} karakter pertama dari instruksi kanal yang ada di file, karena kanal baru dapat memiliki {limit}.",
  "error.import.transferSettingSkipped": "{name} tidak diimpor. {reason}",
  "error.import.transferRunsSkipped": "{name}: riwayat jalannya rutinitas “{routine}” tidak diimpor.",
  "error.import.transferSharedSkillsSkipped": "Skill bersama tidak dapat dibaca, jadi tidak ada di file.",
  "error.import.transferSharedSkillsNotAdded": "Skill bersama dalam file tidak dapat ditambahkan ke server ini.",
  "error.import.transferMemberPreferencesSkipped": { other: "Pilihan {count} anggota tidak dapat disimpan." },
  "error.import.transferSharedSkillExists":
    "Skill bersama dengan nama ini dan file yang berbeda sudah ada di server ini.",
  "error.import.transferServerPreferencesSkipped": {
    other: "{count} preferensi server dalam file tidak valid di sini, jadi tidak diimpor.",
  },
  "error.import.transferRoutineFlowSkipped": "Impor tidak menyertakan sebuah alur rutinitas. {reason}",
  "error.import.transferCustomAgentCommand":
    '{name}: agen kustom tidak diimpor karena menjalankan perintah. Periksa perintah "{command}" dan tambahkan agen lagi di Pengaturan.',
  "error.import.transferSkillLimit":
    "{name}: hanya {limit} dari {total} skill-nya yang ada di file, karena agen dapat memiliki {limit} skill.",
  "error.import.transferFilesGone": "{number} file dihapus saat ekspor berjalan, jadi tidak ada di file.",
  "error.import.transferProviderKey": "{name}: masukkan lagi kunci API-nya di Pengaturan.",
  "error.import.transferAgentEnv": "{name}: masukkan lagi nilai {names} di Pengaturan.",
  "error.import.transferMcpValues":
    "{name}: server MCP ditambahkan dalam keadaan nonaktif. Periksa perintahnya, masukkan lagi nilai dan alamat lengkapnya, lalu aktifkan di Marketplace, Aplikasi.",
  "error.import.transferMcpSignIn":
    "{name}: aplikasi ditambahkan dalam keadaan nonaktif. Hubungkan lagi dan aktifkan di Marketplace, Aplikasi.",
  "error.import.transferValuesCleared":
    "{name}: nilai yang dapat berisi rahasia telah dihapus dari argumen atau alamatnya. Masukkan lagi di Pengaturan.",
  "error.import.transferSharedKept": "{number} file di folder Shared sudah ada di sini, jadi dibiarkan apa adanya.",
  "error.import.transferPartSkipped":
    "Beberapa bagian file tidak dapat diimpor. Bagian lainnya sudah ada di server ini, jadi jangan impor file ini lagi.",
  "error.import.transferChannelInvalid": "Kanal {number} dalam file tidak valid, jadi dilewati.",
  "error.import.transferChannelLimit": "Hanya {limit} kanal pertama yang ada di file.",
  "error.import.transferWorkflowInvalid": "Sebuah alur kerja dalam file tidak valid, jadi dilewati.",
  "error.import.transferRoutineWebhook":
    "{name}: rutinitas “{routine}” memiliki alamat webhook baru. Buka rutinitas, buat rahasia baru, lalu berikan keduanya kepada pengirim.",
  "error.import.transferWorkflowWebhook":
    "{name}: alur kerja memerlukan alamat webhook baru. Buka alur kerja, buat alamatnya lagi, lalu berikan kepada pengirim.",
  "error.import.transferWorkflowConnection":
    "{name}: pilih lagi koneksi Slack, Discord, atau Telegram untuk alur kerja setelah Anda menghubungkannya di sini.",
  "error.import.transferWorkflowNewer":
    "{name}: beberapa langkah memerlukan versi OpenBot yang lebih baru. Langkah tersebut disimpan sebagai catatan terkunci.",
  "error.import.transferWorkflowNewerSettings":
    "{name}: beberapa pengaturan memerlukan versi OpenBot yang lebih baru. Buka alur kerja dan periksa langkah-langkahnya.",
  "error.import.transferWorkflowPaused": "Alur kerja yang diimpor dijeda. Periksa setiap alur kerja, lalu lanjutkan.",
  "error.import.transferHistorySkipped": "{name}: riwayat chat dalam file tidak valid, jadi tidak diimpor.",
  "error.import.transferChatsSkipped": { other: "{name}: {count} chat tidak diimpor." },
  "error.import.transferLocalScripts":
    "{name}: “Skrip lokal” aktif untuk agen ini. Aktifkan lagi di pengaturannya jika Anda memercayai file ini.",
  "error.import.transferAgentNewChats":
    "{name}: “Agen memulai chat baru” aktif untuk agen ini. Aktifkan lagi di pengaturannya jika Anda memercayai file ini.",
  "error.import.transferAlwaysAllow":
    "{name}: Anda selalu mengizinkan agen ini di komputer lain. Di sini agen akan bertanya dulu hingga Anda mengizinkannya lagi.",
  "error.import.transferFolders":
    "{name}: agen ini menggunakan {number} folder di luar ruang kerjanya. Tambahkan lagi di pengaturannya, di Folder.",
  "error.import.transferPartsClosed": "Transfer dengan server terhenti. Coba lagi.",
  "error.import.transferPartInvalid": "Sebagian file transfer tidak diterima dengan benar. Coba lagi.",
  "error.import.transferStepFailed": "Server ini tidak menyimpannya.",
  "error.import.transferNoSpace": "Ruang disk kosong di server tidak cukup untuk file transfer ini.",
} as const satisfies PartialTranslation<typeof source>;
