import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/notification";

export const messages = {
  "notification.needsInput": "Precisa da sua resposta.",
  "notification.needsApproval": "Aguardando sua aprovação.",
  "notification.needsBrowserStep": "Precisa que você conclua uma etapa no navegador.",
  "notification.waitsForSignIn": "Aguarda o login no {provider}.",
  "notification.needsApprovalFor": "Precisa da sua aprovação: {action}",
  "notification.finished": "Concluiu o trabalho.",
  "notification.workflowApproval": "Uma etapa aguarda sua aprovação.",
  "notification.workflowOutput": "Um fluxo de trabalho tem um novo resultado.",
  "notification.failed": "Parou por causa de um erro.",
  "notification.subagentFailed": "Um subagente parou com um erro.",
  "notification.subagentFailedFor": "Um subagente parou com um erro: {task}",
  "notification.channelTitle": "{agent} em {channel}",
  "notification.channelMessage": "Enviou uma mensagem.",
  "notification.usageLimit.title": "A conta {provider} atingiu o limite",
  "notification.usageLimit.body": {
    one: "{count} agente aguarda. O OpenBot tentará de novo mais tarde.",
    other: "{count} agentes aguardam. O OpenBot tentará de novo mais tarde.",
  },
  "notification.usageLimit.bodyResets": {
    one: "{count} agente aguarda. O limite é renovado {reset}.",
    other: "{count} agentes aguardam. O limite é renovado {reset}.",
  },
  "notification.machineAlert.disk": "{server}: disco {percent} cheio",
  "notification.machineAlert.memory": "{server}: memória {percent} em uso",
  "notification.machineAlert.cpu": "{server}: CPU {percent} ocupada",
  "notification.machineAlert.body":
    "Passou do nível de alerta de {level}. Veja Configurações do servidor > Armazenamento.",
  "notification.test": "As notificações estão ativas.",
  "notification.welcome": "O OpenBot avisa você aqui quando um agente precisar de você.",
  "notification.toast.region": "Notificações",
  "notification.toast.close": "Dispensar notificação",
} as const satisfies PartialTranslation<typeof source>;
