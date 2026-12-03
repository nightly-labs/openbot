import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/mobile/widget";

export const messages = {
  "mobile.widget.needsYou.title": "Braucht dich",
  "mobile.widget.needsYou.inline": "Braucht dich: {number}",
  "mobile.widget.needsYou.clear": "Alles erledigt",
  "mobile.widget.needsYou.clearDetail": "Kein Agent braucht dich gerade.",
  "mobile.widget.state.approval": "Freigabe",
  "mobile.widget.state.question": "Frage",
  "mobile.widget.state.takeover": "Browser",
  "mobile.widget.state.working": "In Arbeit",
  "mobile.widget.state.idle": "Bereit",
  "mobile.widget.updated": "Aktualisiert {time}",
  "mobile.widget.agents.title": "Agenten",
  "mobile.widget.agents.empty": "Noch keine Agenten. Füge in OpenBot einen Agenten hinzu.",
  "mobile.widget.agents.first": "Erster angehefteter Agent",
  "mobile.widget.agents.waiting": "Braucht dich: {names}",
  "mobile.widget.chats.title": "Letzte Chats",
  "mobile.widget.chats.noReply": "Noch keine Antwort.",
  "mobile.widget.routines.title": "Routinen",
  "mobile.widget.routines.next": "Nächste Routine",
  "mobile.widget.routines.empty": "Keine Routinen geplant.",
  "mobile.widget.routines.failed": "Letzter Lauf fehlgeschlagen: {name}",
  "mobile.widget.locked.title": "OpenBot ist gesperrt",
  "mobile.widget.locked.detail": "Öffne OpenBot und entsperre es, um deine Agenten zu sehen.",
  "mobile.widget.signedOut.title": "Bei OpenBot anmelden",
  "mobile.widget.signedOut.detail": "Melde dich an, um deine Agenten hier zu sehen.",
} as const satisfies PartialTranslation<typeof source>;
