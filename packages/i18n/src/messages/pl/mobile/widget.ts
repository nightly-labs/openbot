import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/mobile/widget";

export const messages = {
  "mobile.widget.needsYou.title": "Czeka na Ciebie",
  "mobile.widget.needsYou.inline": "Czeka na Ciebie: {number}",
  "mobile.widget.needsYou.clear": "Wszystko załatwione",
  "mobile.widget.needsYou.clearDetail": "Żaden agent teraz na Ciebie nie czeka.",
  "mobile.widget.state.approval": "Zgoda",
  "mobile.widget.state.question": "Pytanie",
  "mobile.widget.state.takeover": "Przeglądarka",
  "mobile.widget.state.working": "Pracuje",
  "mobile.widget.state.idle": "Bezczynny",
  "mobile.widget.updated": "Zaktualizowano {time}",
  "mobile.widget.agents.title": "Agenci",
  "mobile.widget.agents.empty": "Nie masz jeszcze agentów. Dodaj agenta w OpenBot.",
  "mobile.widget.agents.first": "Pierwszy przypięty agent",
  "mobile.widget.agents.waiting": "Czeka na Ciebie: {names}",
  "mobile.widget.chats.title": "Ostatnie czaty",
  "mobile.widget.chats.noReply": "Brak odpowiedzi.",
  "mobile.widget.routines.title": "Rutyny",
  "mobile.widget.routines.next": "Następna rutyna",
  "mobile.widget.routines.empty": "Brak zaplanowanych rutyn.",
  "mobile.widget.routines.failed": "Ostatnie uruchomienie nie powiodło się: {name}",
  "mobile.widget.locked.title": "OpenBot jest zablokowany",
  "mobile.widget.locked.detail": "Otwórz OpenBot i odblokuj go, aby zobaczyć agentów.",
  "mobile.widget.signedOut.title": "Zaloguj się do OpenBot",
  "mobile.widget.signedOut.detail": "Zaloguj się, aby zobaczyć tu swoich agentów.",
} as const satisfies PartialTranslation<typeof source>;
