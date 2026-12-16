import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/host";

export const messages = {
  "error.host.iceServersMissing": "Signal remoto non ha fornito i server ICE.",
  "error.host.keyRotationUnavailable": "Questo server non può cambiare la chiave senza il servizio account.",
  "error.host.keyRotationRefused":
    "Il servizio account non ha accettato la nuova chiave del server. La chiave attuale resta in uso.",
  "error.host.webRtcNotConfigured": "Il servizio host WebRTC non è stato configurato.",
  "error.host.runtimeNotInstalled": "Il runtime del desktop remoto non è installato.",
  "error.host.setupUnavailable": "L’impostazione dei permessi non è disponibile.",
  "error.host.accountChangedDuringUpdate":
    "L’account con cui hai effettuato l’accesso è cambiato durante l’aggiornamento di questo server.",
  "error.host.nameBeforePublish": "Prima di pubblicare questo OpenBot, assegnagli un nome.",
  "error.host.memberNotFound": "Questo membro remoto non esiste.",
  "error.host.publishBeforeInvite": "Prima di creare un invito, rendi pubblico questo OpenBot.",
  "error.host.teamAccessUnavailable": "Il tuo accesso al team non è disponibile.",
  "error.host.ownerIdentityUnavailable": "L’identità del proprietario dell’host non è disponibile.",
  "error.host.reserveAddressFailed": "Impossibile riservare l’indirizzo pubblico.",
  "error.host.publishFailed": "Pubblicazione di questo OpenBot non riuscita.",
  "error.host.mobileConnectPublishFailed": "Pubblicazione di questo OpenBot per Mobile Connect non riuscita.",
  "error.host.mobileConnectHostChanged": "L’host di Mobile Connect è cambiato. Riprova.",
  "error.host.mobileConnectHostMismatch": "Il tuo account ha un'altra chiave per questo server. Riprova.",
  "error.host.noServer": "Questo computer non ha alcun server da modificare.",
  "error.host.identityLocalOnly":
    "Il nome e il logo del server possono essere modificati solo sul computer su cui è in esecuzione.",
  "error.host.timezoneInvalid": "Questo fuso orario non è noto.",
  "error.host.signalHomeUnknown": "Questo server Signal non è disponibile.",
  "error.host.turnLimitInvalid": "Questo limite di thread non è valido.",
  "error.host.agentLimitInvalid": "Questo limite di agenti non è valido.",
  "error.host.maintenanceInterrupted":
    "Manutenzione dell’host interrotta. Verifica l’applicazione e reimposta lo stato dell’host prima di riprovare.",
  "error.host.updateFailed":
    "Aggiornamento dell’host non riuscito durante {phase}. Verifica proprietà del bundle, firma, stato dei tenant e spazio libero su disco prima di reimpostare lo stato.",
  "error.host.tenantsNotIdle": "I tenant non sono rimasti inattivi per cinque minuti entro due ore.",
  "error.host.tenantShutdownTimeout":
    "L’arresto dei tenant è scaduto. Non è stata avviata nessuna sostituzione dell’applicazione.",
  "error.host.tenantHealthMissing":
    "I report sullo stato dei tenant mancano o non sono integri dopo il riavvio. Esamina le sessioni dei tenant prima di un altro aggiornamento.",
  "error.host.sharedInstructionsInvalid": "Questo testo non è valido o è troppo lungo.",
  "error.host.personalityInvalid": "Questo stile di risposta non è noto.",
} as const satisfies PartialTranslation<typeof source>;
