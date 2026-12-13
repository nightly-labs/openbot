import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/site";

export const messages = {
  "status.site.protectedTitle": "صفحة محمية",
  "status.site.passwordPrompt": "تحتاج هذه الصفحة إلى كلمة مرور.",
  "status.site.passwordLabel": "كلمة مرور الصفحة",
  "status.site.open": "فتح",
  "status.site.wrongPassword": "كلمة المرور غير صحيحة.",
  "status.site.unsupported": "لا يمكن لهذا المتصفح فتح هذه الصفحة.",
  "status.site.showPassword": "إظهار كلمة المرور",
  "status.site.hidePassword": "إخفاء كلمة المرور",
  "status.site.encryptedNote": "هذه الصفحة مشفّرة. لا يفتحها إلا كلمة المرور.",
  "status.site.publishDashboard": "هل تريد نشر أحدث إصدار من «{title}» لكل من لديه الرابط؟",
  "status.site.publishLockedDashboard": "هل تريد نشر أحدث إصدار من «{title}» بكلمة مرور؟",
  "status.site.stopDashboard": "هل تريد إيقاف نشر «{title}»؟",
  "status.site.deleteDashboard": "هل تريد حذف «{title}» لجميع الأعضاء؟ لا يمكنك التراجع عن هذا الإجراء.",
} as const satisfies PartialTranslation<typeof source>;
