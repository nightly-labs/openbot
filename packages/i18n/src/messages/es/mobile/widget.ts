import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/mobile/widget";

export const messages = {
  "mobile.widget.needsYou.title": "Te necesitan",
  "mobile.widget.needsYou.inline": "Te necesitan: {number}",
  "mobile.widget.needsYou.clear": "Todo al día",
  "mobile.widget.needsYou.clearDetail": "Ningún agente te necesita ahora.",
  "mobile.widget.state.approval": "Aprobación",
  "mobile.widget.state.question": "Pregunta",
  "mobile.widget.state.takeover": "Navegador",
  "mobile.widget.state.working": "Trabajando",
  "mobile.widget.state.idle": "Inactivo",
  "mobile.widget.updated": "Actualizado {time}",
  "mobile.widget.agents.title": "Agentes",
  "mobile.widget.agents.empty": "Aún no hay agentes. Añade un agente en OpenBot.",
  "mobile.widget.agents.first": "Primer agente fijado",
  "mobile.widget.agents.waiting": "Te necesitan: {names}",
  "mobile.widget.chats.title": "Chats recientes",
  "mobile.widget.chats.noReply": "Aún sin respuesta.",
  "mobile.widget.routines.title": "Rutinas",
  "mobile.widget.routines.next": "Próxima rutina",
  "mobile.widget.routines.empty": "No hay rutinas programadas.",
  "mobile.widget.routines.failed": "Falló la última ejecución: {name}",
  "mobile.widget.locked.title": "OpenBot está bloqueado",
  "mobile.widget.locked.detail": "Abre OpenBot y desbloquéalo para ver tus agentes.",
  "mobile.widget.signedOut.title": "Inicia sesión en OpenBot",
  "mobile.widget.signedOut.detail": "Inicia sesión para ver tus agentes aquí.",
} as const satisfies PartialTranslation<typeof source>;
