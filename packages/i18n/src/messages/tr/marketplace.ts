import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/marketplace";

export const messages = {
  "marketplace.category.coding": "Kodlama",
  "marketplace.category.design": "Tasarım",
  "marketplace.category.dataAnalytics": "Veri ve analitik",
  "marketplace.category.documents": "Belgeler",
  "marketplace.category.productivity": "Verimlilik",
  "marketplace.category.research": "Araştırma",
  "marketplace.category.automation": "Otomasyon",
  "marketplace.category.other": "Diğer",
  "marketplace.loadFailed": "Pazaryeri yüklenemedi.",
  "marketplace.loading.skills": "Beceriler yükleniyor",
  "marketplace.loading.agents": "Ajanlar yükleniyor",
  "marketplace.noMatch.skills": "Bu aramayla eşleşen beceri yok.",
  "marketplace.noMatch.agents": "Bu aramayla eşleşen ajan yok.",
  "marketplace.loadMore": "Daha fazla yükle",
  "marketplace.version": "Sürüm {version}",

  "marketplace.title": "Pazaryeri",
  "marketplace.kinds": "Pazaryeri içerik türleri",
  "marketplace.tab.agents": "Ajanlar",
  "marketplace.tab.skills": "Beceriler",
  "marketplace.description.apps": "Ajanlarınızın çalıştığı araçları ve hizmetleri bağlayın.",
  "marketplace.description.agents": "Kendi talimatları ve becerileri olan hazır ajanlar.",
  "marketplace.description.skills": "Bir ajana bir görevi veya aracı öğreten talimatlar.",

  "marketplace.plugins.missing": "Bu eklenti OpenBot kataloğunda yok.",

  "marketplace.agents.loadingDetail": "Ajan ayrıntıları yükleniyor…",
  "marketplace.agents.skills": "Beceriler",
  "marketplace.agents.routines": "Rutinler",
  "marketplace.agents.routineInactive": "Devre dışı",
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
  "marketplace.agents.source.pending": "Henüz incelenmedi",

  "marketplace.skill.loading": "Beceri yükleniyor",
  "marketplace.try.readFailed": "OpenBot bu ajanın becerilerini okuyamadı. Tekrar deneyin.",
  "marketplace.try.enable": "Bu beceriyi denemek için ajan ayarlarından etkinleştirin.",
  "marketplace.try.repair": "Bu beceriyi denemek için ajan ayarlarından onarın.",
  "marketplace.try.update": "Bu sürümü denemek için bu beceriyi güncelleyin.",
  "marketplace.try.composerUnavailable": "Ajan mesaj kutusu kullanılamıyor.",

  "marketplace.open": "{name} öğesini aç",
  "marketplace.tab.apps": "Uygulamalar",
  "marketplace.crumbs.label": "Konum",
  "marketplace.search.label": "Pazaryerinde ara",
  "marketplace.search.placeholder": "Ara",
  "marketplace.installs": {
    one: "{installs} yükleme",
    other: "{installs} yükleme",
  },
  "marketplace.filter.clear": "Filtreleri temizle",
  "marketplace.noMatch.apps": "Bu aramayla eşleşen uygulama yok.",
  "marketplace.noMatch.filters": "Filtrelerle eşleşen öğe yok.",
  "marketplace.noMatch.showAgents": {
    one: "{count} ajanı göster",
    other: "{count} ajanı göster",
  },
  "marketplace.noMatch.showApps": {
    one: "{count} uygulamayı göster",
    other: "{count} uygulamayı göster",
  },
  "marketplace.noMatch.showSkills": {
    one: "{count} beceriyi göster",
    other: "{count} beceriyi göster",
  },
  "marketplace.empty.agents": "Pazaryerinde henüz ajan yok.",
  "marketplace.empty.apps": "Pazaryerinde henüz uygulama yok.",
  "marketplace.empty.skills": "Pazaryerinde henüz beceri yok.",
  "marketplace.properties.creator": "Geliştirici",
  "marketplace.properties.category": "Kategori",
  "marketplace.properties.version": "Sürüm",
  "marketplace.properties.updated": "Güncellendi",
  "marketplace.properties.installs": "Yüklemeler",

  "marketplace.agent.add": "Ekle",
  "marketplace.agent.addNamed": "Ekle: {name}",
  "marketplace.agent.addAgent": "Ajan ekle",
  "marketplace.agent.added": "Eklendi",
  "marketplace.agent.updateAvailable": "Güncelleme mevcut",
  "marketplace.agent.update": "Güncelle",
  "marketplace.agent.openChat": "Sohbeti aç",

  "marketplace.app.connect": "Bağlan",
  "marketplace.app.reconnect": "Yeniden bağlan",
  "marketplace.app.connectNamed": "{name} uygulamasına bağlan",
  "marketplace.app.reconnectNamed": "{name} uygulamasına yeniden bağlan",
  "marketplace.app.connected": "Bağlandı",
  "marketplace.app.attention": "Dikkat gerekiyor",
  "marketplace.app.partialTitle": "{name} tamamlanmadı",
  "marketplace.app.partialDescription": "Bazı uygulamaları veya becerileri yüklü değil. Yeniden bağlan bunları yükler.",
  "marketplace.app.pausedTitle": "{name} kapalı",
  "marketplace.app.pausedDescription": "Ajanlar {name} araçlarını almıyor. Yeniden bağlan onu açar.",
  "marketplace.app.notConnected": "Bağlı değil",
  "marketplace.app.paused": "Duraklatıldı",
  "marketplace.app.custom": "MCP sunucusu",
  "marketplace.app.githubTagline": "Depolar, sorunlar ve çekme istekleri",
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
  "marketplace.app.yourApps": "Uygulamalarınız",
  "marketplace.app.off": "Kapalı",
  "marketplace.app.addCustom": "Özel ekle",
  "marketplace.app.server": "Sunucu",
  "marketplace.app.command": "Komut",
  "marketplace.app.address": "Adres",
  "marketplace.app.disconnect.title": "{name} bağlantısını kes",
  "marketplace.app.disconnect.description":
    "{name} uygulamasını ve becerilerini bu bilgisayardan kaldırın. Daha sonra tekrar bağlayabilirsiniz.",
  "marketplace.app.disconnect.action": "Bağlantıyı kes",
  "marketplace.app.remove.title": "Sunucuyu kaldır",
  "marketplace.app.remove.description": "Ajanlarınız artık bu sunucuyu kullanamaz. Ayarları silinir.",
  "marketplace.app.remove.action": "Kaldır",
  "marketplace.app.remove.confirmTitle": "{name} kaldırılsın mı?",
  "marketplace.app.remove.keep": "Koru",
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
    "{name} kayıtlı oturumu reddetti. Yeniden oturum açana kadar ajanlarınız bu uygulamayı kullanamaz.",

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
  "marketplace.plugin.cloudflare.tagline": "Workers, DNS, depolama ve günlükler",
  "marketplace.plugin.cloudflare.description":
    "Cloudflare, ajanların Cloudflare API'si üzerinden Workers, DNS kayıtları, R2, D1 ve KV'yi listelemesini ve yönetmesini, Workers günlüklerini sorgulamasını ve Cloudflare belgelerinde arama yapmasını sağlar. Her kullanıcı tarayıcıdan kendi Cloudflare hesabına giriş yapar. Cloudflare'in onay sayfasında Read only seçeneğini seçin: varsayılan Minimal seçeneğiyle ajanlar Workers'ı, günlükleri ve DNS kayıtlarını göremez. Yazma izinleriyle ajanlar Workers dağıtabilir ve silebilir, DNS kayıtlarını değiştirebilir ve diğer hesap ayarlarını değiştirebilir.",
  "marketplace.plugin.cloudflare.app":
    "Workers, DNS, depolama ve günlükler; tarayıcıda giriş yapılan Cloudflare API MCP sunucusu üzerinden.",
  "marketplace.plugin.cloudflare.prompt.workers": "Cloudflare hesabımda hangi Workers dağıtılmış?",
  "marketplace.plugin.cloudflare.prompt.errors": "Son bir saatte hangi Cloudflare Workers hata kaydetti?",
  "marketplace.plugin.cloudflare.prompt.dns": "Cloudflare hesabımdaki her bölgenin DNS kayıtlarını listele.",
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
  "marketplace.plugin.trypost.tagline": "Sosyal medya planlama",
  "marketplace.plugin.trypost.description":
    "TryPost, ajanların bağlı kanallarınızı listelemesini ve X, LinkedIn, Instagram, Facebook, TikTok, YouTube, Threads, Bluesky, Mastodon, Pinterest ve daha fazlasında gönderi taslağı hazırlamasını, planlamasını, sıraya eklemesini ve yayınlamasını sağlar. Ajanlar ayrıca analizleri okuyabilir, fikirleri ve onayları yönetebilir ve yayın saatlerini ayarlayabilir. Tarayıcıda TryPost hesabınıza giriş yapın ve bir çalışma alanı seçin. Ajanlar bir gönderiyi hemen yayınlayabilir, bu yüzden onaylamadan önce her gönderiyi gözden geçirin.",
  "marketplace.plugin.trypost.app":
    "Kanallar, gönderiler, sıra, fikirler ve analizler; tarayıcıda giriş ile TryPost'un MCP sunucusu üzerinden.",
  "marketplace.plugin.trypost.prompt.week": "Bu hafta hangi gönderiler planlandı?",
  "marketplace.plugin.trypost.prompt.draft":
    "Yeni sürümümüz hakkında bir LinkedIn gönderisi taslağı hazırla, ama planlama.",
  "marketplace.plugin.trypost.prompt.analytics": "Geçen ayki gönderilerimden hangileri en çok etkileşim aldı?",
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
  "marketplace.plugin.clickup.tagline": "Görevler, belgeler ve ekip güncellemeleri",
  "marketplace.plugin.clickup.description":
    "ClickUp, ajanların görevlerde, belgelerde, yorumlarda ve sohbetlerde arama yapmasını, görev, liste ve belge oluşturup güncellemesini, yorum eklemesini, sohbet mesajı göndermesini ve süre kaydetmesini sağlar. Her kullanıcı tarayıcıdan kendi ClickUp hesabında oturum açar. Ajanlar kullanıcıyla aynı izinlere sahip olur. Görevleri çöp kutusuna taşıyabilir ve yorumları silebilirler.",
  "marketplace.plugin.clickup.app":
    "Görevler, belgeler, yorumlar, sohbet ve süre takibi; tarayıcıda oturum açılan ClickUp MCP sunucusu üzerinden.",
  "marketplace.plugin.clickup.prompt.findTasks": "Bu hafta süresi dolan açık ClickUp görevlerimi bul.",
  "marketplace.plugin.clickup.prompt.createTask": "Bu yapılacak maddelerden bir ClickUp görevi oluştur ve bana ata.",
  "marketplace.plugin.clickup.prompt.summarizeDoc":
    "ClickUp'taki en son proje güncellemesini bul ve açık soruları özetle.",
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
  "marketplace.plugin.mem0.tagline": "Yapay zekâ ajanları için hafıza katmanı",
  "marketplace.plugin.mem0.description":
    "Mem0, ajanlara Mem0 hesabınızda uzun süreli bir hafıza verir. Ajanlar olguları ve tercihleri ekler, anlamlarına göre arar, günceller veya siler. Mem0'ya bağladığınız diğer yapay zekâ araçları aynı anıları paylaşır. Mem0'yu bir ajanın tek hafızası yapmak için ajanın ayarlarında OpenBot hafızasını kapatın. Ajanların kaydettikleri Mem0 hesabınıza gider.",
  "marketplace.plugin.mem0.app":
    "Tarayıcıyla oturum açarak, Mem0'nun MCP sunucusu üzerinden Mem0 hesabınızdaki anıları ekleyin, arayın, güncelleyin ve silin.",
  "marketplace.plugin.mem0.prompt.recall": "Başlamadan önce Mem0'da mevcut projelerim hakkında bildiklerini ara.",
  "marketplace.plugin.mem0.prompt.save":
    "Mem0'ya kısa durum güncellemelerini, açık sorular başta olacak şekilde tercih ettiğimi ekle.",
  "marketplace.plugin.mem0.prompt.clean":
    "Mem0'daki eski ofisle ilgili anılarımı listele ve güncelliğini yitirenleri sil.",
  "marketplace.plugin.appsignal.tagline": "Hatalar, performans ve günlükler",
  "marketplace.plugin.appsignal.description":
    "AppSignal, ajanların hata olaylarını ve yığın izlerini aramasına, yavaş işlemleri ve izleri bulmasına, günlükleri, metrikleri, check-in'leri ve çalışma süresi izleyicilerini okumasına ve panolar oluşturmasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi AppSignal hesabında oturum açar. Oturum açma tüm okuma ve yazma araçlarını verir; bu yüzden ajanlar bir olayın durumunu, önem derecesini ve atanan kişiyi de değiştirebilir ve not ekleyebilir.",
  "marketplace.plugin.appsignal.app":
    "Hata olayları, performans, günlükler, metrikler ve panolar, tarayıcıyla oturum açarak AppSignal'in MCP sunucusu üzerinden.",
  "marketplace.plugin.appsignal.prompt.newErrors": "Canlıdaki uygulamam son dağıtımdan beri hangi yeni hataları aldı?",
  "marketplace.plugin.appsignal.prompt.slowActions": "Bu hafta en yavaş işlemler hangileriydi ve neden?",
  "marketplace.plugin.appsignal.prompt.uptime":
    "Son 24 saatte çalışma süresi izleyicilerinden veya check-in'lerden herhangi biri başarısız oldu mu?",
  "marketplace.plugin.cloud66.tagline": "Uygulamalar, dağıtımlar ve sunucular",
  "marketplace.plugin.cloud66.description":
    "Cloud 66, ajanların hesapları, uygulamaları, sunucuları ve bulutları listelemesine, dağıtımları ve günlüklerini okumasına, dağıtım başlatmasına, dağıtım profillerini yönetmesine ve Deploy v3 kümeleri oluşturmasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Cloud 66 hesabında oturum açar ve izinleri onay sayfasında seçer. Ajanlar, kullanıcının Cloud 66 rolünün izin verdiğinden fazlasını yapamaz. Dağıtım yapmak ve sunucu oluşturmak para gerektirebilir. Bir uygulamayı veya dağıtım profilini silmek ya da bir bulut eklemek için Cloud 66 ajandan bir onay bağlantısı göstermesini ister. Sohbet bunu gösteremiyorsa bu işlemleri Cloud 66 panosunda yapın.",
  "marketplace.plugin.cloud66.app":
    "Uygulamalar, dağıtımlar, sunucular, bulutlar ve kümeler, tarayıcıyla oturum açarak Cloud 66'nın MCP sunucusu üzerinden.",
  "marketplace.plugin.cloud66.prompt.applications": "Cloud 66 hesaplarımda hangi uygulamalar var?",
  "marketplace.plugin.cloud66.prompt.failedDeploy": "Uygulamamın son dağıtımı neden başarısız oldu? Günlüklerini oku.",
  "marketplace.plugin.cloud66.prompt.deploy": "Hazırlık (staging) uygulamamı dağıt ve bittiğinde bana söyle.",
  "marketplace.plugin.openpanel.tagline": "Açık kaynaklı web ve ürün analitiği",
  "marketplace.plugin.openpanel.description":
    "OpenPanel, ajanların OpenPanel'de olayları, oturumları, profilleri, hunileri, elde tutmayı, en çok ziyaret edilen sayfaları ve yönlendirenleri sorgulamasına, panoları ve raporları okumasına olanak tanır. Bir okuma istemcisi tek bir projeyi görebilir. Bir kök istemci kuruluşun tüm projelerini görebilir ve panoları ile raporları da değiştirebilir. Settings → API Clients bölümündeki MCP belirteci tek bir Authorization başlığına girilir.",
  "marketplace.plugin.openpanel.app":
    "Olaylar, oturumlar, profiller, hunileri, elde tutma ve panolar, bir MCP belirteciyle OpenPanel'in MCP sunucusu üzerinden.",
  "marketplace.plugin.openpanel.prompt.overview":
    "Son 7 günde kaç ziyaretçimiz ve oturumumuz oldu? Önceki haftayla karşılaştır.",
  "marketplace.plugin.openpanel.prompt.funnel": "Son 30 günün kayıt hunisini ve en büyük düşüşün olduğu adımı göster.",
  "marketplace.plugin.openpanel.prompt.retention": "Bu ay kaydolan kullanıcıların haftalık elde tutma oranı nedir?",
  "marketplace.plugin.bulkpublish.tagline": "Sosyal medya zamanlama",
  "marketplace.plugin.bulkpublish.description":
    "BulkPublish, ajanların bağlı sosyal medya kanallarınızı listelemesine, görsel ve video yüklemesine, Instagram, TikTok, YouTube, LinkedIn, X ve Pinterest gibi 15 ağda gönderi taslağı hazırlamasına, zamanlamasına veya yayımlamasına olanak tanır. Ajanlar ayrıca gönderi analitiğini okuyabilir, Gelen Kutusu'ndaki yorumları, doğrudan mesajları ve incelemeleri okuyup yanıtlayabilir. BulkPublish hesabınızda tarayıcı üzerinden oturum açın. Ajanlar bir gönderiyi hemen yayımlayabilir; bu yüzden onaylamadan önce her gönderiyi gözden geçirin.",
  "marketplace.plugin.bulkpublish.app":
    "Kanallar, gönderiler, medya, analitik ve Gelen Kutusu, tarayıcıyla oturum açarak BulkPublish'in MCP sunucusu üzerinden.",
  "marketplace.plugin.bulkpublish.prompt.channels": "BulkPublish'e hangi sosyal medya kanalları bağlı?",
  "marketplace.plugin.bulkpublish.prompt.week": "Gelecek hafta için hangi gönderiler zamanlanmış?",
  "marketplace.plugin.bulkpublish.prompt.draft":
    "Yeni sürümümüz hakkında bir LinkedIn gönderisi taslağı hazırla ama zamanlama.",
  "marketplace.plugin.1inch.tagline": "API belgeleri ve SDK örnekleri",
  "marketplace.plugin.1inch.description":
    "1inch, ajanların 1inch Business API belgelerinde arama yapmasına ve takaslar, limit emirleri ve diğer entegrasyonlar için SDK kod örneklerini okumasına olanak tanır. Belge araması ve SDK örnekleri için hesap veya anahtar gerekmez.",
  "marketplace.plugin.1inch.app": "1inch belge araması ve SDK örnekleri, oturum açmadan 1inch MCP sunucusu üzerinden.",
  "marketplace.plugin.1inch.prompt.swapApi":
    "1inch API ile takas fiyat teklifini nasıl alırım? İstek parametrelerini göster.",
  "marketplace.plugin.1inch.prompt.sdkExample": "Limit emri oluşturmak için SDK örneğini göster.",
  "marketplace.plugin.1inch.prompt.chains": "1inch Swap API hangi zincirleri destekliyor?",
  "marketplace.plugin.21st.tagline": "React arayüz bileşen kataloğu",
  "marketplace.plugin.21st.description":
    "21st, ajanların React arayüz bileşenlerinden oluşan bir katalogda arama yapmasına ve seçilen bileşenleri projeye eklemesine olanak tanır. Her kullanıcı tarayıcı üzerinden kendi 21st hesabında oturum açar.",
  "marketplace.plugin.21st.app":
    "Arayüz bileşeni arama ve yükleme, tarayıcıyla oturum açarak 21st'in MCP sunucusu üzerinden.",
  "marketplace.plugin.21st.prompt.pricingTable": "Bu açılış sayfasına uyan bir fiyat tablosu bileşeni bul.",
  "marketplace.plugin.21st.prompt.navbar": "Üst bilgiye duyarlı bir gezinti çubuğu bileşeni ekle.",
  "marketplace.plugin.21st.prompt.compare": "Üç tarih seçici bileşeni göster ve özelliklerini (props) karşılaştır.",
  "marketplace.plugin.2chat.tagline": "WhatsApp, SMS ve ses",
  "marketplace.plugin.2chat.description":
    "2Chat, ajanların WhatsApp ve SMS konuşmalarını okumasına, kişileri bulup eklemesine ve oturum açan hesabın 2Chat numaraları üzerinden yanıt taslağı hazırlamasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi 2Chat hesabında oturum açar.",
  "marketplace.plugin.2chat.app":
    "WhatsApp, SMS, kişi ve arama araçları, tarayıcıyla oturum açarak 2Chat'in MCP sunucusu üzerinden.",
  "marketplace.plugin.2chat.prompt.unread": "Henüz yanıt verilmemiş WhatsApp konuşmalarını özetle.",
  "marketplace.plugin.2chat.prompt.contact": "Ana Ruiz için telefon numarası ve şirketiyle bir kişi ekle.",
  "marketplace.plugin.2chat.prompt.draftReply":
    "Bu müşterinin teslimat tarihiyle ilgili son mesajına bir yanıt taslağı hazırla.",
  "marketplace.plugin.adobeAnalytics.tagline": "Web analitiği raporları ve segmentler",
  "marketplace.plugin.adobeAnalytics.description":
    "Adobe Analytics, ajanların rapor setlerini, boyutları, metrikleri, segmentleri ve Workspace projelerini bulmasına, sıralı ve eğilim raporları çalıştırmasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Adobe ID'siyle oturum açar ve bir kuruluş seçer. Önce bir Adobe yöneticisi hesaba MCP Read-only Access veya MCP Full Access vermelidir. MCP Full Access ile ajanlar ayrıca segmentler, hesaplanmış metrikler, tarih aralıkları ve Workspace projeleri oluşturup güncelleyebilir.",
  "marketplace.plugin.adobeAnalytics.app":
    "Rapor setleri, raporlar, segmentler ve Workspace projeleri, tarayıcıyla oturum açarak Adobe'nin MCP sunucusu üzerinden.",
  "marketplace.plugin.adobeAnalytics.prompt.topPages": "Geçen hafta en çok hangi sayfalar ziyaret aldı?",
  "marketplace.plugin.adobeAnalytics.prompt.trend": "Bu ayın günlük siparişlerini göster ve geçen ayla karşılaştır.",
  "marketplace.plugin.adobeAnalytics.prompt.segment":
    "Mobil ziyaretçiler için hangi segmentlerimiz var ve nasıl tanımlanmışlar?",
  "marketplace.plugin.adspirer.tagline": "Reklam kampanyası raporlama",
  "marketplace.plugin.adspirer.description":
    "Adspirer, ajanların kullanıcının Adspirer'da bağladığı Google Ads, Meta Ads, LinkedIn Ads ve TikTok Ads hesaplarında kampanya performansını okumasına ve kampanya değişiklikleri taslağı hazırlamasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Adspirer hesabında oturum açar.",
  "marketplace.plugin.adspirer.app":
    "Reklam hesabı raporlama ve kampanya yönetimi, tarayıcıyla oturum açarak Adspirer'ın MCP sunucusu üzerinden.",
  "marketplace.plugin.adspirer.prompt.weekly":
    "Google Ads kampanyalarım geçen hafta bir önceki haftaya göre nasıl performans gösterdi?",
  "marketplace.plugin.adspirer.prompt.waste":
    "Bu ay en çok harcama yapan ama dönüşüm getirmeyen anahtar kelimeler hangileri?",
  "marketplace.plugin.adspirer.prompt.draftAds":
    "Bahar indirimi kampanyası için üç yeni reklam başlığı taslağı hazırla.",
  "marketplace.plugin.affinity.tagline": "Anlaşma odaklı ilişki CRM'i",
  "marketplace.plugin.affinity.description":
    "Affinity, ajanların kişileri, şirketleri ve fırsatları aramasına, notları ve etkileşim geçmişini okumasına ve oturum açan hesabın CRM'indeki listeleri güncellemesine olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Affinity hesabında oturum açar.",
  "marketplace.plugin.affinity.app":
    "CRM arama, notlar ve liste güncellemeleri, tarayıcıyla oturum açarak Affinity'nin MCP sunucusu üzerinden.",
  "marketplace.plugin.affinity.prompt.whoKnows": "Ekibimde bu şirketle en güçlü bağlantısı olan kim?",
  "marketplace.plugin.affinity.prompt.pipeline":
    "İlişki hattı listemde 30 gündür iletişim kurulmamış anlaşmaları özetle.",
  "marketplace.plugin.affinity.prompt.meetingPrep":
    "Notlarımıza ve geçmiş e-postalarımıza göre bu kurucu hakkında kısa bir özet hazırla.",
  "marketplace.plugin.agentmail.tagline": "Ajanlar için e-posta gelen kutuları",
  "marketplace.plugin.agentmail.description":
    "AgentMail, ajanların e-posta gelen kutuları oluşturmasına, konuşma dizilerini okumasına ve bu gelen kutularından mesaj taslağı hazırlayıp göndermesine olanak tanır. Her kullanıcı tarayıcı üzerinden kendi AgentMail hesabında oturum açar.",
  "marketplace.plugin.agentmail.app":
    "Gelen kutusu, konuşma dizisi ve mesaj araçları, tarayıcıyla oturum açarak AgentMail'in MCP sunucusu üzerinden.",
  "marketplace.plugin.agentmail.prompt.newInbox": "Destek ajanı için bir gelen kutusu oluştur.",
  "marketplace.plugin.agentmail.prompt.summarize": "Destek gelen kutusundaki okunmamış konuşma dizilerini özetle.",
  "marketplace.plugin.agentmail.prompt.draft": "Faturalama dizisindeki en son mesaja yanıt taslağı hazırla.",
  "marketplace.plugin.ahrefs.tagline": "SEO ve anahtar kelime verileri",
  "marketplace.plugin.ahrefs.description":
    "Ahrefs, ajanların Ahrefs verileriyle anahtar kelimeleri, geri bağlantıları, organik trafiği ve rakip siteleri araştırmasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Ahrefs hesabında oturum açar.",
  "marketplace.plugin.ahrefs.app":
    "Anahtar kelime, geri bağlantı ve site araştırması, tarayıcıyla oturum açarak Ahrefs'in MCP sunucusu üzerinden.",
  "marketplace.plugin.ahrefs.prompt.keywords":
    "Ev tipi espresso makineleriyle ilgili zorluk düzeyi düşük anahtar kelimeler bul.",
  "marketplace.plugin.ahrefs.prompt.competitors": "Bu rakibe en çok organik trafiği hangi sayfalar getiriyor?",
  "marketplace.plugin.ahrefs.prompt.backlinks": "Son 30 günde sitemize gelen yeni geri bağlantıları listele.",
  "marketplace.plugin.airwallex.tagline": "İşletme hesapları ve kartlar",
  "marketplace.plugin.airwallex.description":
    "Airwallex, ajanların bakiyeleri ve işlemleri okumasına, nakit akışı raporları oluşturmasına, alıcılar eklemesine ve oturum açan kullanıcının canlı hesabında kart düzenlemesine olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Airwallex hesabında oturum açar.",
  "marketplace.plugin.airwallex.app":
    "Bakiyeler, işlemler, raporlar, alıcılar ve kartlar, tarayıcıyla oturum açarak Airwallex'in MCP sunucusu üzerinden.",
  "marketplace.plugin.airwallex.prompt.balances": "Bugün her para birimindeki bakiyelerim nedir?",
  "marketplace.plugin.airwallex.prompt.cashflow": "Geçen ay için bir nakit akışı raporu hazırla.",
  "marketplace.plugin.airwallex.prompt.cardSpend": "Bu çeyrekte en çok harcama yapılan kartlar hangileri?",
  "marketplace.plugin.akiflow.tagline": "Görevler ve takvim planlama",
  "marketplace.plugin.akiflow.description":
    "Akiflow, ajanların görevleri okumasına ve eklemesine, günü planlamasına ve oturum açan hesaptaki takvim etkinliklerini kontrol etmesine olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Akiflow hesabında oturum açar.",
  "marketplace.plugin.akiflow.app":
    "Görev, takvim ve planlama araçları, tarayıcıyla oturum açarak Akiflow'un MCP sunucusu üzerinden.",
  "marketplace.plugin.akiflow.prompt.today": "Bugün için planımda ne var?",
  "marketplace.plugin.akiflow.prompt.addTask": "Cuma sabahı için sözleşme taslağını gözden geçirme görevi ekle.",
  "marketplace.plugin.akiflow.prompt.freeTime": "Bu hafta derin çalışma için iki saatlik boş zamanım nerede var?",
  "marketplace.plugin.aleph.tagline": "FP&A için finansal veriler",
  "marketplace.plugin.aleph.description":
    "Aleph, ajanların oturum açan kullanıcının Aleph çalışma alanındaki finansal verileri, raporları ve modelleri sorgulamasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Aleph hesabında oturum açar.",
  "marketplace.plugin.aleph.app":
    "Finansal veri ve rapor sorguları, tarayıcıyla oturum açarak Aleph'in MCP sunucusu üzerinden.",
  "marketplace.plugin.aleph.prompt.variance": "Geçen çeyrek için bütçe ile gerçekleşen arasındaki sapmayı açıkla.",
  "marketplace.plugin.aleph.prompt.burn": "Son altı ay için aylık nakit yakma hızımız nedir?",
  "marketplace.plugin.aleph.prompt.boardSummary":
    "Yönetim kurulu paketi için gelir ve kâr marjı eğilimlerinin bir özetini hazırla.",
  "marketplace.plugin.algolia.tagline": "Arama dizini yönetimi",
  "marketplace.plugin.algolia.description":
    "Algolia, ajanların dizinlerde arama yapmasına, dizin ayarlarını okuyup güncellemesine ve oturum açan kullanıcının erişebildiği uygulamalarda arama analitiğini kontrol etmesine olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Algolia hesabında oturum açar.",
  "marketplace.plugin.algolia.app":
    "Dizin arama, ayarlar ve analitik, tarayıcıyla oturum açarak Algolia'nın MCP sunucusu üzerinden.",
  "marketplace.plugin.algolia.prompt.noResults": "Geçen hafta hangi arama sorguları sonuç döndürmedi?",
  "marketplace.plugin.algolia.prompt.settings":
    "Ürünler dizininin aranabilir özniteliklerini ve sıralama ayarlarını göster.",
  "marketplace.plugin.algolia.prompt.testQuery": "Ürünler dizininde 'running shoes' ara ve sıralamayı açıkla.",
  "marketplace.plugin.allo.tagline": "İş telefonu ve SMS",
  "marketplace.plugin.allo.description":
    "Allo, ajanların arama dökümlerini ve SMS'leri okumasına, kişileri bulup güncellemesine ve oturum açan çalışma alanında kısa mesaj taslağı hazırlamasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Allo hesabında oturum açar.",
  "marketplace.plugin.allo.app":
    "Arama, SMS ve kişi araçları, tarayıcıyla oturum açarak Allo'nun MCP sunucusu üzerinden.",
  "marketplace.plugin.allo.prompt.missed": "Bugün hangi aramaları kaçırdım ve arayanlar ne istiyordu?",
  "marketplace.plugin.allo.prompt.transcript": "Bu müşteriyle yaptığım son aramayı özetle.",
  "marketplace.plugin.allo.prompt.contact": "Tom Becker'ın kişi kaydını yeni şirket adıyla güncelle.",
  "marketplace.plugin.alphavantage.tagline": "Hisse senedi ve piyasa verileri",
  "marketplace.plugin.alphavantage.description":
    "Alpha Vantage, ajanların hisse senedi fiyatlarına, şirket temel verilerine, döviz ve kripto kurlarına, ekonomik göstergelere ve teknik göstergelere bakmasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Alpha Vantage hesabında oturum açar.",
  "marketplace.plugin.alphavantage.app":
    "Piyasa fiyatları, temel veriler ve göstergeler, tarayıcıyla oturum açarak Alpha Vantage'ın MCP sunucusu üzerinden.",
  "marketplace.plugin.alphavantage.prompt.quote": "MSFT için son fiyat ve günlük değişim nedir?",
  "marketplace.plugin.alphavantage.prompt.earnings": "AAPL ve GOOGL'un son dört çeyreklik kazançlarını karşılaştır.",
  "marketplace.plugin.alphavantage.prompt.rsi": "NVDA için son bir ayın 14 günlük RSI'ını göster.",
  "marketplace.plugin.amplemarket.tagline": "Satış potansiyel müşteri araştırması ve zenginleştirme",
  "marketplace.plugin.amplemarket.description":
    "Amplemarket, ajanların olası müşterileri bulmasına ve araştırmasına, şirketleri ve kişileri zenginleştirmesine, ulaşma faaliyetlerini gözden geçirmesine ve oturum açan hesaptaki listelere olası müşteri eklemesine olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Amplemarket hesabında oturum açar.",
  "marketplace.plugin.amplemarket.app":
    "Olası müşteri arama, zenginleştirme ve ulaşma verileri, tarayıcıyla oturum açarak Amplemarket'in MCP sunucusu üzerinden.",
  "marketplace.plugin.amplemarket.prompt.findLeads":
    "Almanya'daki 200 ila 1.000 çalışanlı lojistik şirketlerinin finans müdürlerini bul.",
  "marketplace.plugin.amplemarket.prompt.account":
    "Bu şirketi araştır: teknoloji yığını, son işe alımlar ve finansman.",
  "marketplace.plugin.amplemarket.prompt.touchpoints": "Bu e-posta adresiyle geçmişte hangi temaslarımız oldu?",
  "marketplace.plugin.amplitude.tagline": "Ürün analitiği",
  "marketplace.plugin.amplitude.description":
    "Amplitude, ajanların oturum açan kullanıcının erişebildiği projelerde olayları, grafikleri, panoları ve deneyleri sorgulamasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Amplitude hesabında oturum açar.",
  "marketplace.plugin.amplitude.app":
    "Ürün analitiği sorguları ve grafikleri, tarayıcıyla oturum açarak Amplitude'un MCP sunucusu üzerinden.",
  "marketplace.plugin.amplitude.prompt.retention": "Son sürümden sonra ilk hafta elde tutma oranı nasıl değişti?",
  "marketplace.plugin.amplitude.prompt.funnel": "Kullanıcılar kayıt hunisinde nerede ayrılıyor?",
  "marketplace.plugin.amplitude.prompt.experiment": "Devam eden ödeme deneyinin sonuçlarını özetle.",
  "marketplace.plugin.ando.tagline": "Ajanlarla ekip sohbeti",
  "marketplace.plugin.ando.description":
    "Ando, ajanların bir çalışma alanına üye olarak katılmasına, kanalları ve konuşma dizilerini okumasına ve mesaj göndermesine olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Ando hesabında oturum açar.",
  "marketplace.plugin.ando.app":
    "Kanal, konuşma dizisi ve mesaj araçları, tarayıcıyla oturum açarak Ando'nun MCP sunucusu üzerinden.",
  "marketplace.plugin.ando.prompt.catchUp": "Bugün ürün kanalında neler olduğunu özetle.",
  "marketplace.plugin.ando.prompt.mentions": "Beni anan ve hâlâ yanıt bekleyen konuşma dizileri hangileri?",
  "marketplace.plugin.ando.prompt.draftUpdate": "Lansman dizisi için bir durum güncellemesi taslağı hazırla.",
  "marketplace.plugin.apify.tagline": "Web kazıma ve otomasyon",
  "marketplace.plugin.apify.description":
    "Apify, ajanların Apify Store'da arama yapmasına, web verilerini kazıyan ve çıkaran Actor'ları çalıştırmasına ve sonuçları okumasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Apify hesabında oturum açar.",
  "marketplace.plugin.apify.app":
    "Actor arama, çalıştırmalar ve veri kümesi sonuçları, tarayıcıyla oturum açarak Apify'ın MCP sunucusu üzerinden.",
  "marketplace.plugin.apify.prompt.findActor": "Google Haritalar'dan yorumları çıkaran bir Actor bul.",
  "marketplace.plugin.apify.prompt.scrape": "Bu kategori sayfasındaki ürün adlarını ve fiyatlarını kazı.",
  "marketplace.plugin.apify.prompt.lastRun": "Son Actor çalıştırmamın sonuçlarını göster.",
  "marketplace.plugin.apollo.tagline": "B2B kişiler ve potansiyel müşteri arama",
  "marketplace.plugin.apollo.description":
    "Apollo, ajanların B2B kişilerini ve şirketlerini aramasına, kayıtları zenginleştirmesine ve oturum açan hesaptaki dizileri (sequence) gözden geçirmesine olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Apollo hesabında oturum açar.",
  "marketplace.plugin.apollo.app":
    "Kişi arama, zenginleştirme ve diziler, tarayıcıyla oturum açarak Apollo'nun MCP sunucusu üzerinden.",
  "marketplace.plugin.apollo.prompt.findContacts":
    "Londra'daki fintech şirketlerinin mühendislik başkan yardımcılarını bul.",
  "marketplace.plugin.apollo.prompt.enrich": "Bu şirket listesini büyüklük, sektör ve konum bilgileriyle zenginleştir.",
  "marketplace.plugin.apollo.prompt.sequences": "Bu ay hangi dizilerimin yanıt oranı en iyiydi?",
  "marketplace.plugin.artie.tagline": "Gerçek zamanlı veri hatları",
  "marketplace.plugin.artie.description":
    "Artie, ajanların oturum açan hesabın gerçek zamanlı veritabanı çoğaltma hatlarını oluşturmasına, kontrol etmesine ve yönetmesine olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Artie hesabında oturum açar.",
  "marketplace.plugin.artie.app":
    "Hat kurulumu, durumu ve yönetimi, tarayıcıyla oturum açarak Artie'nin MCP sunucusu üzerinden.",
  "marketplace.plugin.artie.prompt.status": "Hatlarımdan hangilerinde şu anda hata veya gecikme var?",
  "marketplace.plugin.artie.prompt.tables": "Postgres hattının Snowflake'e çoğalttığı tabloları listele.",
  "marketplace.plugin.artie.prompt.newPipeline": "MySQL veritabanımızdan BigQuery'ye bir hat kurmama yardım et.",
  "marketplace.plugin.atlan.tagline": "Veri kataloğu ve soy ağacı",
  "marketplace.plugin.atlan.description":
    "Atlan, ajanların veri varlıklarını aramasına, soy ağacını (lineage) ve sahipliği okumasına ve oturum açan kullanıcının izinleriyle varlık meta verilerini güncellemesine olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Atlan hesabında oturum açar.",
  "marketplace.plugin.atlan.app":
    "Varlık arama, soy ağacı ve meta veriler, tarayıcıyla oturum açarak Atlan'ın MCP sunucusu üzerinden.",
  "marketplace.plugin.atlan.prompt.findTable": "Onaylı gelir rakamlarını hangi tablo tutuyor?",
  "marketplace.plugin.atlan.prompt.lineage": "Aylık müşteri kaybı panosunun yukarı akış soy ağacını göster.",
  "marketplace.plugin.atlan.prompt.owner": "Siparişler tablosunun sahibi kim ve hangi panolar onu kullanıyor?",
  "marketplace.plugin.attio.tagline": "CRM kayıtları ve anlaşmalar",
  "marketplace.plugin.attio.description":
    "Attio, ajanların oturum açan hesabın çalışma alanında kayıtları aramasına, anlaşmaları güncellemesine, not kaydetmesine ve görev oluşturmasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Attio hesabında oturum açar.",
  "marketplace.plugin.attio.app":
    "Kayıt arama, anlaşma güncellemeleri, notlar ve görevler, tarayıcıyla oturum açarak Attio'nun MCP sunucusu üzerinden.",
  "marketplace.plugin.attio.prompt.staleDeals": "Hangi açık anlaşmalarda son iki haftada hiç hareket olmadı?",
  "marketplace.plugin.attio.prompt.logNote": "Acme anlaşmasına bugünkü görüşmenin maddeleriyle bir not ekle.",
  "marketplace.plugin.attio.prompt.followUp": "Bu kişiyle gelecek salı takip etmek için bir görev oluştur.",
  "marketplace.plugin.awsKnowledge.tagline": "AWS belgelerinde arama",
  "marketplace.plugin.awsKnowledge.description":
    "AWS Knowledge, ajanların güncel AWS belgelerinde arama yapıp okumasına ve hangi hizmetlerin ve özelliklerin hangi AWS Bölgesi'nde kullanılabildiğini kontrol etmesine olanak tanır. Hesap veya anahtar gerektirmez.",
  "marketplace.plugin.awsKnowledge.app":
    "AWS belge arama ve bölgesel kullanılabilirlik, oturum açmadan AWS Knowledge MCP sunucusu üzerinden.",
  "marketplace.plugin.awsKnowledge.prompt.region": "Amazon Bedrock eu-central-1'de kullanılabilir mi?",
  "marketplace.plugin.awsKnowledge.prompt.bestPractice": "AWS belgeleri S3 kovası erişim denetimi için ne öneriyor?",
  "marketplace.plugin.awsKnowledge.prompt.limits":
    "Lambda eşzamanlılık sınırları varsayılan olarak nedir ve nasıl artırırım?",
  "marketplace.plugin.base44.tagline": "Yapay zekâ uygulama oluşturucu",
  "marketplace.plugin.base44.description":
    "Base44, ajanların Base44 projeleri oluşturup yönetmesine, bir uygulamanın kodunu kendi korumalı alanında düzenlemesine ve Base44 platform API'sini çağırmasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Base44 hesabında oturum açar.",
  "marketplace.plugin.base44.app":
    "Proje, uygulama kodu ve platform araçları, tarayıcıyla oturum açarak Base44'ün MCP sunucusu üzerinden.",
  "marketplace.plugin.base44.prompt.listApps":
    "Base44 uygulamalarımı ve her birinin en son ne zaman değiştiğini listele.",
  "marketplace.plugin.base44.prompt.newApp": "Toplantı odası rezervasyonu için bir Base44 uygulaması oluştur.",
  "marketplace.plugin.base44.prompt.fix": "Uygulamamın kayıt sayfasındaki form doğrulamasını düzelt.",
  "marketplace.plugin.basecamp.tagline": "Projeler, yapılacaklar ve mesajlar",
  "marketplace.plugin.basecamp.description":
    "Basecamp, ajanların oturum açan kullanıcının zaten sahip olduğu erişimle projeleri ve mesaj dizilerini okumasına, yapılacaklar eklemesine ve güncelleme göndermesine olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Basecamp hesabında oturum açar.",
  "marketplace.plugin.basecamp.app":
    "Proje, yapılacaklar ve mesaj araçları, tarayıcıyla oturum açarak Basecamp'in MCP sunucusu üzerinden.",
  "marketplace.plugin.basecamp.prompt.catchUp": "Bu hafta web sitesi yeniden tasarım projesinde olanları bana özetle.",
  "marketplace.plugin.basecamp.prompt.overdue": "Bana atanan yapılacaklardan hangilerinin süresi geçti?",
  "marketplace.plugin.basecamp.prompt.addTodo":
    "Perşembeye kadar lansman kontrol listesini gözden geçirmek için bir yapılacak ekle.",
  "marketplace.plugin.beehiiv.tagline": "Bülten gönderileri ve aboneler",
  "marketplace.plugin.beehiiv.description":
    "beehiiv, ajanların oturum açan hesabın yayınlarındaki gönderileri, aboneleri ve performans verilerini okumasına ve gönderi taslağı hazırlamasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi beehiiv hesabında oturum açar.",
  "marketplace.plugin.beehiiv.app":
    "Gönderi, abone ve analitik araçları, tarayıcıyla oturum açarak beehiiv'in MCP sunucusu üzerinden.",
  "marketplace.plugin.beehiiv.prompt.topPosts":
    "Son on gönderimden hangileri en iyi açılma ve tıklama oranlarına sahip?",
  "marketplace.plugin.beehiiv.prompt.growth": "Abone sayım bu ay nasıl değişti ve hangi kaynaklardan?",
  "marketplace.plugin.beehiiv.prompt.draftPost": "Yeni fiyatlandırmamızı duyuran bir gönderi taslağı hazırla.",
  "marketplace.plugin.betterstack.tagline": "Çalışma süresi, günlükler ve olaylar",
  "marketplace.plugin.betterstack.description":
    "Better Stack, ajanların oturum açan ekipte izleyicileri ve olayları kontrol etmesine, günlükleri ve metrikleri sorgulamasına ve nöbet çizelgelerini okumasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Better Stack hesabında oturum açar.",
  "marketplace.plugin.betterstack.app":
    "İzleyici, olay ve günlük araçları, tarayıcıyla oturum açarak Better Stack'in MCP sunucusu üzerinden.",
  "marketplace.plugin.betterstack.prompt.incidents": "Hangi olaylar açık ve nedenleri neler?",
  "marketplace.plugin.betterstack.prompt.errors": "Son bir saatte API günlüklerindeki en sık görülen hataları bul.",
  "marketplace.plugin.betterstack.prompt.onCall": "Bu hafta sonu nöbetçi kim?",
  "marketplace.plugin.bird.tagline": "E-posta, SMS ve WhatsApp API'leri",
  "marketplace.plugin.bird.description":
    "Bird, ajanların oturum açan hesabın çalışma alanında e-posta, SMS ve WhatsApp mesajı göndermesine, alan adlarını doğrulamasına, numaraları yönetmesine ve mesaj teslimini incelemesine olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Bird hesabında oturum açar.",
  "marketplace.plugin.bird.app":
    "Mesajlaşma, alan adı, numara ve teslim araçları, tarayıcıyla oturum açarak Bird'ün MCP sunucusu üzerinden.",
  "marketplace.plugin.bird.prompt.delivery": "Bu adrese giden son parola sıfırlama e-postası neden başarısız oldu?",
  "marketplace.plugin.bird.prompt.domain":
    "Gönderim alan adımızın DNS kayıtlarını kontrol et ve neyin eksik olduğunu söyle.",
  "marketplace.plugin.bird.prompt.testSms": "Yeni şablonla kendi numarama bir test SMS'i gönder.",
  "marketplace.plugin.blotato.tagline": "Sosyal medya yayınlama",
  "marketplace.plugin.blotato.description":
    "Blotato, ajanların kullanıcının Blotato'da bağladığı sosyal hesaplara gönderi taslağı hazırlamasına, zamanlamasına ve yayımlamasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Blotato hesabında oturum açar.",
  "marketplace.plugin.blotato.app":
    "Gönderi taslağı hazırlama, zamanlama ve yayımlama, tarayıcıyla oturum açarak Blotato'nun MCP sunucusu üzerinden.",
  "marketplace.plugin.blotato.prompt.draftThread": "Bu blog yazısından bir LinkedIn gönderisi taslağı hazırla.",
  "marketplace.plugin.blotato.prompt.schedule": "Bu gönderiyi X hesabımda salı günü saat 9:00'a zamanla.",
  "marketplace.plugin.blotato.prompt.queue": "Bu hafta hangi gönderiler zamanlanmış?",
  "marketplace.plugin.brex.tagline": "Harcamalar, kartlar ve faturalar",
  "marketplace.plugin.brex.description":
    "Brex, ajanların oturum açan kullanıcının hesabında harcamalara, kullanıcılara, kartlara, banka işlemlerine ve faturalara bakmasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Brex hesabında oturum açar.",
  "marketplace.plugin.brex.app":
    "Harcama, kart, işlem ve fatura arama, tarayıcıyla oturum açarak Brex'in MCP sunucusu üzerinden.",
  "marketplace.plugin.brex.prompt.missingReceipts": "Bu ayki harcamalarımdan hangilerinin fişi eksik?",
  "marketplace.plugin.brex.prompt.teamSpend": "Geçen çeyrek için kart harcamalarını ekibe göre özetle.",
  "marketplace.plugin.brex.prompt.bills": "Önümüzdeki iki haftada hangi faturaların vadesi geliyor?",
  "marketplace.plugin.brightdata.tagline": "Web araması ve kazıma",
  "marketplace.plugin.brightdata.description":
    "Bright Data, ajanların Bright Data'nın engel aşma ve tarayıcı altyapısı üzerinden web'de arama yapmasına, sayfaları Markdown olarak okumasına ve herkese açık sitelerden yapılandırılmış veri toplamasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Bright Data hesabında oturum açar ve istekler o hesabın kotasını kullanır.",
  "marketplace.plugin.brightdata.app":
    "Web araması, sayfa kazıma ve yapılandırılmış web verileri, tarayıcıyla oturum açarak Bright Data'nın MCP sunucusu üzerinden.",
  "marketplace.plugin.brightdata.prompt.search": "Bu ürünün son yorumlarını web'de ara ve özetle.",
  "marketplace.plugin.brightdata.prompt.scrape": "Bu sayfayı Markdown olarak oku ve gösterdiği fiyatları listele.",
  "marketplace.plugin.brightdata.prompt.compare":
    "Bu üç rakibin herkese açık fiyat sayfalarını topla ve planları karşılaştır.",
  "marketplace.plugin.browserless.tagline": "Ajanlar için bulut tarayıcıları",
  "marketplace.plugin.browserless.description":
    "Browserless, ajanların barındırılan bir tarayıcıda sayfa açmasına, içeriklerini okumasına, ekran görüntüsü almasına ve PDF oluşturmasına olanak tanır; JavaScript gerektiren sitelerde de çalışır. Her kullanıcı tarayıcı üzerinden kendi Browserless hesabında oturum açar.",
  "marketplace.plugin.browserless.app":
    "Barındırılan tarayıcı oturumları, sayfa içeriği, ekran görüntüleri ve PDF'ler, tarayıcıyla oturum açarak Browserless'in MCP sunucusu üzerinden.",
  "marketplace.plugin.browserless.prompt.readPage": "Bu sayfayı bir tarayıcıda aç ve bana ana metnini ver.",
  "marketplace.plugin.browserless.prompt.screenshot": "Fiyatlandırma sayfamızın tam sayfa ekran görüntüsünü al.",
  "marketplace.plugin.browserless.prompt.pdf": "Bu makalenin PDF'ini oluştur.",
  "marketplace.plugin.buffer.tagline": "Sosyal medya zamanlama",
  "marketplace.plugin.buffer.description":
    "Buffer, ajanların bağlı kanalları, gönderi kuyruğunu, taslakları ve fikirleri okumasına, gönderi analitiğini okumasına ve gönderi taslağı hazırlamasına, zamanlamasına veya düzenlemesine olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Buffer hesabında oturum açar.",
  "marketplace.plugin.buffer.app":
    "Kanallar, kuyruk, taslaklar, fikirler ve gönderi analitiği, tarayıcıyla oturum açarak Buffer'ın MCP sunucusu üzerinden.",
  "marketplace.plugin.buffer.prompt.queue": "Bu hafta Buffer kuyruğumda ne var?",
  "marketplace.plugin.buffer.prompt.draft":
    "Yeni sürümümüz hakkında bir LinkedIn gönderisi taslağı hazırla ve Buffer taslağı olarak kaydet.",
  "marketplace.plugin.buffer.prompt.analytics": "Geçen aydan hangi gönderilerim en çok etkileşim aldı?",
  "marketplace.plugin.buildkite.tagline": "CI hatları ve derlemeler",
  "marketplace.plugin.buildkite.description":
    "Buildkite, ajanların oturum açan hesabın kuruluşlarında hatları, derlemeleri, işleri, günlükleri ve test sonuçlarını okumasına ve bir derlemenin neden başarısız olduğunu bulmasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Buildkite hesabında oturum açar.",
  "marketplace.plugin.buildkite.app":
    "Hatlar, derlemeler, iş günlükleri ve test sonuçları, tarayıcıyla oturum açarak Buildkite'ın MCP sunucusu üzerinden.",
  "marketplace.plugin.buildkite.prompt.failedBuild": "main üzerindeki son derleme neden başarısız oldu?",
  "marketplace.plugin.buildkite.prompt.flaky": "Son bir haftalık derlemelerde hangi testler en sık başarısız oldu?",
  "marketplace.plugin.buildkite.prompt.status": "Bu dalın açık derlemelerinin durumunu göster.",
  "marketplace.plugin.calendly.tagline": "Zamanlama ve müsaitlik",
  "marketplace.plugin.calendly.description":
    "Calendly, ajanların müsaitliği kontrol etmesine, planlanmış etkinliklere ve davetlilere bakmasına, etkinlik türlerini ve rezervasyon bağlantılarını yönetmesine olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Calendly hesabında oturum açar.",
  "marketplace.plugin.calendly.app":
    "Müsaitlik, planlanmış etkinlikler ve rezervasyon bağlantıları, tarayıcıyla oturum açarak Calendly'nin MCP sunucusu üzerinden.",
  "marketplace.plugin.calendly.prompt.week": "Bu hafta hangi Calendly toplantılarım var?",
  "marketplace.plugin.calendly.prompt.availability": "Perşembe günü 30 dakikalık bir toplantı için ne zaman müsaitim?",
  "marketplace.plugin.calendly.prompt.link": "Tanışma görüşmesi etkinlik türümün rezervasyon bağlantısını ver.",
  "marketplace.plugin.cartesia.tagline": "Konuşma ve sesler",
  "marketplace.plugin.cartesia.description":
    "Cartesia, ajanların metni konuşmaya dönüştürmesine, sesi yazıya dökmesine ve sesleri listelemesine, klonlamasına ve yerelleştirmesine olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Cartesia hesabında oturum açar ve her üretim o hesabın kredilerini kullanır.",
  "marketplace.plugin.cartesia.app":
    "Metinden konuşmaya, yazıya dökme ve ses yönetimi, tarayıcıyla oturum açarak Cartesia'nın MCP sunucusu üzerinden.",
  "marketplace.plugin.cartesia.prompt.speech": "Bu paragrafı sıcak bir Cartesia sesiyle sesli oku ve bana sesi ver.",
  "marketplace.plugin.cartesia.prompt.voices": "Almanca konuşan Cartesia seslerini listele.",
  "marketplace.plugin.cartesia.prompt.transcribe": "Bu ses dosyasını yazıya dök.",
  "marketplace.plugin.circleback.tagline": "Toplantı notları ve dökümler",
  "marketplace.plugin.circleback.description":
    "Circleback, ajanların toplantılarda arama yapmasına, notları, dökümleri ve eylem maddelerini okumasına ve toplantılardaki kişilere ve şirketlere bakmasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Circleback hesabında oturum açar.",
  "marketplace.plugin.circleback.app":
    "Toplantılar, notlar, dökümler ve eylem maddeleri, tarayıcıyla oturum açarak Circleback'in MCP sunucusu üzerinden.",
  "marketplace.plugin.circleback.prompt.lastMeeting": "Acme ile yaptığım son toplantıyı ve eylem maddelerini özetle.",
  "marketplace.plugin.circleback.prompt.mentions":
    "Bu ayki toplantı dökümlerinde fiyatlandırmanın nerede konuşulduğunu bul.",
  "marketplace.plugin.circleback.prompt.openItems": "Bana atanan eylem maddelerinden hangileri hâlâ açık?",
  "marketplace.plugin.clarify.tagline": "Endüstriyel veriler ve sinyaller",
  "marketplace.plugin.clarify.description":
    "Clarify, ajanların oturum açan Clarify kuruluşunun endüstriyel verilerinden sinyalleri, zaman serilerini ve olayları okumasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Clarify hesabında oturum açar.",
  "marketplace.plugin.clarify.app":
    "Endüstriyel sinyaller, zaman serileri ve olaylar, tarayıcıyla oturum açarak Clarify'ın MCP sunucusu üzerinden.",
  "marketplace.plugin.clarify.prompt.trend": "Bu tesisteki sıcaklık sinyalleri son 24 saatte nasıl değişti?",
  "marketplace.plugin.clarify.prompt.anomalies": "Bu hafta hangi sinyaller normal aralığının dışına çıktı?",
  "marketplace.plugin.clarify.prompt.find": "Pompa basıncını ölçen sinyalleri bul.",
  "marketplace.plugin.clerk.tagline": "Kimlik doğrulama ve kullanıcılar",
  "marketplace.plugin.clerk.description":
    "Clerk, ajanların Clerk uygulamaları oluşturup yapılandırmasına, kimlik doğrulama ayarlarını görüntülemesine, kullanıcıları yönetmesine ve canlı örneklerin DNS kayıtlarını kontrol etmesine olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Clerk hesabında oturum açar.",
  "marketplace.plugin.clerk.app":
    "Uygulamalar, kimlik doğrulama ayarları ve kullanıcılar, tarayıcıyla oturum açarak Clerk'in MCP sunucusu üzerinden.",
  "marketplace.plugin.clerk.prompt.apps": "Clerk uygulamalarımı ve örneklerini listele.",
  "marketplace.plugin.clerk.prompt.signups": "Bu hafta geliştirme örneğime kimler kaydoldu?",
  "marketplace.plugin.clerk.prompt.dns": "Canlı örneğimin hâlâ hangi DNS kayıtlarına ihtiyacı var?",
  "marketplace.plugin.clickhouse.tagline": "Salt okunur ClickHouse Cloud sorguları",
  "marketplace.plugin.clickhouse.description":
    "ClickHouse Cloud, ajanların hizmetleri, veritabanlarını ve tabloları listelemesine, salt okunur SELECT sorguları çalıştırmasına ve yedekleri, ClickPipes'ı ve maliyetleri okumasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi ClickHouse Cloud hesabında oturum açar ve uzak MCP sunucusu her hizmet için açılmalıdır.",
  "marketplace.plugin.clickhouse.app":
    "Hizmetler, şemalar, salt okunur sorgular ve maliyetler, tarayıcıyla oturum açarak ClickHouse Cloud'un MCP sunucusu üzerinden.",
  "marketplace.plugin.clickhouse.prompt.tables": "Canlı hizmetimin analytics veritabanında hangi tablolar var?",
  "marketplace.plugin.clickhouse.prompt.query": "Geçen hafta günde kaç olay depoladık?",
  "marketplace.plugin.clickhouse.prompt.cost": "ClickHouse Cloud kuruluşum geçen ay ne kadar tuttu?",
  "marketplace.plugin.close.tagline": "Satış CRM'i",
  "marketplace.plugin.close.description":
    "Close, ajanların potansiyel müşterileri, kişileri ve fırsatları aramasına, etkinlik geçmişini okumasına, not ve görev kaydetmesine olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Close hesabında oturum açar ve erişim kapsamlarını oturum açarken seçer.",
  "marketplace.plugin.close.app":
    "Potansiyel müşteriler, kişiler, fırsatlar ve etkinlikler, tarayıcıyla oturum açarak Close'un MCP sunucusu üzerinden.",
  "marketplace.plugin.close.prompt.stale": "Hangi açık fırsatlarda son iki haftada hiç etkinlik olmadı?",
  "marketplace.plugin.close.prompt.lead": "Acme potansiyel müşterisinin geçmişini özetle.",
  "marketplace.plugin.close.prompt.note": "Bu potansiyel müşteriye bugünkü görüşmenin maddeleriyle bir not ekle.",
  "marketplace.plugin.cloudinary.tagline": "Görsel ve video varlıkları",
  "marketplace.plugin.cloudinary.description":
    "Cloudinary, ajanların görselleri, videoları ve dosyaları aramasına, yüklemesine, etiketlemesine ve düzenlemesine, dönüştürme URL'leri oluşturmasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Cloudinary hesabında oturum açar.",
  "marketplace.plugin.cloudinary.app":
    "Varlık arama, yükleme, etiketleme ve klasörler, tarayıcıyla oturum açarak Cloudinary'nin MCP sunucusu üzerinden.",
  "marketplace.plugin.cloudinary.prompt.find": "Cloudinary hesabımda summer etiketli ürün görsellerini bul.",
  "marketplace.plugin.cloudinary.prompt.upload": "Bu görseli marketing klasörüne yükle.",
  "marketplace.plugin.cloudinary.prompt.resize":
    "Bu görselin 800 piksel genişliğe yeniden boyutlandırılmış hâli için bir URL ver.",
  "marketplace.plugin.coda.tagline": "Belgeler, sayfalar ve tablolar",
  "marketplace.plugin.coda.description":
    "Coda, ajanların oturum açan hesabın çalışma alanında belgeleri, sayfaları ve tabloları okumasına ve yazmasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Coda hesabında oturum açar.",
  "marketplace.plugin.coda.app":
    "Belgeler, sayfalar ve tablolar, tarayıcıyla oturum açarak Coda'nın MCP sunucusu üzerinden.",
  "marketplace.plugin.coda.prompt.summary": "Coda'daki proje planı belgesini özetle.",
  "marketplace.plugin.coda.prompt.table": "Lansman takip tablosunda hangi satırlar hâlâ açık?",
  "marketplace.plugin.coda.prompt.page": "Bu belgede bugünkü toplantının notlarıyla yeni bir sayfa taslağı hazırla.",
  "marketplace.plugin.coingecko.tagline": "Kripto piyasa verileri",
  "marketplace.plugin.coingecko.description":
    "CoinGecko, ajanların CoinGecko API'sinden güncel ve geçmiş kripto fiyatlarını, piyasa değerini, işlem hacmini ve token verilerini okumasına olanak tanır. Herkese açık sunucu için hesap veya anahtar gerekmez.",
  "marketplace.plugin.coingecko.app":
    "Kripto fiyatları ve piyasa verileri, oturum açmadan CoinGecko MCP sunucusu üzerinden.",
  "marketplace.plugin.coingecko.prompt.price": "Bitcoin ve Ethereum'un güncel fiyatları EUR cinsinden nedir?",
  "marketplace.plugin.coingecko.prompt.topMovers":
    "İlk 100 coin içinde son 24 saatte en çok hareket edenler hangileri?",
  "marketplace.plugin.coingecko.prompt.history": "Solana'nın son 30 günlük günlük kapanış fiyatını göster.",
  "marketplace.plugin.coinmarketcap.tagline": "Kripto piyasa verileri ve haberleri",
  "marketplace.plugin.coinmarketcap.description":
    "CoinMarketCap, ajanların CoinMarketCap'ten kripto fiyatlarını, piyasa verilerini, teknik göstergeleri, zincir üstü metrikleri, piyasa duyarlılığını ve kripto haberlerini okumasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi CoinMarketCap hesabında oturum açar veya bir API anahtarıyla bağlanır. Ücretsiz hesap aylık kredi içerir. Araçlar yalnızca veri okur: işlem yapamaz veya fon taşıyamaz.",
  "marketplace.plugin.coinmarketcap.app":
    "Kripto fiyatları, piyasa verileri, göstergeler ve haberler, tarayıcıyla oturum açarak veya bir API anahtarıyla CoinMarketCap'in MCP sunucusu üzerinden.",
  "marketplace.plugin.coinmarketcap.prompt.price":
    "Bitcoin ve Ethereum'un güncel fiyatları nedir ve son 7 günde nasıl değiştiler?",
  "marketplace.plugin.coinmarketcap.prompt.market":
    "Bana bir piyasa özeti ver: toplam piyasa değeri, Bitcoin hâkimiyeti ve Fear and Greed endeksi.",
  "marketplace.plugin.coinmarketcap.prompt.rsi":
    "Solana için 14 günlük RSI ve MACD'yi göster ve ne önerdiklerini söyle.",
  "marketplace.plugin.convex.tagline": "Convex uygulama kurulum rehberi",
  "marketplace.plugin.convex.description":
    "Convex, ajanlara yeni bir uygulama başlatmak veya mevcut bir projeye Convex eklemek için Convex çalışma kılavuzunu ve ayrıca dizinler, sayfalama ve ölçekleme konusunda rehberlik verir. Bu rehberlik araçları için hesap veya anahtar gerekmez.",
  "marketplace.plugin.convex.app":
    "Convex uygulama kurulumu ve ölçekleme rehberi, oturum açmadan Convex MCP sunucusu üzerinden.",
  "marketplace.plugin.convex.prompt.newApp":
    "Oturum açmalı, ortak bir yapılacaklar listesi için yeni bir Convex uygulaması başlat.",
  "marketplace.plugin.convex.prompt.addConvex": "Convex'i mevcut bu React projesinin arka ucu olarak ekle.",
  "marketplace.plugin.convex.prompt.scaling":
    "Milyonlarca satıra büyüyen bir mesajlar tablosunu nasıl dizinlemeli ve sayfalamalıyım?",
  "marketplace.plugin.craft.tagline": "Notlar, belgeler ve görevler",
  "marketplace.plugin.craft.description":
    "Craft, ajanların kullanıcının onayladığı Craft alanındaki belgeleri ve görevleri okumasına, aramasına ve güncellemesine olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Craft hesabında oturum açar.",
  "marketplace.plugin.craft.app":
    "Belgeler, arama ve görevler, tarayıcıyla oturum açarak Craft'ın MCP sunucusu üzerinden.",
  "marketplace.plugin.craft.prompt.search": "Craft'ta 3. çeyrek yol haritasıyla ilgili notlarımı bul.",
  "marketplace.plugin.craft.prompt.summary": "Bu haftanın günlük notlarını özetle.",
  "marketplace.plugin.craft.prompt.tasks": "Bu eylem maddelerini Craft'ta görev olarak ekle.",
  "marketplace.plugin.crustdata.tagline": "Şirket ve kişi verileri",
  "marketplace.plugin.crustdata.description":
    "Crustdata, ajanların şirketleri ve kişileri aramasına ve zenginleştirmesine, iş ilanlarını aramasına ve sosyal gönderileri izlemesine olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Crustdata hesabında oturum açar ve her istek o hesabın kredilerini kullanır.",
  "marketplace.plugin.crustdata.app":
    "Şirket ve kişi arama, zenginleştirme, iş ilanları ve gönderiler, tarayıcıyla oturum açarak Crustdata'nın MCP sunucusu üzerinden.",
  "marketplace.plugin.crustdata.prompt.companies": "Berlin'deki 50 ila 200 çalışanlı Seri A fintech şirketlerini bul.",
  "marketplace.plugin.crustdata.prompt.profile":
    "Bana bu şirketin profilini ver: çalışan sayısı, finansman ve son işe alımlar.",
  "marketplace.plugin.crustdata.prompt.jobs": "Bu şirket şu anda hangi mühendislik rolleri için işe alım yapıyor?",
  "marketplace.plugin.customerio.tagline": "Müşteri mesajlaşma verileri",
  "marketplace.plugin.customerio.description":
    "Customer.io, ajanların kullanıcının seçtiği çalışma alanlarında kişileri, segmentleri, kampanyaları, yayınları ve mesaj metriklerini okumasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Customer.io hesabında oturum açar ve önce bir yöneticinin hesap için MCP'yi açması gerekir.",
  "marketplace.plugin.customerio.app":
    "Kişiler, segmentler, kampanyalar ve mesaj metrikleri, tarayıcıyla oturum açarak Customer.io'nun MCP sunucusu üzerinden.",
  "marketplace.plugin.customerio.prompt.campaigns":
    "Aktif Customer.io kampanyalarım geçen ay nasıl performans gösterdi?",
  "marketplace.plugin.customerio.prompt.segment": "Deneme kullanıcıları segmentinde kaç kişi var?",
  "marketplace.plugin.customerio.prompt.person": "Bu müşterinin profilini ve son mesajlarını göster.",
  "marketplace.plugin.dart.tagline": "Görevler ve proje belgeleri",
  "marketplace.plugin.dart.description":
    "Dart, ajanların oturum açan hesabın çalışma alanında görevleri, projeleri ve belgeleri okumasına, oluşturmasına ve güncellemesine olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Dart hesabında oturum açar.",
  "marketplace.plugin.dart.app":
    "Görevler, projeler ve belgeler, tarayıcıyla oturum açarak Dart'ın MCP sunucusu üzerinden.",
  "marketplace.plugin.dart.prompt.mine": "Bu hafta bana hangi Dart görevleri atandı?",
  "marketplace.plugin.dart.prompt.create": "Bu planın her adımı için Dart görevleri oluştur.",
  "marketplace.plugin.dart.prompt.doc": "Dart'taki proje özeti belgesini özetle.",
  "marketplace.plugin.datadog.tagline": "İzleme, günlükler ve izler",
  "marketplace.plugin.datadog.description":
    "Datadog, ajanların oturum açan hesabın kuruluşunda günlükleri, metrikleri, izleri, izleyicileri, panoları ve olayları aramasına olanak tanır. Her kullanıcı tarayıcı üzerinden US1 sitesindeki kendi Datadog hesabında oturum açar.",
  "marketplace.plugin.datadog.app":
    "Günlükler, metrikler, izler, izleyiciler ve olaylar, tarayıcıyla oturum açarak Datadog'un MCP sunucusu üzerinden.",
  "marketplace.plugin.datadog.prompt.errors": "Son bir saatte hangi hizmetlerde en çok hata oldu?",
  "marketplace.plugin.datadog.prompt.monitor": "Ödeme gecikmesi izleyicisi neden uyarı veriyor?",
  "marketplace.plugin.datadog.prompt.incident": "Açık olayları ve durumlarını özetle.",
  "marketplace.plugin.datadogEu.tagline": "İzleme, günlükler ve izler",
  "marketplace.plugin.datadogEu.description":
    "Datadog EU, ajanların oturum açan hesabın kuruluşunda günlükleri, metrikleri, izleri, izleyicileri, panoları ve olayları aramasına olanak tanır. Her kullanıcı tarayıcı üzerinden EU sitesindeki (datadoghq.eu) kendi Datadog hesabında oturum açar.",
  "marketplace.plugin.datadogEu.app":
    "Günlükler, metrikler, izler, izleyiciler ve olaylar, tarayıcıyla oturum açarak Datadog'un EU MCP sunucusu üzerinden.",
  "marketplace.plugin.datadogEu.prompt.errors": "Son bir saatte hangi hizmetlerde en çok hata oldu?",
  "marketplace.plugin.datadogEu.prompt.monitor": "Ödeme gecikmesi izleyicisi neden uyarı veriyor?",
  "marketplace.plugin.datadogEu.prompt.incident": "Açık olayları ve durumlarını özetle.",
  "marketplace.plugin.dataforseo.tagline": "SEO ve arama verileri",
  "marketplace.plugin.dataforseo.description":
    "DataForSEO, ajanların arama sonuçlarını, anahtar kelime hacimlerini, geri bağlantıları, sıralamaları ve sayfa içi verileri okumasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi DataForSEO hesabında oturum açar ve her istek o hesabın bakiyesinden ödenir.",
  "marketplace.plugin.dataforseo.app":
    "Arama sonuçları, anahtar kelimeler, geri bağlantılar ve sıralamalar, tarayıcıyla oturum açarak DataForSEO'nun MCP sunucusu üzerinden.",
  "marketplace.plugin.dataforseo.prompt.keywords": "Bu anahtar kelimelerin ABD'de aylık arama hacmi nedir?",
  "marketplace.plugin.dataforseo.prompt.serp": "Bu sorgu için Google'da ilk ona kimler giriyor?",
  "marketplace.plugin.dataforseo.prompt.backlinks": "Bu alan adının geri bağlantı profilini özetle.",
  "marketplace.plugin.dealroom.tagline": "Girişim ve yatırımcı verileri",
  "marketplace.plugin.dealroom.description":
    "Dealroom, ajanların şirketleri, yatırımcıları, finansman turlarını ve kurucuları aramasına, yatırımcıları ve ortak yatırımcıları analiz etmesine olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Dealroom hesabında oturum açar ve MCP erişimi için bir Dealroom Premium lisansı gerekir.",
  "marketplace.plugin.dealroom.app":
    "Şirketler, yatırımcılar, finansman turları ve kurucular, tarayıcıyla oturum açarak Dealroom'un MCP sunucusu üzerinden.",
  "marketplace.plugin.dealroom.prompt.rounds":
    "Avrupa'daki hangi iklim teknolojisi girişimleri bu çeyrekte Seri A yatırımı aldı?",
  "marketplace.plugin.dealroom.prompt.investor": "Bu yatırımcı son iki yılda hangi şirketlere yatırım yaptı?",
  "marketplace.plugin.dealroom.prompt.company":
    "Bana bu girişimin profilini ver: finansman, yatırımcılar ve çalışan sayısı.",
  "marketplace.plugin.deepledger.tagline": "QuickBooks ve Xero için muhasebe",
  "marketplace.plugin.deepledger.description":
    "DeepLedger, ajanların QuickBooks Online, Xero ve Bill.com'da işlemleri, raporları, alacakları ve borçları okumasına ve kaydetmesine, mutabakat ve ay sonu kapanışına yardım etmesine olanak tanır. Her kullanıcı tarayıcı üzerinden kendi DeepLedger hesabında oturum açar.",
  "marketplace.plugin.deepledger.app":
    "Muhasebe, raporlar ve ay sonu kapanışı, tarayıcıyla oturum açarak DeepLedger'ın MCP sunucusu üzerinden.",
  "marketplace.plugin.deepledger.prompt.pnl": "Geçen ayın kâr ve zarar raporunu göster.",
  "marketplace.plugin.deepledger.prompt.uncategorized": "Hangi banka işlemleri hâlâ kategorize edilmedi?",
  "marketplace.plugin.deepledger.prompt.receivables": "Hangi faturaların vadesi 30 günden fazla geçti?",
  "marketplace.plugin.deepwiki.tagline": "Herkese açık GitHub depoları için belgeler",
  "marketplace.plugin.deepwiki.description":
    "DeepWiki, ajanların herkese açık GitHub depoları için oluşturulmuş belgeleri okumasına ve kodları hakkında soru sormasına olanak tanır. Hesap veya anahtar gerektirmez.",
  "marketplace.plugin.deepwiki.app": "Depo belgeleri ve kod soruları, oturum açmadan DeepWiki MCP sunucusu üzerinden.",
  "marketplace.plugin.deepwiki.prompt.architecture": "facebook/react deposunun mimarisini açıkla.",
  "marketplace.plugin.deepwiki.prompt.whereDefined": "vercel/next.js içinde yönlendirici önbelleği nerede uygulanmış?",
  "marketplace.plugin.deepwiki.prompt.topics": "tokio-rs/tokio deposunun belge konularını listele.",
  "marketplace.plugin.dida365.tagline": "Görevler ve listeler",
  "marketplace.plugin.dida365.description":
    "DIDA (滴答清单), ajanların görevleri ve listeleri okumasına, eklemesine ve güncellemesine olanak tanır. Her kullanıcı tarayıcı üzerinden kendi DIDA hesabında oturum açar.",
  "marketplace.plugin.dida365.app": "Görevler ve listeler, tarayıcıyla oturum açarak DIDA'nın MCP sunucusu üzerinden.",
  "marketplace.plugin.dida365.prompt.today": "Bugün hangi DIDA görevlerinin son günü?",
  "marketplace.plugin.dida365.prompt.capture": "Bu eylem maddelerini DIDA Inbox'ıma ekle.",
  "marketplace.plugin.dida365.prompt.week": "Geçen hafta hangi DIDA görevlerini tamamladım?",
  "marketplace.plugin.digitalocean.tagline": "Bulut kaynakları ve uygulamalar",
  "marketplace.plugin.digitalocean.description":
    "DigitalOcean, ajanların App Platform, Droplet'lar, veritabanları, Kubernetes, Spaces ve ağ için araçları tek bir yönlendirici adresi üzerinden bulmasına ve çalıştırmasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi DigitalOcean hesabında oturum açar.",
  "marketplace.plugin.digitalocean.app":
    "Uygulamalar, Droplet'lar, veritabanları ve diğer bulut kaynakları, tarayıcıyla oturum açarak DigitalOcean'ın MCP sunucusu üzerinden.",
  "marketplace.plugin.digitalocean.prompt.droplets": "Droplet'larımı bölgeleri ve boyutlarıyla listele.",
  "marketplace.plugin.digitalocean.prompt.deploy": "App Platform uygulamamın son dağıtımı neden başarısız oldu?",
  "marketplace.plugin.digitalocean.prompt.databases":
    "Hangi yönetilen veritabanlarım var ve her biri hangi planı kullanıyor?",
  "marketplace.plugin.dropbox.tagline": "Dosyalar ve klasörler",
  "marketplace.plugin.dropbox.description":
    "Dropbox, ajanların dosyaları ve klasörleri listelemesine, aramasına, okumasına ve yüklemesine, paylaşım bağlantıları oluşturmasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Dropbox hesabında oturum açar.",
  "marketplace.plugin.dropbox.app":
    "Dosya arama, okuma, yükleme ve paylaşma, tarayıcıyla oturum açarak Dropbox'ın MCP sunucusu üzerinden.",
  "marketplace.plugin.dropbox.prompt.find": "Dropbox'ımdaki 3. çeyrek raporunun en son sürümünü bul.",
  "marketplace.plugin.dropbox.prompt.summary": "Contracts klasörümdeki PDF'leri özetle.",
  "marketplace.plugin.dropbox.prompt.save": "Bu taslağı Dropbox'ımdaki Drafts klasörüne kaydet.",
  "marketplace.plugin.eden.tagline": "İçerik üreticileri için içerik ve gönderiler",
  "marketplace.plugin.eden.description":
    "Eden, ajanların sosyal gönderileri araştırmasına, platformlar arası analitiği okumasına ve kullanıcının onayını bekleyen gönderi taslakları hazırlayıp zamanlamasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Eden hesabında oturum açar.",
  "marketplace.plugin.eden.app":
    "Gönderi araştırması, analitik, taslaklar ve zamanlama, tarayıcıyla oturum açarak Eden'in MCP sunucusu üzerinden.",
  "marketplace.plugin.eden.prompt.trends": "Bu hafta alanımdaki hangi gönderiler en iyi performansı gösterdi?",
  "marketplace.plugin.eden.prompt.analytics": "Gönderilerim geçen ay platformlar genelinde nasıl performans gösterdi?",
  "marketplace.plugin.eden.prompt.draft": "Bu makaleden üç gönderi fikri taslağı hazırla ve Eden'e kaydet.",
  "marketplace.plugin.era.tagline": "Kişisel finans",
  "marketplace.plugin.era.description":
    "Era, ajanların kullanıcının Era'ya bağladığı banka hesaplarının hesaplarını, işlemlerini ve içgörülerini okumasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Era hesabında oturum açar.",
  "marketplace.plugin.era.app":
    "Hesaplar, işlemler ve içgörüler, tarayıcıyla oturum açarak Era'nın MCP sunucusu üzerinden.",
  "marketplace.plugin.era.prompt.spending": "Geçen ay restoranlara ne kadar harcadım?",
  "marketplace.plugin.era.prompt.subscriptions": "Hangi düzenli aboneliklere para ödüyorum?",
  "marketplace.plugin.era.prompt.balances": "Hesap bakiyelerimi özetle.",
  "marketplace.plugin.etoro.tagline": "Portföy ve piyasa verileri",
  "marketplace.plugin.etoro.description":
    "eToro, ajanların kullanıcının portföyünü, pozisyonlarını ve piyasa verilerini eToro Public API üzerinden okumasına ve API'nin rotalarına bakmasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi eToro hesabında oturum açar ve sunucu emirler gibi hesabı değiştiren API rotalarını da çağırabilir.",
  "marketplace.plugin.etoro.app":
    "Portföy, pozisyonlar ve Public API rotaları, tarayıcıyla oturum açarak eToro'nun MCP sunucusu üzerinden.",
  "marketplace.plugin.etoro.prompt.portfolio": "eToro portföyümü ve bugün nasıl hareket ettiğini özetle.",
  "marketplace.plugin.etoro.prompt.copied": "Hangi yatırımcıları kopyalıyorum ve nasıl gidiyorlar?",
  "marketplace.plugin.etoro.prompt.routes": "Hangi eToro Public API rotaları piyasa verisi döndürüyor?",
  "marketplace.plugin.evernote.tagline": "Notlar ve defterler",
  "marketplace.plugin.evernote.description":
    "Evernote, ajanların notları okumasına, aramasına ve oluşturmasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Evernote hesabında oturum açar.",
  "marketplace.plugin.evernote.app":
    "Not arama, okuma ve oluşturma, tarayıcıyla oturum açarak Evernote'un MCP sunucusu üzerinden.",
  "marketplace.plugin.evernote.prompt.search": "Mutfak yenilemesiyle ilgili Evernote notlarımı bul.",
  "marketplace.plugin.evernote.prompt.summary": "Geçen hafta kaydettiğim notları özetle.",
  "marketplace.plugin.evernote.prompt.create": "Bu toplantı notlarıyla bir Evernote notu oluştur.",
  "marketplace.plugin.exa.tagline": "Ajanlar için web araması",
  "marketplace.plugin.exa.description":
    "Exa, ajanların web'de arama yapmasına ve sayfaları temiz metin olarak okumasına olanak tanır. Hesap veya anahtar gerektirmez.",
  "marketplace.plugin.exa.app": "Web araması ve sayfa okuma, oturum açmadan Exa MCP sunucusu üzerinden.",
  "marketplace.plugin.exa.prompt.findPapers":
    "Geri getirmeyle zenginleştirilmiş üretim değerlendirmesi üzerine yeni makaleleri bul.",
  "marketplace.plugin.exa.prompt.companyResearch": "Stripe Billing API'nin resmi belge sayfalarını bul.",
  "marketplace.plugin.exa.prompt.readPage": "Bu blog yazısını oku ve ana noktalarını listele.",
  "marketplace.plugin.excalidraw.tagline": "El çizimi diyagramlar",
  "marketplace.plugin.excalidraw.description":
    "Excalidraw, ajanların sohbette el çizimi tarzında diyagramlar çizmesine ve bunları paylaşılabilir bir bağlantı olarak excalidraw.com'a aktarmasına olanak tanır. Hesap veya anahtar gerektirmez.",
  "marketplace.plugin.excalidraw.app":
    "Diyagram çizimi ve dışa aktarma, oturum açmadan Excalidraw MCP sunucusu üzerinden.",
  "marketplace.plugin.excalidraw.prompt.architecture":
    "Bir yük dengeleyici, iki API sunucusu ve bir veritabanı olan bir web uygulamasının diyagramını çiz.",
  "marketplace.plugin.excalidraw.prompt.flow": "Açılış sayfasından ilk girişe kadar kayıt akışının taslağını çiz.",
  "marketplace.plugin.excalidraw.prompt.export": "Bu diyagramı Excalidraw'a aktar ve bana bağlantıyı ver.",
  "marketplace.plugin.extend.tagline": "Sanal kartlar ve harcama",
  "marketplace.plugin.extend.description":
    "Extend, ajanların oturum açan Extend hesabındaki sanal kartlara, kart işlemlerine ve fişlere bakmasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Extend hesabında oturum açar.",
  "marketplace.plugin.extend.app":
    "Sanal kart, işlem ve fiş arama, tarayıcıyla oturum açarak Extend'in MCP sunucusu üzerinden.",
  "marketplace.plugin.extend.prompt.cardSpend": "Bu ay hangi sanal kartlarda en çok harcama yapıldı?",
  "marketplace.plugin.extend.prompt.missingReceipts": "Geçen haftanın fişi olmayan işlemlerini listele.",
  "marketplace.plugin.extend.prompt.cardSummary": "Aktif sanal kartlarımın limitlerini ve kalan bakiyesini özetle.",
  "marketplace.plugin.fal.tagline": "Üretken medya modelleri",
  "marketplace.plugin.fal.description":
    "fal, ajanların görsel, video ve ses üretim modellerini bulmasına ve oturum açan fal hesabıyla çalıştırmasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi fal hesabında oturum açar.",
  "marketplace.plugin.fal.app":
    "Model arama ve görsel, video ve ses üretimi, tarayıcıyla oturum açarak fal'ın MCP sunucusu üzerinden.",
  "marketplace.plugin.fal.prompt.findModel":
    "Hangi fal modelleri bir ürün fotoğrafını kısa bir videoya dönüştürebilir?",
  "marketplace.plugin.fal.prompt.generateImage":
    "Şafakta bir deniz fenerinin düz illüstrasyon tarzında kare bir görselini üret.",
  "marketplace.plugin.fal.prompt.modelInputs": "FLUX görsel modeli fal'da hangi girdileri ve seçenekleri alıyor?",
  "marketplace.plugin.fanvue.tagline": "İçerik üretici hesap içgörüleri",
  "marketplace.plugin.fanvue.description":
    "Fanvue, ajanların oturum açan Fanvue içerik üretici hesabındaki kazançları, aboneleri, mesajları ve gönderileri okumasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Fanvue hesabında oturum açar.",
  "marketplace.plugin.fanvue.app":
    "Kazanç, abone, mesaj ve gönderi erişimi, tarayıcıyla oturum açarak Fanvue'nun MCP sunucusu üzerinden.",
  "marketplace.plugin.fanvue.prompt.earnings": "Bu ayki kazançlarım geçen ayla nasıl karşılaştırılıyor?",
  "marketplace.plugin.fanvue.prompt.unread": "Hangi abone mesajları hâlâ yanıt bekliyor?",
  "marketplace.plugin.fanvue.prompt.draftPost":
    "Yeni haftalık programımı duyuran bir gönderi için açıklama taslağı hazırla.",
  "marketplace.plugin.fastmail.tagline": "E-posta, takvim ve kişiler",
  "marketplace.plugin.fastmail.description":
    "Fastmail, ajanların oturum açan Fastmail hesabında e-postaları aramasına ve okumasına, takvimleri kontrol etmesine ve kişilere bakmasına olanak tanır. Her kullanıcı tarayıcı üzerinden oturum açar ve göndermeyi de içeren hangi erişimin verileceğini seçer.",
  "marketplace.plugin.fastmail.app":
    "E-posta, takvim ve kişi erişimi, tarayıcıyla oturum açarak Fastmail'in MCP sunucusu üzerinden.",
  "marketplace.plugin.fastmail.prompt.inboxSummary": "Gelen kutumdaki bugünün okunmamış e-postalarını özetle.",
  "marketplace.plugin.fastmail.prompt.calendar": "Yarın takvimimde ne var?",
  "marketplace.plugin.fastmail.prompt.draftReply": "Ev sahibimden gelen son e-postaya yanıt taslağı hazırla.",
  "marketplace.plugin.fathom.tagline": "Toplantı notları ve dökümler",
  "marketplace.plugin.fathom.description":
    "Fathom, ajanların oturum açan Fathom hesabında kaydedilmiş toplantıları aramasına ve özetlerini, dökümlerini ve eylem maddelerini okumasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Fathom hesabında oturum açar.",
  "marketplace.plugin.fathom.app":
    "Toplantı arama, özetler, dökümler ve eylem maddeleri, tarayıcıyla oturum açarak Fathom'un MCP sunucusu üzerinden.",
  "marketplace.plugin.fathom.prompt.lastCall": "Son müşteri görüşmemi özetle ve eylem maddelerini listele.",
  "marketplace.plugin.fathom.prompt.searchMeetings": "Bu ay fiyatlandırmanın konuşulduğu toplantıları bul.",
  "marketplace.plugin.fathom.prompt.followUp":
    "Dünkü tasarım ekibi toplantısından bir takip e-postası taslağı hazırla.",
  "marketplace.plugin.feishu.tagline": "Belgeler, mesajlar ve gruplar",
  "marketplace.plugin.feishu.description":
    "Feishu, ajanların oturum açan Feishu hesabında bulut belgelerini okumasına ve düzenlemesine, mesajları ve grupları okumasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Feishu hesabında oturum açar.",
  "marketplace.plugin.feishu.app":
    "Bulut belge, mesaj ve grup erişimi, tarayıcıyla oturum açarak Feishu'nun MCP sunucusu üzerinden.",
  "marketplace.plugin.feishu.prompt.docSummary": "3. çeyrek lansman planıyla ilgili Feishu belgesini özetle.",
  "marketplace.plugin.feishu.prompt.groupCatchup": "Proje grubu bugün neleri konuştu?",
  "marketplace.plugin.feishu.prompt.draftDoc":
    "Gelecek haftaki ekip toplantısının gündemiyle bir Feishu belgesi taslağı hazırla.",
  "marketplace.plugin.fellow.tagline": "Toplantı notları ve eylemler",
  "marketplace.plugin.fellow.description":
    "Fellow, ajanların oturum açan Fellow çalışma alanında toplantıları aramasına ve özetlerini, dökümlerini ve eylem maddelerini okumasına olanak tanır. Bir çalışma alanı yöneticisinin MCP sunucusunu açması gerekir ve her kullanıcı tarayıcı üzerinden oturum açar.",
  "marketplace.plugin.fellow.app":
    "Toplantı özetleri, dökümler ve eylem maddeleri, tarayıcıyla oturum açarak Fellow'un MCP sunucusu üzerinden.",
  "marketplace.plugin.fellow.prompt.openActions": "Bu haftaki toplantılarımdan hangi eylem maddeleri hâlâ açık?",
  "marketplace.plugin.fellow.prompt.meetingSummary": "Son ürün değerlendirme toplantısını özetle.",
  "marketplace.plugin.fellow.prompt.prep":
    "Geçmiş toplantılarımıza göre bir sonraki bire bir görüşmem için konuşma noktaları hazırla.",
  "marketplace.plugin.fireflies.tagline": "Toplantı dökümleri ve arama",
  "marketplace.plugin.fireflies.description":
    "Fireflies.ai, ajanların oturum açan Fireflies hesabında toplantı dökümlerini aramasına ve özetleri ile eylem maddelerini okumasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Fireflies hesabında oturum açar.",
  "marketplace.plugin.fireflies.app":
    "Döküm arama, özetler ve eylem maddeleri, tarayıcıyla oturum açarak Fireflies.ai'nin MCP sunucusu üzerinden.",
  "marketplace.plugin.fireflies.prompt.recentMeetings":
    "Bu haftaki toplantılarımı her birinin tek satırlık özetiyle listele.",
  "marketplace.plugin.fireflies.prompt.searchTopic":
    "Acme ile görüşmelerimde yenileme tarihi hakkında ne söylendiğini bul.",
  "marketplace.plugin.fireflies.prompt.actionItems": "Dünkü toplantılarda bana atanan eylem maddelerini topla.",
  "marketplace.plugin.floot.tagline": "Web uygulamaları oluşturma ve düzenleme",
  "marketplace.plugin.floot.description":
    "Floot, ajanların oturum açan Floot hesabında Floot uygulamaları oluşturmasına, düzenlemesine, çalıştırmasına ve yayımlamasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Floot hesabında oturum açar.",
  "marketplace.plugin.floot.app":
    "Uygulama oluşturma, düzenleme, çalıştırma ve yayımlama, tarayıcıyla oturum açarak Floot'un MCP sunucusu üzerinden.",
  "marketplace.plugin.floot.prompt.newApp": "Ekibimin haftalık hedeflerini takip eden bir Floot uygulaması oluştur.",
  "marketplace.plugin.floot.prompt.listApps":
    "Floot uygulamalarımı ve her birinin en son ne zaman değiştiğini listele.",
  "marketplace.plugin.floot.prompt.editApp": "Alışkanlık takip uygulamama karanlık mod düğmesi ekle.",
  "marketplace.plugin.folk.tagline": "İlişki CRM'i",
  "marketplace.plugin.folk.description":
    "folk, ajanların oturum açan folk çalışma alanında kişileri, şirketleri, notları ve anlaşmaları aramasına ve güncellemesine olanak tanır. Her kullanıcı tarayıcı üzerinden kendi folk hesabında oturum açar.",
  "marketplace.plugin.folk.app":
    "Kişi, şirket, not ve anlaşma erişimi, tarayıcıyla oturum açarak folk'un MCP sunucusu üzerinden.",
  "marketplace.plugin.folk.prompt.findContact":
    "folk çalışma alanımda Acme'deki kişileri ve onlarla en son ne zaman konuştuğumu bul.",
  "marketplace.plugin.folk.prompt.addNote":
    "Jane Doe'nun folk profiline bugünkü tanışma görüşmesiyle ilgili bir not ekle.",
  "marketplace.plugin.folk.prompt.staleDeals": "Hangi anlaşmalarda 30 günden uzun süredir hiç hareket yok?",
  "marketplace.plugin.freee.tagline": "Muhasebe, İK ve faturalar",
  "marketplace.plugin.freee.description":
    "freee, ajanların oturum açan freee hesabında muhasebe, fatura, İK ve bordro ile zaman takibi verilerini okumasına ve güncellemesine olanak tanır. Her kullanıcı tarayıcı üzerinden kendi freee hesabında oturum açar.",
  "marketplace.plugin.freee.app":
    "Muhasebe, fatura, İK ve zaman takibi erişimi, tarayıcıyla oturum açarak freee'nin MCP sunucusu üzerinden.",
  "marketplace.plugin.freee.prompt.monthlyPl": "freee muhasebesinde bu ayın gelir ve giderlerini özetle.",
  "marketplace.plugin.freee.prompt.unpaidInvoices": "Vadesi geçmiş faturaları listele.",
  "marketplace.plugin.freee.prompt.draftInvoice":
    "Example Co.'ya 10 saatlik danışmanlık için bir fatura taslağı hazırla.",
  "marketplace.plugin.futu.tagline": "Piyasa verileri ve portföy",
  "marketplace.plugin.futu.description":
    "Futu, ajanların oturum açan Futu hesabında hisse senedi fiyatlarını, piyasa verilerini ve portföy pozisyonlarını okumasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Futu hesabında oturum açar.",
  "marketplace.plugin.futu.app":
    "Fiyatlar, piyasa verileri ve portföy erişimi, tarayıcıyla oturum açarak Futu'nun MCP sunucusu üzerinden.",
  "marketplace.plugin.futu.prompt.quote": "Tencent (00700) için son fiyat ve gün içi aralık nedir?",
  "marketplace.plugin.futu.prompt.positions": "Mevcut pozisyonlarımı ve kâr ile zararlarını özetle.",
  "marketplace.plugin.futu.prompt.watchlist": "İzleme listemdeki hisselerin 30 günlük performansını karşılaştır.",
  "marketplace.plugin.gitbook.tagline": "Belge alanları",
  "marketplace.plugin.gitbook.description":
    "GitBook, ajanların oturum açan GitBook kuruluşunun belge alanlarındaki sayfaları aramasına ve okumasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi GitBook hesabında oturum açar.",
  "marketplace.plugin.gitbook.app":
    "Belge arama ve sayfa erişimi, tarayıcıyla oturum açarak GitBook'un MCP sunucusu üzerinden.",
  "marketplace.plugin.gitbook.prompt.searchDocs": "GitBook belgelerimizde API anahtarlarının nasıl döndürüldüğünü ara.",
  "marketplace.plugin.gitbook.prompt.outdated":
    "API referans alanındaki hangi sayfalar eski v1 uç noktalarından söz ediyor?",
  "marketplace.plugin.gitbook.prompt.draftPage": "Mevcut kurulum belgelerinden bir başlangıç sayfası taslağı hazırla.",
  "marketplace.plugin.godaddy.tagline": "Alan adı arama",
  "marketplace.plugin.godaddy.description":
    "GoDaddy, ajanların alan adlarının müsait olup olmadığını kontrol etmesine ve anahtar kelimelerden veya bir işletme açıklamasından ad önermesine olanak tanır. Yalnızca herkese açık alan adı verilerini okur; alan adı satın alamaz veya DNS değiştiremez. Hesap veya anahtar gerektirmez.",
  "marketplace.plugin.godaddy.app":
    "Alan adı müsaitlik kontrolleri ve ad önerileri, oturum açmadan GoDaddy MCP sunucusu üzerinden.",
  "marketplace.plugin.godaddy.prompt.availability":
    "northwind-bakery.com müsait mi? .com, .co ve .shop adlarına da bak.",
  "marketplace.plugin.godaddy.prompt.suggest": "Gezgin köpek kuaförlüğü işletmesi için on kısa alan adı öner.",
  "marketplace.plugin.godaddy.prompt.compare":
    "Bu beş addan hangileri hâlâ müsait: brightdesk, deskly, workbay, tasknest, plannr?",
  "marketplace.plugin.gojiberry.tagline": "B2B potansiyel müşteri sinyalleri",
  "marketplace.plugin.gojiberry.description":
    "Gojiberry, ajanların oturum açan Gojiberry hesabında B2B potansiyel müşteri sinyallerini, zenginleştirilmiş müşteri verilerini ve kampanya sonuçlarını okumasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Gojiberry hesabında oturum açar.",
  "marketplace.plugin.gojiberry.app":
    "Potansiyel müşteri sinyali, zenginleştirme ve kampanya erişimi, tarayıcıyla oturum açarak Gojiberry'nin MCP sunucusu üzerinden.",
  "marketplace.plugin.gojiberry.prompt.newLeads": "Bu hafta hangi potansiyel müşteriler satın alma sinyali gösterdi?",
  "marketplace.plugin.gojiberry.prompt.leadProfile":
    "Gojiberry'nin Acme'deki potansiyel müşteriler hakkında bildiklerini özetle.",
  "marketplace.plugin.gojiberry.prompt.campaignResults":
    "Aktif kampanyalarım yanıtlar açısından nasıl performans gösteriyor?",
  "marketplace.plugin.grafana.tagline": "Panolar, metrikler ve günlükler",
  "marketplace.plugin.grafana.description":
    "Grafana Cloud, ajanların oturum açan Grafana Cloud yığınında panoları aramasına, metrikleri ve günlükleri sorgulamasına, uyarıları ve olayları okumasına olanak tanır. Kullanıcının Cloud MCP User rolüne ihtiyacı vardır ve tarayıcı üzerinden oturum açar.",
  "marketplace.plugin.grafana.app":
    "Pano, metrik, günlük ve uyarı erişimi, tarayıcıyla oturum açarak Grafana Labs'in MCP sunucusu üzerinden.",
  "marketplace.plugin.grafana.prompt.firingAlerts": "Şu anda hangi uyarılar tetiklenmiş durumda ve ne zamandan beri?",
  "marketplace.plugin.grafana.prompt.errorLogs": "Son bir saatin ödeme hizmeti hata günlüklerini göster.",
  "marketplace.plugin.grafana.prompt.findDashboard": "API gecikmesi panosunu bul ve son 24 saati özetle.",
  "marketplace.plugin.granola.tagline": "Toplantı notları arama",
  "marketplace.plugin.granola.description":
    "Granola, ajanların oturum açan Granola hesabında toplantı notlarını ve dökümlerini aramasına ve okumasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Granola hesabında oturum açar.",
  "marketplace.plugin.granola.app":
    "Toplantı notu ve döküm arama, tarayıcıyla oturum açarak Granola'nın MCP sunucusu üzerinden.",
  "marketplace.plugin.granola.prompt.weekRecap": "Bu haftaki toplantılarımı ve aldığımız kararları özetle.",
  "marketplace.plugin.granola.prompt.findNote": "İşe alım planını konuştuğumuz görüşmeden notlarımı bul.",
  "marketplace.plugin.granola.prompt.followUp": "Son toplantı notlarımdan bir takip e-postası taslağı hazırla.",
  "marketplace.plugin.greenhouse.tagline": "İşe alım ve adaylar",
  "marketplace.plugin.greenhouse.description":
    "Greenhouse, ajanların oturum açan Greenhouse hesabında işleri, adayları, başvuruları ve mülakat geri bildirimlerini okumasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Greenhouse hesabında oturum açar.",
  "marketplace.plugin.greenhouse.app":
    "İş, aday, başvuru ve geri bildirim erişimi, tarayıcıyla oturum açarak Greenhouse'un MCP sunucusu üzerinden.",
  "marketplace.plugin.greenhouse.prompt.openJobs":
    "Açık pozisyonlarımı ve her birinin kaç aktif adayı olduğunu listele.",
  "marketplace.plugin.greenhouse.prompt.candidateSummary":
    "En son arka uç mühendisi adayının mülakat geri bildirimlerini özetle.",
  "marketplace.plugin.greenhouse.prompt.stuck": "Hangi başvurular iki haftadan uzun süredir aynı aşamada kaldı?",
  "marketplace.plugin.guru.tagline": "Şirket bilgisi arama",
  "marketplace.plugin.guru.description":
    "Guru, ajanların doğrulanmış şirket bilgilerinde arama yapmasına, bunlardan sorulara yanıt vermesine ve oturum açan Guru çalışma alanında yeni kart taslakları hazırlamasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Guru hesabında oturum açar.",
  "marketplace.plugin.guru.app":
    "Bilgi arama, yanıtlar ve kart taslakları, tarayıcıyla oturum açarak Guru'nun MCP sunucusu üzerinden.",
  "marketplace.plugin.guru.prompt.policy": "Guru'ya göre seyahat gider politikamız nedir?",
  "marketplace.plugin.guru.prompt.onboarding": "Yeni bir destek ajanının ilk okuması gereken Guru kartlarını bul.",
  "marketplace.plugin.guru.prompt.draftCard":
    "Bir müşterinin parolasının nasıl sıfırlanacağını açıklayan bir Guru kartı taslağı hazırla.",
  "marketplace.plugin.harmonic.tagline": "Şirket ve yatırımcı verileri",
  "marketplace.plugin.harmonic.description":
    "Harmonic, ajanların oturum açan Harmonic hesabıyla şirketleri, kişileri ve yatırımcıları aramasına ve finansman ile çalışan sayısı verilerini okumasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Harmonic hesabında oturum açar.",
  "marketplace.plugin.harmonic.app":
    "Şirket, kişi ve yatırımcı arama, tarayıcıyla oturum açarak Harmonic'in MCP sunucusu üzerinden.",
  "marketplace.plugin.harmonic.prompt.findStartups":
    "Avrupa'da son altı ayda yatırım almış tohum aşamasındaki iklim girişimlerini bul.",
  "marketplace.plugin.harmonic.prompt.companyProfile":
    "Acme Robotics'in finansman geçmişini ve çalışan sayısı artışını özetle.",
  "marketplace.plugin.harmonic.prompt.founders": "Acme Robotics'in kurucuları kimler ve daha önce nerede çalıştılar?",
  "marketplace.plugin.helium10.tagline": "Amazon satıcı araştırması",
  "marketplace.plugin.helium10.description":
    "Helium 10, ajanların oturum açan Helium 10 hesabıyla Amazon ürünlerini ve anahtar kelimelerini araştırmasına ve satıcı verilerini okumasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Helium 10 hesabında oturum açar.",
  "marketplace.plugin.helium10.app":
    "Ürün, anahtar kelime ve satıcı verisi erişimi, tarayıcıyla oturum açarak Helium 10'un MCP sunucusu üzerinden.",
  "marketplace.plugin.helium10.prompt.keywords":
    "Amazon ABD'de paslanmaz çelik su şişesi için yüksek hacimli anahtar kelimeler bul.",
  "marketplace.plugin.helium10.prompt.productResearch":
    "Yoga matlarının ilk 10 ilanını satışlara ve yorumlara göre karşılaştır.",
  "marketplace.plugin.helium10.prompt.listingDraft":
    "Bambu kesme tahtam için bir ürün başlığı ve beş madde işareti taslağı hazırla.",
  "marketplace.plugin.helpscout.tagline": "Destek konuşmaları ve raporlar",
  "marketplace.plugin.helpscout.description":
    "Help Scout, ajanların oturum açan Help Scout hesabında destek konuşmalarını aramasına, raporları çekmesine ve Docs makalelerinde arama yapmasına olanak tanır. Erişim salt okunurdur ve her kullanıcı tarayıcı üzerinden oturum açar.",
  "marketplace.plugin.helpscout.app":
    "Konuşma arama, raporlar ve Docs arama, tarayıcıyla oturum açarak Help Scout'un MCP sunucusu üzerinden.",
  "marketplace.plugin.helpscout.prompt.topIssues": "Bu hafta en yaygın müşteri sorunları nelerdi?",
  "marketplace.plugin.helpscout.prompt.report": "Geçen ayın yanıt süresi raporunu çek.",
  "marketplace.plugin.helpscout.prompt.findConversation":
    "Müşterilerin yıllık planlar için iade sorduğu konuşmaları bul.",
  "marketplace.plugin.hevy.tagline": "Antrenman günlüğü",
  "marketplace.plugin.hevy.description":
    "Hevy, ajanların antrenmanlarınızı, rutinlerinizi, egzersiz geçmişinizi ve vücut ölçülerinizi okumasına olanak tanır. Ajanlar ayrıca antrenman, rutin ve ölçü kaydedebilir veya değiştirebilir, özel egzersizler ve rutin klasörleri ekleyebilir. Topluluğun yaptığı bir MCP sunucusu, OpenBot'u çalıştıran bilgisayarda Hevy hesabınızın API anahtarıyla çalışır. API anahtarı için Hevy Pro gerekir. Ajanlar Hevy'deki verileri silemez.",
  "marketplace.plugin.hevy.app":
    "Antrenmanlar, rutinler, egzersiz geçmişi ve vücut ölçüleri, Hevy API anahtarınızla yerel bir MCP sunucusu üzerinden.",
  "marketplace.plugin.hevy.prompt.week": "Son haftaki antrenmanlarımı özetle.",
  "marketplace.plugin.hevy.prompt.progress": "Bench press'im son üç ayda nasıl değişti?",
  "marketplace.plugin.hevy.prompt.routine": "Hevy'de üç günlük bir itiş, çekiş ve bacak rutini oluştur.",
  "marketplace.plugin.hex.tagline": "Veri projeleri ve analiz",
  "marketplace.plugin.hex.description":
    "Hex, ajanların oturum açan Hex çalışma alanında projeleri aramasına, sonuçlarını okumasına ve veri soruları sormasına olanak tanır. Team veya Enterprise planı gerekir ve her kullanıcı tarayıcı üzerinden oturum açar.",
  "marketplace.plugin.hex.app":
    "Proje arama, sonuçlar ve veri soruları, tarayıcıyla oturum açarak Hex'in MCP sunucusu üzerinden.",
  "marketplace.plugin.hex.prompt.findProject": "Haftalık aktif kullanıcıları takip eden Hex projesini bul.",
  "marketplace.plugin.hex.prompt.question": "Bölgeye göre gelir geçen çeyrekte nasıl değişti?",
  "marketplace.plugin.hex.prompt.explain":
    "Müşteri kaybı analizi projesinin ne hesapladığını ve hangi tabloları kullandığını açıkla.",
  "marketplace.plugin.heyreach.tagline": "LinkedIn ulaşma kampanyaları",
  "marketplace.plugin.heyreach.description":
    "HeyReach, ajanların oturum açan HeyReach çalışma alanında LinkedIn ulaşma kampanyalarını, potansiyel müşteri listelerini ve konuşmaları okumasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi HeyReach hesabında oturum açar.",
  "marketplace.plugin.heyreach.app":
    "Kampanya, potansiyel müşteri listesi ve konuşma erişimi, tarayıcıyla oturum açarak HeyReach'in MCP sunucusu üzerinden.",
  "marketplace.plugin.heyreach.prompt.campaignStats":
    "Aktif kampanyalarım kabul ve yanıt oranları açısından nasıl gidiyor?",
  "marketplace.plugin.heyreach.prompt.replies":
    "Bu hafta yanıt veren potansiyel müşterileri ve ne dediklerini listele.",
  "marketplace.plugin.heyreach.prompt.draftMessage":
    "Kabul eden ama yanıt vermeyen bir potansiyel müşteri için kısa bir LinkedIn takip mesajı taslağı hazırla.",
  "marketplace.plugin.highlevel.tagline": "CRM ve pazarlama çalışma alanı",
  "marketplace.plugin.highlevel.description":
    "HighLevel, ajanların tek bir HighLevel alt hesabında kişileri, konuşmaları, fırsatları ve takvimleri okumasına ve güncellemesine olanak tanır. Her kullanıcı, kendi alt hesabının Private Integration belirteci ve konum kimliğiyle bağlanır.",
  "marketplace.plugin.highlevel.app":
    "Kişi, konuşma, fırsat ve takvim erişimi, bir Private Integration belirteciyle HighLevel'ın MCP sunucusu üzerinden.",
  "marketplace.plugin.highlevel.prompt.newLeads": "Bu hafta eklenen kişileri listele.",
  "marketplace.plugin.highlevel.prompt.pipeline": "Satış hattımdaki fırsatları aşamaya göre özetle.",
  "marketplace.plugin.highlevel.prompt.appointments": "Yarın takvimime hangi randevular alınmış?",
  "marketplace.plugin.hospitable.tagline": "Kısa dönem kiralama operasyonları",
  "marketplace.plugin.hospitable.description":
    "Hospitable, ajanların oturum açan ev sahibi hesabında mülkleri, rezervasyonları, takvimleri ve işlemleri okumasına ve misafir mesajlarına yanıt taslağı hazırlamasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Hospitable hesabında oturum açar.",
  "marketplace.plugin.hospitable.app":
    "Mülkler, rezervasyonlar, takvimler ve misafir mesajları, tarayıcıyla oturum açarak Hospitable'ın MCP sunucusu üzerinden.",
  "marketplace.plugin.hospitable.prompt.checkIns": "Bu hafta hangi misafirler hangi mülklere giriş yapıyor?",
  "marketplace.plugin.hospitable.prompt.guestInbox": "Hâlâ yanıt bekleyen misafir mesajlarını özetle.",
  "marketplace.plugin.hospitable.prompt.draftReply":
    "Park yeriyle ilgili en son misafir sorusuna yanıt taslağı hazırla.",
  "marketplace.plugin.hostinger.tagline": "Barındırma, alan adları ve DNS",
  "marketplace.plugin.hostinger.description":
    "Hostinger, ajanların oturum açan Hostinger hesabında web sitelerini, alan adlarını, DNS kayıtlarını ve VPS örneklerini okumasına ve yönetmesine olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Hostinger hesabında oturum açar.",
  "marketplace.plugin.hostinger.app":
    "Barındırma, alan adları, DNS ve VPS yönetimi, tarayıcıyla oturum açarak Hostinger'ın MCP sunucusu üzerinden.",
  "marketplace.plugin.hostinger.prompt.domains":
    "Alan adlarımı listele ve hangilerinin önümüzdeki 60 gün içinde sona erdiğini göster.",
  "marketplace.plugin.hostinger.prompt.dns": "Ana alan adımın DNS kayıtlarını göster.",
  "marketplace.plugin.hostinger.prompt.vps": "VPS örneklerimin her birinin durumu ve planı nedir?",
  "marketplace.plugin.hubspot.tagline": "CRM kayıtları, anlaşmalar ve notlar",
  "marketplace.plugin.hubspot.description":
    "HubSpot, ajanların kişileri, şirketleri, anlaşmaları ve destek taleplerini aramasına ve okumasına, kayıtlar, ilişkilendirmeler, notlar ve görevler oluşturmasına veya güncellemesine olanak tanır. HubSpot'ın kendi yerel sunucusu, HubSpot hesabınızdaki bir hizmet anahtarıyla çalışır. Anahtarın kapsamları ajanların neyi okuyabileceğini ve değiştirebileceğini belirler. Sunucuda silme aracı yoktur.",
  "marketplace.plugin.hubspot.app":
    "CRM arama, kayıt ve ilişkilendirme güncellemeleri, notlar ve görevler, bir hizmet anahtarıyla HubSpot'ın yerel MCP sunucusu üzerinden.",
  "marketplace.plugin.hubspot.prompt.deals": "Açık anlaşmalarımı aşamaya ve tutara göre özetle.",
  "marketplace.plugin.hubspot.prompt.contact": "Bu şirketteki kişiler hakkında ne biliyoruz?",
  "marketplace.plugin.hubspot.prompt.note": "HubSpot'ta bu kişiye bugünkü görüşmeyle ilgili bir not ekle.",
  "marketplace.plugin.ibkr.tagline": "Aracı kurum hesap verileri",
  "marketplace.plugin.ibkr.description":
    "IBKR, ajanların oturum açan Interactive Brokers hesabının pozisyonlarını, bakiyelerini, emirlerini ve piyasa verilerini okumasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Interactive Brokers hesabında oturum açar.",
  "marketplace.plugin.ibkr.app":
    "Pozisyonlar, bakiyeler, emirler ve piyasa verileri, tarayıcıyla oturum açarak Interactive Brokers'ın MCP sunucusu üzerinden.",
  "marketplace.plugin.ibkr.prompt.positions": "Mevcut pozisyonlarımı ve gerçekleşmemiş kâr ile zararlarını özetle.",
  "marketplace.plugin.ibkr.prompt.balances": "Nakit bakiyem ve alım gücüm nedir?",
  "marketplace.plugin.ibkr.prompt.quote": "AAPL için son fiyatı ve günlük aralığı göster.",
  "marketplace.plugin.ifttt.tagline": "Uygulamaları ve cihazları bağlayın",
  "marketplace.plugin.ifttt.description":
    "IFTTT, ajanların oturum açan IFTTT hesabına bağlı hizmetlerde ve cihazlarda Slack mesajı veya akıllı ışıklar gibi eylemler çalıştırmasına ve applet oluşturmasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi IFTTT hesabında oturum açar.",
  "marketplace.plugin.ifttt.app":
    "Bağlı hizmetlerde eylemler ve applet oluşturma, tarayıcıyla oturum açarak IFTTT'nin MCP sunucusu üzerinden.",
  "marketplace.plugin.ifttt.prompt.services": "Bağlı hizmetlerimden hangilerini IFTTT üzerinden kullanabilirsin?",
  "marketplace.plugin.ifttt.prompt.ideas": "Yeni e-posta eklerini bulut depolamaya kaydeden applet'ler öner.",
  "marketplace.plugin.ifttt.prompt.draftApplet": "Gün batımında sundurma ışığımı açan bir applet kur.",
  "marketplace.plugin.incidentio.tagline": "Olaylar ve nöbet",
  "marketplace.plugin.incidentio.description":
    "incident.io, ajanların oturum açan kuruluşta olayları, uyarıları, nöbet çizelgelerini ve katalog girişlerini okumasına ve olayları güncellemesine olanak tanır. Bir yöneticinin Settings'te MCP sunucusunu açması gerekir ve her kullanıcı tarayıcı üzerinden oturum açar.",
  "marketplace.plugin.incidentio.app":
    "Olaylar, uyarılar, nöbet çizelgeleri ve katalog, tarayıcıyla oturum açarak incident.io'nun MCP sunucusu üzerinden.",
  "marketplace.plugin.incidentio.prompt.openIncidents": "Açık olayları ve önem derecelerini listele.",
  "marketplace.plugin.incidentio.prompt.onCall": "Platform ekibinde şu anda nöbetçi kim?",
  "marketplace.plugin.incidentio.prompt.incidentSummary": "Postmortem için dünkü veritabanı olayının özetini hazırla.",
  "marketplace.plugin.instantly.tagline": "Soğuk e-posta kampanyaları",
  "marketplace.plugin.instantly.description":
    "Instantly, ajanların oturum açan çalışma alanında kampanyaları, potansiyel müşterileri ve analitiği okumasına, kampanya ve potansiyel müşteri listesi taslakları hazırlamasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Instantly hesabında oturum açar.",
  "marketplace.plugin.instantly.app":
    "Kampanyalar, potansiyel müşteriler ve analitik, tarayıcıyla oturum açarak Instantly'nin MCP sunucusu üzerinden.",
  "marketplace.plugin.instantly.prompt.campaignStats": "Aktif kampanyalarımın açılma ve yanıt oranlarını karşılaştır.",
  "marketplace.plugin.instantly.prompt.leads": "Bu hafta hangi potansiyel müşteriler hangi kampanyaya yanıt verdi?",
  "marketplace.plugin.instantly.prompt.draftSequence":
    "Yeni SaaS potansiyel müşteri listesi için üç adımlı bir takip dizisi taslağı hazırla ama başlatma.",
  "marketplace.plugin.intercom.tagline": "Müşteri destek konuşmaları",
  "marketplace.plugin.intercom.description":
    "Intercom, ajanların oturum açan çalışma alanında konuşmaları, destek taleplerini ve kişileri aramasına ve okumasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Intercom hesabında oturum açar; bu adres ABD'de barındırılan çalışma alanları içindir.",
  "marketplace.plugin.intercom.app":
    "Konuşma, destek talebi ve kişi arama, tarayıcıyla oturum açarak Intercom'un MCP sunucusu üzerinden.",
  "marketplace.plugin.intercom.prompt.openConversations": "Son 24 saatteki açık konuşmaları özetle.",
  "marketplace.plugin.intercom.prompt.customer":
    "Bu müşteri e-postası için son konuşmaları ve destek taleplerini göster.",
  "marketplace.plugin.intercom.prompt.themes": "Bu haftaki destek konuşmalarında en yaygın konular nelerdir?",
  "marketplace.plugin.invideo.tagline": "Yapay zekâ ile video üretimi",
  "marketplace.plugin.invideo.description":
    "invideo, ajanların oturum açan invideo hesabında bir senaryodan veya istemden video üretmesine olanak tanır. Her kullanıcı tarayıcı üzerinden kendi invideo hesabında oturum açar.",
  "marketplace.plugin.invideo.app":
    "Senaryolardan ve istemlerden video üretimi, tarayıcıyla oturum açarak invideo'nun MCP sunucusu üzerinden.",
  "marketplace.plugin.invideo.prompt.explainer":
    "Uygulamamızın dosyaları nasıl senkronize ettiğini anlatan 60 saniyelik bir tanıtım videosu yap.",
  "marketplace.plugin.invideo.prompt.script": "Bu blog yazısını seslendirmeli kısa bir videoya dönüştür.",
  "marketplace.plugin.invideo.prompt.social": "Bahar indirimimizi duyuran 30 saniyelik dikey bir video oluştur.",
  "marketplace.plugin.jobtread.tagline": "İnşaat iş yönetimi",
  "marketplace.plugin.jobtread.description":
    "JobTread, ajanların oturum açan JobTread kuruluşunda işleri, bütçeleri, günlük kayıtları, görevleri ve belgeleri okumasına ve güncellemesine olanak tanır. Her kullanıcı tarayıcı üzerinden kendi JobTread hesabında oturum açar.",
  "marketplace.plugin.jobtread.app":
    "İşler, bütçeler, günlük kayıtlar ve görevler, tarayıcıyla oturum açarak JobTread'in MCP sunucusu üzerinden.",
  "marketplace.plugin.jobtread.prompt.activeJobs": "Aktif işlerimi ve mevcut durumlarını listele.",
  "marketplace.plugin.jobtread.prompt.budget":
    "Smith mutfak yenilemesinin bütçesini ve gerçekleşen maliyetlerini karşılaştır.",
  "marketplace.plugin.jobtread.prompt.dailyLog":
    "Bu notlardan Main Street işi için bugünün günlük kaydı taslağını hazırla.",
  "marketplace.plugin.kajabi.tagline": "Kurslar ve içerik üretici işi",
  "marketplace.plugin.kajabi.description":
    "Kajabi, ajanların oturum açan Kajabi sitesinde ürünleri, kursları, kişileri ve teklifleri okumasına ve yönetmesine olanak tanır. Ödeme alamaz veya toplu e-posta gönderemez.",
  "marketplace.plugin.kajabi.app":
    "Ürünler, kurslar, kişiler ve teklifler, tarayıcıyla oturum açarak Kajabi'nin MCP sunucusu üzerinden.",
  "marketplace.plugin.kajabi.prompt.products": "Ürünlerimi ve kurslarımı ve her birinin kaç üyesi olduğunu listele.",
  "marketplace.plugin.kajabi.prompt.contacts": "Son 30 günde hangi kişiler katıldı?",
  "marketplace.plugin.kajabi.prompt.courseOutline": "Fiyatlandırma hakkında yeni bir kurs modülü için taslak oluştur.",
  "marketplace.plugin.kensho.tagline": "S&P Global finansal verileri",
  "marketplace.plugin.kensho.description":
    "Kensho, ajanların Kensho LLM-ready API üzerinden S&P Global şirket finansallarını, kazanç görüşmesi dökümlerini ve piyasa verilerini okumasına olanak tanır. Bir S&P Global veya Kensho aboneliği gerekir ve her kullanıcı tarayıcı üzerinden oturum açar.",
  "marketplace.plugin.kensho.app":
    "Şirket finansalları, dökümler ve piyasa verileri, tarayıcıyla oturum açarak Kensho'nun MCP sunucusu üzerinden.",
  "marketplace.plugin.kensho.prompt.financials": "Microsoft'un son beş yıllık gelirini ve faaliyet kâr marjını göster.",
  "marketplace.plugin.kensho.prompt.transcript": "Nvidia'nın son kazanç görüşmesini özetle.",
  "marketplace.plugin.kensho.prompt.compare": "ABD'nin en büyük üç havayolunun net borcunu karşılaştır.",
  "marketplace.plugin.kit.tagline": "İçerik üreticileri için e-posta bültenleri",
  "marketplace.plugin.kit.description":
    "Kit, ajanların oturum açan Kit hesabında aboneleri, etiketleri, segmentleri, dizileri ve toplu gönderimleri okumasına, aboneleri yönetmesine ve toplu gönderim taslakları hazırlamasına olanak tanır. Hiçbir zaman toplu gönderim yapmaz ve ücretli bir Kit planı gerekir.",
  "marketplace.plugin.kit.app":
    "Aboneler, etiketler, diziler ve toplu gönderim taslakları, tarayıcıyla oturum açarak Kit'in MCP sunucusu üzerinden.",
  "marketplace.plugin.kit.prompt.growth": "Bu ay kaç abone kazandım ve hangi formlardan?",
  "marketplace.plugin.kit.prompt.broadcastStats":
    "Son beş toplu gönderimimin açılma ve tıklama oranlarını karşılaştır.",
  "marketplace.plugin.kit.prompt.draftBroadcast": "Yeni atölyemi duyuran bir toplu gönderim taslağı hazırla.",
  "marketplace.plugin.klaviyo.tagline": "E-posta ve SMS pazarlama",
  "marketplace.plugin.klaviyo.description":
    "Klaviyo, ajanların oturum açan Klaviyo hesabında kampanyaları, akışları, listeleri, segmentleri, profilleri ve performans raporlarını okumasına ve kampanya taslakları hazırlamasına olanak tanır. Her kullanıcı tarayıcı üzerinden Owner, Admin veya Manager rolüyle oturum açar.",
  "marketplace.plugin.klaviyo.app":
    "Kampanyalar, akışlar, segmentler ve raporlar, tarayıcıyla oturum açarak Klaviyo'nun MCP sunucusu üzerinden.",
  "marketplace.plugin.klaviyo.prompt.campaignReport": "Geçen ay hangi e-posta kampanyaları en yüksek geliri getirdi?",
  "marketplace.plugin.klaviyo.prompt.flows": "Hoş geldin ve terk edilen sepet akışlarımın performansını özetle.",
  "marketplace.plugin.klaviyo.prompt.draftCampaign":
    "Yeni yaz koleksiyonu için bir e-posta kampanyası taslağı hazırla ama zamanlama.",
  "marketplace.plugin.knowify.tagline": "Müteahhit iş yönetimi",
  "marketplace.plugin.knowify.description":
    "Knowify, ajanların oturum açan Knowify hesabında işleri, müşterileri, teklifleri, faturaları ve zaman girişlerini okumasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Knowify hesabında oturum açar.",
  "marketplace.plugin.knowify.app":
    "İşler, müşteriler, teklifler ve faturalar, tarayıcıyla oturum açarak Knowify'ın MCP sunucusu üzerinden.",
  "marketplace.plugin.knowify.prompt.activeJobs": "Aktif işlerimi ve her bütçenin ne kadarının kullanıldığını listele.",
  "marketplace.plugin.knowify.prompt.unpaid": "Hangi faturaların vadesi geçti ve hangi müşteriler için?",
  "marketplace.plugin.knowify.prompt.estimate": "Bu notlardan bir banyo yenileme teklifi taslağı hazırla.",
  "marketplace.plugin.krisp.tagline": "Toplantı notları ve dökümler",
  "marketplace.plugin.krisp.description":
    "Krisp, ajanların oturum açan Krisp hesabında toplantı dökümlerini, özetlerini, eylem maddelerini ve yaklaşan toplantıları aramasına ve okumasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Krisp hesabında oturum açar.",
  "marketplace.plugin.krisp.app":
    "Toplantı dökümleri, özetler ve eylem maddeleri, tarayıcıyla oturum açarak Krisp'in MCP sunucusu üzerinden.",
  "marketplace.plugin.krisp.prompt.actionItems": "Bu haftaki toplantılarımın eylem maddelerini listele.",
  "marketplace.plugin.krisp.prompt.meetingSummary": "Dünkü tasarım ekibi görüşmesini özetle.",
  "marketplace.plugin.krisp.prompt.upcoming":
    "Yarın hangi toplantılarım var ve her biriyle geçen sefer ne konuşmuştuk?",
  "marketplace.plugin.lark.tagline": "Belgeler ve ekip mesajlaşması",
  "marketplace.plugin.lark.description":
    "Lark, ajanların oturum açan Lark çalışma alanında belgeleri aramasına, okumasına, oluşturmasına ve yorumlamasına, grup sohbetlerini ve mesajları okumasına ve kullanıcıları bulmasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Lark hesabında oturum açar.",
  "marketplace.plugin.lark.app":
    "Belgeler, grup sohbetleri ve kullanıcı arama, tarayıcıyla oturum açarak Lark'ın MCP sunucusu üzerinden.",
  "marketplace.plugin.lark.prompt.findDoc": "En son ürün yol haritası belgesini bul ve özetle.",
  "marketplace.plugin.lark.prompt.chatSummary": "Proje grup sohbetindeki bugünkü mesajları özetle.",
  "marketplace.plugin.lark.prompt.draftDoc": "Bu madde işaretlerinden toplantı notlarıyla bir belge oluştur.",
  "marketplace.plugin.launchdarkly.tagline": "Özellik bayrakları ve deneyler",
  "marketplace.plugin.launchdarkly.description":
    "LaunchDarkly, ajanların oturum açan LaunchDarkly hesabında özellik bayraklarını, segmentleri ve AI yapılandırmalarını okumasına, oluşturmasına ve güncellemesine olanak tanır. Her kullanıcı tarayıcı üzerinden oturum açar; EU ve Federal örnekleri desteklenmez.",
  "marketplace.plugin.launchdarkly.app":
    "Özellik bayrakları, segmentler ve AI yapılandırmaları, tarayıcıyla oturum açarak LaunchDarkly'nin MCP sunucusu üzerinden.",
  "marketplace.plugin.launchdarkly.prompt.staleFlags":
    "Hangi özellik bayrakları 90 gündür değişmedi ve temizlenmesi güvenli?",
  "marketplace.plugin.launchdarkly.prompt.flagStatus":
    "new-checkout bayrağının canlıdaki hedefleme kurallarını göster.",
  "marketplace.plugin.launchdarkly.prompt.newFlag":
    "Karanlık mod kademeli yayını için her ortamda kapalı bir boolean bayrak oluştur.",
  "marketplace.plugin.lemlist.tagline": "Satış ulaşma kampanyaları",
  "marketplace.plugin.lemlist.description":
    "lemlist, ajanların oturum açan ekipte kampanyaları, potansiyel müşterileri ve kampanya istatistiklerini okumasına, dizi ve potansiyel müşteri listesi taslakları hazırlamasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi lemlist hesabında oturum açar.",
  "marketplace.plugin.lemlist.app":
    "Kampanyalar, potansiyel müşteriler ve istatistikler, tarayıcıyla oturum açarak lemlist'in MCP sunucusu üzerinden.",
  "marketplace.plugin.lemlist.prompt.campaignStats": "Aktif kampanyalarımın yanıt oranlarını karşılaştır.",
  "marketplace.plugin.lemlist.prompt.interested": "Bu hafta hangi potansiyel müşteriler ilgili olarak işaretlendi?",
  "marketplace.plugin.lemlist.prompt.draftSequence":
    "Ajans kurucuları için dört adımlı bir dizi taslağı hazırla ama başlatma.",
  "marketplace.plugin.littlebird.tagline": "Kişisel iş hafızası",
  "marketplace.plugin.littlebird.description":
    "Littlebird, ajanların oturum açan kullanıcının toplantılardan, kararlardan ve geçmiş işlerden oluşan Littlebird hafızasında arama yapmasına olanak tanır. Littlebird Power planı veya üstü gerekir ve her kullanıcı tarayıcı üzerinden oturum açar.",
  "marketplace.plugin.littlebird.app":
    "Toplantılarda, kararlarda ve geçmiş işlerde arama, tarayıcıyla oturum açarak Littlebird'ün MCP sunucusu üzerinden.",
  "marketplace.plugin.littlebird.prompt.decisions": "Geçen hafta fiyat değişikliği hakkında ne karar verdik?",
  "marketplace.plugin.littlebird.prompt.recap": "Dün ne üzerinde çalıştığımı özetle.",
  "marketplace.plugin.littlebird.prompt.context": "Anna ile lansman planı hakkında ne konuştuğumu bul.",
  "marketplace.plugin.localmcp.tagline": "Bilgisayarınızdaki uygulamalar",
  "marketplace.plugin.localmcp.description":
    "LMCP, ajanların kullanıcının kendi Mac veya Windows bilgisayarındaki e-posta, takvim, dosyalar ve diğer uygulamaları LMCP aktarıcısı üzerinden kullanmasına olanak tanır. Kullanıcı LMCP uygulamasını yüklemeli ve Cloud Data Forwarding'i açmalı, sonra tarayıcı üzerinden oturum açmalıdır.",
  "marketplace.plugin.localmcp.app":
    "Kullanıcının bilgisayarındaki e-posta, takvim ve dosyalar, tarayıcıyla oturum açarak Colibird'ün MCP sunucusu üzerinden.",
  "marketplace.plugin.localmcp.prompt.calendar": "Yarın takvimimde ne var?",
  "marketplace.plugin.localmcp.prompt.unreadMail": "Bugünkü okunmamış e-postalarımı özetle.",
  "marketplace.plugin.localmcp.prompt.draftMail":
    "Yöneticimden gelen son e-postaya yanıt taslağı hazırla ama gönderme.",
  "marketplace.plugin.longbridge.tagline": "Aracı kurum ve piyasa verileri",
  "marketplace.plugin.longbridge.description":
    "Longbridge, ajanların oturum açan Longbridge hesabının fiyatlarını, piyasa verilerini, pozisyonlarını ve hesap bakiyelerini okumasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Longbridge hesabında oturum açar.",
  "marketplace.plugin.longbridge.app":
    "Fiyatlar, piyasa verileri, pozisyonlar ve bakiyeler, tarayıcıyla oturum açarak Longbridge'in MCP sunucusu üzerinden.",
  "marketplace.plugin.longbridge.prompt.positions": "Pozisyonlarımı ve bugünkü kâr ile zararlarını özetle.",
  "marketplace.plugin.longbridge.prompt.quote": "TSLA için son fiyatı ve işlem hacmini göster.",
  "marketplace.plugin.longbridge.prompt.watch": "AAPL, MSFT ve NVDA'nın bu ayki fiyat değişimini karşılaştır.",
  "marketplace.plugin.lovable.tagline": "İstemlerden uygulama oluşturun",
  "marketplace.plugin.lovable.description":
    "Lovable, ajanların oturum açan Lovable çalışma alanında proje oluşturmasına, derleme istekleri göndermesine, proje analitiğini okumasına ve projeleri yayımlamasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Lovable hesabında oturum açar.",
  "marketplace.plugin.lovable.app":
    "Proje oluşturma, derleme istekleri ve analitik, tarayıcıyla oturum açarak Lovable'ın MCP sunucusu üzerinden.",
  "marketplace.plugin.lovable.prompt.projects":
    "Lovable projelerimi ve her birinin en son ne zaman değiştiğini listele.",
  "marketplace.plugin.lovable.prompt.newApp":
    "Giriş sayfası olan basit bir alışkanlık takipçisi için yeni bir proje başlat.",
  "marketplace.plugin.lovable.prompt.change": "Açılış sayfası projeme üç planlı bir fiyatlandırma bölümü ekle.",
  "marketplace.plugin.lusha.tagline": "B2B kişi ve şirket verileri",
  "marketplace.plugin.lusha.description":
    "Lusha, ajanların oturum açan Lusha hesabından B2B verileriyle kişileri ve şirketleri aramasına ve zenginleştirmesine olanak tanır. Zenginleştirme hesabın Lusha kredilerini kullanır.",
  "marketplace.plugin.lusha.app":
    "Kişi ve şirket arama ve zenginleştirme, tarayıcıyla oturum açarak Lusha'nın MCP sunucusu üzerinden.",
  "marketplace.plugin.lusha.prompt.company": "Acme Robotics şirketinin büyüklüğünü, sektörünü ve konumunu bul.",
  "marketplace.plugin.lusha.prompt.prospects":
    "Berlin'deki 50 ila 200 çalışanlı yazılım şirketlerinin pazarlama müdürlerini bul.",
  "marketplace.plugin.lusha.prompt.enrich": "Bu beş kişilik listeyi unvanlar ve şirketlerle zenginleştir.",
  "marketplace.plugin.magicpatterns.tagline": "Yapay zekâ arayüz prototipleri",
  "marketplace.plugin.magicpatterns.description":
    "Magic Patterns, ajanların oturum açan Magic Patterns hesabında arayüz tasarımları ve prototipler oluşturmasına ve okumasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Magic Patterns hesabında oturum açar.",
  "marketplace.plugin.magicpatterns.app":
    "Arayüz tasarımı ve prototip üretimi, tarayıcıyla oturum açarak Magic Patterns'in MCP sunucusu üzerinden.",
  "marketplace.plugin.magicpatterns.prompt.dashboard": "Bir proje yönetimi uygulaması için ayarlar sayfası tasarla.",
  "marketplace.plugin.magicpatterns.prompt.iterate": "Karşılama tasarımını daha basit yap ve daha az adım kullan.",
  "marketplace.plugin.magicpatterns.prompt.code": "Uygulamaya ekleyebilmem için son tasarımımın kodunu getir.",
  "marketplace.plugin.magnific.tagline": "Yapay zekâ görsel ve video araçları",
  "marketplace.plugin.magnific.description":
    "Magnific, ajanların oturum açan Magnific hesabıyla görsel ve video üretmesine, çözünürlüğünü artırmasına ve düzenlemesine olanak tanır. Ücretli bir Magnific planı gerekir ve hesabın kredilerini kullanır.",
  "marketplace.plugin.magnific.app":
    "Görsel ve video üretimi ve çözünürlük artırma, tarayıcıyla oturum açarak Magnific'in MCP sunucusu üzerinden.",
  "marketplace.plugin.magnific.prompt.heroImage": "Gün doğumunda sakin bir çalışma alanının kapak görselini üret.",
  "marketplace.plugin.magnific.prompt.upscale": "Bu ürün fotoğrafının çözünürlüğünü 4K'ya yükselt.",
  "marketplace.plugin.magnific.prompt.variations": "Bu logo taslağının üç farklı stil varyasyonunu yap.",
  "marketplace.plugin.mailerlite.tagline": "E-posta pazarlama",
  "marketplace.plugin.mailerlite.description":
    "MailerLite, ajanların oturum açan MailerLite hesabında aboneleri, grupları, kampanyaları ve otomasyonları okumasına ve kampanya taslakları hazırlamasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi MailerLite hesabında oturum açar.",
  "marketplace.plugin.mailerlite.app":
    "Aboneler, gruplar, kampanyalar ve otomasyonlar, tarayıcıyla oturum açarak MailerLite'ın MCP sunucusu üzerinden.",
  "marketplace.plugin.mailerlite.prompt.campaignStats": "Son beş kampanyamın açılma ve tıklama oranlarını karşılaştır.",
  "marketplace.plugin.mailerlite.prompt.groups": "Her gruptaki aktif abone sayısı kaç?",
  "marketplace.plugin.mailerlite.prompt.draftCampaign":
    "Yeni özelliklerimiz hakkında bir bülten taslağı hazırla ama gönderme.",
  "marketplace.plugin.make.tagline": "Görsel iş akışı otomasyonu",
  "marketplace.plugin.make.description":
    "Make, ajanların oturum açan Make kuruluşundaki senaryoları listelemesine, okumasına ve çalıştırmasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Make hesabında oturum açar.",
  "marketplace.plugin.make.app":
    "Senaryo arama ve çalıştırma, tarayıcıyla oturum açarak Make'in MCP sunucusu üzerinden.",
  "marketplace.plugin.make.prompt.scenarios":
    "Aktif senaryolarımı ve bu hafta hangilerinin başarısız olduğunu listele.",
  "marketplace.plugin.make.prompt.explain": "Potansiyel müşteri kabul senaryomun ne yaptığını adım adım açıkla.",
  "marketplace.plugin.make.prompt.inputs": "Haftalık rapor senaryomun hangi girdilere ihtiyacı var?",
  "marketplace.plugin.massive.tagline": "Hisse senedi ve kripto piyasa verileri",
  "marketplace.plugin.massive.description":
    "Massive, ajanların oturum açan Massive hesabıyla hisse senedi, opsiyon, döviz ve kripto piyasa verilerini, örneğin fiyatları, toplulaştırmaları ve şirket ayrıntılarını okumasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Massive hesabında oturum açar.",
  "marketplace.plugin.massive.app":
    "Hisse senedi, opsiyon, döviz ve kripto piyasa verileri, tarayıcıyla oturum açarak Massive'in MCP sunucusu üzerinden.",
  "marketplace.plugin.massive.prompt.dailyBars": "AAPL'ın son bir aylık günlük kapanış fiyatlarını göster.",
  "marketplace.plugin.massive.prompt.compare": "SPY, QQQ ve IWM'in yıl başından bu yana getirilerini karşılaştır.",
  "marketplace.plugin.massive.prompt.crypto": "Bitcoin'in güncel fiyatı ve 24 saatlik hacmi nedir?",
  "marketplace.plugin.mem.tagline": "Notlar ve koleksiyonlar",
  "marketplace.plugin.mem.description":
    "Mem, ajanların notları aramasına, okumasına ve oluşturmasına ve koleksiyonlar içinde düzenlemesine olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Mem hesabında oturum açar.",
  "marketplace.plugin.mem.app":
    "Not arama, okuma, not oluşturma ve koleksiyonlar, tarayıcıyla oturum açarak Mem'in MCP sunucusu üzerinden.",
  "marketplace.plugin.mem.prompt.findNotes": "3. çeyrek planlama toplantısıyla ilgili notlarımı bul ve özetle.",
  "marketplace.plugin.mem.prompt.newNote": "Bu konuşmadaki eylem maddeleriyle bir not oluştur.",
  "marketplace.plugin.mem.prompt.collection": "Research koleksiyonumdaki son bir ayın notlarını listele.",
  "marketplace.plugin.mercury.tagline": "İşletme banka hesapları ve işlemleri",
  "marketplace.plugin.mercury.description":
    "Mercury, ajanların hesap bakiyelerini, işlemleri, kartları ve alıcıları okumasına ve Mercury'de onay gerektiren ödeme talepleri taslağı hazırlamasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Mercury hesabında oturum açar.",
  "marketplace.plugin.mercury.app":
    "Bakiyeler, işlemler, kartlar ve ödeme talepleri, tarayıcıyla oturum açarak Mercury'nin MCP sunucusu üzerinden.",
  "marketplace.plugin.mercury.prompt.balances": "Mercury hesaplarımın güncel bakiyeleri nedir?",
  "marketplace.plugin.mercury.prompt.spend": "Geçen ayın kart harcamalarını kategoriye göre özetle.",
  "marketplace.plugin.mercury.prompt.receipts": "Bu ay hangi işlemlerin fişi veya notu eksik?",
  "marketplace.plugin.metaAds.tagline": "Facebook ve Instagram reklam kampanyaları",
  "marketplace.plugin.metaAds.description":
    "Meta Ads, ajanların kullanıcının yönetebildiği reklam hesaplarında kampanya, reklam seti ve reklam performansını okumasına ve kampanyalarda değişiklik taslakları hazırlamasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Meta hesabında oturum açar.",
  "marketplace.plugin.metaAds.app":
    "Kampanya raporlama ve kampanya yönetimi, tarayıcıyla oturum açarak Meta'nın MCP sunucusu üzerinden.",
  "marketplace.plugin.metaAds.prompt.performance":
    "Kampanyalarım geçen hafta nasıl performans gösterdi? Harcamayı, sonuçları ve sonuç başına maliyeti göster.",
  "marketplace.plugin.metaAds.prompt.underperform": "Bu ay hangi reklam setlerinde sonuç başına maliyet en yüksek?",
  "marketplace.plugin.metaAds.prompt.draftAd":
    "Yeni bir bahar indirimi reklamı için üç başlık ve ana metin seçeneği taslağı hazırla.",
  "marketplace.plugin.metricool.tagline": "Sosyal medya analitiği ve planlama",
  "marketplace.plugin.metricool.description":
    "Metricool, ajanların bağlı markalar için sosyal medya ve reklam analitiğini okumasına ve içerik takviminde gönderi planlamasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Metricool hesabında oturum açar.",
  "marketplace.plugin.metricool.app":
    "Sosyal analitik ve gönderi planlama, tarayıcıyla oturum açarak Metricool'un MCP sunucusu üzerinden.",
  "marketplace.plugin.metricool.prompt.bestPosts":
    "Geçen ay Instagram gönderilerimden hangileri en çok etkileşim aldı?",
  "marketplace.plugin.metricool.prompt.bestTime":
    "Markam için LinkedIn'de paylaşım yapmanın en iyi zamanları hangileri?",
  "marketplace.plugin.metricool.prompt.draftPost":
    "Ürün güncellememiz hakkında gelecek salı için bir gönderi taslağı hazırla ama zamanlama.",
  "marketplace.plugin.miro.tagline": "Panolar, diyagramlar ve belgeler",
  "marketplace.plugin.miro.description":
    "Miro, ajanların pano içeriğini okumasına ve kullanıcının erişebildiği panolarda diyagramlar, belgeler ve tablolar oluşturmasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Miro hesabında oturum açar.",
  "marketplace.plugin.miro.app":
    "Pano okuma ve diyagram oluşturma, tarayıcıyla oturum açarak Miro'nun MCP sunucusu üzerinden.",
  "marketplace.plugin.miro.prompt.summarizeBoard": "Retrospektif panomdaki yapışkan notları özetle.",
  "marketplace.plugin.miro.prompt.flowchart": "Yeni bir panoda kullanıcı kayıt sürecinin akış şemasını oluştur.",
  "marketplace.plugin.miro.prompt.boardToSpec": "Bu panodaki fikirleri kısa bir ürün şartnamesine dönüştür.",
  "marketplace.plugin.mixpanel.tagline": "Ürün analitiği ve raporlar",
  "marketplace.plugin.mixpanel.description":
    "Mixpanel, ajanların kullanıcının erişebildiği projelerde olayları, hunileri, elde tutmayı ve kayıtlı raporları sorgulamasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Mixpanel hesabında oturum açar.",
  "marketplace.plugin.mixpanel.app":
    "Olay, huni ve elde tutma sorguları, tarayıcıyla oturum açarak Mixpanel'in MCP sunucusu üzerinden.",
  "marketplace.plugin.mixpanel.prompt.signups": "Bu çeyrekte her hafta kaç kayıt aldık?",
  "marketplace.plugin.mixpanel.prompt.funnel": "Kullanıcılar karşılama hunisinde nerede ayrılıyor?",
  "marketplace.plugin.mixpanel.prompt.retention":
    "Son iki sürümden gelen kullanıcıların 30 günlük elde tutma oranını karşılaştır.",
  "marketplace.plugin.mobbin.tagline": "Gerçek uygulama arayüz referansları",
  "marketplace.plugin.mobbin.description":
    "Mobbin, ajanların tasarım referansı olarak gerçek mobil ve web uygulamalarından ekranları, akışları ve arayüz öğelerini aramasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Mobbin hesabında oturum açar.",
  "marketplace.plugin.mobbin.app":
    "Ekran, akış ve arayüz öğesi arama, tarayıcıyla oturum açarak Mobbin'in MCP sunucusu üzerinden.",
  "marketplace.plugin.mobbin.prompt.onboarding": "Popüler finans uygulamalarının karşılama akışlarını göster.",
  "marketplace.plugin.mobbin.prompt.paywall": "iOS'taki ödeme duvarı ekranlarına örnekler bul.",
  "marketplace.plugin.mobbin.prompt.compare":
    "Üç seyahat uygulamasının arama ekranını nasıl tasarladığını karşılaştır.",
  "marketplace.plugin.monarch.tagline": "Kişisel finanslar ve bütçeler",
  "marketplace.plugin.monarch.description":
    "Monarch, ajanların kullanıcının Monarch hesabındaki hesapları, işlemleri, bütçeleri ve nakit akışını okumasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Monarch hesabında oturum açar.",
  "marketplace.plugin.monarch.app":
    "Hesaplar, işlemler, bütçeler ve nakit akışı, tarayıcıyla oturum açarak Monarch'ın MCP sunucusu üzerinden.",
  "marketplace.plugin.monarch.prompt.spending": "Geçen ay dışarıda yemeğe ne kadar harcadım?",
  "marketplace.plugin.monarch.prompt.budget": "Bu ay hangi bütçe kategorilerinde limiti aştım?",
  "marketplace.plugin.monarch.prompt.cashFlow": "Son üç ayın gelir ve giderlerimi özetle.",
  "marketplace.plugin.monday.tagline": "Panolar, öğeler ve güncellemeler",
  "marketplace.plugin.monday.description":
    "monday.com, ajanların kullanıcının erişebildiği çalışma alanlarında panoları ve öğeleri okumasına, öğe oluşturup güncellemesine ve güncelleme göndermesine olanak tanır. Önce bir hesap yöneticisinin monday MCP uygulamasını yüklemesi gerekebilir.",
  "marketplace.plugin.monday.app":
    "Pano ve öğe okuma, öğe oluşturma ve güncellemeler, tarayıcıyla oturum açarak monday.com'un MCP sunucusu üzerinden.",
  "marketplace.plugin.monday.prompt.myItems": "Bana atanan ve bu hafta son günü olan öğeler neler?",
  "marketplace.plugin.monday.prompt.stuck": "Ürün yol haritası panosunda hangi öğeler takılı kaldı?",
  "marketplace.plugin.monday.prompt.newItem":
    "Pazarlama panosunda, son günü Cuma olan bir bülten lansmanı öğesi oluştur.",
  "marketplace.plugin.moomoo.tagline": "Piyasa fiyatları ve aracı kurum hesabı",
  "marketplace.plugin.moomoo.description":
    "moomoo, ajanların oturum açan aracı kurum hesabında piyasa fiyatlarını, pozisyonları ve emirleri okumasına ve emir vermesine olanak tanır. Emirler gerçek fon kullanır.",
  "marketplace.plugin.moomoo.app":
    "Piyasa verileri, pozisyonlar ve emirler, tarayıcıyla oturum açarak moomoo'nun MCP sunucusu üzerinden.",
  "marketplace.plugin.moomoo.prompt.quote": "AAPL için son fiyat nedir ve bugün nasıl hareket etti?",
  "marketplace.plugin.moomoo.prompt.positions": "Mevcut pozisyonlarımı ve gerçekleşmemiş kâr ile zararlarını özetle.",
  "marketplace.plugin.moomoo.prompt.orders": "Açık emirlerimi ve son gerçekleşmeleri listele.",
  "marketplace.plugin.mural.tagline": "Tuvaller, yapışkan notlar ve diyagramlar",
  "marketplace.plugin.mural.description":
    "Mural, ajanların kullanıcının erişebildiği çalışma alanlarında mural'ları okumasına ve bunlara yapışkan notlar, metin ve diyagramlar eklemesine olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Mural hesabında oturum açar.",
  "marketplace.plugin.mural.app":
    "Mural okuma ve tuval düzenleme, tarayıcıyla oturum açarak Mural'ın MCP sunucusu üzerinden.",
  "marketplace.plugin.mural.prompt.summarize": "Beyin fırtınası mural'ımdaki fikirleri özetle.",
  "marketplace.plugin.mural.prompt.cluster": "Bu mural'daki yapışkan notları temalara göre grupla.",
  "marketplace.plugin.mural.prompt.journey":
    "Yeni bir mural'da ödeme sürecimiz için müşteri yolculuğu haritası oluştur.",
  "marketplace.plugin.navan.tagline": "Seyahat ve gider verileri",
  "marketplace.plugin.navan.description":
    "Navan, ajanların harcama özetleri, işlemler ve politika ayrıntıları gibi seyahat ve gider verilerini okumasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Navan hesabında oturum açar.",
  "marketplace.plugin.navan.app":
    "Seyahat ve gider raporlama, tarayıcıyla oturum açarak Navan'ın MCP sunucusu üzerinden.",
  "marketplace.plugin.navan.prompt.travelSpend": "Ekibimiz geçen çeyrekte seyahate ne kadar harcadı?",
  "marketplace.plugin.navan.prompt.outOfPolicy": "Geçen aydan politika dışı giderleri listele.",
  "marketplace.plugin.navan.prompt.topVendors": "Bu yıl en çok hangi otellere ve havayollarına harcama yaptık?",
  "marketplace.plugin.northbeam.tagline": "Pazarlama atıf verileri",
  "marketplace.plugin.northbeam.description":
    "Northbeam, ajanların pazarlama kanalları ve kampanyaları genelinde atfedilen geliri, harcamayı ve reklam harcaması getirisini okumasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Northbeam hesabında oturum açar.",
  "marketplace.plugin.northbeam.app":
    "Atıf ve kanal performansı raporlama, tarayıcıyla oturum açarak Northbeam'in MCP sunucusu üzerinden.",
  "marketplace.plugin.northbeam.prompt.roas": "Son 30 günde kanala göre ROAS neydi?",
  "marketplace.plugin.northbeam.prompt.campaigns":
    "Geçen hafta en çok atfedilen geliri hangi Meta kampanyaları getirdi?",
  "marketplace.plugin.northbeam.prompt.spendTrend": "Bu ayın harcama ve gelirini geçen ayla karşılaştır.",
  "marketplace.plugin.omneky.tagline": "Yapay zekâ ile reklam kreatifi üretimi",
  "marketplace.plugin.omneky.description":
    "Omneky, ajanların marka verilerini okumasına ve görsel ve video reklam kreatifleri üretmesine olanak tanır. Üretim Omneky kredilerini kullanır.",
  "marketplace.plugin.omneky.app":
    "Marka verileri ve reklam kreatifi üretimi, tarayıcıyla oturum açarak Omneky'nin MCP sunucusu üzerinden.",
  "marketplace.plugin.omneky.prompt.brand": "Omneky hesabımda kayıtlı marka yönergelerini özetle.",
  "marketplace.plugin.omneky.prompt.imageAds": "Yaz indirimimiz için üç görsel reklam seçeneği üret.",
  "marketplace.plugin.omneky.prompt.adCopy": "Yeni ürünümüzle ilgili bir video reklam için başlık taslakları hazırla.",
  "marketplace.plugin.openart.tagline": "Yapay zekâ ile görseller ve videolar",
  "marketplace.plugin.openart.description":
    "OpenArt, ajanların yapay zekâ modelleriyle görsel ve video üretmesine ve düzenlemesine olanak tanır. Üretim OpenArt kredilerini kullanır.",
  "marketplace.plugin.openart.app":
    "Görsel ve video üretimi, tarayıcıyla oturum açarak OpenArt'ın MCP sunucusu üzerinden.",
  "marketplace.plugin.openart.prompt.image": "Gün batımında bir deniz fenerinin suluboya illüstrasyonunu üret.",
  "marketplace.plugin.openart.prompt.video": "Bu ürün fotoğrafının yavaşça döndüğü kısa bir video yap.",
  "marketplace.plugin.openart.prompt.variations": "Son görselimin üç farklı stil varyasyonunu oluştur.",
  "marketplace.plugin.opusclip.tagline": "Uzun videolardan kısa klipler",
  "marketplace.plugin.opusclip.description":
    "OpusClip, ajanların uzun videoları kısa kliplere dönüştürmesine ve kullanıcının hesabındaki klipleri ve projeleri okumasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi OpusClip hesabında oturum açar.",
  "marketplace.plugin.opusclip.app":
    "Klip üretimi ve proje erişimi, tarayıcıyla oturum açarak OpusClip'in MCP sunucusu üzerinden.",
  "marketplace.plugin.opusclip.prompt.clip": "Bu podcast bölümü bağlantısından kısa klipler yap.",
  "marketplace.plugin.opusclip.prompt.projects": "Son projelerimi ve durumlarını listele.",
  "marketplace.plugin.opusclip.prompt.bestClips": "Son projemdeki hangi kliplerin viral olma puanı en yüksek?",
  "marketplace.plugin.otter.tagline": "Toplantı dökümleri ve notlar",
  "marketplace.plugin.otter.description":
    "Otter.ai, ajanların kullanıcının Otter hesabındaki toplantı dökümlerini ve özetlerini aramasına ve okumasına olanak tanır. Erişim salt okunurdur.",
  "marketplace.plugin.otter.app":
    "Toplantı arama ve döküm okuma, tarayıcıyla oturum açarak Otter.ai'nin MCP sunucusu üzerinden.",
  "marketplace.plugin.otter.prompt.lastMeeting": "Son toplantımı özetle ve eylem maddelerini listele.",
  "marketplace.plugin.otter.prompt.search": "Bu ay fiyatlandırmanın konuşulduğu toplantıları bul.",
  "marketplace.plugin.otter.prompt.followUp": "Dünkü müşteri görüşmesinden bir takip e-postası taslağı hazırla.",
  "marketplace.plugin.pandadoc.tagline": "Belgeler, teklifler ve e-imzalar",
  "marketplace.plugin.pandadoc.description":
    "PandaDoc, ajanların belgeleri ve şablonları listelemesine, belge durumunu kontrol etmesine ve şablonlardan belge oluşturmasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi PandaDoc hesabında oturum açar.",
  "marketplace.plugin.pandadoc.app":
    "Belge ve şablon erişimi ile belge oluşturma, tarayıcıyla oturum açarak PandaDoc'un MCP sunucusu üzerinden.",
  "marketplace.plugin.pandadoc.prompt.status": "Belgelerimden hangileri imza bekliyor?",
  "marketplace.plugin.pandadoc.prompt.templates": "Teklif şablonlarımı listele.",
  "marketplace.plugin.pandadoc.prompt.draft": "Standart şablonumdan Acme Corp için bir teklif taslağı oluştur.",
  "marketplace.plugin.parallel.tagline": "Web araması ve içerik çıkarma",
  "marketplace.plugin.parallel.description":
    "Parallel, ajanların web'de arama yapmasına, sayfalardan içerik çıkarmasına ve güncel web kanıtlarından sorulara yanıt vermesine olanak tanır. Arama ve sayfa içeriği çıkarma için hesap veya anahtar gerekmez.",
  "marketplace.plugin.parallel.app":
    "Web araması, sayfa içeriği çıkarma ve web'e dayalı yanıtlar, oturum açmadan Parallel MCP sunucusu üzerinden.",
  "marketplace.plugin.parallel.prompt.search": "PostgreSQL'in son sürüm notlarını bul ve yeni özellikleri özetle.",
  "marketplace.plugin.parallel.prompt.extract": "Bu sayfadaki fiyat tablosunu çıkar.",
  "marketplace.plugin.parallel.prompt.question":
    "Hangi Avrupa ülkeleri eIDAS 2.0 dijital cüzdanını şimdiye kadar benimsedi? Kaynakları belirt.",
  "marketplace.plugin.pennylane.tagline": "Muhasebe ve faturalar",
  "marketplace.plugin.pennylane.description":
    "Pennylane, ajanların faturalar, işlemler ve defter kayıtları gibi muhasebe verilerini okumasına olanak tanır. Erişim salt okunurdur.",
  "marketplace.plugin.pennylane.app":
    "Fatura, işlem ve defter okuma, tarayıcıyla oturum açarak Pennylane'in MCP sunucusu üzerinden.",
  "marketplace.plugin.pennylane.prompt.unpaid": "Vadesi geçmiş müşteri faturalarını listele.",
  "marketplace.plugin.pennylane.prompt.expenses": "Geçen çeyreğin tedarikçi giderlerini kategoriye göre özetle.",
  "marketplace.plugin.pennylane.prompt.revenue": "Bu ayın geliri geçen yılın aynı ayıyla nasıl karşılaştırılıyor?",
  "marketplace.plugin.picsart.tagline": "Yapay zekâ görsel, video ve ses araçları",
  "marketplace.plugin.picsart.description":
    "Picsart, ajanların arka plan kaldırma ve çözünürlük artırma gibi yapay zekâ araçlarıyla görsel, video ve ses üretmesine ve düzenlemesine olanak tanır. Bazı araçlar Picsart kredilerini kullanır.",
  "marketplace.plugin.picsart.app":
    "Görsel, video ve ses üretimi ve düzenleme, tarayıcıyla oturum açarak Picsart'ın MCP sunucusu üzerinden.",
  "marketplace.plugin.picsart.prompt.removeBg": "Bu ürün fotoğrafının arka planını kaldır.",
  "marketplace.plugin.picsart.prompt.upscale": "Bu görselin çözünürlüğünü iki katına çıkar.",
  "marketplace.plugin.picsart.prompt.generate": "Bir kahve dükkânı açılışı için afiş görseli üret.",
  "marketplace.plugin.pipedrive.tagline": "Satış CRM anlaşmaları ve kişileri",
  "marketplace.plugin.pipedrive.description":
    "Pipedrive, ajanların anlaşmaları, kişileri ve etkinlikleri aramasına ve okumasına, kullanıcının CRM'inde kayıt oluşturup güncellemesine olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Pipedrive hesabında oturum açar.",
  "marketplace.plugin.pipedrive.app":
    "Anlaşma, kişi ve etkinlik yönetimi, tarayıcıyla oturum açarak Pipedrive'ın MCP sunucusu üzerinden.",
  "marketplace.plugin.pipedrive.prompt.pipeline": "Açık anlaşmalarımı aşamaya ve değere göre özetle.",
  "marketplace.plugin.pipedrive.prompt.stale": "Hangi anlaşmalarda son iki haftada hiç etkinlik olmadı?",
  "marketplace.plugin.pipedrive.prompt.activity":
    "Acme anlaşması için gelecek pazartesi bir takip araması etkinliği ekle.",
  "marketplace.plugin.planetscale.tagline": "Veritabanları, dallar ve sorgu içgörüleri",
  "marketplace.plugin.planetscale.description":
    "PlanetScale, ajanların veritabanlarını ve dalları listelemesine, şemaları ve sorgu içgörülerini okumasına ve kuruluş yöneticisinin izin verdiği şekilde sorgu çalıştırmasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi PlanetScale hesabında oturum açar.",
  "marketplace.plugin.planetscale.app":
    "Veritabanı, dal, şema ve sorgu içgörüsü erişimi, tarayıcıyla oturum açarak PlanetScale'in MCP sunucusu üzerinden.",
  "marketplace.plugin.planetscale.prompt.databases": "Veritabanlarımı ve dallarını listele.",
  "marketplace.plugin.planetscale.prompt.slowQueries": "Bu hafta main dalında en yavaş sorgular hangileriydi?",
  "marketplace.plugin.planetscale.prompt.schema": "main dalındaki users tablosunun şemasını göster.",
  "marketplace.plugin.planningcenter.tagline": "Kilise kişileri, ayinler ve gruplar",
  "marketplace.plugin.planningcenter.description":
    "Planning Center, ajanların kullanıcının kuruluşundaki kişileri, ayin planlarını, grupları, kayıtları, check-in'leri, takvimi ve bağış verilerini okumasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Planning Center hesabında oturum açar.",
  "marketplace.plugin.planningcenter.app":
    "Kişiler, ayinler, gruplar ve bağış verileri, tarayıcıyla oturum açarak Planning Center'ın MCP sunucusu üzerinden.",
  "marketplace.plugin.planningcenter.prompt.sunday": "Bu pazar kimler görev alacak ve kimler henüz onaylamadı?",
  "marketplace.plugin.planningcenter.prompt.checkins": "Check-in katılımı son iki ayda nasıl değişti?",
  "marketplace.plugin.planningcenter.prompt.groups": "Hafta içi akşamları toplanan grupları listele.",
  "marketplace.plugin.plaud.tagline": "Kayıtlar, dökümler ve özetler",
  "marketplace.plugin.plaud.description":
    "Plaud, ajanların kayıtları aramasına ve kullanıcının Plaud hesabındaki dökümleri ve yapay zekâ özetlerini okumasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Plaud hesabında oturum açar.",
  "marketplace.plugin.plaud.app":
    "Kayıt arama, dökümler ve özetler, tarayıcıyla oturum açarak Plaud'un MCP sunucusu üzerinden.",
  "marketplace.plugin.plaud.prompt.latest": "En son kaydımı özetle.",
  "marketplace.plugin.plaud.prompt.search": "Bu haftaki kayıtlardan bütçeden söz edenleri bul.",
  "marketplace.plugin.plaud.prompt.notes":
    "Dünkü kayıttan kararları ve eylem maddelerini içeren toplantı notları taslağı hazırla.",
  "marketplace.plugin.postman.tagline": "API koleksiyonları ve çalışma alanları",
  "marketplace.plugin.postman.description":
    "Postman, ajanların kullanıcının Postman hesabındaki çalışma alanlarını, koleksiyonları, ortamları ve API şartnamelerini okumasına ve güncellemesine olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Postman hesabında oturum açar.",
  "marketplace.plugin.postman.app":
    "Çalışma alanı, koleksiyon, ortam ve şartname erişimi, tarayıcıyla oturum açarak Postman'in MCP sunucusu üzerinden.",
  "marketplace.plugin.postman.prompt.collections": "Ekip çalışma alanımdaki koleksiyonları listele.",
  "marketplace.plugin.postman.prompt.document": "Payments API koleksiyonumdaki istekler için belge yaz.",
  "marketplace.plugin.profound.tagline": "Yapay zekâ arama görünürlüğü analitiği",
  "marketplace.plugin.profound.description":
    "Profound, ajanların bir markanın yapay zekâ yanıt motorlarında nasıl göründüğünü, görünürlük, alıntılar ve istem verileri dahil, okumasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Profound hesabında oturum açar.",
  "marketplace.plugin.profound.app":
    "Görünürlük, alıntı ve istem raporlama, tarayıcıyla oturum açarak Profound'un MCP sunucusu üzerinden.",
  "marketplace.plugin.profound.prompt.visibility":
    "Markamızın yapay zekâ yanıtlarındaki görünürlüğü bu ay nasıl değişti?",
  "marketplace.plugin.profound.prompt.citations":
    "Kategorimiz hakkındaki yanıtlarda en sık hangi alan adları alıntılanıyor?",
  "marketplace.plugin.profound.prompt.competitors": "Görünürlüğümüzü en büyük üç rakibimizle karşılaştır.",
  "marketplace.plugin.public.tagline": "Aracı kurum hesapları ve alım satım",
  "marketplace.plugin.public.description":
    "Public, ajanların bir Public müşterisinin hesaplarını, portföyünü, emir geçmişini ve piyasa fiyatlarını okumasına, emirleri önizlemesine ve vermesine olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Public hesabında oturum açar ve bu yolla verilen bir emir gerçek paralı, gerçek bir emirdir.",
  "marketplace.plugin.public.app":
    "Hesaplar, portföy, piyasa verileri ve emirler, tarayıcıyla oturum açarak Public'in MCP sunucusu üzerinden.",
  "marketplace.plugin.public.prompt.portfolio": "Public portföyümü ve bugün nasıl hareket ettiğini özetle.",
  "marketplace.plugin.public.prompt.quotes": "AAPL ve MSFT için son fiyatlar nedir?",
  "marketplace.plugin.public.prompt.orders": "Emirlerimden hangileri bu hafta gerçekleşti?",
  "marketplace.plugin.pylon.tagline": "Müşteri destek sorunları",
  "marketplace.plugin.pylon.description":
    "Pylon, ajanların oturum açan kullanıcının Pylon çalışma alanındaki destek sorunlarına, hesaplara ve kişilere bakmasına ve bunları güncellemesine olanak tanır. Önce bir Pylon yöneticisinin çalışma alanı için MCP erişimini açması gerekir.",
  "marketplace.plugin.pylon.app":
    "Destek sorunları, hesaplar ve kişiler, tarayıcıyla oturum açarak Pylon'un MCP sunucusu üzerinden.",
  "marketplace.plugin.pylon.prompt.waiting": "Hangi yüksek öncelikli sorunlar hâlâ yanıtımızı bekliyor?",
  "marketplace.plugin.pylon.prompt.accountIssues": "Acme hesabının açık sorunlarını özetle.",
  "marketplace.plugin.pylon.prompt.draftReply": "Giriş hatalarıyla ilgili en yeni soruna yanıt taslağı hazırla.",
  "marketplace.plugin.qonto.tagline": "İşletme bankacılığı ve kartlar",
  "marketplace.plugin.qonto.description":
    "Qonto, ajanların işletme hesaplarını, bakiyeleri, kartları ve işlemleri okumasına ve oturum açan kullanıcının izinleri dahilinde Qonto verileri üzerinde işlem yapmasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Qonto hesabında oturum açar.",
  "marketplace.plugin.qonto.app":
    "Hesaplar, kartlar ve işlemler, tarayıcıyla oturum açarak Qonto'nun MCP sunucusu üzerinden.",
  "marketplace.plugin.qonto.prompt.balances": "Qonto hesaplarımın her birinin bakiyesi nedir?",
  "marketplace.plugin.qonto.prompt.missingReceipts": "Geçen ayın fişi olmayan kart işlemlerini listele.",
  "marketplace.plugin.qonto.prompt.spendCategories": "Bu çeyrekteki harcamalarımızı kategoriye göre özetle.",
  "marketplace.plugin.quo.tagline": "İş telefonu aramaları ve mesajları",
  "marketplace.plugin.quo.description":
    "Quo (eski adıyla OpenPhone), ajanların oturum açan kullanıcının Quo çalışma alanında aramaları, kısa mesajları, arama dökümlerini ve kişileri okumasına ve mesaj göndermesine olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Quo hesabında oturum açar.",
  "marketplace.plugin.quo.app":
    "Aramalar, mesajlar, dökümler ve kişiler, tarayıcıyla oturum açarak Quo'nun MCP sunucusu üzerinden.",
  "marketplace.plugin.quo.prompt.missedCalls": "Dün kaçırdığım aramaları özetle.",
  "marketplace.plugin.quo.prompt.lastCall": "Jordan ile yaptığım son aramada müşteri ne söyledi?",
  "marketplace.plugin.quo.prompt.draftText": "En yeni okunmamış mesaja kısa mesajla yanıt taslağı hazırla.",
  "marketplace.plugin.raindrop.tagline": "Yer imleri ve vurgular",
  "marketplace.plugin.raindrop.description":
    "Raindrop.io, ajanların oturum açan kullanıcının yer imlerini, koleksiyonlarını, etiketlerini ve vurgularını aramasına, kaydetmesine ve düzenlemesine olanak tanır. MCP sunucusu beta aşamasındadır ve Raindrop.io Pro planı gerekir.",
  "marketplace.plugin.raindrop.app":
    "Yer imleri, koleksiyonlar, etiketler ve vurgular, tarayıcıyla oturum açarak Raindrop.io'nun MCP sunucusu üzerinden.",
  "marketplace.plugin.raindrop.prompt.findSaved": "TypeScript performansıyla ilgili kaydettiğim makaleleri bul.",
  "marketplace.plugin.raindrop.prompt.untagged": "Unsorted koleksiyonumdaki hangi yer imlerinin etiketi yok?",
  "marketplace.plugin.raindrop.prompt.highlights": "Bu ay kaydettiğim vurguları özetle.",
  "marketplace.plugin.ramp.tagline": "Harcama, kartlar ve faturalar",
  "marketplace.plugin.ramp.description":
    "Ramp, ajanların işlemler, kartlar ve faturalar gibi harcama verileriyle oturum açan kullanıcı olarak, o kullanıcının izinleri dahilinde çalışmasına olanak tanır. Kullanıcı oturum açarken tam veya salt okunur erişimi seçer.",
  "marketplace.plugin.ramp.app":
    "İşlemler, kartlar ve faturalar, tarayıcıyla oturum açarak Ramp'in MCP sunucusu üzerinden.",
  "marketplace.plugin.ramp.prompt.missingReceipts": "Bu ayki kart işlemlerimden hangilerinin fişi eksik?",
  "marketplace.plugin.ramp.prompt.departmentSpend":
    "Geçen çeyrek için şirket kartı harcamalarını departmana göre özetle.",
  "marketplace.plugin.ramp.prompt.bills": "Önümüzdeki iki haftada hangi faturaların vadesi geliyor?",
  "marketplace.plugin.readai.tagline": "Toplantı raporları ve dökümler",
  "marketplace.plugin.readai.description":
    "Read AI, ajanların oturum açan kullanıcının toplantı raporlarını, özetlerini, dökümlerini ve eylem maddelerini aramasına ve okumasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Read AI hesabında oturum açar.",
  "marketplace.plugin.readai.app":
    "Toplantı raporları, dökümler ve eylem maddeleri, tarayıcıyla oturum açarak Read AI'ın MCP sunucusu üzerinden.",
  "marketplace.plugin.readai.prompt.yesterday": "Dünkü toplantılarımı özetle.",
  "marketplace.plugin.readai.prompt.actionItems": "Bu hafta bana hangi eylem maddeleri atandı?",
  "marketplace.plugin.readai.prompt.decision": "Son ürün senkronunda lansman tarihi hakkında ne karar verdik?",
  "marketplace.plugin.readwise.tagline": "Vurgular ve kaydedilmiş okumalar",
  "marketplace.plugin.readwise.description":
    "Readwise, ajanların oturum açan kullanıcının vurgularında arama yapmasına ve Readwise Reader'a kaydedilen belgeleri okumasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Readwise hesabında oturum açar.",
  "marketplace.plugin.readwise.app":
    "Vurgular ve Reader belgeleri, tarayıcıyla oturum açarak Readwise'ın MCP sunucusu üzerinden.",
  "marketplace.plugin.readwise.prompt.topicHighlights": "Alışkanlık oluşturmayla ilgili vurgularımı bul.",
  "marketplace.plugin.readwise.prompt.unread": "Bu hafta Reader'a kaydettiğim ve henüz okumadığım neler var?",
  "marketplace.plugin.readwise.prompt.bookSummary": "Bitirdiğim son kitabın vurgularını özetle.",
  "marketplace.plugin.refero.tagline": "Arayüz tasarım referansları",
  "marketplace.plugin.refero.description":
    "Refero, ajanların tasarım referansı olarak gerçek uygulamalardan ve web sitelerinden oluşan bir ekran, akış ve stil kitaplığında arama yapmasına olanak tanır. Refero Pro aboneliği gerekir.",
  "marketplace.plugin.refero.app":
    "Tasarım referansı arama, tarayıcıyla oturum açarak Refero'nun MCP sunucusu üzerinden.",
  "marketplace.plugin.refero.prompt.onboarding": "Fintech uygulamalarının karşılama ekranlarını bul.",
  "marketplace.plugin.refero.prompt.pricing": "Aylık ve yıllık geçişi olan fiyatlandırma sayfalarını göster.",
  "marketplace.plugin.refero.prompt.emptyStates": "Bir görev yöneticisi için boş durum tasarımlarını bul.",
  "marketplace.plugin.restream.tagline": "Canlı yayınlar ve kayıtlar",
  "marketplace.plugin.restream.description":
    "Restream, ajanların oturum açan kullanıcının hesabında yayın etkinliklerini, hedefleri, kayıtları, klipleri ve yayın analitiğini okumasına ve yönetmesine olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Restream hesabında oturum açar.",
  "marketplace.plugin.restream.app":
    "Etkinlikler, hedefler, kayıtlar ve analitik, tarayıcıyla oturum açarak Restream'in MCP sunucusu üzerinden.",
  "marketplace.plugin.restream.prompt.upcoming": "Yaklaşan zamanlanmış yayınlarımı listele.",
  "marketplace.plugin.restream.prompt.viewers": "Son yayınımda hangi hedeflerim en çok izleyici aldı?",
  "marketplace.plugin.restream.prompt.recordings": "Geçen haftaki yayınlarımın kayıtlarını bul.",
  "marketplace.plugin.riverside.tagline": "Kayıtlar, klipler ve dökümler",
  "marketplace.plugin.riverside.description":
    "Riverside, ajanların oturum açan kullanıcının stüdyolarında kayıt dökümlerinde arama yapmasına, klip oluşturmasına ve kayıtları düzenlemesine olanak tanır. Riverside Grow planı veya üstü gerekir.",
  "marketplace.plugin.riverside.app":
    "Kayıtlar, klipler ve dökümler, tarayıcıyla oturum açarak Riverside'ın MCP sunucusu üzerinden.",
  "marketplace.plugin.riverside.prompt.findTopic":
    "Geçen haftaki bölümde konuğumun fiyatlandırmadan nerede söz ettiğini bul.",
  "marketplace.plugin.riverside.prompt.clipIdeas": "En son kaydımdan üç kısa klip öner.",
  "marketplace.plugin.riverside.prompt.transcriptSummary": "En son kaydımın dökümünü özetle.",
  "marketplace.plugin.roam.tagline": "Grafik notlar ve sayfalar",
  "marketplace.plugin.roam.description":
    "Roam Research, ajanların oturum açan kullanıcının Roam grafiklerinde blok ve sayfaları aramasına, okumasına ve eklemesine olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Roam hesabında oturum açar.",
  "marketplace.plugin.roam.app":
    "Grafik arama, sayfalar ve bloklar, tarayıcıyla oturum açarak Roam Research'ün MCP sunucusu üzerinden.",
  "marketplace.plugin.roam.prompt.dailyNotes": "Bu hafta günlük notlarıma ne yazdım?",
  "marketplace.plugin.roam.prompt.backlinks": "[[Project Atlas]]'a bağlantı veren tüm blokları bul.",
  "marketplace.plugin.roam.prompt.addNotes": "Günlük sayfama bugünkü toplantı notlarını içeren bir blok ekle.",
  "marketplace.plugin.runpod.tagline": "GPU pod'ları ve sunucusuz",
  "marketplace.plugin.runpod.description":
    "Runpod, ajanların oturum açan kullanıcının hesabındaki pod'ları, sunucusuz uç noktaları, şablonları ve ağ birimlerini listelemesine ve yönetmesine olanak tanır. Bir ajanın oluşturduğu pod'lar ve uç noktalar hesap kredisini kullanır.",
  "marketplace.plugin.runpod.app":
    "Pod'lar, sunucusuz uç noktalar, şablonlar ve birimler, tarayıcıyla oturum açarak Runpod'un MCP sunucusu üzerinden.",
  "marketplace.plugin.runpod.prompt.runningPods": "Çalışan pod'larımı ve GPU türlerini listele.",
  "marketplace.plugin.runpod.prompt.volumes": "Hangi ağ birimlerim var ve hangi veri merkezlerinde?",
  "marketplace.plugin.runpod.prompt.templates": "Oluşturduğum şablonları göster.",
  "marketplace.plugin.runway.tagline": "Yapay zekâ ile görsel ve video üretimi",
  "marketplace.plugin.runway.description":
    "Runway, ajanların oturum açan kullanıcının hesabında Runway modelleriyle görsel ve video üretmesine olanak tanır. Her üretim hesap kredilerini kullanır.",
  "marketplace.plugin.runway.app":
    "Görsel ve video üretimi, tarayıcıyla oturum açarak Runway'in MCP sunucusu üzerinden.",
  "marketplace.plugin.runway.prompt.productImage":
    "Ahşap bir masanın üzerindeki seramik bir kupanın kare ürün görselini üret.",
  "marketplace.plugin.runway.prompt.shortVideo": "Yağmurda bir kâğıt teknenin 5 saniyelik videosunu yap.",
  "marketplace.plugin.runway.prompt.imageToVideo": "Bu görseli yavaş bir kamera kaymasıyla kısa bir videoya dönüştür.",
  "marketplace.plugin.ryze.tagline": "Reklam kampanyası analitiği",
  "marketplace.plugin.ryze.description":
    "Ryze AI, ajanların oturum açan kullanıcının Ryze AI'a bağladığı reklam hesaplarında Google Ads ve Meta Ads kampanya performansını okumasına ve analiz etmesine olanak tanır.",
  "marketplace.plugin.ryze.app":
    "Google Ads ve Meta Ads analitiği, tarayıcıyla oturum açarak Ryze AI'ın MCP sunucusu üzerinden.",
  "marketplace.plugin.ryze.prompt.costPerConversion":
    "Geçen hafta hangi Google Ads kampanyalarında dönüşüm başına maliyet en yüksekti?",
  "marketplace.plugin.ryze.prompt.metaRoas": "Son 30 günün Meta Ads harcamasını ve ROAS'ını karşılaştır.",
  "marketplace.plugin.ryze.prompt.lowPerformers":
    "Hangi reklam setleri gözden geçirmem gerekecek kadar kötü performans gösteriyor?",
  "marketplace.plugin.salesloft.tagline": "Satış hattı ve kadanslar",
  "marketplace.plugin.salesloft.description":
    "Salesloft, ajanların oturum açan kullanıcının Salesloft çalışma alanında kişileri, hesapları, kadansları, aramaları ve anlaşmaları okumasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Salesloft hesabında oturum açar.",
  "marketplace.plugin.salesloft.app":
    "Kişiler, hesaplar, kadanslar, aramalar ve anlaşmalar, tarayıcıyla oturum açarak Salesloft'un MCP sunucusu üzerinden.",
  "marketplace.plugin.salesloft.prompt.staleDeals": "Anlaşmalarımdan hangilerinde iki haftadır hiç hareket yok?",
  "marketplace.plugin.salesloft.prompt.callSummary": "Acme hesabıyla yaptığım son aramayı özetle.",
  "marketplace.plugin.salesloft.prompt.replies": "Kadanslarımdaki hangi kişiler bu hafta yanıt verdi?",
  "marketplace.plugin.sanity.tagline": "İçerik sorguları ve belgeler",
  "marketplace.plugin.sanity.description":
    "Sanity, ajanların oturum açan kullanıcının projelerinde GROQ sorguları çalıştırmasına, belgeleri okuyup düzenlemesine ve Sanity belgelerinde arama yapmasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Sanity hesabında oturum açar.",
  "marketplace.plugin.sanity.app":
    "GROQ sorguları, belgeler ve belge arama, tarayıcıyla oturum açarak Sanity'nin MCP sunucusu üzerinden.",
  "marketplace.plugin.sanity.prompt.recentPosts": "Canlı veri kümemde bu ay yayımlanan blog yazılarını listele.",
  "marketplace.plugin.sanity.prompt.groq": "Görseli olmayan tüm ürünler için bir GROQ sorgusu yaz.",
  "marketplace.plugin.sanity.prompt.draftDoc":
    '"Spring release notes" başlıklı yeni bir makale belgesi taslağı hazırla.',
  "marketplace.plugin.scrapecreators.tagline": "Herkese açık sosyal medya verileri",
  "marketplace.plugin.scrapecreators.description":
    "Scrape Creators, ajanların TikTok, Instagram ve YouTube gibi sosyal platformlardan herkese açık profilleri, gönderileri ve yorumları okumasına olanak tanır. Kullanıcı oturum açarken tarayıcıda bir Scrape Creators API anahtarı girer ve her istek hesap kredilerini kullanır.",
  "marketplace.plugin.scrapecreators.app":
    "Herkese açık sosyal medya profilleri ve gönderileri, tarayıcıyla oturum açarak Scrape Creators'ın MCP sunucusu üzerinden.",
  "marketplace.plugin.scrapecreators.prompt.latestPosts": "@nasa Instagram hesabının son 10 gönderisini getir.",
  "marketplace.plugin.scrapecreators.prompt.followers": "@nike ve @adidas'ın TikTok takipçi sayılarını karşılaştır.",
  "marketplace.plugin.scrapecreators.prompt.channelVideos": "MKBHD YouTube kanalındaki son videoları özetle.",
  "marketplace.plugin.searchatlas.tagline": "SEO, içerik ve reklam verileri",
  "marketplace.plugin.searchatlas.description":
    "Search Atlas, ajanların oturum açan kullanıcının Search Atlas hesabında SEO, site denetimi, içerik ve PPC verilerini okumasına olanak tanır.",
  "marketplace.plugin.searchatlas.app":
    "SEO, site denetimi, içerik ve PPC verileri, tarayıcıyla oturum açarak Search Atlas'ın MCP sunucusu üzerinden.",
  "marketplace.plugin.searchatlas.prompt.lostRank": "Sitemin hangi anahtar kelimeleri bu hafta sıralamada geriledi?",
  "marketplace.plugin.searchatlas.prompt.audit": "Son site denetimimin en önemli sorunlarını özetle.",
  "marketplace.plugin.searchatlas.prompt.outline": "Yerel SEO hakkında bir blog yazısı için taslak hazırla.",
  "marketplace.plugin.semrush.tagline": "SEO ve trafik verileri",
  "marketplace.plugin.semrush.description":
    "Semrush, ajanların oturum açan kullanıcının Semrush hesabıyla anahtar kelime, alan adı, geri bağlantı ve trafik verilerini okumasına olanak tanır. İstekler o hesabın API birimlerini kullanır.",
  "marketplace.plugin.semrush.app":
    "Anahtar kelime, alan adı, geri bağlantı ve trafik verileri, tarayıcıyla oturum açarak Semrush'ın MCP sunucusu üzerinden.",
  "marketplace.plugin.semrush.prompt.competitors": "Hangi alan adları organik aramada notion.so ile rekabet ediyor?",
  "marketplace.plugin.semrush.prompt.longTail":
    "Koşu ayakkabılarıyla ilgili zorluk düzeyi düşük uzun kuyruklu anahtar kelimeler bul.",
  "marketplace.plugin.semrush.prompt.backlinks": "asana.com ve monday.com'un geri bağlantı profillerini karşılaştır.",
  "marketplace.plugin.seranking.tagline": "SEO verileri ve site denetimleri",
  "marketplace.plugin.seranking.description":
    "SE Ranking, ajanların oturum açan kullanıcının SE Ranking hesabıyla anahtar kelime, geri bağlantı, rakip ve site denetimi verilerini okumasına olanak tanır.",
  "marketplace.plugin.seranking.app":
    "Anahtar kelime, geri bağlantı, rakip ve denetim verileri, tarayıcıyla oturum açarak SE Ranking'in MCP sunucusu üzerinden.",
  "marketplace.plugin.seranking.prompt.rankings": "Takip ettiğim anahtar kelimeler bu hafta nasıl hareket etti?",
  "marketplace.plugin.seranking.prompt.competitorKeywords":
    "En büyük rakibimin sıralandığı ama benim sıralanmadığım anahtar kelimeler hangileri?",
  "marketplace.plugin.seranking.prompt.auditErrors": "Son site denetimimin en ciddi hatalarını listele.",
  "marketplace.plugin.servicem8.tagline": "Saha servisi işleri",
  "marketplace.plugin.servicem8.description":
    "ServiceM8, ajanların oturum açan kullanıcının ServiceM8 hesabında işlere, müşterilere, tekliflere ve programlara bakmasına ve bunları güncellemesine olanak tanır.",
  "marketplace.plugin.servicem8.app":
    "İşler, müşteriler, teklifler ve programlama, tarayıcıyla oturum açarak ServiceM8'in MCP sunucusu üzerinden.",
  "marketplace.plugin.servicem8.prompt.tomorrow": "Yarın için hangi işler programlandı?",
  "marketplace.plugin.servicem8.prompt.openQuotes": "Bu ay gönderilen ve henüz kabul edilmeyen teklifleri listele.",
  "marketplace.plugin.servicem8.prompt.jobNote":
    "12 King Street'teki tesisat onarımı için bir iş notu taslağı hazırla.",
  "marketplace.plugin.smartlead.tagline": "Soğuk e-posta kampanyaları",
  "marketplace.plugin.smartlead.description":
    "Smartlead, ajanların oturum açan kullanıcının Smartlead hesabında e-posta kampanyalarını, potansiyel müşterileri ve gönderim hesaplarını okumasına ve yönetmesine, kampanya istatistiklerini ve teslim edilebilirliği kontrol etmesine olanak tanır.",
  "marketplace.plugin.smartlead.app":
    "Kampanyalar, potansiyel müşteriler ve teslim edilebilirlik, tarayıcıyla oturum açarak Smartlead'in MCP sunucusu üzerinden.",
  "marketplace.plugin.smartlead.prompt.replyRates": "Geçen hafta hangi kampanyaların yanıt oranı en yüksekti?",
  "marketplace.plugin.smartlead.prompt.warmup": "E-posta hesaplarımdan hangilerinde ısınma sorunları var?",
  "marketplace.plugin.smartlead.prompt.draftSequence":
    "Yeni bir kampanya için üç adımlı bir takip dizisi taslağı hazırla ama başlatma.",
  "marketplace.plugin.snaptrade.tagline": "Aracı kurum portföy verileri",
  "marketplace.plugin.snaptrade.description":
    "SnapTrade, ajanların oturum açan kullanıcının SnapTrade'e bağladığı aracı kurum hesaplarından bakiyeleri, pozisyonları, emirleri ve hesap hareketlerini okumasına olanak tanır. Bu sunucu salt okunurdur ve işlem yapamaz.",
  "marketplace.plugin.snaptrade.app":
    "Bakiyeler, pozisyonlar, emirler ve hareketler, tarayıcıyla oturum açarak SnapTrade'in MCP sunucusu üzerinden.",
  "marketplace.plugin.snaptrade.prompt.positions": "Bağlı tüm aracı kurum hesaplarımdaki pozisyonlarımı özetle.",
  "marketplace.plugin.snaptrade.prompt.balances": "Aracı kurum hesaplarımın her birinde ne kadar nakit var?",
  "marketplace.plugin.snaptrade.prompt.activity": "Geçen ay hangi temettüleri aldım?",
  "marketplace.plugin.sonarqube.tagline": "Kod kalitesi ve güvenlik sorunları",
  "marketplace.plugin.sonarqube.description":
    "SonarQube Cloud, ajanların oturum açan kullanıcının kuruluşlarındaki projeler için sorunları, güvenlik noktalarını (hotspot), kalite kapısı durumunu ve metrikleri okumasına olanak tanır. Bu adres SonarQube Cloud'un EU bölgesi içindir.",
  "marketplace.plugin.sonarqube.app":
    "Sorunlar, güvenlik noktaları ve kalite kapıları, tarayıcıyla oturum açarak SonarQube Cloud'un MCP sunucusu üzerinden.",
  "marketplace.plugin.sonarqube.prompt.qualityGate": "Projemin main dalında kalite kapısı geçti mi?",
  "marketplace.plugin.sonarqube.prompt.criticalIssues": "Projemdeki hâlâ açık olan kritik sorunları listele.",
  "marketplace.plugin.sonarqube.prompt.hotspot": "Projemdeki en yeni güvenlik noktasını açıkla ve bir düzeltme öner.",
  "marketplace.plugin.spacefast.tagline": "Sayfaları Space olarak yayımlayın",
  "marketplace.plugin.spacefast.description":
    "Spacefast, ajanların web sitelerini, raporları ve panoları Space olarak yayımlamasına ve oturum açan kullanıcının Space'lerini listeleyip güncellemesine olanak tanır.",
  "marketplace.plugin.spacefast.app":
    "Space yayımlama ve güncelleme, tarayıcıyla oturum açarak Spacefast'in MCP sunucusu üzerinden.",
  "marketplace.plugin.spacefast.prompt.publishReport": "Bu raporu bir Space olarak yayımla.",
  "marketplace.plugin.spacefast.prompt.listSpaces":
    "Space'lerimi ve her birinin en son ne zaman güncellendiğini listele.",
  "marketplace.plugin.spacefast.prompt.bakerySite":
    "Fırınım için tek sayfalık bir web sitesi yap ve Space olarak yayımla.",
  "marketplace.plugin.speko.tagline": "Sesli yapay zekâ ajanları",
  "marketplace.plugin.speko.description":
    "Speko, ajanların oturum açan kullanıcının Speko hesabında sesli yapay zekâ ajanları oluşturmasına ve yönetmesine, aramalarını, oturumlarını, bilgi tabanlarını ve değerlendirmelerini okumasına olanak tanır.",
  "marketplace.plugin.speko.app":
    "Sesli ajanlar, aramalar ve bilgi tabanları, tarayıcıyla oturum açarak Speko'nun MCP sunucusu üzerinden.",
  "marketplace.plugin.speko.prompt.listAgents": "Sesli ajanlarımı ve telefon numaralarını listele.",
  "marketplace.plugin.speko.prompt.todayCalls": "Destek ajanımın bugün ele aldığı aramaları özetle.",
  "marketplace.plugin.speko.prompt.draftPrompt":
    "Diş randevusu alan bir sesli ajan için sistem istemi taslağı hazırla.",
  "marketplace.plugin.square.tagline": "Ödemeler, siparişler ve katalog",
  "marketplace.plugin.square.description":
    "Square, ajanların oturum açan satıcının Square hesabında ödemeleri, siparişleri, katalog ürünlerini, müşterileri ve stoğu okumasına ve yönetmesine olanak tanır.",
  "marketplace.plugin.square.app":
    "Ödemeler, siparişler, katalog ve müşteriler, tarayıcıyla oturum açarak Square'in MCP sunucusu üzerinden.",
  "marketplace.plugin.square.prompt.sales": "Dünkü toplam satışlarım ne kadardı?",
  "marketplace.plugin.square.prompt.lowStock": "Katalogdaki hangi ürünlerin stoğu azaldı?",
  "marketplace.plugin.square.prompt.regulars": "Bu ay beş defadan fazla ziyaret eden müşteriler kimler?",
  "marketplace.plugin.statsig.tagline": "Özellik kapıları ve deneyler",
  "marketplace.plugin.statsig.description":
    "Statsig, ajanların bir Statsig projesinde özellik kapılarına, dinamik yapılandırmalara, deneylere ve metriklere bakmasına ve projenin inceleme kurallarının hâlâ geçerli olduğu değişiklik taslakları hazırlamasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Statsig hesabında oturum açar.",
  "marketplace.plugin.statsig.app":
    "Özellik kapısı, deney ve metrik arama ile düzenlemeler, tarayıcıyla oturum açarak Statsig'in MCP sunucusu üzerinden.",
  "marketplace.plugin.statsig.prompt.staleGates":
    "Hangi özellik kapıları bir aydan uzun süredir tamamen kullanıma açık ve temizlenebilir?",
  "marketplace.plugin.statsig.prompt.experimentResults": "Ödeme deneyinin şimdiye kadarki sonuçlarını özetle.",
  "marketplace.plugin.statsig.prompt.gateDraft":
    "Beta arama sayfası için yalnızca iç kullanıcıları hedefleyen yeni bir özellik kapısı taslağı hazırla.",
  "marketplace.plugin.sunsama.tagline": "Günlük planlama ve görevler",
  "marketplace.plugin.sunsama.description":
    "Sunsama, ajanların günlük planı okumasına, görevleri ve alt görevleri oluşturup güncellemesine ve bunları kanallar halinde düzenlemesine olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Sunsama hesabında oturum açar.",
  "marketplace.plugin.sunsama.app":
    "Günlük plan, görev ve alt görev yönetimi, tarayıcıyla oturum açarak Sunsama'nın MCP sunucusu üzerinden.",
  "marketplace.plugin.sunsama.prompt.today": "Bugün için planımda ne var ve ne kadar süre planlanmış?",
  "marketplace.plugin.sunsama.prompt.backlog": "Birikmiş işlerimdeki hangi görevlerin süre tahmini yok?",
  "marketplace.plugin.sunsama.prompt.addTask":
    "Yarın için üç aylık bütçeyi gözden geçirme görevi ekle, 30 dakika tahminiyle.",
  "marketplace.plugin.superhuman.tagline": "E-posta ve takvim",
  "marketplace.plugin.superhuman.description":
    "Superhuman Mail, ajanların oturum açan Superhuman hesabında gelen kutusunda arama yapmasına, konuşma dizilerini okumasına, yanıt taslakları hazırlamasına ve takvim etkinliklerine bakmasına olanak tanır. Taslaklar kullanıcının gözden geçirmesi için Superhuman Mail'de görünür.",
  "marketplace.plugin.superhuman.app":
    "Gelen kutusu arama, konuşma dizisi okuma, yanıt taslakları ve takvim arama, tarayıcıyla oturum açarak Superhuman'ın MCP sunucusu üzerinden.",
  "marketplace.plugin.superhuman.prompt.inboxSummary": "Bu sabahki, yanıt bekleyen okunmamış e-postaları özetle.",
  "marketplace.plugin.superhuman.prompt.findThread": "Tasarım ajansıyla lansman tarihi hakkındaki son yazışmayı bul.",
  "marketplace.plugin.superhuman.prompt.draftReply":
    "Anna'ya perşembe öğleden sonrası için toplantı öneren bir yanıt taslağı hazırla.",
  "marketplace.plugin.superme.tagline": "Deneyimli kişilerden tavsiyeler",
  "marketplace.plugin.superme.description":
    "SuperMe, ajanların uzmanların kendi yazıları ve çalışmaları üzerinde eğittiği yapay zekâ profillerine soru sormasına ve deneyimlerine dayalı yanıtlar almasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi SuperMe hesabında oturum açar.",
  "marketplace.plugin.superme.app":
    "Uzmanların yapay zekâ profillerine sorular, tarayıcıyla oturum açarak SuperMe'nin MCP sunucusu üzerinden.",
  "marketplace.plugin.superme.prompt.pricingAdvice":
    "B2B girişimleri yönetmiş kişilere ilk fiyatlarını nasıl belirlediklerini sor.",
  "marketplace.plugin.superme.prompt.hiring":
    "Deneyimli mühendislik yöneticileri ilk platform mühendisini işe almak hakkında ne diyor?",
  "marketplace.plugin.superme.prompt.fundraise":
    "Tohum yatırım turu yapmış kişileri bul ve yatırımcı güncellemeleri hakkındaki tavsiyelerini özetle.",
  "marketplace.plugin.supermemory.tagline": "Konuşmalar arası hafıza",
  "marketplace.plugin.supermemory.description":
    "Supermemory, ajanların olguları ve tercihleri kaydetmesine ve daha sonra diğer konuşmalarda ve araçlarda hatırlamasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Supermemory hesabında oturum açar.",
  "marketplace.plugin.supermemory.app":
    "Hafıza kaydetme ve hatırlama, tarayıcıyla oturum açarak Supermemory'nin MCP sunucusu üzerinden.",
  "marketplace.plugin.supermemory.prompt.recall": "Kod incelemeleri için tercihlerim hakkında neyi hatırlıyorsun?",
  "marketplace.plugin.supermemory.prompt.save":
    "Hazırlık veritabanının gelecek hafta yeni bölgeye taşınacağını hatırla.",
  "marketplace.plugin.supermemory.prompt.project": "Geçen ay karşılama projesi hakkında ne karar verdik?",
  "marketplace.plugin.svelte.tagline": "Svelte ve SvelteKit belgeleri",
  "marketplace.plugin.svelte.description":
    "Svelte, ajanlara güncel Svelte 5 ve SvelteKit belgelerini verir, Svelte bileşenlerini sorunlar açısından kontrol eder ve Playground bağlantıları oluşturur. Hesap veya anahtar gerektirmez.",
  "marketplace.plugin.svelte.app":
    "Svelte belgeleri, bileşen kontrolleri ve Playground bağlantıları, oturum açmadan Svelte MCP sunucusu üzerinden.",
  "marketplace.plugin.svelte.prompt.runes": "Bu bileşeni store'lardan rune'lara nasıl taşırım?",
  "marketplace.plugin.svelte.prompt.autofix": "Bu Svelte bileşenini sorunlar açısından kontrol et ve düzeltmeler öner.",
  "marketplace.plugin.svelte.prompt.load": "SvelteKit sayfasında verileri sunucuda nasıl yüklerim?",
  "marketplace.plugin.syncro.tagline": "MSP destek talepleri ve varlıklar",
  "marketplace.plugin.syncro.description":
    "Syncro, ajanların Syncro PSA ve RMM hesabında destek taleplerini, müşterileri, varlıkları ve faturaları okumasına ve güncellemesine olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Syncro hesabında oturum açar.",
  "marketplace.plugin.syncro.app":
    "Destek talebi, müşteri, varlık ve fatura erişimi, tarayıcıyla oturum açarak Syncro'nun MCP sunucusu üzerinden.",
  "marketplace.plugin.syncro.prompt.openTickets": "Hangi açık destek taleplerinde üç gündür güncelleme yok?",
  "marketplace.plugin.syncro.prompt.customerAssets":
    "Acme Dental müşterisinin varlıklarını ve son check-in zamanlarını listele.",
  "marketplace.plugin.syncro.prompt.ticketNote":
    "Yazıcı talebine şimdiye kadar atılan adımları özetleyen bir not taslağı hazırla.",
  "marketplace.plugin.tableau.tagline": "Tableau Cloud analitiği",
  "marketplace.plugin.tableau.description":
    "Tableau, ajanların Tableau Cloud'da yayımlanmış veri kaynaklarını bulmasına, sorgulamasına ve çalışma kitaplarını, görünümleri ve Pulse metriklerini oturum açan kullanıcının izinleriyle okumasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Tableau Cloud sitesinde oturum açar.",
  "marketplace.plugin.tableau.app":
    "Veri kaynağı sorguları, çalışma kitabı ve görünüm arama ile Pulse metrikleri, tarayıcıyla oturum açarak Tableau'nun MCP sunucusu üzerinden.",
  "marketplace.plugin.tableau.prompt.salesRegion":
    "Superstore veri kaynağında geçen çeyrekte en yüksek satış hangi bölgede oldu?",
  "marketplace.plugin.tableau.prompt.findDashboard":
    "Müşteri kaybıyla ilgili panoları bul ve sahiplerinin kim olduğunu söyle.",
  "marketplace.plugin.tableau.prompt.metricTrend": "Haftalık aktif kullanıcı metriği son ayda nasıl değişti?",
  "marketplace.plugin.tavily.tagline": "Ajanlar için web araması",
  "marketplace.plugin.tavily.description":
    "Tavily, ajanların web'de arama yapmasına, sayfaların içeriğini çıkarmasına ve bir siteyi taramasına veya haritalamasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Tavily hesabında oturum açar ve aramalar o hesabın kredilerini kullanır.",
  "marketplace.plugin.tavily.app":
    "Web araması, sayfa içeriği çıkarma ve site tarama, tarayıcıyla oturum açarak Tavily'nin MCP sunucusu üzerinden.",
  "marketplace.plugin.tavily.prompt.news":
    "AB yapay zekâ düzenlemesiyle ilgili bu haftanın haberlerini ara ve kaynaklarla özetle.",
  "marketplace.plugin.tavily.prompt.extract": "Satıcının fiyatlandırma sayfasındaki fiyat tablosunu çıkar.",
  "marketplace.plugin.tavily.prompt.siteMap":
    "Belge sitesini haritala ve kimlik doğrulamayla ilgili sayfaları listele.",
  "marketplace.plugin.tessie.tagline": "Tesla araç verileri",
  "marketplace.plugin.tessie.description":
    "Tessie, ajanların kullanıcının Tesla araçlarının batarya, şarj, konum ve sürüş geçmişi gibi durumunu okumasına ve hesabın izin verdiği araç komutlarını göndermesine olanak tanır. Her kullanıcı kendi Tessie hesabındaki bir erişim belirteciyle bağlanır. Belirteç araçları kontrol edebilir; bu yüzden onu yalnızca güvendiğiniz ajanlara verin.",
  "marketplace.plugin.tessie.app":
    "Araç durumu, sürüş geçmişi ve araç komutları, bir erişim belirteciyle Tessie'nin MCP sunucusu üzerinden.",
  "marketplace.plugin.tessie.prompt.battery": "Arabamın batarya seviyesi ve menzili şu anda nedir?",
  "marketplace.plugin.tessie.prompt.drives": "Geçen haftaki sürüşlerimi mesafe ve kullanılan enerjiyle özetle.",
  "marketplace.plugin.tessie.prompt.charging": "Bu ay evde ne kadar şarj ettim?",
  "marketplace.plugin.tinyfish.tagline": "Web araması ve gezinme",
  "marketplace.plugin.tinyfish.description":
    "TinyFish, ajanların web'de arama yapmasına, sayfaları getirmesine ve sitelerde gezinip veri çıkaran tarayıcı ajanları çalıştırmasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi TinyFish hesabında oturum açar ve tarayıcı ile ajan çalıştırmaları o hesabın kredilerini kullanır.",
  "marketplace.plugin.tinyfish.app":
    "Web araması, sayfa getirme ve tarayıcı ajanları, tarayıcıyla oturum açarak TinyFish'in MCP sunucusu üzerinden.",
  "marketplace.plugin.tinyfish.prompt.comparePrices":
    "Bu dizüstü bilgisayar modelinin üç perakende sitesindeki liste fiyatlarını karşılaştır.",
  "marketplace.plugin.tinyfish.prompt.extractList":
    "Bu konferans sitesindeki yaklaşan etkinliklerin adlarını ve tarihlerini topla.",
  "marketplace.plugin.tinyfish.prompt.search": "Ayaklı masalarla ilgili son yorumları ara ve özetle.",
  "marketplace.plugin.tradingview.tagline": "Piyasa verileri ve analitik",
  "marketplace.plugin.tradingview.description":
    "TradingView, ajanların oturum açan TradingView hesabıyla semboller için fiyatlar ve teknik göstergeler gibi piyasa verilerini ve analitiği okumasına olanak tanır. İşlem yapmaz.",
  "marketplace.plugin.tradingview.app":
    "Piyasa verileri ve teknik analiz, tarayıcıyla oturum açarak TradingView'in MCP sunucusu üzerinden.",
  "marketplace.plugin.tradingview.prompt.symbolOverview":
    "AAPL'ın son bir aydaki fiyat hareketine genel bir bakış ver.",
  "marketplace.plugin.tradingview.prompt.indicators":
    "BTCUSD için günlük grafikte RSI ve hareketli ortalamalar ne gösteriyor?",
  "marketplace.plugin.tradingview.prompt.compare":
    "S&P 500 ve Nasdaq 100'ün yıl başından bu yana performansını karşılaştır.",
  "marketplace.plugin.transcriptapi.tagline": "YouTube dökümleri",
  "marketplace.plugin.transcriptapi.description":
    "TranscriptAPI, ajanların YouTube videolarının dökümlerini almasına ve YouTube videolarında ve kanallarında arama yapmasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi TranscriptAPI hesabında oturum açar ve istekler o hesabın kredilerini kullanır.",
  "marketplace.plugin.transcriptapi.app":
    "YouTube dökümleri ve video arama, tarayıcıyla oturum açarak TranscriptAPI'nin MCP sunucusu üzerinden.",
  "marketplace.plugin.transcriptapi.prompt.summarizeVideo":
    "Bu YouTube videosunun dökümünü al ve ana noktalarını özetle.",
  "marketplace.plugin.transcriptapi.prompt.quotes":
    "Konuşmacının bu konuşmada fiyatlandırma hakkında söylediklerini zaman damgalarıyla bul.",
  "marketplace.plugin.transcriptapi.prompt.channelVideos": "Bu kanalın son videolarını ve konularını listele.",
  "marketplace.plugin.truthifi.tagline": "Yatırım hesabı içgörüleri",
  "marketplace.plugin.truthifi.description":
    "Truthifi, ajanların kullanıcının bağlı yatırım hesaplarını, varlıklarını, ücretlerini ve performansını okumasına olanak tanır. Erişim salt okunurdur ve her kullanıcı tarayıcı üzerinden kendi Truthifi hesabında oturum açar.",
  "marketplace.plugin.truthifi.app":
    "Salt okunur yatırım hesabı verileri, tarayıcıyla oturum açarak Truthifi'ın MCP sunucusu üzerinden.",
  "marketplace.plugin.truthifi.prompt.allocation": "Tüm hesaplarımdaki güncel varlık dağılımım nedir?",
  "marketplace.plugin.truthifi.prompt.fees": "Fonlarımdan hangilerinin ücretleri en yüksek?",
  "marketplace.plugin.truthifi.prompt.performance": "Portföyüm bu yıl geçen yıla göre nasıl performans gösterdi?",
  "marketplace.plugin.turso.tagline": "Turso Cloud veritabanları",
  "marketplace.plugin.turso.description":
    "Turso, ajanların bir Turso Cloud hesabındaki veritabanlarını listelemesine ve yönetmesine ve bunlara karşı SQL çalıştırmasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Turso hesabında oturum açar.",
  "marketplace.plugin.turso.app":
    "Veritabanı yönetimi ve SQL sorguları, tarayıcıyla oturum açarak Turso'nun MCP sunucusu üzerinden.",
  "marketplace.plugin.turso.prompt.listDbs": "Turso veritabanlarımı ve çalıştıkları bölgeleri listele.",
  "marketplace.plugin.turso.prompt.schema": "app veritabanındaki tabloların şemasını göster.",
  "marketplace.plugin.turso.prompt.query": "users tablosuna göre son yedi günde kaç kullanıcı kaydoldu?",
  "marketplace.plugin.twilioDocs.tagline": "Twilio API belgeleri",
  "marketplace.plugin.twilioDocs.description":
    "Twilio Docs, ajanların Twilio belgelerinde arama yapmasına ve Messaging, Voice ve Verify gibi Twilio API işlemlerinin tam parametre şemalarını okumasına olanak tanır. Hesap veya anahtar gerektirmez.",
  "marketplace.plugin.twilioDocs.app":
    "Twilio belgeleri ve API şeması arama, oturum açmadan Twilio MCP sunucusu üzerinden.",
  "marketplace.plugin.twilioDocs.prompt.sendSms":
    "Twilio API'sinin durum geri çağrısıyla SMS göndermesi için hangi parametrelere ihtiyacı var?",
  "marketplace.plugin.twilioDocs.prompt.verify":
    "Twilio Verify ile telefon doğrulamasını nasıl başlatır ve kontrol ederim?",
  "marketplace.plugin.twilioDocs.prompt.a2p": "ABD'de A2P 10DLC mesajlaşması için neyi kaydettirmem gerekiyor?",
  "marketplace.plugin.typeform.tagline": "Formlar ve yanıtlar",
  "marketplace.plugin.typeform.description":
    "Typeform, ajanların oturum açan hesapta formlar oluşturup düzenlemesine, form yanıtlarını okuyup analiz etmesine olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Typeform hesabında oturum açar.",
  "marketplace.plugin.typeform.app":
    "Form oluşturma ve yanıt analizi, tarayıcıyla oturum açarak Typeform'un MCP sunucusu üzerinden.",
  "marketplace.plugin.typeform.prompt.summarizeResponses": "Bu ayki müşteri geri bildirim formunun yanıtlarını özetle.",
  "marketplace.plugin.typeform.prompt.draftForm": "Beş soruluk bir etkinlik kayıt formu taslağı hazırla.",
  "marketplace.plugin.typeform.prompt.lowScores": "6'nın altında puan veren katılımcılar kimler ve ne dediler?",
  "marketplace.plugin.typefully.tagline": "Sosyal gönderi taslakları",
  "marketplace.plugin.typefully.description":
    "Typefully, ajanların taslak yazmasına ve düzenlemesine, gönderi kuyruğunu yönetmesine ve oturum açan kullanıcının sosyal hesapları için gönderi zamanlamasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Typefully hesabında oturum açar.",
  "marketplace.plugin.typefully.app":
    "Taslak yazma, kuyruk yönetimi ve zamanlama, tarayıcıyla oturum açarak Typefully'nin MCP sunucusu üzerinden.",
  "marketplace.plugin.typefully.prompt.threadDraft":
    "Bu sürüm notlarından bu hafta ne yayımladığımızı anlatan bir dizi (thread) taslağı hazırla.",
  "marketplace.plugin.typefully.prompt.queue": "Önümüzdeki yedi gün için kuyruğumda hangi gönderiler var?",
  "marketplace.plugin.typefully.prompt.rewrite":
    "Son taslağımı daha kısa ve daha anlaşılır olacak şekilde yeniden yaz.",
  "marketplace.plugin.ubersuggest.tagline": "SEO anahtar kelime araştırması",
  "marketplace.plugin.ubersuggest.description":
    "Ubersuggest, ajanların anahtar kelime fikirlerini, arama hacmini, alan adı trafiğini, geri bağlantıları ve site denetimi verilerini okumasına olanak tanır. Erişim salt okunurdur ve her kullanıcı tarayıcı üzerinden kendi Ubersuggest hesabında oturum açar.",
  "marketplace.plugin.ubersuggest.app":
    "Anahtar kelime, trafik, geri bağlantı ve site denetimi verileri, tarayıcıyla oturum açarak NP Digital'in MCP sunucusu üzerinden.",
  "marketplace.plugin.ubersuggest.prompt.keywords":
    "Proje yönetimi yazılımı için arama hacimleriyle birlikte anahtar kelime fikirleri bul.",
  "marketplace.plugin.ubersuggest.prompt.competitor":
    "Bir rakibin alan adının tahmini trafiğe göre en iyi sayfaları nelerdir?",
  "marketplace.plugin.ubersuggest.prompt.backlinks":
    "Sitemin geri bağlantılarını ve en güçlü yönlendiren alan adlarını özetle.",
  "marketplace.plugin.upwork.tagline": "Serbest çalışan işleri ve yetenekler",
  "marketplace.plugin.upwork.description":
    "Upwork, ajanların oturum açan Upwork hesabında iş ve serbest çalışan aramasına, iş ilanı taslakları hazırlamasına ve teklifleri ve sözleşmeleri gözden geçirmesine olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Upwork hesabında oturum açar.",
  "marketplace.plugin.upwork.app":
    "İş ve yetenek arama, iş ilanı taslakları ve teklif inceleme, tarayıcıyla oturum açarak Upwork'ün MCP sunucusu üzerinden.",
  "marketplace.plugin.upwork.prompt.findTalent":
    "Güçlü yorumları olan ve saat ücreti 80 doların altında serbest çalışan React geliştiricileri bul.",
  "marketplace.plugin.upwork.prompt.draftJob": "İki haftalık bir logo tasarım projesi için iş ilanı taslağı hazırla.",
  "marketplace.plugin.upwork.prompt.proposals": "Veri girişi işime gelen teklifleri özetle ve sırala.",
  "marketplace.plugin.videogen.tagline": "Yapay zekâ ile video oluşturma",
  "marketplace.plugin.videogen.description":
    "VideoGen, ajanların oturum açan VideoGen hesabında bir senaryodan veya istemden video, görsel, seslendirme ve müzik oluşturmasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi VideoGen hesabında oturum açar.",
  "marketplace.plugin.videogen.app":
    "Video, görsel ve seslendirme üretimi, tarayıcıyla oturum açarak VideoGen'in MCP sunucusu üzerinden.",
  "marketplace.plugin.videogen.prompt.explainer": "Bu ürün açıklamasından 60 saniyelik bir tanıtım videosu yap.",
  "marketplace.plugin.videogen.prompt.voiceover": "Bu senaryo için sakin ve net bir sesle seslendirme oluştur.",
  "marketplace.plugin.videogen.prompt.socialClip":
    "Bu blog yazısını sosyal medya için kısa dikey bir videoya dönüştür.",
  "marketplace.plugin.vidiq.tagline": "YouTube araştırma ve analitiği",
  "marketplace.plugin.vidiq.description":
    "vidIQ, ajanların YouTube kanal ve video istatistiklerini, anahtar kelime verilerini ve trendleri okumasına olanak tanır. Erişim salt okunurdur ve her kullanıcı tarayıcı üzerinden kendi vidIQ hesabında oturum açar.",
  "marketplace.plugin.vidiq.app":
    "YouTube kanal analitiği ve anahtar kelime araştırması, tarayıcıyla oturum açarak vidIQ'nun MCP sunucusu üzerinden.",
  "marketplace.plugin.vidiq.prompt.topVideos": "Son 90 günde hangi videolarım en çok izlendi?",
  "marketplace.plugin.vidiq.prompt.keywords":
    "Evde espresso hakkında bir video için rekabet düzeyleriyle birlikte anahtar kelime fikirleri bul.",
  "marketplace.plugin.vidiq.prompt.competitors": "Kanalımın büyümesini benzer iki kanalla karşılaştır.",
  "marketplace.plugin.webflow.tagline": "Siteler ve CMS içeriği",
  "marketplace.plugin.webflow.description":
    "Webflow, ajanların oturum açan kullanıcının yetkilendirdiği Webflow çalışma alanlarında siteleri, sayfaları ve CMS koleksiyonlarını okumasına ve güncellemesine olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Webflow hesabında oturum açar.",
  "marketplace.plugin.webflow.app":
    "Site, sayfa ve CMS yönetimi, tarayıcıyla oturum açarak Webflow'un MCP sunucusu üzerinden.",
  "marketplace.plugin.webflow.prompt.cmsItems":
    "Blog koleksiyonundaki taslak öğeleri ve en son ne zaman düzenlendiklerini listele.",
  "marketplace.plugin.webflow.prompt.seoCheck": "Sitemdeki hangi sayfalarda meta açıklaması yok?",
  "marketplace.plugin.webflow.prompt.draftPost": "Bu notlardan CMS'te taslak bir blog yazısı oluştur.",
  "marketplace.plugin.wellnessproject.tagline": "Fitness ve sağlık verileri",
  "marketplace.plugin.wellnessproject.description":
    "Wellness Project, ajanların oturum açan hesapta antrenmanları, beslenmeyi, uykuyu, vücut metriklerini ve giyilebilir cihaz verilerini okumasına ve kaydetmesine olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Wellness Project hesabında oturum açar.",
  "marketplace.plugin.wellnessproject.app":
    "Antrenman, beslenme, uyku ve giyilebilir cihaz verileri, tarayıcıyla oturum açarak Wellness Project'in MCP sunucusu üzerinden.",
  "marketplace.plugin.wellnessproject.prompt.trainingWeek":
    "Bu haftaki antrenman hacmimi geçen haftayla karşılaştırarak özetle.",
  "marketplace.plugin.wellnessproject.prompt.sleepTrend": "Uykum son ayda nasıl değişti?",
  "marketplace.plugin.wellnessproject.prompt.logWorkout": "Bugünkü antrenmanı kaydet: 100 kg ile 5 set 5 squat.",
  "marketplace.plugin.whop.tagline": "Dijital ürünler ve üyelikler",
  "marketplace.plugin.whop.description":
    "Whop, ajanların oturum açan Whop hesabındaki ürünler, üyelikler ve ödemeler gibi canlı verileri okumasına ve değiştirmesine, Whop geliştirici belgelerinde arama yapmasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Whop hesabında oturum açar.",
  "marketplace.plugin.whop.app":
    "Canlı Whop verileri ve belge arama, tarayıcıyla oturum açarak Whop'un MCP sunucusu üzerinden.",
  "marketplace.plugin.whop.prompt.members": "Ürünlerimin her birinin kaç aktif üyeliği var?",
  "marketplace.plugin.whop.prompt.revenue": "Son 30 günün ödemelerini ürüne göre özetle.",
  "marketplace.plugin.whop.prompt.apiDocs": "Uygulamamda bir Whop webhook'unu nasıl doğrularım? Belgelere bak.",
  "marketplace.plugin.windsor.tagline": "Birçok kaynaktan pazarlama verileri",
  "marketplace.plugin.windsor.description":
    "Windsor.ai, ajanların kullanıcının Windsor.ai hesabına bağlı Google Ads, Meta Ads, GA4 ve HubSpot gibi kaynaklardan pazarlama ve analitik verilerini sorgulamasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Windsor.ai hesabında oturum açar.",
  "marketplace.plugin.windsor.app":
    "Pazarlama ve analitik veri sorguları, tarayıcıyla oturum açarak Windsor.ai'nin MCP sunucusu üzerinden.",
  "marketplace.plugin.windsor.prompt.adSpend":
    "Geçen ay Google Ads ve Meta Ads genelinde reklam harcamasını ve dönüşümleri karşılaştır.",
  "marketplace.plugin.windsor.prompt.campaigns": "Bu çeyrekte hangi kampanyaların edinme başına maliyeti en yüksekti?",
  "marketplace.plugin.windsor.prompt.traffic": "Son 30 günün GA4 oturumlarını kanala göre özetle.",
  "marketplace.plugin.withings.tagline": "Sağlık ölçümleri",
  "marketplace.plugin.withings.description":
    "Withings, ajanların kullanıcının kilo, vücut kompozisyonu, tansiyon, uyku ve aktivite verilerini okumasına ve kullanıcı onayladıktan sonra ölçüm kaydetmesine olanak tanır. Etkin bir Withings+ üyeliği gerekir ve her kullanıcı tarayıcı üzerinden kendi Withings hesabında oturum açar.",
  "marketplace.plugin.withings.app":
    "Kilo, tansiyon, uyku ve aktivite verileri, tarayıcıyla oturum açarak Withings'in MCP sunucusu üzerinden.",
  "marketplace.plugin.withings.prompt.weightTrend": "Kilom son üç ayda nasıl değişti?",
  "marketplace.plugin.withings.prompt.bloodPressure": "Doktorum için son aydaki tansiyon ölçümlerimi özetle.",
  "marketplace.plugin.withings.prompt.sleepSteps": "8.000 adımdan fazla yürüdüğüm günlerde daha iyi uyudum mu?",
  "marketplace.plugin.wix.tagline": "Wix siteleri ve geliştirici belgeleri",
  "marketplace.plugin.wix.description":
    "Wix, ajanların Wix geliştirici belgelerinde arama yapmasına, oturum açan hesaptaki siteleri listelemesine ve seçilen bir sitede Wix API'lerini çağırmasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Wix hesabında oturum açar.",
  "marketplace.plugin.wix.app":
    "Wix belge arama, site arama ve site API çağrıları, tarayıcıyla oturum açarak Wix'in MCP sunucusu üzerinden.",
  "marketplace.plugin.wix.prompt.listSites":
    "Wix hesabımdaki siteleri ve her birinin en son ne zaman yayımlandığını listele.",
  "marketplace.plugin.wix.prompt.apiDocs":
    "Wix REST API ile mağaza ürünlerini nasıl sorgularım? Örnek bir istek göster.",
  "marketplace.plugin.wix.prompt.bookings": "Sitem hangi Bookings hizmetlerini sunuyor ve her birinin ücreti nedir?",
  "marketplace.plugin.wordpress.tagline": "WordPress.com siteleri ve gönderileri",
  "marketplace.plugin.wordpress.description":
    "WordPress.com, ajanların oturum açan hesabın sitelerinde gönderileri, sayfaları, yorumları ve site ayarlarını okumasına ve içerik taslağı hazırlamasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi WordPress.com hesabında oturum açar ve tam veya salt okunur erişimi seçer.",
  "marketplace.plugin.wordpress.app":
    "Site, gönderi ve yorum erişimi, tarayıcıyla oturum açarak WordPress.com'un MCP sunucusu üzerinden.",
  "marketplace.plugin.wordpress.prompt.recentPosts": "En son on gönderimi ve yayın durumlarını listele.",
  "marketplace.plugin.wordpress.prompt.comments": "Sitemdeki hangi yorumlar denetim bekliyor?",
  "marketplace.plugin.wordpress.prompt.draftPost":
    "Bahar çalışma saatlerimiz hakkında bir gönderi taslağı hazırla ama yayımlama.",
  "marketplace.plugin.workable.tagline": "İşe alım hattı ve İK",
  "marketplace.plugin.workable.description":
    "Workable, ajanların oturum açan hesapta işlere, adaylara ve hat aşamalarına bakmasına, çalışan ve izin kayıtlarını okumasına olanak tanır. Oturum açan kullanıcının Workable izinleri ajanın neleri görüp yapabileceğini sınırlar.",
  "marketplace.plugin.workable.app":
    "İş, aday ve İK kaydı erişimi, tarayıcıyla oturum açarak Workable'ın MCP sunucusu üzerinden.",
  "marketplace.plugin.workable.prompt.openJobs": "Açık pozisyonlarımızı ve her aşamada kaç aday olduğunu listele.",
  "marketplace.plugin.workable.prompt.candidateSummary":
    "Arka uç mühendisi pozisyonu için mülakat aşamasındaki adayları özetle.",
  "marketplace.plugin.workable.prompt.timeOff": "Ekipten gelecek hafta kimler izinli?",
  "marketplace.plugin.workos.tagline": "Kimlik doğrulama ve SSO yönetimi",
  "marketplace.plugin.workos.description":
    "WorkOS, ajanların oturum açan WorkOS çalışma alanında kuruluşları, kullanıcıları, SSO bağlantılarını ve dizinleri yönetmesine ve son oturum açma etkinliğini gözden geçirmesine olanak tanır. Ajan, kullanıcının kendi pano rolüyle işlem yapar ve varsayılan olarak sandbox ortamını kullanır.",
  "marketplace.plugin.workos.app":
    "Kuruluş, kullanıcı, SSO ve dizin yönetimi, tarayıcıyla oturum açarak WorkOS'un MCP sunucusu üzerinden.",
  "marketplace.plugin.workos.prompt.draftSso": "Hangi SSO bağlantıları hâlâ taslakta ve hangi kuruluşlar için?",
  "marketplace.plugin.workos.prompt.directorySync": "Hangi dizinler son haftada senkronize olmadı?",
  "marketplace.plugin.workos.prompt.signInActivity": "Son 24 saatteki şüpheli oturum açma denemelerini göster.",
  "marketplace.plugin.wpvibe.tagline": "Kendi sunucusunda barındırılan WordPress yönetimi",
  "marketplace.plugin.wpvibe.description":
    "WPVibe, ajanların WPVibe eklentisini çalıştıran, kendi sunucusunda barındırılan bir WordPress sitesinde gönderileri, medyayı, SEO alanlarını, WooCommerce verilerini ve tema dosyalarını okumasına ve düzenlemesine olanak tanır. Her kullanıcı tarayıcı üzerinden WPVibe hesabında oturum açar ve sitesini yetkilendirir.",
  "marketplace.plugin.wpvibe.app":
    "WordPress içeriği, medya ve mağaza erişimi, tarayıcıyla oturum açarak WPVibe'ın MCP sunucusu üzerinden.",
  "marketplace.plugin.wpvibe.prompt.seoAudit": "Yayımlanmış gönderilerden hangilerinde meta açıklaması yok?",
  "marketplace.plugin.wpvibe.prompt.draftPage":
    "Bu notlardan bir Hakkında sayfası taslağı hazırla ve taslak olarak kaydet.",
  "marketplace.plugin.wpvibe.prompt.lowStock": "Stoğu beşten az olan WooCommerce ürünlerini listele.",
  "marketplace.plugin.ynab.tagline": "Bütçe ve harcama incelemesi",
  "marketplace.plugin.ynab.description":
    "YNAB, ajanların oturum açan hesabın bütçelerini, kategorilerini, hesaplarını ve işlemlerini okumasına olanak tanır; böylece harcamalar ve planlar hakkındaki soruları yanıtlayabilirler. Her kullanıcı tarayıcı üzerinden kendi YNAB hesabında oturum açar.",
  "marketplace.plugin.ynab.app":
    "Bütçe, kategori ve işlem arama, tarayıcıyla oturum açarak YNAB'ın MCP sunucusu üzerinden.",
  "marketplace.plugin.ynab.prompt.overspent": "Bu ay hangi kategorilerde bütçeyi aştım?",
  "marketplace.plugin.ynab.prompt.dining": "Son üç ayın her birinde dışarıda yemeğe ne kadar harcadım?",
  "marketplace.plugin.ynab.prompt.uncategorized": "Son iki haftanın kategorisi olmayan işlemlerini listele.",
  "marketplace.plugin.you.tagline": "Web araması ve araştırma",
  "marketplace.plugin.you.description":
    "You.com, ajanların web'de arama yapmasına, sayfa içeriklerini okumasına ve kaynak göstererek çok adımlı araştırma yapmasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi You.com hesabında oturum açar.",
  "marketplace.plugin.you.app":
    "Web araması, sayfa içerikleri ve araştırma, tarayıcıyla oturum açarak You.com'un MCP sunucusu üzerinden.",
  "marketplace.plugin.you.prompt.news": "AB yapay zekâ düzenlemesinde bu ay ne değişti? Kaynakları belirt.",
  "marketplace.plugin.you.prompt.compare":
    "En büyük üç yönetilen Postgres sağlayıcısının güncel fiyatlandırmasını karşılaştır.",
  "marketplace.plugin.you.prompt.readPage": "Bu makaleyi oku ve ana iddialarını özetle.",
  "marketplace.plugin.zapier.tagline": "Bağlı uygulamalarda eylemler",
  "marketplace.plugin.zapier.description":
    "Zapier, ajanların kullanıcının Zapier'da bağladığı uygulamalarda, örneğin bir e-tablo satırını bulmak veya e-posta taslağı hazırlamak gibi eylemler çalıştırmasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi Zapier hesabında oturum açar ve ajanın kullanabileceği eylemleri seçer.",
  "marketplace.plugin.zapier.app":
    "Bağlı uygulamalarda eylemler, tarayıcıyla oturum açarak Zapier'in MCP sunucusu üzerinden.",
  "marketplace.plugin.zapier.prompt.listActions": "Şu anda benim için hangi Zapier eylemlerini kullanabilirsin?",
  "marketplace.plugin.zapier.prompt.findRow": "Sipariş e-tablomda 1042 numaralı siparişin satırını bul.",
  "marketplace.plugin.zapier.prompt.draftEmail":
    "Tasarım ekibinden gelen son mesaja Gmail yanıtı taslağı hazırla ama gönderme.",
  "marketplace.plugin.zoominfo.tagline": "B2B şirket ve kişi verileri",
  "marketplace.plugin.zoominfo.description":
    "ZoomInfo, ajanların ZoomInfo verilerinde şirketlere ve kişilere bakmasına, hesap kayıtlarını zenginleştirmesine ve satın alma sinyallerini bulmasına olanak tanır. Her kullanıcı tarayıcı üzerinden kendi ZoomInfo hesabında oturum açar ve hesabın planı ile yetkileri verileri sınırlar.",
  "marketplace.plugin.zoominfo.app":
    "Şirket ve kişi arama ve zenginleştirme, tarayıcıyla oturum açarak ZoomInfo'nun MCP sunucusu üzerinden.",
  "marketplace.plugin.zoominfo.prompt.companyProfile":
    "Bana Acme Robotics'in profilini ver: büyüklük, sektör ve son finansman.",
  "marketplace.plugin.zoominfo.prompt.findContacts":
    "Polonya'daki 500'den fazla çalışanı olan lojistik şirketlerinin BT müdürlerini bul.",
  "marketplace.plugin.zoominfo.prompt.intent": "Listemdeki hangi hesaplar veri ambarı araçlarına ilgi gösteriyor?",
  "marketplace.plugin.figma.auth.desktopApp": "Figma masaüstü uygulaması",
  "marketplace.plugin.render.hint.apiKey": "Render Account settings → API keys",
  "marketplace.plugin.posthog.hint.apiKey": "PostHog Project settings → Personal API keys",
  "marketplace.plugin.openpanel.hint.mcpToken":
    "OpenPanel Settings → API Clients bölümünde bir okuma veya kök istemci oluşturun ve MCP belirtecini kopyalayın.",
  "marketplace.plugin.airtable.hint.apiKey": "Airtable account page → API",
  "marketplace.plugin.firecrawl.hint.apiKey": "Firecrawl dashboard → API keys",
  "marketplace.plugin.braveSearch.hint.apiKey": "Brave Search API dashboard → API keys",
  "marketplace.plugin.resend.hint.apiKey": "Resend dashboard → API keys",
  "marketplace.plugin.postiz.hint.apiKey": "Postiz Settings › Developers › Your API key",
  "marketplace.plugin.coinmarketcap.hint.apiKey":
    "CoinMarketCap'te API > Dashboard > API Keys bölümünü açın ve anahtarınızı kopyalayın.",
  "marketplace.plugin.hevy.hint.apiKey":
    "hevy.com'da Settings > Developer bölümünü açın ve bir API anahtarı oluşturun. Hevy Pro gerekir.",
  "marketplace.plugin.highlevel.hint.token":
    "HighLevel alt hesabınızda Settings > Private Integrations bölümünü açın ve bir belirteç oluşturun.",
  "marketplace.plugin.highlevel.hint.locationId":
    "HighLevel alt hesabınızda Settings > Business Profile bölümünü açın ve Location ID değerini kopyalayın.",
  "marketplace.plugin.hubspot.hint.serviceKey":
    "HubSpot'ta Development > Keys > Service keys bölümünü açın, ihtiyacınız olan CRM kapsamlarıyla bir anahtar oluşturun ve kopyalayın. Özel uygulama erişim belirteci de çalışır.",
  "marketplace.plugin.tessie.hint.accessToken":
    "Tessie'de Settings > Developer bölümünü açın ve bir erişim belirteci oluşturun.",
  "marketplace.auth.apiKey": "API anahtarı",
  "marketplace.auth.personalApiKey": "Kişisel API anahtarı",
  "marketplace.auth.createKey": "Anahtar oluştur",
  "marketplace.auth.mcpToken": "MCP belirteci",
  "marketplace.auth.getToken": "Belirteç al",
  "marketplace.auth.privateIntegrationToken": "Private Integration belirteci",
  "marketplace.auth.createToken": "Belirteç oluştur",
  "marketplace.auth.locationId": "Location ID",
  "marketplace.auth.serviceKey": "Hizmet anahtarı",
  "marketplace.auth.accessToken": "Erişim belirteci",

  "marketplace.skill.doc": "SKILL.md",
  "marketplace.try.in": "{name} içinde dene",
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
  "marketplace.skills.library.confirmMany": { one: "{count} beceriyi sil", other: "{count} beceriyi sil" },

  "marketplace.notice.agentAdded": "{name} eklendi.",
  "marketplace.notice.agentUpdated": "{name} güncellendi.",
  "marketplace.notice.appConnected": "{name} bağlandı.",
  "marketplace.notice.appDisconnected": "{name} bağlantısı kesildi.",
  "marketplace.notice.serverRemoved": "{name} kaldırıldı.",
  "marketplace.notice.skillInstalled": {
    one: "{name} {count} ajana kuruldu.",
    other: "{name} {count} ajana kuruldu.",
  },
  "marketplace.notice.skillRemoved": {
    one: "{name} {count} ajandan kaldırıldı.",
    other: "{name} {count} ajandan kaldırıldı.",
  },
  "marketplace.error.skillPartial": "{name} şu ajanlarda değiştirilemedi: {agents}. {reason}",

  "marketplace.error.openLink": "Bağlantı açılamadı.",
  "marketplace.error.copyLink": "Bağlantı kopyalanamadı.",
  "marketplace.error.connectNoServer": "Bu uygulamayı bağlamak için yerel bir sunucu seçin.",
  "marketplace.error.installNoServer": "Bir eklenti yüklemek için yerel bir sunucu seçin.",
  "marketplace.error.installNoAgent": "Bu eklentinin becerilerini yüklemek için bir ajan seçin.",
  "marketplace.error.installLocalOnHost":
    "{name} uygulamasını bu ajanları çalıştıran bilgisayara yükleyin: uygulaması sunucusunu o bilgisayarda çalıştırır.",
  "marketplace.error.installOnHost":
    "{name} uygulamasını bu ajanları çalıştıran bilgisayara yükleyin: uygulaması tarayıcıda oturum açmayı gerektirir.",
  "marketplace.error.appInvalid": "{name} eklenemiyor: {reason}",
  "marketplace.error.appNotConnected": "{name} bağlanamıyor: {reason}",
  "marketplace.error.uninstallNoServer": "Bir eklentiyi kaldırmak için yerel bir sunucu seçin.",
  "marketplace.error.uninstallPartial": "{name} uygulamasının bazı kısımları kaldırılamadı. {failures}",
  "marketplace.error.actionFailed": "Pazaryeri eylemi tamamlanamadı. Tekrar deneyin.",
  "marketplace.thisAgent": "bu ajan",
} as const satisfies PartialTranslation<typeof source>;
