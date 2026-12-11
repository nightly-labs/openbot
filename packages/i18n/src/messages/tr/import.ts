import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/import";

export const messages = {
  "import.count.agent": {
    one: "{count} adet ajan",
    other: "{count} adet ajan",
  },
  "import.count.channel": {
    one: "{count} adet kanal",
    other: "{count} adet kanal",
  },
  "import.count.skill": {
    one: "{count} adet beceri",
    other: "{count} adet beceri",
  },
  "import.count.routine": {
    one: "{count} adet rutin",
    other: "{count} adet rutin",
  },
  "import.count.memory": { one: "{count} bellek", other: "{count} bellek" },
  "import.count.file": {
    one: "{count} adet dosya",
    other: "{count} adet dosya",
  },
  "import.guide.title": "Ajanlarınızı Grok Bot'tan buraya getirin",
  "import.guide.lede":
    "Grok Bot'taki bir dışa aktarma ajanı; adları, talimatları, avatarları, becerileri, rutinleri, bellekleri ve eklediğiniz dosyaları tek bir .zip dosyasında toplar.",
  "import.guide.openFailed": "Dışa aktarma dosyası açılamadı",
  "import.guide.step1": "Grok Bot'a dışa aktarma ajanını ekleyin",
  "import.guide.setupLabel": "Dışa aktarma ajanını ekleme yolu",
  "import.guide.setupAgent": "Ajanı kurun",
  "import.guide.setupSkill": "Kurulumu kendiniz yapın",
  "import.guide.agentMeta": "Grok Bot ajanı · dışa aktarma becerisi var",
  "import.guide.openAgent": "Dışa aktarma ajanına git",
  "import.guide.agentNote": "Hazır ajanı Grok Bot sayfasından kurun. Dışa aktarma bu ajanı içermez.",
  "import.guide.skillCopied": "Beceri panoya kopyalandı",
  "import.guide.saveFile": "Dosya olarak kaydet…",
  "import.guide.skillNote":
    "Bu beceriyi Grok Bot'ta yeni bir ajana ekleyin; yalnızca dışa aktarma için kullanılır. Dışa aktarma bu beceriyi içermez.",
  "import.guide.step2": "Ona şu mesajı gönderin",
  "import.guide.copyMessage": "Mesajı panoya al",
  "import.guide.messageCopied": "Mesaj panoya kopyalandı",
  "import.guide.messageNote":
    "Çalışma alanı dosyalarını ekleyip ekleyemeyeceğini sorar, sonra .zip dosyasını İndirilenler klasörüne kaydeder.",
  "import.guide.step3": ".zip dosyasını belirleyin",
  "import.guide.reading": "Dışa aktarma okunuyor…",
  "import.guide.choose": "Dışa aktarma dosyasını seç",
  "import.guide.chooseNote": "Hiçbir şey değişmeden önce içindeki ajanları görürsünüz.",
  "import.guide.hermesLedeServer":
    "Her Hermes profili bir ajana dönüşür. Sunucudaki profilleri okuyun ya da Hermes'teki dışa aktarma becerisinin onları tek bir .zip dosyasına paketlemesini sağlayın.",
  "import.guide.hermesLedeExport":
    "Her Hermes profili bir ajana dönüşür. Hermes'teki dışa aktarma becerisi onları tek bir .zip dosyasına paketler.",
  "import.guide.setupServer": "Sunucuyu oku",
  "import.review.title": "{source} dışa aktarması",
  "import.review.exported": "Dışa aktarma: {date}",
  "import.review.fileSize": "Dosyalar: {size}",
  "import.review.noFiles": "Çalışma alanında dosya yok",
  "import.review.importAgents": "{agents} getir",
  "import.review.importBoth": "{agents} ile {channels} getir",
  "import.review.reading": "Dosya okunuyor…",
  "import.review.chooseAnother": "Başka seç",
  "import.review.startFailed": "İçe aktarma başlatılamadı",
  "import.review.warnings": "Bazı öğeler taşınmayacak",
  "import.review.agents": "Ajan listesi",
  "import.review.channels": "Kanal listesi",
  "import.review.selected": "{total} içinden {selected} seçildi",
  "import.review.importItem": "{name} içe aktar",
  "import.review.importing": "Getiriliyor…",
  "import.review.channelNeedsMember": "İçe aktarmak için ajanlarından en az birini seçin.",
  "import.review.channelWithout": "{names} dahil edilmeden içe aktarılır.",
  "import.review.nameExists": "{name} adlı bir ajan zaten var. İçe aktarma bir tane daha ekler.",
  "import.review.duplicatesTitle": "Aynı olan ajanlar da içe aktarılsın mı?",
  "import.review.duplicatesDescription":
    "Bu ajanlar bu sunucuda zaten var: {names}. İçe aktarma her birinin ikinci bir kopyasını ekler. Her kopya; kendi sohbetleri, dosyaları ve bellekleri olan ayrı bir ajandır.",
  "import.review.duplicatesConfirm": "Kopyalarıyla birlikte aktar",
  "import.result.title": "İçe aktarma bitti",
  "import.result.importedAgents": "{agents} aktarıldı",
  "import.result.importedBoth": "{agents} ile {channels} aktarıldı",
  "import.result.notImported": "{items} aktarılamadı.",
  "import.result.notImportedBoth": "{agents} ile {channels} aktarılamadı.",
  "import.result.imported": "Aktarıldı",
  "import.result.open": "{name} aç",
  "import.result.channel": "Kanal adı",
  "import.result.notImportedTitle": "Aktarılamayanlar",
  "import.result.warnings": "Bazı öğeler taşınmadı",
  "import.source.ledeServer": "OpenBot bunları sunucuya kopyalar. Bir şey değişmeden önce her öğeyi görürsünüz.",
  "import.source.hermesNoteServer":
    "Sunucudaki Hermes klasörünü okuyun ya da Hermes'ten bir .zip dosyası dışa aktarın.",
  "import.source.hermesNoteExport": "Hermes'ten bir .zip dosyası dışa aktarın.",
  "import.hermes.notFoundServer": "Bu sunucuda Hermes profili yok",
  "import.hermes.notFoundServerNote":
    "OpenBot, sunucunun Hermes klasörünü okur. Hermes'i bu bilgisayardan içe aktarmak için Hermes'ten bir .zip dosyası dışa aktarın.",
} as const satisfies PartialTranslation<typeof source>;
