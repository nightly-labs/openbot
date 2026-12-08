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
  "error.backend.browserViewRemoteOnly": "Canlı tarayıcı görünümü yalnızca uzak bir ana makine içindir.",
  "error.backend.browserViewUnsupported": "Bu uzak ana makine canlı tarayıcı görünümünü desteklemiyor.",
  "error.backend.browserViewLimit": "Bu ana makinede çok fazla tarayıcı görünümü açık.",
  "error.backend.browserViewEnded": "Bu sayfanın canlı görünümü sona erdi.",
  "error.backend.browserViewFailed": "Bu sayfanın canlı görünümü başarısız oldu.",
  "error.backend.windowTemporarilyUnavailable": "OpenBot penceresi geçici olarak kullanılamıyor.",
  "error.backend.windowUnavailable": "OpenBot penceresi kullanılamıyor.",
  "error.backend.sunshineApiHttp": "Sunshine API HTTP {status} ile başarısız oldu.",
  "error.backend.sunshinePortsUnavailable": "Uzak Masaüstü için boş bir Sunshine bağlantı noktası ailesi ayrılamadı.",
  "error.backend.moonlightPortsUnavailable":
    "Uzak Masaüstü için boş bir Moonlight WebRTC bağlantı noktası aralığı ayrılamadı.",
  "error.backend.iceServerNoPort": "Uzak Masaüstü ICE sunucusu bir bağlantı noktası almadı.",
  "error.backend.remoteDesktopStoppedWhileStarting": "Uzak masaüstü çalışma zamanı başlatılırken durduruldu.",
  "error.backend.sunshineNotStarted": "Sunshine ayrılmış bir bağlantı noktası ailesinde başlamadı.",
  "error.backend.moonlightNoHost": "Moonlight eşleştirilmiş yerel bir ana makineye sahip değil.",
  "error.backend.sunshineNoDesktop": "Sunshine Masaüstü uygulamasını yayımlamadı.",
  "error.backend.sunshineAmbiguousPairing": "Sunshine belirsiz yerel eşleştirme istekleri döndürdü.",
  "error.backend.sunshineNoPairingRequest": "Sunshine beklenen yerel eşleştirme isteğini almadı.",
  "error.backend.moonlightPairingHttp": "Moonlight eşleştirmesi HTTP {status} ile başarısız oldu.",
  "error.backend.moonlightRejectedPairing": "Moonlight Sunshine eşleştirmesini reddetti.",
  "error.backend.moonlightNoPin": "Moonlight bir eşleştirme PIN'i döndürmedi.",
  "error.backend.moonlightPairingIncomplete": "Moonlight eşleştirmesi tamamlanmadı.",
  "error.backend.moonlightWebNotEmbedded": "Moonlight Web gömülü bir OpenBot derlemesi değil.",
  "error.backend.moonlightEmptyResponse": "Moonlight boş bir yanıt döndürdü.",
  "error.backend.remoteDesktopTimeout": "Uzak masaüstü isteği zaman aşımına uğradı.",
  "error.backend.moonlightApiHttp": "Moonlight API HTTP {status} ile başarısız oldu.",
  "error.backend.sunshineExited": "{port} bağlantı noktasındaki HTTPS API'si hazır olmadan önce Sunshine kapandı.",
  "error.backend.sunshineNoAnswer": "Sunshine yanıt vermedi.",
  "error.backend.sunshineTlsUnexpected": "Sunshine beklenmeyen bir TLS sertifikası döndürdü.",
  "error.backend.moonlightWebExited": "{url} hazır olmadan önce Moonlight Web kapandı.",
  "error.backend.moonlightWebNotReady": "Moonlight Web hazır hale gelmedi.",
  "error.backend.channelDeleteUnsupported": "Kanal silme bu sunucu tarafından desteklenmiyor.",
  "error.backend.browserNavigateUnsupported":
    "Bu uzak ana makine mevcut bir sekmede adres çubuğuyla gezinmeyi desteklemiyor.",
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
  "error.backend.sharedDataLocalOnly": "Paylaşılan veriler bu ajanları çalıştıran bilgisayarda yönetilir.",
  "error.backend.browserUrlProtocol": "Yalnızca HTTP(S) tarayıcı URL'lerine izin verilir.",
  "error.backend.sunshineNotReady": "Sunshine hazır hale gelmedi.",
  "error.backend.sunshineNotReadyReason": "Sunshine hazır hale gelmedi. {reason}",
  "error.backend.channelLeadModelUnavailable": "Kanal lideri modeli kullanılamıyor.",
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
  "error.backend.sharedDataUnavailable": "Paylaşılan veriler kullanılamıyor.",
  "error.backend.shuttingDown": "OpenBot kapanıyor.",
  "error.backend.channelUnconfirmedStart":
    "Kanalda onaylanmamış bir görev başlangıcı var. Silmeden önce sonucunu kontrol edin.",
  "error.backend.channelNotFound": "Kanal bulunamadı.",
  "error.backend.channelMemberUnavailable": "Bir kanal üyesi kullanılamıyor.",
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
  "error.backend.channelArchived": "Mesaj göndermeden veya görevleri değiştirmeden önce bu kanalı geri yükleyin.",
  "error.backend.channelArchiveRunning": "Bu kanaldaki devam eden işi durdurun, ardından kanalı silin.",
  "error.backend.channelReferenceUnavailable": "Referans verilen kanal mesajı kullanılamıyor.",
  "error.backend.channelTaskNotFound": "Kanal görevi bulunamadı.",
  "error.backend.channelTaskComplete": "Bu görev zaten tamamlandı.",
  "error.backend.channelTaskNotStopped": "Yalnızca durdurulmuş veya başarısız bir görev iptal edilebilir.",
  "error.backend.channelSelectAgent": "Bir ajan seçin.",
  "error.backend.channelLeadRequired": "Kullanılabilir bir kanal lideri seçin veya bu görevi bir üyeye atayın.",
  "error.backend.channelRoutingTooLong":
    "Bu istek yönlendirme bağlamı sınırını aşıyor. Bir üye seçin veya daha kısa bir istek gönderin.",
  "error.backend.channelTaskMemberRequired": "Bu görev için bir üye seçin.",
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
  "error.backend.channelRequestMemberRequired": "Bu istek için bir üye seçin.",
  "error.backend.channelDeliveryNotCreated": "Kanal teslimatı oluşturulamadı.",
  "error.backend.channelAssignmentStopped": "Bu kanal ataması durduruldu veya değiştirildi.",
  "error.backend.channelAssigneeUnavailable": "Atanan ajan kullanılamıyor.",
  "error.backend.channelAssigneeRemoved": "Atanan üye kaldırıldı.",
  "error.backend.channelAssigneeReassign": "Atanan üye kullanılamıyor. Bu görevi yeniden atayın.",
  "error.backend.channelAssignmentChanged": "Bu kanal ataması değişti.",
  "error.backend.channelMemberRequired": "Bu kanalın kullanılabilir bir üyesini seçin.",
  "error.backend.memoryEssentialBudget":
    "Temel bellekler istem sınırını aşıyor. Bir girdiyi gerektiğinde aranacak şekilde ayarlayın, ardından tekrar deneyin.",
  "error.backend.memorySelectionConflict": "Bellek değişti. Yeniden yükleyin ve tekrar deneyin.",
  "error.backend.memorySelectionUserControlled":
    "Bu bellek seçimini kullanıcı yönetiyor. Kullanıcının seçimini koruyun.",
  "error.backend.memorySearchQuery": "En fazla 256 karakterden oluşan bir veya daha fazla arama sözcüğü girin.",
  "error.backend.memoryOperationFailed": "Bellek işlemi başarısız oldu. Tekrar deneyin.",
  "error.backend.memoryGone": "Bu bellek artık mevcut değil.",
  "error.backend.routineGone": "Bu rutin artık mevcut değil.",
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
  "error.backend.channelMemoryLimit": "Bir kanal en fazla {limit} belleğe sahip olabilir.",
  "error.backend.channelRoutineLimit": "Bir kanal en fazla {limit} rutine sahip olabilir.",
  "error.backend.agentRoutineLimit": "Bir ajan en fazla {limit} rutine sahip olabilir.",
  "error.backend.agentMemoryLimit": "Bir ajan en fazla {limit} belleğe sahip olabilir.",
  "error.backend.agentMemoryLimitReached":
    "{limit} bellekten {saved} tanesi kayıtlı. Yer açmak için ilgili iki belleğin birleşik metniyle bir belleği memoryId ile güncelleyin ve diğerini silin ya da artık doğru olmayan bir belleği silin. Sonra tekrar deneyin.",
  "error.backend.agentMemoryLimitExceeded":
    "{saved} belleğiniz var ve sınır {limit}. Kullanıcı sınırı kayıtlı bellek sayısının altına ayarladı. Yer açmak için bellek silmeyin. Kullanıcıya bu belleğin kaydedilmediğini söyleyin.",
  "error.backend.channelHistoryArriving": "Paylaşılan bir mesaj hâlâ geliyor. Tamamlandığında devam edin.",
  "error.backend.channelHistoryLeadRequired": "Paylaşılan geçmişi hazırlamak için bir kanal lideri seçin.",
  "error.backend.channelHistoryInvalid": "Geçmiş özeti geçersiz. Tekrar denemek için devam edin.",
  "error.backend.channelContextTooLong":
    "Bu atama paylaşılan bağlam sınırını aşıyor. Daha kısa bir istek gönderin veya yeniden atayın.",
  "error.backend.draftAttachmentLimit": "En fazla {limit} taslak ek tutun.",
  "error.backend.recipientRequired": "En az bir alıcı gereklidir.",
  "error.backend.recipientLimit": "Bir mesaj en fazla {limit} alıcıya sahip olabilir.",
  "error.backend.attachmentDraftGone": "Eklenen bir dosya artık kullanılamıyor. Dosyayı kaldırıp yeniden ekleyin.",
  "error.backend.attachmentInQueueEdit": "Bir ek bir kuyruk düzenlemesine ait.",
  "error.backend.messageEmpty": "Mesaj boş olamaz.",
  "error.backend.attachLimit": "En fazla {limit} dosya ekleyin.",
  "error.backend.queuedMessageNotFound": "Kuyruğa alınmış mesaj bulunamadı.",
  "error.backend.cancelQueuedOnly": "Yalnızca kuyruğa alınmış mesajlar iptal edilebilir.",
  "error.backend.messageBeingEdited": "Bu mesaj düzenleniyor. Önce düzenlemeyi kaydedin veya iptal edin.",
  "error.backend.queuedMessageUnavailable": "Kuyruktaki bu mesaj artık mevcut değil.",
  "error.backend.editedOnOtherDevice": "Bu mesaj başka bir cihazda düzenleniyor.",
  "error.backend.editUnavailable": "Bu düzenleme artık mevcut değil.",
  "error.backend.attachmentInOtherEdit": "Bir ek başka bir düzenlemeye ait.",
  "error.backend.messageBeingSaved": "Bu mesaj kaydediliyor. Tamamlandıktan sonra tekrar deneyin.",
  "error.backend.editQueuedOnly": "Yalnızca kuyruğa alınmış mesajlar düzenlenebilir.",
  "error.backend.attachmentNotInMessage": "Bir ek kuyruğa alınmış mesaja ait değil.",
  "error.backend.queueOrderStale": "Kuyruk sırası güncel değil. Kuyruğu yenileyip tekrar deneyin.",
  "error.backend.fileGone": "Dosya mevcut değil veya zaten silinmiş.",
  "error.backend.managedAttachmentChanged": "Yönetilen ek eksik veya değişti: {name}",
  "error.backend.mailboxStateCorrupt":
    "Posta kutusu durumu bozuk veya daha yeni bir OpenBot sürümünden; üzerine yazılması reddedildi.",
  "error.backend.recipientDeleting": "Alıcı siliniyor. Silme işlemi tamamlandıktan sonra tekrar deneyin.",
  "error.backend.recipientHidden": "Bu ajan gizli. Mesaj göndermek için onu geri yükleyin.",
  "error.backend.agentIdUnknown":
    "{id} kimliğine sahip bir ajan yok. Kimlikleri openbot.list_agents ile alın ve tekrar deneyin.",
  "error.backend.agentIdNear":
    "{id} kimliğine sahip bir ajan yok. {name} ajanının kimliği {nearId} ve neredeyse aynı. Bu ajanı kastediyorsanız onun kimliğiyle tekrar deneyin.",
  "error.backend.replyReferenceUnknown":
    "replyToMessageId {id} hiçbir mesaja karşılık gelmiyor. Yanıtladığınız mesajın Mesaj Kimliğini kullanın veya replyToMessageId alanını eklemeyin.",
  "error.backend.replyReferenceRequests": "Bu turda bu alıcılardan gelen mesajlar: {ids}.",
  "error.backend.attachBetween": "1 ila {limit} dosya ekleyin.",
  "error.backend.attachmentNotFile": "Ek bir dosya değil: {path}",
  "error.backend.generatedImageTooLarge": "Oluşturulan görsel 100 MB sınırını aşıyor.",
  "error.backend.generatedVideoTooLarge": "Oluşturulan video 100 MB sınırını aşıyor.",
  "error.backend.videoGenerationFailed": "Video oluşturulamadı.",
  "error.backend.videoGenerationNoVideo": "Video oluşturma bir video döndürmedi.",
  "error.backend.videoGenerationInterrupted": "Video oluşturma kesintiye uğradı.",
  "error.backend.grokVideoNoQuota": "Grok hesabınız video oluşturamıyor. Bunun yerine videoyu kredilerle oluşturun.",
  "error.backend.attachmentNotRegularFile": "Yalnızca normal dosyalar eklenebilir: {name}",
  "error.backend.attachmentCopyFailed": "OpenBot {name} öğesini kopyalayamadı.",
  "error.backend.routineNameRequired": "Bir rutin adı gereklidir.",
  "error.backend.routineNameTooLong": "Rutin adı çok uzun.",
  "error.backend.routineInstructionRequired": "Bir rutin talimatı gereklidir.",
  "error.backend.routineInstructionTooLong": "Rutin talimatı çok uzun.",
  "error.backend.routineScheduleInvalid": "Rutin zamanlaması geçersiz.",
  "error.backend.routineIntervalTooShort":
    "Rutin aralıkları en az {minutes} dakika olmalıdır. {minutes} dakika veya daha fazlasını ya da günlük, haftalık veya cron zamanlamasını kullanın.",
  "error.backend.routineIntervalTooShortFixed":
    "Rutin aralıkları en az {minutes} dakika olmalıdır. {minutes} dakika veya daha fazlasını ya da sabit bir zamanı kullanın.",
  "error.backend.routineCronTooOften": "Özel zamanlamalar her {minutes} dakikadan daha sık çalışmamalıdır.",
  "error.backend.routineAnchorInvalid": "Rutin aralık çıpası geçersiz.",
  "error.backend.routineNoOccurrence": "Bu zamanlamaya göre önümüzdeki beş yıl içinde hiç çalıştırma yok.",
  "error.backend.routineOncePassed": "Bu tek seferlik rutinin zamanı geçti. Daha sonraki bir tarih veya saat seçin.",
  "error.backend.routineTimezoneInvalid": "Rutin saat dilimi geçersiz.",
  "error.backend.routineCronFields": "Özel zamanlamalar beş cron alanı kullanmalıdır.",
  "error.backend.routineCronValueInvalid": "Cron {field} değeri geçersiz.",
  "error.backend.routineCronFieldEmpty": "Cron {field} alanı boş.",
  "error.backend.routineDeletionBusy": "Bu ajan için başka bir rutin silme işlemi zaten devam ediyor.",
  "error.backend.routineWaitForAgent": "Bir rutini çalıştırmadan önce ajan işleminin bitmesini bekleyin.",
  "error.backend.routineRunStarting": "Bu rutin çalıştırması hâlâ başlıyor. Tur başladıktan sonra tekrar deneyin.",
  "error.backend.routineRunNoSession":
    "OpenBot sağlayıcı oturumu kullanılamadığı için etkin rutin çalıştırmasını kesemiyor.",
  "error.backend.interruptSelf": "Bir ajan kendi kendini kesintiye uğratamaz.",
  "error.backend.interruptOtherWork":
    "Bu ajan mesajınızın başlatmadığı bir görev üzerinde çalışıyor. Yalnızca kullanıcı veya o görevin göndereni görevi durdurabilir.",
  "error.backend.interruptSharedWork":
    "Bu ajanın turu mesajınız ve ayrıca kullanıcıdan ya da başka bir ajandan gelen bir mesaj üzerinde çalışıyor. Onu yalnızca kullanıcı, o ajanın sohbetindeki Ajanı durdur ile durdurabilir.",
  "error.backend.interruptStarting": "Bu ajan hâlâ bir tur başlatıyor. Tur başladıktan sonra tekrar deneyin.",
  "error.backend.interruptNoSession": "OpenBot sağlayıcı oturumu kullanılamadığı için bu ajanı kesintiye uğratamıyor.",
  "error.backend.memoryTextRequired": "Bellek metni gereklidir.",
  "error.backend.memoryTextTooLong": "Bellek metni çok uzun.",
  "error.backend.mcpServerGone": "Bu MCP sunucusu artık mevcut değil.",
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
  "error.backend.mcpServerLimit": "OpenBot en fazla {limit} MCP sunucusu tutar.",
  "error.backend.mcpServerNameTaken": "{name} adında bir MCP sunucusu zaten mevcut.",
  "error.backend.mcpServerInvalid": "OpenBot bu MCP sunucusu yapılandırmasını kaydedemiyor.",
  "error.backend.mcpHeaderNameInvalid":
    "Başlık adları boşluk veya : ( ) / gibi simgeler içeremez. Authorization gibi bir ad kullanın ve anahtarı ya da belirteci Değer alanına girin.",
  "error.backend.mcpServerNoAnswer": "Sunucu {seconds} saniye içinde yanıt vermedi.",
  "error.backend.mcpSignInNotAccepted": "Sunucu bu oturum açmayı kabul etmedi.",
  "error.backend.mcpSignInGrantRefused":
    "Sunucu oturum açmayı kabul etmedi. Yeniden oturum açın. Sorun devam ederse hesabınızın bu uygulamayla aynı sitede veya bölgede olduğundan emin olun.",
  "error.backend.mcpSignInAccountRefused":
    "Sunucu, oturum açtığınız hesabı reddetti. Bu hesabın hizmeti kullanabildiğini kontrol edin. Başka bir hesap kullanmak için oturumu kapatıp yeniden açın.",
  "error.backend.mcpSignInClientRefused":
    "Oturum açma sunucusu, oturum açma tamamlanırken OpenBot'u kabul etmedi. Yeniden oturum açın: OpenBot sunucuya yeniden kaydolur.",
  "error.backend.googleSignInNeedsAccount":
    "Önce OpenBot hesabınıza oturum açın. OpenBot, Google oturum açmayı tamamlamak için buna ihtiyaç duyar.",
  "error.backend.googleSignInUnavailable": "OpenBot, Google oturum açmayı tamamlayamadı. Daha sonra yeniden deneyin.",
  "error.backend.mcpSignInAppRefused":
    "Oturum açma sunucusu bu sunucunun oturum açma uygulamasını kabul etmedi. Oturum açma uygulamasının istemci kimliğini ve istemci gizli anahtarını kontrol edip yeniden oturum açın.",
  "error.backend.mcpSignInAppSecretMissing":
    "Oturum açma sunucusu bir istemci gizli anahtarı istiyor. Bu sunucunun oturum açma uygulamasına istemci gizli anahtarını girip yeniden oturum açın.",
  "error.backend.mcpCommandNotFound": "Komut bulunamadı: {command}",
  "error.backend.mcpProviderLimit":
    "Bu ajan yalnızca sınırlı sayıda MCP sunucusu kullanabilir. Bu sunucuyu kullanmak için ajanın ihtiyaç duymadığı bir MCP sunucusunu kapatın.",
  "error.backend.mcpRegistrationRefused":
    "Oturum açma sunucusu OpenBot'u henüz bir uygulama olarak kabul etmiyor. Hesabınız bunun nedeni değildir. Yerel bir MCP sunucusu gibi bağlanmanın başka bir yolunu kullanın.",
  "error.backend.mcpRegistrationUnavailable":
    "Oturum açma sunucusu OpenBot'u uygulama olarak kaydedemiyor. Hesabınız bunun nedeni değildir. Bağlanmak için bu sunucuyu Pazaryeri, Uygulamalar bölümünde kaydedin, ardından ona bir oturum açma uygulaması ekleyin.",
  "error.backend.mcpSignInAppNeeded":
    "Oturum açma sunucusu OpenBot'u uygulama olarak kaydedemiyor. Hesabınız bunun nedeni değildir. Bağlanmak için bu sunucuyu Pazaryeri, Uygulamalar bölümünde açın, Bağlantıyı test et'e tıklayın, ardından bir oturum açma uygulaması ekleyin.",
  "error.backend.mcpSignInAbandonedGeneric": "Oturum açma yarıda bırakıldı.",
  "error.backend.mcpSignInForgotten": "MCP oturum açma işlemi çalışırken unutuldu.",
  "error.backend.mcpSignInAbandoned": "MCP oturum açma işlemi yarıda bırakıldı.",
  "error.backend.mcpSignInNoBrowser": "Bu MCP oturum açma işlemi bir tarayıcı açamaz.",
  "error.backend.mcpSignInNotWebPage": "Oturum açma adresi bir web sayfası değil.",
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
    "OpenBot bu sunucunun oturum açma bilgilerini okuyamadı. Sunucu adresini denetleyin ve yeniden deneyin.",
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
  "error.backend.oauthNotHttps": "OAuth uç noktası {origin} https değil, bu nedenle kimlik bilgileri gönderilmedi.",
  "error.backend.oauthTooManyRedirects": "OAuth uç noktası çok fazla yönlendirme yaptı.",
  "error.backend.oauthRedirectOrigin":
    "OAuth uç noktası {origin} adresine yönlendirme yaptı, bu nedenle kimlik bilgileri iletilmedi.",
  "error.backend.oauthTimedOut": "OAuth uç noktası {origin} zamanında yanıt vermedi.",
  "error.backend.oauthResponseTooLarge": "OAuth uç noktası {origin} çok büyük bir yanıt gönderdi.",
  "error.backend.oauthResponseUnreadable": "OAuth uç noktası {origin} yanıtı okunamadı.",
  "error.backend.mcpOAuthPrivateEndpoint":
    "OAuth uç noktası {origin} özel bir ağda, ancak MCP sunucusu herkese açık; bu nedenle kimlik bilgileri gönderilmedi.",
  "error.backend.sidebarSectionLimit": "Bir sunucu en fazla {limit} kenar çubuğu bölümüne sahip olabilir.",
  "error.backend.sectionNameRequired": "Bölüm adı gereklidir.",
  "error.backend.sectionNameTooLong": "Bölüm adı çok uzun.",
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
  "error.backend.dashboardCardSize": "Kart bu boyutta olamaz.",
  "error.backend.dashboardChart": "Karttaki grafik geçerli değil.",
  "error.backend.dashboardContent": "Kartın başlığı veya içeriği boş ya da çok uzun.",
  "error.backend.dashboardRefresh":
    "Otomatik güncelleme için bir komut ve 10 saniye ile 1 gün arasında bir aralık gerekir.",
  "error.backend.workflowFolderLimit": "Bir sunucuda en fazla {limit} iş akışı klasörü olabilir.",
  "error.backend.workflowFolderPlacementLimit": "Klasörlerde çok fazla iş akışı var.",
  "error.backend.sectionNameDuplicate": "Bölüm adları benzersiz olmalıdır.",
  "error.backend.directMessageRequired": "Önce bir mesaj yazın.",
  "error.backend.directMessageTooLong": "Doğrudan mesaj en fazla {limit} karakter içerebilir.",
  "error.backend.directMessageSelf": "Kendinize doğrudan mesaj gönderemezsiniz.",
  "error.backend.readBoundaryUnavailable": "Okuma sınırı artık mevcut değil.",
  "error.backend.sharedFileOutside": "Paylaşılan dosya paylaşılan dizinin içinde olmalıdır.",
  "error.backend.sharedPathIsFolder": "Paylaşılan yol bir dosya değil, bir klasör.",
  "error.backend.pathIsFolder":
    "Bu bağlantı bir dosyayı değil, bir klasörü gösteriyor. Ajandan klasördeki bir dosyanın bağlantısını isteyin.",
  "error.backend.sharedPathNotFile": "Paylaşılan yol bir dosya değil.",
  "error.backend.workspaceFileOutside": "Çalışma alanı dosyası ajan çalışma alanının içinde olmalıdır.",
  "error.backend.workspacePathNotFile": "Çalışma alanı yolu bir dosya değil.",
  "error.backend.workspacePathNotDirectory": "Çalışma alanı yolu bir klasör değil.",
  "error.backend.workspacePathMissing": "{root} ajan çalışma alanında {path} konumunda hiçbir şey yok.",
  "error.backend.workspacePathMissingForMember": "Ajan çalışma alanında {path} konumunda hiçbir şey yok.",
  "error.backend.useChannelTaskControls": "Bu atama için kanal görevi kontrollerini kullanın.",
  "error.backend.editFinished": "Bu düzenleme zaten tamamlandı.",
  "error.backend.editCancelled": "Bu düzenleme iptal edildi, bu nedenle mesaj orijinal metnini korur.",
  "error.backend.editSaved": "Bu düzenleme zaten kaydedildi.",
  "error.backend.editSavedDifferent": "Bu düzenleme zaten farklı içerikle kaydedildi. Değişiklikleriniz kaydedilmedi.",
  "error.backend.useChannelTaskControlsWork": "Kanal çalışması için kanal görevi kontrollerini kullanın.",
  "error.backend.steerTurnChanged": "Bu mesaj yönlendirilmeden önce etkin tur değişti.",
  "error.backend.steerUnsupported": "Bu sağlayıcı çalışan bir turu yönlendiremez. Mesajınız kuyrukta kalır.",
  "error.backend.steerRoutineRun": "Şu anda bir rutin çalışıyor. Mesajınız kuyrukta kalır ve rutinden sonra başlar.",
  "error.backend.steerQueuedOnly": "Yalnızca kuyruğa alınmış mesajlar yönlendirilebilir.",
  "error.backend.promptInactive": "Bu istem artık etkin değil.",
  "error.backend.promptAnswerMismatch": "Bir istem yanıtı etkin bir soruyla eşleşmiyor.",
  "error.backend.uiBlockAnswerInvalid": "Bu yanıt ajanın bloğuna uymuyor.",
  "error.backend.uiBlockActionNotAllowed": "Bu eylemi yalnızca sunucu sahibi veya bir yönetici seçebilir.",
  "error.backend.approvalInactive": "Bu onay artık etkin değil.",
  "error.backend.approvalOwnerOnly": "Bu eylemi yalnızca sunucu sahibi onaylayabilir.",
  "error.backend.feedbackNeedsPhone":
    "Bu raporu yalnızca OpenBot telefon uygulaması gönderebilir, çünkü telefonun sürümünü ve destek günlüğünü ekler. Bu sohbeti telefonda açın. Bu mesajı orada görürseniz telefon uygulamasını güncelleyin.",
  "error.backend.takeoverInactive": "Bu tarayıcı devralması artık etkin değil.",
  "error.backend.authSubmitting": "Kimlik doğrulama gönderimi zaten devam ediyor.",
  "error.backend.apiKeyListFailed": "OpenBot kayıtlı API anahtarlarını okuyamadı.",
  "error.backend.apiKeySaveFailed": "OpenBot API anahtarını kaydedemedi. Yeniden deneyin.",
  "error.backend.apiKeySaving": "API anahtarı zaten kaydediliyor.",
  "error.backend.apiKeyAnswerUnreadable":
    "OpenBot API anahtarını okuyamadı. En fazla 8.000 karakterlik bir anahtar girin ve onu kimin kullanabileceğini seçin.",
  "error.backend.vaultItemSaving": "Kasa öğesi zaten kaydediliyor.",
  "error.backend.authRequestInactive": "Bu güvenli kimlik doğrulama isteği artık etkin değil.",
  "error.backend.secureAuthUnavailable": "Güvenli kimlik doğrulaması kullanılamıyor.",
  "error.backend.browserUrlRequired": "Bir tarayıcı URL'si gereklidir.",
  "error.backend.browserUrlTooLong": "Tarayıcı URL'si çok uzun.",
  "error.backend.browserTabLimit": "Tarayıcıda en fazla {limit} açık sekme bulunabilir.",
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
    "Bu sunucunun belleği azaldı, bu nedenle tarayıcı başka bir sekme açamıyor. Bir sekmeyi kapatın veya diğer ajanların bitmesini bekleyin.",
  "error.backend.browserNoMemory":
    "Bu sunucunun belleği neredeyse doldu, bu nedenle tarayıcı şu anda sekme açamıyor. Diğer ajanların bitmesini bekleyin, sonra tekrar deneyin.",
  "error.backend.browserOpenFailed": "{url} açılamadı: {reason}",
  "error.backend.popupSecureInput":
    "Güvenli giriş sırasında açılır pencereler engellenir. Güvenli girişi tamamlayın veya iptal edin, ardından sayfadan tekrar deneyin.",
  "error.backend.popupUnsupportedType":
    "Bu açılır pencere türü desteklenmiyor. Sayfadaki normal bir bağlantıyı veya oturum açma düğmesini kullanın.",
  "error.backend.popupUnsupportedAddress":
    "Bu açılır pencere desteklenmeyen bir adres kullanıyor. Sayfadaki bir HTTP veya HTTPS oturum açma seçeneğini kullanın.",
  "error.backend.popupTabLimit":
    "Tarayıcı sekme sınırına ulaşıldı. Bir sekmeyi kapatın, ardından sayfadan tekrar deneyin.",
  "error.backend.popupLoadFailed": "Açılır pencere yüklenemedi. Orijinal sayfadan oturum açmayı tekrar deneyin.",
  "error.backend.browserTabNotFound": "Tarayıcı sekmesi bulunamadı.",
  "error.backend.authActive": "Kimlik doğrulaması zaten etkin.",
  "error.backend.authWebPageRequired": "Güvenli kimlik doğrulaması HTTP/HTTPS gerektirir.",
  "error.backend.authDigitsRange": "Kimlik doğrulama kodları 4–12 basamak gerektirir.",
  "error.backend.authExpired": "Kimlik doğrulama isteğinin süresi doldu.",
  "error.backend.authDigitsRequired": "İstenen basamak sayısını girin.",
  "error.backend.browserViewProtected": "Tarayıcı görünümü kimlik doğrulama sırasında korunur.",
  "error.backend.browserPreviewPageChanged": "Önizleme sırasında tarayıcı sayfası değişti. Tekrar deneyin.",
  "error.backend.browserInputProtected": "Tarayıcı girişi kimlik doğrulama sırasında korunur.",
  "error.backend.browserClickMoved":
    "Hiçbir şeye tıklanmadı. İşaretçi yaklaştığında sayfa hedefi kaydırdı ve tıklama {element} öğesine gitti. Yeni bir anlık görüntü alın.",
  "error.backend.browserTypingFocusMoved":
    "Sayfa, yazma başlamadan önce odağı hedeften uzaklaştırdı. Hiçbir şey yazılmadı. Yeni bir anlık görüntü alın.",
  "error.backend.browserTypingFocusMovedWhileTyping":
    "Sayfa, metnin tamamı yazılmadan önce odağı başka yere taşıdı. Alanda yalnızca metnin ilk kısmı bulunuyor. Yeni bir anlık görüntü alın ve tekrar yazmadan önce alanı kontrol edin.",
  "error.backend.browserTypingSubmitSkipped":
    "Metin alanda, ancak sayfa odağı başka yere taşıdığı için Enter gönderilmedi. Metni tekrar yazmayın. Yeni bir anlık görüntü alın.",
  "error.backend.mcpServerHttpCredentials":
    "Sunucu {status} yanıtı verdi. API anahtarını veya diğer kimlik bilgilerini denetleyin.",
  "error.backend.mcpServerHttpUrl":
    "Sunucu {status} yanıtı verdi. URL'yi denetleyin. Bağlantı yanlış, süresi dolmuş veya silinmiş olabilir.",
  "error.backend.mcpServerTemporaryFailure": "{host} şu anda bir sorun yaşıyor. Birkaç dakika sonra yeniden deneyin.",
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
  "error.backend.memorySourceSignedOut":
    "Bu ajan için {name} oturumu açık değil. Kullanıcıdan ayarlarınızda yeniden oturum açmasını isteyin.",
  "error.backend.webhookDomainInvalid": "Bir alan adı girin, örneğin hooks.example.com.",
  "error.backend.webhookDomainUnreachable":
    "OpenBot https://{domain} adresine ulaşamadı. DNS kaydını ve TLS sertifikasını denetleyip yeniden deneyin.",
  "error.backend.webhookDomainNotForwarded":
    "{domain}, webhook isteklerini değiştirmeden hooks.openbot.run adresine göndermiyor. Proxy'yi denetleyip yeniden deneyin.",
} as const satisfies PartialTranslation<typeof source>;
