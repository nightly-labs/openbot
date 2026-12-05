import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/marketplace";

export const messages = {
  "marketplace.category.coding": "Pengekodan",
  "marketplace.category.design": "Reka Bentuk",
  "marketplace.category.dataAnalytics": "Data & Analitik",
  "marketplace.category.documents": "Dokumen",
  "marketplace.category.productivity": "Produktiviti",
  "marketplace.category.research": "Penyelidikan",
  "marketplace.category.automation": "Automasi",
  "marketplace.category.other": "Lain-lain",
  "marketplace.loadFailed": "Tidak dapat memuatkan marketplace.",
  "marketplace.loading.skills": "Memuatkan kemahiran",
  "marketplace.loading.agents": "Memuatkan ejen",
  "marketplace.noMatch.skills": "Tiada kemahiran yang sepadan dengan carian ini.",
  "marketplace.noMatch.agents": "Tiada ejen yang sepadan dengan carian ini.",
  "marketplace.loadMore": "Muatkan lagi",
  "marketplace.version": "Versi {version}",

  "marketplace.title": "Marketplace",
  "marketplace.kinds": "Jenis kandungan Marketplace",
  "marketplace.tab.agents": "Ejen",
  "marketplace.tab.skills": "Kemahiran",
  "marketplace.description.apps": "Sambungkan alat dan perkhidmatan yang digunakan oleh ejen anda.",
  "marketplace.description.agents": "Ejen sedia guna dengan arahan dan kemahirannya sendiri.",
  "marketplace.description.skills": "Arahan yang mengajar ejen sesuatu tugas atau alat.",

  "marketplace.plugins.missing": "Pemalam ini tiada dalam katalog OpenBot.",

  "marketplace.agents.loadingDetail": "Memuatkan butiran ejen…",
  "marketplace.agents.skills": "Kemahiran",
  "marketplace.agents.routines": "Rutin",
  "marketplace.agents.routineInactive": "Tidak aktif",
  "marketplace.agents.by": "oleh {name}",
  "marketplace.agents.routineCount": { other: "{count} rutin" },
  "marketplace.agents.yours": "Ejen anda",
  "marketplace.agents.all": "Semua ejen",
  "marketplace.agents.missing": "Ejen ini tiada dalam Marketplace.",
  "marketplace.agents.trust.reviewed": "Dibuat oleh pengguna OpenBot lain. OpenBot telah menyemaknya sebelum diterbitkan.",
  "marketplace.agents.trust.reviewedBeforeAdd":
    "Dibuat oleh pengguna OpenBot lain. OpenBot telah menyemaknya sebelum diterbitkan. Ia boleh bertindak bagi pihak anda setelah ditambah.",
  "marketplace.agents.trust.pending": "Dikongsi oleh penciptanya sebelum OpenBot menyemaknya.",
  "marketplace.agents.trust.pendingBeforeAdd":
    "Dikongsi oleh penciptanya sebelum OpenBot menyemaknya. Ia boleh bertindak bagi pihak anda setelah ditambah.",
  "marketplace.agents.source.pending": "Belum disemak lagi",

  "marketplace.skill.loading": "Memuatkan kemahiran",
  "marketplace.try.readFailed": "OpenBot tidak dapat membaca kemahiran ejen ini. Cuba lagi.",
  "marketplace.try.enable": "Dayakan kemahiran ini dalam tetapan ejen untuk mencubanya.",
  "marketplace.try.repair": "Baiki kemahiran ini dalam tetapan ejen untuk mencubanya.",
  "marketplace.try.update": "Kemas kini kemahiran ini untuk mencuba versi ini.",
  "marketplace.try.composerUnavailable": "Penggubah ejen tidak tersedia.",

  "marketplace.open": "Buka {name}",
  "marketplace.tab.apps": "Aplikasi",
  "marketplace.crumbs.label": "Lokasi",
  "marketplace.search.label": "Cari di marketplace",
  "marketplace.search.placeholder": "Cari",
  "marketplace.installs": { other: "{installs} pemasangan" },
  "marketplace.filter.clear": "Kosongkan penapis",
  "marketplace.noMatch.apps": "Tiada aplikasi yang sepadan dengan carian ini.",
  "marketplace.noMatch.filters": "Tiada yang sepadan dengan penapis.",
  "marketplace.noMatch.showAgents": { other: "Tunjuk {count} ejen" },
  "marketplace.noMatch.showApps": { other: "Tunjuk {count} aplikasi" },
  "marketplace.noMatch.showSkills": { other: "Tunjuk {count} kemahiran" },
  "marketplace.empty.agents": "Belum ada ejen dalam marketplace.",
  "marketplace.empty.apps": "Belum ada aplikasi dalam marketplace.",
  "marketplace.empty.skills": "Belum ada kemahiran dalam marketplace.",
  "marketplace.properties.creator": "Pencipta",
  "marketplace.properties.category": "Kategori",
  "marketplace.properties.version": "Versi",
  "marketplace.properties.updated": "Dikemas kini",
  "marketplace.properties.installs": "Pemasangan",

  "marketplace.agent.add": "Tambah",
  "marketplace.agent.addNamed": "Tambah {name}",
  "marketplace.agent.addAgent": "Tambah ejen",
  "marketplace.agent.added": "Ditambah",
  "marketplace.agent.updateAvailable": "Kemas kini tersedia",
  "marketplace.agent.update": "Kemas kini",
  "marketplace.agent.openChat": "Buka sembang",

  "marketplace.agentUpdate.title": "Kemas kini {name}?",
  "marketplace.agentUpdate.body": {
    other: "{count} kemahiran mempunyai perubahan tempatan. Ia kekal seperti sedia ada melainkan anda memilih Ganti.",
  },
  "marketplace.agentUpdate.listLabel": "Kemahiran dengan perubahan tempatan",
  "marketplace.agentUpdate.keep": "Perubahan anda kekal",
  "marketplace.agentUpdate.lost": "Perubahan anda akan hilang",
  "marketplace.agentUpdate.choiceLabel": "Kekalkan atau gantikan {name}",
  "marketplace.agentUpdate.keepOption": "Kekalkan",
  "marketplace.agentUpdate.replace": "Gantikan",
  "marketplace.agentUpdate.others": {
    other: "{count} kemahiran lain turut dikemas kini.",
  },
  "marketplace.agentUpdate.confirm": "Kemas kini ejen",

  "marketplace.app.connect": "Sambung",
  "marketplace.app.reconnect": "Sambung semula",
  "marketplace.app.connectNamed": "Sambungkan {name}",
  "marketplace.app.reconnectNamed": "Sambung semula {name}",
  "marketplace.app.connected": "Disambungkan",
  "marketplace.app.attention": "Perlu perhatian",
  "marketplace.app.partialTitle": "{name} tidak lengkap",
  "marketplace.app.partialDescription": "Sesetengah aplikasi atau kemahirannya tidak dipasang. Sambung semula akan memasangnya.",
  "marketplace.app.pausedTitle": "{name} dimatikan",
  "marketplace.app.pausedDescription": "Ejen tidak mendapat alat daripada {name}. Sambung semula akan menghidupkannya.",
  "marketplace.app.notConnected": "Tidak disambungkan",
  "marketplace.app.paused": "Dijeda",
  "marketplace.app.custom": "Pelayan MCP",
  "marketplace.app.githubTagline": "Repositori, isu dan permintaan tarik",
  "marketplace.app.onePasswordTagline": "Log masuk ke laman dengan log masuk yang anda kongsi",
  "marketplace.app.slackTagline": "Sebutan dan mesej langsung dalam Slack",
  "marketplace.app.discordTagline": "Sebutan dan mesej langsung dalam Discord",
  "marketplace.app.telegramTagline": "Kumpulan dan sembang langsung dalam Telegram",
  "marketplace.app.whatsappTagline": "Sembang anda sendiri dan orang yang anda benarkan dalam WhatsApp",
  "marketplace.app.bitwardenTagline": "Log masuk ke laman dengan log masuk daripada folder kongsi",
  "marketplace.app.protonPassTagline": "Log masuk ke laman dengan log masuk daripada peti besi kongsi",
  "marketplace.xApp.title": "X",
  "marketplace.xApp.tagline": "Balas hantaran di X dengan @openbot_, dan ejen akan melakukan kerjanya",
  "marketplace.xApp.description":
    "X menambah satu ejen, juga dipanggil X, pada pelayan ini. Di X, balas mana-mana hantaran dan sebut @openbot_ dengan apa yang anda mahu: ringkaskannya, terjemahkannya, draf balasan, simpan nota atau tetapkan peringatan. Sambungan OpenBot untuk Chrome membaca hantaran tersebut dan menghantarnya kepada ejen X, dan X menyiarkan balasan anda seperti biasa. Jawapannya menunggu dalam sembang X di OpenBot. Ejen X tidak pernah menyiarkan, menyukai, mengikuti atau menghantar mesej di X.",
  "marketplace.xApp.developer": "OpenBot",
  "marketplace.xApp.notSetUp": "Belum disediakan",
  "marketplace.xApp.setUp": "Sediakan",
  "marketplace.xApp.howTitle": "Cara ia berfungsi",
  "marketplace.xApp.howReplyTitle": "Balas di X.",
  "marketplace.xApp.howReply":
    "Balas mana-mana hantaran dan sebut @openbot_ dengan apa yang anda mahu, contohnya “@openbot_ summarize this”.",
  "marketplace.xApp.howSendTitle": "Sambungan menghantarnya.",
  "marketplace.xApp.howSend":
    "OpenBot untuk Chrome membaca hantaran tersebut dan hantaran di atasnya lalu menghantarnya kepada ejen X. X menyiarkan balasan anda seperti biasa.",
  "marketplace.xApp.howWorkTitle": "X melakukan kerjanya.",
  "marketplace.xApp.howWork": "Jawapannya menunggu dalam sembang X di OpenBot. Tiada apa-apa daripada OpenBot dipaparkan di X.",
  "marketplace.xApp.agentTitle": "Ejen",
  "marketplace.xApp.agentDescription": "X menjawab setiap hantaran yang anda hantar daripada X dalam sembangnya sendiri.",
  "marketplace.xApp.extensionTitle": "Dalam Chrome",
  "marketplace.xApp.extensionDescription": "X hanya berfungsi melalui sambungan OpenBot untuk Chrome.",
  "marketplace.xApp.extensionName": "OpenBot for Chrome",
  "marketplace.xApp.extensionNote":
    "Buka panel sisinya dan log masuk ke pelayan ini. Ia membaca hantaran hanya apabila anda membalas dengan @openbot_.",
  "marketplace.xApp.getExtension": "Dapatkan sambungan",
  "marketplace.xApp.stepExtension": "Sambungan",
  "marketplace.xApp.stepAgent": "Ejen",
  "marketplace.xApp.next": "Seterusnya",
  "marketplace.xApp.extensionStepTitle": "Tambah OpenBot ke Chrome",
  "marketplace.xApp.extensionStepDescription":
    "Sambungan membaca hantaran di X apabila anda membalas dengan @openbot_ dan menghantarnya ke pelayan ini.",
  "marketplace.xApp.extensionStepStore": "Buka halaman OpenBot di Chrome Web Store",
  "marketplace.xApp.extensionStepAdd": "Klik Add to Chrome",
  "marketplace.xApp.extensionStepSignIn": "Buka panel sisi OpenBot dan log masuk ke pelayan ini",
  "marketplace.xApp.agentStepTitle": "Tambah ejen X",
  "marketplace.xApp.agentStepDescription": "X menerima hantaran yang anda hantar daripada X. OpenBot menambahkannya pada pelayan ini.",
  "marketplace.xApp.agentDoesReceive": "Menerima setiap hantaran yang anda balas di X dengan @openbot_",
  "marketplace.xApp.agentDoesWork": "Meringkaskan, menterjemah, mendraf balasan, menyimpan nota dan menetapkan peringatan",
  "marketplace.xApp.agentDoesNoPost": "Tidak pernah menyiarkan di X: jawapannya menunggu dalam sembangnya",
  "marketplace.xApp.addAgent": "Tambah ejen",
  "marketplace.xApp.doneTitle": "X sedia",
  "marketplace.xApp.doneDescription": "Balas hantaran di X dan sebut @openbot_. Jawapannya menunggu dalam sembang X.",
  "marketplace.app.onePasswordCategory": "Pengurusan Log Masuk dan Kelayakan",
  "marketplace.app.yourApps": "Aplikasi anda",
  "marketplace.app.off": "Mati",
  "marketplace.app.addCustom": "Tambah tersuai",
  "marketplace.app.server": "Pelayan",
  "marketplace.app.command": "Arahan",
  "marketplace.app.address": "Alamat",
  "marketplace.app.disconnect.title": "Putuskan sambungan {name}",
  "marketplace.app.disconnect.description":
    "Buang {name} dan kemahirannya daripada komputer ini. Anda boleh menyambungkannya semula nanti.",
  "marketplace.app.disconnect.action": "Putuskan sambungan",
  "marketplace.app.remove.title": "Buang pelayan",
  "marketplace.app.remove.description": "Ejen anda tidak lagi boleh menggunakan pelayan ini. Tetapannya dipadam.",
  "marketplace.app.remove.action": "Buang",
  "marketplace.app.remove.confirmTitle": "Buang {name}?",
  "marketplace.app.remove.keep": "Kekalkan",
  "marketplace.app.replace.title": "Gantikan {server}?",
  "marketplace.app.replace.description":
    "Anda sudah mempunyai pelayan bernama {server}, tetapi ia bukan {name}. Gantikannya dengan {name}? Alamat dan kunci yang disimpan akan dipadam.",
  "marketplace.app.replace.action": "Gantikan",
  "marketplace.app.connection": "Sambungan",
  "marketplace.app.access.use": "Boleh guna",
  "marketplace.app.access.noAgents": "Tiada ejen",
  "marketplace.app.access.agentsOf": "Ejen yang boleh menggunakan {name}",
  "marketplace.app.access.chooseAgents": "{name}: {summary}. Pilih ejen",
  "marketplace.app.access.level": "Akses {role} ke {name}",
  "marketplace.app.setup.account": "Log masuk dengan akaun {name} anda dalam pelayar.",
  "marketplace.app.setup.key": "Memerlukan kunci API daripada akaun {name} anda.",
  "marketplace.app.setup.keySaved": "{field} disimpan pada {host}.",
  "marketplace.app.account.removeDescription": "OpenBot memadam log masuk akaun ini pada {host}.",
  "marketplace.app.setup.desktop": "Berjalan dalam aplikasi desktop {name} di {address}.",
  "marketplace.app.setup.desktopConnected": "Disambungkan ke {address}.",
  "marketplace.app.setup.open": "Tiada log masuk atau kunci diperlukan.",
  "marketplace.app.blocked.update":
    "{host} menjalankan versi OpenBot lama yang tidak dapat menyambungkan aplikasi. Kemas kini OpenBot pada {host}, atau minta pemiliknya mengemas kininya.",
  "marketplace.app.blocked.member":
    "Hanya pemilik atau pentadbir {host} boleh menyambungkan aplikasi di sana. Minta salah seorang daripada mereka menyambungkan {name}, atau mengemas kini OpenBot pada {host} supaya ahli boleh menyambungkan aplikasi.",
  "marketplace.app.blocked.mac": "{name} hanya berfungsi pada Mac yang menjalankan OpenBot.",
  "marketplace.app.connectAgain": "Sambung semula",
  "marketplace.app.automation.askOnInstall": "Minta akses macOS semasa pemasangan",
  "marketplace.app.automation.title": "Akses kepada aplikasi Apple",
  "marketplace.app.automation.description":
    "macOS menunjukkan satu gesaan untuk setiap aplikasi. Aplikasi yang ditutup akan dibuka seketika, kemudian ditutup semula.",
  "marketplace.app.automation.request": "Minta akses",
  "marketplace.app.automation.allowed": "OpenBot kini boleh mengawal semua aplikasi Apple.",
  "marketplace.app.automation.refused":
    "macOS tidak memberikan akses kepada {apps}. Benarkan OpenBot dalam System Settings › Privacy & Security › Automation.",
  "marketplace.app.automation.failed": "OpenBot tidak dapat bertanya kepada macOS tentang {apps}. Cuba lagi.",
  "marketplace.app.automation.app.calendar": "Calendar",
  "marketplace.app.automation.app.contacts": "Contacts",
  "marketplace.app.automation.app.mail": "Mail",
  "marketplace.app.automation.app.notes": "Notes",
  "marketplace.app.automation.app.reminders": "Reminders",
  "marketplace.app.automation.app.messages": "Messages",
  "marketplace.app.automation.app.safari": "Safari",
  "marketplace.app.signInTitle": "Log masuk ke {name} semula",
  "marketplace.app.signInDescription":
    "{name} menolak log masuk yang disimpan. Ejen anda tidak dapat menggunakannya sehingga anda log masuk semula.",

  "marketplace.plugin.aave.tagline": "Data dan transaksi Aave",
  "marketplace.plugin.aave.description":
    "Aave membantu pengguna meneroka pasaran Aave V3 dan V4 secara langsung, menyemak kedudukan dompet dan tadbir urus DAO, mensimulasikan tindakan pinjaman, dan menyediakan transaksi tanpa penjagaan. Setiap transaksi dipulangkan tanpa tandatangan: pemalam membaca pasaran dan menulis panggilan, manakala dompet kekal bersama pengguna.",
  "marketplace.plugin.aave.app":
    "Pasaran V3 dan V4 langsung, kedudukan dompet, tadbir urus DAO, dan transaksi tersedia, melalui satu pelayan MCP.",
  "marketplace.plugin.aave.prompt.stablecoinYield": "Di manakah saya boleh memperoleh hasil tertinggi untuk stablecoin di Aave sekarang?",
  "marketplace.plugin.aave.prompt.usdcRates": "Mana yang membayar lebih untuk USDC sekarang, Aave V3 atau V4 di Ethereum?",
  "marketplace.plugin.aave.prompt.healthFactor":
    "Apakah faktor kesihatan bagi 0x0a42b2f3a0d54157dbd7cc346335a4f1909fc02c, dan berapa jauh daripada pencairan?",
  "marketplace.plugin.canva.tagline": "Reka bentuk, aset dan eksport",
  "marketplace.plugin.canva.description":
    "Canva membolehkan pengguna mencipta dan menyunting reka bentuk menggunakan kata-kata, mencari pustaka reka bentuk mereka sendiri, memuat naik dan menyusun aset, mengeksport dalam format yang diperlukan oleh saluran, dan meninggalkan komen di tempat kerja. Setiap pengguna log masuk ke akaun Canva mereka sendiri, dan ejen boleh melakukan apa yang akaun itu boleh lakukan.",
  "marketplace.plugin.canva.app":
    "Penciptaan dan penyuntingan reka bentuk, carian pustaka, pengurusan aset dan jenama, eksport, dan komen, melalui satu pelayan MCP.",
  "marketplace.plugin.canva.prompt.recentDesign": "Tunjukkan reka bentuk Canva saya yang paling baru disunting.",
  "marketplace.plugin.canva.prompt.socialResize": "Ubah saiz poster pelancaran saya untuk Instagram dan eksport kedua-duanya sebagai PNG.",
  "marketplace.plugin.canva.prompt.deckFromNotes": "Tukarkan nota keluaran ini kepada pembentangan Canva enam slaid.",
  "marketplace.plugin.linear.tagline": "Isu dan pengisihan projek",
  "marketplace.plugin.linear.description":
    "Linear membolehkan ejen menyenaraikan isu yang diberikan, mengisih tunggakan, mengemas kini status, dan mendraf isu baharu dalam ruang kerja milik akaun yang log masuk. Setiap pengguna log masuk ke akaun Linear mereka sendiri melalui pelayar.",
  "marketplace.plugin.linear.app":
    "Carian isu, pengisihan, kemas kini status, dan penciptaan isu, melalui pelayan MCP Linear dengan log masuk pelayar.",
  "marketplace.plugin.linear.prompt.myWeek": "Apakah yang ditugaskan kepada saya minggu ini?",
  "marketplace.plugin.linear.prompt.backlog": "Isih tunggakan: apakah yang lapuk, disekat, atau tiada pemilik?",
  "marketplace.plugin.linear.prompt.newIssue": "Failkan isu untuk ranap dalam baris gilir penyegerakan dengan langkah penghasilan semula.",
  "marketplace.plugin.notion.tagline": "Dokumen dan pangkalan pengetahuan",
  "marketplace.plugin.notion.description":
    "Notion membolehkan ejen membaca dan menulis halaman, mencari ruang kerja, dan menyimpan nota mesyuarat serta spesifikasi di tempat pasukan sudah bekerja. Setiap pengguna log masuk ke akaun Notion mereka sendiri melalui pelayar.",
  "marketplace.plugin.notion.app":
    "Carian halaman, membaca, menulis, dan navigasi ruang kerja, melalui pelayan MCP Notion dengan log masuk pelayar.",
  "marketplace.plugin.notion.prompt.findSpec": "Cari spesifikasi pelancaran semasa dan ringkaskan soalan terbuka.",
  "marketplace.plugin.notion.prompt.meetingNotes":
    "Tukarkan poin ini menjadi nota mesyuarat berstruktur dalam ruang pasukan saya.",
  "marketplace.plugin.notion.prompt.updateDoc": "Kemas kini dokumen orientasi dengan senarai semak keluaran baharu.",
  "marketplace.plugin.cobrain.tagline": "Memori kongsi untuk ejen AI anda",
  "marketplace.plugin.cobrain.description":
    "Cobrain ialah memori Markdown yang boleh dibaca dan ditulis oleh setiap AI yang anda sambungkan. Ejen memuatkan konteks klien atau projek sebelum bekerja, mencari nota dan keputusan lepas, dan menyimpan apa yang dipelajari supaya bebenang seterusnya bermula di tempat bebenang terakhir tamat. Setiap pengguna log masuk ke akaun Cobrain mereka sendiri.",
  "marketplace.plugin.cobrain.app": "Baca, cari dan tulis nota dalam otak Cobrain anda melalui satu pelayan MCP.",
  "marketplace.plugin.cobrain.prompt.startSession": "Muatkan konteks Cobrain saya untuk projek ini sebelum kita mula.",
  "marketplace.plugin.cobrain.prompt.searchDecision": "Cari nota Cobrain saya untuk apa yang kita putuskan tentang harga.",
  "marketplace.plugin.cobrain.prompt.saveNote": "Simpan nota dalam Cobrain dengan apa yang kita lakukan hari ini dan apa yang tinggal.",
  "marketplace.plugin.honcho.tagline": "Memori anda merentas alat AI",
  "marketplace.plugin.honcho.description":
    "Honcho oleh Plastic Labs memberi ejen memori jangka panjang tentang anda yang boleh dikongsi oleh alat AI lain yang anda sambungkan. Ejen menyimpan apa yang dipelajarinya, dan Honcho menaakulnya untuk membina model keutamaan, matlamat dan cara kerja anda. Ejen bertanya soalan kepadanya sebelum bermula. Ejen OpenBot menyimpan memori mereka sendiri juga; Honcho ialah memori yang mengikuti anda ke alat lain. Mesej yang disimpan ejen dihantar ke akaun Honcho anda.",
  "marketplace.plugin.honcho.app": "Simpan dan tanya memori jangka panjang dalam ruang kerja Honcho anda melalui satu pelayan MCP.",
  "marketplace.plugin.honcho.prompt.recall": "Tanya Honcho apa yang ia tahu tentang cara saya suka bekerja sebelum kita mula.",
  "marketplace.plugin.honcho.prompt.save": "Simpan keputusan daripada bebenang ini ke Honcho.",
  "marketplace.plugin.honcho.prompt.preferences": "Apakah yang Honcho katakan tentang gaya penulisan saya? Gunakannya untuk draf ini.",
  "marketplace.plugin.honcho.hint.apiKey": "Cipta kunci di app.honcho.dev.",
  "marketplace.plugin.hindsight.tagline": "Memori yang belajar mengikut masa",
  "marketplace.plugin.hindsight.description":
    "Hindsight oleh Vectorize memberi ejen memori jangka panjang dalam Hindsight Cloud. Ejen mengekalkan fakta dan peristiwa, mengingatnya semula mengikut makna, masa dan entiti, serta merenungnya untuk membentuk model mental. Memori disimpan dalam bank, dan ejen boleh membuat bank untuk setiap projek atau orang. Ejen OpenBot menyimpan memori mereka sendiri juga; Hindsight ialah memori yang boleh dikongsi oleh alat AI lain yang anda sambungkan. Apa yang dikekalkan ejen dihantar ke akaun Hindsight Cloud anda.",
  "marketplace.plugin.hindsight.app":
    "Kekalkan, ingat semula dan renung memori dalam bank Hindsight Cloud anda melalui satu pelayan MCP.",
  "marketplace.plugin.hindsight.prompt.recall":
    "Ingat semula daripada Hindsight apa yang kita tahu tentang projek ini sebelum kita mula.",
  "marketplace.plugin.hindsight.prompt.retain":
    "Kekalkan keputusan dan soalan terbuka daripada bebenang ini dalam Hindsight.",
  "marketplace.plugin.hindsight.prompt.reflect":
    "Renung memori Hindsight saya: apakah corak yang anda lihat dalam kerja saya bulan lepas?",
  "marketplace.plugin.hindsight.hint.apiKey": "Cipta kunci pada halaman Connect di Hindsight Cloud.",
  "marketplace.plugin.figma.tagline": "Reka bentuk dan prototaip",
  "marketplace.plugin.figma.description":
    "Figma membolehkan ejen membaca fail reka bentuk, memeriksa komponen, gaya dan pemboleh ubah, serta menyerahkan spesifikasi pengeluaran kepada jurutera. Ia bersambung ke pelayan MCP dalam aplikasi desktop Figma pada komputer ini. Pelayan hanya boleh membaca reka bentuk; sokongan tulis sedang dibangunkan.",
  "marketplace.plugin.figma.app":
    "Konteks reka bentuk, metadata, pemboleh ubah dan tangkapan skrin, melalui pelayan MCP dalam aplikasi desktop Figma. Baca sahaja buat masa ini.",
  "marketplace.plugin.figma.prompt.handoff": "Serahkan fail daftar keluar: senaraikan skrin, komponen, dan gaya.",
  "marketplace.plugin.figma.prompt.audit": "Audit fail ini untuk penggunaan jarak dan warna yang tidak konsisten.",
  "marketplace.plugin.figma.prompt.assets": "Ekstrak ikon pemasaran pada 2x untuk berkas aplikasi.",
  "marketplace.plugin.paper.tagline": "Kanvas reka bentuk dibina atas HTML dan CSS",
  "marketplace.plugin.paper.description":
    "Paper membolehkan ejen membaca dan menulis fail reka bentuk yang dibuka dalam Paper Desktop: memeriksa papan seni, pilihan, gaya terkomputasi, JSX dan token, serta mencipta atau menukar bingkai, teks dan gaya. Pasang Paper Desktop, bukanya sekali, dan buka fail sebelum anda mula. OpenBot memulakan Paper CLI yang dipasang oleh Paper Desktop. Paper tidak memerlukan kunci. Alat tulis mengubah fail yang terbuka, jadi semak setiap penulisan sebelum anda meluluskannya.",
  "marketplace.plugin.paper.app":
    "Membaca dan menulis fail Paper Desktop yang terbuka, melalui pelayan MCP tempatan yang digeganti oleh Paper CLI. Memerlukan Paper Desktop dengan fail terbuka.",
  "marketplace.plugin.paper.prompt.implement":
    "Laksanakan bingkai Paper yang dipilih dalam pangkalan kod ini, dengan konvensyen kod kami.",
  "marketplace.plugin.paper.prompt.codeToDesign":
    "Gunakan gaya dalam repositori ini dan reka halaman tetapan dalam Paper.",
  "marketplace.plugin.paper.prompt.tokens":
    "Senaraikan token reka bentuk dalam fail Paper yang terbuka dan bandingkannya dengan tema kami.",
  "marketplace.plugin.higgsfield.tagline": "Imej, video dan audio AI",
  "marketplace.plugin.higgsfield.description":
    "Higgsfield membolehkan ejen menjana imej, video, watak dan audio dengan model Higgsfield seperti Seedance, Kling, Veo dan MiniMax Hailuo, menyemak baki kredit, dan melayari Asset Library. Hasil disimpan ke Higgsfield Assets pengguna. Setiap pengguna log masuk ke akaun Higgsfield mereka sendiri melalui pelayar. Setiap penjanaan menggunakan kredit akaun tersebut pada kadar standard, termasuk pada pelan tanpa had.",
  "marketplace.plugin.higgsfield.app":
    "Penjanaan imej, video dan audio, watak, kredit dan aset, melalui pelayan MCP Higgsfield dengan log masuk pelayar.",
  "marketplace.plugin.higgsfield.prompt.credits": "Berapa banyak kredit Higgsfield yang saya ada?",
  "marketplace.plugin.higgsfield.prompt.productShot":
    "Buat foto produk Higgsfield bagi cawan seramik di atas meja kayu.",
  "marketplace.plugin.higgsfield.prompt.clip": "Buat video Higgsfield 5 saat ombak ketika matahari terbenam.",
  "marketplace.plugin.sunra.tagline": "Imej, video, audio dan 3D AI",
  "marketplace.plugin.sunra.description":
    "Sunra membolehkan ejen membuat imej, video, audio dan model 3D dengan model seperti GPT Image, Nano Banana, Seedream, FLUX, Seedance, Kling dan Veo, menyemak baki kredit, dan membaca hasilnya. Hasil dihantar ke projek dalam akaun Sunra pengguna. Setiap pengguna log masuk ke akaun Sunra mereka sendiri melalui pelayar. Sunra memetik kos setiap penjanaan dahulu, dan membelanjakan kredit akaun tersebut hanya selepas ia disahkan.",
  "marketplace.plugin.sunra.app":
    "Penjanaan imej, video, audio dan 3D, kredit dan hasil, melalui pelayan MCP Sunra dengan log masuk pelayar.",
  "marketplace.plugin.sunra.prompt.balance": "Berapa banyak kredit Sunra yang saya ada?",
  "marketplace.plugin.sunra.prompt.poster": "Buat poster Sunra pasar malam dalam hujan, dalam format potret.",
  "marketplace.plugin.sunra.prompt.clip":
    "Buat video Sunra 5 saat bot kertas di atas sungai. Beritahu saya kosnya dahulu.",
  "marketplace.plugin.elevenlabs.tagline": "Pertuturan, suara dan ejen suara",
  "marketplace.plugin.elevenlabs.description":
    "ElevenLabs membolehkan ejen menukar teks kepada pertuturan, bekerja dengan suara, serta mencipta, menguji dan menyemak ejen suara ElevenLabs dan perbualan mereka. Audio yang dijana dipulangkan sebagai pautan muat turun jangka pendek. Setiap pengguna log masuk ke akaun ElevenLabs mereka sendiri melalui pelayar, dan setiap penjanaan menggunakan kredit akaun tersebut.",
  "marketplace.plugin.elevenlabs.app":
    "Teks ke pertuturan, suara, dan pengurusan ejen suara, melalui pelayan MCP ElevenLabs dengan log masuk pelayar.",
  "marketplace.plugin.elevenlabs.prompt.speech":
    "Baca perenggan ini dengan lantang menggunakan suara ElevenLabs yang tenang dan berikan audionya kepada saya.",
  "marketplace.plugin.elevenlabs.prompt.agents": "Senaraikan ejen suara ElevenLabs saya dan suara yang digunakan oleh setiap satu.",
  "marketplace.plugin.elevenlabs.prompt.conversations":
    "Ringkaskan sepuluh perbualan terakhir ejen suara sokongan saya.",
  "marketplace.plugin.appleApps.tagline": "Mail, Calendar dan banyak lagi pada Mac anda",
  "marketplace.plugin.appleApps.description":
    "Apple apps membolehkan ejen menggunakan Mail, Calendar, Contacts, Reminders, Notes, Messages dan Safari pada Mac ini. Ia hanya berfungsi pada macOS. OpenBot memulakan mcp-icloud, pelayan komuniti yang tidak dibuat oleh Apple atau OpenBot. Pelayan mengawal aplikasi melalui AppleScript, pada komputer ini, dan tidak memerlukan akaun atau kunci. Apabila anda memasangnya, OpenBot boleh meminta akses macOS kepada semua aplikasi ini sekaligus, dengan satu gesaan bagi setiap aplikasi. Jika tidak, macOS akan bertanya kali pertama ejen menggunakan aplikasi. Untuk menukarnya kemudian, buka System Settings › Privacy & Security › Automation. Ejen boleh menghantar e-mel dan iMessage, serta menukar atau memadam acara, kenalan dan peringatan, jadi semak setiap penulisan sebelum anda meluluskannya. Apa yang dibaca oleh alat, seperti teks e-mel, dihantar kepada penyedia model ejen.",
  "marketplace.plugin.appleApps.app":
    "Mail, Calendar, Contacts, Reminders, Notes, Messages dan Safari, melalui pelayan mcp-icloud tempatan. Memerlukan macOS dan akses Automation.",
  "marketplace.plugin.appleApps.prompt.unread": "Ringkaskan e-mel belum dibaca saya dalam Apple Mail dari hari ini.",
  "marketplace.plugin.appleApps.prompt.today": "Apakah yang ada pada Apple Calendar saya hari ini dan esok?",
  "marketplace.plugin.appleApps.prompt.schedule":
    "Cari e-mel terkini tentang mesyuarat projek dan tambah mesyuarat itu ke kalendar saya.",
  "marketplace.plugin.sentry.tagline": "Ralat dan pengisihan ranap",
  "marketplace.plugin.sentry.description":
    "Sentry membolehkan ejen mencari ralat terkini, memeriksa jejak tindanan dan keluaran yang terjejas, serta meringkaskan apa yang rosak selepas pengerahan. Setiap pengguna log masuk ke akaun Sentry mereka sendiri melalui pelayar.",
  "marketplace.plugin.sentry.app":
    "Carian ralat, pemeriksaan isu, dan kesihatan keluaran, melalui pelayan MCP Sentry dengan log masuk pelayar.",
  "marketplace.plugin.sentry.prompt.newErrors": "Apakah ralat baharu yang muncul sejak pengerahan semalam?",
  "marketplace.plugin.sentry.prompt.topCrash": "Terangkan ranap teratas dalam projek mudah alih dan punca yang mungkin.",
  "marketplace.plugin.sentry.prompt.releaseHealth": "Sejauh manakah kesihatan keluaran semasa berbanding yang lepas?",
  "marketplace.plugin.gitlab.tagline": "Isu, permintaan gabungan dan saluran paip",
  "marketplace.plugin.gitlab.description":
    "GitLab membolehkan ejen mencari projek, membaca dan mencipta isu, menyemak dan mengemas kini permintaan gabungan, membaca fail repositori dan komit, serta menyemak saluran paip dan tugas CI di GitLab.com. Setiap pengguna log masuk ke akaun GitLab mereka sendiri melalui pelayar. Ejen mendapat kebenaran yang sama seperti pengguna: mereka boleh menolak komit, menukar isu dan permintaan gabungan, serta menggabungkannya. Untuk GitLab hos sendiri, tambah pelayan MCP dengan alamat GitLab anda diikuti dengan /api/v4/mcp dalam tetapan pelayan MCP, dan log masuk di sana.",
  "marketplace.plugin.gitlab.app":
    "Projek, isu, permintaan gabungan, repositori dan saluran paip CI, melalui pelayan MCP GitLab dengan log masuk pelayar.",
  "marketplace.plugin.gitlab.prompt.reviewQueue": "Permintaan gabungan manakah yang menunggu semakan saya?",
  "marketplace.plugin.gitlab.prompt.failedPipeline": "Mengapakah saluran paip terakhir pada cabang lalai gagal?",
  "marketplace.plugin.gitlab.prompt.newIssue": "Failkan isu untuk ranap dalam baris gilir penyegerakan dengan langkah penghasilan semula.",
  "marketplace.plugin.vercel.tagline": "Pengerahan, log binaan dan projek",
  "marketplace.plugin.vercel.description":
    "Vercel membolehkan ejen menyenaraikan projek dan pengerahan terkini, membaca log binaan dan masa jalan, serta mencari punca binaan gagal. Setiap pengguna log masuk ke akaun Vercel mereka sendiri melalui pelayar dan memilih pasukan yang boleh digunakan oleh ejen. Dalam pasukan tersebut, ejen mendapat hak yang sama seperti akaun pengguna. Mereka juga boleh menukar pemboleh ubah persekitaran, domain, rekod DNS dan pengerahan, serta membeli domain.",
  "marketplace.plugin.vercel.app":
    "Projek, pengerahan, log binaan, dan log masa jalan, melalui pelayan MCP Vercel dengan log masuk pelayar.",
  "marketplace.plugin.vercel.prompt.failedBuild": "Mengapakah pengerahan pengeluaran terakhir gagal?",
  "marketplace.plugin.vercel.prompt.recentDeployments": "Senaraikan pengerahan dari hari ini dan statusnya.",
  "marketplace.plugin.vercel.prompt.runtimeErrors": "Laluan manakah yang mengalami ralat masa jalan dalam sejam yang lalu?",
  "marketplace.plugin.cloudflare.tagline": "Workers, DNS, storan dan log",
  "marketplace.plugin.cloudflare.description":
    "Cloudflare membolehkan ejen menyenaraikan dan mengurus Workers, rekod DNS, R2, D1 dan KV melalui API Cloudflare, menanyakan log Workers, dan mencari dokumen Cloudflare. Setiap pengguna log masuk ke akaun Cloudflare mereka sendiri melalui pelayar. Pada halaman persetujuan Cloudflare, pilih Read only: lalai, Minimal, tidak membenarkan ejen melihat Workers, log atau rekod DNS. Dengan kebenaran tulis, ejen boleh mengerahkan dan memadam Workers, menukar rekod DNS dan menukar tetapan akaun lain.",
  "marketplace.plugin.cloudflare.app":
    "Workers, DNS, storan, dan log, melalui pelayan MCP API Cloudflare dengan log masuk pelayar.",
  "marketplace.plugin.cloudflare.prompt.workers": "Workers manakah yang dikerahkan dalam akaun Cloudflare saya?",
  "marketplace.plugin.cloudflare.prompt.errors": "Cloudflare Workers manakah yang mencatatkan ralat dalam sejam yang lalu?",
  "marketplace.plugin.cloudflare.prompt.dns": "Senaraikan rekod DNS bagi setiap zon dalam akaun Cloudflare saya.",
  "marketplace.plugin.supabase.tagline": "Pangkalan data, log dan fungsi pinggir",
  "marketplace.plugin.supabase.description":
    "Supabase membolehkan ejen menyenaraikan projek, menjalankan SQL, membaca skema jadual dan log, menyemak penasihat keselamatan dan prestasi, mengurus fungsi pinggir dan cabang, serta mencari dokumen Supabase. Setiap pengguna log masuk ke akaun Supabase mereka sendiri melalui pelayar dan memilih organisasi. Ejen mendapat akses penuh: mereka boleh menjalankan SQL yang mengubah atau memadam data, menggunakan migrasi, mengerahkan fungsi pinggir, dan mencipta atau menjeda projek.",
  "marketplace.plugin.supabase.app":
    "Pangkalan data, log, dan fungsi pinggir, melalui pelayan MCP Supabase dengan log masuk pelayar.",
  "marketplace.plugin.supabase.prompt.projects": "Projek manakah yang ada dalam organisasi Supabase saya?",
  "marketplace.plugin.supabase.prompt.tables": "Senaraikan jadual dan lajur pangkalan data Supabase saya.",
  "marketplace.plugin.supabase.prompt.errors": "Ralat manakah yang dicatatkan oleh projek Supabase saya dalam sejam yang lalu?",
  "marketplace.plugin.context7.tagline": "Dokumentasi pustaka terkini",
  "marketplace.plugin.context7.description":
    "Context7 mengambil dokumentasi dan rujukan API terkini untuk pustaka dan rangka kerja, supaya jawapan menggunakan versi yang sebenarnya dijalankan oleh projek. Ia tidak memerlukan akaun dan tiada kunci.",
  "marketplace.plugin.context7.app":
    "Carian dokumentasi pustaka terkini, melalui pelayan MCP Context7 tanpa log masuk.",
  "marketplace.plugin.context7.prompt.apiCheck": "Apakah API terkini untuk senarai maya dalam rangka kerja ini?",
  "marketplace.plugin.context7.prompt.migrate": "Apakah yang berubah antara v2 dan v3 penghala ini?",
  "marketplace.plugin.context7.prompt.example": "Tunjukkan contoh terkini untuk muat naik fail yang disahkan.",
  "marketplace.plugin.stripe.tagline": "Semakan pembayaran dan pengebilan",
  "marketplace.plugin.stripe.description":
    "Stripe membolehkan ejen mencari pembayaran, pelanggan, dan invois, serta mendraf pautan pembayaran dalam akaun yang boleh dicapai oleh pengguna yang log masuk. Setiap pengguna log masuk ke akaun Stripe mereka sendiri melalui pelayar.",
  "marketplace.plugin.stripe.app":
    "Carian pembayaran, pelanggan, dan invois, melalui pelayan MCP Stripe dengan log masuk pelayar.",
  "marketplace.plugin.stripe.prompt.payment": "Cari pembayaran ini dan terangkan mengapa ia gagal.",
  "marketplace.plugin.stripe.prompt.customer": "Ringkaskan invois dan baki tertunggak pelanggan ini.",
  "marketplace.plugin.stripe.prompt.link": "Draf pautan pembayaran untuk pelan Pro pada harga 49 sebulan.",
  "marketplace.plugin.revenuecat.tagline": "Langganan, produk dan dinding bayar",
  "marketplace.plugin.revenuecat.description":
    "RevenueCat membolehkan ejen membaca dan menukar persediaan langganan dalam aplikasi anda: aplikasi, produk, kelayakan, tawaran, pakej, dinding bayar dan eksperimen. Ejen juga boleh mencari pelanggan dan pembelian mereka, serta membaca carta dan metrik. Kunci API rahsia RevenueCat dimasukkan ke dalam satu pengepala Authorization. Kunci tersebut mencapai satu projek. Dengan kunci baca sahaja, ejen hanya boleh membaca. Dengan kunci tulis, ejen boleh menyerahkan produk ke App Store untuk semakan, memberikan kelayakan kepada pelanggan, dan memadam pakej, peraturan penyasaran dan webhook.",
  "marketplace.plugin.revenuecat.app":
    "Produk, kelayakan, tawaran, dinding bayar dan metrik, melalui pelayan MCP RevenueCat dengan kunci API rahsia.",
  "marketplace.plugin.revenuecat.prompt.offerings": "Tawaran dan pakej manakah yang ada dalam projek RevenueCat saya?",
  "marketplace.plugin.revenuecat.prompt.revenue":
    "Bagaimanakah hasil RevenueCat dan langganan aktif saya berubah bulan ini?",
  "marketplace.plugin.revenuecat.prompt.customer":
    "Apakah kelayakan yang dimiliki oleh pelanggan RevenueCat ini, dan bilakah ia tamat tempoh?",
  "marketplace.plugin.revenuecat.hint.apiKey":
    "Dalam papan pemuka RevenueCat, buka kunci API dalam projek anda dan cipta kunci API rahsia. Kunci baca sahaja sudah memadai untuk melihat data.",
  "marketplace.plugin.posthog.tagline": "Analitik produk dan bendera",
  "marketplace.plugin.posthog.description":
    "PostHog membolehkan ejen menanyakan acara dan corong, memeriksa bendera ciri, dan meringkaskan apa yang berubah selepas keluaran. Kunci API peribadi daripada tetapan projek dimasukkan ke dalam satu pengepala Authorization.",
  "marketplace.plugin.posthog.app":
    "Akses acara, corong, dan bendera ciri, melalui pelayan MCP PostHog dengan kunci API peribadi.",
  "marketplace.plugin.posthog.prompt.funnel": "Bagaimanakah rupa corong pendaftaran untuk 14 hari yang lalu?",
  "marketplace.plugin.posthog.prompt.flag": "Bendera ciri manakah yang didayakan untuk pengguna ini?",
  "marketplace.plugin.posthog.prompt.release": "Adakah pengaktifan berubah selepas keluaran minggu lepas?",
  "marketplace.plugin.airtable.tagline": "Pangkalan dan rekod",
  "marketplace.plugin.airtable.description":
    "Airtable membolehkan ejen menyenaraikan pangkalan, membaca dan mengemas kini rekod, serta meringkaskan kandungan jadual. Kunci API daripada halaman akaun dihantar ke pelayan tempatan sebagai satu pemboleh ubah persekitaran.",
  "marketplace.plugin.airtable.app":
    "Penyenaraian pangkalan dan akses rekod, melalui pelayan MCP tempatan dengan kunci API Airtable.",
  "marketplace.plugin.airtable.prompt.bases": "Pangkalan manakah yang saya ada akses?",
  "marketplace.plugin.airtable.prompt.records": "Ringkaskan jadual penjejak pelancaran.",
  "marketplace.plugin.airtable.prompt.update": "Tandakan ciri yang telah dihantar sebagai selesai dalam pangkalan pelan hala tuju.",
  "marketplace.plugin.firecrawl.tagline": "Pengekstrakan dan carian web",
  "marketplace.plugin.firecrawl.description":
    "Firecrawl membolehkan ejen mengikis halaman, mengekstrak data berstruktur, dan mencari web melalui satu API. Kunci API daripada papan pemuka Firecrawl dihantar ke pelayan tempatan sebagai satu pemboleh ubah persekitaran.",
  "marketplace.plugin.firecrawl.app":
    "Pengikisan halaman, pengekstrakan, dan carian web, melalui pelayan MCP tempatan dengan kunci API Firecrawl.",
  "marketplace.plugin.firecrawl.prompt.scrape": "Ekstrak jadual harga daripada halaman ini sebagai data berstruktur.",
  "marketplace.plugin.firecrawl.prompt.research": "Selidik harga pesaing dan petik setiap halaman sumber.",
  "marketplace.plugin.firecrawl.prompt.monitor": "Apakah yang berubah pada halaman log perubahan kami bulan ini?",
  "marketplace.plugin.braveSearch.tagline": "Carian web peribadi",
  "marketplace.plugin.braveSearch.description":
    "Brave Search membolehkan ejen mencari web dan hasil tempatan tanpa penjejakan. Kunci API daripada papan pemuka Brave Search API dihantar ke pelayan tempatan sebagai satu pemboleh ubah persekitaran.",
  "marketplace.plugin.braveSearch.app": "Carian web dan tempatan, melalui pelayan MCP tempatan dengan kunci API Brave.",
  "marketplace.plugin.braveSearch.prompt.search": "Apakah yang pengulas katakan tentang versi rangka kerja ini?",
  "marketplace.plugin.braveSearch.prompt.news": "Cari pengumuman hari ini untuk bidang produk ini.",
  "marketplace.plugin.braveSearch.prompt.compare": "Bandingkan dua vendor ini dengan sumber yang dipetik.",
  "marketplace.plugin.obsidian.tagline": "Nota dalam peti besi anda",
  "marketplace.plugin.obsidian.description":
    "Obsidian membolehkan ejen mencari, membaca dan menulis nota dalam peti besi anda, supaya peti besi boleh menjadi memori mereka. Pelayan tempatan bersambung ke pemalam Local REST API dalam aplikasi Obsidian pada komputer ini. Kunci API pemalam dihantar ke pelayan tempatan sebagai satu pemboleh ubah persekitaran. Pastikan Obsidian terbuka semasa ejen menggunakannya.",
  "marketplace.plugin.obsidian.app":
    "Carian, pembacaan dan penyuntingan nota, melalui pelayan MCP tempatan dengan kunci pemalam Local REST API.",
  "marketplace.plugin.obsidian.prompt.recall": "Apakah yang nota saya katakan tentang keputusan mengenai projek ini?",
  "marketplace.plugin.obsidian.prompt.save": "Simpan keputusan ini sebagai nota baharu dalam peti besi saya.",
  "marketplace.plugin.obsidian.prompt.log": "Tambah ringkasan kerja hari ini ke nota Log kerja saya.",
  "marketplace.plugin.obsidian.hint.apiKey": "Dalam Obsidian, buka Settings > Local REST API dan salin kunci API.",
  "marketplace.plugin.resend.tagline": "E-mel transaksi",
  "marketplace.plugin.resend.description":
    "Resend membolehkan ejen menghantar e-mel transaksi dan menyemak penghantaran melalui satu API. Kunci API daripada papan pemuka Resend dihantar ke pelayan tempatan sebagai satu pemboleh ubah persekitaran.",
  "marketplace.plugin.resend.app": "Penghantaran e-mel dan semakan penghantaran, melalui pelayan MCP tempatan dengan kunci API Resend.",
  "marketplace.plugin.resend.prompt.send": "Hantar draf pengumuman pelancaran ke senarai beta.",
  "marketplace.plugin.resend.prompt.status": "Adakah e-mel invois sampai kepada pelanggan?",
  "marketplace.plugin.resend.prompt.template": "Draf e-mel tetapan semula kata laluan untuk aliran baharu.",
  "marketplace.plugin.omnisend.tagline": "Pemasaran e-mel dan SMS",
  "marketplace.plugin.omnisend.description":
    "Omnisend membolehkan ejen membaca laporan kempen dan borang, mencari kenalan dan segmen, serta mencipta dan menyunting kempen, automasi, templat e-mel, borang dan produk. Setiap pengguna bersambung dengan kunci API daripada akaun Omnisend mereka sendiri. Ejen boleh melakukan apa yang dibenarkan oleh kunci tersebut, yang mungkin termasuk menghantar kempen dan memadam data.",
  "marketplace.plugin.omnisend.app":
    "Kempen, automasi, kenalan, segmen, borang dan laporan, melalui pelayan MCP Omnisend dengan kunci API.",
  "marketplace.plugin.omnisend.prompt.lastCampaign":
    "Bagaimanakah prestasi kempen minggu lepas berbanding minggu sebelumnya?",
  "marketplace.plugin.omnisend.prompt.segment":
    "Berapa ramai kenalan dalam segmen VIP, dan bagaimanakah ia berubah bulan ini?",
  "marketplace.plugin.omnisend.prompt.draftCampaign": "Draf kempen untuk koleksi baharu, tetapi jangan hantarkannya.",
  "marketplace.plugin.postiz.tagline": "Penjadualan media sosial",
  "marketplace.plugin.omnisend.hint.apiKey": "Dalam Omnisend, buka Store settings > API keys dan cipta kunci.",
  "marketplace.plugin.postiz.description":
    "Postiz membolehkan ejen menyenaraikan saluran media sosial anda, serta mendraf, menjadualkan dan menerbitkan hantaran di lebih daripada 30 rangkaian, seperti X, LinkedIn, Instagram dan TikTok. Ejen juga boleh memuat naik media serta membuat imej dan video AI. Log masuk ke akaun Postiz anda melalui pelayar, atau tampal kunci API daripada Settings › Developers dalam Postiz. Semua pelan awan Postiz menyertakan akses API. Ejen boleh menerbitkan hantaran serta-merta, jadi semak setiap hantaran sebelum anda meluluskannya.",
  "marketplace.plugin.postiz.app":
    "Saluran, draf, hantaran berjadual dan media, melalui pelayan MCP Postiz dengan log masuk pelayar atau kunci API.",
  "marketplace.plugin.postiz.prompt.channels": "Saluran media sosial manakah yang disambungkan ke Postiz?",
  "marketplace.plugin.postiz.prompt.week": "Hantaran manakah yang dijadualkan untuk minggu depan?",
  "marketplace.plugin.postiz.prompt.draft": "Draf hantaran LinkedIn tentang keluaran baharu kami, tetapi jangan jadualkannya.",
  "marketplace.plugin.trypost.tagline": "Penjadualan media sosial",
  "marketplace.plugin.trypost.description":
    "TryPost membolehkan ejen menyenaraikan saluran anda yang disambungkan, serta mendraf, menjadualkan, memasukkan ke baris gilir dan menerbitkan hantaran di X, LinkedIn, Instagram, Facebook, TikTok, YouTube, Threads, Bluesky, Mastodon, Pinterest dan banyak lagi. Ejen juga boleh membaca analitik, mengurus idea dan kelulusan, serta menetapkan masa siaran. Log masuk ke akaun TryPost anda melalui pelayar dan pilih ruang kerja. Ejen boleh menerbitkan hantaran serta-merta, jadi semak setiap hantaran sebelum anda meluluskannya.",
  "marketplace.plugin.trypost.app":
    "Saluran, hantaran, baris gilir, idea dan analitik, melalui pelayan MCP TryPost dengan log masuk pelayar.",
  "marketplace.plugin.trypost.prompt.week": "Hantaran manakah yang dijadualkan untuk minggu ini?",
  "marketplace.plugin.trypost.prompt.draft": "Draf hantaran LinkedIn tentang keluaran baharu kami, tetapi jangan jadualkannya.",
  "marketplace.plugin.trypost.prompt.analytics": "Hantaran saya yang manakah dari bulan lepas mendapat penglibatan paling banyak?",
  "marketplace.plugin.composio.tagline": "Gmail, Slack, GitHub dan 1,000+ aplikasi lagi",
  "marketplace.plugin.composio.description":
    "Composio menyambungkan ejen anda ke Gmail, Slack, GitHub dan lebih daripada 1,000 aplikasi lain melalui satu pelayan MCP. Log masuk dengan akaun Composio anda. Apabila ejen memerlukan aplikasi, ia meminta anda menyambungkan aplikasi tersebut.",
  "marketplace.plugin.composio.app":
    "Aplikasi yang anda sambungkan dalam akaun Composio anda. Ejen meminta anda menyambungkan aplikasi apabila ia memerlukannya.",
  "marketplace.plugin.composio.prompt.inbox": "Ringkaskan e-mel belum dibaca saya dan draf balasan untuk yang mendesak.",
  "marketplace.plugin.composio.prompt.handoff": "Siarkan ringkasan permintaan tarik ini ke saluran pasukan kami.",
  "marketplace.plugin.composio.prompt.apps": "Aplikasi dan tindakan manakah yang boleh anda gunakan melalui Composio?",
  "marketplace.plugin.composio.hint.apiKey":
    "Gunakan kunci Composio Connect yang bermula dengan ck_. Carinya dalam akaun Composio anda, di Settings > Sessions & API Key. Kunci projek yang bermula dengan ak_ tidak berfungsi di sini, kerana ia memerlukan alamat sesinya sendiri.",
  "marketplace.plugin.neon.tagline": "Projek Postgres, cabang dan migrasi",
  "marketplace.plugin.neon.description":
    "Neon membolehkan ejen menyenaraikan projek dan cabang, menjalankan SQL, membaca skema jadual, menguji perubahan skema pada cabang sementara, mencari pertanyaan perlahan, dan mencari dokumen Neon. Setiap pengguna log masuk ke akaun Neon mereka sendiri melalui pelayar dan boleh memilih akses baca sahaja apabila mereka memberi kebenaran. Dengan akses penuh, ejen boleh menjalankan SQL yang mengubah atau memadam data, serta mencipta, menetapkan semula atau memadam cabang, pangkalan data dan projek. Neon mengesyorkan pelayan MCPnya untuk pembangunan dan ujian, bukan untuk pangkalan data pengeluaran.",
  "marketplace.plugin.neon.app":
    "Projek Postgres, cabang, SQL, dan migrasi, melalui pelayan MCP Neon dengan log masuk pelayar.",
  "marketplace.plugin.neon.prompt.projects": "Projek dan cabang manakah yang ada dalam akaun Neon saya?",
  "marketplace.plugin.neon.prompt.slowQueries": "Pertanyaan manakah yang paling perlahan pada pangkalan data Neon saya, dan mengapa?",
  "marketplace.plugin.neon.prompt.migration":
    "Tambah indeks pada jadual orders dalam cabang sementara, dan tunjukkan hasilnya sebelum anda menggunakannya.",
  "marketplace.plugin.prisma.tagline": "Pangkalan data Postgres, sandaran dan aplikasi Compute",
  "marketplace.plugin.prisma.description":
    "Prisma membolehkan ejen menyenaraikan dan mencipta pangkalan data Prisma Postgres, membaca skema, menjalankan SQL, menyenaraikan sandaran dan memulihkannya ke pangkalan data baharu, mengurus baldi Object Storage, membaca binaan dan log Compute, serta mencari dokumen Prisma. Setiap pengguna log masuk ke akaun Prisma mereka sendiri melalui pelayar dan memilih ruang kerja. Ejen mendapat akses penuh: mereka boleh menjalankan SQL yang mengubah atau memadam data, mengemas kini skema, memadam pangkalan data dan baldi, serta menghentikan, mengundurkan atau memadam pengerahan Compute.",
  "marketplace.plugin.prisma.app":
    "Pangkalan data, SQL, sandaran, dan aplikasi Compute, melalui pelayan MCP Prisma dengan log masuk pelayar.",
  "marketplace.plugin.prisma.prompt.databases": "Pangkalan data manakah yang ada dalam ruang kerja Prisma saya?",
  "marketplace.plugin.prisma.prompt.backups": "Tunjukkan semua sandaran yang tersedia untuk pangkalan data saya.",
  "marketplace.plugin.prisma.prompt.logs": "Tunjukkan log masa jalan bagi pengerahan Compute terbaru saya.",
  "marketplace.plugin.netlify.tagline": "Projek, pengerahan dan log permintaan",
  "marketplace.plugin.netlify.description":
    "Netlify membolehkan ejen menyenaraikan projek dan pengerahan, membaca log permintaan pinggir, mencipta projek, dan mengerahkan kod ke projek sedia ada. Setiap pengguna log masuk ke akaun Netlify mereka sendiri melalui pelayar. Ejen mendapat akses yang sama seperti akaun pengguna: mereka boleh menukar pemboleh ubah persekitaran, borang dan akses pelawat, memasang atau membuang sambungan, serta memadam penyerahan borang dan pemboleh ubah persekitaran.",
  "marketplace.plugin.netlify.app":
    "Projek, pengerahan, log permintaan, dan tetapan laman, melalui pelayan MCP Netlify dengan log masuk pelayar.",
  "marketplace.plugin.netlify.prompt.latestDeploy":
    "Apakah status pengerahan terbaru bagi setiap projek Netlify saya?",
  "marketplace.plugin.netlify.prompt.errors": "URL manakah di laman saya yang memulangkan ralat pelayan dalam sehari yang lalu?",
  "marketplace.plugin.netlify.prompt.deploy": "Kerahkan folder ini ke projek Netlify saya yang sedia ada.",
  "marketplace.plugin.railway.tagline": "Projek, perkhidmatan dan pengerahan",
  "marketplace.plugin.railway.description":
    "Railway membolehkan ejen menyenaraikan projek dan perkhidmatan, mencipta projek, mengerahkan semula perkhidmatan, dan mengurus bendera ciri. Ejen juga boleh memberikan kerja berbilang langkah kepada Railway Agent, yang membaca log, mencari punca pengerahan gagal, mencipta perkhidmatan dan menetapkan pemboleh ubah. Setiap pengguna log masuk ke akaun Railway mereka sendiri melalui pelayar dan memilih ruang kerja serta projek yang boleh digunakan oleh ejen. Ejen mendapat akses penuh dalam projek tersebut: mereka boleh mengerahkan perubahan berperingkat, memadam bendera ciri, serta menukar perkhidmatan, pemboleh ubah, pangkalan data dan rangkaian melalui Railway Agent.",
  "marketplace.plugin.railway.app":
    "Projek, perkhidmatan, dan pengerahan, melalui pelayan MCP Railway dengan log masuk pelayar.",
  "marketplace.plugin.railway.prompt.projects": "Projek dan perkhidmatan manakah yang ada dalam ruang kerja Railway saya?",
  "marketplace.plugin.railway.prompt.crash": "Mengapakah perkhidmatan bahagian belakang saya di Railway ranap semasa pengerahan?",
  "marketplace.plugin.railway.prompt.redeploy": "Kerahkan semula perkhidmatan API dalam projek Railway saya.",
  "marketplace.plugin.render.tagline": "Perkhidmatan, pengerahan dan log",
  "marketplace.plugin.render.description":
    "Render membolehkan ejen menyenaraikan ruang kerja dan perkhidmatan, membaca log, acara dan metrik, melihat sejarah pengerahan, mencetuskan pengerahan, dan menjalankan SQL baca sahaja pada Render Postgres. Kunci API Render dimasukkan ke dalam satu pengepala Authorization. Kunci tersebut mencapai setiap ruang kerja akaun Render. Ejen boleh mencipta perkhidmatan web, laman statik, tugas cron, pangkalan data Postgres dan tika Key Value, yang boleh mengenakan kos wang, serta boleh menggantikan pemboleh ubah persekitaran sesuatu perkhidmatan. Pelayan tidak boleh memadam sumber.",
  "marketplace.plugin.render.app": "Perkhidmatan, pengerahan, log, dan metrik, melalui pelayan MCP Render dengan kunci API.",
  "marketplace.plugin.render.prompt.services": "Perkhidmatan manakah yang ada dalam ruang kerja Render saya?",
  "marketplace.plugin.render.prompt.logs": "Ralat manakah yang dicatatkan oleh perkhidmatan web Render saya dalam sejam yang lalu?",
  "marketplace.plugin.render.prompt.deploy": "Mengapakah pengerahan terakhir perkhidmatan Render saya gagal?",
  "marketplace.plugin.atlassian.tagline": "Item kerja Jira dan halaman Confluence",
  "marketplace.plugin.atlassian.description":
    "Atlassian membolehkan ejen mencari dan membaca item kerja Jira, halaman Confluence dan permintaan tarik Bitbucket, serta mencipta atau mengemas kini item kerja, halaman dan komen. Setiap pengguna log masuk ke akaun Atlassian mereka sendiri melalui pelayar dan meluluskan akses pada skrin persetujuan. Ejen mendapat kebenaran yang sama seperti pengguna: mereka boleh menukar item kerja dan halaman, menukar kebenaran halaman, dan menggabungkan permintaan tarik. Alat yang memadam data Jira kekal dimatikan sehingga pentadbir organisasi menghidupkannya. Setiap panggilan alat menggunakan kredit Rovo.",
  "marketplace.plugin.atlassian.app":
    "Jira, Confluence, dan Bitbucket, melalui pelayan MCP Atlassian dengan log masuk pelayar.",
  "marketplace.plugin.atlassian.prompt.assigned": "Item kerja Jira terbuka manakah yang ditugaskan kepada saya?",
  "marketplace.plugin.atlassian.prompt.releasePage":
    "Cari halaman Confluence tentang proses keluaran kami dan ringkaskannya.",
  "marketplace.plugin.atlassian.prompt.newItem": "Cipta item kerja Jira untuk pepijat log masuk dengan langkah untuk menghasilkannya semula.",
  "marketplace.plugin.todoist.tagline": "Tugas, projek dan peringatan",
  "marketplace.plugin.todoist.description":
    "Todoist membolehkan ejen mencari tugas mengikut tarikh, teks, label atau penapis, menambah dan menjadualkan semula tugas, serta mengurus projek, bahagian, label, komen dan peringatan. Setiap pengguna log masuk ke akaun Todoist mereka sendiri melalui pelayar. Ejen mendapat akses baca dan tulis: mereka boleh menukar, melengkapkan dan memadam tugas, projek dan item lain.",
  "marketplace.plugin.todoist.app": "Tugas, projek, dan peringatan, melalui pelayan MCP Todoist dengan log masuk pelayar.",
  "marketplace.plugin.todoist.prompt.today": "Tugas Todoist manakah yang perlu disiapkan hari ini?",
  "marketplace.plugin.todoist.prompt.capture": "Tambah item tindakan ini ke Todoist Inbox saya.",
  "marketplace.plugin.todoist.prompt.overdue": "Pindahkan tugas Todoist saya yang tertunggak ke esok.",
  "marketplace.plugin.ticktick.tagline": "Tugas, senarai, tabiat dan fokus",
  "marketplace.plugin.ticktick.description":
    "TickTick membolehkan ejen mencari dan menapis tugas, menambah dan mengemas kini tugas, serta mengurus senarai, bahagian, folder, tag dan komen. Ejen juga boleh membaca dan menukar tabiat serta rekod fokus, dan membaca acara daripada kalendar yang disambungkan ke TickTick. Setiap pengguna log masuk ke akaun TickTick mereka sendiri melalui pelayar. Ejen mendapat akses baca dan tulis: mereka boleh melengkapkan, memindahkan dan memadam tugas, serta memadam tag dan rekod fokus.",
  "marketplace.plugin.ticktick.app":
    "Tugas, senarai, tabiat dan rekod fokus, melalui pelayan MCP TickTick dengan log masuk pelayar.",
  "marketplace.plugin.ticktick.prompt.today": "Tugas TickTick manakah yang perlu disiapkan hari ini?",
  "marketplace.plugin.ticktick.prompt.capture": "Tambah item tindakan ini ke TickTick Inbox saya.",
  "marketplace.plugin.ticktick.prompt.week": "Tugas TickTick manakah yang saya siapkan minggu lepas?",
  "marketplace.plugin.trello.tagline": "Papan, senarai dan kad",
  "marketplace.plugin.trello.description":
    "Trello membolehkan ejen mencari dan membaca papan, senarai, kad, senarai semak dan komen, mencipta papan dan kad, memindahkan senarai dan kad, menandakan kad selesai, serta menambah senarai semak, komen dan label. Ejen juga boleh membaca dan menambah kad dalam Trello Inbox pengguna, dan membaca acara Planner, yang boleh datang daripada kalendar Google atau Outlook yang disambungkan. Setiap pengguna log masuk ke akaun Trello mereka sendiri melalui pelayar dan memilih ruang kerja pada skrin persetujuan. Ejen mendapat kebenaran yang sama seperti pengguna dalam ruang kerja tersebut. Mereka boleh mengarkibkan kad dan senarai, tetapi pelayan tidak boleh memadam apa-apa secara kekal.",
  "marketplace.plugin.trello.app": "Papan, senarai, dan kad, melalui pelayan MCP Trello dengan log masuk pelayar.",
  "marketplace.plugin.trello.prompt.myCards": "Kad Trello manakah yang ditugaskan kepada saya?",
  "marketplace.plugin.trello.prompt.board": "Ringkaskan apa yang sedang berjalan pada papan Trello saya.",
  "marketplace.plugin.trello.prompt.newCards": "Tambah item tindakan ini sebagai kad ke papan Trello saya.",
  "marketplace.plugin.clickup.tagline": "Tugas, dokumen dan kemas kini pasukan",
  "marketplace.plugin.clickup.description":
    "ClickUp membolehkan ejen mencari tugas, dokumen, komen dan sembang, mencipta dan mengemas kini tugas, senarai dan dokumen, menyiarkan komen, menghantar mesej sembang dan menjejaki masa. Setiap pengguna log masuk ke akaun ClickUp mereka sendiri melalui pelayar. Ejen mendapat kebenaran yang sama seperti pengguna. Mereka boleh memindahkan tugas ke tong sampah dan memadam komen.",
  "marketplace.plugin.clickup.app":
    "Tugas, dokumen, komen, sembang dan penjejakan masa, melalui pelayan MCP ClickUp dengan log masuk pelayar.",
  "marketplace.plugin.clickup.prompt.findTasks": "Cari tugas ClickUp terbuka saya yang perlu disiapkan minggu ini.",
  "marketplace.plugin.clickup.prompt.createTask": "Cipta tugas ClickUp untuk item tindakan ini dan tugaskannya kepada saya.",
  "marketplace.plugin.clickup.prompt.summarizeDoc":
    "Cari kemas kini projek terkini dalam ClickUp dan ringkaskan soalan terbuka.",
  "marketplace.plugin.coinbase.tagline": "Harga kripto, portfolio dan dagangan",
  "marketplace.plugin.coinbase.description":
    "Coinbase membolehkan ejen membaca harga, baki, portfolio, pesanan dan yuran dalam Coinbase Advanced Trade, membuat pratonton dan meletakkan pesanan, menukar antara aset, dan memindahkan dana antara portfolio. Setiap pengguna log masuk ke akaun Coinbase mereka sendiri melalui pelayar. Ejen mendapat kebenaran yang sama seperti pengguna. Pesanan dan penukaran menggunakan dana sebenar, dan ejen boleh membayar permintaan x402 daripada baki USDC.",
  "marketplace.plugin.coinbase.app":
    "Harga, baki, portfolio, pesanan dan penukaran, melalui pelayan MCP Coinbase dengan log masuk pelayar.",
  "marketplace.plugin.coinbase.prompt.balances": "Apakah baki Coinbase saya dalam setiap portfolio?",
  "marketplace.plugin.coinbase.prompt.price": "Tunjukkan harga BTC-USD di Coinbase dan pergerakannya minggu ini.",
  "marketplace.plugin.coinbase.prompt.previewOrder":
    "Buat pratonton belian pasaran 50 USD bagi ETH di Coinbase. Jangan letakkan pesanan.",
  "marketplace.plugin.robinhood.tagline": "Akaun brokeraj dan dagangan ejen",
  "marketplace.plugin.robinhood.description":
    "Robinhood membolehkan ejen membaca akaun, kedudukan, baki, sejarah transaksi dan senarai pantau pelanggan Robinhood, membaca data pasaran, serta meletakkan pesanan saham, opsyen dan kripto. Setiap pengguna log masuk ke akaun Robinhood mereka sendiri melalui pelayar. Pada log masuk pertama, Robinhood meminta pengguna membuka akaun Agentic berasingan. Ejen hanya boleh berdagang dalam akaun itu, dan secara lalai mereka meletakkan pesanan tanpa meminta pengguna meluluskan setiap satu.",
  "marketplace.plugin.robinhood.app":
    "Akaun, kedudukan, data pasaran dan dagangan, melalui pelayan MCP Robinhood dengan log masuk pelayar.",
  "marketplace.plugin.robinhood.prompt.positions": "Ringkaskan kedudukan Robinhood saya dan pergerakannya hari ini.",
  "marketplace.plugin.robinhood.prompt.watchlist": "Bagaimanakah setiap saham dalam senarai pantau Robinhood saya bergerak minggu ini?",
  "marketplace.plugin.robinhood.prompt.agenticCash": "Berapa banyak tunai dalam akaun Robinhood Agentic saya?",
  "marketplace.plugin.huggingface.tagline": "Model, set data dan kertas kerja di Hub",
  "marketplace.plugin.huggingface.description":
    "Hugging Face membolehkan ejen mencari model, set data, Spaces, koleksi dan kertas kerja di Hugging Face Hub, membaca kad model dan fail repositori, membuat pratonton set data, dan mencari dokumentasi Hugging Face. Ia menggunakan data Hub awam dan tidak memerlukan akaun serta tiada kunci. Alat ini hanya membaca: ejen tidak boleh mencipta repositori atau menjalankan tugas.",
  "marketplace.plugin.huggingface.app":
    "Carian model, set data, Space, kertas kerja, dan dokumen, melalui pelayan MCP Hugging Face tanpa log masuk.",
  "marketplace.plugin.huggingface.prompt.models": "Cari model terbuka yang kecil untuk pengecaman pertuturan di Hugging Face.",
  "marketplace.plugin.huggingface.prompt.papers": "Kertas kerja manakah yang sedang sohor kini di Hugging Face hari ini?",
  "marketplace.plugin.huggingface.prompt.dataset": "Cari set data siri masa cuaca dan tunjukkan lajurnya.",
  "marketplace.auth.apiKey": "Kunci API",
  "marketplace.auth.personalApiKey": "Kunci API peribadi",
  "marketplace.auth.createKey": "Cipta kunci",

  "marketplace.skill.doc": "SKILL.md",
  "marketplace.try.in": "Cuba dalam {name}",

  "marketplace.skills.yours": "Kemahiran anda",
  "marketplace.skills.seeAll": "Lihat semua",
  "marketplace.skills.seeAllName": "Lihat semua: {name}",
  "marketplace.skills.none": "Belum ada ejen yang mempunyai kemahiran.",
  "marketplace.skills.noneHint": "Kemahiran mengajar ejen satu tugas. Tambah satu di bawah, atau cipta sendiri.",
  "marketplace.skills.sourceLabel": "Sumber",
  "marketplace.skills.source.all": "Semua",
  "marketplace.skills.source.verified": "Disahkan",
  "marketplace.skills.source.public": "Awam",
  "marketplace.skills.source.verifiedLong": "Disahkan oleh OpenBot",
  "marketplace.skills.source.publicLong": "Disemak oleh OpenBot",
  "marketplace.skills.sortLabel": "Isih",
  "marketplace.skills.sortName": "Isih: {name}",
  "marketplace.skills.sort.installs": "Paling banyak digunakan",
  "marketplace.skills.sort.updated": "Baru dikemas kini",
  "marketplace.skills.sort.name": "Nama",
  "marketplace.skills.featured": "Ditampilkan",
  "marketplace.skills.all": "Semua kemahiran",
  "marketplace.skills.count": { other: "{count} kemahiran" },
  "marketplace.skills.searchIn": "Cari {name}",
  "marketplace.skills.missing": "Kemahiran ini tiada dalam Marketplace.",
  "marketplace.skills.state.off": "Mati",
  "marketplace.skills.state.repair": "Perlu dibaiki",
  "marketplace.skills.state.update": "Kemas kini tersedia",
  "marketplace.skills.state.modified": "Diubah oleh anda",
  "marketplace.skills.stateOn": "{state} pada {agents}",
  "marketplace.skills.version": "Versi {version}",
  "marketplace.skills.origin.local": "Dibuat pada komputer ini",
  "marketplace.skills.origin.workspace": "Dalam folder ejen ini",
  "marketplace.skills.origin.marketplace": "Daripada Marketplace · versi {version}",
  "marketplace.skills.origin.github": "Daripada GitHub · {repository}",
  "marketplace.skills.github.search": "Cari, atau tampal pautan GitHub",
  "marketplace.skills.github.reading": "Mencari kemahiran dalam repositori",
  "marketplace.skills.github.trust": "OpenBot tidak menyemak kemahiran daripada GitHub. Baca kemahiran sebelum anda menambahkannya.",
  "marketplace.skills.github.source": "GitHub · {repository} pada {commit}",
  "marketplace.skills.github.open": "GitHub",
  "marketplace.skills.github.openName": "Buka {repository} di GitHub",
  "marketplace.skills.status.notAdded": "Belum ditambah",
  "marketplace.skills.status.on": "Pada {agents}",
  "marketplace.skills.agentCount": { other: "{count} ejen" },
  "marketplace.skills.allAgents": "semua ejen",
  "marketplace.skills.agentsTitle": "Ejen · {total}",
  "marketplace.skills.agents.search": "Cari ejen",
  "marketplace.skills.agents.searchName": "Cari ejen dengan {name}",
  "marketplace.skills.agents.noMatch": "Tiada ejen yang sepadan dengan “{query}”.",
  "marketplace.skills.agents.removeAll": "Buang semua",
  "marketplace.skills.agents.removeAllName": {
    other: "Buang {name} daripada semua {count} ejen",
  },
  "marketplace.skills.agent.toggle": "{name} untuk {agent}",
  "marketplace.skills.agent.remove": "Buang",
  "marketplace.skills.agent.removeName": "Buang {name} daripada {agent}",
  "marketplace.skills.add": "Tambah",
  "marketplace.skills.addName": "Tambah {name} ke ejen",
  "marketplace.skills.addToAgents": "Tambah ke ejen",
  "marketplace.skills.onOf": "Pada {have} daripada {total}",
  "marketplace.skills.chooseAgents": "{name} ada pada {agents}. Pilih ejen",
  "marketplace.skills.dialog.list": "Ejen dengan {name}",
  "marketplace.skills.dialog.search": { other: "Cari {count} ejen" },
  "marketplace.skills.dialog.all": { other: "Semua {count} ejen" },
  "marketplace.skills.dialog.allMatches": { other: "Semua {count} padanan" },
  "marketplace.skills.dialog.checked": "{checked} daripada {total}",
  "marketplace.skills.dialog.save": "Simpan",
  "marketplace.skills.dialog.saveBoth": "Simpan: tambah {added}, buang {removed}",
  "marketplace.skills.dialog.addTo": "Tambah ke {agents}",
  "marketplace.skills.dialog.removeFrom": "Buang daripada {agents}",
  "marketplace.skills.dialog.full": "Had kemahiran dicapai",
  "marketplace.skills.dialog.unread": "Kemahiran tidak dibaca",
  "marketplace.skills.local.gone": "Tiada ejen mempunyai kemahiran ini sekarang.",
  "marketplace.skills.library.deleteTitle": "Padam daripada pustaka",
  "marketplace.skills.library.deleteDescription":
    "Memadam kemahiran ini daripada pustaka kemahiran. Ejen yang memilikinya turut kehilangannya.",
  "marketplace.skills.library.confirmTitle": 'Padam "{name}"?',
  "marketplace.skills.library.confirmDescription":
    "Ini memadam kemahiran daripada pustaka kemahiran. Anda tidak boleh membuat asal tindakan ini.",
  "marketplace.skills.library.confirm": "Padam kemahiran",
  "marketplace.skills.library.removedFrom": { other: "Dibuang daripada {count} ejen" },
  "marketplace.skills.library.unused": "Tiada pada mana-mana ejen",
  "marketplace.skills.library.selectAll": "Pilih semua",
  "marketplace.skills.library.deleteCount": { other: "Padam {count}" },
  "marketplace.skills.library.select": "Pilih {name}",
  "marketplace.skills.library.toDelete": "Kemahiran untuk dipadam",
  "marketplace.skills.library.confirmManyTitle": { other: "Padam {count} kemahiran?" },
  "marketplace.skills.library.confirmManyDescription":
    "Tiada ejen mempunyai kemahiran ini. Ini memadamnya daripada pustaka kemahiran. Anda tidak boleh membuat asal tindakan ini.",
  "marketplace.skills.library.confirmMany": { other: "Padam {count} kemahiran" },

  "marketplace.notice.agentAdded": "{name} ditambah.",
  "marketplace.notice.agentUpdated": "{name} dikemas kini.",
  "marketplace.notice.appConnected": "{name} disambungkan.",
  "marketplace.notice.appDisconnected": "{name} diputuskan sambungannya.",
  "marketplace.notice.serverRemoved": "{name} dibuang.",
  "marketplace.notice.skillInstalled": {
    other: "{name} dipasang pada {count} ejen.",
  },
  "marketplace.notice.skillRemoved": {
    other: "{name} dibuang daripada {count} ejen.",
  },
  "marketplace.error.skillPartial": "{name} tidak berubah pada ejen ini: {agents}. {reason}",

  "marketplace.error.openLink": "Tidak dapat membuka pautan.",
  "marketplace.error.copyLink": "Tidak dapat menyalin pautan.",
  "marketplace.error.connectNoServer": "Pilih pelayan tempatan untuk menyambungkan aplikasi ini.",
  "marketplace.error.installNoServer": "Pilih pelayan tempatan untuk memasang pemalam.",
  "marketplace.error.installNoAgent": "Pilih ejen untuk memasang kemahiran pemalam ini.",
  "marketplace.error.installLocalOnHost":
    "Pasang {name} pada komputer yang menjalankan ejen ini: aplikasinya menjalankan pelayannya pada komputer tersebut.",
  "marketplace.error.installOnHost":
    "Pasang {name} pada komputer yang menjalankan ejen ini: aplikasinya memerlukan log masuk pelayar.",
  "marketplace.error.appInvalid": "{name} tidak boleh ditambah: {reason}",
  "marketplace.error.appNotConnected": "Tidak dapat menyambungkan {name}: {reason}",
  "marketplace.error.uninstallNoServer": "Pilih pelayan tempatan untuk menyahpasang pemalam.",
  "marketplace.error.uninstallPartial": "Sebahagian daripada {name} tidak dapat dibuang. {failures}",
  "marketplace.error.actionFailed": "Tidak dapat melengkapkan tindakan marketplace. Cuba lagi.",
  "marketplace.thisAgent": "ejen ini",
} as const satisfies PartialTranslation<typeof source>;
