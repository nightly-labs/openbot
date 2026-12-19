import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/workflow";

export const messages = {
  "error.workflow.missing": "Bu iş akışı artık yok.",
  "error.workflow.versionMissing": "İş akışının bu sürümü artık yok.",
  "error.workflow.annotation": "Metinler, notlar ve şekiller bağlantı içeremez.",
  "error.workflow.port": "Bir adım bu tür girdiyi alamaz.",
  "error.workflow.unknownValue":
    "Bu OpenBot bir adımın ayarını bilmiyor. OpenBot’u güncelleyin, sonra yeniden deneyin.",
  "error.workflow.branch": "Yalnızca bir koşul evet ve hayır bağlantılarına sahip olabilir.",
  "error.workflow.conditionBranch": "Bir koşuldan çıkan her bağlantı evet veya hayır olmalıdır.",
  "error.workflow.duplicateEdge": "Bu iki adımda bu bağlantı zaten var.",
  "error.workflow.serverTooOld":
    "Bu sunucu iş akışlarını desteklemiyor. OpenBot'u sunucuyu çalıştıran bilgisayarda güncelleyin.",
  "error.workflow.newerSteps":
    "Bu iş akışında daha yeni bir OpenBot sürümünden adımlar var. Değiştirmek için OpenBot'u güncelleyin.",
  "error.workflow.nodeUnsupported": "OpenBot'un bu sürümü görsel, dosya ve mesaj adımlarını henüz çalıştıramaz.",
  "error.workflow.approvalAlone": "Onay adımı tek başına çalışamaz. İş akışını çalıştırın veya bu adımdan başlatın.",
  "error.workflow.interrupted": "Bu adım çalışırken OpenBot durdu. Adımı yeniden çalıştırın.",
  "error.workflow.agentMissing": "Bu adım için bir ajan seçin.",
  "error.workflow.handoffFailed": "OpenBot bu adımı ajanına gönderemedi.",
  "error.workflow.agentStepEnded": "Ajana giden mesaj, ajan yanıt vermeden kaldırıldı.",
  "error.workflow.agentStepStopped": "Ajan bu adımı yanıtlamadan durdu. Adımı yeniden çalıştırın.",
  "error.workflow.conditionUnclear": "Model evet ya da hayır yanıtı vermedi.",
  "error.workflow.answerInvalid": "Yanıt bu adımın istediği alanları içermiyordu: {fields}. Adımı yeniden çalıştırın.",
  "error.workflow.answerSetup":
    "Bu iş akışının yanıt alanlarında burada bir sorun var: {fields}. İş akışını düzeltin, sonra adımı yeniden çalıştırın.",
  "error.workflow.answerSourceEnded":
    "Bu alanların değeri yok, çünkü onları veren adım tamamlanmadı: {fields}. Önce o adımı yeniden çalıştırın.",
  "error.workflow.runInputInvalid":
    "Çalıştırma girdisi tetikleyicinin yanıt alanlarına uymuyor: {fields}. Bu alanlarla bir JSON nesnesi gönderin.",
  "error.workflow.sourceNotDone":
    "Önceki bir adım son çalıştığında başarısız oldu veya durduruldu. Önce o adımı yeniden çalıştırın.",
  "error.workflow.checkInvalid": "Bu adımın denetimi geçerli değil. Düzeltin, sonra adımı yeniden çalıştırın.",
  "error.workflow.modelFailed": "Model yanıt veremedi. Adımı yeniden çalıştırın.",
  "error.workflow.modelTimedOut":
    "Model zamanında yanıt vermedi. Bu adım için daha düşük bir efor veya daha hızlı bir model seçin, sonra adımı yeniden çalıştırın.",
  "error.workflow.modelToolUse":
    "Model bir araç kullanmaya çalıştı, ancak bu adım yalnızca metinle yanıt verebilir. Adımı yeniden çalıştırın veya başka bir model seçin.",
  "error.workflow.modelImageUnsupported":
    "Bu adımın modeli resimleri okuyamaz. Okuyabilen bir model seçin veya resim bağlantısını kaldırın.",
  "error.workflow.modelImageType":
    "Model adımı yalnızca PNG, JPEG, GIF ve WebP resimlerini okuyabilir. Bu türlerden birinde bir resim bağlayın.",
  "error.workflow.modelUnavailable": "Bu adımın modeli kullanılamıyor. Bu adım için başka bir model seçin.",
  "error.workflow.providerBusy": "Sağlayıcı meşgul. Birkaç dakika bekleyin, sonra adımı yeniden çalıştırın.",
  "error.workflow.providerOffline":
    "OpenBot sağlayıcıya ulaşamadı. İnternet bağlantısını kontrol edin, sonra adımı yeniden çalıştırın.",
  "error.workflow.providerBilling":
    "Hesapta kredi yok ya da plan bu modeli içermiyor. Planı kontrol edin ya da başka bir model seçin.",
  "error.workflow.modelRefused": "Sağlayıcı bu hesap için bu modele izin vermiyor. Başka bir model seçin.",
  "error.workflow.modelRefusedReason":
    'Başka bir model seçin. Sağlayıcı bu hesap için bu modele izin vermiyor: "{reason}"',
  "error.workflow.contentBlocked":
    "Sağlayıcı girdiyi engelledi. Girdiyi ya da istemi değiştirin, sonra adımı yeniden çalıştırın.",
  "error.workflow.inputTooLong": "Girdi bu model için çok uzun. Kısaltın ya da başka bir model seçin.",
  "error.workflow.requestRefused": "Sağlayıcı bu adımı kabul etmedi. Başka bir model seçin.",
  "error.workflow.requestRefusedReason": 'Başka bir model seçin. Sağlayıcı bu adımı kabul etmedi: "{reason}"',
  "error.workflow.providerRefused":
    'Başka bir model seçin ya da adımı yeniden çalıştırın. Sağlayıcının yanıtı: "{reason}"',
  "error.workflow.modelBusy": "Başka bir model isteği çalışıyor. Adımı birazdan yeniden çalıştırın.",
  "error.workflow.mediaFailed": "Model görseli veya videoyu oluşturamadı. Adımı yeniden çalıştırın.",
  "error.workflow.mediaNotMade": "Model görseli veya videoyu oluşturmadı. Modelin yanıtı: {answer}",
  "error.workflow.pictureMissing": "Görsel artık sunucuda değil. Yeniden gönderin.",
  "error.workflow.pictureType": "PNG, JPEG veya WebP görseli kullanın.",
  "error.workflow.assetType":
    "PNG, JPEG veya WebP görseli, MP4 veya MOV videosu ya da MP3, M4A, WAV, AAC, OGG veya FLAC ses dosyası kullanın.",
  "error.workflow.mediaInputMissing": "Önceki bir adımın görseli kullanılamıyor. O adımı yeniden çalıştırın.",
  "error.workflow.mediaEmptyRequest":
    "Bir açıklama yazın ya da bir metin veya görsel gelmesi için önceki adımları çalıştırın.",
  "error.workflow.mediaInputNotImage": "Bu adım yalnızca görsel alır, video almaz. Videodan gelen bağlantıyı kaldırın.",
  "error.workflow.mediaInputTooLarge":
    "Bu adım için bir görsel çok büyük. Her biri 7 MB veya daha küçük ve toplamda 14 MB veya daha küçük görseller kullanın.",
  "error.workflow.mediaInputType":
    "Bu model yalnızca PNG, JPEG ve WebP görselleri kabul eder. Bu türlerden birine ait bir görsel bağlayın.",
  "error.workflow.creditMediaPictureRequired":
    "Bu model için bir görsel gerekiyor. Bu adıma bir görsel adımı bağlayın, ardından yeniden çalıştırın.",
  "error.workflow.creditMediaPromptRequired":
    "Bu model için bir açıklama gerekiyor. Bu adıma bir açıklama yazın veya bir metin adımı bağlayın.",
  "error.workflow.mediaInputNotClip":
    "Bu giriş yalnızca video ve ses dosyası alır. Dosyadan gelen bağlantıyı kaldırın.",
  "error.workflow.stepMissing": "Bu adım artık yok.",
  "error.workflow.nodeMissing": "Bu adım iş akışında yok.",
  "error.workflow.runMissing": "Bu çalıştırma artık yok.",
  "error.workflow.queuedMissing": "Bu bekleyen olay artık mevcut değil.",
  "error.workflow.githubItemBusy":
    "Bu issue veya pull request için bir çalıştırma hâlâ açık. Bu olay, o çalıştırma bitince başlar.",
  "error.workflow.notRetryable": "Yalnızca başarısız olan veya durdurulan bir adım yeniden çalışabilir.",
  "error.workflow.noDecision": "Bu adım bir karar beklemiyor.",
  "error.workflow.outputPlaceMissing": "Bu çıktı için bir mesajlaşma yeri seçin.",
  "error.workflow.outputChannelMissing": "Bu çıktı için bir kanal seçin.",
  "error.workflow.outputChannelFailed": "OpenBot sonucu kanalda paylaşamadı. Adımı yeniden çalıştırın.",
  "error.workflow.discordNoMessage":
    "Bu çıktı, çalıştırmayı başlatan Discord mesajı üzerinde çalışır. Çalıştırmayı bir Discord anmasından başlatın veya Kanala gönder'i seçin.",
  "error.workflow.slackNoMessage":
    "Bu çıktı, çalıştırmayı başlatan Slack mesajı üzerinde çalışır. Çalıştırmayı bir Slack anmasından başlatın veya Kanala gönder'i seçin.",
  "error.workflow.telegramNoMessage":
    "Bu çıktı, çalıştırmayı başlatan Telegram mesajı üzerinde çalışır. Çalıştırmayı bir Telegram anmasından başlatın veya Sohbete gönder'i seçin.",
  "error.workflow.emailNoMessage":
    "Bu çıktı, çalıştırmayı başlatan e-postayı yanıtlar. Çalıştırmayı bu posta kutusundaki yeni bir e-postadan başlatın veya Yeni e-posta'yı seçin.",
  "error.workflow.emailNoRecipient": "Alıcı alanına bir adres ekleyin.",
  "error.workflow.emailNoSubject": "E-posta için bir konu ekleyin.",
  "error.workflow.emailMailboxGone": "Bu çıktının posta kutusu kaldırılmış. Yeniden bir posta kutusu seçin.",
  "error.workflow.emailOff":
    "OpenBot şu anda posta kutusuna bağlanamıyor. Posta kutusunu E-posta'da kontrol edin, ardından yeniden deneyin.",
  "error.workflow.emailRefused": "Posta sunucusu e-postayı reddetti. Adresleri ve e-postanın boyutunu kontrol edin.",
  "error.workflow.emailUncertain":
    "E-posta yolda durdu. Gönderilmiş olabilir. Yeniden denemeden önce Gönderilen klasörüne bakın.",
  "error.workflow.emailDisabled":
    "Bu sunucuda e-posta kapalı. Bir sahip veya yönetici bunu sunucu ayarlarından açabilir.",
  "error.workflow.outputConnectionOff":
    "Bu çıktının mesajlaşma bağlantısı kapalı ya da kaldırılmış. Yeniden bir yer seçin.",
  "error.workflow.outputNotRunning": "Mesajlaşma bağlantısı şu anda çalışmıyor. Çalıştığında yeniden deneyin.",
  "error.workflow.outputRefused": "Yer gönderiyi reddetti. OpenBot'un orada gönderi yapabildiğinden emin olun.",
  "error.workflow.outputUncertain":
    "Gönderi yolda durdu. Bir kısmı yerde olabilir. Yeniden denemeden önce kontrol edin.",
  "error.workflow.tooLarge":
    "Bu iş akışı kaydedilemeyecek kadar büyük. Bazı çizimleri veya uzun metinleri kaldırıp yeniden deneyin.",
  "error.workflow.tooLargeToSend":
    "Bu iş akışı başka bir bilgisayara gönderilemeyecek kadar büyük. Sunucuyu çalıştıran bilgisayarda açın.",
  "error.workflow.webhookMissing":
    "Bu adım bir webhook tetikleyicisi değil. İş akışını kaydedin, sonra yeniden deneyin.",
  "error.workflow.githubActionMissing": "Bu çıktının GitHub'da ne yapacağını seçin.",
  "error.workflow.githubRepositoryMissing": "Bu çıktı için bir depo seçin.",
  "error.workflow.githubItemMissing":
    "Bu çıktının bir sorunu veya çekme isteği yok. Çalıştırmayı bir GitHub olayından başlatın ya da numarayı girdisine yazın.",
  "error.workflow.githubPullRequestOnly": "Bu eylem yalnızca çekme isteklerinde çalışır.",
  "error.workflow.githubTextMissing": "Bu çıktının gönderecek metni yok. Metni yazan bir adım bağlayın.",
  "error.workflow.githubEventText":
    "Bu çıktı tetikleyicinin ham olayını gönderemez. Tetikleyici ile bu çıktı arasına bir ajan koyun.",
  "error.workflow.githubChoiceMissing": "Bu çıktı için etiketleri veya kişiyi seçin.",
  "error.workflow.githubChoseNothing": "Model bu depodan hiçbir etiket veya kişi seçmedi.",
  "error.workflow.githubNotConnected": "Bu iş akışını çalıştıran bilgisayarda GitHub'ı bağlayın.",
  "error.workflow.githubNoAccess":
    "OpenBot GitHub Uygulaması bu depoyu veya öğeyi göremiyor. GitHub'ı açın ve uygulamaya erişim verin.",
  "error.workflow.githubNoWrite":
    "OpenBot GitHub Uygulaması bu depoyu değiştiremiyor. GitHub'ı açın ve uygulamaya erişim verin.",
  "error.workflow.githubLocked": "Bu konuşma GitHub'da kilitli.",
  "error.workflow.githubRefused": "GitHub değişikliği reddetti: {detail}",
  "error.workflow.githubUnreachable": "OpenBot GitHub'a ulaşamadı. Adımı yeniden çalıştırın.",
  "error.workflow.githubUncertain":
    "Değişiklik yolda durdu. GitHub'da olabilir. Adımı yeniden çalıştırmadan önce orayı kontrol edin.",
  "error.workflow.githubNoEvent": "GitHub'da bu tetikleyicinin başladığı bir sorun veya çekme isteği yok.",
  "error.workflow.sunraSignIn": "Sunra modellerini kullanmak için Uygulamalar'da Sunra'ya giriş yapın.",
  "error.workflow.sunraNoCredits":
    "Sunra hesabınızda yeterli kredi yok. sunra.ai/pricing adresinden kredi ekleyin, sonra adımı yeniden çalıştırın.",
  "error.workflow.sunraNeedsPlan":
    "Bu Sunra modeli bir Sunra planı gerektirir. sunra.ai/pricing adresinden bir plan seçin veya başka bir model seçin.",
  "error.workflow.sunraTeamInputs":
    "Sunra giriş resimlerini yalnızca kişisel hesapla kullanır. Sunra'da kişisel hesabınızı seçin veya resim bağlantılarını kaldırın.",
  "error.workflow.sunraFailed": "Sunra dosyayı oluşturamadı: {reason}",
  "error.workflow.sunraTimeout":
    "Sunra dosyayı zamanında bitirmedi. Adımı yeniden çalıştırmadan önce sunra.ai üzerindeki OpenBot projesine bakın.",
  "error.workflow.higgsfieldSignIn": "Higgsfield modellerini kullanmak için Uygulamalar'da Higgsfield'a giriş yapın.",
  "error.workflow.higgsfieldNoCredits":
    "Higgsfield hesabınızda yeterli kredi yok. higgsfield.ai/pricing adresinden kredi ekleyin, ardından adımı yeniden çalıştırın.",
  "error.workflow.higgsfieldNeedsPlan":
    "Bu Higgsfield modeli bir Higgsfield planı gerektirir. higgsfield.ai/pricing adresinden bir plan seçin veya başka bir model seçin.",
  "error.workflow.higgsfieldBlocked":
    "İçerik denetimi durdurduğu için Higgsfield dosyayı oluşturmadı. İstemi veya giriş resimlerini değiştirin, ardından adımı yeniden çalıştırın.",
  "error.workflow.higgsfieldFailed": "Higgsfield dosyayı oluşturamadı: {reason}",
  "error.workflow.higgsfieldTimeout":
    "Higgsfield dosyayı zamanında bitirmedi. Adımı yeniden çalıştırmadan önce higgsfield.ai üzerindeki geçmişinize bakın.",
} as const satisfies PartialTranslation<typeof source>;
