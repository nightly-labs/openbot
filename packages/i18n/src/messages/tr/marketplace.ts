import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/marketplace";

export const messages = {
  "marketplace.category.coding": "Yazılım geliştirme",
  "marketplace.category.design": "Tasarım ve görsel",
  "marketplace.category.dataAnalytics": "Veri ve analitik",
  "marketplace.category.documents": "Dokümanlar",
  "marketplace.category.productivity": "Üretkenlik",
  "marketplace.category.research": "Araştırmalar",
  "marketplace.category.automation": "Otomasyonlar",
  "marketplace.category.other": "Diğerleri",
  "marketplace.loadFailed": "Pazar yeri yüklenemedi.",
  "marketplace.loading.skills": "Beceriler getiriliyor",
  "marketplace.loading.agents": "Ajanlar getiriliyor",
  "marketplace.noMatch.skills": "Aramanıza uyan beceri bulunamadı.",
  "marketplace.noMatch.agents": "Aramanıza uyan ajan bulunamadı.",
  "marketplace.loadMore": "Devamını göster",
  "marketplace.version": "{version} sürümü",
  "marketplace.title": "Pazar yeri",
  "marketplace.kinds": "Pazar yeri içerik türleri",
  "marketplace.tab.agents": "Ajan listesi",
  "marketplace.tab.skills": "Beceri listesi",
  "marketplace.tab.dashboards": "Panolar",
  "marketplace.tab.themes": "Temalar",
  "marketplace.description.dashboards": "Bir ajanın panosuna sayfa ekleyin.",
  "marketplace.description.themes": "OpenBot renklerini değiştirin.",
  "marketplace.noMatch.dashboards": "Bu aramayla eşleşen pano yok.",
  "marketplace.noMatch.themes": "Bu aramayla eşleşen tema yok.",
  "marketplace.noMatch.showDashboards": { one: "{count} panoyu göster", other: "{count} panoyu göster" },
  "marketplace.noMatch.showThemes": { one: "{count} temayı göster", other: "{count} temayı göster" },
  "marketplace.empty.dashboards": "Pazar yerinde henüz pano yok.",
  "marketplace.empty.themes": "Pazar yerinde henüz tema yok.",
  "marketplace.community.title": "Topluluk",
  "marketplace.community.missing": "Bu öğe artık kullanılamıyor.",
  "marketplace.community.use": "Kullan",
  "marketplace.community.useNamed": "{name} temasını kullan",
  "marketplace.community.inUse": "Kullanımda",
  "marketplace.community.connect": "{name} ile bağlantı kurulsun mu?",
  "marketplace.community.connectNotice":
    "Ajanlar bu sunucuya veri gönderebilir ve sunucunun araçlarını kullanabilir. Yalnızca bu adrese güveniyorsanız bağlanın.",
  "marketplace.community.submissions": "Başvurularınız",
  "marketplace.community.signIn": "İncelemeye öğe göndermek için oturum açın.",
  "marketplace.community.refresh": "Başvuruları yenile",
  "marketplace.community.submit": "Gönder",
  "marketplace.community.submitTitle": "Pazar yerine gönder",
  "marketplace.community.submitNotice":
    "OpenBot içeriğinizi ve görünen adınızı inceler, onaydan sonra ikisini de yayımlar. Göndermeden önce gizli bilgileri ve özel verileri kaldırın.",
  "marketplace.community.submitReview": "İncelemeye gönder",
  "marketplace.community.edit": "Kaydı düzenle",
  "marketplace.community.newVersion": "Yeni sürüm",
  "marketplace.community.submitVersion": "Sürümü gönder",
  "marketplace.community.save": "Kaydet ve gönder",
  "marketplace.community.revise": "Değişiklik yap",
  "marketplace.community.type": "Tür",
  "marketplace.community.app": "Uygulama",
  "marketplace.community.name": "Ad",
  "marketplace.community.tagline": "Kısa açıklama",
  "marketplace.community.notes": "Değişiklikler",
  "marketplace.community.endpoint": "MCP sunucusu URL’si",
  "marketplace.community.urlHint":
    "Kimlik bilgisi, sorgu veya parça içermeyen, herkese açık bir HTTPS adresi kullanın.",
  "marketplace.community.markdown": "Pano Markdown metni",
  "marketplace.community.markdownHint":
    "Metin, istatistik ve grafik kullanın. HTML, resim ve eylem bağlantısı eklemeyin.",
  "marketplace.community.import": "Dosya seç",
  "marketplace.community.palette": "Kayıtlı tema seç",
  "marketplace.community.themeFile": "Tema dosyası seç (.json)",
  "marketplace.community.versionHint": "1.0.0 gibi bir sürüm girin.",
  "marketplace.community.review": "İnceleme durumu",
  "marketplace.community.submitted": "Gönderildi",
  "marketplace.community.inReview": "İncelemede",
  "marketplace.community.changesRequested": "Değişiklik istendi",
  "marketplace.community.listed": "Yayımlandı",
  "marketplace.community.live": "OpenBot değişikliği onaylayana kadar {version} sürümü kullanılabilir.",
  "marketplace.community.versions": "Sürümler",
  "marketplace.community.preview.agent": "Sürüm yöneticisi",
  "marketplace.community.preview.question": "Sürüm notları hazır. Şimdi göndereyim mi?",
  "marketplace.community.preview.reply": "Evet, ekibe gönder.",
  "marketplace.community.preview.sent": "Ekibe gönderildi.",

  "marketplace.description.apps": "Ajanlarınızın çalıştığı araçları ve hizmetleri bağlayın.",
  "marketplace.description.agents": "Kendi talimatları ve becerileri olan hazır ajanlar.",
  "marketplace.description.skills": "Bir ajana görev veya araç öğreten talimatlar.",
  "marketplace.plugins.missing": "Bu eklenti OpenBot kataloğunda bulunmuyor.",
  "marketplace.agents.loadingDetail": "Ajanın ayrıntıları getiriliyor…",
  "marketplace.agents.skills": "Becerileri",
  "marketplace.agents.routines": "Rutinleri",
  "marketplace.agents.routineInactive": "Etkin değil",

  "marketplace.agents.by": "{name} tarafından",
  "marketplace.agents.routineCount": { one: "{count} rutin", other: "{count} rutin" },
  "marketplace.agents.yours": "Ajanlarınız",
  "marketplace.agents.all": "Tüm ajanlar",
  "marketplace.agents.missing": "Bu ajan Pazaryerinde yok.",
  "marketplace.agents.trust.reviewed":
    "Başka bir OpenBot kullanıcısı tarafından yapıldı. OpenBot yayınlanmadan önce inceledi.",
  "marketplace.agents.trust.reviewedBeforeAdd":
    "Başka bir OpenBot kullanıcısı tarafından yapıldı. OpenBot yayınlanmadan önce inceledi. Eklendiğinde sizin adınıza işlem yapabilir.",
  "marketplace.agents.trust.pending": "OpenBot incelemeden önce yapan kişi tarafından paylaşıldı.",
  "marketplace.agents.trust.pendingBeforeAdd":
    "OpenBot incelemeden önce yapan kişi tarafından paylaşıldı. Eklendiğinde sizin adınıza işlem yapabilir.",
  "marketplace.agents.source.pending": "İnceleme bekliyor",
  "marketplace.skill.loading": "Beceri getiriliyor",
  "marketplace.try.readFailed": "OpenBot bu ajanın becerilerini okuyamadı. Yeniden deneyin.",
  "marketplace.try.enable": "Denemek için bu beceriyi ajan ayarlarında etkinleştirin.",
  "marketplace.try.repair": "Denemek için bu beceriyi ajan ayarlarında onarın.",
  "marketplace.try.update": "Bu sürümü denemek için beceriyi güncelleyin.",
  "marketplace.try.composerUnavailable": "Ajanın mesaj yazma alanı şu anda kullanılamıyor.",
  "marketplace.open": "{name} aç",
  "marketplace.tab.apps": "Uygulama listesi",
  "marketplace.crumbs.label": "Bulunduğunuz yer",
  "marketplace.search.label": "Pazar yerinde ara",
  "marketplace.search.placeholder": "Ara…",
  "marketplace.installs": {
    one: "{installs} kurulum",
    other: "{installs} kurulum",
  },
  "marketplace.filter.clear": "Filtreleri kaldır",
  "marketplace.noMatch.apps": "Aramanıza uyan uygulama bulunamadı.",
  "marketplace.noMatch.filters": "Filtrelerle eşleşen bir şey yok.",
  "marketplace.noMatch.showAgents": {
    one: "{count} ajanı listele",
    other: "{count} ajanı listele",
  },
  "marketplace.noMatch.showApps": {
    one: "{count} uygulamayı listele",
    other: "{count} uygulamayı listele",
  },
  "marketplace.noMatch.showSkills": {
    one: "{count} beceriyi listele",
    other: "{count} beceriyi listele",
  },
  "marketplace.empty.agents": "Pazar yerinde henüz ajan yok.",
  "marketplace.empty.apps": "Pazar yerinde henüz uygulama yok.",
  "marketplace.empty.skills": "Pazar yerinde henüz beceri yok.",
  "marketplace.properties.creator": "Yapımcı",
  "marketplace.properties.category": "Kategorisi",
  "marketplace.properties.version": "Sürümü",
  "marketplace.properties.updated": "Güncellenme",
  "marketplace.properties.installs": "Kurulumlar",
  "marketplace.agent.add": "Ekle",

  "marketplace.agent.addNamed": "Ekle: {name}",
  "marketplace.agent.addAgent": "Ajanı ekle",
  "marketplace.agent.added": "Eklenmiş",
  "marketplace.agent.updateAvailable": "Güncelleme var",
  "marketplace.agent.update": "Yenile",
  "marketplace.agent.openChat": "Sohbete git",
  "marketplace.app.connect": "Bağlantı kur",

  "marketplace.app.reconnect": "Yeniden bağlan",
  "marketplace.app.connectNamed": "{name} bağla",
  "marketplace.app.reconnectNamed": "{name} yeniden bağla",
  "marketplace.app.connected": "Bağlı",
  "marketplace.app.attention": "Dikkat gerekiyor",
  "marketplace.app.partialTitle": "{name} tamamlanmadı",
  "marketplace.app.partialDescription": "Bazı uygulamaları veya becerileri yüklü değil. Yeniden bağlan bunları yükler.",
  "marketplace.app.pausedTitle": "{name} kapalı",
  "marketplace.app.pausedDescription": "Ajanlar {name} araçlarını almıyor. Yeniden bağlan onu açar.",
  "marketplace.app.notConnected": "Bağlantı yok",
  "marketplace.app.paused": "Duraklatıldı",
  "marketplace.app.custom": "MCP sunucusu",
  "marketplace.app.githubTagline": "Depolar, issue'lar ve pull request'ler",
  "marketplace.app.onePasswordTagline": "Paylaştığınız oturum bilgileriyle sitelerde oturum açın",
  "marketplace.app.slackTagline": "Slack'te bahsetmeler ve doğrudan mesajlar",
  "marketplace.app.discordTagline": "Discord'da bahsetmeler ve doğrudan mesajlar",
  "marketplace.app.telegramTagline": "Telegram'da gruplar ve doğrudan sohbetler",
  "marketplace.app.whatsappTagline": "WhatsApp'ta kendi sohbetiniz ve izin verdiğiniz kişiler",
  "marketplace.app.bitwardenTagline": "Paylaşılan bir klasördeki oturum bilgileriyle sitelerde oturum açın",
  "marketplace.app.protonPassTagline": "Paylaşılan bir kasadaki oturum bilgileriyle sitelerde oturum açın",
  "marketplace.xApp.title": "X",
  "marketplace.xApp.tagline": "X'te bir gönderiyi @openbot_ ile yanıtlayın, işi bir ajan yapsın",
  "marketplace.xApp.description":
    "X, bu sunucuya yine X adlı bir ajan ekler. X'te herhangi bir gönderiyi yanıtlayın ve ne istediğinizi yazarak @openbot_ hesabını etiketleyin: özetleme, çeviri, yanıt taslağı, not kaydetme veya hatırlatıcı kurma. Chrome için OpenBot uzantısı gönderiyi okur ve X ajanına gönderir; X de yanıtınızı her zamanki gibi yayınlar. Yanıt, OpenBot'taki X sohbetinde bekler. X ajanı X'te asla gönderi paylaşmaz, beğenmez, takip etmez veya mesaj göndermez.",
  "marketplace.xApp.developer": "OpenBot",
  "marketplace.xApp.notSetUp": "Ayarlanmadı",
  "marketplace.xApp.setUp": "Ayarla",
  "marketplace.xApp.howTitle": "Nasıl çalışır",
  "marketplace.xApp.howReplyTitle": "X'te yanıtlayın.",
  "marketplace.xApp.howReply":
    "Herhangi bir gönderiyi yanıtlayın ve ne istediğinizi yazarak @openbot_ hesabını etiketleyin, örneğin “@openbot_ bunu özetle”.",
  "marketplace.xApp.howSendTitle": "Uzantı gönderir.",
  "marketplace.xApp.howSend":
    "Chrome için OpenBot, gönderiyi ve üstündeki gönderileri okur ve X ajanına gönderir. X, yanıtınızı her zamanki gibi yayınlar.",
  "marketplace.xApp.howWorkTitle": "İşi X yapar.",
  "marketplace.xApp.howWork": "Yanıt, OpenBot'taki X sohbetinde bekler. X'te OpenBot'tan hiçbir şey görünmez.",
  "marketplace.xApp.agentTitle": "Ajan",
  "marketplace.xApp.agentDescription": "X, X'ten gönderdiğiniz her gönderiyi kendi sohbetinde yanıtlar.",
  "marketplace.xApp.extensionTitle": "Chrome'da",
  "marketplace.xApp.extensionDescription": "X yalnızca Chrome için OpenBot uzantısıyla çalışır.",
  "marketplace.xApp.extensionName": "Chrome için OpenBot",
  "marketplace.xApp.extensionNote":
    "Yan panelini açın ve bu sunucuda oturum açın. Bir gönderiyi yalnızca @openbot_ ile yanıtladığınızda okur.",
  "marketplace.xApp.getExtension": "Uzantıyı edinin",
  "marketplace.xApp.stepExtension": "Uzantı",
  "marketplace.xApp.stepAgent": "Ajan",
  "marketplace.xApp.next": "İleri",
  "marketplace.xApp.extensionStepTitle": "OpenBot'u Chrome'a ekleyin",
  "marketplace.xApp.extensionStepDescription":
    "Uzantı, @openbot_ ile yanıtladığınızda X'teki gönderiyi okur ve bu sunucuya gönderir.",
  "marketplace.xApp.extensionStepStore": "Chrome Web Store'da OpenBot sayfasını açın",
  "marketplace.xApp.extensionStepAdd": "“Chrome'a ekle” düğmesini tıklayın",
  "marketplace.xApp.extensionStepSignIn": "OpenBot yan panelini açın ve bu sunucuda oturum açın",
  "marketplace.xApp.agentStepTitle": "X ajanını ekleyin",
  "marketplace.xApp.agentStepDescription": "X, X'ten gönderdiğiniz gönderileri alır. OpenBot onu bu sunucuya ekler.",
  "marketplace.xApp.agentDoesReceive": "X'te @openbot_ ile yanıtladığınız her gönderiyi alır",
  "marketplace.xApp.agentDoesWork": "Özetler, çevirir, yanıt taslakları yazar, not kaydeder ve hatırlatıcı kurar",
  "marketplace.xApp.agentDoesNoPost": "X'te asla paylaşım yapmaz: yanıt kendi sohbetinde bekler",
  "marketplace.xApp.addAgent": "Ajan ekle",
  "marketplace.xApp.doneTitle": "X hazır",
  "marketplace.xApp.doneDescription":
    "X'te bir gönderiyi yanıtlayın ve @openbot_ hesabını etiketleyin. Yanıt X sohbetinde bekler.",
  "marketplace.app.onePasswordCategory": "Oturum açma ve kimlik bilgisi yönetimi",
  "marketplace.app.yourApps": "Uygulamalarım",
  "marketplace.app.off": "Kapalı",
  "marketplace.app.addCustom": "Özel ekle",
  "marketplace.app.server": "Sunucu adı",
  "marketplace.app.command": "Komut satırı",
  "marketplace.app.address": "Bağlantı adresi",
  "marketplace.app.disconnect.title": "{name} bağlantısını kes",
  "marketplace.app.disconnect.description":
    "{name} uygulamasını ve becerilerini bu bilgisayardan kaldırır. Daha sonra yeniden bağlayabilirsiniz.",
  "marketplace.app.disconnect.action": "Bağlantıyı kes",
  "marketplace.app.remove.title": "Sunucuyu çıkar",
  "marketplace.app.remove.description":
    "Ajanlarınız bu sunucuyu bundan sonra kullanamaz. Sunucunun ayarları da silinir.",
  "marketplace.app.remove.action": "Çıkar",
  "marketplace.app.remove.confirmTitle": "{name} çıkarılsın mı?",
  "marketplace.app.remove.keep": "Vazgeç",
  "marketplace.app.replace.title": "{server} değiştirilsin mi?",
  "marketplace.app.replace.description":
    "{server} adlı bir sunucunuz zaten var, ancak bu {name} değil. {name} ile değiştirilsin mi? Adresi ve kayıtlı anahtarları silinir.",
  "marketplace.app.replace.action": "Değiştir",
  "marketplace.app.connection": "Bağlantı",
  "marketplace.app.access.use": "Kullanabilir",
  "marketplace.app.access.noAgents": "Ajan yok",
  "marketplace.app.access.agentsOf": "{name} kullanabilen ajanlar",
  "marketplace.app.access.chooseAgents": "{name}: {summary}. Ajanları seç",
  "marketplace.app.access.level": "{role} rolünün {name} erişimi",
  "marketplace.app.setup.account": "Tarayıcıda {name} hesabınızla oturum açın.",
  "marketplace.app.setup.key": "{name} hesabınızdan bir API anahtarı gerekir.",
  "marketplace.app.setup.keySaved": "{field}, {host} üzerinde kayıtlı.",
  "marketplace.app.account.removeDescription": "OpenBot bu hesabın oturum bilgilerini {host} üzerinde siler.",
  "marketplace.app.setup.desktop": "{name} masaüstü uygulamasında {address} adresinde çalışır.",
  "marketplace.app.setup.desktopConnected": "{address} adresine bağlı.",
  "marketplace.app.setup.open": "Oturum açma veya anahtar gerekmez.",
  "marketplace.app.blocked.update":
    "{host} uygulama bağlayamayan eski bir OpenBot sürümü çalıştırıyor. {host} üzerindeki OpenBot'u güncelleyin veya sahibinden güncellemesini isteyin.",
  "marketplace.app.blocked.member":
    "{host} üzerinde yalnızca bir sahip veya yönetici uygulama bağlayabilir. Onlardan {name} uygulamasını bağlamalarını ya da üyelerin uygulama bağlayabilmesi için {host} üzerindeki OpenBot'u güncellemelerini isteyin.",
  "marketplace.app.blocked.mac": "{name} yalnızca OpenBot çalıştıran bir Mac'te çalışır.",
  "marketplace.app.connectAgain": "Tekrar bağlan",
  "marketplace.app.automation.askOnInstall": "Yüklerken macOS'ten erişim iste",
  "marketplace.app.automation.title": "Apple uygulamalarına erişim",
  "marketplace.app.automation.description":
    "macOS her uygulama için bir istem gösterir. Kapalı bir uygulama kısa bir süre açılır, sonra kapanır.",
  "marketplace.app.automation.request": "Erişim iste",
  "marketplace.app.automation.allowed": "OpenBot artık tüm Apple uygulamalarını kontrol edebilir.",
  "marketplace.app.automation.refused":
    "macOS şu uygulamalara erişim vermedi: {apps}. Sistem Ayarları › Gizlilik ve Güvenlik › Otomasyon'da OpenBot'a izin verin.",
  "marketplace.app.automation.failed": "OpenBot, şu uygulamalar için macOS'e soramadı: {apps}. Tekrar deneyin.",
  "marketplace.app.automation.app.calendar": "Takvim",
  "marketplace.app.automation.app.contacts": "Kişiler",
  "marketplace.app.automation.app.mail": "Mail",
  "marketplace.app.automation.app.notes": "Notlar",
  "marketplace.app.automation.app.reminders": "Anımsatıcılar",
  "marketplace.app.automation.app.messages": "Mesajlar",
  "marketplace.app.automation.app.safari": "Safari",
  "marketplace.app.signInTitle": "{name} hesabında yeniden oturum açın",
  "marketplace.app.signInDescription":
    "{name}, kayıtlı oturum açma bilgisini reddetti. Yeniden oturum açana kadar ajanlarınız bunu kullanamaz.",

  "marketplace.plugin.aave.tagline": "Aave verileri ve işlemleri",
  "marketplace.plugin.aave.description":
    "Aave, kullanıcıların canlı Aave V3 ve V4 piyasalarını keşfetmesine, cüzdan pozisyonlarını ve DAO yönetişimini incelemesine, borç verme işlemlerini simüle etmesine ve emanetsiz işlemler hazırlamasına yardımcı olur. Her işlem imzasız olarak döndürülür: eklenti piyasaları okur ve çağrıyı yazar, cüzdan ise kullanıcıda kalır.",
  "marketplace.plugin.aave.app":
    "Canlı V3 ve V4 piyasaları, cüzdan pozisyonları, DAO yönetişimi ve hazırlanmış işlemler, tek bir MCP sunucusu üzerinden.",
  "marketplace.plugin.aave.prompt.stablecoinYield":
    "Şu anda Aave genelinde stablecoin'lerden en fazla nerede kazanabilirim?",
  "marketplace.plugin.aave.prompt.usdcRates":
    "Şu anda USDC için hangisi daha fazla ödüyor: Ethereum'da Aave V3 mü, V4 mü?",
  "marketplace.plugin.aave.prompt.healthFactor":
    "0x0a42b2f3a0d54157dbd7cc346335a4f1909fc02c adresinin sağlık faktörü nedir ve tasfiyeye ne kadar uzak?",
  "marketplace.plugin.t3Code.tagline": "T3 Code dizilerini başlatma ve izleme",
  "marketplace.plugin.t3Code.description":
    "Ajanlar projelerinizde T3 Code dizileri başlatır, bitmelerini bekler ve sonuçlarını okur. OpenBot'un ne yapabileceğine T3 Code karar verir: Read only, Supervised veya Full access.",
  "marketplace.plugin.t3Code.app": "Bir T3 Code ortamının dizileri, projeleri ve modelleri.",
  "marketplace.plugin.t3Code.prompt.launch": "Projemde başarısız testi düzelten bir T3 Code dizisi başlat.",
  "marketplace.plugin.t3Code.prompt.wait":
    "T3 Code dizilerimin bitmesini bekle ve hangilerinin yanıt beklediğini söyle.",
  "marketplace.plugin.t3Code.prompt.list": "Şu anda hangi T3 Code dizileri çalışıyor?",
  "marketplace.t3Code.steps": "Adımlar",
  "marketplace.t3Code.step.where": "Konum",
  "marketplace.t3Code.step.signIn": "Giriş",
  "marketplace.t3Code.step.agents": "Ajanlar",
  "marketplace.t3Code.where.title": "T3 Code nerede çalışıyor?",
  "marketplace.t3Code.where.description": "OpenBot o T3 Code'un MCP sunucusuna bağlanır.",
  "marketplace.t3Code.where.choice": "T3 Code'un çalıştığı yer",
  "marketplace.t3Code.where.here": "Bu bilgisayar",
  "marketplace.t3Code.where.server": "{name} sunucusu",
  "marketplace.t3Code.where.found": "Bulundu",
  "marketplace.t3Code.where.looking": "Aranıyor",
  "marketplace.t3Code.where.notRunning": "Çalışmıyor",
  "marketplace.t3Code.where.foundHint": "{address} · sürüm {version}",
  "marketplace.t3Code.where.notRunningHint": "Burada kullanmak için T3 Code'u bu bilgisayarda açın.",
  "marketplace.t3Code.where.notRunningServerHint": "Orada kullanmak için T3 Code'u {name} üzerinde başlatın.",
  "marketplace.t3Code.where.other": "Başka bir bilgisayar",
  "marketplace.t3Code.where.otherHint": "T3 Code › Settings › Sharing & access bölümündeki MCP URL'sini kullanın.",
  "marketplace.t3Code.where.address": "MCP URL'si",
  "marketplace.t3Code.where.invalid": "T3 Code'un gösterdiği MCP URL'sini yapıştırın.",
  "marketplace.t3Code.where.notSecure":
    "Oturum açmak için https adresi gerekir. T3 Code'da T3 Connect'i açın ve onun MCP URL'sini kullanın.",
  "marketplace.t3Code.agents.title": "T3 Code'u kullanacak ajanları seçin",
  "marketplace.t3Code.agents.description":
    "T3 Code araçlarını yalnızca bu ajanlar alır. Bunu daha sonra bu sayfada değiştirebilirsiniz.",
  "marketplace.t3Code.agents.label": "T3 Code'u kullanabilen ajanlar",
  "marketplace.plugin.canva.tagline": "Tasarımlar, varlıklar ve dışa aktarmalar",
  "marketplace.plugin.canva.description":
    "Canva, kullanıcıların sözcüklerle tasarım oluşturup düzenlemesine, kendi tasarım kitaplıklarında arama yapmasına, varlık yükleyip düzenlemesine, bir kanalın gerektirdiği biçimde dışa aktarmasına ve işin olduğu yere yorum bırakmasına olanak tanır. Her kullanıcı kendi Canva hesabında oturum açar ve ajan o hesabın yapabildiği her şeyi yapabilir.",
  "marketplace.plugin.canva.app":
    "Tasarım oluşturma ve düzenleme, kitaplık araması, varlık ve marka yönetimi, dışa aktarmalar ve yorumlar, tek bir MCP sunucusu üzerinden.",
  "marketplace.plugin.canva.prompt.recentDesign": "En son düzenlediğim Canva tasarımını göster.",
  "marketplace.plugin.canva.prompt.socialResize":
    "Lansman posterimi Instagram için yeniden boyutlandır ve ikisini de PNG olarak dışa aktar.",
  "marketplace.plugin.canva.prompt.deckFromNotes": "Bu sürüm notlarını altı slaytlık bir Canva sunumuna dönüştür.",
  "marketplace.plugin.linear.tagline": "Sorunlar ve proje önceliklendirme",
  "marketplace.plugin.linear.description":
    "Linear, ajanların oturum açmış hesabın ait olduğu çalışma alanında atanmış sorunları listelemesine, iş listesini önceliklendirmesine, durumları güncellemesine ve yeni sorun taslakları hazırlamasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Linear hesabında oturum açar.",
  "marketplace.plugin.linear.app":
    "Sorun arama, önceliklendirme, durum güncellemeleri ve sorun oluşturma, tarayıcıda oturum açmayla Linear'ın MCP sunucusu üzerinden.",
  "marketplace.plugin.linear.prompt.myWeek": "Bu hafta bana ne atandı?",
  "marketplace.plugin.linear.prompt.backlog":
    "İş listesini önceliklendir: ne eskidi, ne engellendi veya neyin sahibi yok?",
  "marketplace.plugin.linear.prompt.newIssue":
    "Eşitleme kuyruğundaki çökme için yeniden oluşturma adımlarıyla bir sorun kaydı aç.",
  "marketplace.plugin.notion.tagline": "Belgeler ve bilgi bankası",
  "marketplace.plugin.notion.description":
    "Notion, ajanların sayfaları okuyup yazmasına, çalışma alanında arama yapmasına ve toplantı notlarını ve şartnameleri ekibin zaten çalıştığı yerde tutmasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Notion hesabında oturum açar.",
  "marketplace.plugin.notion.app":
    "Sayfa arama, okuma, yazma ve çalışma alanında gezinme, tarayıcıda oturum açmayla Notion'ın MCP sunucusu üzerinden.",
  "marketplace.plugin.notion.prompt.findSpec": "Güncel lansman şartnamesini bul ve açık soruları özetle.",
  "marketplace.plugin.notion.prompt.meetingNotes":
    "Bu maddeleri ekip alanımda yapılandırılmış bir toplantı notuna dönüştür.",
  "marketplace.plugin.notion.prompt.updateDoc": "Katılım belgesini yeni sürüm kontrol listesiyle güncelle.",
  "marketplace.plugin.cobrain.tagline": "AI ajanlarınız için ortak bellek",
  "marketplace.plugin.cobrain.description":
    "Cobrain, bağladığınız her yapay zekânın okuyup yazabildiği bir Markdown belleğidir. Ajanlar çalışmadan önce bir müşterinin veya projenin bağlamını yükler, geçmiş notları ve kararları arar ve öğrendiklerini kaydeder; böylece bir sonraki konuşma, öncekinin bittiği yerden başlar. Her kullanıcı kendi Cobrain hesabında oturum açar.",
  "marketplace.plugin.cobrain.app":
    "Tek bir MCP sunucusu üzerinden Cobrain beyninizdeki notları okuma, arama ve yazma.",
  "marketplace.plugin.cobrain.prompt.startSession": "Başlamadan önce bu proje için Cobrain bağlamımı yükle.",
  "marketplace.plugin.cobrain.prompt.searchDecision":
    "Fiyatlandırma hakkında ne karar verdiğimizi Cobrain notlarımda ara.",
  "marketplace.plugin.cobrain.prompt.saveNote": "Bugün ne yaptığımızı ve neyin kaldığını Cobrain'e not olarak kaydet.",
  "marketplace.plugin.honcho.tagline": "Tüm yapay zekâ araçlarında hafızanız",
  "marketplace.plugin.honcho.description":
    "Plastic Labs'in Honcho'su, ajanlara sizinle ilgili, bağladığınız diğer yapay zekâ araçlarının da paylaşabileceği uzun süreli bir hafıza verir. Ajanlar öğrendiklerini kaydeder, Honcho da bunlar üzerinde akıl yürüterek tercihlerinizin, hedeflerinizin ve çalışma biçimlerinizin bir modelini oluşturur. Ajanlar başlamadan önce ona sorular sorar. OpenBot ajanlarının kendi hafızası da vardır; Honcho sizi diğer araçlara da izleyen hafızadır. Ajanların kaydettiği mesajlar Honcho hesabınıza gider.",
  "marketplace.plugin.honcho.app":
    "Tek bir MCP sunucusu üzerinden Honcho çalışma alanlarınızda uzun süreli hafızayı kaydedin ve sorgulayın.",
  "marketplace.plugin.honcho.prompt.recall":
    "Başlamadan önce Honcho'ya nasıl çalışmayı sevdiğim hakkında ne bildiğini sor.",
  "marketplace.plugin.honcho.prompt.save": "Bu konudaki kararları Honcho'ya kaydet.",
  "marketplace.plugin.honcho.prompt.preferences": "Honcho yazım tarzım hakkında ne diyor? Bu taslakta bunu kullan.",
  "marketplace.plugin.honcho.hint.apiKey": "app.honcho.dev adresinde bir anahtar oluşturun.",
  "marketplace.plugin.hindsight.tagline": "Zamanla öğrenen hafıza",
  "marketplace.plugin.hindsight.description":
    "Vectorize'ın Hindsight'ı, ajanlara Hindsight Cloud'da uzun süreli bir hafıza verir. Ajanlar olguları ve olayları saklar, onları anlam, zaman ve varlığa göre hatırlar ve zihinsel modeller oluşturmak için üzerlerinde düşünür. Anılar bankalarda tutulur ve ajanlar her proje ya da kişi için bir banka oluşturabilir. OpenBot ajanlarının kendi hafızası da vardır; Hindsight, bağladığınız diğer yapay zekâ araçlarının paylaşabileceği hafızadır. Ajanların sakladıkları Hindsight Cloud hesabınıza gider.",
  "marketplace.plugin.hindsight.app":
    "Tek bir MCP sunucusu üzerinden Hindsight Cloud bankalarınızdaki anıları saklayın, hatırlayın ve üzerinde düşünün.",
  "marketplace.plugin.hindsight.prompt.recall":
    "Başlamadan önce Hindsight'tan bu proje hakkında bildiklerimizi hatırla.",
  "marketplace.plugin.hindsight.prompt.retain": "Bu konudaki kararları ve açık soruları Hindsight'ta sakla.",
  "marketplace.plugin.hindsight.prompt.reflect":
    "Hindsight'taki anılarım üzerinde düşün: son bir aydaki çalışmamda hangi örüntüleri görüyorsun?",
  "marketplace.plugin.hindsight.hint.apiKey": "Hindsight Cloud'un Connect sayfasında bir anahtar oluşturun.",
  "marketplace.plugin.figma.tagline": "Tasarımlar ve prototipler",
  "marketplace.plugin.figma.description":
    "Figma, ajanların tasarım dosyalarını okumasına, bileşenleri, stilleri ve değişkenleri incelemesine ve üretim şartnamelerini mühendislere teslim etmesine olanak tanır. Bu bilgisayardaki Figma masaüstü uygulamasındaki MCP sunucusuna bağlanır. Sunucu yalnızca tasarımları okuyabilir; yazma desteği üzerinde çalışılıyor.",
  "marketplace.plugin.figma.app":
    "Tasarım bağlamı, meta veriler, değişkenler ve ekran görüntüleri, Figma masaüstü uygulamasındaki MCP sunucusu üzerinden. Şimdilik salt okunur.",
  "marketplace.plugin.figma.prompt.handoff": "Ödeme dosyasını teslim et: ekranları, bileşenleri ve stilleri listele.",
  "marketplace.plugin.figma.prompt.audit": "Bu dosyayı tutarsız boşluk ve renk kullanımı açısından denetle.",
  "marketplace.plugin.figma.prompt.assets": "Pazarlama simgelerini uygulama paketi için 2x boyutunda dışa aktar.",
  "marketplace.plugin.paper.tagline": "HTML ve CSS üzerine kurulu tasarım tuvali",
  "marketplace.plugin.paper.description":
    "Paper, ajanların Paper Desktop'ta açık olan tasarım dosyasını okuyup yazmasına olanak tanır: çizim yüzeylerini, seçimleri, hesaplanan stilleri, JSX'i ve token'ları inceler; çerçeveler, metinler ve stiller oluşturur veya değiştirir. Başlamadan önce Paper Desktop'u yükleyin, bir kez açın ve bir dosya açın. OpenBot, Paper Desktop'un yüklediği Paper CLI'yi başlatır. Paper anahtar gerektirmez. Yazma araçları açık dosyayı değiştirir, bu yüzden her yazmayı onaylamadan önce inceleyin.",
  "marketplace.plugin.paper.app":
    "Açık Paper Desktop dosyasını, Paper CLI'nin aktardığı yerel MCP sunucusu üzerinden okur ve yazar. Bir dosyası açık Paper Desktop gerektirir.",
  "marketplace.plugin.paper.prompt.implement":
    "Seçili Paper çerçevesini bu kod tabanında, kod kurallarımıza uygun olarak uygula.",
  "marketplace.plugin.paper.prompt.codeToDesign":
    "Bu depodaki stilleri kullan ve Paper'da bir ayarlar sayfası tasarla.",
  "marketplace.plugin.paper.prompt.tokens":
    "Açık Paper dosyasındaki tasarım token'larını listele ve temamızla karşılaştır.",
  "marketplace.plugin.higgsfield.tagline": "Yapay zekâ ile görsel, video ve ses",
  "marketplace.plugin.higgsfield.description":
    "Higgsfield, ajanların Seedance, Kling, Veo ve MiniMax Hailuo gibi Higgsfield modelleriyle görsel, video, karakter ve ses üretmesini, kredi bakiyesini kontrol etmesini ve Asset Library'ye göz atmasını sağlar. Sonuçlar kullanıcının Higgsfield Assets alanına kaydedilir. Her kullanıcı tarayıcıda kendi Higgsfield hesabına giriş yapar. Her üretim, sınırsız planda da o hesabın kredilerini standart ücretle kullanır.",
  "marketplace.plugin.higgsfield.app":
    "Higgsfield MCP sunucusu üzerinden, tarayıcıda girişle görsel, video ve ses üretimi, karakterler, krediler ve varlıklar.",
  "marketplace.plugin.higgsfield.prompt.credits": "Kaç Higgsfield kredim var?",
  "marketplace.plugin.higgsfield.prompt.productShot":
    "Higgsfield ile ahşap masa üzerinde seramik bir kupanın ürün fotoğrafını yap.",
  "marketplace.plugin.higgsfield.prompt.clip": "Higgsfield ile gün batımında dalgaların 5 saniyelik bir videosunu yap.",
  "marketplace.plugin.sunra.tagline": "Yapay zekâ ile görsel, video, ses ve 3D",
  "marketplace.plugin.sunra.description":
    "Sunra, ajanların GPT Image, Nano Banana, Seedream, FLUX, Seedance, Kling ve Veo gibi modellerle görsel, video, ses ve 3D model üretmesini, kredi bakiyesini kontrol etmesini ve sonuçları almasını sağlar. Sonuçlar kullanıcının Sunra hesabındaki bir projeye kaydedilir. Her kullanıcı tarayıcıda kendi Sunra hesabına giriş yapar. Sunra her üretimin maliyetini önce bildirir ve o hesabın kredilerini yalnızca onaydan sonra harcar.",
  "marketplace.plugin.sunra.app":
    "Sunra MCP sunucusu üzerinden, tarayıcıda girişle görsel, video, ses ve 3D üretimi, krediler ve sonuçlar.",
  "marketplace.plugin.sunra.prompt.balance": "Kaç Sunra kredim var?",
  "marketplace.plugin.sunra.prompt.poster": "Sunra ile yağmurda bir gece pazarının dikey formatta posterini yap.",
  "marketplace.plugin.sunra.prompt.clip":
    "Sunra ile nehirdeki kâğıt bir teknenin 5 saniyelik videosunu yap. Önce maliyetini söyle.",
  "marketplace.plugin.elevenlabs.tagline": "Konuşma, sesler ve sesli ajanlar",
  "marketplace.plugin.elevenlabs.description":
    "ElevenLabs, ajanların metni konuşmaya çevirmesini, seslerle çalışmasını ve ElevenLabs sesli ajanlarını ve konuşmalarını oluşturmasını, test etmesini ve incelemesini sağlar. Üretilen ses kısa ömürlü bir indirme bağlantısı olarak gelir. Her kullanıcı tarayıcıda kendi ElevenLabs hesabına giriş yapar ve her üretim o hesabın kredilerini kullanır.",
  "marketplace.plugin.elevenlabs.app":
    "Metinden konuşmaya, sesler ve sesli ajan yönetimi, tarayıcıda giriş ile ElevenLabs'in MCP sunucusu üzerinden.",
  "marketplace.plugin.elevenlabs.prompt.speech": "Bu paragrafı sakin bir ElevenLabs sesiyle oku ve sesi bana ver.",
  "marketplace.plugin.elevenlabs.prompt.agents": "ElevenLabs sesli ajanlarımı ve her birinin kullandığı sesi listele.",
  "marketplace.plugin.elevenlabs.prompt.conversations": "Destek sesli ajanımın son on konuşmasını özetle.",
  "marketplace.plugin.appleApps.tagline": "Mac'inizde Mail, Takvim ve daha fazlası",
  "marketplace.plugin.appleApps.description":
    "Apple apps, ajanların bu Mac'te Mail, Takvim, Kişiler, Anımsatıcılar, Notlar, Mesajlar ve Safari'yi kullanmasını sağlar. Yalnızca macOS'te çalışır. OpenBot, Apple veya OpenBot tarafından yapılmamış bir topluluk sunucusu olan mcp-icloud'u başlatır. Sunucu uygulamaları bu bilgisayarda AppleScript ile kontrol eder ve hesap ya da anahtar gerektirmez. Yükleme sırasında OpenBot, macOS'ten bu uygulamaların tümüne tek seferde erişim isteyebilir; her uygulama için bir istem gösterilir. İstemezseniz, bir ajan bir uygulamayı ilk kez kullandığında macOS sorar. Bunu daha sonra değiştirmek için Sistem Ayarları › Gizlilik ve Güvenlik › Otomasyon'u açın. Ajanlar e-posta ve iMessage gönderebilir, etkinlikleri, kişileri ve anımsatıcıları değiştirebilir veya silebilir; bu yüzden her yazma işlemini onaylamadan önce gözden geçirin. Araçların okuduğu içerik, örneğin e-posta metni, ajanın model sağlayıcısına gider.",
  "marketplace.plugin.appleApps.app":
    "Yerel mcp-icloud sunucusu üzerinden Mail, Takvim, Kişiler, Anımsatıcılar, Notlar, Mesajlar ve Safari. macOS ve Otomasyon izni gerekir.",
  "marketplace.plugin.appleApps.prompt.unread": "Apple Mail'deki bugünkü okunmamış e-postalarımı özetle.",
  "marketplace.plugin.appleApps.prompt.today": "Bugün ve yarın Apple Takvim'imde neler var?",
  "marketplace.plugin.appleApps.prompt.schedule":
    "Proje toplantısıyla ilgili en son e-postayı bul ve toplantıyı takvimime ekle.",
  "marketplace.plugin.sentry.tagline": "Hatalar ve çökme önceliklendirme",
  "marketplace.plugin.sentry.description":
    "Sentry, ajanların son hataları aramasına, yığın izlerini ve etkilenen sürümleri incelemesine ve bir dağıtımdan sonra neyin bozulduğunu özetlemesine olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Sentry hesabında oturum açar.",
  "marketplace.plugin.sentry.app":
    "Hata arama, sorun inceleme ve sürüm sağlığı, tarayıcıda oturum açmayla Sentry'nin MCP sunucusu üzerinden.",
  "marketplace.plugin.sentry.prompt.newErrors": "Dünkü dağıtımdan bu yana hangi yeni hatalar çıktı?",
  "marketplace.plugin.sentry.prompt.topCrash": "Mobil projedeki en sık çökmeyi ve olası nedenini açıkla.",
  "marketplace.plugin.sentry.prompt.releaseHealth": "Güncel sürüm bir öncekine göre ne kadar sağlıklı?",
  "marketplace.plugin.gitlab.tagline": "Sorunlar, birleştirme istekleri ve işlem hatları",
  "marketplace.plugin.gitlab.description":
    "GitLab, ajanların GitLab.com'da projeleri aramasına, sorunları okuyup oluşturmasına, birleştirme isteklerini incelemesine ve güncellemesine, depo dosyalarını ve commit'leri okumasına, CI işlem hatlarını ve işlerini kontrol etmesine olanak tanır. Her kullanıcı tarayıcı üzerinden kendi GitLab hesabında oturum açar. Ajanlar kullanıcıyla aynı izinlere sahiptir: commit gönderebilir, sorunları ve birleştirme isteklerini değiştirebilir ve bunları birleştirebilir. Kendi sunucunuzdaki GitLab için MCP sunucuları ayarlarında GitLab adresinizin sonuna /api/v4/mcp eklenmiş bir sunucu ekleyin ve orada oturum açın.",
  "marketplace.plugin.gitlab.app":
    "Projeler, sorunlar, birleştirme istekleri, depolar ve CI işlem hatları, tarayıcıda oturum açmayla GitLab'in MCP sunucusu üzerinden.",
  "marketplace.plugin.gitlab.prompt.reviewQueue": "Hangi birleştirme istekleri incelememi bekliyor?",
  "marketplace.plugin.gitlab.prompt.failedPipeline": "Varsayılan daldaki son işlem hattı neden başarısız oldu?",
  "marketplace.plugin.gitlab.prompt.newIssue":
    "Eşitleme kuyruğundaki çökme için yeniden oluşturma adımlarıyla bir sorun kaydı aç.",
  "marketplace.plugin.vercel.tagline": "Dağıtımlar, derleme günlükleri ve projeler",
  "marketplace.plugin.vercel.description":
    "Vercel, ajanların projeleri ve son dağıtımları listelemesine, derleme ve çalışma zamanı günlüklerini okumasına ve bir derlemenin neden başarısız olduğunu bulmasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Vercel hesabında oturum açar ve ajanların kullanabileceği ekipleri seçer. Bu ekiplerde ajanlar, kullanıcının hesabıyla aynı yetkilere sahiptir. Ortam değişkenlerini, alan adlarını, DNS kayıtlarını ve dağıtımları da değiştirebilir, alan adı da satın alabilirler.",
  "marketplace.plugin.vercel.app":
    "Projeler, dağıtımlar, derleme ve çalışma zamanı günlükleri, tarayıcıda oturum açmayla Vercel'in MCP sunucusu üzerinden.",
  "marketplace.plugin.vercel.prompt.failedBuild": "Son üretim dağıtımı neden başarısız oldu?",
  "marketplace.plugin.vercel.prompt.recentDeployments": "Bugünkü dağıtımları ve durumlarını listele.",
  "marketplace.plugin.vercel.prompt.runtimeErrors": "Son bir saatte hangi rotalarda çalışma zamanı hatası oluştu?",
  "marketplace.plugin.cloudflare.tagline": "Workers, DNS, depolama ve kayıtlar",
  "marketplace.plugin.cloudflare.description":
    "Cloudflare, ajanların Cloudflare API'si üzerinden Workers, DNS kayıtları, R2, D1 ve KV kaynaklarını listelemesini ve yönetmesini, Workers günlüklerini sorgulamasını ve Cloudflare belgelerinde arama yapmasını sağlar. Her kullanıcı kendi Cloudflare hesabında tarayıcı üzerinden oturum açar. Cloudflare'ın izin sayfasında Salt okunur seçeneğini seçin: varsayılan seçenek olan Minimal, ajanların Workers'ı, günlükleri veya DNS kayıtlarını görmesine izin vermez. Yazma izinleriyle ajanlar Workers dağıtabilir ve silebilir, DNS kayıtlarını ve hesabın diğer ayarlarını değiştirebilir.",
  "marketplace.plugin.cloudflare.app":
    "Cloudflare'ın API MCP sunucusu üzerinden tarayıcıyla oturum açılan Workers, DNS, depolama ve günlükler.",
  "marketplace.plugin.cloudflare.prompt.workers": "Cloudflare hesabımda hangi Workers dağıtılmış durumda?",
  "marketplace.plugin.cloudflare.prompt.errors": "Son bir saat içinde hangi Cloudflare Workers hata verdi?",
  "marketplace.plugin.cloudflare.prompt.dns": "Cloudflare hesabımdaki tüm bölgelerin DNS kayıtlarını sırala.",
  "marketplace.plugin.supabase.tagline": "Veritabanları, günlükler ve edge function'lar",
  "marketplace.plugin.supabase.description":
    "Supabase, ajanların projeleri listelemesini, SQL çalıştırmasını, tablo şemalarını ve günlükleri okumasını, advisors güvenlik ve performans önerilerini incelemesini, edge function'ları ve dalları yönetmesini ve Supabase belgelerinde arama yapmasını sağlar. Her kullanıcı tarayıcıdan kendi Supabase hesabına giriş yapar ve bir kuruluş seçer. Ajanlar tam erişim alır: verileri değiştiren veya silen SQL çalıştırabilir, migration uygulayabilir, edge function dağıtabilir ve proje oluşturup duraklatabilir.",
  "marketplace.plugin.supabase.app":
    "Veritabanları, günlükler ve edge function'lar; tarayıcıda giriş yapılan Supabase MCP sunucusu üzerinden.",
  "marketplace.plugin.supabase.prompt.projects": "Supabase kuruluşumda hangi projeler var?",
  "marketplace.plugin.supabase.prompt.tables": "Supabase veritabanımın tablolarını ve sütunlarını listele.",
  "marketplace.plugin.supabase.prompt.errors": "Supabase projem son bir saatte hangi hataları kaydetti?",
  "marketplace.plugin.context7.tagline": "Güncel kitaplık belgeleri",
  "marketplace.plugin.context7.description":
    "Context7, kitaplıklar ve çerçeveler için güncel belgeleri ve API başvurularını getirir; böylece yanıtlar projenin gerçekten çalıştırdığı sürümü kullanır. Hesap veya anahtar gerektirmez.",
  "marketplace.plugin.context7.app":
    "Güncel kitaplık belgelerinde arama, oturum açmadan Context7 MCP sunucusu üzerinden.",
  "marketplace.plugin.context7.prompt.apiCheck": "Bu çerçevede sanallaştırılmış listeler için güncel API nedir?",
  "marketplace.plugin.context7.prompt.migrate": "Bu yönlendiricinin v2 ve v3 sürümleri arasında ne değişti?",
  "marketplace.plugin.context7.prompt.example": "Kimliği doğrulanmış dosya yüklemeleri için güncel bir örnek göster.",
  "marketplace.plugin.stripe.tagline": "Ödemeler ve faturalandırma incelemesi",
  "marketplace.plugin.stripe.description":
    "Stripe, ajanların oturum açmış kullanıcının erişebildiği hesapta ödemeleri, müşterileri ve faturaları aramasına ve ödeme bağlantısı taslakları hazırlamasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Stripe hesabında oturum açar.",
  "marketplace.plugin.stripe.app":
    "Ödeme, müşteri ve fatura arama, tarayıcıda oturum açmayla Stripe'ın MCP sunucusu üzerinden.",
  "marketplace.plugin.stripe.prompt.payment": "Bu ödemeyi bul ve neden başarısız olduğunu açıkla.",
  "marketplace.plugin.stripe.prompt.customer": "Bu müşterinin faturalarını ve ödenmemiş bakiyesini özetle.",
  "marketplace.plugin.stripe.prompt.link": "Pro planı için aylık 49 tutarında bir ödeme bağlantısı taslağı hazırla.",
  "marketplace.plugin.revenuecat.tagline": "Abonelikler, ürünler ve paywall'lar",
  "marketplace.plugin.revenuecat.description":
    "RevenueCat, ajanların uygulama içi aboneliklerinizin ayarlarını okumasını ve değiştirmesini sağlar: uygulamalar, ürünler, entitlement'lar, offering'ler, paketler, paywall'lar ve deneyler. Ajanlar müşterileri ve satın alımlarını da arayabilir, grafikleri ve metrikleri okuyabilir. Gizli bir RevenueCat API anahtarı tek bir Authorization başlığına girer. Anahtar bir projeye erişir. Salt okunur bir anahtarla ajanlar yalnızca okuyabilir. Yazma anahtarıyla ajanlar ürünleri App Store incelemesine gönderebilir, müşterilere entitlement verebilir ve paketleri, hedefleme kurallarını ve webhook'ları silebilir.",
  "marketplace.plugin.revenuecat.app":
    "Gizli bir API anahtarıyla RevenueCat'in MCP sunucusu üzerinden ürünler, entitlement'lar, offering'ler, paywall'lar ve metrikler.",
  "marketplace.plugin.revenuecat.prompt.offerings": "RevenueCat projemde hangi offering'ler ve paketler var?",
  "marketplace.plugin.revenuecat.prompt.revenue": "Bu ay RevenueCat gelirim ve aktif aboneliklerim nasıl değişti?",
  "marketplace.plugin.revenuecat.prompt.customer":
    "Bu RevenueCat müşterisinin hangi entitlement'ları var ve ne zaman sona eriyorlar?",
  "marketplace.plugin.revenuecat.hint.apiKey":
    "RevenueCat panelinde projenizin API keys sayfasını açın ve gizli bir API anahtarı oluşturun. Verileri görmek için salt okunur bir anahtar yeterlidir.",
  "marketplace.plugin.posthog.tagline": "Ürün analitiği ve bayraklar",
  "marketplace.plugin.posthog.description":
    "PostHog, ajanların olayları ve hunileri sorgulamasına, özellik bayraklarını incelemesine ve bir sürümden sonra neyin değiştiğini özetlemesine olanak tanır. Proje ayarlarındaki kişisel API anahtarı tek bir Authorization başlığına girer.",
  "marketplace.plugin.posthog.app":
    "Olay, huni ve özellik bayrağı erişimi, kişisel API anahtarıyla PostHog'un MCP sunucusu üzerinden.",
  "marketplace.plugin.posthog.prompt.funnel": "Son 14 günde kayıt hunisi nasıl görünüyor?",
  "marketplace.plugin.posthog.prompt.flag": "Bu kullanıcı için hangi özellik bayrakları etkin?",
  "marketplace.plugin.posthog.prompt.release": "Geçen haftaki sürümden sonra etkinleştirme değişti mi?",
  "marketplace.plugin.airtable.tagline": "Tabanlar ve kayıtlar",
  "marketplace.plugin.airtable.description":
    "Airtable, ajanların tabanları listelemesine, kayıtları okuyup güncellemesine ve tablo içeriklerini özetlemesine olanak tanır. Hesap sayfasındaki API anahtarı yerel sunucuya tek bir ortam değişkeni olarak aktarılır.",
  "marketplace.plugin.airtable.app":
    "Taban listeleme ve kayıt erişimi, Airtable API anahtarıyla yerel bir MCP sunucusu üzerinden.",
  "marketplace.plugin.airtable.prompt.bases": "Hangi tabanlara erişimim var?",
  "marketplace.plugin.airtable.prompt.records": "Lansman takip tablosunu özetle.",
  "marketplace.plugin.airtable.prompt.update":
    "Yol haritası tabanında yayımlanan özellikleri tamamlandı olarak işaretle.",
  "marketplace.plugin.firecrawl.tagline": "Web'den veri çıkarma ve arama",
  "marketplace.plugin.firecrawl.description":
    "Firecrawl, ajanların tek bir API üzerinden sayfaları kazımasına, yapılandırılmış veri çıkarmasına ve web'de arama yapmasına olanak tanır. Firecrawl panosundaki API anahtarı yerel sunucuya tek bir ortam değişkeni olarak aktarılır.",
  "marketplace.plugin.firecrawl.app":
    "Sayfa kazıma, veri çıkarma ve web araması, Firecrawl API anahtarıyla yerel bir MCP sunucusu üzerinden.",
  "marketplace.plugin.firecrawl.prompt.scrape": "Bu sayfadaki fiyat tablosunu yapılandırılmış veri olarak çıkar.",
  "marketplace.plugin.firecrawl.prompt.research": "Rakiplerin fiyatlarını araştır ve her kaynak sayfayı belirt.",
  "marketplace.plugin.firecrawl.prompt.monitor": "Bu ay değişiklik günlüğü sayfamızda ne değişti?",
  "marketplace.plugin.braveSearch.tagline": "Gizlilik odaklı web araması",
  "marketplace.plugin.braveSearch.description":
    "Brave Search, ajanların izleme olmadan web'de ve yerel sonuçlarda arama yapmasına olanak tanır. Brave Search API panosundaki API anahtarı yerel sunucuya tek bir ortam değişkeni olarak aktarılır.",
  "marketplace.plugin.braveSearch.app": "Web ve yerel arama, Brave API anahtarıyla yerel bir MCP sunucusu üzerinden.",
  "marketplace.plugin.braveSearch.prompt.search": "İncelemeciler bu çerçeve sürümü hakkında ne diyor?",
  "marketplace.plugin.braveSearch.prompt.news": "Bu ürün alanı için bugünkü duyuruları bul.",
  "marketplace.plugin.braveSearch.prompt.compare": "Bu iki tedarikçiyi kaynak göstererek karşılaştır.",
  "marketplace.plugin.obsidian.tagline": "Kasandaki notlar",
  "marketplace.plugin.obsidian.description":
    "Obsidian, ajanların kasandaki notları aramasını, okumasını ve yazmasını sağlar; böylece kasa onların hafızası olabilir. Yerel sunucu, bu bilgisayardaki Obsidian uygulamasında bulunan Local REST API eklentisine bağlanır. Eklentinin API anahtarı yerel sunucuya tek bir ortam değişkeni olarak aktarılır. Ajanlar kullanırken Obsidian'ı açık tut.",
  "marketplace.plugin.obsidian.app":
    "Local REST API eklentisinin anahtarıyla yerel bir MCP sunucusu üzerinden not arama, okuma ve düzenleme.",
  "marketplace.plugin.obsidian.prompt.recall": "Notlarım bu projedeki kararlar hakkında ne diyor?",
  "marketplace.plugin.obsidian.prompt.save": "Bu kararı kasamda yeni bir not olarak kaydet.",
  "marketplace.plugin.obsidian.prompt.log": "Bugünkü çalışmanın özetini İş günlüğü notuma ekle.",
  "marketplace.plugin.obsidian.hint.apiKey":
    "Obsidian'da Settings > Local REST API bölümünü aç ve API anahtarını kopyala.",
  "marketplace.plugin.resend.tagline": "İşlemsel e-posta",
  "marketplace.plugin.resend.description":
    "Resend, ajanların tek bir API üzerinden işlemsel e-posta göndermesine ve teslimatı kontrol etmesine olanak tanır. Resend panosundaki API anahtarı yerel sunucuya tek bir ortam değişkeni olarak aktarılır.",
  "marketplace.plugin.resend.app":
    "E-posta gönderme ve teslimat kontrolleri, Resend API anahtarıyla yerel bir MCP sunucusu üzerinden.",
  "marketplace.plugin.resend.prompt.send": "Lansman duyurusu taslağını beta listesine gönder.",
  "marketplace.plugin.resend.prompt.status": "Fatura e-postası müşteriye ulaştı mı?",
  "marketplace.plugin.resend.prompt.template": "Yeni akış için bir parola sıfırlama e-postası taslağı hazırla.",
  "marketplace.plugin.omnisend.tagline": "E-posta ve SMS pazarlaması",
  "marketplace.plugin.omnisend.description":
    "Omnisend, ajanların kampanya ve form raporlarını okumasını, kişileri ve segmentleri bulmasını, kampanyalar, otomasyonlar, e-posta şablonları, formlar ve ürünler oluşturup düzenlemesini sağlar. Her kullanıcı kendi Omnisend hesabından aldığı bir API anahtarıyla bağlanır. Ajanlar anahtarın izin verdiği her şeyi yapabilir; buna kampanya göndermek ve veri silmek de dahil olabilir.",
  "marketplace.plugin.omnisend.app":
    "Kampanyalar, otomasyonlar, kişiler, segmentler, formlar ve raporlar; API anahtarı ile Omnisend'in MCP sunucusu üzerinden.",
  "marketplace.plugin.omnisend.prompt.lastCampaign":
    "Geçen haftanın kampanyaları bir önceki haftaya göre nasıl performans gösterdi?",
  "marketplace.plugin.omnisend.prompt.segment": "VIP segmentinde kaç kişi var ve bu ay nasıl değişti?",
  "marketplace.plugin.omnisend.prompt.draftCampaign": "Yeni koleksiyon için bir kampanya taslağı hazırla ama gönderme.",
  "marketplace.plugin.postiz.tagline": "Sosyal medya planlama",
  "marketplace.plugin.omnisend.hint.apiKey":
    "Omnisend'de Store settings > API keys bölümünü açın ve bir anahtar oluşturun.",
  "marketplace.plugin.postiz.description":
    "Postiz, ajanların sosyal medya kanallarınızı listelemesini ve X, LinkedIn, Instagram ve TikTok gibi 30'dan fazla ağda gönderi taslağı hazırlamasını, planlamasını ve yayımlamasını sağlar. Ajanlar ayrıca medya yükleyebilir ve yapay zekâ ile görsel ve video oluşturabilir. Postiz hesabınıza tarayıcıdan giriş yapın veya Postiz'deki Settings › Developers bölümünden API anahtarını yapıştırın. Tüm Postiz bulut planları API erişimi içerir. Ajanlar bir gönderiyi hemen yayımlayabilir, bu yüzden her gönderiyi onaylamadan önce inceleyin.",
  "marketplace.plugin.postiz.app":
    "Kanallar, taslaklar, planlanmış gönderiler ve medya; tarayıcıdan giriş veya API anahtarıyla Postiz'in MCP sunucusu üzerinden.",
  "marketplace.plugin.postiz.prompt.channels": "Postiz'e hangi sosyal medya kanalları bağlı?",
  "marketplace.plugin.postiz.prompt.week": "Gelecek hafta için hangi gönderiler planlandı?",
  "marketplace.plugin.postiz.prompt.draft":
    "Yeni sürümümüz hakkında bir LinkedIn gönderisi taslağı hazırla, ama planlama.",
  "marketplace.plugin.trypost.tagline": "Sosyal medya zamanlaması",
  "marketplace.plugin.trypost.description":
    "TryPost, ajanların bağlı kanallarınızı listelemesini; X, LinkedIn, Instagram, Facebook, TikTok, YouTube, Threads, Bluesky, Mastodon, Pinterest ve daha fazlasında gönderi taslağı hazırlamasını, zamanlamasını, kuyruğa almasını ve yayımlamasını sağlar. Ajanlar ayrıca analitikleri okuyabilir, fikirleri ve onayları yönetebilir, paylaşım saatlerini ayarlayabilir. TryPost hesabınızda tarayıcı üzerinden oturum açın ve bir çalışma alanı seçin. Ajanlar bir gönderiyi hemen yayımlayabilir; bu yüzden her gönderiyi onaylamadan önce inceleyin.",
  "marketplace.plugin.trypost.app":
    "TryPost'un MCP sunucusu üzerinden tarayıcıyla oturum açılan kanallar, gönderiler, kuyruk, fikirler ve analitikler.",
  "marketplace.plugin.trypost.prompt.week": "Bu hafta için hangi gönderiler zamanlandı?",
  "marketplace.plugin.trypost.prompt.draft":
    "Yeni sürümümüz hakkında bir LinkedIn gönderisi taslağı hazırla ama zamanlama.",
  "marketplace.plugin.trypost.prompt.analytics": "Geçen ayki gönderilerimden hangisi en çok etkileşim aldı?",
  "marketplace.plugin.composio.tagline": "Gmail, Slack, GitHub ve 1.000'den fazla uygulama",
  "marketplace.plugin.composio.description":
    "Composio, ajanlarınızı tek bir MCP sunucusu üzerinden Gmail, Slack, GitHub ve 1.000'den fazla başka uygulamaya bağlar. Composio hesabınızla oturum açın. Bir ajanın bir uygulamaya ihtiyacı olduğunda, o uygulamayı bağlamanızı ister.",
  "marketplace.plugin.composio.app":
    "Composio hesabınızda bağladığınız uygulamalar. Bir ajan, ihtiyaç duyduğunda bir uygulamayı bağlamanızı ister.",
  "marketplace.plugin.composio.prompt.inbox":
    "Okunmamış e-postalarımı özetle ve acil olanlara yanıt taslakları hazırla.",
  "marketplace.plugin.composio.prompt.handoff": "Bu çekme isteğinin özetini ekip kanalımıza gönder.",
  "marketplace.plugin.composio.prompt.apps": "Composio üzerinden hangi uygulamaları ve eylemleri kullanabilirsin?",
  "marketplace.plugin.composio.hint.apiKey":
    "ck_ ile başlayan Composio Connect anahtarını kullanın. Composio hesabınızda, Settings > Sessions & API Key altında bulabilirsiniz. ak_ ile başlayan bir proje anahtarı burada çalışmaz, çünkü kendi oturum adresine ihtiyaç duyar.",
  "marketplace.plugin.neon.tagline": "Postgres projeleri, dalları ve geçişleri",
  "marketplace.plugin.neon.description":
    "Neon, ajanların projeleri ve dalları listelemesine, SQL çalıştırmasına, tablo şemalarını okumasına, şema değişikliklerini geçici bir dalda test etmesine, yavaş sorguları bulmasına ve Neon belgelerinde arama yapmasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Neon hesabında oturum açar ve yetki verirken salt okunur erişimi seçebilir. Tam erişimle ajanlar verileri değiştiren veya silen SQL çalıştırabilir; dalları, veritabanlarını ve projeleri oluşturabilir, sıfırlayabilir veya silebilir. Neon, MCP sunucusunu üretim veritabanları için değil, geliştirme ve test için önerir.",
  "marketplace.plugin.neon.app":
    "Postgres projeleri, dalları, SQL ve geçişler, tarayıcıda oturum açmayla Neon'un MCP sunucusu üzerinden.",
  "marketplace.plugin.neon.prompt.projects": "Neon hesabımda hangi projeler ve dallar var?",
  "marketplace.plugin.neon.prompt.slowQueries": "Neon veritabanımda en yavaş sorgular hangileri ve neden?",
  "marketplace.plugin.neon.prompt.migration":
    "Geçici bir dalda orders tablosuna bir dizin ekle ve uygulamadan önce sonucu bana göster.",
  "marketplace.plugin.prisma.tagline": "Postgres veritabanları, yedekler ve Compute uygulamaları",
  "marketplace.plugin.prisma.description":
    "Prisma, ajanların Prisma Postgres veritabanlarını listelemesine ve oluşturmasına, şemaları okumasına, SQL çalıştırmasına, yedekleri listeleyip yeni bir veritabanına geri yüklemesine, Object Storage kovalarını yönetmesine, Compute derlemelerini ve günlüklerini okumasına ve Prisma belgelerinde arama yapmasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Prisma hesabında oturum açar ve bir çalışma alanı seçer. Ajanlar tam erişim alır: verileri değiştiren veya silen SQL çalıştırabilir, şemaları güncelleyebilir, veritabanlarını ve kovaları silebilir, Compute dağıtımlarını durdurabilir, geri alabilir veya silebilirler.",
  "marketplace.plugin.prisma.app":
    "Veritabanları, SQL, yedekler ve Compute uygulamaları, tarayıcıda oturum açmayla Prisma'nın MCP sunucusu üzerinden.",
  "marketplace.plugin.prisma.prompt.databases": "Prisma çalışma alanımda hangi veritabanları var?",
  "marketplace.plugin.prisma.prompt.backups": "Veritabanımın kullanılabilir tüm yedeklerini bana göster.",
  "marketplace.plugin.prisma.prompt.logs": "En son Compute dağıtımımın çalışma zamanı günlüklerini göster.",
  "marketplace.plugin.netlify.tagline": "Projeler, dağıtımlar ve istek günlükleri",
  "marketplace.plugin.netlify.description":
    "Netlify, ajanların projeleri ve dağıtımları listelemesine, uç istek günlüklerini okumasına, proje oluşturmasına ve mevcut bir projeye kod dağıtmasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Netlify hesabında oturum açar. Ajanlar, kullanıcının hesabıyla aynı erişime sahiptir: ortam değişkenlerini, formları ve ziyaretçi erişimini değiştirebilir, uzantı kurabilir veya kaldırabilir, form gönderimlerini ve ortam değişkenlerini silebilirler.",
  "marketplace.plugin.netlify.app":
    "Projeler, dağıtımlar, istek günlükleri ve site ayarları, tarayıcıda oturum açmayla Netlify'ın MCP sunucusu üzerinden.",
  "marketplace.plugin.netlify.prompt.latestDeploy": "Netlify projelerimin her birinde en son dağıtımın durumu nedir?",
  "marketplace.plugin.netlify.prompt.errors": "Son bir günde sitemin hangi URL'leri sunucu hatası döndürdü?",
  "marketplace.plugin.netlify.prompt.deploy": "Bu klasörü mevcut Netlify projeme dağıt.",
  "marketplace.plugin.railway.tagline": "Projeler, servisler ve dağıtımlar",
  "marketplace.plugin.railway.description":
    "Railway, ajanların projeleri ve servisleri listelemesine, proje oluşturmasına, servisleri yeniden dağıtmasına ve özellik bayraklarını yönetmesine olanak tanır. Ajanlar çok adımlı işleri Railway Agent'a da verebilir. Railway Agent günlükleri okur, bir dağıtımın neden başarısız olduğunu bulur, servis oluşturur ve değişken ayarlar. Her kullanıcı tarayıcı üzerinden kendi Railway hesabında oturum açar ve ajanların kullanabileceği çalışma alanlarını ve projeleri seçer. Bu projelerde ajanlar tam erişime sahiptir: hazırlanan değişiklikleri dağıtabilir, özellik bayraklarını silebilir ve Railway Agent üzerinden servisleri, değişkenleri, veritabanlarını ve ağı değiştirebilirler.",
  "marketplace.plugin.railway.app":
    "Projeler, servisler ve dağıtımlar, tarayıcıda oturum açmayla Railway'in MCP sunucusu üzerinden.",
  "marketplace.plugin.railway.prompt.projects": "Railway çalışma alanımda hangi projeler ve servisler var?",
  "marketplace.plugin.railway.prompt.crash": "Railway'deki backend servisim dağıtımda neden çöküyor?",
  "marketplace.plugin.railway.prompt.redeploy": "Railway projemdeki API servisini yeniden dağıt.",
  "marketplace.plugin.render.tagline": "Servisler, dağıtımlar ve günlükler",
  "marketplace.plugin.render.description":
    "Render, ajanların çalışma alanlarını ve servisleri listelemesine, günlükleri, olayları ve metrikleri okumasına, dağıtım geçmişini görmesine, dağıtım başlatmasına ve Render Postgres üzerinde salt okunur SQL çalıştırmasına olanak tanır. Bir Render API anahtarı tek bir Authorization başlığına girer. Anahtar, Render hesabının tüm çalışma alanlarına erişir. Ajanlar web servisleri, statik siteler, cron işleri, Postgres veritabanları ve Key Value örnekleri oluşturabilir; bunlar ücretli olabilir. Ayrıca bir servisin ortam değişkenlerini değiştirebilirler. Sunucu hiçbir kaynağı silemez.",
  "marketplace.plugin.render.app":
    "Servisler, dağıtımlar, günlükler ve metrikler, API anahtarıyla Render'ın MCP sunucusu üzerinden.",
  "marketplace.plugin.render.prompt.services": "Render çalışma alanımda hangi servisler var?",
  "marketplace.plugin.render.prompt.logs": "Render web servisim son bir saatte hangi hataları günlüğe yazdı?",
  "marketplace.plugin.render.prompt.deploy": "Render servisimin son dağıtımı neden başarısız oldu?",
  "marketplace.plugin.atlassian.tagline": "Jira iş öğeleri ve Confluence sayfaları",
  "marketplace.plugin.atlassian.description":
    "Atlassian, ajanların Jira iş öğelerini, Confluence sayfalarını ve Bitbucket çekme isteklerini aramasına ve okumasına, iş öğeleri, sayfalar ve yorumlar oluşturmasına veya güncellemesine olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Atlassian hesabında oturum açar ve erişimi bir onay ekranında onaylar. Ajanlar kullanıcıyla aynı yetkilere sahiptir: iş öğelerini ve sayfaları değiştirebilir, sayfa izinlerini değiştirebilir ve çekme isteklerini birleştirebilirler. Jira verilerini silen araçlar, bir kuruluş yöneticisi açana kadar kapalı kalır. Her araç çağrısı Rovo kredisi kullanır.",
  "marketplace.plugin.atlassian.app":
    "Jira, Confluence ve Bitbucket, tarayıcıda oturum açmayla Atlassian'ın MCP sunucusu üzerinden.",
  "marketplace.plugin.atlassian.prompt.assigned": "Bana atanmış açık Jira iş öğeleri hangileri?",
  "marketplace.plugin.atlassian.prompt.releasePage": "Sürüm sürecimizle ilgili Confluence sayfasını bul ve özetle.",
  "marketplace.plugin.atlassian.prompt.newItem":
    "Oturum açma hatası için yeniden oluşturma adımlarıyla bir Jira iş öğesi oluştur.",
  "marketplace.plugin.todoist.tagline": "Görevler, projeler ve hatırlatıcılar",
  "marketplace.plugin.todoist.description":
    "Todoist, ajanların görevleri tarihe, metne, etikete veya filtreye göre bulmasını, görev eklemesini ve yeniden planlamasını, projeleri, bölümleri, etiketleri, yorumları ve hatırlatıcıları yönetmesini sağlar. Her kullanıcı tarayıcıda kendi Todoist hesabıyla oturum açar. Ajanlar okuma ve yazma erişimi alır: görevleri, projeleri ve diğer öğeleri değiştirebilir, tamamlayabilir ve silebilir.",
  "marketplace.plugin.todoist.app":
    "Görevler, projeler ve hatırlatıcılar, tarayıcıda oturum açmayla Todoist'in MCP sunucusu üzerinden.",
  "marketplace.plugin.todoist.prompt.today": "Bugün hangi Todoist görevlerinin süresi doluyor?",
  "marketplace.plugin.todoist.prompt.capture": "Bu yapılacak maddeleri Todoist Gelen Kutuma ekle.",
  "marketplace.plugin.todoist.prompt.overdue": "Geciken Todoist görevlerimi yarına taşı.",
  "marketplace.plugin.ticktick.tagline": "Görevler, listeler, alışkanlıklar ve odak",
  "marketplace.plugin.ticktick.description":
    "TickTick, ajanların görevleri aramasını ve filtrelemesini, görev ekleyip değiştirmesini ve listeleri, bölümleri, klasörleri, etiketleri ve yorumları yönetmesini sağlar. Ajanlar alışkanlıkları ve odak kayıtlarını da okuyup değiştirebilir ve TickTick'e bağlı takvimlerdeki etkinlikleri okuyabilir. Her kullanıcı tarayıcıda kendi TickTick hesabına giriş yapar. Ajanlar okuma ve yazma erişimi alır: görevleri tamamlayabilir, taşıyabilir ve silebilir, etiketleri ve odak kayıtlarını silebilir.",
  "marketplace.plugin.ticktick.app":
    "Görevler, listeler, alışkanlıklar ve odak kayıtları, tarayıcıda girişle TickTick'in MCP sunucusu üzerinden.",
  "marketplace.plugin.ticktick.prompt.today": "Bugün hangi TickTick görevlerinin süresi doluyor?",
  "marketplace.plugin.ticktick.prompt.capture": "Bu eylem maddelerini TickTick Gelen Kutuma ekle.",
  "marketplace.plugin.ticktick.prompt.week": "Geçen hafta hangi TickTick görevlerini tamamladım?",
  "marketplace.plugin.trello.tagline": "Panolar, listeler ve kartlar",
  "marketplace.plugin.trello.description":
    "Trello ile ajanlar panoları, listeleri, kartları, kontrol listelerini ve yorumları arayıp okur, pano ve kart oluşturur, listeleri ve kartları taşır, kartları tamamlandı olarak işaretler ve kontrol listesi, yorum ve etiket ekler. Ajanlar ayrıca kullanıcının Trello Gelen Kutusu'ndaki kartları okuyup kart ekleyebilir ve bağlı bir Google veya Outlook takviminden gelebilen Planner etkinliklerini okuyabilir. Her kullanıcı tarayıcıda kendi Trello hesabına giriş yapar ve bir onay ekranında çalışma alanlarını seçer. Ajanlar bu çalışma alanlarında kullanıcıyla aynı izinlere sahiptir. Kartları ve listeleri arşivleyebilirler, ancak sunucu hiçbir şeyi kalıcı olarak silemez.",
  "marketplace.plugin.trello.app":
    "Panolar, listeler ve kartlar, tarayıcıda giriş yapılan Trello MCP sunucusu üzerinden.",
  "marketplace.plugin.trello.prompt.myCards": "Bana hangi Trello kartları atanmış?",
  "marketplace.plugin.trello.prompt.board": "Trello panomda devam eden işleri özetle.",
  "marketplace.plugin.trello.prompt.newCards": "Bu yapılacak maddeleri Trello panoma kart olarak ekle.",
  "marketplace.plugin.gmail.tagline": "E-posta arama, taslaklar ve etiketler",
  "marketplace.plugin.gmail.description":
    "Gmail ile ajanlar e-posta ileti dizilerini ve iletileri arayıp okur, taslak yazar, etiket ekler ve kaldırır, etiket oluşturur, e-postaları çöp kutusuna taşır ve geri alır, e-postaları spam olarak işaretler. Ajanlar e-postayı yalnızca onayla gönderir: bir taslak yazarlar, OpenBot alıcıları, konuyu ve metni gösterir, e-posta da yalnızca sunucu sahibi veya bir yönetici Gönder'e bastığında gider. Ajanlar e-postaları kalıcı olarak silemez. Bu, Google'ın Gmail için resmî MCP sunucusudur ve Developer Preview aşamasındadır. Her kullanıcı tarayıcıda kendi Google hesabına giriş yapar ve Google'ın onay ekranında erişime izin verir. OpenBot'un kendi Google giriş uygulaması olduğu için kullanıcının Google Cloud'da bir şey ayarlaması gerekmez. Başka bir kişiden gelen bir e-posta ajana yönelik talimatlar içerebilir, bu yüzden ajanın güvenilmeyen bir e-postayı okuduktan sonra ne yaptığını kontrol edin.",
  "marketplace.plugin.gmail.app":
    "E-posta arama, taslaklar, etiketler ve çöp kutusu, tarayıcıda giriş yapılan Google Gmail MCP sunucusu üzerinden.",
  "marketplace.plugin.gmail.prompt.unread": "Bugünkü okunmamış e-postalarımı özetle.",
  "marketplace.plugin.gmail.prompt.thread":
    "Bu haftaki okunmamış bültenlere Bültenler etiketini ekle ve onları çöp kutusuna taşı.",
  "marketplace.plugin.gmail.prompt.draft": "Yöneticimden gelen en son e-postaya bir yanıt taslağı yaz.",
  "marketplace.plugin.googleDrive.tagline": "Dosya arama, okuma ve ekleme",
  "marketplace.plugin.googleDrive.description":
    "Google Drive ile ajanlar dosya arar, son dosyaları listeler, dosya içeriğini ve ayrıntılarını okur, bir dosyaya kimin erişimi olduğunu görür, dosya oluşturur ve kopyalar. Ajanlar kullanıcının açabildiği tüm dosyaları okuyabilir. Dosya oluşturabilir ve okuyabildikleri her dosyayı kopyalayabilirler. Google'ın Drive sunucusunda bir dosyayı değiştiren, taşıyan veya silen bir araç yoktur. Bu, Google'ın Google Drive için resmî MCP sunucusudur ve Developer Preview aşamasındadır. Her kullanıcı tarayıcıda kendi Google hesabına giriş yapar ve Google'ın onay ekranında erişime izin verir. OpenBot'un kendi Google giriş uygulaması olduğu için kullanıcının Google Cloud'da bir şey ayarlaması gerekmez. Başka bir kişiden gelen bir dosya ajana yönelik talimatlar içerebilir, bu yüzden ajanın güvenilmeyen bir dosyayı okuduktan sonra ne yaptığını kontrol edin.",
  "marketplace.plugin.googleDrive.app":
    "Dosya arama, okuma ve dosya oluşturma, tarayıcıda giriş yapılan Google Drive MCP sunucusu üzerinden.",
  "marketplace.plugin.googleDrive.prompt.find": "Google Drive'ımdaki pazarlama planını bul ve özetle.",
  "marketplace.plugin.googleDrive.prompt.recent": "Google Drive'da en son kullandığım dosyaları listele.",
  "marketplace.plugin.googleDrive.prompt.access":
    "Google Drive'ımdaki bütçe dosyasının gelecek yıl için bir kopyasını oluştur.",
  "marketplace.plugin.googleDocs.tagline": "Belgeleri okuma ve düzenleme",
  "marketplace.plugin.googleDocs.description":
    "Google Docs ile ajanlar belgeleri okur ve içeriklerini değiştirir. Ajanlar kullanıcının açabildiği tüm belgeleri okuyabilir ve kullanıcının düzenleyebildiği belgeleri düzenleyebilir. Bu, Google'ın Google Docs için resmî MCP sunucusudur ve Developer Preview aşamasındadır. Her kullanıcı tarayıcıda kendi Google hesabına giriş yapar ve Google'ın onay ekranında erişime izin verir. OpenBot'un kendi Google giriş uygulaması olduğu için kullanıcının Google Cloud'da bir şey ayarlaması gerekmez. Başka bir kişiden gelen bir belge ajana yönelik talimatlar içerebilir, bu yüzden ajanın güvenilmeyen bir belgeyi okuduktan sonra ne yaptığını kontrol edin.",
  "marketplace.plugin.googleDocs.app":
    "Belge okuma ve düzenleme, tarayıcıda giriş yapılan Google Docs MCP sunucusu üzerinden.",
  "marketplace.plugin.googleDocs.prompt.summarize": "Lansman planı belgemdeki açık soruları özetle.",
  "marketplace.plugin.googleDocs.prompt.edit": "Toplantı notları belgemin en üstüne kısa bir özet ekle.",
  "marketplace.plugin.googleDocs.prompt.review": "Proje teklifi belgemdeki anlaşılması zor cümleleri bul.",
  "marketplace.plugin.googleSheets.tagline": "E-tabloları okuma ve güncelleme",
  "marketplace.plugin.googleSheets.description":
    "Google Sheets ile ajanlar e-tabloları ve hücre değerlerini okur, değer ve formül yazar, satır ve sütun ekler ve e-tabloları değiştirir. Ajanlar kullanıcının açabildiği tüm e-tabloları okuyabilir ve kullanıcının düzenleyebildiği e-tabloları değiştirebilir. Bu, Google'ın Google Sheets için resmî MCP sunucusudur ve Developer Preview aşamasındadır. Her kullanıcı tarayıcıda kendi Google hesabına giriş yapar ve Google'ın onay ekranında erişime izin verir. OpenBot'un kendi Google giriş uygulaması olduğu için kullanıcının Google Cloud'da bir şey ayarlaması gerekmez. Başka bir kişiden gelen bir e-tablo ajana yönelik talimatlar içerebilir, bu yüzden ajanın güvenilmeyen bir e-tabloyu okuduktan sonra ne yaptığını kontrol edin.",
  "marketplace.plugin.googleSheets.app":
    "E-tablo değerleri, formüller ve güncellemeler, tarayıcıda giriş yapılan Google Sheets MCP sunucusu üzerinden.",
  "marketplace.plugin.googleSheets.prompt.summarize": "Bütçe e-tablomdaki toplamları özetle.",
  "marketplace.plugin.googleSheets.prompt.addRows": "Bu harcamaları harcamalar e-tabloma yeni satırlar olarak ekle.",
  "marketplace.plugin.googleSheets.prompt.formula": "Satış e-tabloma her satırın toplamını gösteren bir sütun ekle.",
  "marketplace.plugin.googleSlides.tagline": "Sunumları okuma ve düzenleme",
  "marketplace.plugin.googleSlides.description":
    "Google Slides, ajanların sunumları, slaytları ve slayt küçük resimlerini okumasını ve bir sunumun içeriğini değiştirmesini sağlar: slayt, metin, şekil ve görsel ekleyebilir, değiştirebilir ve silebilirler. Ajanlar, kullanıcının açabildiği tüm sunumları okuyabilir ve kullanıcının düzenleyebildiği sunumları düzenleyebilir. Google'ın Slides sunucusunda sunum oluşturan veya silen bir araç yoktur. Bu, Google'ın Google Slides için resmi MCP sunucusudur ve Developer Preview aşamasındadır. Her kullanıcı tarayıcıda kendi Google hesabında oturum açar ve Google'ın izin sayfasında erişimi onaylar. OpenBot'un kendi Google oturum açma uygulaması vardır, bu yüzden kullanıcının Google Cloud'u ayarlaması gerekmez. Başka birinden gelen bir sunum ajan için talimatlar içerebilir, bu nedenle güvenilmeyen bir sunumu okuduktan sonra ajanın ne yaptığını kontrol edin.",
  "marketplace.plugin.googleSlides.app":
    "Google'ın Slides MCP sunucusuyla, tarayıcıda oturum açarak sunum okuma ve düzenleme.",
  "marketplace.plugin.googleSlides.prompt.summary": "Üç aylık değerlendirme sunumumu slayt slayt özetle.",
  "marketplace.plugin.googleSlides.prompt.agenda":
    "Ekip toplantısı sunumumda başlık slaytından sonra bir gündem slaytı ekle.",
  "marketplace.plugin.googleSlides.prompt.typos": "Ürün lansmanı sunumumdaki yazım hatalarını bul ve düzelt.",
  "marketplace.plugin.googleCalendar.tagline": "Etkinlikler, takvimler ve boş zaman",
  "marketplace.plugin.googleCalendar.description":
    "Google Calendar ile ajanlar takvimleri listeler, etkinlikleri okuyup arar, kişilerin boş olduğu zamanları bulur, etkinlik oluşturur, değiştirir ve siler, davetlere yanıt verir. Bu, Google'ın Google Calendar için resmî MCP sunucusudur ve Developer Preview aşamasındadır. Her kullanıcı tarayıcıda kendi Google hesabına giriş yapar ve Google'ın onay ekranında erişime izin verir. OpenBot'un kendi Google giriş uygulaması olduğu için kullanıcının Google Cloud'da bir şey ayarlaması gerekmez. Başka bir kişiden gelen bir etkinlik ajana yönelik talimatlar içerebilir, bu yüzden ajanın güvenilmeyen bir etkinliği okuduktan sonra ne yaptığını kontrol edin.",
  "marketplace.plugin.googleCalendar.app":
    "Takvimler, etkinlikler ve boş zaman, tarayıcıda giriş yapılan Google Calendar MCP sunucusu üzerinden.",
  "marketplace.plugin.googleCalendar.prompt.today": "Bugün Google Calendar'ımda neler var?",
  "marketplace.plugin.googleCalendar.prompt.week": "Bu haftaki toplantılarımı özetle.",
  "marketplace.plugin.googleCalendar.prompt.freeTime":
    "Gelecek hafta boş bir saat bul ve takvimime Alex ile bir toplantı ekle.",
  "marketplace.plugin.clickup.tagline": "Görevler, dokümanlar ve ekip haberleri",
  "marketplace.plugin.clickup.description":
    "ClickUp, ajanların görevlerde, belgelerde, yorumlarda ve sohbette arama yapmasını; görev, liste ve belge oluşturup güncellemesini; yorum yazmasını, sohbet mesajı göndermesini ve süre izlemesini sağlar. Her kullanıcı kendi ClickUp hesabında tarayıcı üzerinden oturum açar. Ajanlar kullanıcıyla aynı izinleri alır. Görevleri çöp kutusuna taşıyabilir ve yorumları silebilir.",
  "marketplace.plugin.clickup.app":
    "ClickUp'ın MCP sunucusu üzerinden tarayıcıyla oturum açılan görevler, belgeler, yorumlar, sohbet ve zaman takibi.",
  "marketplace.plugin.clickup.prompt.findTasks": "Bu hafta teslim tarihi olan açık ClickUp görevlerimi bul.",
  "marketplace.plugin.clickup.prompt.createTask": "Bu eylem maddeleri için bir ClickUp görevi oluştur ve bana ata.",
  "marketplace.plugin.clickup.prompt.summarizeDoc":
    "ClickUp'ta projeyle ilgili son güncellemeyi bul, cevap bekleyen soruları özetle.",
  "marketplace.plugin.coinbase.tagline": "Kripto fiyatları, portföyler ve alım satım",
  "marketplace.plugin.coinbase.description":
    "Coinbase, ajanların Coinbase Advanced Trade'deki fiyatları, bakiyeleri, portföyleri, emirleri ve ücretleri okumasını, emirleri önizleyip vermesini, varlıklar arasında dönüşüm yapmasını ve portföyler arasında fon taşımasını sağlar. Her kullanıcı tarayıcıda kendi Coinbase hesabına giriş yapar. Ajanlar kullanıcıyla aynı izinlere sahiptir. Emirler ve dönüşümler gerçek fon kullanır ve ajanlar x402 isteklerinin ücretini USDC bakiyesinden ödeyebilir.",
  "marketplace.plugin.coinbase.app":
    "Fiyatlar, bakiyeler, portföyler, emirler ve dönüşümler; Coinbase'in MCP sunucusu ve tarayıcıda giriş ile.",
  "marketplace.plugin.coinbase.prompt.balances": "Coinbase'de her portföydeki bakiyelerim nedir?",
  "marketplace.plugin.coinbase.prompt.price": "Coinbase'de BTC-USD fiyatını ve bu hafta nasıl hareket ettiğini göster.",
  "marketplace.plugin.coinbase.prompt.previewOrder":
    "Coinbase'de 50 USD'lik piyasa fiyatından ETH alımını önizle. Emri verme.",
  "marketplace.plugin.robinhood.tagline": "Aracı kurum hesapları ve ajanlarla alım satım",
  "marketplace.plugin.robinhood.description":
    "Robinhood, ajanların bir Robinhood müşterisinin hesaplarını, pozisyonlarını, bakiyelerini, işlem geçmişini ve izleme listelerini ve piyasa verilerini okumasını, hisse senedi, opsiyon ve kripto emirleri vermesini sağlar. Her kullanıcı tarayıcıda kendi Robinhood hesabına giriş yapar. İlk girişte Robinhood, kullanıcıdan ayrı bir Agentic hesabı açmasını ister. Ajanlar yalnızca o hesapta işlem yapabilir ve varsayılan olarak her emir için kullanıcı onayı istemeden emir verir.",
  "marketplace.plugin.robinhood.app":
    "Hesaplar, pozisyonlar, piyasa verileri ve işlemler; Robinhood'un MCP sunucusu ve tarayıcıda giriş ile.",
  "marketplace.plugin.robinhood.prompt.positions":
    "Robinhood pozisyonlarımı ve bugün nasıl hareket ettiklerini özetle.",
  "marketplace.plugin.robinhood.prompt.watchlist": "Robinhood izleme listemdeki her hisse bu hafta nasıl hareket etti?",
  "marketplace.plugin.robinhood.prompt.agenticCash": "Robinhood Agentic hesabımda ne kadar nakit var?",
  "marketplace.plugin.huggingface.tagline": "Hub'daki modeller, veri kümeleri ve makaleler",
  "marketplace.plugin.huggingface.description":
    "Hugging Face, ajanların Hugging Face Hub'da modelleri, veri kümelerini, Spaces'i, koleksiyonları ve makaleleri aramasına, model kartlarını ve depo dosyalarını okumasına, veri kümelerini önizlemesine ve Hugging Face belgelerinde arama yapmasına olanak tanır. Herkese açık Hub verilerini kullanır ve hesap ya da anahtar gerektirmez. Araçlar yalnızca okur: ajanlar depo oluşturamaz ve iş (job) çalıştıramaz.",
  "marketplace.plugin.huggingface.app":
    "Model, veri kümesi, Space, makale ve belge araması, oturum açmadan Hugging Face'in MCP sunucusu üzerinden.",
  "marketplace.plugin.huggingface.prompt.models": "Hugging Face'te konuşma tanıma için küçük açık modeller bul.",
  "marketplace.plugin.huggingface.prompt.papers": "Bugün Hugging Face'te hangi makaleler gündemde?",
  "marketplace.plugin.huggingface.prompt.dataset":
    "Hava durumu zaman serilerinden oluşan bir veri kümesi bul ve sütunlarını göster.",
  "marketplace.auth.apiKey": "API anahtarı",
  "marketplace.auth.personalApiKey": "Kişisel API anahtarı",
  "marketplace.auth.createKey": "Anahtar oluştur",
  "marketplace.skill.doc": "SKILL.md",
  "marketplace.try.in": "{name} ile dene",

  "marketplace.skills.yours": "Becerileriniz",
  "marketplace.skills.seeAll": "Tümünü gör",
  "marketplace.skills.seeAllName": "Tümünü gör: {name}",
  "marketplace.skills.none": "Henüz hiçbir ajanın becerisi yok.",
  "marketplace.skills.noneHint":
    "Beceri, bir ajana tek bir görevi öğretir. Aşağıdan bir beceri ekleyin veya kendi becerinizi oluşturun.",
  "marketplace.skills.sourceLabel": "Kaynak",
  "marketplace.skills.source.all": "Tümü",
  "marketplace.skills.source.verified": "Doğrulanmış",
  "marketplace.skills.source.public": "Herkese açık",
  "marketplace.skills.source.verifiedLong": "OpenBot tarafından doğrulandı",
  "marketplace.skills.source.publicLong": "OpenBot tarafından incelendi",
  "marketplace.skills.sortLabel": "Sırala",
  "marketplace.skills.sortName": "Sırala: {name}",
  "marketplace.skills.sort.installs": "En çok kullanılan",
  "marketplace.skills.sort.updated": "Son güncellenen",
  "marketplace.skills.sort.name": "Ad",
  "marketplace.skills.featured": "Öne çıkanlar",
  "marketplace.skills.all": "Tüm beceriler",
  "marketplace.skills.count": { one: "{count} beceri", other: "{count} beceri" },
  "marketplace.skills.searchIn": "{name} içinde ara",
  "marketplace.skills.missing": "Bu beceri Pazaryerinde yok.",
  "marketplace.skills.state.off": "Kapalı",
  "marketplace.skills.state.repair": "Onarılmalı",
  "marketplace.skills.state.update": "Güncelleme var",
  "marketplace.skills.state.modified": "Sizin tarafınızdan değiştirildi",
  "marketplace.skills.stateOn": "{agents}: {state}",
  "marketplace.skills.version": "Sürüm {version}",
  "marketplace.skills.origin.local": "Bu bilgisayarda oluşturuldu",
  "marketplace.skills.origin.workspace": "Bu ajanın klasöründe",
  "marketplace.skills.origin.marketplace": "Pazaryerinden · sürüm {version}",
  "marketplace.skills.origin.github": "GitHub'dan · {repository}",
  "marketplace.skills.github.search": "Arayın veya bir GitHub bağlantısı yapıştırın",
  "marketplace.skills.github.reading": "Depoda beceriler aranıyor",
  "marketplace.skills.github.trust": "OpenBot, GitHub'daki becerileri incelemedi. Bir beceriyi eklemeden önce okuyun.",
  "marketplace.skills.github.source": "GitHub · {repository}, {commit} işlemesi",
  "marketplace.skills.github.open": "GitHub",
  "marketplace.skills.github.openName": "{repository} deposunu GitHub'da aç",
  "marketplace.skills.status.notAdded": "Eklenmedi",
  "marketplace.skills.status.on": "Açık: {agents}",
  "marketplace.skills.agentCount": { one: "{count} ajan", other: "{count} ajan" },
  "marketplace.skills.allAgents": "tüm ajanlar",
  "marketplace.skills.agentsTitle": "Ajanlar · {total}",
  "marketplace.skills.agents.search": "Ajan ara",
  "marketplace.skills.agents.searchName": "{name} becerisine sahip ajanları ara",
  "marketplace.skills.agents.noMatch": "“{query}” ile eşleşen ajan yok.",
  "marketplace.skills.agents.removeAll": "Tümünü kaldır",
  "marketplace.skills.agents.removeAllName": {
    one: "{name} becerisini {count} ajandan kaldır",
    other: "{name} becerisini tüm {count} ajandan kaldır",
  },
  "marketplace.skills.agent.toggle": "{agent} için {name}",
  "marketplace.skills.agent.remove": "Kaldır",
  "marketplace.skills.agent.removeName": "{name} becerisini kaldır: {agent}",
  "marketplace.skills.add": "Ekle",
  "marketplace.skills.addName": "{name} becerisini ajanlara ekle",
  "marketplace.skills.addToAgents": "Ajanlara ekle",
  "marketplace.skills.onOf": "{total} ajandan {have} tanesinde açık",
  "marketplace.skills.chooseAgents": "{name} şu ajanlarda var: {agents}. Ajanları seç",
  "marketplace.skills.dialog.list": "{name} becerisine sahip ajanlar",
  "marketplace.skills.dialog.search": { one: "{count} ajan içinde ara", other: "{count} ajan içinde ara" },
  "marketplace.skills.dialog.all": { one: "{count} ajan", other: "Tüm {count} ajan" },
  "marketplace.skills.dialog.allMatches": { one: "{count} eşleşme", other: "Tüm {count} eşleşme" },
  "marketplace.skills.dialog.checked": "{checked} / {total}",
  "marketplace.skills.dialog.save": "Kaydet",
  "marketplace.skills.dialog.saveBoth": "Kaydet: {added} ekle, {removed} kaldır",
  "marketplace.skills.dialog.addTo": "Ekle: {agents}",
  "marketplace.skills.dialog.removeFrom": "Kaldır: {agents}",
  "marketplace.skills.dialog.full": "Beceri sınırına ulaşıldı",
  "marketplace.skills.dialog.unread": "Beceriler okunamadı",
  "marketplace.skills.local.gone": "Şu anda hiçbir ajanda bu beceri yok.",
  "marketplace.skills.library.deleteTitle": "Kitaplıktan sil",
  "marketplace.skills.library.deleteDescription":
    "Bu beceriyi beceri kitaplığından siler. Ona sahip ajanlar da onu kaybeder.",
  "marketplace.skills.library.confirmTitle": '"{name}" silinsin mi?',
  "marketplace.skills.library.confirmDescription": "Bu, beceriyi beceri kitaplığından siler. Geri alınamaz.",
  "marketplace.skills.library.confirm": "Beceriyi sil",
  "marketplace.skills.library.removedFrom": { one: "{count} ajandan kaldırılır", other: "{count} ajandan kaldırılır" },
  "marketplace.skills.library.unused": "Hiçbir ajanda değil",
  "marketplace.skills.library.selectAll": "Tümünü seç",
  "marketplace.skills.library.deleteCount": { one: "{count} sil", other: "{count} sil" },
  "marketplace.skills.library.select": "{name} seç",
  "marketplace.skills.library.toDelete": "Silinecek beceriler",
  "marketplace.skills.library.confirmManyTitle": {
    one: "{count} beceri silinsin mi?",
    other: "{count} beceri silinsin mi?",
  },
  "marketplace.skills.library.confirmManyDescription":
    "Hiçbir ajanda bu beceriler yok. Bu, onları beceri kitaplığından siler. Geri alınamaz.",
  "marketplace.skills.library.confirmMany": {
    one: "{count} beceriyi kaldır",
    other: "{count} beceriyi kaldır",
  },
  "marketplace.notice.submitted": "{name} incelemeye gönderildi.",
  "marketplace.notice.listed": "{name} artık mağazada.",
  "marketplace.notice.changesRequested": "{name} için istenen değişiklikleri inceleyin.",
  "marketplace.notice.verified": "OpenBot, {name} öğesini doğruladı.",
  "marketplace.notice.dashboardAdded": "{name} panoya eklendi.",
  "marketplace.notice.themeApplied": "{name} teması uygulandı.",
  "marketplace.error.themeInvalid": "Okunaklı renklere sahip geçerli bir OpenBot teması seçin.",
  "marketplace.error.fileInvalid": "Dosya türünü, boyutunu ve içeriğini kontrol edin.",
  "marketplace.notice.agentAdded": "{name} ajanı eklendi.",
  "marketplace.notice.agentUpdated": "{name} yenilendi.",
  "marketplace.notice.appConnected": "{name} ile bağlantı kuruldu.",
  "marketplace.notice.appDisconnected": "{name} ile bağlantı koparıldı.",
  "marketplace.notice.serverRemoved": "{name} çıkarıldı.",
  "marketplace.notice.skillInstalled": {
    one: "{name}, {count} ajana yüklendi.",
    other: "{name}, {count} ajana yüklendi.",
  },
  "marketplace.notice.skillRemoved": {
    one: "{name}, {count} ajandan kaldırıldı.",
    other: "{name}, {count} ajandan kaldırıldı.",
  },
  "marketplace.error.skillPartial": "{name} şu ajanlarda değişmedi: {agents}. {reason}",
  "marketplace.error.openLink": "Bağlantı açılırken bir sorun çıktı.",
  "marketplace.error.copyLink": "Bağlantı kopyalanırken bir sorun çıktı.",
  "marketplace.error.connectNoServer": "Bu uygulamayı bağlamak için önce yerel bir sunucu seçin.",
  "marketplace.error.installNoServer": "Eklenti yüklemek için yerel bir sunucu seçin.",
  "marketplace.error.installNoAgent": "Bu eklentinin becerilerini kurmak için bir ajan seçin.",
  "marketplace.error.installLocalOnHost":
    "{name} uygulamasını bu ajanları çalıştıran bilgisayara kurun: uygulamanın sunucusu o bilgisayarda çalışır.",
  "marketplace.error.installOnHost":
    "{name} uygulamasını bu ajanları çalıştıran bilgisayara yükleyin: uygulaması tarayıcıyla oturum açmayı gerektirir.",
  "marketplace.error.appInvalid": "{name} eklenemez: {reason}",

  "marketplace.error.appNotConnected": "{name} bağlanamıyor: {reason}",
  "marketplace.error.uninstallNoServer": "Eklentiyi kaldırmak için yerel bir sunucu seçin.",
  "marketplace.error.uninstallPartial": "{name} uygulamasının bazı parçaları kaldırılamadı. {failures}",
  "marketplace.error.actionFailed": "Pazar yeri işlemi tamamlanamadı. Tekrar deneyin.",
  "marketplace.thisAgent": "bu ajan",
  "marketplace.plugin.outlookMail.tagline": "E-posta arama, taslaklar ve klasörler",
  "marketplace.plugin.outlookMail.description":
    "Outlook Mail, ajanların e-postaları ve konuşmaları arayıp okumasına, taslak yazıp düzenlemesine, klasörleri düzenlemesine ve iletileri okundu veya bayraklı olarak işaretlemesine olanak tanır. Bir ajan yalnızca onayla e-posta gönderir: bir taslak yazar, OpenBot alıcıları, konuyu ve gövdeyi gösterir ve e-posta ancak sunucu sahibi veya bir yönetici Gönder'e bastığında gönderilir. Ajanlar normal e-postaları kalıcı olarak silemez. Kişisel Outlook.com hesapları ve iş veya okul Microsoft 365 hesaplarıyla doğrudan bu sunucudan Microsoft Graph üzerinden çalışır. Başka bir kişiden gelen e-posta ajan için talimatlar içerebilir; güvenilmeyen e-postaları okuduktan sonra ajanın yaptıklarını kontrol edin.",
  "marketplace.plugin.outlookMail.app":
    "Kişisel Outlook.com ve Microsoft 365 hesapları için e-posta arama, okuma, taslaklar ve klasör düzenleme.",
  "marketplace.plugin.outlookMail.prompt.unread": "Bugünkü okunmamış Outlook e-postalarımı özetle.",
  "marketplace.plugin.outlookMail.prompt.search":
    "Üç aylık değerlendirme hakkındaki son e-postaları bul ve açık görevleri listele.",
  "marketplace.plugin.outlookMail.prompt.draft": "Yöneticimden gelen son e-postaya bir taslak yanıt yaz.",
  "marketplace.plugin.outlookCalendar.tagline": "Program, etkinlikler ve davetler",
  "marketplace.plugin.outlookCalendar.description":
    "Outlook Calendar, ajanların takvimleri listelemesine, yaklaşan etkinlikleri okumasına, programları kontrol etmesine, etkinlik oluşturup güncellemesine, iptal etmesine ve davetleri kabul veya reddetmesine olanak tanır. Kişisel Outlook.com hesapları ve iş veya okul Microsoft 365 hesaplarıyla doğrudan bu sunucudan Microsoft Graph üzerinden çalışır. Diğer kişilerden gelen etkinlik davetleri ajan için talimatlar içerebilir; paylaşılan etkinliklerdeki değişiklikleri kontrol edin.",
  "marketplace.plugin.outlookCalendar.app":
    "Kişisel Outlook.com ve Microsoft 365 hesapları için takvim etkinlikleri, planlama ve davet yanıtları.",
  "marketplace.plugin.outlookCalendar.prompt.today": "Bugün ve yarın Outlook takvimimde neler var?",
  "marketplace.plugin.outlookCalendar.prompt.schedule":
    "Yarın öğleden sonra Outlook takvimime 30 dakikalık bir proje toplantısı planla.",
  "marketplace.plugin.outlookCalendar.prompt.invites": "Henüz yanıt vermediğim takvim davetlerini göster.",
} as const satisfies PartialTranslation<typeof source>;
