import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/import";

export const messages = {
  "error.import.manifestNotJson": "{manifest} geçerli bir JSON değil.",
  "error.import.notAgentExport": "{manifest} bir OpenBot ajan dışa aktarımı değil.",
  "error.import.newerExportSkill":
    "Bu dışa aktarım daha yeni bir dışa aktarma becerisi tarafından yapıldı. OpenBot'u güncelleyip tekrar deneyin.",
  "error.import.noAgents": "Dışa aktarım hiçbir ajan içermiyor.",
  "error.import.tooManyAgents": "Dışa aktarım {limit} ajandan fazlasını içeriyor.",
  "error.import.tooManyChannels": "Dışa aktarım {limit} kanaldan fazlasını içeriyor.",
  "error.import.channelSkipped": "{name}: kanaldaki ajanların hiçbiri dışa aktarımda bulunmadığından kanal atlandı.",
  "error.import.membersLeftOut": "{name}: bu dışa aktarımda ajan olmayan üyeler dışarıda bırakıldı.",
  "error.import.leadNotMember": "{name}: lider bir üye değil, bu yüzden kanalın lideri yok.",
  "error.import.routineLimit": "{name}: yalnızca ilk {limit} rutin içe aktarıldı.",
  "error.import.routineInvalid": '{name}: adı, metni veya zamanlaması geçersiz olduğu için "{routine}" rutini atlandı.',
  "error.import.memoriesSkipped": "{name}: boş veya {limit} karakterden uzun olduğu için {skipped} bellek atlandı.",
  "error.import.memoryLimit": "{name}: yalnızca ilk {limit} bellek içe aktarıldı.",
  "error.import.manifestMissing": "Dışa aktarım {manifest} içermelidir.",
  "error.import.skillFolderMissing": "{name}: {skill} beceri klasöründe SKILL.md yok.",
  "error.import.avatarSkipped": "{name}: 512 KB altında bir PNG, JPEG veya WebP olmadığı için avatar atlandı.",
  "error.import.exportClosed": "Dışa aktarım artık açık değil. Yeniden seçin.",
  "error.import.agentNotInExport": "Seçim, dışa aktarımda olmayan bir ajanı belirtiyor.",
  "error.import.channelNotInExport": "Seçim, dışa aktarımda olmayan bir kanalı belirtiyor.",
  "error.import.serverAgentLimit": "Bir sunucuda en fazla {limit} ajan bulunabilir.",
  "error.import.exportChanged": "Dışa aktarım denetlendikten sonra değişti. Yeniden seçin.",
  "error.import.noMembersImported": "Ajanlarının hiçbiri içe aktarılmadı.",
  "error.import.leadNotImported": "{name}: lideri içe aktarılmadı, bu yüzden lideri yok.",
  "error.import.routineSkipped": '{name}: "{routine}" rutini atlandı. {reason}',
  "error.import.fileRenamed": "{name}: {file} zaten mevcut, bu nedenle bu kopya {saved} olarak kaydedildi.",
  "error.import.fileSkipped": "{name}: {file} dosyası atlandı. {reason}",
  "error.import.chooseZip": "Bir .zip dosyası seçin.",
  "error.import.unsafeFile": "Dışa aktarım güvenli olmayan bir dosya içeriyor: {name}",
  "error.import.tooManyFiles": "Dışa aktarım en fazla {limit} dosya içermelidir.",
  "error.import.diskSpace":
    "{name}: dosyaları için {size} GB boş disk alanı gerekiyor, boş alan {free} GB. Yer açın, ardından ajanı yeniden içe aktarın.",
  "error.import.remoteExpandedTooLarge": "Dışa aktarım açıldığında 500 MB ve {limit} dosyanın altında olmalıdır.",
  "error.import.zipInvalid":
    "Seçilen dosya geçerli bir .zip değil. Grok Bot dosyayı hâlâ kaydediyorsa bekleyip yeniden seçin.",
  "error.import.entryDamaged": "Dosya, dışa aktarımda bozuk.",
  "error.import.foldersSkipped":
    ".git ve node_modules klasörlerindeki {number} dosya dışarıda bırakıldı. Bir araç bunları yeniden oluşturabilir.",
  "error.import.empty": "Dışa aktarım boş.",
  "error.import.remoteZipTooLarge":
    "Katılınan bir sunucuya içe aktarmak için dışa aktarım 100 MB altında bir .zip olmalıdır.",
  "error.import.hostBusy": "Sunucu diğer dışa aktarımları okuyor. Birkaç dakika sonra tekrar deneyin.",
  "error.import.uploadDiskSpace":
    "Dışa aktarım sunucuda {size} GB boş disk alanı gerektiriyor ve {free} GB boş. Sunucuda yer açın, ardından dışa aktarımı yeniden seçin.",
  "error.import.remoteZipTooLargeOldHost":
    "Bu sunucu en fazla 100 MB'lık bir dışa aktarım kabul ediyor. Daha büyük bir dışa aktarımı içe aktarmak için sunucudaki OpenBot'u güncelleyin.",
  "error.import.skillKept":
    '{name}: sunucu zaten "{skill}" becerisine sahip, bu yüzden ajan bu beceriyi kullanıyor. Bir yöneticiden güncellemesini isteyin.',
  "error.import.skillRenamed":
    '{name}: "{skill}" becerisinin adı başka bir becerinin adına çok benziyor, bu yüzden "{renamed}" olarak kaydedildi.',
  "error.import.hermesNoProfiles":
    "Bu klasörde Hermes profili yok. config.yaml veya SOUL.md dosyasını barındıran Hermes klasörünü seçin.",
  "error.import.hermesClosed": "Hermes profilleri artık açık değil. Yeniden okuyun.",
  "error.import.hermesProfileMissing": "Seçim, okunmamış bir Hermes profilini belirtiyor.",
  "error.import.hermesSoulLong":
    "{name}: SOUL.md {limit} karakterden uzun olduğundan yönergeler yalnızca başlangıç kısmını korur. Tam dosya imported/hermes/SOUL.md konumundadır.",
  "error.import.hermesSkillSkipped": '{name}: "{skill}" becerisi atlandı. {reason}',
  "error.import.hermesSkillCodeAdded":
    "Profiller okunduğunda bulunmayan kod içeriyor. İzin vermek için profilleri yeniden okuyun.",
  "error.import.hermesLinkNotSaved":
    "{name}: OpenBot bu profilden hangi ajanın geldiğini kaydedemedi, bu yüzden sonraki içe aktarma onu yeni bir ajan olarak ekler.",
  "error.import.transferRemoteTooLarge":
    "Katılınan bir sunucu için aktarım dosyası 100 MB'tan küçük olmalıdır. Çalışma alanı dosyalarını kapatın veya daha az ajan dışa aktarın.",
  "error.import.transferNotFile": "Bu dosya bir OpenBot aktarım dosyası değil.",
  "error.import.transferNewer":
    "Bu dosyayı OpenBot'un daha yeni bir sürümü oluşturdu. OpenBot'u güncelleyin ve tekrar deneyin.",
  "error.import.transferEmpty": "Dosyada hiç ajan ve ayar yok.",
  "error.import.transferTooLarge":
    "Bir aktarım dosyası 2 GB'tan ve 50.000 dosyadan küçük olmalıdır. Çalışma alanı dosyalarını kapatın veya daha az ajan dışa aktarın.",
  "error.import.transferAgentInvalid": "Dosyadaki {number}. ajan geçersiz, bu yüzden atlanıyor.",
  "error.import.transferSettingsInvalid": "Dosyadaki uygulama ayarları geçersiz, bu yüzden içe aktarılmıyor.",
  "error.import.transferModelMissing":
    '{name}: "{model}" modeli burada henüz kullanılamıyor, bu yüzden ajan varsayılan modeli kullanıyor. Sağlayıcısı hazır olduğunda modeli yeniden seçin.',
  "error.import.transferAgentSettingSkipped": "{name}: ajanın bir ayarı uygulanmadı. {reason}",
  "error.import.transferChannelInstructionsCut":
    "{name}: yeni bir kanal en fazla {limit} karakter alabildiğinden, kanal yönergelerinin yalnızca ilk {limit} karakteri dosyada yer alıyor.",
  "error.import.transferSettingSkipped": "{name} içe aktarılmadı. {reason}",
  "error.import.transferRunsSkipped": '{name}: "{routine}" rutininin çalıştırma geçmişi içe aktarılmadı.',
  "error.import.transferSharedSkillsSkipped": "Paylaşılan beceriler okunamadı, bu yüzden dosyada değiller.",
  "error.import.transferSharedSkillsNotAdded": "Dosyadaki paylaşılan beceriler bu sunucuya eklenemedi.",
  "error.import.transferMemberPreferencesSkipped": {
    one: "{count} üyenin seçimleri kaydedilemedi.",
    other: "{count} üyenin seçimleri kaydedilemedi.",
  },
  "error.import.transferSharedSkillExists":
    "Bu sunucuda bu ada ve farklı dosyalara sahip paylaşılan bir beceri zaten var.",
  "error.import.transferServerPreferencesSkipped": {
    one: "Dosyadaki {count} sunucu tercihi burada geçerli değil, bu yüzden içe aktarılmaz.",
    other: "Dosyadaki {count} sunucu tercihi burada geçerli değil, bu yüzden içe aktarılmaz.",
  },
  "error.import.transferRoutineFlowSkipped": "İçe aktarma bir rutin akışını dışarıda bıraktı. {reason}",
  "error.import.transferCustomAgentCommand":
    '{name}: özel ajanlar bir komut çalıştırdıkları için içe aktarılmaz. "{command}" komutunu kontrol edin ve ajanı Ayarlar\'da yeniden ekleyin.',
  "error.import.transferSkillLimit":
    "{name}: bir ajan en fazla {limit} beceriye sahip olabildiği için {total} becerisinden yalnızca ilk {limit} tanesi dosyada.",
  "error.import.transferFilesGone": "Dışa aktarma sürerken {number} dosya silindi, bu yüzden dosyada değiller.",
  "error.import.transferProviderKey": "{name}: API anahtarını Ayarlar'da yeniden girin.",
  "error.import.transferAgentEnv": "{name}: {names} değerlerini Ayarlar'da yeniden girin.",
  "error.import.transferMcpValues":
    "{name}: MCP sunucusu kapalı olarak eklendi. Komutunu kontrol edin, değerlerini ve tam adresini yeniden girin, ardından Pazaryeri, Uygulamalar bölümünde açın.",
  "error.import.transferMcpSignIn":
    "{name}: uygulama kapalı olarak eklendi. Yeniden bağlayın, ardından Pazaryeri, Uygulamalar bölümünde açın.",
  "error.import.transferValuesCleared":
    "{name}: bağımsız değişkenlerinden veya adresinden gizli bilgi içerebilecek değerler kaldırıldı. Bunları Ayarlar'da yeniden girin.",
  "error.import.transferSharedKept":
    "Paylaşılan klasördeki {number} dosya zaten burada, bu yüzden oldukları gibi korunuyor.",
  "error.import.transferPartSkipped":
    "Dosyanın bazı bölümleri içe aktarılamadı. Diğer bölümler bu sunucuda, bu yüzden dosyayı yeniden içe aktarmayın.",
  "error.import.transferChannelInvalid": "Dosyadaki {number}. kanal geçersiz, bu yüzden atlanıyor.",
  "error.import.transferChannelLimit": "Dosyada yalnızca ilk {limit} kanal yer alıyor.",
  "error.import.transferWorkflowInvalid": "Dosyadaki bir iş akışı geçersiz, bu yüzden atlanıyor.",
  "error.import.transferRoutineWebhook":
    "{name}: “{routine}” rutininin yeni bir webhook adresi var. Rutini açın, yeni bir gizli anahtar oluşturun ve ikisini de gönderene verin.",
  "error.import.transferWorkflowWebhook":
    "{name}: iş akışının yeni bir webhook adresine ihtiyacı var. İş akışını açın, adresi yeniden oluşturun ve gönderene verin.",
  "error.import.transferWorkflowConnection":
    "{name}: burada bağladıktan sonra iş akışının Slack, Discord veya Telegram bağlantısını yeniden seçin.",
  "error.import.transferWorkflowNewer":
    "{name}: bazı adımlar OpenBot'un daha yeni bir sürümünü gerektiriyor. Kilitli notlar olarak saklandılar.",
  "error.import.transferWorkflowNewerSettings":
    "{name}: bazı ayarlar OpenBot'un daha yeni bir sürümünü gerektiriyor. İş akışını açın ve adımlarını inceleyin.",
  "error.import.transferWorkflowPaused":
    "İçe aktarılan iş akışları duraklatıldı. Her iş akışını inceleyin, ardından sürdürün.",
  "error.import.transferHistorySkipped": "{name}: dosyadaki sohbet geçmişi geçersiz olduğundan içe aktarılmadı.",
  "error.import.transferChatsSkipped": {
    one: "{name}: {count} sohbet içe aktarılmadı.",
    other: "{name}: {count} sohbet içe aktarılmadı.",
  },
  "error.import.transferLocalScripts":
    "{name}: Bu ajan için “Yerel betikler” açıktı. Dosyaya güveniyorsanız ayarlarından yeniden açın.",
  "error.import.transferAgentNewChats":
    "{name}: Bu ajan için “Ajan yeni sohbetler başlatır” açıktı. Dosyaya güveniyorsanız ayarlarından yeniden açın.",
  "error.import.transferAlwaysAllow":
    "{name}: diğer bilgisayarda bu ajana her zaman izin vermiştiniz. Burada siz tekrar izin verene kadar önce sorar.",
  "error.import.transferFolders":
    "{name}: çalışma alanının dışında {number} klasör kullanıyordu. Bunları ayarlarındaki Klasörler bölümünden yeniden ekleyin.",
  "error.import.transferPartsClosed": "Sunucuyla aktarım durdu. Tekrar deneyin.",
  "error.import.transferPartInvalid": "Aktarım dosyasının bir bölümü düzgün ulaşmadı. Tekrar deneyin.",
  "error.import.transferStepFailed": "Bu sunucu bunu kaydetmedi.",
  "error.import.transferNoSpace": "Sunucuda bu aktarım dosyası için yeterli boş disk alanı yok.",
} as const satisfies PartialTranslation<typeof source>;
