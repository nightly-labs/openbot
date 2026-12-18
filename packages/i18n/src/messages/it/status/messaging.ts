import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/messaging";

export const messages = {
  "status.messaging.working": "Me ne sto occupando…",
  "status.messaging.queued": "In attesa che finisca una richiesta precedente. La risposta arriva qui.",
  "status.messaging.busy": "Ci sono troppe richieste in coda. Riprova più tardi.",
  "status.messaging.requestRefused":
    "Un messaggio di {name} non ha raggiunto l'agente perché c'erano troppe richieste in attesa. Invialo di nuovo quando l'agente è libero.",
  "status.messaging.failed": "OpenBot non è riuscito a completare questa richiesta. I dettagli sono sull’host OpenBot.",
  "status.messaging.stalled":
    "L’agente non ha mostrato progressi per molto tempo, quindi OpenBot ha terminato questa richiesta. Invia di nuovo il messaggio.",
  "status.messaging.noAnswer": "OpenBot ha terminato senza una risposta scritta.",
  "status.messaging.answerNotPosted":
    "L’agente ha finito, ma OpenBot non ha potuto confermare che la risposta sia stata pubblicata qui. Se non la vedi, invia di nuovo il messaggio.",
  "status.messaging.answerNotConfirmed":
    "OpenBot non ha potuto confermare che questa risposta sia stata pubblicata, quindi la persona potrebbe non averla ricevuta.",
  "status.messaging.noAgent":
    "Qui non c’è ancora nessun agente in grado di rispondere. Aggiungi lo Slack Orchestrator da OpenBot.",
  "status.messaging.delegated": "Un membro del team ci sta lavorando. La risposta arriva qui.",
  "status.messaging.delegatedBehindOtherWork":
    "Un collega inizierà appena finisce il lavoro in corso. La risposta arriva qui.",
  "status.messaging.delegatedTo": "Il collega {agent} ci sta lavorando. La risposta arriva qui.",
  "status.messaging.delegatedToBusy":
    "Il collega {agent} inizierà appena finisce il lavoro in corso. La risposta arriva qui.",
  "status.messaging.stopped": "Fermato.",
  "status.messaging.stop": "Ferma",
  "status.messaging.approvalTitle": "OpenBot chiede l’approvazione per continuare.",
  "status.messaging.approvalTitleTeammate": "Il collega {agent} chiede l'approvazione per continuare.",
  "status.messaging.approvalCommand": "Esegui un comando",
  "status.messaging.approvalFileChange": "Modificare file",
  "status.messaging.approvalPermissions": "Ottieni più permessi",
  "status.messaging.approve": "Consenti",
  "status.messaging.deny": "Nega",
  "status.messaging.approvedBy": "Approvata da {user}.",
  "status.messaging.deniedBy": "Negata da {user}.",
  "status.messaging.answeredOnHost": "Risposto sull’host OpenBot.",
  "status.messaging.requestInactive": "Questa richiesta non è più valida.",
  "status.messaging.onlyRequester": "Solo {user} può farlo. Può rispondere anche l’host OpenBot.",
  "status.messaging.hostOnly": "Solo l’host OpenBot può rispondere a questa richiesta.",
  "status.messaging.filesSkipped": "Non sono stati inviati alcuni file: {names}.",
  "status.messaging.orchestratorName": "Slack Orchestrator",
  "status.messaging.orchestratorTitle": "Risponde in Slack e interpella il team",
  "status.messaging.discordNoAgent":
    "Qui non c’è ancora nessun agente in grado di rispondere. Aggiungi il Discord Orchestrator da OpenBot.",
  "status.messaging.discordOrchestratorName": "Discord Orchestrator",
  "status.messaging.discordOrchestratorTitle": "Risponde in Discord e interpella il team",
  "status.messaging.integrationsSection": "Integrazioni",
  "status.messaging.signInReceived": "OpenBot ha ricevuto l’installazione di Slack. Puoi chiudere questa scheda.",
  "status.messaging.signInUnknown":
    "OpenBot non ha avviato questa installazione di Slack. Avviala di nuovo in OpenBot.",
  "status.messaging.telegramNoAgent":
    "Qui non c’è ancora nessun agente in grado di rispondere. In OpenBot vai su Marketplace > App > Telegram e premi Aggiungi agente.",
  "status.messaging.telegramLinked":
    "OpenBot è collegato a questa chat. Per interpellare gli agenti, menziona {bot} oppure rispondi a un messaggio di OpenBot.",
  "status.messaging.telegramNotLinked":
    "OpenBot non è collegato a questa chat. Per collegarlo, apri l’app OpenBot, vai su Marketplace → App → Telegram e seleziona «Aggiungi a un gruppo» o «Apri una chat diretta».",
  "status.messaging.telegramLinkTaken":
    "Un altro account OpenBot è collegato a questa chat. Per collegarla al tuo OpenBot, prima scollegala nell’altro account: Marketplace → App → Telegram → «Disconnetti».",
  "status.messaging.telegramLinkLimit":
    "Questo server OpenBot ha il numero massimo di chat Telegram. Per collegare questa chat, scollega un’altra chat in OpenBot: Marketplace → App → Telegram.",
  "status.messaging.telegramLinkExpired":
    "Questo link è scaduto o è già stato usato. In OpenBot, vai su Marketplace → App → Telegram e seleziona di nuovo «Apri una chat diretta» o «Aggiungi a un gruppo».",
  "status.messaging.telegramLinkFailed":
    "OpenBot non è riuscito a collegare questa chat. Attendi qualche minuto. Poi, in OpenBot, vai su Marketplace → App → Telegram e seleziona di nuovo «Aggiungi a un gruppo» o «Apri una chat diretta».",
  "status.messaging.telegramLinkRefusedGroup":
    "OpenBot non è riuscito a collegare questo gruppo. Cause possibili: il link è scaduto, il server OpenBot ha il numero massimo di chat oppure un altro account OpenBot è collegato a questo gruppo. In OpenBot, vai su Marketplace → App → Telegram e seleziona di nuovo «Aggiungi a un gruppo».",
  "status.messaging.telegramOrchestratorName": "Telegram Orchestrator",
  "status.messaging.telegramOrchestratorTitle": "Risponde in Telegram e interpella il team",
  "status.messaging.whatsappNoAgent":
    "Nessun agente può ancora rispondere qui. Aggiungi il WhatsApp Orchestrator in OpenBot.",
  "status.messaging.whatsappApprovalMenu": "Rispondi 1 per approvare o 2 per rifiutare.",
  "status.messaging.whatsappStopMenu": "Rispondi «stop» per interrompere.",
  "status.messaging.whatsappPairingCode":
    "Questo numero risponde solo alle persone autorizzate dal proprietario. Dai questo codice al proprietario: {code}",
  "status.messaging.whatsappPairingApproved": "Ora puoi inviare richieste a questo numero.",
  "status.messaging.whatsappOwnChat": "Messaggio a te stesso",
  "status.messaging.whatsappWelcomeOwn":
    "👋 *OpenBot è collegato*\n\nScrivi qui per chiedere ai tuoi agenti. Il WhatsApp Orchestrator risponde o passa il lavoro all'agente giusto.\n\nInvia *stop* per fermare una richiesta.",
  "status.messaging.whatsappWelcomeDedicated":
    "👋 *OpenBot è collegato*\n\nLe persone che autorizzi in OpenBot ora possono scrivere a questo numero. Una persona nuova riceve un codice: approvalo in OpenBot, in Richieste.\n\nInvia *stop* per fermare una richiesta.",
  "status.messaging.whatsappOtherOpenBot":
    "Un altro OpenBot è collegato a questo numero WhatsApp, quindi puoi ricevere due risposte. Per risolvere, apri Dispositivi collegati in WhatsApp sul telefono ed esci dall’OpenBot che non usi.",
  "status.messaging.whatsappPaused":
    "OpenBot non risponde qui per 10 minuti: sono arrivati troppi messaggi in poco tempo. Se un altro OpenBot è collegato a questo numero, apri Dispositivi collegati in WhatsApp sul telefono ed esci dall’OpenBot che non usi.",
  "status.messaging.whatsappNotDelivered":
    "WhatsApp non ha accettato questa risposta, quindi la persona non l’ha ricevuta.",
  "status.messaging.whatsappPartlyDelivered":
    "WhatsApp non ha accettato tutta questa risposta, quindi la persona ne ha ricevuto solo una parte.",
  "status.messaging.whatsappOrchestratorName": "WhatsApp Orchestrator",
  "status.messaging.whatsappOrchestratorTitle": "Risponde su WhatsApp e consulta il team",
} as const satisfies PartialTranslation<typeof source>;
