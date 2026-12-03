import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/mobile/widget";

export const messages = {
  "mobile.widget.needsYou.title": "Seni bekliyor",
  "mobile.widget.needsYou.inline": "Seni bekliyor: {number}",
  "mobile.widget.needsYou.clear": "Bekleyen yok",
  "mobile.widget.needsYou.clearDetail": "Şu an seni bekleyen agent yok.",
  "mobile.widget.state.approval": "Onay",
  "mobile.widget.state.question": "Soru",
  "mobile.widget.state.takeover": "Tarayıcı",
  "mobile.widget.state.working": "Çalışıyor",
  "mobile.widget.state.idle": "Boşta",
  "mobile.widget.updated": "{time} itibarıyla güncellendi",
  "mobile.widget.agents.title": "Agent'lar",
  "mobile.widget.agents.empty": "Henüz agent yok. OpenBot'ta bir agent ekle.",
  "mobile.widget.agents.first": "İlk sabitlenmiş agent",
  "mobile.widget.agents.waiting": "Seni bekliyor: {names}",
  "mobile.widget.chats.title": "Son sohbetler",
  "mobile.widget.chats.noReply": "Henüz yanıt yok.",
  "mobile.widget.routines.title": "Rutinler",
  "mobile.widget.routines.next": "Sonraki rutin",
  "mobile.widget.routines.empty": "Planlanmış rutin yok.",
  "mobile.widget.routines.failed": "Son çalıştırma başarısız: {name}",
  "mobile.widget.locked.title": "OpenBot kilitli",
  "mobile.widget.locked.detail": "Agent'larını görmek için OpenBot'u aç ve kilidini kaldır.",
  "mobile.widget.signedOut.title": "OpenBot'ta oturum aç",
  "mobile.widget.signedOut.detail": "Agent'larını burada görmek için oturum aç.",
} as const satisfies PartialTranslation<typeof source>;
