import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/marketplace";

export const messages = {
  "marketplace.category.coding": "Coding",
  "marketplace.category.design": "Desain",
  "marketplace.category.dataAnalytics": "Data & analitik",
  "marketplace.category.documents": "Dokumen",
  "marketplace.category.productivity": "Produktivitas",
  "marketplace.category.research": "Riset",
  "marketplace.category.automation": "Otomatisasi",
  "marketplace.category.other": "Lainnya",
  "marketplace.loadFailed": "Tidak dapat memuat Marketplace.",
  "marketplace.loading.skills": "Memuat skill",
  "marketplace.loading.agents": "Memuat agen",
  "marketplace.noMatch.skills": "Tidak ada skill yang cocok dengan pencarian ini.",
  "marketplace.noMatch.agents": "Tidak ada agen yang cocok dengan pencarian ini.",
  "marketplace.loadMore": "Muat lebih banyak",
  "marketplace.version": "Versi {version}",
  "marketplace.title": "Marketplace",
  "marketplace.kinds": "Jenis konten Marketplace",
  "marketplace.tab.agents": "Agen",
  "marketplace.tab.skills": "Skill",
  "marketplace.description.apps": "Hubungkan alat dan layanan yang digunakan agen Anda.",
  "marketplace.description.agents": "Agen siap pakai dengan instruksi dan skill-nya sendiri.",
  "marketplace.description.skills": "Instruksi yang mengajari agen suatu tugas atau alat.",
  "marketplace.plugins.missing": "Plugin ini tidak ada di katalog OpenBot.",
  "marketplace.agents.loadingDetail": "Memuat detail agen…",
  "marketplace.agents.skills": "Skill",
  "marketplace.agents.routines": "Rutinitas",
  "marketplace.agents.routineInactive": "Tidak aktif",
  "marketplace.agents.by": "oleh {name}",
  "marketplace.agents.routineCount": { other: "{count} rutinitas" },
  "marketplace.agents.yours": "Agen Anda",
  "marketplace.agents.all": "Semua agen",
  "marketplace.agents.missing": "Agen ini tidak ada di Marketplace.",
  "marketplace.agents.trust.reviewed": "Dibuat oleh pengguna OpenBot lain. OpenBot meninjaunya sebelum dirilis.",
  "marketplace.agents.trust.reviewedBeforeAdd":
    "Dibuat oleh pengguna OpenBot lain. OpenBot meninjaunya sebelum dirilis. Setelah ditambahkan, agen ini dapat bertindak atas nama Anda.",
  "marketplace.agents.trust.pending": "Dibagikan oleh pembuatnya sebelum ditinjau OpenBot.",
  "marketplace.agents.trust.pendingBeforeAdd":
    "Dibagikan oleh pembuatnya sebelum ditinjau OpenBot. Setelah ditambahkan, agen ini dapat bertindak atas nama Anda.",
  "marketplace.agents.source.pending": "Belum ditinjau",
  "marketplace.skill.loading": "Memuat skill",
  "marketplace.try.readFailed": "OpenBot tidak dapat membaca skill agen ini. Coba lagi.",
  "marketplace.try.enable": "Aktifkan skill ini di pengaturan agen untuk mencobanya.",
  "marketplace.try.repair": "Perbaiki skill ini di pengaturan agen untuk mencobanya.",
  "marketplace.try.update": "Perbarui skill ini untuk mencoba versi ini.",
  "marketplace.try.composerUnavailable": "Kolom pesan agen tidak tersedia.",
  "marketplace.open": "Buka {name}",
  "marketplace.tab.apps": "Aplikasi",
  "marketplace.crumbs.label": "Lokasi",
  "marketplace.search.label": "Cari di Marketplace",
  "marketplace.search.placeholder": "Cari",
  "marketplace.installs": { other: "{installs} instalasi" },
  "marketplace.filter.clear": "Hapus filter",
  "marketplace.noMatch.apps": "Tidak ada aplikasi yang cocok dengan pencarian ini.",
  "marketplace.noMatch.filters": "Tidak ada yang cocok dengan filter.",
  "marketplace.noMatch.showAgents": { other: "Tampilkan {count} agen" },
  "marketplace.noMatch.showApps": { other: "Tampilkan {count} aplikasi" },
  "marketplace.noMatch.showSkills": { other: "Tampilkan {count} skill" },
  "marketplace.empty.agents": "Belum ada agen di Marketplace.",
  "marketplace.empty.apps": "Belum ada aplikasi di Marketplace.",
  "marketplace.empty.skills": "Belum ada skill di Marketplace.",
  "marketplace.properties.creator": "Pembuat",
  "marketplace.properties.category": "Kategori",
  "marketplace.properties.version": "Versi",
  "marketplace.properties.updated": "Diperbarui",
  "marketplace.properties.installs": "Instalasi",
  "marketplace.agent.add": "Tambah",
  "marketplace.agent.addNamed": "Tambah {name}",
  "marketplace.agent.addAgent": "Tambah agen",
  "marketplace.agent.added": "Ditambahkan",
  "marketplace.agent.updateAvailable": "Pembaruan tersedia",
  "marketplace.agent.update": "Perbarui",
  "marketplace.agent.openChat": "Buka chat",
  "marketplace.agentUpdate.title": "Perbarui {name}?",
  "marketplace.agentUpdate.body": {
    other: "{count} skill memiliki perubahan lokal. Skill tersebut tetap seperti sekarang kecuali Anda memilih Ganti.",
  },
  "marketplace.agentUpdate.listLabel": "Skill dengan perubahan lokal",
  "marketplace.agentUpdate.keep": "Perubahan Anda tetap ada",
  "marketplace.agentUpdate.lost": "Perubahan Anda akan hilang",
  "marketplace.agentUpdate.choiceLabel": "Pertahankan atau ganti {name}",
  "marketplace.agentUpdate.keepOption": "Pertahankan",
  "marketplace.agentUpdate.replace": "Ganti",
  "marketplace.agentUpdate.others": { other: "{count} skill lainnya juga diperbarui." },
  "marketplace.agentUpdate.confirm": "Perbarui agen",
  "marketplace.app.connect": "Hubungkan",
  "marketplace.app.reconnect": "Hubungkan ulang",
  "marketplace.app.connectNamed": "Hubungkan {name}",
  "marketplace.app.reconnectNamed": "Hubungkan ulang {name}",
  "marketplace.app.connected": "Terhubung",
  "marketplace.app.attention": "Perlu perhatian",
  "marketplace.app.partialTitle": "{name} belum lengkap",
  "marketplace.app.partialDescription":
    "Beberapa aplikasi atau skill-nya belum terinstal. Hubungkan ulang untuk menginstalnya.",
  "marketplace.app.pausedTitle": "{name} dinonaktifkan",
  "marketplace.app.pausedDescription":
    "Agen tidak mendapatkan alat dari {name}. Hubungkan ulang untuk mengaktifkannya.",
  "marketplace.app.notConnected": "Tidak terhubung",
  "marketplace.app.paused": "Dijeda",
  "marketplace.app.custom": "Server MCP",
  "marketplace.app.githubTagline": "Repositori, issue, dan pull request",
  "marketplace.app.onePasswordTagline": "Masuk ke situs dengan login yang Anda bagikan",
  "marketplace.app.slackTagline": "Sebutan dan pesan langsung di Slack",
  "marketplace.app.discordTagline": "Sebutan dan pesan langsung di Discord",
  "marketplace.app.telegramTagline": "Grup dan chat langsung di Telegram",
  "marketplace.app.whatsappTagline": "Chat Anda sendiri dan orang yang Anda izinkan di WhatsApp",
  "marketplace.app.bitwardenTagline": "Masuk ke situs dengan login dari folder bersama",
  "marketplace.app.protonPassTagline": "Masuk ke situs dengan login dari brankas bersama",
  "marketplace.xApp.title": "X",
  "marketplace.xApp.tagline": "Balas postingan di X dengan @openbot_, dan agen akan mengerjakannya",
  "marketplace.xApp.description":
    "X menambahkan satu agen, juga bernama X, ke server ini. Di X, balas postingan apa pun dan sebut @openbot_ dengan permintaan Anda: ringkas, terjemahkan, buat draf balasan, simpan catatan, atau pasang pengingat. Ekstensi OpenBot untuk Chrome membaca postingan dan mengirimkannya ke agen X, dan X memposting balasan Anda seperti biasa. Jawabannya menunggu di chat X di OpenBot. Agen X tidak pernah memposting, menyukai, mengikuti, atau mengirim pesan di X.",
  "marketplace.xApp.developer": "OpenBot",
  "marketplace.xApp.notSetUp": "Belum disiapkan",
  "marketplace.xApp.setUp": "Siapkan",
  "marketplace.xApp.howTitle": "Cara kerjanya",
  "marketplace.xApp.howReplyTitle": "Balas di X.",
  "marketplace.xApp.howReply":
    "Balas postingan apa pun dan sebut @openbot_ dengan permintaan Anda, misalnya “@openbot_ ringkas ini”.",
  "marketplace.xApp.howSendTitle": "Ekstensi mengirimkannya.",
  "marketplace.xApp.howSend":
    "OpenBot untuk Chrome membaca postingan beserta postingan di atasnya, lalu mengirimkannya ke agen X. X memposting balasan Anda seperti biasa.",
  "marketplace.xApp.howWorkTitle": "X mengerjakannya.",
  "marketplace.xApp.howWork":
    "Jawabannya menunggu di chat X di OpenBot. Tidak ada apa pun dari OpenBot yang muncul di X.",
  "marketplace.xApp.agentTitle": "Agen",
  "marketplace.xApp.agentDescription": "X menjawab setiap postingan yang Anda kirim dari X di chat-nya sendiri.",
  "marketplace.xApp.extensionTitle": "Di Chrome",
  "marketplace.xApp.extensionDescription": "X hanya berfungsi melalui ekstensi OpenBot untuk Chrome.",
  "marketplace.xApp.extensionName": "OpenBot untuk Chrome",
  "marketplace.xApp.extensionNote":
    "Buka panel sampingnya dan masuk ke server ini. Ekstensi hanya membaca postingan saat Anda membalas dengan @openbot_.",
  "marketplace.xApp.getExtension": "Dapatkan ekstensi",
  "marketplace.xApp.stepExtension": "Ekstensi",
  "marketplace.xApp.stepAgent": "Agen",
  "marketplace.xApp.next": "Berikutnya",
  "marketplace.xApp.extensionStepTitle": "Tambahkan OpenBot ke Chrome",
  "marketplace.xApp.extensionStepDescription":
    "Ekstensi membaca postingan di X saat Anda membalas dengan @openbot_ dan mengirimkannya ke server ini.",
  "marketplace.xApp.extensionStepStore": "Buka halaman OpenBot di Chrome Web Store",
  "marketplace.xApp.extensionStepAdd": "Klik Tambahkan ke Chrome",
  "marketplace.xApp.extensionStepSignIn": "Buka panel samping OpenBot dan masuk ke server ini",
  "marketplace.xApp.agentStepTitle": "Tambahkan agen X",
  "marketplace.xApp.agentStepDescription":
    "X menerima postingan yang Anda kirim dari X. OpenBot menambahkannya ke server ini.",
  "marketplace.xApp.agentDoesReceive": "Menerima setiap postingan yang Anda balas di X dengan @openbot_",
  "marketplace.xApp.agentDoesWork":
    "Meringkas, menerjemahkan, membuat draf balasan, menyimpan catatan, dan memasang pengingat",
  "marketplace.xApp.agentDoesNoPost": "Tidak pernah memposting di X: jawabannya menunggu di chat-nya",
  "marketplace.xApp.addAgent": "Tambah agen",
  "marketplace.xApp.doneTitle": "X siap digunakan",
  "marketplace.xApp.doneDescription": "Balas postingan di X dan sebut @openbot_. Jawabannya menunggu di chat X.",
  "marketplace.app.onePasswordCategory": "Manajemen login dan kredensial",
  "marketplace.app.yourApps": "Aplikasi Anda",
  "marketplace.app.off": "Nonaktif",
  "marketplace.app.addCustom": "Tambah kustom",
  "marketplace.app.server": "Server",
  "marketplace.app.command": "Perintah",
  "marketplace.app.address": "Alamat",
  "marketplace.app.disconnect.title": "Putuskan {name}",
  "marketplace.app.disconnect.description":
    "Hapus {name} dan skill-nya dari komputer ini. Anda dapat menghubungkannya lagi nanti.",
  "marketplace.app.disconnect.action": "Putuskan",
  "marketplace.app.remove.title": "Hapus server",
  "marketplace.app.remove.description":
    "Agen Anda tidak dapat lagi menggunakan server ini. Pengaturannya akan dihapus.",
  "marketplace.app.remove.action": "Hapus",
  "marketplace.app.remove.confirmTitle": "Hapus {name}?",
  "marketplace.app.remove.keep": "Pertahankan",
  "marketplace.app.replace.title": "Ganti {server}?",
  "marketplace.app.replace.description":
    "Anda sudah memiliki server bernama {server}, tetapi itu bukan {name}. Ganti dengan {name}? Alamat dan kunci tersimpannya akan dihapus.",
  "marketplace.app.replace.action": "Ganti",
  "marketplace.app.connection": "Koneksi",
  "marketplace.app.access.use": "Dapat menggunakan",
  "marketplace.app.access.noAgents": "Tidak ada agen",
  "marketplace.app.access.agentsOf": "Agen yang dapat menggunakan {name}",
  "marketplace.app.access.chooseAgents": "{name}: {summary}. Pilih agen",
  "marketplace.app.access.level": "Akses {role} ke {name}",
  "marketplace.app.setup.account": "Masuk dengan akun {name} Anda di browser.",
  "marketplace.app.setup.key": "Memerlukan kunci API dari akun {name} Anda.",
  "marketplace.app.setup.keySaved": "{field} tersimpan di {host}.",
  "marketplace.app.account.removeDescription": "OpenBot menghapus data masuk akun ini di {host}.",
  "marketplace.app.setup.desktop": "Berjalan di aplikasi desktop {name} di {address}.",
  "marketplace.app.setup.desktopConnected": "Terhubung ke {address}.",
  "marketplace.app.setup.open": "Tidak perlu masuk atau kunci.",
  "marketplace.app.blocked.update":
    "{host} menjalankan versi OpenBot lama yang tidak dapat menghubungkan aplikasi. Perbarui OpenBot di {host}, atau minta pemiliknya untuk memperbaruinya.",
  "marketplace.app.blocked.member":
    "Hanya pemilik atau admin {host} yang dapat menghubungkan aplikasi di sana. Minta salah satu dari mereka untuk menghubungkan {name}, atau memperbarui OpenBot di {host} agar anggota dapat menghubungkan aplikasi.",
  "marketplace.app.blocked.mac": "{name} hanya berfungsi di Mac yang menjalankan OpenBot.",
  "marketplace.app.connectAgain": "Hubungkan lagi",
  "marketplace.app.automation.askOnInstall": "Minta akses ke macOS saat instalasi",
  "marketplace.app.automation.title": "Akses ke aplikasi Apple",
  "marketplace.app.automation.description":
    "macOS menampilkan satu permintaan untuk setiap aplikasi. Aplikasi yang tertutup akan terbuka sebentar, lalu keluar.",
  "marketplace.app.automation.request": "Minta akses",
  "marketplace.app.automation.allowed": "OpenBot kini dapat mengontrol semua aplikasi Apple.",
  "marketplace.app.automation.refused":
    "macOS tidak memberikan akses ke {apps}. Izinkan OpenBot di Pengaturan Sistem › Privasi & Keamanan › Otomatisasi.",
  "marketplace.app.automation.failed": "OpenBot tidak dapat meminta izin macOS untuk {apps}. Coba lagi.",
  "marketplace.app.automation.app.calendar": "Kalender",
  "marketplace.app.automation.app.contacts": "Kontak",
  "marketplace.app.automation.app.mail": "Mail",
  "marketplace.app.automation.app.notes": "Catatan",
  "marketplace.app.automation.app.reminders": "Pengingat",
  "marketplace.app.automation.app.messages": "Pesan",
  "marketplace.app.automation.app.safari": "Safari",
  "marketplace.app.signInTitle": "Masuk lagi ke {name}",
  "marketplace.app.signInDescription":
    "{name} menolak data masuk yang tersimpan. Agen Anda tidak dapat menggunakannya sampai Anda masuk lagi.",
  "marketplace.plugin.aave.tagline": "Data dan transaksi Aave",
  "marketplace.plugin.aave.description":
    "Aave membantu pengguna menjelajahi pasar Aave V3 dan V4 secara langsung, meninjau posisi dompet dan tata kelola DAO, menyimulasikan tindakan peminjaman, serta menyiapkan transaksi non-kustodial. Setiap transaksi dikembalikan tanpa tanda tangan: plugin membaca pasar dan menulis panggilan, sementara dompet tetap dipegang pengguna.",
  "marketplace.plugin.aave.app":
    "Pasar V3 dan V4 secara langsung, posisi dompet, tata kelola DAO, dan transaksi yang telah disiapkan, melalui satu server MCP.",
  "marketplace.plugin.aave.prompt.stablecoinYield":
    "Di mana saya bisa mendapat imbal hasil tertinggi untuk stablecoin di Aave saat ini?",
  "marketplace.plugin.aave.prompt.usdcRates":
    "Mana yang memberi imbal hasil lebih tinggi untuk USDC saat ini, Aave V3 atau V4 di Ethereum?",
  "marketplace.plugin.aave.prompt.healthFactor":
    "Berapa health factor 0x0a42b2f3a0d54157dbd7cc346335a4f1909fc02c, dan seberapa jauh dari likuidasi?",
  "marketplace.plugin.canva.tagline": "Desain, aset, dan ekspor",
  "marketplace.plugin.canva.description":
    "Canva memungkinkan pengguna membuat dan mengedit desain dengan kata-kata, mencari di pustaka desain mereka sendiri, mengunggah dan mengatur aset, mengekspor dalam format yang dibutuhkan suatu kanal, dan meninggalkan komentar di tempat pekerjaan berada. Setiap pengguna masuk ke akun Canva mereka sendiri, dan agen dapat melakukan apa yang dapat dilakukan akun tersebut.",
  "marketplace.plugin.canva.app":
    "Pembuatan dan pengeditan desain, pencarian pustaka, pengelolaan aset dan merek, ekspor, dan komentar, melalui satu server MCP.",
  "marketplace.plugin.canva.prompt.recentDesign": "Tampilkan desain Canva yang terakhir saya edit.",
  "marketplace.plugin.canva.prompt.socialResize":
    "Ubah ukuran poster peluncuran saya untuk Instagram dan ekspor keduanya sebagai PNG.",
  "marketplace.plugin.canva.prompt.deckFromNotes": "Ubah catatan rilis ini menjadi presentasi Canva enam slide.",
  "marketplace.plugin.linear.tagline": "Issue dan triase proyek",
  "marketplace.plugin.linear.description":
    "Linear memungkinkan agen menampilkan issue yang ditugaskan, melakukan triase backlog, memperbarui status, dan membuat draf issue baru di ruang kerja tempat akun yang masuk berada. Setiap pengguna masuk ke akun Linear mereka sendiri melalui browser.",
  "marketplace.plugin.linear.app":
    "Pencarian issue, triase, pembaruan status, dan pembuatan issue, melalui server MCP Linear dengan masuk lewat browser.",
  "marketplace.plugin.linear.prompt.myWeek": "Apa saja yang ditugaskan kepada saya minggu ini?",
  "marketplace.plugin.linear.prompt.backlog":
    "Triase backlog: apa yang usang, terblokir, atau belum memiliki penanggung jawab?",
  "marketplace.plugin.linear.prompt.newIssue":
    "Buat issue untuk crash di antrean sinkronisasi beserta langkah reproduksinya.",
  "marketplace.plugin.notion.tagline": "Dokumen dan basis pengetahuan",
  "marketplace.plugin.notion.description":
    "Notion memungkinkan agen membaca dan menulis halaman, mencari di ruang kerja, serta menyimpan catatan rapat dan spesifikasi di tempat tim sudah bekerja. Setiap pengguna masuk ke akun Notion mereka sendiri melalui browser.",
  "marketplace.plugin.notion.app":
    "Pencarian, pembacaan, dan penulisan halaman, serta navigasi ruang kerja, melalui server MCP Notion dengan masuk lewat browser.",
  "marketplace.plugin.notion.prompt.findSpec":
    "Temukan spesifikasi peluncuran terbaru dan ringkas pertanyaan yang masih terbuka.",
  "marketplace.plugin.notion.prompt.meetingNotes":
    "Ubah poin-poin ini menjadi catatan rapat yang terstruktur di ruang tim saya.",
  "marketplace.plugin.notion.prompt.updateDoc": "Perbarui dokumen onboarding dengan daftar periksa rilis yang baru.",
  "marketplace.plugin.cobrain.tagline": "Memori bersama untuk agen AI Anda",
  "marketplace.plugin.cobrain.description":
    "Cobrain adalah memori Markdown yang dapat dibaca dan ditulis oleh setiap AI yang Anda hubungkan. Agen memuat konteks klien atau proyek sebelum bekerja, mencari catatan dan keputusan sebelumnya, dan menyimpan apa yang mereka pelajari sehingga utas berikutnya dimulai dari tempat utas terakhir berakhir. Setiap pengguna masuk ke akun Cobrain mereka sendiri.",
  "marketplace.plugin.cobrain.app": "Baca, cari, dan tulis catatan di brain Cobrain Anda melalui satu server MCP.",
  "marketplace.plugin.cobrain.prompt.startSession": "Muat konteks Cobrain saya untuk proyek ini sebelum kita mulai.",
  "marketplace.plugin.cobrain.prompt.searchDecision": "Cari di catatan Cobrain saya apa yang kita putuskan soal harga.",
  "marketplace.plugin.cobrain.prompt.saveNote":
    "Simpan catatan di Cobrain tentang apa yang kita kerjakan hari ini dan apa yang tersisa.",
  "marketplace.plugin.honcho.tagline": "Memori Anda di berbagai alat AI",
  "marketplace.plugin.honcho.description":
    "Honcho dari Plastic Labs memberi agen memori jangka panjang tentang Anda yang dapat digunakan bersama oleh alat AI lain yang Anda hubungkan. Agen menyimpan apa yang mereka pelajari, dan Honcho menalarnya untuk membangun model preferensi, tujuan, dan cara kerja Anda. Agen mengajukan pertanyaan kepadanya sebelum mulai bekerja. Agen OpenBot juga memiliki memorinya sendiri; Honcho adalah memori yang mengikuti Anda ke alat lain. Pesan yang disimpan agen dikirim ke akun Honcho Anda.",
  "marketplace.plugin.honcho.app":
    "Simpan dan kueri memori jangka panjang di ruang kerja Honcho Anda melalui satu server MCP.",
  "marketplace.plugin.honcho.prompt.recall":
    "Tanyakan kepada Honcho apa yang diketahuinya tentang cara kerja yang saya sukai sebelum kita mulai.",
  "marketplace.plugin.honcho.prompt.save": "Simpan keputusan dari utas ini ke Honcho.",
  "marketplace.plugin.honcho.prompt.preferences": "Apa kata Honcho tentang gaya menulis saya? Gunakan untuk draf ini.",
  "marketplace.plugin.honcho.hint.apiKey": "Buat kunci di app.honcho.dev.",
  "marketplace.plugin.hindsight.tagline": "Memori yang belajar dari waktu ke waktu",
  "marketplace.plugin.hindsight.description":
    "Hindsight dari Vectorize memberi agen memori jangka panjang di Hindsight Cloud. Agen menyimpan fakta dan peristiwa, mengingatnya kembali berdasarkan makna, waktu, dan entitas, serta merefleksikannya untuk membentuk model mental. Memori disimpan di bank, dan agen dapat membuat bank untuk setiap proyek atau orang. Agen OpenBot juga memiliki memorinya sendiri; Hindsight adalah memori yang dapat digunakan bersama oleh alat AI lain yang Anda hubungkan. Apa yang disimpan agen dikirim ke akun Hindsight Cloud Anda.",
  "marketplace.plugin.hindsight.app":
    "Simpan, ingat kembali, dan refleksikan memori di bank Hindsight Cloud Anda melalui satu server MCP.",
  "marketplace.plugin.hindsight.prompt.recall":
    "Ingat kembali dari Hindsight apa yang kita ketahui tentang proyek ini sebelum kita mulai.",
  "marketplace.plugin.hindsight.prompt.retain": "Simpan keputusan dan pertanyaan terbuka dari utas ini di Hindsight.",
  "marketplace.plugin.hindsight.prompt.reflect":
    "Refleksikan memori Hindsight saya: pola apa yang Anda lihat dalam pekerjaan saya sebulan terakhir?",
  "marketplace.plugin.hindsight.hint.apiKey": "Buat kunci di halaman Connect di Hindsight Cloud.",
  "marketplace.plugin.figma.tagline": "Desain dan prototipe",
  "marketplace.plugin.figma.description":
    "Figma memungkinkan agen membaca file desain, memeriksa komponen, gaya, dan variabel, serta menyerahkan spesifikasi produksi kepada engineer. Plugin ini terhubung ke server MCP di aplikasi desktop Figma, di komputer ini. Server hanya dapat membaca desain; dukungan penulisan sedang dikembangkan.",
  "marketplace.plugin.figma.app":
    "Konteks desain, metadata, variabel, dan screenshot, melalui server MCP di aplikasi desktop Figma. Untuk saat ini hanya baca.",
  "marketplace.plugin.figma.prompt.handoff": "Serahkan file checkout: daftar layar, komponen, dan gaya.",
  "marketplace.plugin.figma.prompt.audit": "Audit file ini untuk spasi dan penggunaan warna yang tidak konsisten.",
  "marketplace.plugin.figma.prompt.assets": "Ekstrak ikon pemasaran dalam ukuran 2x untuk bundel aplikasi.",
  "marketplace.plugin.paper.tagline": "Kanvas desain berbasis HTML dan CSS",
  "marketplace.plugin.paper.description":
    "Paper memungkinkan agen membaca dan menulis file desain yang terbuka di Paper Desktop: memeriksa artboard, pilihan, gaya terhitung, JSX, dan token, serta membuat atau mengubah frame, teks, dan gaya. Instal Paper Desktop, buka sekali, dan buka file sebelum Anda mulai. OpenBot menjalankan Paper CLI yang diinstal oleh Paper Desktop. Paper tidak memerlukan kunci. Alat tulis mengubah file yang terbuka, jadi tinjau setiap penulisan sebelum Anda menyetujuinya.",
  "marketplace.plugin.paper.app":
    "Membaca dan menulis file Paper Desktop yang terbuka, melalui server MCP lokal yang diteruskan oleh Paper CLI. Memerlukan Paper Desktop dengan file yang terbuka.",
  "marketplace.plugin.paper.prompt.implement":
    "Implementasikan frame Paper yang dipilih di codebase ini, sesuai konvensi kode kami.",
  "marketplace.plugin.paper.prompt.codeToDesign":
    "Gunakan gaya di repositori ini dan desain halaman pengaturan di Paper.",
  "marketplace.plugin.paper.prompt.tokens":
    "Daftar token desain di file Paper yang terbuka dan bandingkan dengan tema kami.",
  "marketplace.plugin.higgsfield.tagline": "Gambar, video, dan audio AI",
  "marketplace.plugin.higgsfield.description":
    "Higgsfield memungkinkan agen membuat gambar, video, karakter, dan audio dengan model Higgsfield seperti Seedance, Kling, Veo, dan MiniMax Hailuo, memeriksa saldo kredit, dan menelusuri Asset Library. Hasilnya disimpan ke Higgsfield Assets milik pengguna. Setiap pengguna masuk ke akun Higgsfield mereka sendiri melalui browser. Setiap pembuatan menggunakan kredit akun tersebut dengan tarif standar, juga pada paket tanpa batas.",
  "marketplace.plugin.higgsfield.app":
    "Pembuatan gambar, video, dan audio, karakter, kredit, dan aset, melalui server MCP Higgsfield dengan masuk lewat browser.",
  "marketplace.plugin.higgsfield.prompt.credits": "Berapa kredit Higgsfield yang saya miliki?",
  "marketplace.plugin.higgsfield.prompt.productShot":
    "Buat foto produk Higgsfield berupa mug keramik di atas meja kayu.",
  "marketplace.plugin.higgsfield.prompt.clip": "Buat video Higgsfield 5 detik tentang ombak saat matahari terbenam.",
  "marketplace.plugin.sunra.tagline": "Gambar, video, audio, dan 3D AI",
  "marketplace.plugin.sunra.description":
    "Sunra memungkinkan agen membuat gambar, video, audio, dan model 3D dengan model seperti GPT Image, Nano Banana, Seedream, FLUX, Seedance, Kling, dan Veo, memeriksa saldo kredit, dan membaca hasilnya. Hasilnya masuk ke proyek di akun Sunra milik pengguna. Setiap pengguna masuk ke akun Sunra mereka sendiri melalui browser. Sunra terlebih dahulu memberi perkiraan biaya setiap pembuatan, dan hanya menggunakan kredit akun tersebut setelah dikonfirmasi.",
  "marketplace.plugin.sunra.app":
    "Pembuatan gambar, video, audio, dan 3D, kredit, dan hasil, melalui server MCP Sunra dengan masuk lewat browser.",
  "marketplace.plugin.sunra.prompt.balance": "Berapa kredit Sunra yang saya miliki?",
  "marketplace.plugin.sunra.prompt.poster": "Buat poster Sunra tentang pasar malam saat hujan, dalam format potret.",
  "marketplace.plugin.sunra.prompt.clip":
    "Buat video Sunra 5 detik tentang perahu kertas di sungai. Beri tahu saya biayanya terlebih dahulu.",
  "marketplace.plugin.elevenlabs.tagline": "Ucapan, suara, dan agen suara",
  "marketplace.plugin.elevenlabs.description":
    "ElevenLabs memungkinkan agen mengubah teks menjadi ucapan, bekerja dengan suara, serta membuat, menguji, dan meninjau agen suara ElevenLabs beserta percakapannya. Audio yang dihasilkan dikembalikan sebagai tautan unduhan yang berlaku singkat. Setiap pengguna masuk ke akun ElevenLabs mereka sendiri melalui browser, dan setiap pembuatan menggunakan kredit akun tersebut.",
  "marketplace.plugin.elevenlabs.app":
    "Teks ke ucapan, suara, dan pengelolaan agen suara, melalui server MCP ElevenLabs dengan masuk lewat browser.",
  "marketplace.plugin.elevenlabs.prompt.speech":
    "Bacakan paragraf ini dengan suara ElevenLabs yang tenang dan berikan audionya kepada saya.",
  "marketplace.plugin.elevenlabs.prompt.agents":
    "Daftar agen suara ElevenLabs saya dan suara yang digunakan masing-masing.",
  "marketplace.plugin.elevenlabs.prompt.conversations": "Ringkas sepuluh percakapan terakhir agen suara dukungan saya.",
  "marketplace.plugin.appleApps.tagline": "Mail, Kalender, dan lainnya di Mac Anda",
  "marketplace.plugin.appleApps.description":
    "Aplikasi Apple memungkinkan agen menggunakan Mail, Kalender, Kontak, Pengingat, Catatan, Pesan, dan Safari di Mac ini. Hanya berfungsi di macOS. OpenBot menjalankan mcp-icloud, server komunitas yang tidak dibuat oleh Apple maupun OpenBot. Server ini mengontrol aplikasi melalui AppleScript, di komputer ini, dan tidak memerlukan akun maupun kunci. Saat Anda menginstalnya, OpenBot dapat meminta akses macOS ke semua aplikasi ini sekaligus, dengan satu permintaan untuk setiap aplikasi. Jika tidak, macOS akan bertanya saat agen pertama kali menggunakan suatu aplikasi. Untuk mengubahnya nanti, buka Pengaturan Sistem › Privasi & Keamanan › Otomatisasi. Agen dapat mengirim email dan iMessage, serta mengubah atau menghapus acara, kontak, dan pengingat, jadi tinjau setiap penulisan sebelum Anda menyetujuinya. Apa yang dibaca alat, seperti teks email, dikirim ke penyedia model agen.",
  "marketplace.plugin.appleApps.app":
    "Mail, Kalender, Kontak, Pengingat, Catatan, Pesan, dan Safari, melalui server mcp-icloud lokal. Memerlukan macOS dan akses Otomatisasi.",
  "marketplace.plugin.appleApps.prompt.unread": "Ringkas email yang belum dibaca di Apple Mail dari hari ini.",
  "marketplace.plugin.appleApps.prompt.today": "Apa saja jadwal di Kalender Apple saya hari ini dan besok?",
  "marketplace.plugin.appleApps.prompt.schedule":
    "Temukan email terbaru tentang rapat proyek dan tambahkan rapat itu ke kalender saya.",
  "marketplace.plugin.sentry.tagline": "Triase error dan crash",
  "marketplace.plugin.sentry.description":
    "Sentry memungkinkan agen mencari error terbaru, memeriksa stack trace dan rilis yang terdampak, serta meringkas apa yang rusak setelah deploy. Setiap pengguna masuk ke akun Sentry mereka sendiri melalui browser.",
  "marketplace.plugin.sentry.app":
    "Pencarian error, pemeriksaan issue, dan kesehatan rilis, melalui server MCP Sentry dengan masuk lewat browser.",
  "marketplace.plugin.sentry.prompt.newErrors": "Error baru apa yang muncul sejak deploy kemarin?",
  "marketplace.plugin.sentry.prompt.topCrash": "Jelaskan crash teratas di proyek seluler dan kemungkinan penyebabnya.",
  "marketplace.plugin.sentry.prompt.releaseHealth": "Seberapa sehat rilis saat ini dibandingkan rilis sebelumnya?",
  "marketplace.plugin.gitlab.tagline": "Issue, merge request, dan pipeline",
  "marketplace.plugin.gitlab.description":
    "GitLab memungkinkan agen mencari proyek, membaca dan membuat issue, meninjau dan memperbarui merge request, membaca file dan commit repositori, serta memeriksa pipeline dan job CI di GitLab.com. Setiap pengguna masuk ke akun GitLab mereka sendiri melalui browser. Agen mendapatkan izin yang sama dengan pengguna: agen dapat mem-push commit, mengubah issue dan merge request, serta menggabungkannya. Untuk GitLab yang di-host sendiri, tambahkan server MCP dengan alamat GitLab Anda diikuti /api/v4/mcp di pengaturan server MCP, lalu masuk di sana.",
  "marketplace.plugin.gitlab.app":
    "Proyek, issue, merge request, repositori, dan pipeline CI, melalui server MCP GitLab dengan masuk lewat browser.",
  "marketplace.plugin.gitlab.prompt.reviewQueue": "Merge request mana yang menunggu tinjauan saya?",
  "marketplace.plugin.gitlab.prompt.failedPipeline": "Mengapa pipeline terakhir di branch default gagal?",
  "marketplace.plugin.gitlab.prompt.newIssue":
    "Buat issue untuk crash di antrean sinkronisasi beserta langkah reproduksinya.",
  "marketplace.plugin.vercel.tagline": "Deployment, log build, dan proyek",
  "marketplace.plugin.vercel.description":
    "Vercel memungkinkan agen menampilkan proyek dan deployment terbaru, membaca log build dan runtime, serta menemukan penyebab build gagal. Setiap pengguna masuk ke akun Vercel mereka sendiri melalui browser dan memilih tim yang dapat digunakan agen. Di tim tersebut, agen mendapatkan hak yang sama dengan akun pengguna. Agen juga dapat mengubah variabel lingkungan, domain, record DNS, dan deployment, serta membeli domain.",
  "marketplace.plugin.vercel.app":
    "Proyek, deployment, log build, dan log runtime, melalui server MCP Vercel dengan masuk lewat browser.",
  "marketplace.plugin.vercel.prompt.failedBuild": "Mengapa deployment produksi terakhir gagal?",
  "marketplace.plugin.vercel.prompt.recentDeployments": "Daftar deployment hari ini beserta statusnya.",
  "marketplace.plugin.vercel.prompt.runtimeErrors": "Rute mana yang mengalami error runtime dalam satu jam terakhir?",
  "marketplace.plugin.cloudflare.tagline": "Workers, DNS, penyimpanan, dan log",
  "marketplace.plugin.cloudflare.description":
    "Cloudflare memungkinkan agen menampilkan dan mengelola Workers, record DNS, R2, D1, dan KV melalui Cloudflare API, mengkueri log Workers, dan mencari di dokumentasi Cloudflare. Setiap pengguna masuk ke akun Cloudflare mereka sendiri melalui browser. Di halaman persetujuan Cloudflare, pilih Read only: opsi default, Minimal, tidak memungkinkan agen melihat Workers, log, atau record DNS. Dengan izin tulis, agen dapat men-deploy dan menghapus Workers, mengubah record DNS, dan mengubah pengaturan akun lainnya.",
  "marketplace.plugin.cloudflare.app":
    "Workers, DNS, penyimpanan, dan log, melalui server MCP API Cloudflare dengan masuk lewat browser.",
  "marketplace.plugin.cloudflare.prompt.workers": "Workers mana yang di-deploy di akun Cloudflare saya?",
  "marketplace.plugin.cloudflare.prompt.errors": "Cloudflare Workers mana yang mencatat error dalam satu jam terakhir?",
  "marketplace.plugin.cloudflare.prompt.dns": "Daftar record DNS setiap zona di akun Cloudflare saya.",
  "marketplace.plugin.supabase.tagline": "Database, log, dan edge function",
  "marketplace.plugin.supabase.description":
    "Supabase memungkinkan agen menampilkan proyek, menjalankan SQL, membaca skema tabel dan log, memeriksa saran keamanan dan performa, mengelola edge function dan branch, serta mencari di dokumentasi Supabase. Setiap pengguna masuk ke akun Supabase mereka sendiri melalui browser dan memilih organisasi. Agen mendapatkan akses penuh: agen dapat menjalankan SQL yang mengubah atau menghapus data, menerapkan migrasi, men-deploy edge function, serta membuat atau menjeda proyek.",
  "marketplace.plugin.supabase.app":
    "Database, log, dan edge function, melalui server MCP Supabase dengan masuk lewat browser.",
  "marketplace.plugin.supabase.prompt.projects": "Proyek apa saja yang ada di organisasi Supabase saya?",
  "marketplace.plugin.supabase.prompt.tables": "Daftar tabel dan kolom database Supabase saya.",
  "marketplace.plugin.supabase.prompt.errors":
    "Error apa saja yang dicatat proyek Supabase saya dalam satu jam terakhir?",
  "marketplace.plugin.context7.tagline": "Dokumentasi library terkini",
  "marketplace.plugin.context7.description":
    "Context7 mengambil dokumentasi dan referensi API terkini untuk library dan framework, sehingga jawaban menggunakan versi yang benar-benar dijalankan proyek. Tidak memerlukan akun maupun kunci.",
  "marketplace.plugin.context7.app":
    "Pencarian dokumentasi library terkini, melalui server MCP Context7 tanpa perlu masuk.",
  "marketplace.plugin.context7.prompt.apiCheck": "Apa API terkini untuk daftar tervirtualisasi di framework ini?",
  "marketplace.plugin.context7.prompt.migrate": "Apa yang berubah antara v2 dan v3 router ini?",
  "marketplace.plugin.context7.prompt.example": "Tampilkan contoh terkini untuk unggahan file yang diautentikasi.",
  "marketplace.plugin.stripe.tagline": "Tinjauan pembayaran dan tagihan",
  "marketplace.plugin.stripe.description":
    "Stripe memungkinkan agen mencari pembayaran, pelanggan, dan invoice, serta membuat draf tautan pembayaran, di akun yang dapat diakses pengguna yang masuk. Setiap pengguna masuk ke akun Stripe mereka sendiri melalui browser.",
  "marketplace.plugin.stripe.app":
    "Pencarian pembayaran, pelanggan, dan invoice, melalui server MCP Stripe dengan masuk lewat browser.",
  "marketplace.plugin.stripe.prompt.payment": "Cari pembayaran ini dan jelaskan mengapa gagal.",
  "marketplace.plugin.stripe.prompt.customer": "Ringkas invoice pelanggan ini dan saldo yang belum dibayar.",
  "marketplace.plugin.stripe.prompt.link": "Buat draf tautan pembayaran untuk paket Pro seharga 49 per bulan.",
  "marketplace.plugin.revenuecat.tagline": "Langganan, produk, dan paywall",
  "marketplace.plugin.revenuecat.description":
    "RevenueCat memungkinkan agen membaca dan mengubah penyiapan langganan dalam aplikasi Anda: aplikasi, produk, entitlement, offering, paket, paywall, dan eksperimen. Agen juga dapat mencari pelanggan dan pembelian mereka, serta membaca grafik dan metrik. Kunci API rahasia RevenueCat dimasukkan ke dalam satu header Authorization. Kunci tersebut menjangkau satu proyek. Dengan kunci hanya baca, agen hanya dapat membaca. Dengan kunci tulis, agen dapat mengirimkan produk ke App Store untuk ditinjau, memberikan entitlement kepada pelanggan, serta menghapus paket, aturan penargetan, dan webhook.",
  "marketplace.plugin.revenuecat.app":
    "Produk, entitlement, offering, paywall, dan metrik, melalui server MCP RevenueCat dengan kunci API rahasia.",
  "marketplace.plugin.revenuecat.prompt.offerings": "Offering dan paket apa saja yang ada di proyek RevenueCat saya?",
  "marketplace.plugin.revenuecat.prompt.revenue":
    "Bagaimana perubahan pendapatan dan langganan aktif RevenueCat saya bulan ini?",
  "marketplace.plugin.revenuecat.prompt.customer":
    "Entitlement apa yang dimiliki pelanggan RevenueCat ini, dan kapan kedaluwarsa?",
  "marketplace.plugin.revenuecat.hint.apiKey":
    "Di dasbor RevenueCat, buka API keys di proyek Anda dan buat kunci API rahasia. Kunci hanya baca sudah cukup untuk melihat data.",
  "marketplace.plugin.posthog.tagline": "Analitik produk dan flag",
  "marketplace.plugin.posthog.description":
    "PostHog memungkinkan agen mengkueri event dan funnel, memeriksa feature flag, dan meringkas apa yang berubah setelah rilis. Kunci API pribadi dari pengaturan proyek dimasukkan ke dalam satu header Authorization.",
  "marketplace.plugin.posthog.app":
    "Akses event, funnel, dan feature flag, melalui server MCP PostHog dengan kunci API pribadi.",
  "marketplace.plugin.posthog.prompt.funnel": "Bagaimana funnel pendaftaran dalam 14 hari terakhir?",
  "marketplace.plugin.posthog.prompt.flag": "Feature flag mana yang diaktifkan untuk pengguna ini?",
  "marketplace.plugin.posthog.prompt.release": "Apakah aktivasi berubah setelah rilis minggu lalu?",
  "marketplace.plugin.airtable.tagline": "Base dan record",
  "marketplace.plugin.airtable.description":
    "Airtable memungkinkan agen menampilkan base, membaca dan memperbarui record, serta meringkas isi tabel. Kunci API dari halaman akun diteruskan ke server lokal sebagai satu variabel lingkungan.",
  "marketplace.plugin.airtable.app":
    "Daftar base dan akses record, melalui server MCP lokal dengan kunci API Airtable.",
  "marketplace.plugin.airtable.prompt.bases": "Base apa saja yang dapat saya akses?",
  "marketplace.plugin.airtable.prompt.records": "Ringkas tabel pelacak peluncuran.",
  "marketplace.plugin.airtable.prompt.update": "Tandai fitur yang sudah dirilis sebagai selesai di base roadmap.",
  "marketplace.plugin.firecrawl.tagline": "Ekstraksi dan pencarian web",
  "marketplace.plugin.firecrawl.description":
    "Firecrawl memungkinkan agen melakukan scraping halaman, mengekstrak data terstruktur, dan mencari di web melalui satu API. Kunci API dari dasbor Firecrawl diteruskan ke server lokal sebagai satu variabel lingkungan.",
  "marketplace.plugin.firecrawl.app":
    "Scraping halaman, ekstraksi, dan pencarian web, melalui server MCP lokal dengan kunci API Firecrawl.",
  "marketplace.plugin.firecrawl.prompt.scrape": "Ekstrak tabel harga dari halaman ini sebagai data terstruktur.",
  "marketplace.plugin.firecrawl.prompt.research": "Riset harga pesaing dan cantumkan setiap halaman sumbernya.",
  "marketplace.plugin.firecrawl.prompt.monitor": "Apa yang berubah di halaman changelog kami bulan ini?",
  "marketplace.plugin.braveSearch.tagline": "Pencarian web yang privat",
  "marketplace.plugin.braveSearch.description":
    "Brave Search memungkinkan agen mencari di web dan hasil lokal tanpa pelacakan. Kunci API dari dasbor Brave Search API diteruskan ke server lokal sebagai satu variabel lingkungan.",
  "marketplace.plugin.braveSearch.app": "Pencarian web dan lokal, melalui server MCP lokal dengan kunci API Brave.",
  "marketplace.plugin.braveSearch.prompt.search": "Apa kata para pengulas tentang versi framework ini?",
  "marketplace.plugin.braveSearch.prompt.news": "Temukan pengumuman hari ini untuk bidang produk ini.",
  "marketplace.plugin.braveSearch.prompt.compare": "Bandingkan dua vendor ini dengan sumber yang dikutip.",
  "marketplace.plugin.obsidian.tagline": "Catatan di vault Anda",
  "marketplace.plugin.obsidian.description":
    "Obsidian memungkinkan agen mencari, membaca, dan menulis catatan di vault Anda, sehingga vault dapat menjadi memori mereka. Server lokal terhubung ke plugin Local REST API di aplikasi Obsidian di komputer ini. Kunci API plugin diteruskan ke server lokal sebagai satu variabel lingkungan. Biarkan Obsidian tetap terbuka saat agen menggunakannya.",
  "marketplace.plugin.obsidian.app":
    "Pencarian, pembacaan, dan pengeditan catatan, melalui server MCP lokal dengan kunci plugin Local REST API.",
  "marketplace.plugin.obsidian.prompt.recall": "Apa kata catatan saya tentang keputusan di proyek ini?",
  "marketplace.plugin.obsidian.prompt.save": "Simpan keputusan ini sebagai catatan baru di vault saya.",
  "marketplace.plugin.obsidian.prompt.log": "Tambahkan ringkasan pekerjaan hari ini ke catatan Work log saya.",
  "marketplace.plugin.obsidian.hint.apiKey": "Di Obsidian, buka Settings > Local REST API dan salin kunci API.",
  "marketplace.plugin.resend.tagline": "Email transaksional",
  "marketplace.plugin.resend.description":
    "Resend memungkinkan agen mengirim email transaksional dan memeriksa pengiriman melalui satu API. Kunci API dari dasbor Resend diteruskan ke server lokal sebagai satu variabel lingkungan.",
  "marketplace.plugin.resend.app":
    "Pengiriman email dan pemeriksaan pengiriman, melalui server MCP lokal dengan kunci API Resend.",
  "marketplace.plugin.resend.prompt.send": "Kirim draf pengumuman peluncuran ke daftar beta.",
  "marketplace.plugin.resend.prompt.status": "Apakah email invoice sudah sampai ke pelanggan?",
  "marketplace.plugin.resend.prompt.template": "Buat draf email reset kata sandi untuk alur baru.",
  "marketplace.plugin.omnisend.tagline": "Pemasaran email dan SMS",
  "marketplace.plugin.omnisend.description":
    "Omnisend memungkinkan agen membaca laporan kampanye dan formulir, menemukan kontak dan segmen, serta membuat dan mengedit kampanye, otomatisasi, template email, formulir, dan produk. Setiap pengguna terhubung dengan kunci API dari akun Omnisend mereka sendiri. Agen dapat melakukan apa yang diizinkan kunci tersebut, yang dapat mencakup mengirim kampanye dan menghapus data.",
  "marketplace.plugin.omnisend.app":
    "Kampanye, otomatisasi, kontak, segmen, formulir, dan laporan, melalui server MCP Omnisend dengan kunci API.",
  "marketplace.plugin.omnisend.prompt.lastCampaign":
    "Bagaimana performa kampanye minggu lalu dibandingkan minggu sebelumnya?",
  "marketplace.plugin.omnisend.prompt.segment":
    "Berapa banyak kontak di segmen VIP, dan bagaimana perubahannya bulan ini?",
  "marketplace.plugin.omnisend.prompt.draftCampaign": "Buat draf kampanye untuk koleksi baru, tetapi jangan kirim.",
  "marketplace.plugin.postiz.tagline": "Penjadwalan media sosial",
  "marketplace.plugin.omnisend.hint.apiKey": "Di Omnisend, buka Store settings > API keys dan buat kunci.",
  "marketplace.plugin.postiz.description":
    "Postiz memungkinkan agen menampilkan kanal media sosial Anda, serta membuat draf, menjadwalkan, dan memublikasikan postingan di lebih dari 30 jaringan, seperti X, LinkedIn, Instagram, dan TikTok. Agen juga dapat mengunggah media dan membuat gambar serta video AI. Masuk ke akun Postiz Anda melalui browser, atau tempel kunci API dari Settings › Developers di Postiz. Semua paket cloud Postiz mencakup akses API. Agen dapat langsung memublikasikan postingan, jadi tinjau setiap postingan sebelum Anda menyetujuinya.",
  "marketplace.plugin.postiz.app":
    "Kanal, draf, postingan terjadwal, dan media, melalui server MCP Postiz dengan masuk lewat browser atau kunci API.",
  "marketplace.plugin.postiz.prompt.channels": "Kanal media sosial mana yang terhubung ke Postiz?",
  "marketplace.plugin.postiz.prompt.week": "Postingan mana yang dijadwalkan untuk minggu depan?",
  "marketplace.plugin.postiz.prompt.draft":
    "Buat draf postingan LinkedIn tentang rilis baru kami, tetapi jangan jadwalkan.",
  "marketplace.plugin.trypost.tagline": "Penjadwalan media sosial",
  "marketplace.plugin.trypost.description":
    "TryPost memungkinkan agen menampilkan kanal Anda yang terhubung, serta membuat draf, menjadwalkan, mengantrekan, dan memublikasikan postingan di X, LinkedIn, Instagram, Facebook, TikTok, YouTube, Threads, Bluesky, Mastodon, Pinterest, dan lainnya. Agen juga dapat membaca analitik, mengelola ide dan persetujuan, serta mengatur waktu posting. Masuk ke akun TryPost Anda melalui browser dan pilih ruang kerja. Agen dapat langsung memublikasikan postingan, jadi tinjau setiap postingan sebelum Anda menyetujuinya.",
  "marketplace.plugin.trypost.app":
    "Kanal, postingan, antrean, ide, dan analitik, melalui server MCP TryPost dengan masuk lewat browser.",
  "marketplace.plugin.trypost.prompt.week": "Postingan mana yang dijadwalkan untuk minggu ini?",
  "marketplace.plugin.trypost.prompt.draft":
    "Buat draf postingan LinkedIn tentang rilis baru kami, tetapi jangan jadwalkan.",
  "marketplace.plugin.trypost.prompt.analytics":
    "Postingan saya bulan lalu mana yang mendapat interaksi paling banyak?",
  "marketplace.plugin.composio.tagline": "Gmail, Slack, GitHub, dan 1.000+ aplikasi lainnya",
  "marketplace.plugin.composio.description":
    "Composio menghubungkan agen Anda ke Gmail, Slack, GitHub, dan lebih dari 1.000 aplikasi lainnya melalui satu server MCP. Masuk dengan akun Composio Anda. Saat agen membutuhkan suatu aplikasi, agen akan meminta Anda menghubungkan aplikasi tersebut.",
  "marketplace.plugin.composio.app":
    "Aplikasi yang Anda hubungkan di akun Composio Anda. Agen meminta Anda menghubungkan aplikasi saat membutuhkannya.",
  "marketplace.plugin.composio.prompt.inbox":
    "Ringkas email saya yang belum dibaca dan buat draf balasan untuk yang mendesak.",
  "marketplace.plugin.composio.prompt.handoff": "Posting ringkasan pull request ini ke kanal tim kami.",
  "marketplace.plugin.composio.prompt.apps": "Aplikasi dan tindakan apa saja yang dapat Anda gunakan melalui Composio?",
  "marketplace.plugin.composio.hint.apiKey":
    "Gunakan kunci Composio Connect yang diawali ck_. Temukan di akun Composio Anda, di Settings > Sessions & API Key. Kunci proyek yang diawali ak_ tidak berfungsi di sini, karena memerlukan alamat sesinya sendiri.",
  "marketplace.plugin.neon.tagline": "Proyek, branch, dan migrasi Postgres",
  "marketplace.plugin.neon.description":
    "Neon memungkinkan agen menampilkan proyek dan branch, menjalankan SQL, membaca skema tabel, menguji perubahan skema di branch sementara, menemukan kueri yang lambat, dan mencari di dokumentasi Neon. Setiap pengguna masuk ke akun Neon mereka sendiri melalui browser dan dapat memilih akses hanya baca saat memberi otorisasi. Dengan akses penuh, agen dapat menjalankan SQL yang mengubah atau menghapus data, serta membuat, mereset, atau menghapus branch, database, dan proyek. Neon merekomendasikan server MCP-nya untuk pengembangan dan pengujian, bukan untuk database produksi.",
  "marketplace.plugin.neon.app":
    "Proyek, branch, SQL, dan migrasi Postgres, melalui server MCP Neon dengan masuk lewat browser.",
  "marketplace.plugin.neon.prompt.projects": "Proyek dan branch apa saja yang ada di akun Neon saya?",
  "marketplace.plugin.neon.prompt.slowQueries": "Kueri mana yang paling lambat di database Neon saya, dan mengapa?",
  "marketplace.plugin.neon.prompt.migration":
    "Tambahkan indeks pada tabel orders di branch sementara, dan tunjukkan hasilnya kepada saya sebelum Anda menerapkannya.",
  "marketplace.plugin.prisma.tagline": "Database Postgres, cadangan, dan aplikasi Compute",
  "marketplace.plugin.prisma.description":
    "Prisma memungkinkan agen menampilkan dan membuat database Prisma Postgres, membaca skema, menjalankan SQL, menampilkan cadangan dan memulihkannya ke database baru, mengelola bucket Object Storage, membaca build dan log Compute, serta mencari di dokumentasi Prisma. Setiap pengguna masuk ke akun Prisma mereka sendiri melalui browser dan memilih ruang kerja. Agen mendapatkan akses penuh: agen dapat menjalankan SQL yang mengubah atau menghapus data, memperbarui skema, menghapus database dan bucket, serta menghentikan, mengembalikan, atau menghapus deployment Compute.",
  "marketplace.plugin.prisma.app":
    "Database, SQL, cadangan, dan aplikasi Compute, melalui server MCP Prisma dengan masuk lewat browser.",
  "marketplace.plugin.prisma.prompt.databases": "Database apa saja yang ada di ruang kerja Prisma saya?",
  "marketplace.plugin.prisma.prompt.backups": "Tampilkan semua cadangan database saya yang tersedia.",
  "marketplace.plugin.prisma.prompt.logs": "Tampilkan log runtime deployment Compute terbaru saya.",
  "marketplace.plugin.netlify.tagline": "Proyek, deploy, dan log permintaan",
  "marketplace.plugin.netlify.description":
    "Netlify memungkinkan agen menampilkan proyek dan deploy, membaca log permintaan edge, membuat proyek, dan men-deploy kode ke proyek yang sudah ada. Setiap pengguna masuk ke akun Netlify mereka sendiri melalui browser. Agen mendapatkan akses yang sama dengan akun pengguna: agen dapat mengubah variabel lingkungan, formulir, dan akses pengunjung, menginstal atau menghapus ekstensi, serta menghapus kiriman formulir dan variabel lingkungan.",
  "marketplace.plugin.netlify.app":
    "Proyek, deploy, log permintaan, dan pengaturan situs, melalui server MCP Netlify dengan masuk lewat browser.",
  "marketplace.plugin.netlify.prompt.latestDeploy": "Apa status deploy terbaru dari setiap proyek Netlify saya?",
  "marketplace.plugin.netlify.prompt.errors":
    "URL mana di situs saya yang mengembalikan error server dalam sehari terakhir?",
  "marketplace.plugin.netlify.prompt.deploy": "Deploy folder ini ke proyek Netlify saya yang sudah ada.",
  "marketplace.plugin.railway.tagline": "Proyek, layanan, dan deployment",
  "marketplace.plugin.railway.description":
    "Railway memungkinkan agen menampilkan proyek dan layanan, membuat proyek, men-deploy ulang layanan, dan mengelola feature flag. Agen juga dapat menyerahkan pekerjaan multi-langkah kepada Railway Agent, yang membaca log, menemukan penyebab deploy gagal, membuat layanan, dan mengatur variabel. Setiap pengguna masuk ke akun Railway mereka sendiri melalui browser dan memilih ruang kerja serta proyek yang dapat digunakan agen. Agen mendapatkan akses penuh di proyek tersebut: agen dapat men-deploy perubahan yang disiapkan, menghapus feature flag, serta mengubah layanan, variabel, database, dan jaringan melalui Railway Agent.",
  "marketplace.plugin.railway.app":
    "Proyek, layanan, dan deployment, melalui server MCP Railway dengan masuk lewat browser.",
  "marketplace.plugin.railway.prompt.projects": "Proyek dan layanan apa saja yang ada di ruang kerja Railway saya?",
  "marketplace.plugin.railway.prompt.crash": "Mengapa layanan backend saya di Railway crash saat deploy?",
  "marketplace.plugin.railway.prompt.redeploy": "Deploy ulang layanan API di proyek Railway saya.",
  "marketplace.plugin.render.tagline": "Layanan, deploy, dan log",
  "marketplace.plugin.render.description":
    "Render memungkinkan agen menampilkan daftar ruang kerja dan layanan, membaca log, event, dan metrik, melihat riwayat deploy, memicu deploy, dan menjalankan SQL hanya-baca di Render Postgres. Kunci API Render dimasukkan ke satu header Authorization. Kunci ini menjangkau semua ruang kerja di akun Render. Agen dapat membuat layanan web, situs statis, cron job, database Postgres, dan instance Key Value, yang dapat menimbulkan biaya, serta dapat mengganti variabel lingkungan suatu layanan. Server tidak dapat menghapus resource.",
  "marketplace.plugin.render.app": "Layanan, deploy, log, dan metrik, melalui server MCP Render dengan kunci API.",
  "marketplace.plugin.render.prompt.services": "Layanan apa saja yang ada di ruang kerja Render saya?",
  "marketplace.plugin.render.prompt.logs":
    "Error apa saja yang dicatat layanan web Render saya dalam satu jam terakhir?",
  "marketplace.plugin.render.prompt.deploy": "Kenapa deploy terakhir layanan Render saya gagal?",
  "marketplace.plugin.atlassian.tagline": "Item kerja Jira dan halaman Confluence",
  "marketplace.plugin.atlassian.description":
    "Atlassian memungkinkan agen mencari dan membaca item kerja Jira, halaman Confluence, dan pull request Bitbucket, serta membuat atau memperbarui item kerja, halaman, dan komentar. Setiap pengguna masuk ke akun Atlassian-nya sendiri melalui browser dan menyetujui akses di layar persetujuan. Agen mendapatkan izin yang sama dengan pengguna: agen dapat mengubah item kerja dan halaman, mengubah izin halaman, dan menggabungkan pull request. Alat yang menghapus data Jira tetap nonaktif sampai admin organisasi mengaktifkannya. Setiap panggilan alat menggunakan kredit Rovo.",
  "marketplace.plugin.atlassian.app":
    "Jira, Confluence, dan Bitbucket, melalui server MCP Atlassian dengan masuk lewat browser.",
  "marketplace.plugin.atlassian.prompt.assigned": "Item kerja Jira terbuka mana saja yang ditugaskan kepada saya?",
  "marketplace.plugin.atlassian.prompt.releasePage":
    "Temukan halaman Confluence tentang proses rilis kami dan ringkas isinya.",
  "marketplace.plugin.atlassian.prompt.newItem":
    "Buat item kerja Jira untuk bug login beserta langkah-langkah untuk mereproduksinya.",
  "marketplace.plugin.todoist.tagline": "Tugas, proyek, dan pengingat",
  "marketplace.plugin.todoist.description":
    "Todoist memungkinkan agen menemukan tugas berdasarkan tanggal, teks, label, atau filter, menambahkan dan menjadwalkan ulang tugas, serta mengelola proyek, bagian, label, komentar, dan pengingat. Setiap pengguna masuk ke akun Todoist-nya sendiri melalui browser. Agen mendapatkan akses baca dan tulis: agen dapat mengubah, menyelesaikan, dan menghapus tugas, proyek, dan item lainnya.",
  "marketplace.plugin.todoist.app":
    "Tugas, proyek, dan pengingat, melalui server MCP Todoist dengan masuk lewat browser.",
  "marketplace.plugin.todoist.prompt.today": "Tugas Todoist mana saja yang jatuh tempo hari ini?",
  "marketplace.plugin.todoist.prompt.capture": "Tambahkan item tindakan ini ke Kotak Masuk Todoist saya.",
  "marketplace.plugin.todoist.prompt.overdue": "Pindahkan tugas Todoist saya yang terlambat ke besok.",
  "marketplace.plugin.ticktick.tagline": "Tugas, daftar, kebiasaan, dan fokus",
  "marketplace.plugin.ticktick.description":
    "TickTick memungkinkan agen mencari dan memfilter tugas, menambahkan dan memperbarui tugas, serta mengelola daftar, bagian, folder, tag, dan komentar. Agen juga dapat membaca dan mengubah kebiasaan dan catatan fokus, serta membaca event dari kalender yang terhubung ke TickTick. Setiap pengguna masuk ke akun TickTick-nya sendiri melalui browser. Agen mendapatkan akses baca dan tulis: agen dapat menyelesaikan, memindahkan, dan menghapus tugas, serta menghapus tag dan catatan fokus.",
  "marketplace.plugin.ticktick.app":
    "Tugas, daftar, kebiasaan, dan catatan fokus, melalui server MCP TickTick dengan masuk lewat browser.",
  "marketplace.plugin.ticktick.prompt.today": "Tugas TickTick mana saja yang jatuh tempo hari ini?",
  "marketplace.plugin.ticktick.prompt.capture": "Tambahkan item tindakan ini ke Kotak Masuk TickTick saya.",
  "marketplace.plugin.ticktick.prompt.week": "Tugas TickTick mana saja yang saya selesaikan minggu lalu?",
  "marketplace.plugin.trello.tagline": "Board, daftar, dan kartu",
  "marketplace.plugin.trello.description":
    "Trello memungkinkan agen mencari dan membaca board, daftar, kartu, checklist, dan komentar, membuat board dan kartu, memindahkan daftar dan kartu, menandai kartu selesai, serta menambahkan checklist, komentar, dan label. Agen juga dapat membaca dan menambahkan kartu di Kotak Masuk Trello pengguna, serta membaca event Planner, yang dapat berasal dari kalender Google atau Outlook yang terhubung. Setiap pengguna masuk ke akun Trello-nya sendiri melalui browser dan memilih ruang kerja di layar persetujuan. Agen mendapatkan izin yang sama dengan pengguna di ruang kerja tersebut. Agen dapat mengarsipkan kartu dan daftar, tetapi server tidak dapat menghapus apa pun secara permanen.",
  "marketplace.plugin.trello.app": "Board, daftar, dan kartu, melalui server MCP Trello dengan masuk lewat browser.",
  "marketplace.plugin.trello.prompt.myCards": "Kartu Trello mana saja yang ditugaskan kepada saya?",
  "marketplace.plugin.trello.prompt.board": "Ringkas apa saja yang sedang dikerjakan di board Trello saya.",
  "marketplace.plugin.trello.prompt.newCards": "Tambahkan item tindakan ini sebagai kartu ke board Trello saya.",
  "marketplace.plugin.gmail.tagline": "Pencarian email, draf, dan label",
  "marketplace.plugin.gmail.description":
    "Gmail memungkinkan agen mencari dan membaca utas dan pesan email, menulis draf, menambahkan dan menghapus label, membuat label, memindahkan email ke sampah dan mengembalikannya, serta menandai email sebagai spam. Agen hanya mengirim email dengan persetujuan: agen menulis draf, OpenBot menampilkan penerima, subjek, dan isinya, dan email baru terkirim saat pemilik server atau admin menekan Kirim. Agen tidak dapat menghapus email secara permanen. Ini adalah server MCP Gmail resmi dari Google, yang masih berstatus Developer Preview. Setiap pengguna masuk ke akun Google-nya sendiri melalui browser dan menyetujui akses di halaman persetujuan Google. OpenBot memiliki aplikasi masuk Google sendiri, jadi pengguna tidak perlu menyiapkan Google Cloud. Email dari orang lain dapat berisi instruksi untuk agen, jadi periksa apa yang dilakukan agen setelah membaca email yang tidak tepercaya.",
  "marketplace.plugin.gmail.app":
    "Pencarian email, draf, label, dan sampah, melalui server MCP Gmail dari Google dengan masuk lewat browser.",
  "marketplace.plugin.gmail.prompt.unread": "Ringkas email saya yang belum dibaca dari hari ini.",
  "marketplace.plugin.gmail.prompt.thread":
    "Beri label Newsletters pada newsletter yang belum dibaca minggu ini dan pindahkan ke sampah.",
  "marketplace.plugin.gmail.prompt.draft": "Tulis draf balasan untuk email terbaru dari manajer saya.",
  "marketplace.plugin.googleDrive.tagline": "Cari, baca, dan tambahkan file",
  "marketplace.plugin.googleDrive.description":
    "Google Drive memungkinkan agen mencari file, menampilkan file terbaru, membaca isi dan detail file, melihat siapa yang memiliki akses ke file, serta membuat dan menyalin file. Agen dapat membaca semua file yang dapat dibuka pengguna. Agen dapat membuat file dan menyalin file apa pun yang dapat dibacanya. Server Drive dari Google tidak memiliki alat untuk mengubah, memindahkan, atau menghapus file. Ini adalah server MCP Drive resmi dari Google, yang masih berstatus Developer Preview. Setiap pengguna masuk ke akun Google-nya sendiri melalui browser dan menyetujui akses di halaman persetujuan Google. OpenBot memiliki aplikasi masuk Google sendiri, jadi pengguna tidak perlu menyiapkan Google Cloud. File dari orang lain dapat berisi instruksi untuk agen, jadi periksa apa yang dilakukan agen setelah membaca file yang tidak tepercaya.",
  "marketplace.plugin.googleDrive.app":
    "Pencarian, pembacaan, dan pembuatan file, melalui server MCP Drive dari Google dengan masuk lewat browser.",
  "marketplace.plugin.googleDrive.prompt.find": "Temukan rencana pemasaran di Google Drive saya dan ringkas isinya.",
  "marketplace.plugin.googleDrive.prompt.recent": "Tampilkan file yang terakhir saya gunakan di Google Drive.",
  "marketplace.plugin.googleDrive.prompt.access": "Buat salinan file anggaran di Google Drive saya untuk tahun depan.",
  "marketplace.plugin.googleDocs.tagline": "Baca dan edit dokumen",
  "marketplace.plugin.googleDocs.description":
    "Google Docs memungkinkan agen membaca dokumen dan mengubah isinya. Agen dapat membaca semua dokumen yang dapat dibuka pengguna, dan mengedit dokumen yang dapat diedit pengguna. Ini adalah server MCP Docs resmi dari Google, yang masih berstatus Developer Preview. Setiap pengguna masuk ke akun Google-nya sendiri melalui browser dan menyetujui akses di halaman persetujuan Google. OpenBot memiliki aplikasi masuk Google sendiri, jadi pengguna tidak perlu menyiapkan Google Cloud. Dokumen dari orang lain dapat berisi instruksi untuk agen, jadi periksa apa yang dilakukan agen setelah membaca dokumen yang tidak tepercaya.",
  "marketplace.plugin.googleDocs.app":
    "Pembacaan dan pengeditan dokumen, melalui server MCP Docs dari Google dengan masuk lewat browser.",
  "marketplace.plugin.googleDocs.prompt.summarize":
    "Ringkas pertanyaan yang belum terjawab di dokumen rencana peluncuran saya.",
  "marketplace.plugin.googleDocs.prompt.edit": "Tambahkan ringkasan singkat di bagian atas dokumen catatan rapat saya.",
  "marketplace.plugin.googleDocs.prompt.review": "Temukan kalimat yang kurang jelas di dokumen proposal proyek saya.",
  "marketplace.plugin.googleSheets.tagline": "Baca dan perbarui spreadsheet",
  "marketplace.plugin.googleSheets.description":
    "Google Sheets memungkinkan agen membaca spreadsheet dan nilai sel, menulis nilai dan formula, menambahkan baris dan kolom, serta mengubah spreadsheet. Agen dapat membaca semua spreadsheet yang dapat dibuka pengguna, dan mengubah spreadsheet yang dapat diedit pengguna. Ini adalah server MCP Sheets resmi dari Google, yang masih berstatus Developer Preview. Setiap pengguna masuk ke akun Google-nya sendiri melalui browser dan menyetujui akses di halaman persetujuan Google. OpenBot memiliki aplikasi masuk Google sendiri, jadi pengguna tidak perlu menyiapkan Google Cloud. Spreadsheet dari orang lain dapat berisi instruksi untuk agen, jadi periksa apa yang dilakukan agen setelah membaca spreadsheet yang tidak tepercaya.",
  "marketplace.plugin.googleSheets.app":
    "Nilai, formula, dan pembaruan spreadsheet, melalui server MCP Sheets dari Google dengan masuk lewat browser.",
  "marketplace.plugin.googleSheets.prompt.summarize": "Ringkas total di spreadsheet anggaran saya.",
  "marketplace.plugin.googleSheets.prompt.addRows":
    "Tambahkan pengeluaran ini sebagai baris baru di spreadsheet pengeluaran saya.",
  "marketplace.plugin.googleSheets.prompt.formula":
    "Tambahkan kolom berisi total setiap baris ke spreadsheet penjualan saya.",
  "marketplace.plugin.googleSlides.tagline": "Baca dan edit presentasi",
  "marketplace.plugin.googleSlides.description":
    "Google Slides memungkinkan agen membaca presentasi, slide, dan thumbnail slide, serta mengubah isi presentasi: menambahkan, mengubah, dan menghapus slide, teks, bentuk, dan gambar. Agen dapat membaca semua presentasi yang dapat dibuka pengguna, dan mengedit presentasi yang dapat diedit pengguna. Server Slides dari Google tidak memiliki alat untuk membuat atau menghapus presentasi. Ini adalah server MCP Slides resmi dari Google, yang masih berstatus Developer Preview. Setiap pengguna masuk ke akun Google-nya sendiri melalui browser dan menyetujui akses di halaman persetujuan Google. OpenBot memiliki aplikasi masuk Google sendiri, jadi pengguna tidak perlu menyiapkan Google Cloud. Presentasi dari orang lain dapat berisi instruksi untuk agen, jadi periksa apa yang dilakukan agen setelah membaca presentasi yang tidak tepercaya.",
  "marketplace.plugin.googleSlides.app":
    "Pembacaan dan pengeditan presentasi, melalui server MCP Slides dari Google dengan masuk lewat browser.",
  "marketplace.plugin.googleSlides.prompt.summary": "Ringkas presentasi tinjauan kuartalan saya per slide.",
  "marketplace.plugin.googleSlides.prompt.agenda":
    "Tambahkan slide agenda setelah slide judul di presentasi rapat tim saya.",
  "marketplace.plugin.googleSlides.prompt.typos":
    "Temukan dan perbaiki salah ketik di presentasi peluncuran produk saya.",
  "marketplace.plugin.googleCalendar.tagline": "Acara, kalender, dan waktu luang",
  "marketplace.plugin.googleCalendar.description":
    "Google Calendar memungkinkan agen menampilkan daftar kalender, membaca dan mencari acara, menemukan waktu saat orang-orang sedang luang, membuat, mengubah, dan menghapus acara, serta menjawab undangan. Ini adalah server MCP Calendar resmi dari Google, yang masih berstatus Developer Preview. Setiap pengguna masuk ke akun Google-nya sendiri melalui browser dan menyetujui akses di halaman persetujuan Google. OpenBot memiliki aplikasi masuk Google sendiri, jadi pengguna tidak perlu menyiapkan Google Cloud. Acara dari orang lain dapat berisi instruksi untuk agen, jadi periksa apa yang dilakukan agen setelah membaca acara yang tidak tepercaya.",
  "marketplace.plugin.googleCalendar.app":
    "Kalender, acara, dan waktu luang, melalui server MCP Calendar dari Google dengan masuk lewat browser.",
  "marketplace.plugin.googleCalendar.prompt.today": "Apa saja agenda di Google Calendar saya hari ini?",
  "marketplace.plugin.googleCalendar.prompt.week": "Ringkas rapat saya minggu ini.",
  "marketplace.plugin.googleCalendar.prompt.freeTime":
    "Cari satu jam kosong minggu depan dan tambahkan rapat dengan Alex ke kalender saya.",
  "marketplace.plugin.clickup.tagline": "Tugas, dokumen, dan kabar tim",
  "marketplace.plugin.clickup.description":
    "ClickUp memungkinkan agen mencari tugas, dokumen, komentar, dan chat, membuat dan memperbarui tugas, daftar, dan dokumen, memposting komentar, mengirim pesan chat, dan mencatat waktu. Setiap pengguna masuk ke akun ClickUp-nya sendiri melalui browser. Agen mendapatkan izin yang sama dengan pengguna. Agen dapat memindahkan tugas ke sampah dan menghapus komentar.",
  "marketplace.plugin.clickup.app":
    "Tugas, dokumen, komentar, chat, dan pencatatan waktu, melalui server MCP ClickUp dengan masuk lewat browser.",
  "marketplace.plugin.clickup.prompt.findTasks":
    "Temukan tugas ClickUp saya yang masih terbuka dan jatuh tempo minggu ini.",
  "marketplace.plugin.clickup.prompt.createTask":
    "Buat tugas ClickUp untuk item tindakan ini dan tugaskan kepada saya.",
  "marketplace.plugin.clickup.prompt.summarizeDoc":
    "Temukan kabar proyek terbaru di ClickUp dan ringkas pertanyaan yang belum terjawab.",
  "marketplace.plugin.coinbase.tagline": "Harga kripto, portofolio, dan trading",
  "marketplace.plugin.coinbase.description":
    "Coinbase memungkinkan agen membaca harga, saldo, portofolio, order, dan biaya di Coinbase Advanced Trade, melihat pratinjau dan menempatkan order, mengonversi antar-aset, dan memindahkan dana antar-portofolio. Setiap pengguna masuk ke akun Coinbase-nya sendiri melalui browser. Agen mendapatkan izin yang sama dengan pengguna. Order dan konversi menggunakan dana sungguhan, dan agen dapat membayar permintaan x402 dari saldo USDC.",
  "marketplace.plugin.coinbase.app":
    "Harga, saldo, portofolio, order, dan konversi, melalui server MCP Coinbase dengan masuk lewat browser.",
  "marketplace.plugin.coinbase.prompt.balances": "Berapa saldo Coinbase saya di setiap portofolio?",
  "marketplace.plugin.coinbase.prompt.price": "Tampilkan harga BTC-USD di Coinbase dan pergerakannya minggu ini.",
  "marketplace.plugin.coinbase.prompt.previewOrder":
    "Tampilkan pratinjau pembelian market ETH senilai 50 USD di Coinbase. Jangan tempatkan order-nya.",
  "marketplace.plugin.robinhood.tagline": "Akun pialang dan trading agentik",
  "marketplace.plugin.robinhood.description":
    "Robinhood memungkinkan agen membaca akun, posisi, saldo, riwayat transaksi, dan watchlist nasabah Robinhood, membaca data pasar, serta menempatkan order saham, opsi, dan kripto. Setiap pengguna masuk ke akun Robinhood-nya sendiri melalui browser. Saat pertama kali masuk, Robinhood meminta pengguna membuka akun Agentic terpisah. Agen hanya dapat bertransaksi di akun tersebut, dan secara default agen menempatkan order tanpa meminta persetujuan pengguna untuk setiap order.",
  "marketplace.plugin.robinhood.app":
    "Akun, posisi, data pasar, dan transaksi, melalui server MCP Robinhood dengan masuk lewat browser.",
  "marketplace.plugin.robinhood.prompt.positions": "Ringkas posisi Robinhood saya dan pergerakannya hari ini.",
  "marketplace.plugin.robinhood.prompt.watchlist":
    "Bagaimana pergerakan setiap saham di watchlist Robinhood saya minggu ini?",
  "marketplace.plugin.robinhood.prompt.agenticCash": "Berapa uang tunai di akun Agentic Robinhood saya?",
  "marketplace.plugin.huggingface.tagline": "Model, dataset, dan makalah di Hub",
  "marketplace.plugin.huggingface.description":
    "Hugging Face memungkinkan agen mencari model, dataset, Spaces, koleksi, dan makalah di Hugging Face Hub, membaca model card dan file repositori, melihat pratinjau dataset, dan mencari dokumentasi Hugging Face. Plugin ini menggunakan data Hub publik dan tidak memerlukan akun maupun kunci. Alatnya hanya membaca: agen tidak dapat membuat repositori atau menjalankan job.",
  "marketplace.plugin.huggingface.app":
    "Pencarian model, dataset, Space, makalah, dan dokumentasi, melalui server MCP Hugging Face tanpa perlu masuk.",
  "marketplace.plugin.huggingface.prompt.models":
    "Temukan model terbuka berukuran kecil untuk pengenalan suara di Hugging Face.",
  "marketplace.plugin.huggingface.prompt.papers": "Makalah apa saja yang sedang tren di Hugging Face hari ini?",
  "marketplace.plugin.huggingface.prompt.dataset": "Temukan dataset deret waktu cuaca dan tampilkan kolom-kolomnya.",
  "marketplace.auth.apiKey": "Kunci API",
  "marketplace.auth.personalApiKey": "Kunci API pribadi",
  "marketplace.auth.createKey": "Buat kunci",
  "marketplace.skill.doc": "SKILL.md",
  "marketplace.try.in": "Coba di {name}",
  "marketplace.skills.yours": "Skill Anda",
  "marketplace.skills.seeAll": "Lihat semua",
  "marketplace.skills.seeAllName": "Lihat semua: {name}",
  "marketplace.skills.none": "Belum ada agen yang memiliki skill.",
  "marketplace.skills.noneHint": "Skill mengajarkan satu tugas kepada agen. Tambahkan di bawah, atau buat sendiri.",
  "marketplace.skills.sourceLabel": "Sumber",
  "marketplace.skills.source.all": "Semua",
  "marketplace.skills.source.verified": "Terverifikasi",
  "marketplace.skills.source.public": "Publik",
  "marketplace.skills.source.verifiedLong": "Diverifikasi oleh OpenBot",
  "marketplace.skills.source.publicLong": "Ditinjau oleh OpenBot",
  "marketplace.skills.sortLabel": "Urutkan",
  "marketplace.skills.sortName": "Urutkan: {name}",
  "marketplace.skills.sort.installs": "Paling banyak dipakai",
  "marketplace.skills.sort.updated": "Baru diperbarui",
  "marketplace.skills.sort.name": "Nama",
  "marketplace.skills.featured": "Unggulan",
  "marketplace.skills.all": "Semua skill",
  "marketplace.skills.count": { other: "{count} skill" },
  "marketplace.skills.searchIn": "Cari {name}",
  "marketplace.skills.missing": "Skill ini tidak ada di Marketplace.",
  "marketplace.skills.state.off": "Nonaktif",
  "marketplace.skills.state.repair": "Perlu diperbaiki",
  "marketplace.skills.state.update": "Ada pembaruan",
  "marketplace.skills.state.modified": "Diubah oleh Anda",
  "marketplace.skills.stateOn": "{state} di {agents}",
  "marketplace.skills.version": "Versi {version}",
  "marketplace.skills.origin.local": "Dibuat di komputer ini",
  "marketplace.skills.origin.workspace": "Di folder agen ini",
  "marketplace.skills.origin.marketplace": "Dari Marketplace · versi {version}",
  "marketplace.skills.origin.github": "Dari GitHub · {repository}",
  "marketplace.skills.github.search": "Cari, atau tempel tautan GitHub",
  "marketplace.skills.github.reading": "Mencari skill di repositori",
  "marketplace.skills.github.trust": "OpenBot tidak meninjau skill dari GitHub. Baca skill sebelum menambahkannya.",
  "marketplace.skills.github.source": "GitHub · {repository} di {commit}",
  "marketplace.skills.github.open": "GitHub",
  "marketplace.skills.github.openName": "Buka {repository} di GitHub",
  "marketplace.skills.status.notAdded": "Belum ditambahkan",
  "marketplace.skills.status.on": "Di {agents}",
  "marketplace.skills.agentCount": { other: "{count} agen" },
  "marketplace.skills.allAgents": "semua agen",
  "marketplace.skills.agentsTitle": "Agen · {total}",
  "marketplace.skills.agents.search": "Cari agen",
  "marketplace.skills.agents.searchName": "Cari agen yang memiliki {name}",
  "marketplace.skills.agents.noMatch": "Tidak ada agen yang cocok dengan “{query}”.",
  "marketplace.skills.agents.removeAll": "Hapus semua",
  "marketplace.skills.agents.removeAllName": { other: "Hapus {name} dari semua {count} agen" },
  "marketplace.skills.agent.toggle": "{name} untuk {agent}",
  "marketplace.skills.agent.remove": "Hapus",
  "marketplace.skills.agent.removeName": "Hapus {name} dari {agent}",
  "marketplace.skills.add": "Tambah",
  "marketplace.skills.addName": "Tambahkan {name} ke agen",
  "marketplace.skills.addToAgents": "Tambahkan ke agen",
  "marketplace.skills.onOf": "Di {have} dari {total}",
  "marketplace.skills.chooseAgents": "{name} ada di {agents}. Pilih agen",
  "marketplace.skills.dialog.list": "Agen yang memiliki {name}",
  "marketplace.skills.dialog.search": { other: "Cari {count} agen" },
  "marketplace.skills.dialog.all": { other: "Semua {count} agen" },
  "marketplace.skills.dialog.allMatches": { other: "Semua {count} yang cocok" },
  "marketplace.skills.dialog.checked": "{checked} dari {total}",
  "marketplace.skills.dialog.save": "Simpan",
  "marketplace.skills.dialog.saveBoth": "Simpan: tambah {added}, hapus {removed}",
  "marketplace.skills.dialog.addTo": "Tambahkan ke {agents}",
  "marketplace.skills.dialog.removeFrom": "Hapus dari {agents}",
  "marketplace.skills.dialog.full": "Batas skill tercapai",
  "marketplace.skills.dialog.unread": "Skill tidak terbaca",
  "marketplace.skills.local.gone": "Saat ini tidak ada agen yang memiliki skill ini.",
  "marketplace.skills.library.deleteTitle": "Hapus dari pustaka",
  "marketplace.skills.library.deleteDescription":
    "Menghapus skill ini dari pustaka skill. Agen yang memilikinya juga akan kehilangan skill ini.",
  "marketplace.skills.library.confirmTitle": 'Hapus "{name}"?',
  "marketplace.skills.library.confirmDescription":
    "Tindakan ini menghapus skill dari pustaka skill dan tidak dapat diurungkan.",
  "marketplace.skills.library.confirm": "Hapus skill",
  "marketplace.skills.library.removedFrom": { other: "Dihapus dari {count} agen" },
  "marketplace.skills.library.unused": "Tidak ada di agen mana pun",
  "marketplace.skills.library.selectAll": "Pilih semua",
  "marketplace.skills.library.deleteCount": { other: "Hapus {count}" },
  "marketplace.skills.library.select": "Pilih {name}",
  "marketplace.skills.library.toDelete": "Skill yang akan dihapus",
  "marketplace.skills.library.confirmManyTitle": { other: "Hapus {count} skill?" },
  "marketplace.skills.library.confirmManyDescription":
    "Tidak ada agen yang memiliki skill ini. Tindakan ini menghapusnya dari pustaka skill dan tidak dapat diurungkan.",
  "marketplace.skills.library.confirmMany": { other: "Hapus {count} skill" },
  "marketplace.notice.agentAdded": "{name} ditambahkan.",
  "marketplace.notice.agentUpdated": "{name} diperbarui.",
  "marketplace.notice.appConnected": "{name} terhubung.",
  "marketplace.notice.appDisconnected": "{name} terputus.",
  "marketplace.notice.serverRemoved": "{name} dihapus.",
  "marketplace.notice.skillInstalled": { other: "{name} diinstal di {count} agen." },
  "marketplace.notice.skillRemoved": { other: "{name} dihapus dari {count} agen." },
  "marketplace.error.skillPartial": "{name} tidak berubah di agen berikut: {agents}. {reason}",
  "marketplace.error.openLink": "Tidak dapat membuka tautan.",
  "marketplace.error.copyLink": "Tidak dapat menyalin tautan.",
  "marketplace.error.connectNoServer": "Pilih server lokal untuk menghubungkan aplikasi ini.",
  "marketplace.error.installNoServer": "Pilih server lokal untuk menginstal plugin.",
  "marketplace.error.installNoAgent": "Pilih agen untuk menginstal skill plugin ini.",
  "marketplace.error.installLocalOnHost":
    "Instal {name} di komputer yang menjalankan agen-agen ini: aplikasinya menjalankan server di komputer tersebut.",
  "marketplace.error.installOnHost":
    "Instal {name} di komputer yang menjalankan agen-agen ini: aplikasinya memerlukan proses masuk lewat browser.",
  "marketplace.error.appInvalid": "{name} tidak dapat ditambahkan: {reason}",
  "marketplace.error.appNotConnected": "Tidak dapat menghubungkan {name}: {reason}",
  "marketplace.error.uninstallNoServer": "Pilih server lokal untuk mencopot plugin.",
  "marketplace.error.uninstallPartial": "Sebagian dari {name} tidak dapat dihapus. {failures}",
  "marketplace.error.actionFailed": "Tidak dapat menyelesaikan tindakan marketplace. Coba lagi.",
  "marketplace.thisAgent": "agen ini",
} as const satisfies PartialTranslation<typeof source>;
