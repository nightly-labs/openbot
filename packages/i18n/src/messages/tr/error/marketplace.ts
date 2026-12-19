import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/marketplace";

export const messages = {
  "error.marketplace.timezoneInvalid": "Yerel saat dilimi geçerli değil.",
  "error.marketplace.installedAgentMissing": "Yüklenen ajan artık yok.",
  "error.marketplace.differentListing": "Bu yerel ajan, farklı bir pazaryeri ajanından yüklendi.",
  "error.marketplace.marketplaceAvatarInvalid": "Pazaryeri ajanının avatarı geçersiz.",
  "error.marketplace.shareCardInvalid": "Paylaşım kartı geçerli değil.",
  "error.marketplace.cannotPublish": "Bu ajan yayımlanamaz.",
  "error.marketplace.templateName": {
    one: "Bu ajana 1 ile {count} karakter arasında bir ad verin.",
    other: "Bu ajana 1 ile {count} karakter arasında bir ad verin.",
  },
  "error.marketplace.templateRole": {
    one: "Rol {count} karakterden uzun. Kısaltın.",
    other: "Rol {count} karakterden uzun. Kısaltın.",
  },
  "error.marketplace.templateNoInstructions": "Yayımlamadan önce bu ajana talimatlar ekleyin.",
  "error.marketplace.templateInstructions": {
    one: "Talimatlar {count} karakterden uzun. Kısaltın.",
    other: "Talimatlar {count} karakterden uzun. Kısaltın.",
  },
  "error.marketplace.templateAvatar": "Bu ajanın avatarı geçerli değil. Ajan ayarlarında yeniden seçin.",
  "error.marketplace.templateSkills": {
    one: "Bir ajanın yayımlayabileceği beceri sayısı en çok {count}. Bazılarını kaldırın.",
    other: "Bir ajanın yayımlayabileceği beceri sayısı en çok {count}. Bazılarını kaldırın.",
  },
  "error.marketplace.templateLocalSkills": {
    one: "Bir ajanın yayımlayabileceği yerel beceri sayısı en çok {count}. Bazılarını kaldırın.",
    other: "Bir ajanın yayımlayabileceği yerel beceri sayısı en çok {count}. Bazılarını kaldırın.",
  },
  "error.marketplace.templateSkill": '"{name}" becerisi yayımlanamaz. Adını ve SKILL.md dosyasını denetleyin.',
  "error.marketplace.templateRoutines": {
    one: "Bir ajanın yayımlayabileceği rutin sayısı en çok {count}. Bazılarını kaldırın.",
    other: "Bir ajanın yayımlayabileceği rutin sayısı en çok {count}. Bazılarını kaldırın.",
  },
  "error.marketplace.templateRoutine": {
    one: "“{name}” rutininin en fazla {count} karakterlik bir adı ve bir talimatı olmalı.",
    other: "“{name}” rutininin en fazla {count} karakterlik bir adı ve bir talimatı olmalı.",
  },
  "error.marketplace.templateRoutineNoName": "isimsiz",
  "error.marketplace.templateTooLarge":
    "Bu ajan yayımlanamayacak kadar büyük. Talimatlarını, becerilerini ya da rutinlerini kısaltın.",
  "error.marketplace.linkInvalid": "Ajan bağlantısı geçerli değil.",
  "error.marketplace.changedSinceOpened":
    "Bu ajan, siz açtıktan sonra değişti. Yeni sürümü incelemek için bağlantıyı yeniden açın.",
  "error.marketplace.avatarInvalid": "Ajan avatarı geçerli değil.",
  "error.marketplace.secretInName": "Yayımlamadan önce addaki gizli anahtarı veya e-posta adresini kaldırın.",
  "error.marketplace.secretInTitle": "Yayımlamadan önce başlıktaki gizli anahtarı veya e-posta adresini kaldırın.",
  "error.marketplace.secretInInstructions": "Yayımlamadan önce talimatlardan sırrı veya e-posta adresini kaldırın.",
  "error.marketplace.secretInRoutine": "Yayımlamadan önce “{name}” rutininden sırrı veya e-posta adresini kaldırın.",
  "error.marketplace.secretInSkill": "Yayımlamadan önce “{name}” becerisinden sırrı veya e-posta adresini kaldırın.",
  "error.marketplace.savedSecretInName":
    "Addaki bir kelime, OpenBot'un sakladığı bir parola veya başka bir gizli bilgiyle aynı ya da onu içeriyor. Bu kelimeyi veya bu gizli bilgiyi değiştirip yeniden yayımlayın.",
  "error.marketplace.savedSecretInTitle":
    "Başlıktaki bir kelime, OpenBot'un sakladığı bir parola veya başka bir gizli bilgiyle aynı ya da onu içeriyor. Bu kelimeyi veya bu gizli bilgiyi değiştirip yeniden yayımlayın.",
  "error.marketplace.savedSecretInInstructions":
    "Talimatlardaki bir kelime, OpenBot'un sakladığı bir parola veya başka bir gizli bilgiyle aynı ya da onu içeriyor. Bu kelimeyi veya bu gizli bilgiyi değiştirip yeniden yayımlayın.",
  "error.marketplace.savedSecretInRoutine":
    '"{name}" rutinindeki bir kelime, OpenBot\'un sakladığı bir parola veya başka bir gizli bilgiyle aynı ya da onu içeriyor. Bu kelimeyi veya bu gizli bilgiyi değiştirip yeniden yayımlayın.',
  "error.marketplace.savedSecretInSkill":
    '"{name}" becerisindeki bir kelime, OpenBot\'un sakladığı bir parola veya başka bir gizli bilgiyle aynı ya da onu içeriyor. Bu kelimeyi veya bu gizli bilgiyi değiştirip yeniden yayımlayın.',
  "error.marketplace.submissionInvalid": "Gönderi alanlarını kontrol edip tekrar deneyin.",
  "error.marketplace.submissionPrivate": "Göndermeden önce gizli bilgileri ve e-posta adreslerini kaldırın.",
  "error.marketplace.submissionConflict": "Başka bir değişiklik yapmadan önce gönderilerinizi yenileyin.",
  "error.marketplace.submissionVersion": "Yayımlanan sürümden daha yüksek bir sürüm girin.",
  "error.marketplace.listingLimit":
    "Her türden en fazla 5 öğe gönderebilirsiniz. Yeni bir sürüm göndermek için önceki bir gönderiyi açın.",
  "error.marketplace.submissionLimit": "Gönderi sınırına ulaştınız. Daha sonra tekrar deneyin.",
  "error.marketplace.submissionUnavailable": "İnceleme hizmeti kullanılamıyor. Daha sonra tekrar deneyin.",
  "error.marketplace.catalogLoadFailed": "Pazar yeri getirilemedi. Yeniden deneyin.",
  "error.marketplace.templateUnreadable": "Bu paylaşılan ajan okunamadı. Sahibi onu kaldırmış olabilir.",
} as const satisfies PartialTranslation<typeof source>;
