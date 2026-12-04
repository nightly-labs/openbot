import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/mobile/widget";

export const messages = {
  "mobile.widget.needsYou.title": "بانتظارك",
  "mobile.widget.needsYou.inline": "بانتظارك: {number}",
  "mobile.widget.needsYou.clear": "لا شيء بانتظارك",
  "mobile.widget.needsYou.clearDetail": "لا يوجد وكيل بانتظارك الآن.",
  "mobile.widget.state.approval": "موافقة",
  "mobile.widget.state.question": "سؤال",
  "mobile.widget.state.takeover": "المتصفح",
  "mobile.widget.state.working": "يعمل",
  "mobile.widget.state.idle": "خامل",
  "mobile.widget.updated": "تم التحديث {time}",
  "mobile.widget.agents.title": "الوكلاء",
  "mobile.widget.agents.empty": "لا يوجد وكلاء بعد. أضف وكيلًا في OpenBot.",
  "mobile.widget.agents.first": "أول وكيل مثبّت",
  "mobile.widget.agents.waiting": "بانتظارك: {names}",
  "mobile.widget.chats.title": "المحادثات الأخيرة",
  "mobile.widget.chats.noReply": "لا يوجد رد بعد.",
  "mobile.widget.routines.title": "المهام الدورية",
  "mobile.widget.routines.next": "المهمة الدورية التالية",
  "mobile.widget.routines.empty": "لا توجد مهام دورية مجدولة.",
  "mobile.widget.routines.failed": "فشل آخر تشغيل: {name}",
  "mobile.widget.locked.title": "OpenBot مقفل",
  "mobile.widget.locked.detail": "افتح OpenBot وألغِ قفله لرؤية وكلائك.",
  "mobile.widget.signedOut.title": "سجّل الدخول إلى OpenBot",
  "mobile.widget.signedOut.detail": "سجّل الدخول لرؤية وكلائك هنا.",
} as const satisfies PartialTranslation<typeof source>;
