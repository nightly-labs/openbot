import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/backend";

export const messages = {
  "error.backend.eventsUnavailable": "Bu ana makinede etkinlikler kullanılamıyor.",
  "error.backend.databaseIntegrity": "OpenBot veritabanı bütünlük denetiminden geçemedi.",
  "error.backend.creditsHoldAdminOnly":
    "Ajanların kredi kullanmasına yalnızca bu sunucunun sahibi veya yöneticisi izin verebilir.",
  "error.backend.creditsHoldShort": "Henüz yeterli kredi yok.",
  "error.backend.creditsHoldAgentsOff":
    "Bu sunucudaki ajanlar kredi kullanamaz. Sunucunun bir sahibinden veya yöneticisinden bunu açmasını isteyin.",
  "error.backend.webhookRouteLimit": "Bir ana makinede en fazla {limit} webhook rutini olabilir.",
  "error.backend.webhookSettingsInvalid": "Webhook ayarlarını kontrol edin ve tekrar deneyin.",
  "error.backend.webhookSenderSecretInvalid":
    "Gönderenin tam imza gizli anahtarını yapıştırın. 16 ile 1024 karakter arasıdır ve boşluk içermez.",
  "error.backend.webhookRouteUnavailable":
    "Herkese açık webhook yolu hazır değil. Ana makine bağlantısını kontrol edin ve tekrar deneyin.",
  "error.backend.webhookTestUnavailable":
    "Ana makine şu anda test etkinliğini alamıyor. Oturum açmış olduğundan emin olun, ardından tekrar deneyin.",
  "error.backend.webhookTestFailed": "Test etkinliği rutine ulaşmadı. Tekrar deneyin.",
  "error.backend.browserViewRemoteOnly": "Canlı tarayıcı görünümü yalnızca uzak ana makine için kullanılabilir.",
  "error.backend.browserViewUnsupported": "Canlı tarayıcı görünümü bu uzak ana makinede desteklenmiyor.",
  "error.backend.browserViewLimit": "Bu ana makinede açık tarayıcı görünümü sayısı sınıra ulaştı.",
  "error.backend.browserViewEnded": "Bu sayfanın canlı görünümü bitti.",
  "error.backend.browserViewFailed": "Bu sayfanın canlı görünümü çalışmadı.",
  "error.backend.windowTemporarilyUnavailable": "OpenBot penceresine şu an geçici olarak ulaşılamıyor.",
  "error.backend.windowUnavailable": "OpenBot penceresi mevcut değil.",
  "error.backend.sunshineApiHttp": "Sunshine API'si HTTP {status} ile başarısız oldu.",
  "error.backend.sunshinePortsUnavailable": "Uzak Masaüstü için boşta bir Sunshine bağlantı noktası grubu ayrılamadı.",
  "error.backend.moonlightPortsUnavailable":
    "Uzak Masaüstü için boşta bir Moonlight WebRTC bağlantı noktası aralığı ayrılamadı.",
  "error.backend.iceServerNoPort": "Uzak Masaüstü ICE sunucusu bir bağlantı noktası almadı.",
  "error.backend.remoteDesktopStoppedWhileStarting": "Uzak masaüstü çalışma zamanı başlarken durduruldu.",
  "error.backend.sunshineNotStarted": "Sunshine, ayrılan bağlantı noktası ailesinde başlamadı.",
  "error.backend.moonlightNoHost": "Moonlight'ın eşleştirilmiş yerel ana makinesi yok.",
  "error.backend.sunshineNoDesktop": "Sunshine, Desktop uygulamasını yayımlamadı.",
  "error.backend.sunshineAmbiguousPairing": "Sunshine, belirsiz yerel eşleştirme istekleri bildirdi.",
  "error.backend.sunshineNoPairingRequest": "Sunshine'a beklenen yerel eşleştirme isteği ulaşmadı.",
  "error.backend.moonlightPairingHttp": "Moonlight eşleştirmesi HTTP {status} hatasıyla sonuçlandı.",
  "error.backend.moonlightRejectedPairing": "Moonlight, Sunshine eşleştirmesini reddetti.",
  "error.backend.moonlightNoPin": "Moonlight eşleştirme PIN'i vermedi.",
  "error.backend.moonlightPairingIncomplete": "Moonlight eşleştirmesi bitmedi.",
  "error.backend.moonlightWebNotEmbedded": "Moonlight Web, OpenBot'un gömülü bir derlemesi değil.",
  "error.backend.moonlightEmptyResponse": "Moonlight'tan boş yanıt geldi.",
  "error.backend.remoteDesktopTimeout": "Uzak masaüstü isteğinin süresi doldu.",
  "error.backend.moonlightApiHttp": "Moonlight API'si HTTP {status} ile başarısız oldu.",
  "error.backend.sunshineExited": "Sunshine, {port} bağlantı noktasındaki HTTPS API'si hazır olmadan çıktı.",
  "error.backend.sunshineNoAnswer": "Sunshine'dan yanıt gelmedi.",
  "error.backend.sunshineTlsUnexpected": "Sunshine'dan beklenmedik bir TLS sertifikası geldi.",
  "error.backend.moonlightWebExited": "Moonlight Web, {url} hazır olmadan çıktı.",
  "error.backend.moonlightWebNotReady": "Moonlight Web hazır olmadı.",
  "error.backend.channelDeleteUnsupported": "Bu sunucu kanal silmeyi desteklemiyor.",
  "error.backend.browserNavigateUnsupported":
    "Bu uzak ana makine, var olan bir sekmede adres çubuğuyla gezinmeyi desteklemiyor.",
  "error.backend.browserUserControlBusy":
    "Bu tarayıcı sekmesi bir gizli bilgi bekliyor. Önce gizli bilgi isteğini yanıtlayın.",
  "error.backend.browserTeachBusy":
    "Bu tarayıcı sekmesini başka bir kişi kontrol ediyor. O bitirdiğinde tekrar deneyin.",
  "error.backend.browserTeachUnavailable": "Bu tarayıcı sekmesinde görev öğrenebilecek bir ajan yok.",
  "error.backend.browserTeachUnsupported": "Bu uzak ana makine görev kaydını desteklemiyor.",
  "error.backend.browserUserControlUnsupported":
    "Bu uzak ana makine bir tarayıcı sekmesinin denetimini almayı desteklemiyor.",
  "error.backend.browserSignInUnsupported": "Bu uzak ana makine bu bilgisayardan oturum açma alamaz.",
  "error.backend.browserSignInOpenFailed": "OpenBot oturum açma penceresini açamadı.",
  "error.backend.browserSignInLoadFailed":
    "OpenBot oturum açma penceresinde sayfayı yükleyemedi. İnternet bağlantısını kontrol edin, ardından oturum açma penceresini yeniden açın.",
  "error.backend.browserSignInReadFailed": "OpenBot pencereden oturumu okuyamadı.",
  "error.backend.browserSignInSitePrompt":
    "Bu site kendi kullanıcı adını ve parolasını istiyor. OpenBot bu tür bir oturum açmayı bu bilgisayardan gönderemez.",
  "error.backend.browserStopUnsupported": "Bu uzak ana makine sayfa yüklemesini durduramaz.",
  "error.backend.browserLocationFailed": "Sayfanın konumu ayarlanamadı.",
  "error.backend.browserPermissionsUnsupported": "Bu uzak ana bilgisayar konum isteklerini yanıtlayamaz.",
  "error.backend.browserLocationRequired": "İsteğe izin vermek için cihazın konumunu gönderin.",
  "error.backend.browserHttpSignInInactive":
    "Bu site artık oturum açmanı istemiyor. Yeniden denemek için sayfayı yenile.",
  "error.backend.browserHttpSignInUnsupported": "Bu uzak ana makine bir siteye oturum açma alamaz.",
  "error.backend.browserElementNotesUnavailable":
    "Sayfa öğesi notları bu sekmede veya bu ana bilgisayarda kullanılamıyor.",
  "error.backend.sharedDataLocalOnly": "Paylaşılan veriler, bu ajanları çalıştıran bilgisayarda yönetilir.",
  "error.backend.browserUrlProtocol": "Tarayıcıda yalnızca HTTP(S) URL'leri kullanılabilir.",
  "error.backend.sunshineNotReady": "Sunshine hazır olmadı.",
  "error.backend.sunshineNotReadyReason": "Sunshine hazır olmadı. {reason}",
  "error.backend.channelLeadModelUnavailable": "Kanal liderinin modeli mevcut değil.",
  "error.backend.contextCompactionIneffective":
    "Sıkıştırma bu sohbeti küçültmüyor: iki sıkıştırmadan sonra hâlâ modelin bağlam penceresinin %{percent} kadarını kullanıyor, bu yüzden OpenBot sıkıştırmayı durduruyor. Pencerenin çoğunu araçlar ve talimatlar kullanıyor. Bu ajanın ihtiyaç duymadığı MCP sunucularını veya bilgisayar kullanımını kapatın ya da daha büyük pencereli bir model seçin. Ardından yeni bir sohbet başlatın.",
  "error.backend.contextCompactionStopped":
    'Bu sohbetin art arda iki sıkıştırması başarısız oldu, bu yüzden OpenBot onu otomatik olarak sıkıştırmayı bırakıyor. Her deneme tüm sohbeti modele gönderir ve plan sınırınızı kullanır. Yeniden denemek için "Şimdi sıkıştır"ı seçin veya yeni bir sohbet başlatın.',
  "error.backend.contextCompactionRetrying":
    "Sağlayıcı bu sohbeti sıkıştıramadı ve yeniden deniyor. Bu sohbetteki yeni mesajlar sıkıştırma bitene kadar bekler. Yakında bitmezse OpenBot onu durdurur ve mesajlarını gönderir.",
  "error.backend.contextCompactionFailed":
    "Bu sohbetin sıkıştırılması başarısız oldu. Sohbet değişmedi. Bekleyen mesajlar şimdi ajana gidiyor.",
  "error.backend.contextCompactionTimedOut":
    "Bu sohbetin sıkıştırılması çok uzun sürdü, bu yüzden OpenBot onu durdurdu. Sohbet değişmedi. Bekleyen mesajlar şimdi ajana gidiyor.",
  "error.backend.providerModelAtCapacity":
    "Model kapasitesinin sınırında. Sağlayıcı birkaç dakika içinde yeniden deneyecek. Hemen devam etmek için turu durdurun ve başka bir model seçin.",
  "error.backend.providerRetrying":
    "Sağlayıcı bu isteği {attempts} kez tamamlayamadı ve yeniden deniyor. Ajan devam etmezse turu durdurun.",
  "error.backend.providerRetryingLargeContext":
    "Sağlayıcı bu isteği {attempts} kez tamamlayamadı ve yeniden deniyor. Bu sohbet modelin bağlam penceresinin %{percent} kadarını kullanıyor. Ajan devam etmezse turu durdurun: OpenBot sohbeti sonraki mesajdan önce sıkıştırır.",
  "error.backend.sharedDataUnavailable": "Paylaşılan verilere ulaşılamıyor.",
  "error.backend.shuttingDown": "OpenBot kapatılıyor.",
  "error.backend.channelUnconfirmedStart":
    "Kanalda onaylanmamış bir atama başlangıcı var. Silmeden önce sonucunu kontrol edin.",
  "error.backend.channelNotFound": "Böyle bir kanal yok.",
  "error.backend.channelMemberUnavailable": "Bir kanal üyesine ulaşılamıyor.",
  "error.backend.channelInstructionsTooLong": "Talimatları 2.000 karaktere kısaltın. Daha uzun talimatlar kaydedilmez.",
  "error.backend.channelWaitBeforeNewConversation":
    "Bu kanaldaki iş bitene kadar bekleyin, sonra yeni bir konuşma başlatın.",
  "error.backend.channelWaitBeforeCompact": "Bu kanaldaki iş bitene kadar bekleyin, sonra kanalı sıkıştırın.",
  "error.backend.channelWaitBeforeDeleteHistory": "Bu kanaldaki iş bitene kadar bekleyin, sonra geçmişini silin.",
  "error.backend.channelCompactUnavailable":
    "Bu kanalın hiçbir üyesi şu anda bağlamını sıkıştıramıyor. Önce bir üyenin kanalda yanıt vermesi ve sağlayıcısının sıkıştırmayı desteklemesi gerekir.",
  "error.backend.channelCompactNoSession":
    "Bu kanalın üyelerinin henüz sıkıştırılacak bir konuşması yok. Bir üye kanalda yanıt verdikten sonra sıkıştırın.",
  "error.backend.channelCompactNotSupported":
    "Bu kanalın hiçbir üyesi istek üzerine sıkıştıramaz. Bunu destekleyen üyeler, bağlamları neredeyse dolduğunda otomatik olarak sıkıştırır.",
  "error.backend.channelCompactProviderUnavailable":
    "Kanal üyelerinin sağlayıcısı şu anda çalışmıyor. Sağlayıcıları yenileyin, ardından kanalı yeniden sıkıştırın.",
  "error.backend.channelArchived": "Mesaj göndermek ya da görevleri değiştirmek için önce bu kanalı geri yükleyin.",
  "error.backend.channelArchiveRunning": "Bu kanaldaki devam eden işi durdurun, ardından kanalı silin.",
  "error.backend.channelReferenceUnavailable": "Başvurulan kanal mesajı kullanılamıyor.",
  "error.backend.channelTaskNotFound": "Böyle bir kanal görevi yok.",
  "error.backend.channelTaskComplete": "Bu görev zaten bitmiş.",
  "error.backend.channelTaskNotStopped": "Yalnızca durdurulmuş veya başarısız bir görev iptal edilebilir.",
  "error.backend.channelSelectAgent": "Ajan seçin.",
  "error.backend.channelLeadRequired": "Ulaşılabilir bir kanal lideri seçin ya da bu görevi bir üyeye atayın.",
  "error.backend.channelRoutingTooLong":
    "Bu istek yönlendirme bağlamı sınırını aşıyor. Bir üye seçin ya da daha kısa bir istek iletin.",
  "error.backend.channelTaskMemberRequired": "Bu göreve bir üye seçin.",
  "error.backend.channelTaskStopped": "Durduruldu. Bu göreve devam edin veya yeniden atayın.",
  "error.backend.channelSteerUnconfirmed":
    "Ajan yeni mesajını aldığını onaylamadı. Son yanıtını kontrol et, sonra bu göreve devam et veya görevi yeniden ata.",
  "error.backend.channelRoutingUnreadable": "Lider bu mesajı yönlendiremedi. Bir üyeye yeniden atayın.",
  "error.backend.channelRoutingFailed": "Yönlendirme başarısız oldu. Bir üye seçin veya tekrar deneyin.",
  "error.backend.channelLeadTimedOut": "Kanal lideri zamanında yanıt vermedi. Bir üye seçin veya tekrar deneyin.",
  "error.backend.channelLeadFailed": "Kanal lideri bu mesajı yönlendiremedi. Bir üye seçin veya tekrar deneyin.",
  "error.backend.channelLeadBusy":
    "Kanal liderinin modeli şu anda meşgul. Birkaç dakika sonra tekrar deneyin veya bir üye seçin.",
  "error.backend.channelLeadOffline": "Kanal liderinin modelinin bağlantısı koptu. Tekrar deneyin veya bir üye seçin.",
  "error.backend.channelLeadSignIn":
    "Kanal liderinin sağlayıcı oturumunun süresi doldu. Tekrar oturum açın veya bir üye seçin.",
  "error.backend.channelLeadModelGone":
    "Kanal liderinin modeli kullanılamıyor. Lider için başka bir model seçin veya bir üye seçin.",
  "error.backend.channelLeadRefused":
    "Kanal liderinin modeli bu isteği reddetti. Bir üye veya lider için başka bir model seçin.",
  "error.backend.channelLeadNotPermitted":
    "Kanal liderinin sağlayıcısı bu hesabın erişimini reddetti. Hesabı kontrol edin veya bir üye seçin.",
  "error.backend.channelLeadBilling":
    "Kanal liderinin hesabında kredi yok ya da planı bu modeli içermiyor. Planı kontrol edin veya bir üye seçin.",
  "error.backend.channelLeadUsageLimit":
    "Kanal liderinin modeli kullanım sınırına ulaştı. Bir üye seçin veya lider için başka bir model seçin.",
  "error.backend.channelLeadBlocked":
    "Kanal liderinin sağlayıcısı bu isteği engelledi. İsteği değiştirin veya bir üye seçin.",
  "error.backend.channelLeadNoAnswer": "Kanal liderinin modeli yanıt vermedi. Tekrar deneyin veya bir üye seçin.",
  "error.backend.channelLeadProviderError":
    "Kanal liderinin sağlayıcısında bir hata oluştu. Birkaç dakika sonra tekrar deneyin veya bir üye seçin.",
  "error.backend.channelLeadStopped": "Kanal liderinin modeli yanıt vermeden durdu. Tekrar deneyin veya bir üye seçin.",
  "error.backend.channelRequestMemberRequired": "Bu isteğe bir üye seçin.",
  "error.backend.channelDeliveryNotCreated": "Kanal teslimatı oluşturulmadı.",
  "error.backend.channelAssignmentStopped": "Bu kanal ataması durduruldu ya da başkasıyla değiştirildi.",
  "error.backend.channelAssigneeUnavailable": "Atanan ajana ulaşılamıyor.",
  "error.backend.channelAssigneeRemoved": "Atanan üye kaldırıldı.",
  "error.backend.channelAssigneeReassign": "Atanan üye kullanılamıyor. Bu görevi yeniden atayın.",
  "error.backend.channelAssignmentChanged": "Bu kanal ataması değiştirildi.",
  "error.backend.channelMemberRequired": "Bu kanalın ulaşılabilir bir üyesini seçin.",
  "error.backend.memoryEssentialBudget":
    "Temel bellekler istem sınırını aşıyor. Bir girdiyi gerektiğinde aranacak şekilde ayarlayın, ardından tekrar deneyin.",
  "error.backend.memorySelectionConflict": "Bellek değişti. Yeniden yükleyin ve tekrar deneyin.",
  "error.backend.memorySelectionUserControlled":
    "Bu bellek seçimini kullanıcı yönetiyor. Kullanıcının seçimini koruyun.",
  "error.backend.memorySearchQuery": "En fazla 256 karakterden oluşan bir veya daha fazla arama sözcüğü girin.",
  "error.backend.memoryOperationFailed": "Bellek işlemi başarısız oldu. Tekrar deneyin.",
  "error.backend.memoryGone": "Bu anı artık yok.",
  "error.backend.routineGone": "Bu rutin artık yok.",
  "error.backend.routineCheckScriptInvalid": "Kontrol betiği, ajanın betik klasöründeki bir dosyanın adı olmalıdır.",
  "error.backend.routineRunGone": "Bu rutin çalıştırması artık mevcut değil.",
  "error.backend.routineRunFailedNoReason":
    "Çalıştırma bir hatayla durdu, ancak bir neden gelmedi. Ajanın ne yaptığını görmek için çalıştırmayı açın.",
  "error.backend.turnNotStarted": "Sağlayıcı bu turu başlatmadı.",
  "error.backend.turnStartUnconfirmed":
    "{provider} bu mesajı başlattığını zamanında onaylamadı. İş iki kez çalışmasın diye OpenBot mesajı yeniden göndermez. OpenBot, ajanın başlaması için en fazla 5 dakika bekler.",
  "error.backend.turnStartAbandoned": "Ajan bu mesajı 5 dakika içinde başlatmadı. Mesajı yeniden gönderin.",
  "error.backend.routineResultConnectionOff": "Bu mesajlaşma bağlantısı kapalı veya kaldırılmış. Başka bir yer seçin.",
  "error.backend.routineResultNoDelivery": "Bu çalıştırmanın yeniden gönderilecek bir yanıtı yok.",
  "error.backend.channelMemoryLimit": "Bir kanalda en fazla {limit} anı olabilir.",
  "error.backend.channelRoutineLimit": "Bir kanalda en fazla {limit} rutin olabilir.",
  "error.backend.agentRoutineLimit": "Bir ajanın en fazla {limit} rutini olabilir.",
  "error.backend.agentMemoryLimit": "Bir ajanın en fazla {limit} anısı olabilir.",
  "error.backend.agentMemoryLimitReached":
    "{limit} bellekten {saved} tanesi kayıtlı. Yer açmak için ilgili iki belleğin birleşik metniyle bir belleği memoryId ile güncelleyin ve diğerini silin ya da artık doğru olmayan bir belleği silin. Sonra tekrar deneyin.",
  "error.backend.agentMemoryArchivesLeastUsed":
    "{limit} bellekten {saved} tanesi kayıtlı. Bu bellek kaydedildiğinde, en uzun süredir kullanılmayan bellek arşive taşınır. search_memories arşivlenen bellekleri de bulur ve geri yükler.",
  "error.backend.agentMemoryArchiveFull":
    "Bu ajanın {limit} belleği var ve hiçbiri arşive taşınamıyor. Önce bir belleği silin veya arşivleyin.",
  "error.backend.agentMemoryLimitExceeded":
    "{saved} belleğiniz var ve sınır {limit}. Kullanıcı sınırı kayıtlı bellek sayısının altına ayarladı. Yer açmak için bellek silmeyin. Kullanıcıya bu belleğin kaydedilmediğini söyleyin.",
  "error.backend.channelHistoryArriving": "Paylaşılan bir mesajın gelmesi sürüyor. Bittiğinde devam edin.",
  "error.backend.channelHistoryLeadRequired": "Paylaşılan geçmişi hazırlayacak bir kanal lideri seçin.",
  "error.backend.channelHistoryInvalid": "Geçmiş özeti geçerli değil. Yeniden denemek için devam edin.",
  "error.backend.channelContextTooLong":
    "Bu atama paylaşılan bağlam sınırını aşıyor. Daha kısa bir istek iletin ya da atamayı başkasına verin.",
  "error.backend.draftAttachmentLimit": "Taslakta en fazla {limit} ek bulunabilir.",
  "error.backend.recipientRequired": "En az bir alıcı gerekli.",
  "error.backend.recipientLimit": "Bir mesajın en fazla {limit} alıcısı olabilir.",
  "error.backend.attachmentDraftGone": "Eklenen bir dosya artık kullanılamıyor. Dosyayı kaldırıp yeniden ekleyin.",
  "error.backend.attachmentInQueueEdit": "Bir ek, bir kuyruk düzenlemesine ait.",
  "error.backend.messageEmpty": "Mesaj boş bırakılamaz.",
  "error.backend.attachLimit": "{limit} dosyadan fazlasını ekleyemezsiniz.",
  "error.backend.queuedMessageNotFound": "Sıradaki mesaj bulunamadı.",
  "error.backend.cancelQueuedOnly": "Yalnızca sıradaki mesajlar iptal edilebilir.",
  "error.backend.messageBeingEdited": "Bu mesaj şu an düzenleniyor. Önce düzenlemeyi kaydedin ya da iptal edin.",
  "error.backend.queuedMessageUnavailable": "Sıradaki bu mesaj artık kullanılamıyor.",
  "error.backend.editedOnOtherDevice": "Bu mesajın düzenlenmesi başka bir cihazda sürüyor.",
  "error.backend.editUnavailable": "Bu düzenleme artık kullanılamıyor.",
  "error.backend.attachmentInOtherEdit": "Bir ek, başka bir düzenlemeye ait.",
  "error.backend.messageBeingSaved": "Bu mesaj kaydediliyor. Bitince tekrar deneyin.",
  "error.backend.editQueuedOnly": "Yalnızca sıradaki mesajlar düzenlenebilir.",
  "error.backend.attachmentNotInMessage": "Bir ek, sıradaki mesaja ait değil.",
  "error.backend.queueOrderStale": "Kuyruk sırası eski. Kuyruğu yenileyip tekrar deneyin.",
  "error.backend.fileGone": "Dosya yok veya zaten silinmiş.",
  "error.backend.managedAttachmentChanged": "Yönetilen ek eksik veya değişmiş: {name}",
  "error.backend.mailboxStateCorrupt":
    "Posta kutusu durumu bozuk veya daha yeni bir OpenBot sürümünden; üzerine yazılmayacak.",
  "error.backend.recipientDeleting": "Alıcı siliniyor. Silme bitince tekrar deneyin.",
  "error.backend.recipientHidden": "Bu ajan gizli. Mesaj göndermek için onu geri yükleyin.",
  "error.backend.agentIdUnknown":
    "{id} kimliğine sahip bir ajan yok. Kimlikleri openbot.list_agents ile alın ve tekrar deneyin.",
  "error.backend.agentIdNear":
    "{id} kimliğine sahip bir ajan yok. {name} ajanının kimliği {nearId} ve neredeyse aynı. Bu ajanı kastediyorsanız onun kimliğiyle tekrar deneyin.",
  "error.backend.replyReferenceUnknown":
    "replyToMessageId {id} hiçbir mesaja karşılık gelmiyor. Yanıtladığınız mesajın Mesaj Kimliğini kullanın veya replyToMessageId alanını eklemeyin.",
  "error.backend.replyReferenceRequests": "Bu turda bu alıcılardan gelen mesajlar: {ids}.",
  "error.backend.attachBetween": "1 ile {limit} arasında dosya ekleyin.",
  "error.backend.attachmentNotFile": "Bu ek bir dosya değil: {path}",
  "error.backend.generatedImageTooLarge": "Üretilen görsel 100 MB sınırını aşıyor.",
  "error.backend.generatedVideoTooLarge": "Oluşturulan video 100 MB sınırını aşıyor.",
  "error.backend.videoGenerationFailed": "Video oluşturulamadı.",
  "error.backend.videoGenerationNoVideo": "Video oluşturma bir video döndürmedi.",
  "error.backend.videoGenerationInterrupted": "Video oluşturma kesintiye uğradı.",
  "error.backend.grokVideoNoQuota": "Grok hesabınız video oluşturamıyor. Bunun yerine videoyu kredilerle oluşturun.",
  "error.backend.attachmentNotRegularFile": "Sadece sıradan dosyalar eklenebilir: {name}",
  "error.backend.attachmentCopyFailed": "OpenBot {name} öğesini kopyalayamadı.",
  "error.backend.routineNameRequired": "Bir rutin adı gerekli.",
  "error.backend.routineNameTooLong": "Rutin adı fazla uzun.",
  "error.backend.routineInstructionRequired": "Bir rutin talimatı gerekli.",
  "error.backend.routineInstructionTooLong": "Rutin talimatı fazla uzun.",
  "error.backend.routineScheduleInvalid": "Rutin zamanlaması geçerli değil.",
  "error.backend.routineIntervalTooShort":
    "Rutin aralıkları en az {minutes} dakika olmalı. {minutes} dakika veya daha uzun bir aralık ya da günlük, haftalık veya cron zamanlaması kullanın.",
  "error.backend.routineIntervalTooShortFixed":
    "Rutin aralıkları en az {minutes} dakika olmalı. {minutes} dakika veya daha uzun bir aralık ya da sabit bir saat kullanın.",
  "error.backend.routineCronTooOften": "Özel zamanlamalar en sık {minutes} dakikada bir çalışabilir.",
  "error.backend.routineAnchorInvalid": "Rutin aralığı başlangıç noktası geçersiz.",
  "error.backend.routineNoOccurrence": "Bu zamanlamaya göre önümüzdeki beş yıl içinde hiç çalıştırma yok.",
  "error.backend.routineOncePassed": "Bu tek seferlik rutinin zamanı geçti. Daha sonraki bir tarih veya saat seçin.",
  "error.backend.routineTimezoneInvalid": "Rutin saat dilimi geçerli değil.",
  "error.backend.routineCronFields": "Özel zamanlamalar beş cron alanı kullanmalı.",
  "error.backend.routineCronValueInvalid": "Cron {field} değeri geçerli değil.",
  "error.backend.routineCronFieldEmpty": "Cron {field} alanı boş bırakılmış.",
  "error.backend.routineDeletionBusy": "Bu ajan için başka bir rutin silme işlemi zaten sürüyor.",
  "error.backend.routineWaitForAgent": "Rutin çalıştırmadan önce ajan işleminin bitmesini bekleyin.",
  "error.backend.routineRunStarting": "Bu rutin çalıştırması hâlâ başlıyor. Turu başladıktan sonra tekrar deneyin.",
  "error.backend.routineRunNoSession":
    "OpenBot, sağlayıcı oturumu kullanılamadığı için etkin rutin çalıştırmasını kesemiyor.",
  "error.backend.interruptSelf": "Bir ajan kendini kesemez.",
  "error.backend.interruptOtherWork":
    "Bu ajan, mesajınızın başlatmadığı bir görev üzerinde çalışıyor. Onu yalnızca kullanıcı veya o görevi gönderen durdurabilir.",
  "error.backend.interruptSharedWork":
    "Bu ajanın turu mesajınız ve ayrıca kullanıcıdan ya da başka bir ajandan gelen bir mesaj üzerinde çalışıyor. Onu yalnızca kullanıcı, o ajanın sohbetindeki Ajanı durdur ile durdurabilir.",
  "error.backend.interruptStarting": "Bu ajan bir tura başlamak üzere. Tur başladıktan sonra yeniden deneyin.",
  "error.backend.interruptNoSession": "OpenBot, sağlayıcı oturumu kullanılamadığı için bu ajanı kesemiyor.",
  "error.backend.memoryTextRequired": "Anı metni gerekli.",
  "error.backend.memoryTextTooLong": "Anı metni çok uzun.",
  "error.backend.mcpServerGone": "Bu MCP sunucusu artık yok.",
  "error.backend.routineFlowLinkGone": "Bu bağlantı artık yok.",
  "error.backend.routineFlowSameAgent": "Bir ajan işi kendisine devredemez.",
  "error.backend.routineFlowIntoOwner": "Rutin kendi ajanıyla başlıyor, bu nedenle o ajan başka bir ajandan iş alamaz.",
  "error.backend.routineFlowNotOnPath": "Bu ajan henüz rutinin bir parçası değil. Önce onu rutine bağlayın.",
  "error.backend.routineFlowDuplicate": "Bu ajanlar bu rutinde zaten bağlı.",
  "error.backend.routineFlowCycle": "Bu bağlantı bir döngü oluşturur.",
  "error.backend.routineFlowLinkLimit": "Bir rutinde en fazla {limit} bağlantı olabilir.",
  "error.backend.agentWaitLimit":
    "Bu ajanın zaten {count} açık beklemesi var. Başka bir bekleme açmadan önce openbot.close_wait ile bir beklemeyi kapatın.",
  "error.backend.agentWaitGone": "Bu bekleme açık değil. Ajan onu kapattı veya biri iptal etti.",
  "error.backend.agentWaitNoRequest": "Beklemenin devam etmesi için bir mesaj gerekir. Bu turda mesaj yok.",
  "error.backend.agentWaitOwnChatOnly":
    "Beklemeyi kendi sohbetinizde veya bir yan ileti dizisinde açın. Bir kanal veya mesajlaşma konuşması bekleyemez.",
  "error.backend.agentWaitNoteRequired": "Beklemenin ne için olduğunu belirten kısa bir not yazın.",
  "error.backend.agentWaitRoutineGone": "Bu ajanın bu kimliğe sahip bir rutini yok.",
  "error.backend.agentWaitNoRoutine":
    "Bir beklemeyi yalnızca rutinlerinizden birinin çalıştırılması uyandırır ve hiç rutininiz yok. openbot.create_routine ile bir rutin oluşturun, ardından beklemeyi açın.",
  "error.backend.markUnreadRemoteUnsupported":
    "Bir mesajı okunmadı olarak işaretleme yalnızca bu bilgisayardaki ajanlar için kullanılabilir.",
  "error.backend.messageDeleteUnsupported": "Bu sunucu mesaj silmeyi desteklemiyor.",
  "error.backend.messageDeleteNotFound": "Bu mesaj sohbette yok.",
  "error.backend.messageDeleteBusy": "Bu mesaj devam eden bir turun parçası. Tur bitince silin.",
  "error.backend.messageDeleteForbidden": "Yalnızca gönderdiğiniz mesajları silebilirsiniz.",
  "error.backend.messagePinNotFound": "Bu mesaj sohbette değil.",
  "error.backend.messagePinLimit":
    "Bu sohbette 50 sabitlenmiş mesaj var. Başka bir mesaj sabitlemeden önce birini kaldırın.",
  "error.backend.routineFlowHandoffFailed": "Rutin işi bu ajana aktaramadı.",
  "error.backend.mcpServerLimit": "OpenBot'ta en fazla {limit} MCP sunucusu kayıtlı olabilir.",
  "error.backend.mcpServerNameTaken": "{name} adlı bir MCP sunucusu zaten var.",
  "error.backend.mcpServerInvalid": "OpenBot bu MCP sunucusu yapılandırmasını kaydedemiyor.",
  "error.backend.mcpHeaderNameInvalid":
    "Başlık adları boşluk veya : ( ) / gibi simgeler içeremez. Authorization gibi bir ad kullanın ve anahtarı ya da belirteci Değer alanına girin.",
  "error.backend.mcpServerNoAnswer": "Sunucudan {seconds} saniye içinde yanıt gelmedi.",
  "error.backend.mcpServerNoAnswerWithOutput": "Sunucudan {seconds} saniye içinde yanıt gelmedi. Yazdığı: {detail}",
  "error.backend.mcpSignInNotAccepted": "Sunucu bu girişi kabul etmedi.",
  "error.backend.mcpSignInGrantRefused":
    "Sunucu oturum açmayı kabul etmedi. Yeniden oturum açın. Sorun devam ederse hesabınızın bu uygulamayla aynı sitede veya bölgede olduğundan emin olun.",
  "error.backend.mcpSignInAccountRefused":
    "Sunucu, oturum açtığınız hesabı reddetti. Bu hesabın hizmeti kullanabildiğini kontrol edin. Başka bir hesap kullanmak için oturumu kapatıp yeniden açın.",
  "error.backend.mcpSignInClientRefused":
    "Oturum açma sunucusu, oturum açma tamamlanırken OpenBot'u kabul etmedi. Yeniden oturum açın: OpenBot sunucuya yeniden kaydolur.",
  "error.backend.googleSignInNeedsAccount":
    "Önce OpenBot hesabınıza oturum açın. OpenBot, Google oturum açmayı tamamlamak için buna ihtiyaç duyar.",
  "error.backend.googleSignInUnavailable": "OpenBot, Google oturum açmayı tamamlayamadı. Daha sonra yeniden deneyin.",
  "error.backend.googleMcpDailyLimit":
    "{service}, bu Google hesabı için bugünkü OpenBot sınırına ulaştı. Yarın yeniden çalışır.",
  "error.backend.googleMcpLimited": "Google, {service} kullanımını şimdilik sınırladı. Daha sonra yeniden deneyin.",
  "error.backend.googleAppsLimitReached":
    "{service} durdu: bu sunucu Google uygulamaları için aylık kredi sınırını kullandı. Bir sahip veya yönetici sınırı Sunucu Ayarları > Google uygulamaları bölümünden değiştirebilir.",
  "error.backend.googleAppsNoCredits":
    "{service} durdu: bu sunucunun daha fazla Google uygulaması çağrısı için yeterli kredisi yok. Bir sahip veya yönetici Sunucu Ayarları > Google uygulamaları bölümünden kredi satın alabilir.",
  "error.backend.googleAppsCreditsUnavailable":
    "OpenBot şu anda {service} çağrıları için kredi alamıyor. Daha sonra tekrar deneyin.",
  "error.backend.googleAppsMonthlyLimit":
    "Bu sunucunun bu ay ücretli Google uygulama çağrısı kalmadı. Kredi ekleyin, sonra tekrar deneyin.",
  "error.backend.mcpSignInAppRefused":
    "Oturum açma sunucusu bu sunucunun oturum açma uygulamasını kabul etmedi. Oturum açma uygulamasının istemci kimliğini ve istemci gizli anahtarını kontrol edip yeniden oturum açın.",
  "error.backend.mcpSignInAppSecretMissing":
    "Oturum açma sunucusu bir istemci gizli anahtarı istiyor. Bu sunucunun oturum açma uygulamasına istemci gizli anahtarını girip yeniden oturum açın.",
  "error.backend.mcpCommandNotFound": "Böyle bir komut yok: {command}",
  "error.backend.mcpProviderLimit":
    "Bu ajan yalnızca sınırlı sayıda MCP sunucusu kullanabilir. Bu sunucuyu kullanmak için ajanın ihtiyaç duymadığı bir MCP sunucusunu kapatın.",
  "error.backend.mcpRegistrationRefused":
    "Oturum açma sunucusu OpenBot'u henüz bir uygulama olarak kabul etmiyor. Sebep hesabınız değil. Yerel bir MCP sunucusu gibi başka bir bağlanma yolu kullanın.",
  "error.backend.mcpRegistrationUnavailable":
    "Oturum açma sunucusu OpenBot'u uygulama olarak kaydedemiyor. Hesabınız bunun nedeni değildir. Bağlanmak için bu sunucuyu Pazaryeri, Uygulamalar bölümünde kaydedin, ardından ona bir oturum açma uygulaması ekleyin.",
  "error.backend.mcpSignInAppNeeded":
    "Oturum açma sunucusu OpenBot'u uygulama olarak kaydedemiyor. Hesabınız bunun nedeni değildir. Bağlanmak için bu sunucuyu Pazaryeri, Uygulamalar bölümünde açın, Bağlantıyı test et'e tıklayın, ardından bir oturum açma uygulaması ekleyin.",
  "error.backend.mcpSignInAbandonedGeneric": "Oturum açma yarıda bırakıldı.",
  "error.backend.mcpSignInForgotten": "MCP girişi, işlem sürerken unutuldu.",
  "error.backend.mcpSignInAbandoned": "MCP oturum açma işlemi yarıda bırakıldı.",
  "error.backend.mcpSignInNoBrowser": "Bu MCP oturum açma işlemi bir tarayıcı açamıyor.",
  "error.backend.mcpSignInNotWebPage": "Giriş adresi bir web sayfası değil.",
  "error.backend.mcpSignInRequired":
    "Bu sunucu oturum açmanızı istiyor. Tarayıcınızda devam etmek için Oturum aç'ı seçin.",
  "error.backend.mcpSignInOnHost": "Bu sunucu oturum açılmasını istiyor. Ana makinedeki OpenBot'ta oturum açın.",
  "error.backend.mcpSignInNeedsHttps":
    "Bu sunucu oturum açılmasını istiyor ve OpenBot yalnızca https üzerinden oturum açar. URL'yi {url} olarak değiştirin.",
  "error.backend.mcpSignInOtherAddress":
    "Bu sunucu yalnızca {url} adresinde oturum açar. URL'yi bu adresle değiştirin, sonra yeniden oturum açın.",
  "error.backend.mcpSignInCancelled": "Oturum açma iptal edildi.",
  "error.backend.mcpSignInTimedOut": "Oturum açma tarayıcıda tamamlanmadı.",
  "error.backend.mcpSignInRefused": "Oturum açma sayfası erişimi reddetti. Yeniden oturum açın.",
  "error.backend.mcpSignInResponseTimedOut": "Oturum açma yanıtı zamanında gelmedi.",
  "error.backend.mcpSignInMetadataUnreadable":
    "OpenBot, bu sunucunun oturum açma bilgilerini okuyamadı. Sunucu adresini kontrol edip tekrar deneyin.",
  "error.backend.mcpSignInAnswerUnreadable":
    "Oturum açma sunucusu OpenBot'un okuyamadığı bir yanıt gönderdi. Hizmet size bir API anahtarı veya belirteç veriyorsa bunu bu sunucunun ayarlarına ekleyin, ardından bağlantıyı yeniden test edin.",
  "error.backend.mcpServerExited":
    "Sunucu yanıt vermeden durdu. Hatasını görmek için komutu bir terminalde çalıştırın.",
  "error.backend.mcpServerExitedWithOutput": "Sunucu yanıt vermeden durdu. Yazdığı: {detail}",
  "error.backend.mcpServerDownloadFailed":
    "Sunucu başlamadı, çünkü indirilmesi başarısız oldu. İnternet bağlantısını kontrol edin, sonra yeniden deneyin.",
  "error.backend.mcpServerFailedToStart": "Sunucu başlamadı: {reason}",
  "error.backend.mcpServerProgramMissing":
    "OpenBot, {name} MCP sunucusunu başlatamadı, çünkü programı OpenBot'un çalıştığı bilgisayarda yüklü değil. {name} sağlayan uygulamayı o bilgisayara yükleyin veya Pazaryeri, Uygulamalar bölümünde {name} öğesini kapatın.",
  "error.backend.mcpServerToolSchemaUnsupported":
    "{provider}, {name} MCP sunucusunu kullanamıyor, çünkü {tool} aracının giriş biçimini {provider} desteklemiyor. {provider} ajanları {name} olmadan çalışır. Diğer sağlayıcılara sahip ajanlar onu kullanmaya devam edebilir.",
  "error.backend.mcpServerToolCheckPending":
    "{name} araç listesini zamanında göndermediği için {provider} ajanları bu sohbette {name} MCP sunucusunu kullanmıyor. OpenBot araçlarını kontrol ettikten sonra sonraki bir sohbet {name} sunucusunu kullanabilir.",
  "error.backend.mcpServerStartAbandoned":
    "{provider}, sunucu başlamadan beklemeyi bıraktı. Bu yüzden ajanları bu sunucunun araçlarını almıyor.",
  "error.backend.mcpServerStoppedDuringCall": "MCP sunucusu bu çağrıya yanıt vermeden durdu.",
  "error.backend.mcpToolSchemaRefused":
    "Sunucunun {tool} aracının giriş biçimini bu sağlayıcı okuyamıyor. Diğer sağlayıcılardaki ajanlar sunucuyu almaya devam ediyor.",
  "error.backend.mcpServerSignInForProvider":
    "{provider}, {name} MCP sunucusunu kullanamadı, çünkü sunucu oturum açmanızı istiyor. Pazaryeri, Uygulamalar bölümünde {name} öğesini açın ve Oturum aç'ı seçin.",
  "error.backend.mcpServerKeyForProvider":
    "{provider}, {name} MCP sunucusunu kullanamadı, çünkü sunucu bir anahtar istiyor. Pazaryeri, Uygulamalar bölümünde {name} öğesini açın, Düzenle'yi seçin ve Başlıklar altına doğru anahtarı girin.",
  "error.backend.mcpServerFailedForProvider":
    "{provider}, {name} MCP sunucusunu başlatamadı. Nedeni görmek için Pazaryeri, Uygulamalar bölümünde {name} öğesini açın ve Bağlantıyı test et'i seçin.",
  "error.backend.mcpServerFailedInProvider":
    "{provider}, {name} MCP sunucusunu başlatamadı. Araçları {provider} için kullanılamıyor. {provider} sunucuyu kendisi başlatır, bu yüzden OpenBot'taki bağlantı testi başarılı olabilir. Yeniden denemek için yeni bir sohbet başlatın.",
  "error.backend.mcpServerTimedOutInProvider":
    "{provider}, {name} MCP sunucusunu başlatamadı, çünkü sunucu zamanında yanıt vermedi. Yeniden denemek için yeni bir sohbet başlatın.",
  "error.backend.mcpServerUnavailableInProvider":
    "{provider}, {name} MCP sunucusunu başlatamadı, çünkü sunucu şu anda kullanılamıyor. Birkaç dakika bekleyin, ardından yeniden denemek için yeni bir sohbet başlatın.",
  "error.backend.mcpServerUnreachableInProvider":
    "{provider}, {name} MCP sunucusuna ulaşamadı. Pazaryeri, Uygulamalar bölümünde {name} öğesini açın ve adresin doğru olduğunu ve sunucunun çalıştığını kontrol edin. Ardından yeniden denemek için yeni bir sohbet başlatın.",
  "error.backend.githubToolsNotStarted":
    "{provider}, GitHub yanıt vermediği için GitHub araçlarını alamadı. Pazaryeri, Uygulamalar bölümünde GitHub öğesini açın ve isterse yeniden bağlayın. Ardından yeniden denemek için yeni bir sohbet başlatın.",
  "error.backend.computerUseNotStarted":
    "{provider}, Bilgisayar Kullanımı'nı başlatamadı, bu yüzden ajanlar şu anda başka uygulamaları kullanamıyor. Yeniden denemek için yeni bir sohbet başlatın. Yine başarısız olursa OpenBot'u yeniden başlatın ve Ayarlar, Bilgisayar Kullanımı bölümünde kurulumu kontrol edin.",
  "error.backend.mcpAppReconnect":
    "ChatGPT'deki {name} yeniden oturum açmanızı istiyor. ChatGPT'de {name} bağlantısını yeniden kurun, ardından ajana tekrar sorun.",
  "error.backend.mcpAppAutoReview":
    "Bu ChatGPT uygulaması, ajanın Önce sor veya Tam erişim izni varken çalışmaz. Uygulama, OpenBot'un henüz desteklemediği Codex otomatik onay incelemesini gerektirir. Ajan ayarlarında Erişim için Yalnızca çalışma alanı seçeneğini deneyebilir, ardından ajana tekrar sorabilirsiniz.",
  "error.backend.mcpServerSignInPage":
    "{name} MCP sunucusu bir web sayfasında oturum açmanızı istedi. OpenBot bir sunucu için bu sayfayı açmaz, bu nedenle isteği reddetti. Pazaryeri, Uygulamalar bölümünde {name} öğesini açıp oturum açın, ardından ajana tekrar sorun.",
  "error.backend.mcpServerRequestDeclined":
    "{name} MCP sunucusu OpenBot'un gösteremediği bir şey istedi, bu nedenle OpenBot isteği reddetti.",
  "error.backend.mcpRequestDeclined":
    "Bir MCP sunucusu OpenBot'un gösteremediği bir şey istedi, bu nedenle OpenBot isteği reddetti.",
  "error.backend.mcpOAuthProxyUnavailable":
    "OpenBot bu sunucu için yerel oturum açma bağlantısını başlatamadı. OpenBot'u yeniden başlatın ve tekrar deneyin.",
  "error.backend.mcpOAuthSignInNeeded":
    "Bu MCP sunucusundaki oturum sona erdi. Kullanıcının OpenBot'ta yeniden oturum açması gerekiyor.",
  "error.backend.mcpOAuthRequestRefused":
    "MCP sunucusu bu isteği reddetti, ancak sunucu oturumu hâlâ etkin. Hesap bu aracı kullanamıyor olabilir veya oturum açma işlemi gerekli tüm erişimleri vermemiş olabilir. Kullanıcı, ilgili hizmette hesabın planını ve erişimini inceleyebilir ya da OpenBot'ta sunucuda yeniden oturum açıp istediği tüm erişimlere izin verebilir.",
  "error.backend.mcpOAuthScopeNeeded":
    "MCP sunucusu bu istek için mevcut oturumun verdiğinden daha fazla erişime ihtiyaç duyuyor. Oturum diğer araçlar için korunur. Kullanıcının OpenBot'ta sunucuda yeniden oturum açması ve istediği erişime izin vermesi gerekir.",
  "error.backend.mcpApprovalDeclined":
    "Kullanıcı bu işlemi OpenBot'ta onaylamadı, bu yüzden uygulama işlemi yapmadı. Kullanıcı istemedikçe tekrar denemeyin.",
  "error.backend.mcpApprovalClosed":
    "Bu işlem için onay, kullanıcı yanıtlamadan kapandı; bu yüzden uygulama işlemi yapmadı. Tekrar denemeden önce kullanıcıya sorun.",
  "error.backend.mcpApprovalNobodyAnswers":
    "Bu uygulama bu işlem için kullanıcının onayını istiyor, ancak bu konuşmada kimse bir onayı yanıtlayamaz; örneğin bir sohbet uygulaması konuşmasında veya OpenBot çağrıyı hangi sohbetin yaptığını belirleyemediğinde. Uygulama işlemi yapmadı. Kullanıcıdan bunu bir OpenBot sohbetinde ya da doğrudan uygulamanın kendisinde yapmasını isteyin.",
  "error.backend.mcpApprovalUnavailable":
    "Bu uygulama bu işlem için kullanıcının onayını istiyor, ancak bu ajan henüz onayı gösteremiyor. Hiçbir değişiklik yapılmadı. Kullanıcı bu işlemi uygulamanın kendisinde, örneğin web sayfasında yapabilir.",
  "error.backend.mcpServerUnreachable": "OpenBot sunucuya ulaşamadı. URL'yi ve ağınızı kontrol edin.",
  "error.backend.mcpServerCertificateUntrusted":
    "OpenBot bu sunucunun güvenlik sertifikasına güvenmiyor. OpenBot'u çalıştıran bilgisayarın bu sertifikaya güvendiğinden emin olun. Sertifikaya OpenBot başladıktan sonra güvendiyseniz, o bilgisayarda OpenBot'tan çıkın ve yeniden açın.",
  "error.backend.mcpLocalServerOff":
    "Bu bilgisayarda {address} adresinde yanıt veren bir sunucu yok. Sunucuyu başlatın veya onu çalıştıran uygulamada açın, ardından tekrar deneyin.",
  "error.backend.mcpServerBlocked":
    "Bu bilgisayar sunucu bağlantısını engelledi. Güvenlik duvarınızı veya güvenlik yazılımınızı kontrol edin, ardından tekrar deneyin.",
  "error.backend.mcpServerIncompatible":
    "Bu adreste bir şey yanıt verdi, ancak Streamable HTTP üzerinden bir MCP sunucusu olarak değil. URL'yi kontrol edin ve sunucuyu çalıştıran uygulamayı güncelleyin.",
  "error.backend.mcpServerKeyNotAccepted": "Sunucu API anahtarını kabul etmedi. Anahtarı kontrol edip yeniden deneyin.",
  "error.backend.mcpRemoteBridge":
    "{reason} Bu komut mcp-remote köprüsünü çalıştırır. Bunun yerine {url} URL'siyle Streamable HTTP'yi seçin; OpenBot oturumunuzu açar.",
  "error.backend.oauthNotHttps": "{origin} OAuth uç noktası https değil, bu yüzden kimlik bilgileri gönderilmedi.",
  "error.backend.oauthTooManyRedirects": "OAuth uç noktası çok fazla yönlendirme yaptı.",
  "error.backend.oauthRedirectOrigin":
    "OAuth uç noktası {origin} adresine yönlendirdi, bu yüzden kimlik bilgileri iletilmedi.",
  "error.backend.oauthTimedOut": "OAuth uç noktası {origin} zamanında yanıt vermedi.",
  "error.backend.oauthResponseTooLarge": "OAuth uç noktası {origin} çok büyük bir yanıt gönderdi.",
  "error.backend.oauthResponseUnreadable": "OAuth uç noktası {origin} yanıtı okunamadı.",
  "error.backend.mcpOAuthPrivateEndpoint":
    "OAuth uç noktası {origin} özel bir ağda, ancak MCP sunucusu herkese açık; bu nedenle kimlik bilgileri gönderilmedi.",
  "error.backend.sidebarSectionLimit": "Bir sunucuda en fazla {limit} kenar çubuğu bölümü olabilir.",
  "error.backend.sectionNameRequired": "Bölüm adı gerekli.",
  "error.backend.sectionNameTooLong": "Bölüm adı fazla uzun.",
  "error.backend.sidebarFolderTooDeep": "Klasörler en fazla üç seviye derinliğinde olabilir.",
  "error.backend.sidebarFolderMoveInvalid": "Bu klasör oraya taşınamaz.",
  "error.backend.libraryFolderName": "Klasör adı 1 ile {limit} karakter arasında olmalıdır.",
  "error.backend.libraryFolderLimit": "Bir sunucuda en fazla {limit} Kitaplık klasörü olabilir.",
  "error.backend.libraryFolderFileLimit": "Kitaplık klasörlerinde çok fazla dosya var.",
  "error.backend.libraryFolderTooDeep": "Kitaplık klasörleri en fazla {limit} düzey derinliğinde olabilir.",
  "error.backend.libraryFolderGone": "Klasör yok veya zaten silinmiş.",
  "error.backend.libraryFolderOtherAgent": "Bir dosya yalnızca kendi ajanının klasörüne konabilir.",
  "error.backend.libraryFolderMoveInvalid": "Bu klasör oraya taşınamaz.",
  "error.backend.dashboardCardLimit": "Pano yalnızca {limit} kart tutabilir.",
  "error.backend.dashboardCardGone": "Kart yok veya zaten kaldırılmış.",
  "error.backend.customWidgetLimit": "Bu sunucu en fazla {limit} Ana Ekran widget'ı tutabilir.",
  "error.backend.customWidgetGone": "Widget yok veya zaten kaldırılmış.",
  "error.backend.customWidgetPictureGone": "Widget görseli yok veya zaten değiştirilmiş.",
  "error.backend.dashboardCardSize": "Kart bu boyutta olamaz.",
  "error.backend.dashboardChart": "Karttaki grafik geçerli değil.",
  "error.backend.dashboardContent": "Kartın başlığı veya içeriği boş ya da çok uzun.",
  "error.backend.dashboardRefresh":
    "Otomatik güncelleme için bir komut ve 10 saniye ile 1 gün arasında bir aralık gerekir.",
  "error.backend.dashboardPageLimit": "Pano yalnızca {limit} sayfa tutabilir.",
  "error.backend.dashboardPageGone": "Sayfa yok veya zaten kaldırılmış.",
  "error.backend.dashboardPagePublishUnavailable": "Sayfa yayımlamak için OpenBot'ta oturum açın.",
  "error.backend.dashboardPageContent":
    "Sayfanın başlığı veya metni boş ya da çok uzun ya da kaynakları veya rutini geçersiz.",
  "error.backend.dashboardPageMasked":
    "OpenBot bir sayfayı gösterirken gizli bilgileri gizler ve {field} metninin {line}. satır, {column}. karakterindeki bir kısmını gizlerdi. Orada kayıtlı bir parola, PIN veya anahtar bir kelimenin ya da rengin parçası olabilir veya bir alanın key gibi gizli bir adı olabilir. O kısmı değiştirin, sonra sayfayı yeniden yazın.",
  "error.backend.workflowFolderLimit": "Bir sunucuda en fazla {limit} iş akışı klasörü olabilir.",
  "error.backend.workflowFolderPlacementLimit": "Klasörlerde çok fazla iş akışı var.",
  "error.backend.sectionNameDuplicate": "Bölüm adları benzersiz olmalı.",
  "error.backend.directMessageRequired": "Önce mesajınızı yazın.",
  "error.backend.directMessageTooLong": "Bir doğrudan mesaj en fazla {limit} karakter olabilir.",
  "error.backend.directMessageSelf": "Kendinize birebir mesaj gönderemezsiniz.",
  "error.backend.readBoundaryUnavailable": "Okuma sınırı artık kullanılamıyor.",
  "error.backend.sharedFileOutside": "Paylaşılan dosya, paylaşılan dizinin içinde olmalı.",
  "error.backend.sharedPathIsFolder": "Paylaşılan yol bir dosya değil, bir klasör.",
  "error.backend.pathIsFolder":
    "Bu bağlantı bir dosyayı değil, bir klasörü gösteriyor. Ajandan klasördeki bir dosyanın bağlantısını isteyin.",
  "error.backend.spreadsheetTooLarge": "Bu çalışma kitabı burada düzenlemek için çok büyük. Başka bir uygulamada açın.",
  "error.backend.spreadsheetSheetMissing": "Bu sayfa artık çalışma kitabında değil. Dosyayı yeniden açın.",
  "error.backend.spreadsheetEditFailed": "OpenBot bu çalışma kitabını değiştiremedi.",
  "error.backend.sharedPathNotFile": "Paylaşılan yolun gösterdiği öğe bir dosya değil.",
  "error.backend.workspaceFileOutside": "Çalışma alanı dosyası, ajanın çalışma alanının içinde olmalı.",
  "error.backend.workspacePathNotFile": "Çalışma alanındaki yol bir dosyayı göstermiyor.",
  "error.backend.workspacePathNotDirectory": "Çalışma alanı yolu bir klasör değil.",
  "error.backend.workspacePathMissing": "{root} ajan çalışma alanında {path} konumunda hiçbir şey yok.",
  "error.backend.workspacePathMissingForMember": "Ajan çalışma alanında {path} konumunda hiçbir şey yok.",
  "error.backend.useChannelTaskControls": "Bu atama için kanal görev denetimlerini kullanın.",
  "error.backend.editFinished": "Bu düzenleme zaten bitti.",
  "error.backend.editCancelled": "Bu düzenleme iptal edildi, bu yüzden mesaj özgün metnini koruyor.",
  "error.backend.editSaved": "Bu düzenleme önceden kaydedilmiş.",
  "error.backend.editSavedDifferent":
    "Bu düzenleme önceden farklı içerikle kaydedilmiş. Değişiklikleriniz kaydedilmedi.",
  "error.backend.useChannelTaskControlsWork": "Kanal işi için kanal görev denetimlerini kullanın.",
  "error.backend.steerTurnChanged": "Bu mesaj yönlendirilemeden etkin tur değişti.",
  "error.backend.steerUnsupported": "Bu sağlayıcı çalışan bir turu yönlendiremez. Mesajınız kuyrukta kalır.",
  "error.backend.steerRoutineRun": "Şu anda bir rutin çalışıyor. Mesajınız kuyrukta kalır ve rutinden sonra başlar.",
  "error.backend.steerQueuedOnly": "Yalnızca sıradaki mesajlar yönlendirilebilir.",
  "error.backend.promptInactive": "Bu istem artık geçerli değil.",
  "error.backend.promptAnswerMismatch": "İstem yanıtlarından biri etkin hiçbir soruyla örtüşmüyor.",
  "error.backend.uiBlockAnswerInvalid": "Bu yanıt ajanın bloğuna uymuyor.",
  "error.backend.uiBlockActionNotAllowed": "Bu eylemi yalnızca sunucu sahibi veya bir yönetici seçebilir.",
  "error.backend.approvalInactive": "Bu onay artık geçerli değil.",
  "error.backend.approvalOwnerOnly": "Bu eylemi yalnızca sunucu sahibi onaylayabilir.",
  "error.backend.feedbackNeedsPhone":
    "Bu raporu yalnızca OpenBot telefon uygulaması gönderebilir, çünkü telefonun sürümünü ve destek günlüğünü ekler. Bu sohbeti telefonda açın. Bu mesajı orada görürseniz telefon uygulamasını güncelleyin.",
  "error.backend.takeoverInactive": "Bu tarayıcı devralma işlemi artık etkin değil.",
  "error.backend.authSubmitting": "Kimlik doğrulama gönderimi zaten sürüyor.",
  "error.backend.apiKeyListFailed": "OpenBot kayıtlı API anahtarlarını okuyamadı.",
  "error.backend.apiKeySaveFailed": "OpenBot API anahtarını kaydedemedi. Yeniden deneyin.",
  "error.backend.apiKeySaving": "API anahtarı zaten kaydediliyor.",
  "error.backend.apiKeyAnswerUnreadable":
    "OpenBot API anahtarını okuyamadı. En fazla 8.000 karakterlik bir anahtar girin ve onu kimin kullanabileceğini seçin.",
  "error.backend.vaultItemSaving": "Kasa öğesi zaten kaydediliyor.",
  "error.backend.authRequestInactive": "Bu güvenli kimlik doğrulama isteği artık geçerli değil.",
  "error.backend.secureAuthUnavailable": "Güvenli kimlik doğrulama kullanılamıyor.",
  "error.backend.browserUrlRequired": "Bir tarayıcı URL'si gerekli.",
  "error.backend.browserUrlTooLong": "Tarayıcı URL'si fazla uzun.",
  "error.backend.browserTabLimit": "Tarayıcıda en fazla {limit} açık sekme olabilir.",
  "error.backend.browserProfileMissing":
    "Bu ajanın tarayıcı profili artık yok. Ajan ayarlarından başka bir profil seçin.",
  "error.backend.browserProfileNotFound": "Bu tarayıcı profili artık yok.",
  "error.backend.browserProfileNameTaken": "Bu adla bir tarayıcı profili zaten var.",
  "error.backend.browserSessionInUse": "Bir sekme bu tarayıcı oturumunu hâlâ kullanıyor. Yeniden deneyin.",
  "error.backend.browserProfileLimit": "En fazla {limit} tarayıcı profiliniz olabilir.",
  "error.backend.browserProxyNotFound": "Bu proxy artık yok.",
  "error.backend.browserProxyAddressInvalid":
    "socks5://host:1080 veya http://user:password@host:3128 gibi bir proxy adresi yazın.",
  "error.backend.browserProxyLimit": "En fazla {limit} proxy'niz olabilir.",
  "error.backend.browserProxyTaken": "Bu adrese sahip bir proxy zaten var.",
  "error.backend.browserProxyChanged": "Bu proxy siz açtıktan sonra değişti. Yeniden kontrol edip tekrar deneyin.",
  "error.backend.browserProxyUnreachable": "{name} proxy'si yanıt vermiyor, bu yüzden sayfa açılmadı.",
  "error.backend.browserProxySignInRefused": "{name} proxy'si oturum açmayı reddetti, bu yüzden sayfa açılmadı.",
  "error.backend.browserSystemProxyFailed":
    "OpenBot'u çalıştıran bilgisayarın ayarlarındaki proxy yanıt vermiyor veya bağlantıyı reddetti, bu yüzden sayfa açılmadı. O bilgisayarın proxy ayarlarını kontrol edin.",
  "error.backend.browserSystemProxyOrSiteClosed":
    "Site veya OpenBot'u çalıştıran bilgisayarın ayarlarındaki proxy bağlantıyı yanıt vermeden kapattı, bu yüzden sayfa açılmadı. Hiçbir site açılmıyorsa o bilgisayarın proxy ayarlarını kontrol edin.",
  "error.backend.browserProfileProxyOrSiteClosed":
    "Site veya bu tarayıcı profilinin proxy'si bağlantıyı yanıt vermeden kapattı, bu yüzden sayfa açılmadı. Hiçbir site açılmıyorsa profilin proxy'sini kontrol edin.",
  "error.backend.browserProxyComputerUnreachable":
    "Bu profilin kullandığı bilgisayar yanıt vermiyor, bu yüzden sayfa açılmadı.",
  "error.backend.browserProxyMemberComputerOffline":
    "{name} adlı kişinin bilgisayarı çevrimdışı, bu yüzden sayfa açılmadı. O bilgisayarda OpenBot’u açın. Bir sahip veya yönetici bu tarayıcı profilinin proxy’sini “Otomatik” olarak da değiştirebilir.",
  "error.backend.browserProxyComputerOffline":
    "Bu profilin kullandığı bilgisayar çevrimdışı, bu yüzden sayfa açılmadı. O bilgisayarda OpenBot’u açın. Bir sahip veya yönetici bu tarayıcı profilinin proxy’sini “Otomatik” olarak da değiştirebilir.",
  "error.backend.browserProxyComputerSiteNotFound":
    "Bu profilin kullandığı bilgisayar bu siteyi bulamıyor, bu yüzden sayfa açılmadı. Adresi kontrol edin. Hiçbir site açılmazsa o bilgisayarın internet bağlantısını kontrol edin.",
  "error.backend.browserProxyComputerSiteNoAnswer":
    "Bu site, bu profilin kullandığı bilgisayara yanıt vermiyor, bu yüzden sayfa açılmadı. Daha sonra tekrar deneyin. Hiçbir site açılmazsa o bilgisayarın internet bağlantısını kontrol edin.",
  "error.backend.browserProxyComputerLocalAddress":
    "Bu profilin kullandığı bilgisayar yalnızca herkese açık siteleri açar. Yerel ağdaki adresleri açmaz, bu yüzden sayfa açılmadı.",
  "error.backend.browserCertificateUntrusted":
    "Bu sitenin güvenlik sertifikasına güvenilmiyor, bu yüzden sayfa açılmadı.",
  "error.backend.browserLowMemory":
    "Bu sunucunun belleği az, bu yüzden tarayıcı başka bir sekme açamıyor. Bir sekmeyi kapatın veya diğer ajanların bitmesini bekleyin.",
  "error.backend.browserNoMemory":
    "Bu sunucunun belleği neredeyse doldu, bu nedenle tarayıcı şu anda sekme açamıyor. Diğer ajanların bitmesini bekleyin, sonra tekrar deneyin.",
  "error.backend.browserOpenFailed": "{url} açılamadı. Neden: {reason}",
  "error.backend.popupSecureInput":
    "Güvenli giriş sırasında açılır pencereler engellenir. Güvenli girişi bitirin veya iptal edin, sonra sayfadan tekrar deneyin.",
  "error.backend.popupUnsupportedType":
    "Bu açılır pencere türü desteklenmiyor. Sayfadaki sıradan bir bağlantıyı ya da giriş düğmesini kullanın.",
  "error.backend.popupUnsupportedAddress":
    "Bu açılır pencere desteklenmeyen bir adres kullanıyor. Sayfadaki HTTP veya HTTPS oturum açma seçeneğini kullanın.",
  "error.backend.popupTabLimit":
    "Tarayıcı sekme sınırına ulaşıldı. Bir sekmeyi kapatın, sonra sayfadan tekrar deneyin.",
  "error.backend.popupLoadFailed": "Açılır pencere yüklenemedi. Oturum açmayı özgün sayfadan tekrar deneyin.",
  "error.backend.browserTabNotFound": "Böyle bir tarayıcı sekmesi yok.",
  "error.backend.authActive": "Kimlik doğrulama zaten etkin.",
  "error.backend.authWebPageRequired": "Güvenli kimlik doğrulaması HTTP/HTTPS gerektirir.",
  "error.backend.authDigitsRange": "Kimlik doğrulama kodları 4–12 hane gerektirir.",
  "error.backend.authExpired": "Kimlik doğrulama isteği zaman aşımına uğradı.",
  "error.backend.authDigitsRequired": "İstenen sayıda hane girin.",
  "error.backend.browserViewProtected": "Kimlik doğrulama sürerken tarayıcı görünümü korumada.",
  "error.backend.browserPreviewPageChanged": "Tarayıcı sayfası önizleme sırasında değişti. Tekrar deneyin.",
  "error.backend.browserInputProtected": "Kimlik doğrulama sürerken tarayıcı girdisi korumada.",
  "error.backend.browserClickMoved":
    "Hiçbir şeye tıklanmadı. İşaretçi yaklaştığında sayfa hedefi kaydırdı ve tıklama {element} öğesine gitti. Yeni bir anlık görüntü alın.",
  "error.backend.browserTypingFocusMoved":
    "Sayfa, yazma başlamadan önce odağı hedeften uzaklaştırdı. Hiçbir şey yazılmadı. Yeni bir anlık görüntü alın.",
  "error.backend.browserTypingFocusMovedWhileTyping":
    "Sayfa, metnin tamamı yazılmadan önce odağı başka yere taşıdı. Alanda yalnızca metnin ilk kısmı bulunuyor. Yeni bir anlık görüntü alın ve tekrar yazmadan önce alanı kontrol edin.",
  "error.backend.browserTypingSubmitSkipped":
    "Metin alanda, ancak sayfa odağı başka yere taşıdığı için Enter gönderilmedi. Metni tekrar yazmayın. Yeni bir anlık görüntü alın.",
  "error.backend.mcpServerHttpCredentials":
    "Sunucu {status} yanıtı verdi. API anahtarını veya diğer kimlik bilgilerini kontrol edin.",
  "error.backend.mcpServerHttpUrl":
    "Sunucu {status} yanıtı verdi. URL'yi kontrol edin. Bağlantı yanlış, süresi dolmuş veya silinmiş olabilir.",
  "error.backend.mcpServerTemporaryFailure": "{host} şu anda bir sorun yaşıyor. Birkaç dakika sonra yeniden deneyin.",
  "error.backend.mcpServerBlocksNetwork":
    "{host}, OpenBot'u çalıştıran bilgisayarın ağından gelen bağlantıları engelliyor. Yeniden oturum açmak işe yaramaz. Daha sonra yeniden deneyin veya başka bir ağ kullanın.",
  "error.backend.mcpServerBearerKey":
    "Bu sunucu oturum açma değil, API anahtarı kullanır. Başlıklar altında anahtarı Authorization, değeri ise Bearer, bir boşluk ve API anahtarınız olarak ayarlayın.",
  "error.backend.mcpSignInAppUrl": "Oturum açma uygulaması için geçerli bir sunucu URL'si gerekir.",
  "error.backend.mcpSignInAppClientId": "Oturum açma uygulamasının istemci kimliğini girin.",
  "error.backend.mcpSignInAppIssuerChanged":
    "Bu MCP sunucusunun oturum açma sunucusu değişti, bu yüzden OpenBot oturum açma uygulamasını ona göndermedi. Değişiklik doğruysa oturum açma uygulamasını kaldırıp yeniden ekleyin.",
  "error.backend.mcpSignInAppNoServer":
    "Oturum açma uygulaması eklemeden önce bu MCP sunucusunu URL sunucusu olarak kaydedin.",
  "error.backend.mcpSignInAppUnavailable": "Bu bilgisayar oturum açma uygulaması saklayamaz.",
  "error.backend.taskMoveRefused":
    "Görev olarak yalnızca, doğrudan ve tek başına bu ajana gönderdiğiniz bir mesaj çalışabilir.",
  "error.backend.taskNotFound": "Bu görev kullanılamıyor.",
  "error.backend.taskClosed": "Bu görev kapalı. Mesaj göndermek için yeniden açın.",
  "error.backend.taskStillRunning": "Bu görev hâlâ çalışıyor. Durmasını bekleyin, ardından kapatın.",
  "error.backend.threadNotFound": "Bu mesaj dizisi kullanılamıyor.",
  "error.backend.threadStillRunning": "Bu mesaj dizisi hâlâ çalışıyor. Durdurun, ardından yeniden deneyin.",
  "error.backend.threadArchived": "Bu mesaj dizisi arşivlendi. Mesaj göndermek için geri yükleyin.",
  "error.backend.threadTitleRequired": "Mesaj dizisine kısa bir başlık verin.",
  "error.backend.threadOpenLimitReached":
    "Bu ajanın {count} açık mesaj dizisi var. Bir mesaj dizisini arşivleyin, ardından başka birini başlatın veya geri yükleyin.",
  "error.backend.threadRemoteUnsupported": "Mesaj dizileri yalnızca bu bilgisayardaki ajanlar için kullanılabilir.",
  "error.backend.branchSourceBusy": "Bu sohbeti dallandırmadan önce geçerli turu durdurun.",
  "error.backend.branchMessageNotFound": "Yalnızca ajanın tamamlanmış bir yanıtından dallandırabilirsiniz.",
  "error.backend.branchRemoteUnsupported": "Dallar yalnızca bu bilgisayardaki ajanlar için kullanılabilir.",
  "error.backend.feedbackWithdrawRemoteUnsupported": "Bu raporu kaldırmak için ajandan kaldırmasını isteyin.",
  "error.backend.threadMoveRefused":
    "Yeni bir mesaj dizisinde yalnızca, doğrudan ve tek başına bu ajana gönderdiğiniz bir mesaj çalışabilir.",
  "error.backend.taskTitleRequired": "Göreve kısa bir başlık verin.",
  "error.backend.taskToolInvalid":
    "Göreve en fazla 120 karakterlik bir başlık ve ne yapılacağını anlatan kısa bir talimat verin.",
  "error.backend.taskControlInvalid": "Başlattığınız bir görevin taskId değerini verin. Bir mesajın metni de olmalı.",
  "error.backend.taskOwnChatOnly":
    "Görevi yalnızca kendi sohbetinizden başlatın. Bir kanal, bir mesajlaşma konuşması veya başka bir görev yeni bir görev başlatamaz.",
  "error.backend.taskUnfinishedLimit":
    "Bu ajanın zaten {count} bitmemiş görevi var. Bunlardan biri bittiğinde başka bir görev başlatın.",
  "error.backend.taskOpenLimitReached":
    "Bu ajanın {count} açık görevi var. Bir görevi kapatın, ardından başka bir görev başlatın veya açın.",
  "error.backend.taskRemoteUnsupported": "Görevler yalnızca bu bilgisayardaki ajanlar için kullanılabilir.",
  "error.backend.taskMessageFailed": "OpenBot mesajı göreve gönderemedi. Daha sonra yeniden deneyin.",
  "error.backend.taskStartFailed": "OpenBot görevi başlatamadı. Bunun yerine işi bu turda yapın.",
  "error.backend.uiBlockActionRunning": "OpenBot bunu hâlâ yapıyor. Bitmesini bekle.",
  "error.backend.gmailDraftChanged":
    "Taslak, OpenBot gösterdikten sonra değişti, bu yüzden gönderilmedi. Ajandan yeniden göstermesini iste.",
  "error.backend.gmailSendFailed": "Gmail taslağı göndermedi: {reason}",
  "error.backend.outlookSendFailed": "Outlook taslağı göndermedi: {reason}",
  "error.backend.memorySourceSignedOut":
    "Bu ajan için {name} oturumu açık değil. Kullanıcıdan ayarlarınızda yeniden oturum açmasını isteyin.",
  "error.backend.memorySourceUnavailable":
    "Bu ajan için {name} kullanılamıyor. Kullanıcıdan ayarlarınızda yeniden bağlamasını isteyin.",
  "error.backend.webhookDomainInvalid": "Bir alan adı girin, örneğin hooks.example.com.",
  "error.backend.webhookDomainUnreachable":
    "OpenBot https://{domain} adresine ulaşamadı. DNS kaydını ve TLS sertifikasını denetleyip yeniden deneyin.",
  "error.backend.webhookDomainNotForwarded":
    "{domain}, webhook isteklerini değiştirmeden hooks.openbot.run adresine göndermiyor. Proxy'yi denetleyip yeniden deneyin.",
  "error.backend.dashboardPageChanged": "Pano sayfası değişti. Kontrol edip tekrar deneyin.",
} as const satisfies PartialTranslation<typeof source>;
