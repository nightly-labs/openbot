import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/mobile/widget";

export const messages = {
  "mobile.widget.needsYou.title": "Ti aspettano",
  "mobile.widget.needsYou.inline": "Ti aspettano: {number}",
  "mobile.widget.needsYou.clear": "Tutto a posto",
  "mobile.widget.needsYou.clearDetail": "Nessun agente ti aspetta ora.",
  "mobile.widget.state.approval": "Approvazione",
  "mobile.widget.state.question": "Domanda",
  "mobile.widget.state.takeover": "Browser",
  "mobile.widget.state.working": "Al lavoro",
  "mobile.widget.state.idle": "Inattivo",
  "mobile.widget.updated": "Aggiornato alle {time}",
  "mobile.widget.agents.title": "Agenti",
  "mobile.widget.agents.empty": "Ancora nessun agente. Aggiungi un agente in OpenBot.",
  "mobile.widget.agents.first": "Primo agente fissato",
  "mobile.widget.agents.waiting": "Ti aspettano: {names}",
  "mobile.widget.chats.title": "Chat recenti",
  "mobile.widget.chats.noReply": "Ancora nessuna risposta.",
  "mobile.widget.routines.title": "Routine",
  "mobile.widget.routines.next": "Prossima routine",
  "mobile.widget.routines.empty": "Nessuna routine pianificata.",
  "mobile.widget.routines.failed": "Ultima esecuzione non riuscita: {name}",
  "mobile.widget.locked.title": "OpenBot è bloccato",
  "mobile.widget.locked.detail": "Apri OpenBot e sbloccalo per vedere i tuoi agenti.",
  "mobile.widget.signedOut.title": "Accedi a OpenBot",
  "mobile.widget.signedOut.detail": "Accedi per vedere qui i tuoi agenti.",
} as const satisfies PartialTranslation<typeof source>;
