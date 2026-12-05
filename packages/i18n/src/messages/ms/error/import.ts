import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/import";

export const messages = {
  "error.import.manifestNotJson": "{manifest} bukan JSON yang sah.",
  "error.import.notAgentExport": "{manifest} bukan eksport ejen OpenBot.",
  "error.import.newerExportSkill": "Eksport ini dibuat oleh kemahiran eksport yang lebih baharu. Kemas kini OpenBot dan cuba lagi.",
  "error.import.noAgents": "Eksport tidak mengandungi ejen.",
  "error.import.tooManyAgents": "Eksport mengandungi lebih daripada {limit} ejen.",
  "error.import.tooManyChannels": "Eksport mengandungi lebih daripada {limit} saluran.",
  "error.import.channelSkipped": "{name}: saluran dilangkau kerana tiada satu pun ejennya berada dalam eksport.",
  "error.import.membersLeftOut": "{name}: ahli yang bukan ejen dalam eksport ini ditinggalkan.",
  "error.import.leadNotMember": "{name}: ketua bukan ahli, jadi saluran ini tiada ketua.",
  "error.import.routineLimit": "{name}: hanya {limit} rutin pertama diimport.",
  "error.import.routineInvalid":
    '{name}: rutin "{routine}" dilangkau kerana nama, teks atau jadualnya tidak sah.',
  "error.import.memoriesSkipped":
    "{name}: {skipped} ingatan dilangkau kerana kosong atau lebih panjang daripada {limit} aksara.",
  "error.import.memoryLimit": "{name}: hanya {limit} ingatan pertama diimport.",
  "error.import.manifestMissing": "Eksport mesti mengandungi {manifest}.",
  "error.import.skillFolderMissing": "{name}: folder kemahiran {skill} tiada SKILL.md.",
  "error.import.avatarSkipped": "{name}: avatar dilangkau kerana ia bukan PNG, JPEG atau WebP di bawah 512 KB.",
  "error.import.exportClosed": "Eksport tidak lagi terbuka. Pilihnya semula.",
  "error.import.agentNotInExport": "Pilihan menamakan ejen yang tiada dalam eksport.",
  "error.import.channelNotInExport": "Pilihan menamakan saluran yang tiada dalam eksport.",
  "error.import.serverAgentLimit": "Satu pelayan boleh mempunyai paling banyak {limit} ejen.",
  "error.import.exportChanged": "Eksport berubah selepas disemak. Pilihnya semula.",
  "error.import.noMembersImported": "Tiada satu pun ejennya diimport.",
  "error.import.leadNotImported": "{name}: ketuanya tidak diimport, jadi ia tiada ketua.",
  "error.import.routineSkipped": '{name}: rutin "{routine}" dilangkau. {reason}',
  "error.import.fileRenamed": "{name}: {file} sudah wujud, jadi salinan ini disimpan sebagai {saved}.",
  "error.import.fileSkipped": "{name}: fail {file} dilangkau. {reason}",
  "error.import.chooseZip": "Pilih fail .zip.",
  "error.import.unsafeFile": "Eksport mengandungi fail yang tidak selamat: {name}",
  "error.import.tooManyFiles": "Eksport mesti mempunyai {limit} fail atau kurang.",
  "error.import.diskSpace":
    "{name}: failnya memerlukan {size} GB ruang cakera kosong, dan {free} GB tersedia. Kosongkan ruang, kemudian import ejen itu semula.",
  "error.import.remoteExpandedTooLarge": "Eksport mesti berkembang kepada kurang daripada 500 MB dan {limit} fail.",
  "error.import.zipInvalid":
    "Fail yang dipilih bukan .zip yang sah. Jika Grok Bot masih menyimpannya, tunggu dan pilihnya semula.",
  "error.import.entryDamaged": "Fail rosak dalam eksport.",
  "error.import.foldersSkipped":
    "{number} fail dalam folder .git dan node_modules ditinggalkan. Alat boleh membuatnya semula.",
  "error.import.empty": "Eksport kosong.",
  "error.import.remoteZipTooLarge": "Untuk mengimport ke dalam pelayan yang disertai, eksport mestilah .zip di bawah 100 MB.",
  "error.import.hostBusy": "Pelayan sedang membaca eksport lain. Cuba lagi dalam beberapa minit.",
  "error.import.uploadDiskSpace":
    "Eksport memerlukan {size} GB ruang cakera kosong pada pelayan, dan {free} GB tersedia. Kosongkan ruang pada pelayan, kemudian pilih eksport itu semula.",
  "error.import.remoteZipTooLargeOldHost":
    "Pelayan ini menerima eksport sehingga 100 MB. Kemas kini OpenBot pada pelayan untuk mengimport eksport yang lebih besar.",
  "error.import.skillKept":
    '{name}: pelayan sudah mempunyai kemahiran "{skill}", jadi ejen menggunakan kemahiran itu. Minta pentadbir mengemas kininya.',
  "error.import.skillRenamed":
    '{name}: nama kemahiran "{skill}" terlalu serupa dengan nama kemahiran lain, jadi ia disimpan sebagai "{renamed}".',
  "error.import.hermesNoProfiles":
    "Folder ini tiada profil Hermes. Pilih folder Hermes, yang menyimpan config.yaml atau SOUL.md.",
  "error.import.hermesClosed": "Profil Hermes tidak lagi terbuka. Bacanya semula.",
  "error.import.hermesProfileMissing": "Pilihan menamakan profil Hermes yang tidak dibaca.",
  "error.import.hermesSoulLong":
    "{name}: SOUL.md lebih panjang daripada {limit} aksara, jadi arahan menyimpan bahagian awalnya. Fail penuh ada dalam imported/hermes/SOUL.md.",
  "error.import.hermesSkillSkipped": '{name}: kemahiran "{skill}" dilangkau. {reason}',
  "error.import.hermesSkillCodeAdded":
    "Ia mempunyai kod yang tidak dimilikinya semasa profil dibaca. Bacanya semula untuk membenarkannya.",
  "error.import.hermesLinkNotSaved":
    "{name}: OpenBot tidak dapat menyimpan ejen mana yang datang daripada profil ini, jadi import seterusnya menambahnya sebagai ejen baharu.",
  "error.import.transferRemoteTooLarge":
    "Fail pemindahan untuk pelayan yang disertai mestilah di bawah 100 MB. Matikan fail ruang kerja, atau eksport lebih sedikit ejen.",
  "error.import.transferNotFile": "Fail ini bukan fail pemindahan OpenBot.",
  "error.import.transferNewer": "Versi OpenBot yang lebih baharu membuat fail ini. Kemas kini OpenBot dan cuba lagi.",
  "error.import.transferEmpty": "Fail tidak mengandungi ejen dan tiada tetapan.",
  "error.import.transferTooLarge":
    "Fail pemindahan mestilah di bawah 2 GB dan 50,000 fail. Matikan fail ruang kerja, atau eksport lebih sedikit ejen.",
  "error.import.transferAgentInvalid": "Ejen {number} dalam fail tidak sah, jadi ia dilangkau.",
  "error.import.transferSettingsInvalid": "Tetapan aplikasi dalam fail tidak sah, jadi ia tidak diimport.",
  "error.import.transferModelMissing":
    '{name}: model "{model}" belum tersedia di sini lagi, jadi ejen menggunakan model lalai. Pilih model itu semula apabila penyedianya sedia.',
  "error.import.transferAgentSettingSkipped": "{name}: tetapan ejen tidak digunakan. {reason}",
  "error.import.transferChannelInstructionsCut":
    "{name}: hanya {limit} aksara pertama arahan saluran berada dalam fail, kerana saluran baharu boleh mempunyai {limit}.",
  "error.import.transferSettingSkipped": "{name} tidak diimport. {reason}",
  "error.import.transferRunsSkipped": "{name}: sejarah larian rutin “{routine}” tidak diimport.",
  "error.import.transferSharedSkillsSkipped": "Kemahiran kongsi tidak dapat dibaca, jadi ia tiada dalam fail.",
  "error.import.transferSharedSkillsNotAdded": "Kemahiran kongsi dalam fail tidak dapat ditambahkan ke pelayan ini.",
  "error.import.transferMemberPreferencesSkipped": {
    other: "Pilihan bagi {count} ahli tidak dapat disimpan.",
  },
  "error.import.transferSharedSkillExists": "Kemahiran kongsi dengan nama ini dan fail lain sudah ada pada pelayan ini.",
  "error.import.transferServerPreferencesSkipped": {
    other: "{count} keutamaan pelayan dalam fail tidak sah di sini, jadi ia tidak diimport.",
  },
  "error.import.transferRoutineFlowSkipped": "Import meninggalkan aliran rutin. {reason}",
  "error.import.transferCustomAgentCommand":
    '{name}: ejen tersuai tidak diimport, kerana ia menjalankan perintah. Semak perintah "{command}" dan tambahkan ejen itu semula dalam Tetapan.',
  "error.import.transferSkillLimit":
    "{name}: hanya {limit} daripada {total} kemahirannya berada dalam fail, kerana ejen boleh mempunyai {limit} kemahiran.",
  "error.import.transferFilesGone": "{number} fail telah dipadamkan semasa eksport berjalan, jadi ia tiada dalam fail.",
  "error.import.transferProviderKey": "{name}: masukkan kunci APInya semula dalam Tetapan.",
  "error.import.transferAgentEnv": "{name}: masukkan nilai {names} semula dalam Tetapan.",
  "error.import.transferMcpValues":
    "{name}: pelayan MCP ditambahkan dalam keadaan dimatikan. Semak perintahnya, masukkan nilai dan alamat penuhnya semula, dan hidupkannya dalam Pasaran, Aplikasi.",
  "error.import.transferMcpSignIn":
    "{name}: aplikasi ditambahkan dalam keadaan dimatikan. Sambungkannya semula dan hidupkannya dalam Pasaran, Aplikasi.",
  "error.import.transferValuesCleared":
    "{name}: nilai yang boleh menyimpan rahsia telah dibuang daripada argumen atau alamatnya. Masukkannya semula dalam Tetapan.",
  "error.import.transferSharedKept":
    "{number} fail dalam folder Kongsi sudah ada di sini, jadi ia dikekalkan seadanya.",
  "error.import.transferPartSkipped":
    "Sesetengah bahagian fail tidak dapat diimport. Bahagian lain ada pada pelayan ini, jadi jangan import fail itu semula.",
  "error.import.transferChannelInvalid": "Saluran {number} dalam fail tidak sah, jadi ia dilangkau.",
  "error.import.transferChannelLimit": "Hanya {limit} saluran pertama berada dalam fail.",
  "error.import.transferWorkflowInvalid": "Aliran kerja dalam fail tidak sah, jadi ia dilangkau.",
  "error.import.transferRoutineWebhook":
    "{name}: rutin “{routine}” mempunyai alamat webhook baharu. Bukanya, buat rahsia baharu, dan berikan kedua-duanya kepada penghantar.",
  "error.import.transferWorkflowWebhook":
    "{name}: aliran kerja memerlukan alamat webhook baharu. Bukanya, buat alamat itu semula, dan berikannya kepada penghantar.",
  "error.import.transferWorkflowConnection":
    "{name}: pilih sambungan Slack, Discord atau Telegram bagi aliran kerja itu semula selepas anda menyambungkannya di sini.",
  "error.import.transferWorkflowNewer":
    "{name}: beberapa langkah memerlukan versi OpenBot yang lebih baharu. Ia disimpan sebagai nota terkunci.",
  "error.import.transferWorkflowNewerSettings":
    "{name}: beberapa tetapan memerlukan versi OpenBot yang lebih baharu. Buka aliran kerja dan periksa langkah-langkahnya.",
  "error.import.transferWorkflowPaused": "Aliran kerja yang diimport dijeda. Periksa setiap aliran kerja, kemudian sambungnya semula.",
  "error.import.transferHistorySkipped": "{name}: sejarah sembang dalam fail tidak sah, jadi ia tidak diimport.",
  "error.import.transferChatsSkipped": {
    other: "{name}: {count} sembang tidak diimport.",
  },
  "error.import.transferLocalScripts":
    "{name}: “Skrip setempat” dihidupkan untuk ejen ini. Hidupkannya semula dalam tetapannya jika anda mempercayai fail ini.",
  "error.import.transferAgentNewChats":
    "{name}: “Ejen memulakan sembang baharu” dihidupkan untuk ejen ini. Hidupkannya semula dalam tetapannya jika anda mempercayai fail ini.",
  "error.import.transferAlwaysAllow":
    "{name}: anda sentiasa membenarkan ejen ini pada komputer lain. Di sini ia bertanya dahulu sehingga anda membenarkannya semula.",
  "error.import.transferFolders":
    "{name}: ia menggunakan {number} folder di luar ruang kerjanya. Tambahkannya semula dalam tetapannya, di Folder.",
  "error.import.transferPartsClosed": "Pemindahan dengan pelayan terhenti. Cuba lagi.",
  "error.import.transferPartInvalid": "Sebahagian daripada fail pemindahan tidak tiba dengan betul. Cuba lagi.",
  "error.import.transferStepFailed": "Pelayan ini tidak menyimpannya.",
  "error.import.transferNoSpace": "Tiada ruang cakera kosong yang mencukupi pada pelayan untuk fail pemindahan ini.",
} as const satisfies PartialTranslation<typeof source>;
