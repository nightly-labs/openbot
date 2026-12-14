import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/notification";

export const messages = {
  "notification.needsInput": "Serve il tuo input.",
  "notification.needsApproval": "Serve la tua approvazione.",
  "notification.needsBrowserStep": "Ha bisogno che tu completi un passaggio nel browser.",
  "notification.waitsForSignIn": "Attende l’accesso a {provider}.",
  "notification.needsApprovalFor": "Serve la tua approvazione: {action}",
  "notification.finished": "Lavoro terminato.",
  "notification.workflowApproval": "Un passaggio attende la tua approvazione.",
  "notification.workflowOutput": "Un flusso di lavoro ha un nuovo risultato.",
  "notification.failed": "Si è fermato con un errore.",
  "notification.subagentFailed": "Un subagente si è fermato per un errore.",
  "notification.subagentFailedFor": "Un subagente si è fermato per un errore: {task}",
  "notification.channelTitle": "{agent} in {channel}",
  "notification.channelMessage": "Ha inviato un messaggio.",
  "notification.usageLimit.title": "L’account {provider} ha raggiunto il limite",
  "notification.usageLimit.body": {
    one: "{count} agente aspetta. OpenBot riproverà più tardi.",
    other: "{count} agenti aspettano. OpenBot riproverà più tardi.",
  },
  "notification.usageLimit.bodyResets": {
    one: "{count} agente è in attesa. Si azzera {reset}.",
    other: "{count} agenti sono in attesa. Si azzera {reset}.",
  },
  "notification.machineAlert.disk": "{server}: disco pieno ({percent})",
  "notification.machineAlert.memory": "{server}: memoria in uso ({percent})",
  "notification.machineAlert.cpu": "{server}: CPU occupata ({percent})",
  "notification.machineAlert.body":
    "Ha superato la soglia di avviso di {level}. Vedi Impostazioni server > Archiviazione.",
  "notification.test": "Le notifiche sono attive.",
  "notification.welcome": "Quando un agente ha bisogno di te, OpenBot ti avvisa qui.",
  "notification.toast.region": "Notifiche",
  "notification.toast.close": "Chiudi la notifica",
} as const satisfies PartialTranslation<typeof source>;
