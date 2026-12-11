import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/notification";

export const messages = {
  "notification.needsInput": "Girdinizi bekliyor.",
  "notification.needsApproval": "Onayınızı bekliyor.",
  "notification.needsBrowserStep": "Tarayıcıda bir adımı tamamlamanız gerekiyor.",
  "notification.waitsForSignIn": "{provider} oturumunun açılmasını bekliyor.",
  "notification.needsApprovalFor": "Onayınıza ihtiyaç duyuyor: {action}",
  "notification.finished": "Çalışmayı bitirdi.",
  "notification.workflowApproval": "Bir adım onayınızı bekliyor.",
  "notification.workflowOutput": "Bir iş akışının yeni bir sonucu var.",
  "notification.failed": "Hata nedeniyle durdu.",
  "notification.subagentFailed": "Bir alt ajan bir hatayla durdu.",
  "notification.subagentFailedFor": "Bir alt ajan bir hatayla durdu: {task}",
  "notification.channelTitle": "{channel} kanalında {agent}",
  "notification.channelMessage": "Bir mesaj gönderdi.",
  "notification.usageLimit.title": "{provider} hesabı sınırına ulaştı",
  "notification.usageLimit.body": {
    one: "{count} ajan bekliyor. OpenBot daha sonra tekrar deneyecek.",
    other: "{count} ajan bekliyor. OpenBot daha sonra tekrar deneyecek.",
  },
  "notification.usageLimit.bodyResets": {
    one: "{count} ajan bekliyor. Sıfırlanma: {reset}.",
    other: "{count} ajan bekliyor. Sıfırlanma: {reset}.",
  },
  "notification.machineAlert.disk": "{server}: disk {percent} dolu",
  "notification.machineAlert.memory": "{server}: bellek {percent} kullanımda",
  "notification.machineAlert.cpu": "{server}: CPU {percent} meşgul",
  "notification.machineAlert.body": "{level} uyarı seviyesi aşıldı. Sunucu ayarları > Depolama bölümüne bakın.",
  "notification.test": "Bildirimler sorunsuz çalışıyor.",
  "notification.welcome": "Bir ajanın size ihtiyacı olduğunda OpenBot bunu burada bildirir.",
  "notification.toast.region": "Bildirim alanı",
  "notification.toast.close": "Bildirimi gizle",
} as const satisfies PartialTranslation<typeof source>;
