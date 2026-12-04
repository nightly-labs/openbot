import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/mobile/widget";

export const messages = {
  "mobile.widget.needsYou.title": "Precisam de você",
  "mobile.widget.needsYou.inline": "Precisam de você: {number}",
  "mobile.widget.needsYou.clear": "Tudo em dia",
  "mobile.widget.needsYou.clearDetail": "Nenhum agente precisa de você agora.",
  "mobile.widget.state.approval": "Aprovação",
  "mobile.widget.state.question": "Pergunta",
  "mobile.widget.state.takeover": "Navegador",
  "mobile.widget.state.working": "Trabalhando",
  "mobile.widget.state.idle": "Inativo",
  "mobile.widget.updated": "Atualizado às {time}",
  "mobile.widget.agents.title": "Agentes",
  "mobile.widget.agents.empty": "Ainda não há agentes. Adicione um agente no OpenBot.",
  "mobile.widget.agents.first": "Primeiro agente fixado",
  "mobile.widget.agents.waiting": "Precisam de você: {names}",
  "mobile.widget.chats.title": "Conversas recentes",
  "mobile.widget.chats.noReply": "Ainda sem resposta.",
  "mobile.widget.routines.title": "Rotinas",
  "mobile.widget.routines.next": "Próxima rotina",
  "mobile.widget.routines.empty": "Nenhuma rotina agendada.",
  "mobile.widget.routines.failed": "A última execução falhou: {name}",
  "mobile.widget.locked.title": "O OpenBot está bloqueado",
  "mobile.widget.locked.detail": "Abra o OpenBot e desbloqueie-o para ver seus agentes.",
  "mobile.widget.signedOut.title": "Entre no OpenBot",
  "mobile.widget.signedOut.detail": "Entre para ver seus agentes aqui.",
} as const satisfies PartialTranslation<typeof source>;
