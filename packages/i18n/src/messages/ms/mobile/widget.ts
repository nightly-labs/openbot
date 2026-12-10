import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/mobile/widget";

export const messages = {
  "mobile.widget.needsYou.title": "Perlukan anda",
  "mobile.widget.needsYou.inline": "Perlukan anda: {number}",
  "mobile.widget.needsYou.clear": "Semua selesai",
  "mobile.widget.needsYou.clearDetail": "Tiada ejen memerlukan anda sekarang.",
  "mobile.widget.state.approval": "Kelulusan",
  "mobile.widget.state.question": "Soalan",
  "mobile.widget.state.takeover": "Pelayar",
  "mobile.widget.state.working": "Bekerja",
  "mobile.widget.state.idle": "Melahu",
  "mobile.widget.updated": "Dikemas kini {time}",
  "mobile.widget.agents.title": "Ejen",
  "mobile.widget.agents.empty": "Belum ada ejen. Tambah ejen dalam OpenBot.",
  "mobile.widget.agents.first": "Ejen pertama disemat",
  "mobile.widget.agents.waiting": "Perlukan anda: {names}",
  "mobile.widget.chats.title": "Sembang terkini",
  "mobile.widget.chats.noReply": "Belum ada balasan.",
  "mobile.widget.routines.title": "Rutin",
  "mobile.widget.routines.next": "Rutin seterusnya",
  "mobile.widget.routines.empty": "Tiada rutin dirancang.",
  "mobile.widget.routines.failed": "Larian terakhir gagal: {name}",
  "mobile.widget.locked.title": "OpenBot dikunci",
  "mobile.widget.locked.detail": "Buka OpenBot dan buka kuncinya untuk melihat ejen anda.",
  "mobile.widget.signedOut.title": "Log masuk ke OpenBot",
  "mobile.widget.signedOut.detail": "Log masuk untuk melihat ejen anda di sini.",
} as const satisfies PartialTranslation<typeof source>;
