import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/import";

export const messages = {
  "error.import.manifestNotJson": "{manifest} içeriği geçerli JSON değil.",
  "error.import.notAgentExport": "{manifest} bir OpenBot ajanı dışa aktarım dosyası değil.",
  "error.import.newerExportSkill":
    "Bu dışa aktarım daha yeni bir dışa aktarma becerisiyle yapılmış. OpenBot'u güncelleyip tekrar deneyin.",
  "error.import.noAgents": "Dışa aktarımda hiç ajan yok.",
  "error.import.tooManyAgents": "Dışa aktarım {limit} üzerinde ajan içeriyor.",
  "error.import.tooManyChannels": "Dışa aktarım {limit} üzerinde kanal içeriyor.",
  "error.import.channelSkipped": "{name}: kanalın hiçbir ajanı dışa aktarımda olmadığı için kanal atlandı.",
  "error.import.membersLeftOut": "{name}: bu dışa aktarımda ajan olmayan üyeler atlandı.",
  "error.import.leadNotMember": "{name}: lider bir üye olmadığı için kanalın lideri yok.",
  "error.import.routineLimit": "{name}: yalnızca ilk {limit} rutin içe aktarılır.",
  "error.import.routineInvalid":
    "{name}: “{routine}” rutininin adı, metni veya zamanlaması geçersiz olduğu için atlandı.",
  "error.import.memoriesSkipped": "{name}: {skipped} anı boş veya {limit} karakterden uzun olduğu için atlandı.",
  "error.import.memoryLimit": "{name}: yalnızca ilk {limit} anı içe aktarılır.",
  "error.import.manifestMissing": "Dışa aktarım {manifest} içermeli.",
  "error.import.skillFolderMissing": "{name}: {skill} beceri klasörü SKILL.md içermiyor.",
  "error.import.avatarSkipped": "{name}: avatar, 512 KB altında bir PNG, JPEG veya WebP olmadığı için atlandı.",
  "error.import.exportClosed": "Dışa aktarım kapanmış. Onu yeniden seçin.",
  "error.import.agentNotInExport": "Seçimde dışa aktarımda olmayan bir ajan var.",
  "error.import.channelNotInExport": "Seçimde dışa aktarımda olmayan bir kanal var.",
  "error.import.serverAgentLimit": "Bir sunucuda en fazla {limit} ajan olabilir.",
  "error.import.exportChanged": "Dışa aktarım kontrol edildikten sonra değişti. Yeniden seçin.",
  "error.import.noMembersImported": "Ajanlarından hiçbiri içe aktarılmadı.",
  "error.import.leadNotImported": "{name}: lideri içe aktarılmadı; dolayısıyla lidersiz kaldı.",
  "error.import.routineSkipped": "{name}: “{routine}” rutini atlandı. {reason}",
  "error.import.fileRenamed": "{name}: {file} zaten var, bu yüzden bu kopya {saved} olarak kaydedildi.",
  "error.import.fileSkipped": "{name}: {file} dosyası atlanmış. {reason}",
  "error.import.chooseZip": ".zip dosyası seçin.",
  "error.import.unsafeFile": "Dışa aktarım güvensiz bir dosya içeriyor: {name}",
  "error.import.tooManyFiles": "Dışa aktarım en fazla {limit} dosya içermelidir.",
  "error.import.diskSpace":
    "{name}: dosyaları için {size} GB boş disk alanı gerekiyor, boş alan {free} GB. Yer açın, ardından ajanı yeniden içe aktarın.",
  "error.import.remoteExpandedTooLarge": "Dışa aktarım açıldığında 500 MB ve {limit} dosyanın altında olmalıdır.",
  "error.import.zipInvalid":
    "Seçilen dosya geçerli bir .zip değil. Grok Bot hâlâ kaydediyorsa bekleyin ve yeniden seçin.",
  "error.import.entryDamaged": "Dosya, dışa aktarımda bozuk.",
  "error.import.foldersSkipped":
    ".git ve node_modules klasörlerindeki {number} dosya dışarıda bırakıldı. Bir araç bunları yeniden oluşturabilir.",
  "error.import.empty": "Dışa aktarılan içerik boş.",
  "error.import.remoteZipTooLarge":
    "Katılınan bir sunucuya içe aktarmak için dışa aktarım 100 MB altında bir .zip olmalı.",
  "error.import.hostBusy": "Sunucu başka dışa aktarımları okuyor. Birkaç dakika sonra tekrar deneyin.",
  "error.import.uploadDiskSpace":
    "Dışa aktarım sunucuda {size} GB boş disk alanı gerektiriyor ve {free} GB boş. Sunucuda yer açın, ardından dışa aktarımı yeniden seçin.",
  "error.import.remoteZipTooLargeOldHost":
    "Bu sunucu en fazla 100 MB'lık bir dışa aktarım kabul ediyor. Daha büyük bir dışa aktarımı içe aktarmak için sunucudaki OpenBot'u güncelleyin.",
  "error.import.skillKept":
    "{name}: sunucuda “{skill}” becerisi zaten var, bu yüzden ajan o beceriyi kullanır. Bir yöneticiden onu güncellemesini isteyin.",
  "error.import.skillRenamed":
    '{name}: "{skill}" becerisinin adı başka bir becerinin adına çok benziyor, bu yüzden "{renamed}" olarak kaydedildi.',
  "error.import.transferRemoteTooLarge":
    "Katılınan bir sunucu için aktarım dosyası 100 MB'tan küçük olmalıdır. Çalışma alanı dosyalarını kapatın veya daha az ajan dışa aktarın.",
  "error.import.transferNotFile": "Bu dosya bir OpenBot aktarım dosyası değil.",
  "error.import.transferNewer":
    "Bu dosyayı OpenBot'un daha yeni bir sürümü oluşturdu. OpenBot'u güncelleyin ve tekrar deneyin.",
  "error.import.transferEmpty": "Dosyada hiç ajan ve ayar yok.",
  "error.import.transferTooLarge":
    "Bir aktarım dosyası 2 GB'tan ve 50.000 dosyadan küçük olmalıdır. Çalışma alanı dosyalarını kapatın veya daha az ajan dışa aktarın.",
  "error.import.transferOverLimit":
    "Bir aktarım dosyası 64 GB'tan ve 500.000 dosyadan küçük olmalıdır. Çalışma alanı dosyalarını kapatın veya daha az ajan dışa aktarın.",
  "error.import.transferHostUpdate":
    "Bu sunucu 2 GB'tan ve 50.000 dosyadan küçük aktarım dosyalarını kabul eder. Daha büyük bir dosya göndermek için sunucuyu güncelleyin.",
  "error.import.transferAgentInvalid": "Dosyadaki {number}. ajan geçersiz, bu yüzden atlanıyor.",
  "error.import.transferSettingsInvalid": "Dosyadaki uygulama ayarları geçersiz, bu yüzden içe aktarılmıyor.",
  "error.import.transferModelMissing":
    '{name}: "{model}" modeli burada henüz kullanılamıyor, bu yüzden ajan varsayılan modeli kullanıyor. Sağlayıcısı hazır olduğunda modeli yeniden seçin.',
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
  "error.import.transferFileBusy":
    "Başka bir program “{item}” öğesini kullanıyor, bu yüzden dışa aktarma onu okuyamıyor. O programı kapatın ve yeniden deneyin.",
  "error.import.transferFileNoAccess":
    "OpenBot'un “{item}” öğesini okuma izni yok. İzinleri değiştirin ve yeniden deneyin.",
  "error.import.transferFilePathLong":
    "“{item}” yolu çok uzun, bu yüzden dışa aktarma onu okuyamıyor. Yolu kısaltmak için taşıyın veya yeniden adlandırın, sonra yeniden deneyin.",
  "error.import.transferFileUnreadable":
    "Dışa aktarma “{item}” öğesini okuyamıyor. Onu kullanan programları kapatın veya bu klasörün dışına taşıyın, sonra yeniden deneyin.",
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
} as const satisfies PartialTranslation<typeof source>;
