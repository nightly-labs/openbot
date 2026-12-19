import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/provider";

export const messages = {
  "error.provider.mcpConfig":
    "OpenBot, MCP sunucularını Codex yapılandırmasına kaydedemedi. Codex config.toml dosyanızın geçerli ve yazılabilir olduğunu denetleyin, ardından OpenBot'u yeniden başlatın.",
  "error.provider.computerUseConfig":
    "OpenBot, Bilgisayar Kullanımını Codex yapılandırmasına kaydedemedi. Codex config.toml dosyanızın geçerli ve yazılabilir olduğunu denetleyin, ardından OpenBot'u yeniden başlatın. Onsuz devam etmek için ekip arkadaşı ayarlarından Bilgisayar Kullanımını kapatabilirsiniz.",
  "error.provider.codexUnresponsive": "Codex yanıt vermeyi bıraktı, bu yüzden OpenBot işlemini sonlandırdı.",
  "error.provider.acpUnresponsive": "{provider} zamanında yanıt vermedi, bu yüzden OpenBot işlemini sonlandırdı.",
  "error.provider.acpSignInLost":
    "{provider} oturumunu kaybetti, bu yüzden OpenBot işlemini sonlandırdı. Mesajınızı yeniden gönderin.",
  "error.provider.acpRefusedUntilRestart":
    "{provider} bir mesajı reddetti, bu yüzden OpenBot işlemini sonlandırdı. Mesajınızı yeniden gönderin.",
  "error.provider.acpServerLost": "{provider} bağlantısını kaybetti. Mesajınızı yeniden gönderin.",
  "error.provider.acpServerLostEnded": "{provider} bağlantısını kaybetti, bu yüzden OpenBot işlemini sonlandırdı.",
  "error.provider.acpSettingsTimedOut": "{provider} zamanında yanıt vermedi. Biraz sonra yeniden deneyin.",
  "error.provider.acpPlanUsedUp":
    "{provider}, planınızın kullanım hakkının bittiğini bildiriyor. Başka bir model seçin veya {provider} planınızı yükseltin.",
  "error.provider.acpMcpNotLoaded":
    "{provider}, OpenBot araçlarını yüklemedi; bu yüzden bu ajan onları kullanamıyor ve takım arkadaşlarına ulaşamıyor. Bir {provider} ekip politikası yerel MCP sunucularını engelleyebilir. Ekip yöneticinizden bunlara izin vermesini isteyin, ardından yeniden deneyin.",
  "error.provider.acpToolsNotLoaded":
    "{provider} bu mesajı OpenBot araçları olmadan çalıştırdı; bu yüzden ajan takım arkadaşlarına ulaşamadı, tarayıcıyı kullanamadı ve dosya ekleyemedi. Yeniden deneyin.",
  "error.provider.acpOwnMcpServerFailed":
    "{provider}, {name} MCP sunucusunu başlatamadı, bu yüzden yanıt durdu. Bu sunucu OpenBot'ta değil, kendi {provider} ayarlarınızda. Sunucuyu orada kaldırın veya onarın, ardından yeni bir sohbet başlatın.",
  "error.provider.endpointsReadOnly":
    "Kayıtlı uç noktalar OpenBot'un daha yeni bir sürümüyle yazılmış veya dosya okunamıyor. Değiştirmek için OpenBot'u güncelleyin.",
  "error.provider.endpointNoSecureStorage":
    "Bu bilgisayarda güvenli depolama yok, bu yüzden bir API anahtarı veya üstbilgi kaydedilemez. Onları kaldırın veya kimlik bilgisi gerektirmeyen bir uç nokta kullanın.",
  "error.provider.endpointDuplicate":
    "Bu sağlayıcı kimliğiyle kayıtlı bir uç nokta zaten var. Önce onu kaldırın ya da başka bir kimlik kullanın.",
  "error.provider.endpointNotSaved": "Bu uç nokta kayıtlı değil. Listeyi yenileyin ve yeniden deneyin.",
  "error.provider.endpointKeyForNewAddress":
    "Adres yeni bir ana makine veya bağlantı noktası içeriyor. Kayıtlı olanlar ona gitmesin diye API anahtarını ve üstbilgileri yeniden girin.",
  "error.provider.endpointSecretUnreadable":
    "Bu bilgisayar kayıtlı API anahtarını ve üstbilgileri okuyamıyor. Hiçbiri kaybolmasın diye API anahtarını ve üstbilgileri yeniden girin.",
  "error.provider.discoveryTimeout": "{host} süresi içinde yanıt vermedi.",
  "error.provider.discoveryUnreachable": "OpenBot, {host} ile bağlantı kuramadı.",
  "error.provider.discoveryRedirect": "{host} bir yönlendirme gönderdi. Sunucunun son adresini girin.",
  "error.provider.discoveryRefused": "{host} isteği reddetti. API anahtarını ve üstbilgileri kontrol edin.",
  "error.provider.discoveryHttp": "{host} HTTP {status} koduyla yanıt verdi.",
  "error.provider.discoveryTooLarge": "{host} adresinden gelen model listesi çok büyük.",
  "error.provider.discoveryInvalid": "{host} adresinden OpenAI uyumlu bir model listesi gelmedi.",
  "error.provider.detectionSettingsReadOnly":
    "Algılama ayarları OpenBot'un daha yeni bir sürümüyle yazılmış veya dosya okunamıyor. Değiştirmek için OpenBot'u güncelleyin.",
  "error.provider.detectionEntryInvalid":
    "Bir adres parolasız bir http:// veya https:// URL'si olmalı, bir klasör ise mutlak bir yol olmalı.",
  "error.provider.detectionEntriesTooMany": "Adres ya da klasör sayısı fazla.",
  "error.provider.credentialFileUnreadable": "Sağlayıcının kimlik bilgisi dosyası okunamadı.",
  "error.provider.credentialFileTooLarge": "Sağlayıcının kimlik bilgisi dosyası fazla büyük.",
  "error.provider.environmentNameInvalid":
    "{name} geçerli bir değişken adı değil. Harf, rakam ve _ kullanın ve rakamla başlamayın.",
  "error.provider.environmentNameReserved": "OpenBot bu sağlayıcı için {name} değerini ayarlar. Bu değişkeni kaldırın.",
  "error.provider.environmentNameDuplicate": "{name} listede birden fazla kez var.",
  "error.provider.environmentValueTooLong": "{name} değeri çok uzun.",
  "error.provider.environmentTooMany": "Bir sağlayıcının en fazla {limit} değişkeni olabilir.",
  "error.provider.environmentSecretsTooLarge":
    "Gizli değerler toplamda çok uzun. Daha kısa ya da daha az değer kaydedin.",
  "error.provider.archiveSpecialFile": "Çalışma zamanı arşivinde bir bağlantı ya da özel dosya var.",
  "error.provider.archiveUnsafePath": "Çalışma zamanı arşivi güvensiz bir yol içeriyor.",
  "error.provider.runtimeSpecialFile": "Çalışma zamanında bir bağlantı ya da özel dosya var.",
  "error.provider.codexArchivePath": "Codex arşivinde beklenmeyen bir yol var.",
  "error.provider.codexVersionUnexpected": "Codex çalışma zamanı sürümü beklenenden farklı.",
  "error.provider.claudeArchivePath": "Claude arşivinde beklenmeyen bir yol var.",
  "error.provider.claudePackageMismatch": "Claude paketi, çalışma zamanı kataloğuyla uyuşmuyor.",
  "error.provider.claudeChecksum": "Claude çalışma zamanı sağlama toplamı uyuşmuyor.",
  "error.provider.claudeLicenseChecksum": "Claude lisansı sağlama toplamı uyuşmuyor.",
  "error.provider.opencodeArchivePath": "OpenCode arşivinde beklenmeyen bir yol var.",
  "error.provider.opencodePackageMismatch": "OpenCode paketi, çalışma zamanı kataloğuyla uyuşmuyor.",
  "error.provider.opencodeChecksum": "OpenCode çalışma zamanı sağlama toplamı uyuşmuyor.",
  "error.provider.opencodeLicenseChecksum": "OpenCode lisansı sağlama toplamı uyuşmuyor.",
  "error.provider.grokChecksum": "Grok çalışma zamanı sağlama toplamı uyuşmuyor.",
  "error.provider.grokLicenseChecksum": "Grok lisansı sağlama toplamı uyuşmuyor.",
  "error.provider.grokNoticesChecksum": "Grok bildirimleri sağlama toplamı uyuşmuyor.",
  "error.provider.bunArchivePath": "Bun arşivinde beklenmeyen bir yol var.",
  "error.provider.bunPackageMismatch": "Bun paketi, çalışma zamanı kataloğuyla uyuşmuyor.",
  "error.provider.bunChecksum": "Bun çalışma zamanı sağlama toplamı uyuşmuyor.",
  "error.provider.bunLicenseChecksum": "Bun lisansı sağlama toplamı uyuşmuyor.",
  "error.provider.bunxDamaged": "Bun paket yöneticisinin çalıştırıcısı yok ya da bozuk.",
  "error.provider.releaseSourcesUnreachable":
    "Sağlayıcı sürüm kaynaklarına OpenBot ile ulaşılamadı. Bağlantınızı kontrol edip yeniden deneyin.",
  "error.provider.runtimesUnsupported": "Sağlayıcı çalışma zamanları bu platformda desteklenmiyor.",
  "error.provider.closing": "OpenBot kapatılıyor.",
  "error.provider.removeWhileOn": "İndirmesini kaldırmadan önce sağlayıcıyı kapatın.",
  "error.provider.removeWhileDownloading": "İndirmenin bitmesini bekleyin, sonra kaldırın.",
  "error.provider.removeIncomplete": "Bir program bu CLI'nin dosyalarını kullanıyor. Kapatın ve yeniden deneyin.",
  "error.provider.removeDownloadsFailed": "Şu sağlayıcıların CLI indirmeleri kaldırılamadı: {providers}.",
  "error.provider.cliOverride": "OpenBot içinde güncellemeden önce açık CLI yolu geçersiz kılmasını kaldırın.",
  "error.provider.runtimeUpdateIncomplete": "Çalışma zamanı güncellemesi bitmedi.",
  "error.provider.downloadHttp": "Çalışma zamanı indirmesi HTTP {status} hatasıyla sonuçlandı.",
  "error.provider.downloadNoData": "Çalışma zamanı indirmesinden veri gelmedi.",
  "error.provider.downloadStalled":
    "Bir dakika boyunca veri gelmediği için indirme durdu. İnternet bağlantısını kontrol edin, ardından yeniden deneyin.",
  "error.provider.downloadUnreachable":
    "OpenBot bir çalışma zamanı dosyasını indiremedi. İnternet bağlantısını kontrol edin, ardından yeniden deneyin.",
  "error.provider.downloadSize": "Çalışma zamanı indirmesinin boyutu beklenmedik.",
  "error.provider.downloadIntegrity": "Çalışma zamanı indirmesi bütünlük denetiminden geçemedi.",
  "error.provider.runtimeReplacing": "Çalışma zamanı yüklenemedi, çünkü başka bir örnek onu değiştiriyor.",
  "error.provider.runtimeFilesInUse":
    "Çalışma zamanı yüklenemedi, çünkü başka bir program dosyalarını açık tutuyor. Onu kapatıp tekrar deneyin.",
  "error.provider.runtimeInstallFailed":
    "İndirme tamamlandı, ancak OpenBot dosyaları yükleyemedi. Virüsten koruma yazılımı veya başka bir program onları engelliyor olabilir. Tekrar deneyin.",
  "error.provider.runtimeSetupFailed": "OpenBot kurulumu tamamlayamadı. Tekrar deneyin.",
  "error.provider.metadataHttp": "Çalışma zamanı meta verilerinin indirilmesi HTTP {status} ile başarısız oldu.",
  "error.provider.metadataIntegrity": "Çalışma zamanı meta verileri bütünlük denetiminden geçemedi.",
  "error.provider.diskSpace": "Bu sağlayıcıya yetecek kadar boş disk alanı yok.",
  "error.provider.unexpectedVersion": "Sağlayıcı çalışma zamanı beklenmedik bir sürüm bildirdi.",
  "error.provider.metadataNoData": "Çalışma zamanı meta verilerinin indirilmesi veri döndürmedi.",
  "error.provider.metadataTooLarge": "Çalışma zamanı meta verileri fazla büyük.",
  "error.provider.requestFailed": "OpenBot {url} adresini indiremedi. {reason}",
  "error.provider.installRecordMismatch": "Çalışma zamanı yükleme kaydı eşleşmiyor.",
  "error.provider.runtimeChecksum": "Sağlayıcı çalışma zamanı sağlama toplamı uyuşmuyor.",
  "error.provider.codexReleaseShape": "Codex sürümünün biçimi beklenmedik.",
  "error.provider.codexReleaseNoDownload": "Codex sürümünün bu bilgisayar için doğrulanabilir bir indirmesi yok.",
  "error.provider.claudeReleaseShape": "Claude sürümünün biçimi beklenmedik.",
  "error.provider.grokReleaseVersion": "Grok sürümünün sürüm numarası beklenmedik.",
  "error.provider.blockedListShape": "Engellenen sürüm listesinin biçimi beklenmedik.",
  "error.provider.releaseNoDownload": "{name} sürümünün doğrulanabilir bir indirmesi yok.",
  "error.provider.releaseSizeUnknown": "Sürüm indirmesinin boyutu bilinmiyor.",
  "error.provider.releaseMetadataNotObject": "Sürüm meta verileri JSON nesnesi biçiminde değil.",
  "error.provider.releaseCheckHttp": "Sürüm denetimi HTTP {status} ile başarısız oldu.",
  "error.provider.releaseMetadataTooLarge": "Sürüm meta verileri fazla büyük.",
  "error.provider.idInvalid": "Sağlayıcı kimliği küçük harf, rakam, `-` veya `_` olmalı.",
  "error.provider.baseUrlInvalid": "Temel URL, geçerli bir URL değil.",
  "error.provider.baseUrlProtocol": "Temel URL http:// veya https:// ile başlamalı.",
  "error.provider.baseUrlCredentials":
    "Temel URL kullanıcı adı veya parola içermemeli. Kimlik bilgisini bir üstbilgiye koyun.",
  "error.provider.modelsRequired": "En az bir model gerekli.",
  "error.provider.modelsTooMany": "Model sayısı fazla.",
  "error.provider.modelIdCharacter": "Bir model kimliğinde kullanılamayan bir karakter var.",
  "error.provider.modelIdDuplicate": "İki modelin kimliği aynı.",
  "error.provider.contextWindowInvalid":
    "Bir modelin bağlam penceresi {min} ile {max} arasında tam sayı bir token sayısı olmalıdır.",
  "error.provider.maxOutputInvalid":
    "Bir modelin en fazla çıktısı {min} ile {max} arasında tam sayı bir token sayısı olmalıdır.",
  "error.provider.maxOutputAboveWindow": "Bir modelin en fazla çıktısı, bağlam penceresinden küçük olmalı.",
  "error.provider.reasoningEffortsInvalid": "Bir modelin efor düzeyleri geçerli değil.",
  "error.provider.inputsInvalid": "Bir modelin girdi türleri geçerli değil.",
  "error.provider.headersTooMany": "Başlık sayısı fazla.",
  "error.provider.headerNameCharacter": "Bir üstbilgi adında HTTP'nin izin vermediği bir karakter var.",
  "error.provider.headerNameTooLong": "Bir başlığın adı fazla uzun.",
  "error.provider.headerNameDuplicate": "İki üstbilginin adı aynı.",
  "error.provider.headerValueInvalid": "Bir başlığın değeri yok ya da fazla uzun.",
  "error.provider.headerValueMissing": "{name} başlığı için bir değer girin.",
  "error.provider.apiKeyTooLong": "API anahtarı fazla uzun.",
  "error.provider.localOnly": "Sağlayıcıları yalnızca ajanları çalıştıran bilgisayardan değiştirebilirsiniz.",
  "error.provider.keyRequired": "Bir sağlayıcı anahtarı gerekli.",
  "error.provider.keyTooLong": "Sağlayıcı anahtarı fazla uzun.",
  "error.provider.keyInvalidCharacters":
    "Sağlayıcı anahtarı, bir anahtarda bulunamayacak bir boşluk veya karakter içeriyor.",
  "error.provider.noModel": "Seçtiğiniz sağlayıcının erişilebilir bir modeli yok.",
  "error.provider.noModelNamed": "{provider} sağlayıcısında erişilebilir model yok.",
  "error.provider.acpModelsNotLoaded": "{provider} modellerini yükleyemedi. Mesajınızı yeniden gönderin.",
  "error.provider.acpNoModels": "ACP CLI hiçbir ACP modeli duyurmadı. OpenBot yedek bir model tahmin etmez.",
  "error.provider.endpointRemoveBusy": "Bu uç noktayı kaldırmak için önce etkin turun ve kuyruğun bitmesini bekleyin.",
  "error.provider.codexOutdated": "Codex CLI {version} çok eski. OpenBot 0.156.0 veya daha yenisini gerektirir.",
  "error.provider.codexNotStarted": "Codex CLI bulundu ama başlatılamadı.",
  "error.provider.codexNotStartedHint":
    "Codex CLI bulundu ama başlatılamadı. Yeni bir terminalde `codex --version` çalıştırın.",
  "error.provider.codexManagedNotStarted": "ChatGPT indirildi ancak başlatılamadı. OpenBot içinde yeniden indirin.",
  "error.provider.codexMissing": "ChatGPT indirilmemiş. Devam etmek için OpenBot'ta indirin.",
  "error.provider.claudeOutdated":
    "Claude Code {version} eski kalmış. OpenBot için 2.1.232 ya da daha yeni bir sürüm gerekir.",
  "error.provider.claudeNotStarted": "Claude CLI bulundu ama başlatılamadı.",
  "error.provider.claudeNotStartedHint":
    "Claude CLI bulundu ama başlatılamadı. Yeni bir terminalde `claude --version` çalıştırın.",
  "error.provider.claudeManagedNotStarted": "Claude indirildi ancak başlatılamadı. OpenBot içinde yeniden indirin.",
  "error.provider.claudeMissing": "Claude indirilmemiş. Devam etmek için OpenBot'ta indirin.",
  "error.provider.grokOutdated":
    "Grok CLI {version} eski kalmış. OpenBot için 1.0.5 ya da daha yeni bir sürüm gerekir.",
  "error.provider.grokNotStarted": "Grok CLI bulundu ama başlatılamadı.",
  "error.provider.grokNotStartedHint":
    "Grok CLI bulundu ama başlatılamadı. Yeni bir terminalde `grok --version` çalıştırın.",
  "error.provider.grokMissing": "Grok indirilmemiş. Devam etmek için OpenBot'ta indirin.",
  "error.provider.opencodeNotStarted": "OpenCode başlatılamadı. Bir terminalde `opencode --version` çalıştırın.",
  "error.provider.opencodeMissing": "OpenCode indirilmemiş. Devam etmek için OpenBot'ta indirin.",
  "error.provider.codexVersionUnreadable": "Codex CLI sürümü okunamadı.",
  "error.provider.claudeVersionUnreadable": "Claude CLI sürümü okunamadı.",
  "error.provider.grokVersionUnreadable": "Grok CLI sürümü okunamadı.",
  "error.provider.opencodeVersionUnreadable": "OpenCode CLI sürümü okunamadı.",
  "error.provider.bunVersionUnreadable": "Bun çalışma zamanı sürümü okunamadı.",
  "error.provider.connectBeforeProfile": "Profil oluşturmadan önce seçilen sağlayıcıya bağlanın.",
  "error.provider.cliNotReady": "{provider} CLI hazır değil ya da oturum açılmamış.",
  "error.provider.cliTimedOut":
    "{provider} süresi içinde yanıt vermedi. Bilgisayar yoğun olabilir. OpenBot yeniden deneyecek.",
  "error.provider.cliTimedOutRefresh":
    "{provider} süresi içinde yanıt vermedi. Bilgisayar yoğun olabilir. Yeniden denemek için sağlayıcıları yenileyin.",
  "error.provider.stoppedBeforeStart": "{provider}, bu mesaj başlamadan önce durdu. Mesajı yeniden gönderin.",
  "error.provider.sessionStartTimedOut":
    "{provider} yeni bir sohbeti zamanında açamadı, bu yüzden bu mesaj başlamadı. OpenBot'u çalıştıran bilgisayarda Sağlayıcılar sayfasını açın, {provider} öğesini seçin ve Yeniden başlat'a tıklayın. Sonra tekrar deneyin.",
  "error.provider.sessionResumeTimedOut":
    "{provider} bu sohbeti zamanında açamadı, bu yüzden bu mesaj başlamadı. OpenBot'u çalıştıran bilgisayarda Sağlayıcılar sayfasını açın, {provider} öğesini seçin ve Yeniden başlat'a tıklayın. Sonra tekrar deneyin.",
  "error.provider.acpSessionOpenTimedOut":
    "{provider} bu sohbeti zamanında açamadı, bu yüzden bu mesaj başlamadı. Mesajı yeniden gönderin.",
  "error.provider.serviceUnreachable":
    "{provider} hizmetine bağlanamıyor. İnternet bağlantınızı kontrol edin. OpenBot tekrar deneyecek.",
  "error.provider.serviceUnreachableRefresh":
    "{provider} hizmetine bağlanamıyor. İnternet bağlantınızı kontrol edin, ardından sağlayıcıları yenileyin.",
  "error.provider.serviceUnreachableTryAgain":
    "{provider} hizmetine bağlanamıyor. İnternet bağlantınızı kontrol edin, ardından tekrar deneyin.",
  "error.provider.acpStartTimedOut":
    "{provider} {seconds} sn içinde başlatmayı tamamlamadı. Bilgisayar meşgul olabilir.",
  "error.provider.acpModelsTimedOut":
    "{provider} {seconds} sn içinde modellerini listelemedi. Bilgisayar meşgul olabilir.",
  "error.provider.startStopped":
    "{provider} art arda birkaç kez başlamadı, bu yüzden OpenBot denemeyi bıraktı. Tekrar denemek için sağlayıcıları yenileyin.",
  "error.provider.startPaused":
    "{provider} art arda birkaç kez başlamadı. OpenBot bir sonraki mesajda veya rutinde yeniden deneyecek. Şimdi denemek için sağlayıcıları yenileyin.",
  "error.provider.tempDiskSpace":
    "{provider} başlamak için en az 1 GB boş disk alanı gerektirir. Yer açın, ardından sağlayıcıları yenileyin.",
  "error.provider.noCodeSignIn": "{provider} için kodla oturum açılamaz.",
  "error.provider.codeLoginNoLink": "Sağlayıcı giriş bağlantısı göstermedi. Yeniden deneyin.",
  "error.provider.hostSignInEnded": "{provider} oturum açma işlemi tamamlanmadı. Tekrar deneyin.",
  "error.provider.codeLoginNotWaiting": "Kod bekleyen bir oturum açma işlemi yok. Oturum açmayı yeniden başlatın.",
  "error.provider.codeLoginBadCode": "Giriş sayfasında görünen kodu yapıştırın.",
  "error.provider.codeLoginRefused": "Sağlayıcı kodu kabul etmedi. Oturum açmayı yeniden başlatın.",
  "error.provider.codeLoginUnsupported":
    "Bu sunucu yapıştırılan kodla oturum açamıyor. Sunucu bilgisayarında, onun tarayıcısında oturum açın.",
  "error.provider.claudeLoginNotSaved":
    "Claude oturum açma bilgisini Mac'e kaydedemedi. OpenBot'un çalıştığı Mac'i yeniden başlatın, sonra Claude'u tekrar bağlayın.",
  "error.provider.cliBusyRetry": "{provider} CLI bir tur üzerinde çalışıyor. Bitmesini bekleyip tekrar deneyin.",
  "error.provider.cliSigningIn":
    "{provider} CLI oturum açıyor. Oturum açmayı bitirin veya iptal edin, sonra güncelleyin.",
  "error.provider.cliBusyUpdate": "{provider} CLI bir tur üzerinde çalışıyor. Bitmesini bekleyip güncelleyin.",
  "error.provider.cliSelectFailed": "OpenBot yüklü yönetilen CLI'ı seçemedi.",
  "error.provider.noAuthenticatedAccount": "{provider} oturumu açık bir hesap bildirmedi.",
  "error.provider.codexModelProvider":
    "Bu bilgisayardaki Codex başka bir model sağlayıcısı kullanıyor ve bu sağlayıcı ChatGPT oturumu veya OpenAI API anahtarı kullanmıyor. ChatGPT ajanları bu sağlayıcıyı şimdi kullanabilir. ChatGPT hesabınızı kullanmak için Codex model sağlayıcısını yeniden OpenAI olarak ayarlayın.",
  "error.provider.signInExpired": "{provider} oturumunuzun süresi doldu. Devam etmek için yeniden oturum açın.",
  "error.provider.cliActivateFailed": "OpenBot yönetilen CLI'ı etkinleştiremedi.",
  "error.provider.noMainlandChinaSignIn": "{provider} için Çin anakarası oturum açma yok.",
  "error.provider.cliNewVersionNotStarted": "Yeni sürüm başlamadı.",
  "error.provider.cliBusyReconnect": "{provider} CLI bir tur üzerinde çalışıyor. Bitmesini bekleyip yeniden bağlanın.",
  "error.provider.cliBusySignOut":
    "{provider} CLI bir tur üzerinde çalışıyor. Bitmesini bekleyin, sonra bağlantıyı kesin.",
  "error.provider.opencodeCredentialsRejected":
    "Model sağlayıcısı API anahtarını reddetti. Ayarlar'da OpenCode anahtarını veya `opencode auth login` ile sağlayıcının anahtarını düzeltin. Ardından tekrar deneyin ya da başka bir model seçin.\n{detail}",
  "error.provider.opencodeAuthRequired":
    'OpenCode, "{provider}" model sağlayıcısında oturum açmamış. Ücretsiz etiketli bir model seçin veya sağlayıcıyı bağlayın: OpenCode ayarlarına bir OpenCode Go anahtarı yapıştırın ya da bir terminalde `opencode auth login` komutunu çalıştırın. Ardından tekrar deneyin.',
  "error.provider.opencodeAuthRequiredUnknown":
    "OpenCode, bu modelin sağlayıcısında oturum açmamış. Ücretsiz etiketli bir model seçin veya sağlayıcıyı bağlayın: OpenCode ayarlarına bir OpenCode Go anahtarı yapıştırın ya da bir terminalde `opencode auth login` komutunu çalıştırın. Ardından tekrar deneyin.",
  "error.provider.opencodeProviderRefused":
    "\"{provider}\" model sağlayıcısı isteği reddetti. OpenCode'un bu sağlayıcı için bir anahtarı var, bu yüzden neden ağınız olabilir: bazı sağlayıcılar VPN'leri, proxy'leri veya bazı ülkeleri engeller. VPN'i kapatın veya farklı bir ağ kullanın, ardından tekrar deneyin. Hata devam ederse anahtar yanlış olabilir: bir terminalde `opencode auth login` komutunu çalıştırın ve anahtarı yeniden girin.",
  "error.provider.opencodeProviderKeyRefused":
    '"{provider}" model sağlayıcısı, OpenCode\'un onun için kayıtlı API anahtarını reddetti. Bir terminalde `opencode auth login` komutunu çalıştırın ve bu sağlayıcının doğru anahtarını girin. Ardından tekrar deneyin.',
  "error.provider.opencodeFreeModelRefused":
    "OpenCode bu ücretsiz modeli reddetti. Bazı ücretsiz modeller her ülkede kullanılamaz. Ücretsiz etiketli başka bir model seçin veya OpenCode ayarlarına bir OpenCode Go anahtarı yapıştırıp bir OpenCode Go modeli seçin.",
  "error.provider.customEndpointKeyRefused":
    '"{provider}" uç noktası API anahtarını veya başlıklarını reddetti. Bunları Sunucu ayarları → Sağlayıcılar bölümünde yeniden girin, ardından tekrar deneyin.',
  "error.provider.customEndpointAccessRefused":
    '"{provider}" uç noktası isteği reddetti. API anahtarı veya başlıkları yanlış olabilir ya da hesabı bu modeli kullanamıyor olabilir. Bunları Sunucu ayarları → Sağlayıcılar bölümünde kontrol edin veya başka bir model seçin. Ardından tekrar deneyin.',
  "error.provider.customEndpointKeyMissing":
    '"{provider}" uç noktası bir API anahtarı gerektiriyor. Anahtarı Sunucu ayarları → Sağlayıcılar bölümünde ekleyin, ardından tekrar deneyin.',
  "error.provider.customEndpointEffortRefused":
    '"{provider}" uç noktası bu modelin akıl yürütme eforunu reddetti. Sunucu ayarları → Sağlayıcılar bölümünde "{provider}" öğesini düzenleyin. Efor altında yalnızca bu modelin kabul ettiği düzeyleri bırakın veya Akıl yürütme yok seçeneğini seçin. Ardından tekrar deneyin.',
  "error.provider.customEndpointNotFound":
    "OpenBot, \"{provider}\" uç noktasının adresi olan {host} adresini bulamıyor. Sunucu ayarları → Sağlayıcılar bölümünde Temel URL'sini kontrol edin. Adres doğruysa OpenBot'u çalıştıran bilgisayarın ağ bağlantısını kontrol edin. Ardından tekrar deneyin.\n{detail}",
  "error.provider.customEndpointRefused":
    '{host} adresindeki "{provider}" uç noktası bağlantıyı kabul etmedi veya kapattı. Sunucusunun çalıştığından ve bir güvenlik duvarının ya da proxy\'nin onu engellemediğinden emin olun. Ardından tekrar deneyin.\n{detail}',
  "error.provider.customEndpointCertificate":
    'OpenBot\'u çalıştıran bilgisayar, {host} adresindeki "{provider}" uç noktasının güvenlik sertifikasına güvenmiyor. Sunucu ayarları → Sağlayıcılar bölümünde güvenilir sertifikası olan bir adres kullanın veya sertifikayı o bilgisayara ekleyin. Ardından tekrar deneyin.\n{detail}',
  "error.provider.customEndpointUnreachable":
    "OpenBot, {host} adresindeki \"{provider}\" uç noktasına bağlanamadı. Sunucu ayarları → Sağlayıcılar bölümünde Temel URL'sini ve OpenBot'u çalıştıran bilgisayarın ağ bağlantısını kontrol edin. Ardından tekrar deneyin.\n{detail}",
  "error.provider.opencodeKeyExpired":
    "OpenCode API anahtarınızın süresi doldu. OpenCode Console'da yeni bir anahtar oluşturun, OpenCode ayarlarına yapıştırın, ardından tekrar deneyin.",
  "error.provider.opencodeKeyRefused":
    "OpenCode Go kayıtlı API anahtarınızı reddetti. Anahtarın süresi dolmuş olabilir. OpenCode Console'da yeni bir anahtar oluşturun, OpenCode ayarlarına yapıştırın, ardından tekrar deneyin.",
  "error.provider.opencodeOwnGoKeyRefused":
    "OpenCode, OpenBot'a kaydettiğiniz anahtarı kullanmadı. OpenCode'un kendisinin sakladığı başka bir OpenCode Go anahtarını kullandı ve OpenCode Go bu anahtarı reddetti. Bu anahtarı kaldırmak için ajanı çalıştıran bilgisayarda bir terminalde `opencode auth logout opencode-go` komutunu çalıştırın ve anahtarı seçin. Ardından yeniden deneyin.",
  "error.provider.opencodeGoRequestRefused":
    "OpenCode Go isteği reddetti. Yeni bir API anahtarı bunu düzeltmez. OpenCode Go planınız etkin olmayabilir veya OpenCode Go ağınızı engelliyor olabilir: bazı hizmetler VPN'leri, proxy'leri veya bazı ülkeleri engeller. Planınızın OpenCode Console'da etkin olduğundan emin olun ya da VPN'i kapatın, sonra yeniden deneyin. Başka bir model de seçebilirsiniz.",
  "error.provider.opencodeServiceFailure":
    "OpenCode, yerel hizmeti başarısız olduğu için bu turu tamamlayamadı. Tekrar deneyin. Hata sürerse Ayarlar'da OpenCode'u yeniden bağlayın.",
  "error.provider.opencodeStorageFailure":
    "OpenCode bu turu kendi depolama alanına kaydedemediği için tur durdu. Mesajınızı yeniden gönderin. Bu sık oluyorsa aynı anda daha az OpenCode ajanı çalıştırın ve diskte boş alan olduğundan emin olun.",
  "error.provider.opencodeEventTooLarge":
    "Bir ajan OpenCode için fazla büyük bir dosya açtığı için OpenCode durdu. Bu, tüm OpenCode ajanlarının çalışmasını aynı anda durdurdu. Mesajınızı yeniden gönderin. Ajanlarınıza yaklaşık 7 MB'tan büyük dosyaları açmamalarını söyleyin.",
  "error.provider.opencodeStillStarting": "OpenCode zamanında yüklenmeyi bitiremedi. OpenBot yeniden deneyecek.",
  "error.provider.opencodeRateLimited":
    "Model sağlayıcısı, hız sınırı nedeniyle isteği reddetti. Birkaç dakika bekleyin veya başka bir model seçin, sonra tekrar deneyin.\n{detail}",
  "error.provider.opencodeBilling":
    "Model sağlayıcısı, hesabın faturalandırması nedeniyle isteği reddetti. Beklemek bunu çözmez. Sağlayıcı hesabına bir ödeme yöntemi veya bakiye ekleyin ya da başka bir model seçin.\n{detail}",
  "error.provider.opencodeInvalidUpload":
    "OpenCode'un model sağlayıcısı geçersiz bir yükleme isteği bildirdi. Başka bir model seçin ve devam edin. Kayıtlı rutinleri yeniden oluşturmadan önce denetleyin.\n{detail}",
  "error.provider.opencodeUnreadableContent":
    "Bu model, bu sohbetteki bir dosyayı veya görseli okuyamıyor. OpenBot, sohbet geçmişiyle yeni bir OpenCode oturumu başlattı. Mesajınızı dosya olmadan yeniden gönderin veya dosya okuyabilen bir model seçin. Bu modeli özel bir sağlayıcıya eklediyseniz, ayarlarında “Kabul eder” altındaki “Görseller” seçeneğini kaldırın.",
  "error.provider.opencodeOutOfMemory":
    "Model sunucusunun belleği bu sohbet için yetmedi. Yeni bir sohbet başlatın ya da modeli daha küçük bir bağlam uzunluğuyla yükleyin ve OpenBot'taki sağlayıcı ayarlarına aynı pencereyi girin.",
  "error.provider.opencodeContextTooSmall":
    "Bu sohbet modelin bağlam penceresine sığmıyor. Ollama veya LM Studio'da modeli daha büyük bir bağlam uzunluğuyla yükleyin ve OpenBot'taki sağlayıcı ayarlarına aynı pencereyi girin. Ya da daha büyük bir model seçin.",
  "error.provider.opencodeTokensPerMinuteTooSmall":
    "Model sağlayıcısının planı dakikada yalnızca {limit} token kabul ediyor. Bu mesaj, ajanın talimatlarını ve araçlarını da içerdiği için {requested} token gerektiriyor. Beklemek veya daha kısa bir mesaj bunu düzeltmez. Başka bir model ya da sağlayıcı hesabında daha büyük bir plan seçin.",
  "error.provider.opencodeFreeLimit":
    "Ücretsiz OpenCode modelleri kullanım sınırına ulaştı. Tüm ücretsiz modeller bu sınırı paylaşır. Devam etmek için OpenCode ayarlarına bir OpenCode Go anahtarı yapıştırın veya başka bir sağlayıcının modelini seçin.",
  "error.provider.opencodeFreeLimitResetMinutes": {
    one: "Ücretsiz OpenCode modelleri kullanım sınırına ulaştı. Tüm ücretsiz modeller bu sınırı paylaşır ve sınır bir hesaba bağlı değildir. Sınır yaklaşık {count} dakika sonra sıfırlanır. Şimdi devam etmek için OpenCode ayarlarına bir OpenCode Go anahtarı yapıştırın veya başka bir sağlayıcının modelini seçin.",
    other:
      "Ücretsiz OpenCode modelleri kullanım sınırına ulaştı. Tüm ücretsiz modeller bu sınırı paylaşır ve sınır bir hesaba bağlı değildir. Sınır yaklaşık {count} dakika sonra sıfırlanır. Şimdi devam etmek için OpenCode ayarlarına bir OpenCode Go anahtarı yapıştırın veya başka bir sağlayıcının modelini seçin.",
  },
  "error.provider.opencodeFreeLimitResetHours": {
    one: "Ücretsiz OpenCode modelleri kullanım sınırına ulaştı. Tüm ücretsiz modeller bu sınırı paylaşır ve sınır bir hesaba bağlı değildir. Sınır yaklaşık {count} saat sonra sıfırlanır. Şimdi devam etmek için OpenCode ayarlarına bir OpenCode Go anahtarı yapıştırın veya başka bir sağlayıcının modelini seçin.",
    other:
      "Ücretsiz OpenCode modelleri kullanım sınırına ulaştı. Tüm ücretsiz modeller bu sınırı paylaşır ve sınır bir hesaba bağlı değildir. Sınır yaklaşık {count} saat sonra sıfırlanır. Şimdi devam etmek için OpenCode ayarlarına bir OpenCode Go anahtarı yapıştırın veya başka bir sağlayıcının modelini seçin.",
  },
  "error.provider.opencodeProviderFailed":
    "Model sağlayıcısında kendi tarafında bir hata oluştu. Sebep sizin bağlantınız değil. Daha sonra tekrar deneyin veya başka bir model seçin.\n{detail}",
  "error.provider.opencodeModelUnavailable":
    "Bu model sizin için kullanılamıyor. Bu ajan için başka bir model seçin.\n{detail}",
  "error.provider.opencodeIncompleteReply":
    "Modelin yanıtı yarıda kesildi veya geçerli değildi. Mesajınızı tekrar gönderin veya başka bir model seçin.\n{detail}",
  "error.provider.opencodeOutputLimit":
    "Modelin yanıtı üç kez çıktı sınırını aştı, bu yüzden tur durdu. Daha düşük bir efor veya başka bir model seçin, sonra mesajınızı yeniden gönderin.",
  "error.provider.opencodeOutputLimitEndpoint":
    "Modelin yanıtı üç kez çıktı sınırını aştı, bu yüzden tur durdu. Ayarlar'da Özel sağlayıcı'yı açın, bu uç noktada Düzenle'ye tıklayın ve bu model için daha büyük bir En fazla çıktı değeri girin. Ya da daha düşük bir efor veya başka bir model seçin.",
  "error.provider.opencodeReasoningOverlap":
    "OpenCode bu efor düzeyinde bu modelin akıl yürütmesini okuyamadı. Daha düşük bir efor ya da başka bir model seçin, sonra mesajınızı yeniden gönderin.",
  "error.provider.opencodeModelNotServed":
    "Model sağlayıcısı bu modeli şu anda hesabınıza sunmuyor. Başka bir model seçin, ardından mesajınızı yeniden gönderin.",
  "error.provider.opencodeSafetyBlocked":
    "Model sağlayıcısı, güvenlik kuralları nedeniyle bu mesajı engelledi. İsteğinizi farklı kelimelerle yeniden gönderin. Sonraki mesajlarınızı da engellerse yeni bir sohbet başlatın veya başka bir model seçin.",
  "error.provider.opencodeNetwork":
    "OpenCode model sağlayıcısına bağlanamadı. OpenBot'u çalıştıran bilgisayarın ağ bağlantısını kontrol edip tekrar deneyin.\n{detail}",
  "error.provider.codexStateBusy":
    "ChatGPT önceki bir başlatmadan sonra yerel geçmişini hâlâ hazırlıyor. Birkaç dakika bekleyin, sonra yeniden deneyin.",
  "error.provider.codexWorkspaceMissing":
    "{provider} seçtiğiniz çalışma alanını kabul etmedi. Yeniden oturum açın ve kişisel hesabınızı ya da başka bir çalışma alanını seçin.",
  "error.provider.codexThreadInUse":
    "Bu sohbet başka bir Codex uygulamasında açık; örneğin Codex masaüstü uygulaması, Codex CLI veya bir IDE uzantısı. Bir Codex sohbetine aynı anda yalnızca bir uygulama yazabilir. Sohbeti o uygulamada kapatın, sonra mesajınızı yeniden gönderin.",
  "error.provider.realtimeLimitZero":
    "OpenBot'un gerçek zamanlı CPU sınırı 0 olduğu için Linux sağlayıcıyı durdurdu. Bu sınır sisteminizden geliyor. rtkit'i kurup başlatın (`rtkit-daemon`), `systemctl --user restart xdg-desktop-portal` komutunu çalıştırın, ardından OpenBot'u yeniden başlatın. rtkit eksikken yalnızca xdg-desktop-portal'ı yeniden başlatmak işe yaramaz.",
  "error.provider.cpuUnsupported":
    "Bu bilgisayarın işlemcisi bu sağlayıcıyı çalıştıramıyor. Başka bir sağlayıcı kullanın.",
  "error.provider.largeMemoryPages":
    "Bu sağlayıcı bu Linux çekirdeğinde çalışamıyor, çünkü çekirdek 4 KiB’den büyük bellek sayfaları kullanıyor; Raspberry Pi 5 veya Asahi Linux’ta olduğu gibi. 4 KiB sayfalı bir çekirdek ya da başka bir sağlayıcı kullanın.",
  "error.provider.ipv6Missing":
    "Bu sağlayıcı IPv6 gerektiriyor ve bu bilgisayarda IPv6 kapalı. IPv6’yı açın, sonra yeniden deneyin. WSL’de .wslconfig dosyasından ipv6.disable=1 satırını kaldırın ve wsl --shutdown komutunu çalıştırın.",
  "error.provider.windowsBlocked":
    "Akıllı Uygulama Denetimi gibi Windows güvenlik ayarları bu sağlayıcının başlamasını engelledi. Başka bir sağlayıcı kullanın.",
  "error.provider.opencodeDatabaseNewer":
    "Daha yeni bir OpenCode sürümü veritabanını değiştirdiği için OpenCode veritabanını açamadı. OpenCode'u 2 veya daha yeni bir sürüme güncelleyin, sonra yeniden deneyin.",
  "error.provider.grokDefaultModelNotAllowed":
    "Grok başlamadı, çünkü yapılandırmasındaki allowed_models ayarı varsayılan modelini içermiyor. Varsayılan modeli allowed_models listesine ekleyin veya allowed_models ayarını kaldırın, sonra yeniden deneyin.",
  "error.provider.opencodeNoAnswer":
    "OpenCode modeli turu yanıt vermeden bitirdi. Tekrar deneyin veya başka bir model seçin.",
  "error.provider.opencodeReasoningWithoutAnswer":
    "OpenCode modeli turu akıl yürütmesinden sonra yanıt vermeden bitirdi. Tekrar deneyin veya başka bir model seçin.",
  "error.provider.opencodeToolCallsAsText":
    "OpenCode modeli eylemlerini metin olarak yazdı ve gerçekleştirmedi. Tekrar deneyin veya başka bir model seçin.",
  "error.provider.acpNoAnswer":
    "{provider} turu yanıt vermeden bitirdi. Mesajı yeniden gönderin veya yeni bir sohbet başlatın.",
  "error.provider.teammateResultsNoAnswer":
    "{provider} takım arkadaşlarından sonuçları aldı, ardından turu yanıt vermeden bitirdi. Ajandan devam etmesini isteyin.",
  "error.provider.noAnswerAfterSteps":
    "{provider} bazı adımları uyguladı, sonra turu yanıt vermeden bitirdi. Aynı isteği yeniden göndermeden önce ajana ne yaptığını sorun.",
  "error.provider.stepsWithoutAnswer":
    "{provider} bazı adımları uyguladı ama yanıt vermedi. Yeniden denemeden önce ajana ne yaptığını sorun.",
  "error.provider.acpRefusedNoReason": "{provider} yanıt vermeden durdu. Mesajı yeniden gönderin.",
  "error.provider.channelNoAnswer":
    "{provider} turu yanıt vermeden bitirdi. Kanalda görevi yeniden çalıştırmak için Devam et'e, başka bir üyeye vermek için Yeniden ata'ya tıklayın.",
  "error.provider.acpProcessStopped": "{provider} yanıt vermeden önce durdu. Mesajı yeniden gönderin.",
  "error.provider.acpProcessStoppedWithOutput":
    "{provider} yanıt vermeden önce durdu. Mesajı yeniden gönderin. Yazdığı: {detail}",
  "error.provider.lowMemoryStopped":
    "{provider}, bu sunucunun belleği azken durdu. Aynı anda daha az ajanın çalışmasını sağlayın, sonra mesajı yeniden gönderin.",
  "error.provider.lowMemoryStoppedHosted":
    "{provider}, bu sunucunun belleği azken durdu. Aynı anda daha az ajanın çalışmasını sağlayın, sonra mesajı yeniden gönderin. Daha büyük bir plan sunucuya daha fazla bellek sağlar.",
  "error.provider.chatgptPageFailed": "ChatGPT bağlantı sayfası OpenBot tarafından açılamadı.",
  "error.provider.noneReady": "Hazır bir ajan sağlayıcısı yok.",
  "error.provider.claudeTurnActive": "Bağlamını yenilemeden önce etkin Claude turunu bekleyin.",
  "error.provider.codexLoginRequired":
    "Codex, ChatGPT aboneliğiyle oturum açmayı gerektirir. `codex login` çalıştırın.",
  "error.provider.cliUpdateFailed": "OpenBot {provider} CLI'ı güncelleyemedi. {reason}",
  "error.provider.tryAgain": "Yeniden deneyin.",
  "error.provider.noAgentProcess": "{provider} için bu ajanda çalışan bir işlem yok.",
  "error.provider.stoppedBeforeAgentProcess": "{provider}, ajanın işlemi başlamadan önce durdu.",
  "error.provider.archiveUnreadable": "Çalışma zamanı arşivi okunamıyor ya da biçimi desteklenmiyor.",
  "error.provider.antigravityMissing": "Gemini indirilmemiş. Devam etmek için OpenBot'ta indirin.",
  "error.provider.antigravityNotStarted": "Gemini sunucusu bulundu ama sürümü okunamıyor.",
  "error.provider.antigravityOverrideInvalid":
    "OPENBOT_ANTIGRAVITY_PATH içindeki Gemini sunucusu yok veya çalıştırılabilir değil. Yolu düzeltin ya da değişkeni kaldırın, ardından OpenBot'u yeniden başlatın.",
  "error.provider.antigravityVersionUnreadable": "Gemini sunucusu sürümü okunamıyor.",
  "error.provider.antigravitySignIn": "Gemini'yi kullanmak için Google ile giriş yapın.",
  "error.provider.antigravityModelAtCapacity":
    "Google'ın şu anda bu Gemini modeli için boş kapasitesi yok. Sebep planınızın kotası değil. Birkaç dakika sonra yeniden deneyin ya da başka bir model seçin.\n{detail}",
  "error.provider.antigravityRateLimited":
    "Bir hız sınırına veya planın kotasına ulaşıldığı için Gemini isteği reddetti. Birkaç dakika bekleyin ya da başka bir model seçin, sonra yeniden deneyin.\n{detail}",
  "error.provider.antigravityQuotaReached":
    "Google, bir Gemini kullanım sınırına ulaşıldığını bildiriyor. Sınır tek bir model için olabilir; bu yüzden planınızın kullanım sayfası hâlâ kalan hak gösterebilir. Başka bir Gemini modeli seçin ya da sıfırlanmayı bekleyin.\n{detail}",
  "error.provider.antigravityQuotaLocked":
    "Google, planınızdaki bir model grubunu sınır sıfırlanana kadar durdurdu. Başka bir Gemini modeli de aynı sınıra sahip olabilir. Sıfırlanmayı bekleyin ya da başka bir sağlayıcının modelini seçin.\n{detail}",
  "error.provider.antigravityModelUnavailable":
    "Gemini şu anda bu modeli kullanamıyor. Başka bir model seçin, sonra yeniden deneyin.\n{detail}",
  "error.provider.antigravityServiceFailure":
    "Google'ın Gemini hizmeti isteği tamamlamadı. Birkaç dakika sonra yeniden deneyin.\n{detail}",
  "error.provider.antigravitySignInRefused":
    "Google bu istek için Gemini oturum açma bilgisini kabul etmedi. Mesajınızı yeniden gönderin. Hata devam ederse Ayarlar'dan Gemini'ye yeniden bağlanın.\n{detail}",
  "error.provider.antigravityToolFormatRefused":
    "Gemini, uygulamalarınızdan birindeki bir aracın giriş biçimini okuyamıyor, bu yüzden bu ajan yanıt vermedi. Pazar yeri, Uygulamalar bölümünde uygulamaları birer birer kapatıp mesajınızı yeniden gönderin veya başka bir sağlayıcının modelini seçin.",
  "error.provider.antigravityRequestRejected":
    "Gemini bu isteği reddetti. Başka bir model seçin, sonra mesajınızı yeniden gönderin. Yine başarısız olursa yeni bir sohbet başlatın.\n{detail}",
  "error.provider.antigravityNetwork":
    "Gemini'nin Google ile bağlantısı kesildi. Mesajınızı yeniden gönderin. ({cause})",
  "error.provider.antigravitySessionRejected":
    "Gemini bu isteği reddetti ve nedenini belirtmedi. Buna sohbet geçmişindeki bir öğe, örneğin ajanın açtığı bir görsel neden olabilir. OpenBot, sohbet geçmişiyle yeni bir Gemini oturumu başlattı. Yeniden deneyin. Hata sürerse başka bir model seçin.",
  "error.provider.antigravityHistoryUnreadable":
    "Gemini bu sohbetin kayıtlı geçmişini okuyamadı. OpenBot, sohbet geçmişiyle yeni bir Gemini oturumu başlattı. Mesajınızı yeniden gönderin.",
  "error.provider.acpTurnStuck":
    "{provider} önceki turunu bitirmediği için bu mesajı kabul etmedi. OpenBot sohbet geçmişiyle yeni bir {provider} oturumu başlattı. Mesajınızı yeniden gönderin.",
  "error.provider.antigravityLicenseRefused":
    "Google, hesabınızın bu modeli kullanma lisansı olmadığını bildiriyor. Başka bir model seçin, sonra mesajınızı yeniden gönderin.\n{detail}",
  "error.provider.antigravityLocationUnsupported":
    "Google, bu ajanı çalıştıran bilgisayarın ağ konumundan Gemini'nin çalışmasına izin vermiyor. Gemini'yi başka bir bilgisayarda kullanın veya bu ajan için başka bir sağlayıcı seçin.\n{detail}",
  "error.provider.antigravityTurnStopped":
    "Gemini bir hata nedeniyle durdu. Mesajınızı yeniden gönderin. Yine durursa başka bir model veya sağlayıcı seçin.",
  "error.provider.antigravityConnectionLost":
    "Gemini, aracısıyla bağlantısını kaybetti ve durdu. Devam etmek için bir mesaj gönderin.",
  "error.provider.grokServiceFailure":
    "Grok hizmeti yoğun veya bir hata veriyor. Birkaç dakika sonra yeniden deneyin ya da başka bir model seçin.",
  "error.provider.grokConnectionFailed":
    "Grok hizmetine bağlanamıyor. İnternet bağlantınızı kontrol edin, ardından mesajı yeniden gönderin.",
  "error.provider.grokRefused":
    "Grok modeli bu isteği reddetti. İsteği değiştirin veya bu ajan için başka bir model seçin, ardından yeniden deneyin.\n{detail}",
  "error.provider.antigravityRemoteWindowsSignIn":
    "Windows ana bilgisayarında Gemini, Google sayfasını ana bilgisayarın kendisinde açar. Gemini'yi ana bilgisayarda bağlayın.",
  "error.provider.cursorArchivePath": "Cursor arşivinde beklenmeyen bir dosya var.",
  "error.provider.cursorChecksum": "Cursor çalışma zamanı sağlama toplamı uyuşmuyor.",
  "error.provider.cursorReleaseShape": "Cursor sürümünün biçimi beklenmedik.",
  "error.provider.cursorMissing": "Cursor indirilmemiş. Devam etmek için OpenBot'ta indirin.",
  "error.provider.cursorNotStarted": "Cursor ajanı bulundu ama sürümü okunamıyor.",
  "error.provider.cursorVersionUnreadable": "Cursor ajanı sürümü okunamıyor.",
  "error.provider.cursorSignIn": "Cursor'ı kullanmak için Cursor ile giriş yapın ya da CURSOR_API_KEY tanımlayın.",
  "error.provider.cursorSignInUnusable":
    "Cursor, oturum bilgilerinizle sunucusuna bağlanamadı. İnternet bağlantınızı kontrol edin, ardından Cursor'da yeniden oturum açın.",
  "error.provider.copilotAccountRefused":
    "GitHub bu hesabın Copilot CLI kullanmasına izin vermiyor. Yeniden oturum açmak işe yaramaz. GitHub kuruluşunuzun yöneticisinden Copilot CLI ilkesini açmasını isteyin veya Copilot planınızı kontrol edin.",
  "error.provider.cursorNoModels":
    'Cursor model listesini göndermedi. Cursor’a yeniden giriş yapmak için "Bağlan"ı seçin. Bu mesaj kalırsa Cursor planınızın modelleri içerdiğini kontrol edin.',
  "error.provider.geminiNoModels":
    'Gemini model listesini göndermedi. Google ile yeniden giriş yapmak için "Bağlan"ı seçin. Bu mesaj kalırsa Google hesabınızın Gemini kullanabildiğini kontrol edin.',
  "error.provider.clineArchivePath": "Cline arşivinde beklenmeyen bir yol var.",
  "error.provider.clinePackageMismatch": "Cline paketi, çalışma zamanı kataloğuyla uyuşmuyor.",
  "error.provider.clineChecksum": "Cline çalışma zamanı sağlama toplamı uyuşmuyor.",
  "error.provider.clineLicenseChecksum": "Cline lisansı sağlama toplamı uyuşmuyor.",
  "error.provider.clineMissing": "Cline indirilmemiş. Devam etmek için OpenBot'ta indirin.",
  "error.provider.clineOutdated":
    "Cline CLI {version} eski kalmış. OpenBot için 3.0.68 ya da daha yeni bir sürüm gerekir.",
  "error.provider.clineNotStarted": "Cline başlatılamadı. Bir terminalde `cline --version` çalıştırın.",
  "error.provider.clineVersionUnreadable": "Cline CLI sürümü okunamadı.",
  "error.provider.clineSignIn": "Cline'ı kullanmak için Cline ile giriş yapın ya da CLINE_API_KEY tanımlayın.",
  "error.provider.kimiArchivePath": "Kimi arşivi beklenmeyen bir yola sahip.",
  "error.provider.kimiChecksum": "Kimi çalışma zamanı sağlama toplamı (checksum) eşleşmiyor.",
  "error.provider.kimiLicenseChecksum": "Kimi lisansı sağlama toplamı (checksum) eşleşmiyor.",
  "error.provider.kimiMissing": "Kimi indirilmedi. Devam etmek için OpenBot içinde indirin.",
  "error.provider.kimiOutdated": "Kimi CLI {version} çok eski. OpenBot 1.52.0 veya daha yenisini gerektirir.",
  "error.provider.kimiNotStarted": "Kimi başlatılamadı. Bir terminalde `kimi --version` komutunu çalıştırın.",
  "error.provider.kimiVersionUnreadable": "Kimi CLI sürümü okunamıyor.",
  "error.provider.kimiSignIn": "Kimi'yi kullanmak için Kimi Code ile oturum açın.",
  "error.provider.devinSignIn": "Devin'i kullanmak için Devin ile oturum açın.",
  "error.provider.copilotSignIn":
    "GitHub Copilot'ı kullanmak için GitHub ile oturum açın veya COPILOT_GITHUB_TOKEN ayarlayın.",
  "error.provider.mistralSignIn":
    "Mistral'ı kullanmak için Mistral ile oturum açın veya MISTRAL_API_KEY değişkenini ayarlayın.",
  "error.provider.hermesMissing": "Hermes Agent yüklü değil. Yükleyin ve yeniden deneyin.",
  "error.provider.hermesNotStarted":
    "Hermes Agent başlatılamadı. Bir terminalde `hermes --version` komutunu çalıştırın.",
  "error.provider.hermesVersionUnreadable": "Hermes Agent sürümü okunamıyor.",
  "error.provider.hermesSignIn":
    "Hermes'i kullanmak için Nous Portal ile oturum açın veya bir terminalde `hermes setup` komutunu çalıştırın.",
  "error.provider.hermesTurnFailed":
    "Hermes bu turu bitiremedi. Yanıtı bir neden veriyorsa onu izleyin. Vermiyorsa bu ajanın bir MCP sunucusu kullanılamıyor olabilir: Pazaryeri, Uygulamalar bölümünden kontrol edin, sonra mesajınızı yeniden gönderin.",
  "error.provider.hermesProviderFailed":
    "Model sağlayıcısı bir hata döndürdüğü için Hermes bu turu bitiremedi. Aşağıdaki sağlayıcı mesajını izleyin veya bu ajan için başka bir model seçin, sonra mesajınızı yeniden gönderin.\n{detail}",
  "error.provider.hermesRefused":
    "Hermes bu mesajı başlamadan önce reddetti. Yeniden gönderin. Hermes her mesajı reddediyorsa bu ajanı çalıştıran bilgisayarda OpenBot'u yeniden başlatın.",
  "error.provider.hermesConnectionLost":
    "Hermes bu mesaj sırasında bağlantısını kaybetti, bu yüzden işin bitip bitmediğini bilmiyor. Mesajı yeniden göndermeden önce ajanın ne yaptığını kontrol edin.",
  "error.provider.hermesModelSwitchFailed":
    "Hermes bu modele geçemedi. Mesajınızdaki model ve sağlayıcı adlarını kontrol edin veya model seçiciden bu ajan için bir model seçin.",
  "error.provider.copilotThinkingRejected":
    "GitHub Copilot bu modeli kullanamadı: model, düşünme ayarını kabul etmedi. Bu ajan için başka bir model seçin, sonra mesajınızı yeniden gönderin.",
  "error.provider.copilotAnswerIncomplete":
    "Model, yanıtını tamamlamadan durdu. Mesajınızı yeniden gönderin veya bu ajan için başka bir model seçin.",
  "error.provider.usageLimitReached": "Hesap kullanım sınırına ulaştı.",
  "error.provider.claudeContextFull":
    "Bu sohbet Claude için çok uzun hale geldi. OpenBot sohbet geçmişiyle yeni bir Claude Code oturumu başlattı. Tekrar deneyin.",
  "error.provider.codexContextFull":
    "Bu sohbet {provider} için fazla uzun hâle geldi. OpenBot son sohbet geçmişiyle yeni bir {provider} oturumu başlattı. Mesajınızı yeniden gönderin. Bu mesaj yeniden görünürse temsilcinin ayarlarını açın ve yeni bir sohbet başlatın.",
  "error.provider.codexContextRestarted":
    "Bu sohbet {provider} için fazla uzun hâle geldi. OpenBot son sohbet geçmişiyle yeni bir {provider} oturumu başlattı ve mesajınızı yeniden gönderdi.",
  "error.provider.claudeApiKeyNoCredit":
    "Anthropic API anahtarında API kredisi yok. Claude planı, API anahtarıyla yapılan istekleri ödemez. Anthropic Console'da kredi ekleyin ya da Ayarlar'da Claude'da oturum açıp ajanın model menüsünde Claude hesabını seçin.",
  "error.provider.claudeAccountNoCredit":
    "Claude hesabınızın kredi bakiyesi çok düşük. Hızlı mod gibi bazı istekler, Claude planınızda kullanım kalsa da kullanım kredisi harcar. Claude hesabınıza kullanım kredisi ekleyin ya da ajanın model menüsünde başka bir model seçin.",
  "error.provider.claudeExternalApiKeyRefused":
    "Claude Code, Claude planınız yerine geçerli olmayan bir Anthropic API anahtarı kullanıyor. Anahtarı Claude Code ayarlarından veya ortam değişkenlerinden kaldırın, ardından OpenBot'u yeniden başlatın.",
  "error.provider.claudeCustomEndpointBilling":
    "Claude Code istekleri Anthropic'e değil, {host} adresine gönderiyor: bu API adresini Claude Code ayarları veya ortam değişkenleri belirliyor. {host}, isteği Claude planınız yüzünden değil, hesap bakiyesi yüzünden reddetti. {host} hesabınıza bakiye ekleyin ya da ajanın model menüsünde başka bir model seçin.\n{detail}",
  "error.provider.claudeServiceBlocked":
    "Claude hizmeti bu isteği engelledi. Bu genellikle Claude tarafında kısa süreli bir sorundur, hesabınızla ilgili değildir. Mesajı birkaç dakika sonra yeniden gönderin.",
  "error.provider.foreignReasoning":
    "{provider}, bu sohbetteki önceki akıl yürütmeyi kabul etmedi, çünkü onu farklı bir hesap veya API anahtarı almıştı. OpenBot, sohbet geçmişiyle yeni bir {provider} oturumu başlattı. Tekrar deneyin.",
  "error.provider.blankHistoryText":
    "Kayıtlı geçmişinde boş bir mesaj olduğu için model bu sohbeti kabul etmedi. OpenBot sohbet geçmişiyle yeni bir {provider} oturumu başlattı. Tekrar deneyin.",
  "error.provider.codexHistoryItemMissing":
    "Kayıtlı geçmişindeki bir öğe eksik olduğu için Codex bu sohbete devam edemedi. OpenBot sohbet geçmişiyle yeni bir Codex oturumu başlattı. Tekrar deneyin.",
  "error.provider.codexRequestRefused":
    "{provider}, bu sohbetin isteğini reddetti ve nedenini belirtmedi. Bu, çok sayıda görsel içeren uzun bir sohbette olabilir. OpenBot, sohbet geçmişiyle yeni bir {provider} oturumu başlattı. Tekrar deneyin.",
  "error.provider.codexSafetyBlocked":
    "{provider}, güvenlik kuralları nedeniyle bu mesajı engelledi: {reason} Ajan artık bu mesajı görmüyor, bu yüzden mesaj sonraki mesajlarınızı durdurmaz. İsteğinizi farklı kelimelerle yeniden gönderin.",
  "error.provider.codexSafetyBlockedKept":
    "{provider}, güvenlik kuralları nedeniyle bu mesajı engelledi: {reason} {provider} sonraki mesajlarınızı da engellerse yeni bir sohbet başlatın.",
  "error.provider.claudeSafetyBlocked":
    "{provider}, güvenlik kuralları nedeniyle bu mesajı engelledi. Ajan artık bu mesajı görmüyor, bu yüzden mesaj sonraki mesajlarınızı durdurmaz. İsteğinizi farklı kelimelerle yeniden gönderin.",
  "error.provider.claudeSafetyBlockedKept":
    "{provider}, güvenlik kuralları nedeniyle bu mesajı engelledi. {provider} sonraki mesajlarınızı da engellerse yeni bir sohbet başlatın.",
  "error.provider.codexAudioRefused":
    "Bu model ses dinleyemez, bu yüzden bu sohbetteki sesi kabul etmedi. OpenBot, sohbet geçmişiyle yeni bir Codex oturumu başlattı. Devam etmek için isteğinizi yeniden gönderin ve ajandan ses olmadan çalışmasını isteyin. Sesi kontrol etmek için ajanın model menüsünde ses dinleyebilen bir model seçin.",
  "error.provider.codexAudioUnreadable":
    "Model bu sohbetteki sesi okuyamadı. OpenBot, sohbet geçmişiyle yeni bir Codex oturumu başlattı. Tekrar deneyin. Bir ses dosyası gönderdiyseniz, başka bir dosya gönderin.",
  "error.provider.codexAccountSettingsUnreadable":
    "Codex, ChatGPT hesabınızın ayarlarını yükleyemediği için ajan durdu. Tekrar deneyin. Yine durursa Sunucu ayarları → Sağlayıcılar bölümünde ChatGPT için Yeniden bağlan'ı seçin.",
  "error.provider.imageTooSmall":
    "Görsel çok küçük olduğu için model bu sohbetteki bir görseli kabul etmedi. OpenBot, sohbet geçmişiyle yeni bir {provider} oturumu başlattı. Tekrar deneyin.",
  "error.provider.imageTooLarge":
    "Görsel çok büyük olduğu için model bu sohbetteki bir görseli kabul etmedi. OpenBot, sohbet geçmişiyle yeni bir {provider} oturumu başlattı. Tekrar deneyin.",
  "error.provider.imageCountLimit":
    "Sohbette çok fazla görsel olduğu için model bu sohbeti kabul etmedi. OpenBot, sohbet geçmişiyle yeni bir {provider} oturumu başlattı. Tekrar deneyin.",
  "error.provider.imageCountLimitRepeated":
    "Model bu sohbeti yine kabul etmedi: sohbette çok fazla görsel var. Bir görev bu modelin kabul ettiğinden fazla görsel açıyor, bu yüzden yeni bir oturum işe yaramaz. Yeni sohbet'i seçin ve ajandan her adımda daha az görsel açmasını isteyin ya da daha fazla görsel kabul eden bir model seçin.",
  "error.provider.imageUnreadable":
    "Model bu sohbetteki bir görseli okuyamadı. OpenBot, sohbet geçmişiyle yeni bir {provider} oturumu başlattı. Tekrar deneyin. Bir görsel gönderdiyseniz, başka bir görsel gönderin.",
  "error.provider.requestTooLarge":
    "Bu sohbet, modele gönderilemeyecek kadar büyüdü. Bunun nedeni çoğu zaman sohbetteki görsellerdir. OpenBot, sohbet geçmişiyle yeni bir {provider} oturumu başlattı. Tekrar deneyin.",
  "error.provider.opencodeSessionRejected":
    "OpenCode isteği reddetti ve nedenini belirtmedi. Bu, uzun bir sohbette veya model değişikliğinden sonra olabilir. OpenBot, sohbet geçmişiyle yeni bir OpenCode oturumu başlattı. Yeniden deneyin. Hata sürerse başka bir model veya daha düşük bir efor seçin.",
  "error.provider.opencodeInputRefused":
    "Model bu sohbetin içeriğini reddetti ve nedenini belirtmedi. Buna sohbetteki bir dosya, örneğin bir PDF veya görsel neden olabilir. OpenBot, sohbet geçmişiyle yeni bir OpenCode oturumu başlattı. Mesajınızı dosya olmadan yeniden gönderin veya başka bir model seçin.",
  "error.provider.opencodeCompactionFailed":
    "Model, bağlam penceresinde yer açmak için bu uzun sohbeti özetleyemedi. OpenBot, sohbet geçmişiyle yeni bir OpenCode oturumu başlattı. Yeniden deneyin. Hata sürerse daha güçlü bir model seçin.",
  "error.provider.museMcpStartupFault":
    "Muse bir MCP sunucusunu başlatamadı ve bu oturumda MCP’yi engelledi. OpenBot, sohbet geçmişiyle yeni bir Muse oturumu başlattı. Tekrar deneyin. Hata devam ederse bu ajan için Bilgisayar Kullanımı’nı veya başarısız olan MCP sunucusunu kapatın.",
  "error.provider.claudeSessionMissing":
    "Claude Code bu sohbetin kayıtlı oturumunu bulamadı. OpenBot sohbet geçmişiyle yeni bir Claude Code oturumu başlattı. Tekrar deneyin.",
  "error.provider.claudeMcpHistoryRefused":
    "Model bu sohbetteki önceki bir araç çağrısını okuyamadı. OpenBot, sohbet geçmişiyle yeni bir Claude Code oturumu başlattı. Tekrar deneyin. Hata devam ederse başka bir model seçin.",
  "error.provider.opencodeSessionMissing":
    "OpenCode bu sohbetin kayıtlı oturumunu bulamadı. OpenBot sohbet geçmişiyle yeni bir OpenCode oturumu başlattı. Tekrar deneyin.",
  "error.provider.sessionTurnLimit":
    "Model hizmeti bir oturumda yalnızca belirli sayıda tura izin veriyor ve bu sohbet bu sınıra ulaştı. OpenBot sohbet geçmişiyle yeni bir {provider} oturumu başlattı. Tekrar deneyin.",
  "error.provider.grokSignIn": "Grok'u kullanmak için `grok login` çalıştırın veya XAI_API_KEY ayarlayın.",
  "error.provider.acpSignInNoStart":
    "Sağlayıcı başlamadı, bu yüzden oturum açma başlayamadı. Yeniden deneyin veya OpenBot’u yeniden başlatın.",
  "error.provider.acpSignInTimedOut": "Giriş işleminin süresi doldu.",
  "error.provider.acpSignInStopped": "Oturum açma, tamamlanmadan durdu.",
  "error.provider.geminiNoBrowserUseCode":
    "Bu bilgisayarda Google ile oturum açmak için tarayıcı yok. “Kodla oturum aç”ı seçin, bağlantıyı herhangi bir cihazda açın, sonra kodu yapıştırın.",
  "error.provider.geminiOtherDeviceUseCode":
    "Gemini oturum açma sayfasını yalnızca onu çalıştıran bilgisayarda gösterebilir. “Kodla oturum aç”ı seçin, bağlantıyı herhangi bir cihazda açın, sonra kodu yapıştırın.",
  "error.provider.geminiOtherDeviceAccount":
    "Gemini oturum açma sayfasını yalnızca onu çalıştıran bilgisayarda gösterebilir. “Kodla hesap ekle”yi seçin, bağlantıyı herhangi bir cihazda açın, sonra kodu yapıştırın.",
  "error.provider.geminiBrowserUnavailable":
    "Gemini oturum açma sayfasını açamadı. Bir tarayıcı ve xdg-utils yükleyin, ardından bu ana makinede bir masaüstü oturumundan bağlanın. Masaüstü olmayan bir sunucu bu oturum açma işlemini tamamlayamaz.",
  "error.provider.geminiBrowserOpenFailed":
    "Gemini oturum açma sayfasını tarayıcınızda açamadı. Varsayılan tarayıcınızı kontrol edin, ardından yeniden bağlanın.",
  "error.provider.acpSignInFailed": "Giriş işlemi bitmedi.",
  "error.provider.acpSignInFailedReason": "Oturum açma tamamlanmadı: {reason}",
  "error.provider.acpSignInNetwork":
    "Oturum açma, sağlayıcının sunucusuna ulaşamadı. OpenBot'u çalıştıran bilgisayarın ağ bağlantısını ve DNS ayarlarını kontrol edip yeniden deneyin.",
  "error.provider.acpSignOutFailed": "Oturum kapatma tamamlanmadı.",
  "error.provider.acpSignOutFailedReason": "Oturum kapatma tamamlanmadı: {reason}",
  "error.provider.acpSignInMethodMissing":
    "Bu sağlayıcı bu bilgisayarda bu oturum açma yöntemini sunmuyor. Sağlayıcıyı güncelleyin, ardından tekrar deneyin.",
  "error.provider.httpsSignInLinkOnly": "Tarayıcıda yalnızca HTTPS oturum açma bağlantıları açılabilir.",
  "error.provider.geminiKeyRefused":
    "Gemini kayıtlı API anahtarını reddetti. Ayarlar'da anahtarı değiştirin veya kaldırın, ardından yeniden bağlanın.",
  "error.provider.geminiKeyRateLimited":
    "Kayıtlı Gemini API anahtarınız bir hız sınırına veya kotasına ulaştığı için Gemini isteği reddetti. Anahtar, Google planınızın yerine kullanılıyor. Birkaç dakika bekleyin ya da başka bir model seçin, sonra yeniden deneyin. Google planınızı kullanmak için Ayarlar'da anahtarı kaldırın.\n{detail}",
  "error.provider.geminiKeyQuotaZero":
    "Kayıtlı Gemini API anahtarınızın bu model için kotası yok. Anahtar, Google planınızın yerine kullanılıyor. Başka bir model seçin ya da Google planınızı kullanmak için Ayarlar'da anahtarı kaldırın.\n{detail}",
  "error.provider.geminiAccountSettingsUnreadable":
    "Gemini bu hesabın ayar dosyasını açamıyor, bu yüzden oturum açamıyor. Bu hesabı kaldırın ve yeniden ekleyin.",
  "error.provider.geminiSettingsUnreadable":
    "Gemini bu bilgisayarda ayar dosyasını açamıyor, bu yüzden oturum açamıyor. Gemini kullanan diğer uygulamaları kapatın, ardından OpenBot'u kapatıp yeniden açın.",
  "error.provider.geminiVerificationRequired":
    "Gemini'nin yanıt verebilmesi için Google'ın hesabınızı doğrulaması gerekiyor. Google hesabınızı bir tarayıcıda doğrulayın, ardından mesajınızı yeniden gönderin.",
  "error.provider.keyProviderRefused":
    "{provider} kayıtlı API anahtarını reddetti. Ayarlar'da anahtarı değiştirin veya kaldırın, ardından yeniden deneyin.",
  "error.provider.keyProviderNoBalance":
    "Kayıtlı API anahtarının {provider} hesabında bakiye yok. Hesaba kredi ekleyin, ardından yeniden deneyin.",
  "error.provider.keyProviderLowCredit":
    "Kayıtlı API anahtarının {provider} hesabında bu modelin yanıtı için yeterli kredi yok. Hesaba kredi ekleyin veya başka bir model seçin, ardından yeniden deneyin.",
  "error.provider.modelServiceRefused":
    "Model hizmeti isteği reddetti. Başka bir model seçin veya hizmette bu modele erişiminizi kontrol edin.",
  "error.provider.modelServiceRefusedReason":
    "Model hizmeti isteği reddetti: {reason}. Başka bir model seçin veya hizmette bu modele erişiminizi kontrol edin.",
  "error.provider.messageTooLarge":
    "OpenBot, {limit} MB'tan büyük bir mesaj gönderdiği için {provider} sağlayıcısını durdurdu.",
  "error.provider.customAgentIdInvalid":
    "Bir ajan kimliği küçük harf, rakam veya `-` olmalı ve yerleşik bir sağlayıcının kimliği olmamalı.",
  "error.provider.customAgentEnvInvalid":
    "Bir değişken adı harf, rakam veya `_` olmalı ve rakamla başlamamalı. Her adı bir kez kullanın, en fazla 16 ad.",
  "error.provider.customAgentUsagePromptInvalid": "Kullanım komutu en fazla 256 karakterlik tek bir satır olmalıdır.",
  "error.provider.customAgentCommandInvalid":
    "Komut tam bir yol, ~/ ile başlayan bir yol veya boşluksuz bir komut adı olmalı.",
  "error.provider.customAgentArgsInvalid": "Argümanlar satır sonu içeremez. En çok 32 argüman kullanabilirsiniz.",
  "error.provider.customAgentWindowsScript":
    "Bir .cmd veya .bat komutunun bağımsız değişkenlerinde yalnızca harf, rakam ve - _ . , : = @ + / \\ olabilir.",
  "error.provider.customAgentNotFound": "{command} komutu OpenBot tarafından bulunamıyor. Komutun tam yolunu yazın.",
  "error.provider.customAgentCheckTimedOut": "Ajandan 20 saniye içinde yanıt gelmedi.",
  "error.provider.customAgentCheckStopped": "Ajan yanıt vermeden durdu.",
  "error.provider.customAgentProtocolVersion": "Ajan ACP {version} sürümünü kullanıyor. OpenBot 1. sürümü kullanır.",
  "error.provider.customAgentCheckFailed": "Ajan, ACP ajanı gibi yanıt vermedi.",
  "error.provider.customAgentRemoveBusy":
    "Bu özel ajanı kaldırmak için önce etkin turun ve kuyruğun bitmesini bekleyin.",
  "error.provider.customAgentNone": "Kayıtlı özel ajan yok.",
  "error.provider.customAgentMissing": "Bu özel ajan artık kayıtlı değil. Farklı bir model seçin.",
  "error.provider.customAgentSignIn": "Ajanın kendi komutuyla oturum açın, sonra tekrar deneyin.",
  "error.provider.customAgentsReadOnly":
    "Kayıtlı özel ajanlar OpenBot'un daha yeni bir sürümüyle yazılmış veya dosya okunamıyor. Değiştirmek için OpenBot'u güncelleyin.",
  "error.provider.customAgentNoSecureStorage":
    "Bu bilgisayarda güvenli depolama yok, bu yüzden ortam değerleri kaydedilemez. Onları kaldırıp tekrar deneyin.",
  "error.provider.customAgentNotSaved": "Bu özel ajan kayıtlı değil. Listeyi yenileyin ve yeniden deneyin.",
  "error.provider.customAgentWorkspaceOnly":
    "{reason}. “Yalnızca çalışma alanı” bunu engelliyor. “Tam erişim”i deneyin.",
  "error.provider.customAgentModelsNotListed": "{agent} modellerini listelemedi. {reason}",
  "error.provider.customAgentTooMany": "{count} özel ajandan fazlasını kaydedemezsiniz.",
  "error.provider.customAgentEnvValueMissing": "{name} değişkenine bir değer girin.",
  "error.provider.off": "{provider}, OpenBot'ta kapalı. Önce sağlayıcı ayarlarından açın.",
  "error.provider.inUse": "Bir ajan {provider} kullanıyor. Bu sağlayıcıyı kapatmadan önce ajanın modelini değiştirin.",
  "error.provider.useBusy":
    "Sağlayıcı denetiminin veya oturum açma işleminin bitmesini bekleyin, ardından tekrar deneyin.",
  "error.provider.useSettingsReadOnly":
    "Kayıtlı sağlayıcı ayarları okunamıyor. Bunları değiştirmeden önce OpenBot'u güncelleyin.",
  "error.provider.useChangeFailed": "OpenBot sağlayıcı ayarını değiştiremedi.",
  "error.provider.accountsUnsupported": "{provider} yalnızca bir hesap destekler.",
  "error.provider.accountPoolUnsupported":
    "{provider} ajanları hesaplar arasında paylaştıramaz. Her ajanın hesabını seçin.",
  "error.provider.accountNeedsConnection": "Başka bir hesap eklemeden önce {provider} sağlayıcısına bağlanın.",
  "error.provider.usageResetUnsupported": "{provider} kullanım sınırlarını sıfırlayamaz.",
  "error.provider.signOutUnsupported": "OpenBot {provider} oturumunun bağlantısını kesemiyor.",
  "error.provider.usageResetNotConnected": "Kullanımını sıfırlamadan önce bu {provider} hesabında yeniden oturum açın.",
  "error.provider.accountLimit": "{provider} en fazla {limit} hesap destekler.",
  "error.provider.accountNotFound": "Bu {provider} hesabı bu bilgisayarda yok. Yenileyip tekrar deneyin.",
  "error.provider.accountAlreadyAdded": "Bu {provider} hesabı zaten bağlı.",
  "error.provider.accountAlreadyAddedFromBrowser":
    "Google, zaten bağlı olan bir {provider} hesabıyla oturum açtı. Google, web tarayıcısında oturum açık olan hesabı kullanır. Başka bir hesap eklemek için Kodla hesap ekle'yi seçin, ardından Google sayfasında hesabı seçin.",
  "error.provider.accountDefault": "İlk {provider} hesabı kaldırılamaz.",
  "error.provider.accountUsesKey":
    "Bu {provider} hesabı kayıtlı API anahtarını kullanır ve oturum açma içermez. Anahtarı Sunucu ayarları → Sağlayıcılar bölümünde değiştirin.",
  "error.provider.accountNeedsKey":
    "Yeni bir {provider} hesabı için API anahtarı gerekir. Bu cihazda OpenBot'u güncelleyin, sonra hesabı yeniden ekleyin.",
  "error.provider.accountKeyRefused":
    "{provider} bu API anahtarını kabul etmedi. Anahtarı kontrol edin, sonra tekrar deneyin.",
  "error.provider.accountKeyUnreachable":
    "OpenBot, API anahtarını kontrol etmek için {provider} hizmetine ulaşamadı. İnternet bağlantısını kontrol edin, sonra tekrar deneyin.",
  "error.provider.accountKeySignedOut":
    "{provider} bu hesabın API anahtarını artık kabul etmiyor. Hesaba yeni bir anahtar verin.",
  "error.provider.accountInUse": "Bu hesabı kullanan bir ajan çalışıyor. Ajan durduğunda tekrar deneyin.",
  "error.provider.accountsReadOnly":
    "Kayıtlı sağlayıcı hesapları okunamıyor. Bunları değiştirmeden önce OpenBot'u güncelleyin.",
  "error.provider.accountSignedOut": "Bu {provider} hesabının oturumu kapalı. Tekrar oturum açın.",
  "error.provider.sessionSettingUnavailable": "Bu ayar mevcut sağlayıcı oturumunda kullanılamıyor.",
  "error.provider.sessionSettingInvalid": "Bu değer bu ayar için kullanılamıyor.",
  "error.provider.sessionSettingsBusy": "Bir oturum ayarını değiştirmeden önce mevcut turun bitmesini bekleyin.",
  "error.provider.sessionSettingsTimedOut": "Ajanın oturumu zamanında yanıt vermedi. Tekrar deneyin.",
  "error.provider.piOutdated": "Pi {version} çok eski. Yerel RPC ve MCP desteği için Pi 1.1.0 veya sonrasını yükleyin.",
  "error.provider.nativeMissing": "{provider} CLI yüklü değil. Ayarlar'dan indirin.",
  "error.provider.nativeNotStarted":
    "OpenBot yüklediğiniz {provider} uygulamasını buldu, ancak başlamadı. {provider} uygulamasını güncelleyin veya yeniden yükleyin, sonra tekrar deneyin.",
  "error.provider.nativeManagedNotStarted":
    "{provider} bu sunucuyu çalıştıran bilgisayarda başlamadı. OpenBot'u o bilgisayarda yeniden başlatın. Yine başlamazsa Yardım > Sorun bildir'i seçin.",
  "error.provider.nativeVersionUnreadable": "{provider} CLI sürümü okunamadı.",
  "error.provider.piSessionBusy": "Mevcut Pi turunun bitmesini bekleyin.",
  "error.provider.acpSessionBusy": "{provider} durdurulan turu hâlâ bitiriyor. Biraz sonra yeniden deneyin.",
  "error.provider.acpSettingsConflict":
    "OpenBot ayarlarını uygularken {provider} bu sohbeti değiştirdi. Tekrar deneyin.",
  "error.provider.acpSessionStale": "{provider} bu sohbetin en son sürümünü yükleyemedi. Mesajınızı yeniden gönderin.",
  "error.provider.acpModelNotOffered":
    "{provider} şu anda {model} modelini sunmuyor. Bu ajan için başka bir model seçip yeniden deneyin.",
  "error.provider.piStopped": "Pi çalışmıyor. Pi'yi bağlayıp tekrar deneyin.",
  "error.provider.piStartTimeout":
    "{provider} başlatılırken süre doldu. Tekrar denemek için {provider} sağlayıcısını yeniden başlatın.",
  "error.provider.piSessionMissing": "Pi oturum dosyası bu bilgisayarda yok.",
  "error.provider.piResumeCancelled": "Pi oturumu sürdürmeyi iptal etti. Tekrar deneyin.",
  "error.provider.piSessionIdentity": "Pi farklı bir oturum döndürdü. Kayıtlı oturum değiştirilmedi.",
  "error.provider.piExtensionFailed":
    "Pi bir uzantıyı yükleyemediği için durdu. Bu uzantıyı kaldırın veya güncelleyin, ardından tekrar deneyin. {detail}",
  "error.provider.piThreadStopped":
    "Pi bu turu bitirmeden beklenmedik şekilde durdu. Devam etmek için bir mesaj gönderin.",
  "error.provider.piModelInvalid": "Sağlayıcısını içeren bir Pi modeli seçin.",
  "error.provider.piToolInvalid": "Araç geçersiz bir sonuç döndürdü.",
  "error.provider.piSignIn": "Ana makinede Pi içinde /login komutunu kullanın. Oturum açma tamamlanınca Pi'yi kapatın.",
  "error.provider.museBusy": "Muse oturumu meşgul.",
  "error.provider.museStopped": "Muse istemcisi çalışmıyor.",
  "error.provider.museUnexpectedProvider": "Muse beklenmeyen bir model sağlayıcısı döndürdü.",
  "error.provider.museNoActiveTurn": "Muse'un yönlendirilecek etkin bir turu yok.",
  "error.provider.museInvalidProtocol": "Muse geçersiz bir protokol yanıtı döndürdü.",
  "error.provider.museNotStarted": "Muse başlamadı.",
  "error.provider.museNativeWindows": "Muse, Windows'ta yerel bir yürütülebilir dosya gerektirir.",
  "error.provider.museStartTimeout": "Muse başlatması zaman aşımına uğradı.",
  "error.provider.museStartStopped": "Muse başlatma sırasında durdu.",
  "error.provider.museProtocolVersion": "Desteklenmeyen Muse protokol sürümü.",
  "error.provider.museHistoryRequired": "Muse oturum geçmişini saklamalıdır.",
  "error.provider.museRequestUnsupported": "Desteklenmeyen Muse sunucu isteği.",
  "error.provider.museConnectionFailed":
    "Muse bağlantısı başarısız oldu. Kayıtlı geçmişini kurtarmak için konuşmayı sürdürün.",
  "error.provider.museChatStopped": "Muse bu yanıt sırasında durdu. Mesajınızı yeniden gönderin.",
  "error.provider.museUnknownSession": "Bilinmeyen Muse oturumu.",
  "error.provider.museInvalidToolResult": "Geçersiz OpenBot aracı sonucu.",
  "error.provider.museMcpRequired": "Muse oturum MCP sunucularını desteklemelidir.",
  "error.provider.museSessionMismatch": "Muse farklı bir oturum döndürdü.",
  "error.provider.museCompactRejected": "Muse sıkıştırmayı kabul etmedi.",
  "error.provider.museTurnMismatch": "Muse farklı bir tur döndürdü.",
  "error.provider.museHistoryMismatch": "Muse geçmişi oturumlar arasında karıştı.",
  "error.provider.museRecoveryFailed": "Muse eksik olayları kurtaramadı.",
  "error.provider.museHistoryStalled": "Muse geçmiş imleci ilerlemedi.",
  "error.provider.museApprovalUnavailable": "Muse bu onay yanıtını sunmadı.",
  "error.provider.museHistoryOwner": "Muse geçmişi başka bir oturuma ait.",
  "error.provider.museHistoryMissing": "Muse oturum geçmişini döndürmedi.",
  "error.provider.museEmptyInput": "Muse metin veya görsel gerektirir.",
  "error.provider.museMethodUnsupported": "Muse {method} yöntemini desteklemiyor.",
  "error.provider.museTurnFailed": "Muse turu başarısız oldu.",
  "error.provider.museModelUnavailable":
    "Muse bu modeli kullanamıyor. Muse, bu ajanın çalıştığı ülkede kullanılamıyor olabilir ya da bu hesabın modele erişimi olmayabilir. Başka bir model seçip yeniden deneyin.\n{detail}",
  "error.provider.museSavedKeyFailed":
    "Muse bu isteği tamamlayamadı. Muse oturum açmanızı değil, kayıtlı Meta API anahtarınızı kullanır. Anahtarı değiştirin veya oturum açmanızı kullanmak için Ayarlar'da kaldırın.\n{detail}",
  "error.provider.museProfileUnsupported":
    "Muse, harici araçlara erişim olmadan profil oluşturamaz. Profili oluşturmak için başka bir sağlayıcı kullanın, ardından ajan için Muse'u seçin.",
  "error.provider.museAuthUnverified":
    "Muse kimlik doğrulaması doğrulanmadı. Ana makinede bağlanın veya bir Meta API anahtarı ayarlayın.",
  "error.provider.museSignIn": "Devam etmek için ana makinede Muse'da oturum açın.",
  "error.provider.inceptionSignIn": "Devam etmek için bir Inception API anahtarı ekleyin.",
  "error.provider.deepseekSignIn": "Devam etmek için bir DeepSeek API anahtarı ekleyin.",
  "error.provider.openrouterKeyLimit":
    "Bu istek kayıtlı OpenRouter API anahtarının harcama sınırını aşıyor. OpenRouter'da Keys sayfasından sınırı kontrol edin.",
  "error.provider.openrouterInFlightBudget":
    "Etkin istekleriniz OpenRouter'ın geçici harcama sınırına ulaştı. Biraz bekleyip tekrar deneyin.",
  "error.provider.openrouterCreditLimit":
    "OpenRouter bu isteği reddetti. OpenRouter'da Keys bölümünden API anahtarının sınırını, Credits bölümünden bakiyenizi kontrol edin. Daha ucuz bir model de deneyebilirsiniz.",
  "error.provider.openrouterSignIn": "Devam etmek için bir OpenRouter API anahtarı ekleyin.",
  "error.provider.terminalLoginFailed":
    "Oturum açma terminali açılamadı. Bu ana makinede sağlayıcı CLI'sini açıp orada oturum açın, ardından sağlayıcıları yenileyin.",
  "error.provider.nativeArchiveInvalid": "Sağlayıcı indirmesi geçerli bir kurulum içermiyor.",
  "error.provider.nativeChecksum": "Sağlayıcı kurulumu bütünlük denetimini geçemedi.",
  "error.provider.registryUnavailable": "ACP kayıt defteri kullanılamıyor. Tekrar deneyin.",
  "error.provider.registryInvalid": "ACP kayıt defteri geçersiz veri döndürdü.",
  "error.provider.registryMissing": "Bu ajan ACP kayıt defterinde yok.",
  "error.provider.registryBusy": "Bu ajan için zaten bir kurulum sürüyor.",
  "error.provider.registryCancelled": "Ajan kurulumu iptal edildi.",
  "error.provider.registryPrerequisite": "Bu ajanı kurmadan önce ana makineye {tool} yükleyin.",
  "error.provider.registryBindingChanged": "Özel ajan kurulum sırasında değişti. Tekrar deneyin.",
  "error.provider.registryInstallFailed": "Ajan kurulumu başarısız oldu. Önceki kurulum değişmedi.",
  "error.provider.hermesInstallFailed": "Hermes Agent kurulmadı. Yeniden deneyin veya kurulum kılavuzunu kullanın.",
  "error.provider.hermesNeedsGitCurl": "Hermes Agent için git ve curl gerekir. Bunları kurun, sonra yeniden deneyin.",
  "error.provider.registryRemoveBusy":
    "Kaldırmadan önce ajan kurulumunun ve etkin ACP çalışmasının bitmesini bekleyin.",
} as const satisfies PartialTranslation<typeof source>;
