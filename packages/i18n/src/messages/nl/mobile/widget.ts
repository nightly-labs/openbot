import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/mobile/widget";

export const messages = {
  "mobile.widget.needsYou.title": "Wacht op jou",
  "mobile.widget.needsYou.inline": "Wacht op jou: {number}",
  "mobile.widget.needsYou.clear": "Alles afgehandeld",
  "mobile.widget.needsYou.clearDetail": "Geen agent wacht nu op jou.",
  "mobile.widget.state.approval": "Goedkeuring",
  "mobile.widget.state.question": "Vraag",
  "mobile.widget.state.takeover": "Browser",
  "mobile.widget.state.working": "Bezig",
  "mobile.widget.state.idle": "Inactief",
  "mobile.widget.updated": "Bijgewerkt om {time}",
  "mobile.widget.agents.title": "Agents",
  "mobile.widget.agents.empty": "Nog geen agents. Voeg een agent toe in OpenBot.",
  "mobile.widget.agents.first": "Eerste vastgezette agent",
  "mobile.widget.agents.waiting": "Wacht op jou: {names}",
  "mobile.widget.chats.title": "Recente chats",
  "mobile.widget.chats.noReply": "Nog geen antwoord.",
  "mobile.widget.routines.title": "Routines",
  "mobile.widget.routines.next": "Volgende routine",
  "mobile.widget.routines.empty": "Geen routines gepland.",
  "mobile.widget.routines.failed": "Laatste uitvoering mislukt: {name}",
  "mobile.widget.locked.title": "OpenBot is vergrendeld",
  "mobile.widget.locked.detail": "Open OpenBot en ontgrendel het om je agents te zien.",
  "mobile.widget.signedOut.title": "Log in bij OpenBot",
  "mobile.widget.signedOut.detail": "Log in om je agents hier te zien.",
} as const satisfies PartialTranslation<typeof source>;
