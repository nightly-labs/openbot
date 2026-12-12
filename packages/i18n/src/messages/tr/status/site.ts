import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/site";

export const messages = {
  "status.site.protectedTitle": "Korumalı sayfa",
  "status.site.passwordPrompt": "Bu sayfa bir parola gerektiriyor.",
  "status.site.passwordLabel": "Sayfa parolası",
  "status.site.open": "Aç",
  "status.site.wrongPassword": "Parola doğru değil.",
  "status.site.unsupported": "Bu tarayıcı bu sayfayı açamıyor.",
  "status.site.showPassword": "Parolayı göster",
  "status.site.hidePassword": "Parolayı gizle",
  "status.site.encryptedNote": "Bu sayfa şifrelenmiştir. Yalnızca parola onu açabilir.",
  "status.site.publishDashboard": "“{title}” sayfasının son sürümü bağlantıya sahip herkes için yayımlansın mı?",
  "status.site.publishLockedDashboard": "“{title}” sayfasının son sürümü parolayla yayımlansın mı?",
  "status.site.stopDashboard": "“{title}” yayından kaldırılsın mı?",
  "status.site.deleteDashboard": "“{title}” tüm üyeler için silinsin mi? Bu işlem geri alınamaz.",
} as const satisfies PartialTranslation<typeof source>;
