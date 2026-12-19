import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/agent";

export const messages = {
  "error.agent.followUpsChange": "Proaktiflik ayarları değiştirilemedi. Erişimini kontrol et ve tekrar dene.",
  "error.agent.followUpsStale": "Proaktiflik başka bir cihazda değişti. Yeniden yükle.",
  "error.agent.followUpsRead": "Proaktiflik yüklenemedi.",
  "error.agent.historyUnavailable":
    "Bu istek için geçmiş kullanılamıyor. Son geçmişi tekrar okuyun veya kanal çalışması için channel_history kullanın.",
  "error.agent.historyArgumentsInvalid":
    "Geçmiş bağımsız değişkenleri yanlış: {detail} Bağımsız değişkenleri düzeltip yeniden dene. openbot.tool_describe şemayı verir.",
  "error.agent.toolRequestInvalid":
    "Geçersiz araç keşfi bağımsız değişkenleri. Bildirilen şemayı ve özgün nitelikli araç adını kullanın.",
  "error.agent.toolCallArgumentsNotObject":
    "Araç çalışmadı. tool_call içinde arguments metin değil, bir JSON nesnesi olmalı. Çağrıyı arguments bir nesne olacak şekilde yeniden gönderin.",
  "error.agent.toolCallDiscoveryTool":
    "Araç çalışmadı. tool_call, openbot.tool_search veya openbot.tool_describe çalıştıramaz. Bunları aynı bağımsız değişkenlerle doğrudan çağırın.",
  "error.agent.toolCallEnvelopeKeys":
    "Araç çalışmadı. tool_call yalnızca name ve arguments alır. Aracın bağımsız değişkenlerini arguments içine nesne olarak koyun ve çağrıyı yeniden gönderin.",
  "error.agent.toolCallMissingName":
    "Araç çalışmadı. tool_call içinde name yok. name alanına tool_search'ün verdiği tam nitelikli adı yazın, örneğin openbot.history_read, ve çağrıyı yeniden gönderin.",
  "error.agent.toolCallUnknownTool":
    "Araç çalışmadı. tool_call bu adla bir araç bulamadı. tool_search'ün verdiği tam nitelikli adı kullanın, örneğin openbot_browser.snapshot.",
  "error.agent.toolCallUnknownToolSuggest":
    "Araç çalışmadı. tool_call bu adla bir araç bulamadı. Nitelikli ad büyük olasılıkla {name}. Öyleyse çağrıyı bu adla yeniden gönderin.",
  "error.agent.toolCallNullValue":
    "Araç çalışmadı. {name}, {paths} konumunda bir nesne veya liste bekliyor, ancak bu liste öğelerinin her biri null olarak geldi. Çağrıyı yeniden gönderin ve bu öğelerin her birini JSON'unu içeren bir dize olarak verin.",
  "error.agent.toolDescribeUnknownNames":
    "tool_describe, {names} adında bir OpenBot aracı bulamadı. Yalnızca openbot.tool_search'ün listelediği OpenBot ve tarayıcı araçlarını açıklar, MCP araçlarını açıklamaz.",
  "error.agent.toolDescribeDiscoveryNames":
    "{names} araçlarını doğrudan çağır. tool_describe arama araçlarını açıklamaz.",
  "error.agent.routineScheduleArgumentsInvalid":
    "Rutin zamanlaması geçersiz: {detail} Zamanlamayı düzeltip yeniden deneyin. openbot.tool_describe şemayı verir.",
  "error.agent.approvalWhileDeleting": "Silinmekte olan bir ajana onay verilemez.",
  "error.agent.accessLocalOnly": "Ajanın erişimini yalnızca ajanı çalıştıran bilgisayardan değiştirebilirsiniz.",
  "error.agent.duplicateCleanupFailed": "Ajan çoğaltma başarısız oldu ve tamamlanmamış kopya kaldırılamadı.",
  "error.agent.commitEffectsFailed": "İşlem kaydedildi, ancak kaydedilen etkileri başarısız oldu.",
  "error.agent.settingsLocalOnly": "Ajanın ayarlarını yalnızca ajanı çalıştıran bilgisayardan değiştirebilirsiniz.",
  "error.agent.skillsLocalOnly": "Becerileri yalnızca ajanı çalıştıran bilgisayardan değiştirebilirsiniz.",
  "error.agent.addLocalOnly": "Ajanları yalnızca onları çalıştıran bilgisayardan ekleyebilirsiniz.",
  "error.agent.joinedServerUpdate": "Katıldığınız bir sunucudaki ajan buradan güncellenemez.",
  "error.agent.searchQueryRequired": "Bir arama sorgusu gerekli.",
  "error.agent.searchTimedOut": "Arama çok uzun sürdü. Daha belirgin kelimeler kullanıp yeniden deneyin.",
  "error.agent.searchBusy": "Şu anda çok fazla arama çalışıyor. Birazdan yeniden deneyin.",
  "error.agent.messageTooLong": "Mesaj fazla uzun.",
  "error.agent.messageOrAttachmentRequired": "Bir mesaj veya ek gerekli.",
  "error.agent.promptAnswersTooLong": "İstem yanıtları fazla uzun.",
  "error.agent.gone": "Bu ajan artık yok.",
  "error.agent.instructionsTooLarge":
    "Talimat dosyası burada açılamayacak kadar büyük. Bir metin düzenleyicide kısaltın.",
  "error.agent.instructionsOutside":
    "Talimat dosyası ajanın çalışma alanı dışındaki bir yeri gösteriyor, bu yüzden OpenBot onu açmıyor.",
  "error.agent.instructionsReadFailed": "Talimat dosyası okunamadı.",
  "error.agent.instructionsSaveFailed": "Talimat dosyası kaydedilemedi.",
  "error.agent.profileGenerationBusy": "Profil oluşturma meşgul. Birazdan tekrar deneyin.",
  "error.agent.instructionsHiddenSecrets":
    "Talimatlar, betiklerin göremediği gizli bilgiler içeriyor. Bunları OpenBot'taki ajan ayarlarından değiştirin.",
  "error.agent.instructionsChanged":
    "Ajan talimat dosyasını değiştirdi. Son değişikliğiniz kaydedilmedi. Lütfen tekrar yapın.",
  "error.agent.initialMessageRequired": "İlk mesaj gerekli.",
  "error.agent.initialMessageTooLong": "İlk mesaj fazla uzun.",
  "error.agent.setupCleanupFailed": "Ajan kurulumu başarısız oldu ve yarım kalan ajan kaldırılamadı.",
  "error.agent.modelUnavailable": "Seçtiğiniz ajan modeli mevcut değil.",
  "error.agent.modelProviderNotConnected": 'Seçilen ajan modeli "{model}" kullanılamıyor: {provider} bağlı değil.',
  "error.agent.modelProviderFailed":
    'Seçilen ajan modeli "{model}" kullanılamıyor. {provider} bir hata verdi: {detail}',
  "error.agent.modelProviderFailedCheck":
    'Seçilen ajan modeli "{model}" kullanılamıyor. Sunucu ayarları > Sağlayıcılar bölümünde {provider} öğesini kontrol edin, ardından yeniden deneyin. Son hata: {detail}',
  "error.agent.modelProviderSignInRequired":
    'Seçilen ajan modeli "{model}" kullanılamıyor: {provider} oturum açmayı gerektiriyor. {provider} hesabında oturum açıp yeniden dene.',
  "error.agent.modelProviderNotInstalled": 'Seçilen ajan modeli "{model}" kullanılamıyor: {provider} yüklü değil.',
  "error.agent.modelProviderOutdated": 'Seçilen ajan modeli "{model}" kullanılamıyor: {provider} güncellenmeli.',
  "error.agent.modelListEmpty":
    'Seçilen ajan modeli "{model}" kullanılamıyor: {provider} hiç model listelemedi. Son hata: {detail}',
  "error.agent.modelListEmptyNoError":
    'Seçilen ajan modeli "{model}" kullanılamıyor: {provider} hiç model listelemedi.',
  "error.agent.modelNotInProviderList":
    'Seçilen ajan modeli "{model}" kullanılamıyor: {provider} bu modeli listelemiyor.',
  "error.agent.modelVariantNotListed":
    'Seçilen ajan modeli "{model}" kullanılamıyor: {provider} bu modeli listelemiyor. {provider} bu model için şu değerleri listeliyor: {models}.',
  "error.agent.modelProviderMismatch": "Seçilen model bu sağlayıcıya ait değil.",
  "error.agent.modelNotListed": "“{model}” modeli kullanılamıyor. Kullanılabilir modeller: {models}.",
  "error.agent.providerNotListed":
    "Şu anda kullanılabilir bir {provider} modeli yok. Kullanılabilir modelleri görmek için list_models çağırın.",
  "error.agent.providerNotReady":
    "{provider} şu anda çalışamıyor: {reason} Kullanıcı bunu {settings} bölümünde düzeltir.",
  "error.agent.providerOff": "{provider} kapalı. Kullanıcı onu {settings} bölümünde açar.",
  "error.agent.creatorModelNotListed":
    '"{model}" modeliniz şu anda model listesinde yok, bu yüzden yeni ajan bu modelle başlayamaz. Birkaç saniye sonra yeniden deneyin veya provider ve model alanlarına list_models\'in gösterdiği bir model yazın.',
  "error.agent.reasoningEffortUnsupported":
    "“{model}” modeli “{effort}” akıl yürütme çabasını desteklemiyor. Desteklenen çabalar: {efforts}.",
  "error.agent.reasoningEffortNotConfigurable":
    '"{model}" modelinin akıl yürütme eforu ayarı yok, bu yüzden eforunu değiştiremezsiniz.',
  "error.agent.noStartingModelInSettings":
    "{provider} için kullanılabilir model yok ve oturum açılmış diğer sağlayıcılarda da yok. Bir sağlayıcıda oturum açın veya Sunucu ayarları → Sağlayıcılar bölümünden varsayılan sağlayıcıyı değiştirin.",
  "error.agent.noStartingModel":
    "{provider} sağlayıcısının kullanılabilir modeli yok ve oturum açılmış başka hiçbir sağlayıcının da yok. Bir sağlayıcıda oturum açın veya Sağlayıcılar ve izinler bölümünde varsayılan sağlayıcıyı değiştirin.",
  "error.agent.waitBeforeProviderChange":
    "Sağlayıcıyı değiştirmek için önce etkin turun ve kuyruğun bitmesini bekleyin.",
  "error.agent.waitForTasksBeforeProviderChange":
    "Bu ajanın görevleri çalışıyor. Sağlayıcıyı değiştirmeden önce bitmelerini bekleyin veya onları durdurun.",
  "error.agent.waitBeforeClearContext": "Yeni sohbet başlatmadan önce etkin turun ve kuyruğun bitmesini bekleyin.",
  "error.agent.waitBeforeCompactContext": "Bağlamı sıkıştırmadan önce etkin turun ve kuyruğun bitmesini bekleyin.",
  "error.agent.waitBeforeDeleteHistory": "Geçmişi silmeden önce etkin turun ve kuyruğun bitmesini bekleyin.",
  "error.agent.compactContextUnavailable": "Bu ajan bağlamını şu anda sıkıştıramaz.",
  "error.agent.unknown": "Tanınmayan ajan: {id}",
  "error.agent.onlyUserWidensSettings":
    "Bir ajana Tam erişim vermeyi veya Bilgisayar Kullanımı'nı açmayı yalnızca kullanıcı yapabilir. Kullanıcıdan bunu ajanın ayarlarında değiştirmesini isteyin.",
  "error.agent.queuedMessageCreateFailed": "Sıradaki mesaj oluşturulamadı.",
  "error.agent.messageUnavailable": "Mesaj artık kullanılamıyor.",
  "error.agent.hostLimit": "Bir ana makinede en fazla {limit} ajan olabilir.",
  "error.agent.changedWhileDuplicating": "Ajan çoğaltılırken değişti. Tekrar deneyin.",
  "error.agent.duplicatedAgentGone": "Çoğaltılan ajan artık yok.",
  "error.agent.stateCorrupt": "Ajan durumu bozuk veya daha yeni bir OpenBot sürümünden; üzerine yazılmayacak.",
  "error.agent.oldRoleField":
    "Depolanan ajan profilleri eski rol alanını kullanıyor; OpenBot'u açmadan önce verileri güncelleyin.",
  "error.agent.duplicateIds": "Ajan durumunda yinelenen ajan kimlikleri var; üzerine yazılmayacak.",
  "error.agent.copyNameFailed": "OpenBot, ajan kopyası için benzersiz bir ad üretemedi.",
  "error.agent.endpointRemoved": "Bu ajanın kullandığı uç nokta silindi. Ajan için başka bir model seçin.",
  "error.agent.turnStalled":
    "{provider} yanıt vermeyi bıraktı, bu yüzden OpenBot bu turu bitirdi. Mesajı yeniden gönderin veya başka bir model seçin.",
  "error.agent.stepStalled":
    "“{detail}” adımı uzun süre ilerlemedi, bu yüzden OpenBot bu turu bitirdi. Mesajı yeniden gönderin.",
  "error.agent.promptCancelled": "{provider} bu mesajı başlamadan önce iptal etti. Mesajı yeniden gönderin.",
  "error.agent.toolLoopStopped":
    "{provider} başarısız bir adımı birçok kez tekrarladı, bu yüzden OpenBot bu turu durdurdu. Mesajı yeniden gönderin veya başka bir model seçin.",
  "error.agent.repeatedStepStopped":
    "{provider} aynı adımı birçok kez tekrarladı, bu yüzden OpenBot bu turu durdurdu. Mesajı yeniden gönderin veya başka bir model seçin.",
  "error.agent.answerCutOff": "Ajan yanıtını bitirmeden durdu, bu yüzden yanıt eksik. Mesajı yeniden gönderin.",
  "error.agent.compactionConnectionLost":
    "Ajan bağlamını sıkıştırırken bağlantı kesildi, bu yüzden görev durdu. İnternet bağlantınızı kontrol edin, ardından devam etmek için bir mesaj gönderin.",
  "error.agent.compactionConnectionLostAddress":
    "Ajan bağlamını sıkıştırırken bağlantı kesildi, bu yüzden görev durdu. İnternet bağlantınızı kontrol edin. {provider} ayarlarında Değişkenler altındaki {variable} değerinin model hizmetinizin API adresi olduğundan da emin olun (çoğu zaman /v1 ile biter). Ardından bir mesaj gönderin.",
  "error.agent.compactionLoopStopped":
    "{provider} bağlamı tekrar tekrar sıkıştırdı ve her seferinde devam edemeyecek kadar dolu kaldı, bu yüzden OpenBot bu turu durdurdu. Daha büyük bağlam penceresi olan bir model seçin. Siz veya ajan {provider} uygulamasının ne zaman sıkıştırdığını değiştirdiyseniz, bu değişikliği geri alın.",
  "error.agent.compactionLoopFreshSession":
    "{provider} bağlamı tekrar tekrar sıkıştırdı ve her seferinde devam edemeyecek kadar dolu kaldı, bu yüzden OpenBot bu turu durdurdu. Bir sonraki mesajınız bu sohbette yeni bir {provider} oturumu başlatır. Ajan önceki çalışmasının bazı ayrıntılarını unutabilir, bu yüzden önemli olanı tekrarlayın.",
  "error.agent.compactionRepeatStopped":
    "{provider} bu sohbeti tek bir turda tekrar tekrar kısaltmak zorunda kaldı, çünkü bir dosya veya bir araç sonucu modelin bağlam penceresine sığmıyor. OpenBot bu turu durdurdu. Ajandan dosyanın daha küçük bir bölümünü okumasını isteyin veya daha büyük bağlam penceresi olan bir model seçin.",
  "error.agent.selectedGone": "Seçilen ajan artık yok.",
  "error.agent.profileEndpointsChanged": "Bu oluşturulurken özel uç noktalar değişti. Tekrar deneyin.",
  "error.agent.profileInvalid": "Sağlayıcı geçersiz bir profil döndürdü. İsteminizi düzenlemeyi deneyin.",
  "error.agent.profileSectionUnavailable":
    "Oluşturulan bölüm kullanılamıyor. Tekrar deneyin veya bir bölümü elle seçin.",
  "error.agent.profileTimedOut": "Profil oluşturma süresi doldu. Yeniden deneyin.",
  "error.agent.profileDisconnected": "Profil oluşturulurken sağlayıcının bağlantısı kesildi.",
  "error.agent.profileToolUse": "Sağlayıcı bir araç kullanmaya çalıştı. İsteminizi düzenlemeyi deneyin.",
  "error.agent.profileFailed": "Sağlayıcı profil üretemedi. Yeniden deneyin.",
  "error.agent.profileTooLarge": "Üretilen profil fazla büyük. Daha kısa bir istem deneyin.",
  "error.agent.profileNotStarted": "Profil oluşturma sağlayıcı tarafından başlatılamadı.",
  "error.agent.deletionBusy": "Ajan silme işlemi zaten sürüyor.",
  "error.agent.stopBeforeDelete": "Silmeden önce ajanı durdurun ve sıradaki mesajlarını iptal edin.",
  "error.agent.deleteIncomplete": "Ajan verileri tamamen kaldırılamadı. Ajanı silmeyi yeniden deneyin.",
  "error.agent.deleteFolderInUse":
    "Başka bir ajanın işi bu ajanın klasörünü hâlâ kullanıyor. Bu iş bittiğinde veya OpenBot'u yeniden başlattıktan sonra ajanı tekrar silin.",
  "error.agent.deleteFolderLocked":
    "Başka bir program, örneğin ajanın başlattığı bir program, bu ajanın klasörünü hâlâ kullanıyor. O programı kapatın veya bu ajanın çalıştığı bilgisayarı yeniden başlatın, sonra ajanı tekrar silin.",
  "error.agent.deleteFolderNoPermission":
    "OpenBot'un bu ajanın klasöründeki bazı dosyaları kaldırma izni yok. Bu ajanın çalıştığı bilgisayarın yöneticisinden bu dosyaları kaldırmasını isteyin, sonra ajanı tekrar silin.",
  "error.agent.deleteWhenFolderFree":
    "Başka bir ajanın işi bu ajanın klasörünü hâlâ kullanıyor. Bu iş bittiğinde OpenBot bu ajanı siler.",
  "error.agent.duplicationBusy": "Bu ajan zaten çoğaltılıyor.",
  "error.agent.waitBeforeDuplicate": "Çoğaltmadan önce ajanın bitmesini bekleyin ve kuyruğunu temizleyin.",
  "error.agent.saveOtherAgent": "Bu kaydetme işlemi başka bir ajana ait.",
  "error.agent.savedGone": "Kaydedilen ajan artık yok.",
  "error.agent.storedProfileUnreadable":
    "Kayıtlı bir ajan profilinde okunamayan bir “{field}” değeri var; OpenBot'u başlatmadan önce verileri güncelleyin.",
  "error.agent.storedProfileUnreadableId":
    "Kayıtlı {id} ajan profilinde okunamayan bir “{field}” değeri var; OpenBot'u başlatmadan önce verileri güncelleyin.",
  "error.agent.queueEditRejected": "Kuyruktaki düzenleme kabul edilmedi: {reason}",
  "error.agent.computerUseLocalOnly":
    "Bilgisayar Kullanımını yalnızca ajanı çalıştıran bilgisayardan değiştirebilirsiniz.",
  "error.agent.automationLocalOnly": "Yerel betiklere yalnızca ajanı çalıştıran bilgisayardan izin verebilirsiniz.",
  "error.agent.newChatLocalOnly": "Yalnızca ajanı çalıştıran bilgisayar ona yeni sohbet başlatma izni verebilir.",
  "error.agent.quickAcknowledgementLocalOnly": "Bu ayarı yalnızca ajanı çalıştıran bilgisayar değiştirebilir.",
  "error.agent.sideQuestionBusy": "Çok fazla yan soru çalışıyor. Kısa bir süre sonra tekrar deneyin.",
  "error.agent.sideQuestionFailed": "Ajan yan soruyu yanıtlayamadı. Tekrar deneyin.",
  "error.agent.webSearchSignIn": "Web araması için bir ChatGPT hesabıyla Codex'te oturum açmanız gerekir.",
  "error.agent.webSearchBusy": "Çalışan çok fazla arama ve yan soru var. Biraz sonra yeniden deneyin.",
  "error.agent.webSearchFailed": "Web araması tamamlanmadı. Yeniden deneyin.",
  "error.agent.busyMessageModeLocalOnly":
    "Ajan çalışırken mesajların ne yapacağı yalnızca ajanı çalıştıran bilgisayarda ayarlanabilir.",
  "error.agent.backupModelsLocalOnly": "Yedek modeller yalnızca ajanı çalıştıran bilgisayarda ayarlanabilir.",
  "error.agent.backupModelsAtLimit":
    "Şu anda hiçbir yedek model devralamaz: her biri kullanım sınırına ulaştı ya da kısa süre önce başarısız oldu. Bir hesabın modelleri tek bir sınırı paylaşabilir. Şimdi devam etmek için başka bir sağlayıcıdan veya başka bir hesaptan yedek model ekleyin ya da sınırın sıfırlanmasını bekleyin.",
  "error.agent.backupModelsWorkspaceOnly":
    "Şu anda hiçbir yedek model devralamaz: Windows ve Linux'ta bu ajanın yedek modelleri Yalnızca çalışma alanı ile çalışmaz. Şimdi devam etmek için ajan ayarlarında İzinler'i Tam erişim olarak değiştirin, Claude veya ChatGPT'den bir yedek model ekleyin ya da sınırın sıfırlanmasını bekleyin.",
  "error.agent.taskLimitLocalOnly": "Görev limiti yalnızca ajanı çalıştıran bilgisayarda ayarlanabilir.",
  "error.agent.localScriptsOff": "Bu ajan yerel betiklere izin vermiyor.",
  "error.agent.localScriptsRateLimited":
    "Yerel betikler son bir saatte bu ajana {limit} mesaj veya rutin isteği gönderdi. Daha sonra tekrar deneyin.",
  "error.agent.automationOff": "Bu ajan, rutinlerini çalıştırması için yerel betiklere izin vermiyor.",
  "error.agent.automationPayloadTooLong": "Yük {limit} karakterden uzun.",
  "error.agent.automationRateLimited":
    "Yerel betikler bu ajanın rutinlerini son bir saatte {limit} kez çalıştırdı. Daha sonra tekrar deneyin.",
  "error.agent.workspaceOnlyMacOnly":
    "Yalnızca çalışma alanı seçeneği bu sağlayıcı için yalnızca macOS'ta kullanılabilir. Ajan ayarlarında Tam erişim'i seçin.",
  "error.agent.lowMemory":
    "Bu sunucunun belleği az. Mesajınız kuyrukta bekler ve bellek boşalınca başlar. Daha büyük bir plan sunucuya daha fazla bellek verir.",
  "error.agent.lowMemoryServer":
    "Bu sunucunun belleği azaldı. Mesajınız kuyrukta bekler ve bellek boşaldığında başlar.",
  "error.agent.workspaceOnlyToolMissing":
    "Yalnızca çalışma alanı seçeneği için OpenBot'un bulamadığı {tool} gerekiyor. Onu yükleyin veya ajan ayarlarında Tam erişim'i seçin.",
  "error.agent.codexSandboxUnavailable":
    "“Yalnızca çalışma alanı” Codex korumalı alanına ihtiyaç duyar, ancak Codex bu bilgisayarda onu başlatamıyor, bu yüzden ajanın komutları başarısız oluyor. Ajan ayarlarından Önce sor'u veya Tam erişim'i seçin.",
  "error.agent.codexSandboxLinkRefused":
    '"Yalnızca çalışma alanı" bu ajanın klasörlerinden birini kullanamıyor, çünkü yolu "Yalnızca çalışma alanı" olan bir ajanın değiştirebileceği bir bağlantıdan geçiyor. Bu bağlantıyı kaldırın veya ajan ayarlarında "Önce sor" ya da "Tam erişim" seçin.',
  "error.agent.claudeSandboxUnavailable":
    "“Yalnızca çalışma alanı” Claude korumalı alanına ihtiyaç duyar, ancak Claude bu bilgisayarda onu başlatamıyor: {reason}. Ajan ayarlarından Tam erişim'i veya başka bir sağlayıcıyı seçin.",
  "error.agent.claudeNoSandbox":
    "Claude bu bilgisayarda korumalı alan kullanamıyor, bu yüzden “Yalnızca çalışma alanı” onunla çalışmaz. Ajan ayarlarından Tam erişim'i veya başka bir sağlayıcıyı seçin.",
  "error.agent.claudeSandboxBlocked":
    "“Yalnızca çalışma alanı” Claude korumalı alanına ihtiyaç duyar, ancak Claude bu bilgisayarda onu başlatamıyor, bu yüzden ajanın komutları başarısız oluyor. Ajan ayarlarından Tam erişim'i veya başka bir sağlayıcıyı seçin.",
  "error.agent.screenCaptureOff":
    "Bu ajan için ekran yakalama kapalı. Kullanıcı, ajan ayarlarında Bilgisayar Kullanımı'nı açabilir.",
  "error.agent.screenCaptureUnavailable": "Ekran yakalama bu bilgisayarda kullanılamıyor.",
  "error.agent.screenCaptureShared":
    "Ekran yakalama bir Slack, Discord ya da Telegram konuşmasında çalışmaz, çünkü dosyalarını başka kişiler de alır.",
  "error.agent.screenCaptureDeclined": "Kullanıcı bu ekran yakalamaya izin vermedi. Hiçbir şey yakalanmadı.",
  "error.agent.creditMediaDeclined": "Kullanıcı bu oluşturmaya izin vermedi. Hiç kredi harcanmadı.",
  "error.agent.creditMediaNotSaved": "Dosya oluşturuldu, ancak OpenBot onu sohbete kaydedemedi.",
  "error.agent.mcpServerDeclined": "Kullanıcı bu MCP sunucusu değişikliğine izin vermedi. Hiçbir şey değişmedi.",
  "error.agent.mcpToolDeclined": "Kullanıcı bu MCP aracı çağrısına izin vermedi. Araç çalışmadı.",
  "error.agent.mcpServerNotSaved": "MCP sunucusu yanıt vermedi, bu nedenle kaydedilmedi. {error}",
  "error.agent.mcpServerKeysMove":
    "{name} MCP sunucusu mevcut sunucusu için anahtarlar barındırıyor. Kullanıcıdan Pazaryeri, Uygulamalar, {name} bölümünde adresini, komutunu, argümanlarını veya aktarım türünü değiştirmesini isteyin.",
  "error.agent.mcpServerHeadersNeedHttp":
    "{name} MCP sunucusu yerel bir komut çalıştırıyor, bu nedenle başlık almaz. Kullanıcıdan anahtarlarını Pazaryeri, Uygulamalar, {name} bölümüne girmesini isteyin.",
  "error.agent.mcpServerHeadersNeedPerson":
    "{name} MCP sunucusunun anahtarlarını yalnızca bu OpenBot'un kullanıcısı sizinle bir sohbette verebilir. Kullanıcıdan bunları Pazaryeri, Uygulamalar, {name} bölümüne girmesini isteyin.",
  "error.agent.mcpServerBuiltIn":
    "{name}, OpenBot'un bir parçasıdır; bu nedenle MCP araçları onu test edemez, açıp kapatamaz veya kaldıramaz. Kullanıcı bunu OpenBot'u çalıştıran bilgisayarda yönetir: GitHub bağlantısı Pazaryeri, Uygulamalar, GitHub bölümünde ve Bilgisayar Kullanımı ise Ayarlar, Bilgisayar Kullanımı bölümündedir.",
  "error.agent.mcpServerUnknown": "{name} adında bir MCP sunucusu yok. Adlar için list_mcp_servers çağrısını yapın.",
  "error.agent.screenCaptureWindowMissing":
    "Bu pencere şu anda açık değil. Geçerli pencere kimliklerini almak için list_capture_sources çağırın.",
  "error.agent.screenCaptureDisplayMissing":
    "Bu ekran şu anda bağlı değil. Geçerli ekran kimliklerini almak için list_capture_sources çağırın.",
  "error.agent.screenCaptureRegionOutside":
    "Bölge tek bir ekranın içinde değil. list_capture_sources sonucundaki tek bir ekranın sınırları içinde kalan masaüstü noktaları kullanın.",
  "error.agent.screenCapturePermissionMissing":
    "OpenBot'un Ekran Kaydı izni yok. Kullanıcıdan Sistem Ayarları > Gizlilik ve Güvenlik > Ekran ve Sistem Sesi Kaydı bölümünü açmasını, OpenBot'u etkinleştirmesini, sonra OpenBot'tan çıkıp yeniden açmasını isteyin.",
  "error.agent.screenCaptureListPermission":
    "OpenBot'un henüz Ekran Kaydı izni yok, bu yüzden pencereleri listeleyemez. Bir ekranı yakalamak için capture_screen'i target screen ile çağırın. Kullanıcı önce yakalamayı onaylar, sonra macOS kullanıcıdan izin isteyebilir.",
  "error.agent.screenCaptureEmptyWindows":
    "Windows boş bir görüntü verdi. Kullanıcıdan bilgisayarın kilidini açmasını ve korumalı içeriği kapatmasını isteyin. Bir kuruluş ilkesi de ekran yakalamayı engelleyebilir.",
  "error.agent.screenCaptureFailed": "Ekran yakalama başarısız oldu. Tekrar deneyin.",
  "error.agent.screenCaptureDenied":
    "Masaüstünüz OpenBot'un ekran görüntüsü almasına izin vermedi. Masaüstünüzün gizlilik ayarlarında OpenBot için ekran görüntülerine izin verin, sonra tekrar deneyin.",
  "error.agent.terminalNoAgent": "Bu ajanın klasörü bu bilgisayarda değil.",
  "error.agent.terminalFailed": "Terminal başlatılamadı.",
  "error.agent.retryUnavailable": "Bu tur şu anda yeniden denenemez.",
  "error.agent.retryModelUnavailable": "Bu model şu anda bu ajan için kullanılamıyor.",
  "error.agent.memorySourceAccount": "Önce bu ajan için bellek uygulamasında oturum açın.",
} as const satisfies PartialTranslation<typeof source>;
