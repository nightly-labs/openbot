import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/mobile/link";

export const messages = {
  "mobile.link.connectFailed": "OpenBot non ha potuto collegarsi. Riprova.",
  "mobile.link.invite.signInTitle": "Accedi per entrare in questo server",
  "mobile.link.invite.signInDescription":
    "Scansiona il codice QR in OpenBot sul tuo computer. Poi potrai controllare l’invito.",
  "mobile.link.invite.cancel": "Rifiuta l’invito",
  "mobile.link.pairing.title": "Connetti questo telefono",
  "mobile.link.pairing.alreadySignedIn":
    "Hai già effettuato l’accesso. Esci in Impostazioni prima di connettere un altro account.",
  "mobile.link.pairing.description": "Continua solo se hai richiesto questo link Mobile Connect dal tuo desktop.",
  "mobile.link.pairing.accountService":
    "Questo link si collega al servizio account su {origin}, non al servizio account di OpenBot.",
  "mobile.link.pairing.connect": "Collega",
  "mobile.link.plugin.title": "Vai alla pagina del plugin",
  "mobile.link.plugin.description": "Visualizza questo plugin sul sito di OpenBot.",
  "mobile.link.plugin.openFailed": "Non è stato possibile aprire la pagina del plugin.",
  "mobile.link.plugin.view": "Mostra il plugin",
  "mobile.link.email.title": "Apri questa email su un computer",
  "mobile.link.email.description":
    "La pagina Email è in OpenBot sul tuo computer. Puoi anche aprire l’email in un browser.",
  "mobile.link.email.browser": "Apri nel browser",
  "mobile.link.email.openFailed": "Impossibile aprire l’email nel browser.",
  "mobile.link.unavailable.title": "Link non valido o scaduto",
  "mobile.link.unavailable.description":
    "Questo link non è valido, non è più disponibile o non è supportato su mobile.",
  "mobile.link.unavailable.home": "Vai alla home",
  "mobile.link.template.signInTitle": "Per aggiungere questo agente, accedi",
  "mobile.link.template.signInDescription":
    "Scansiona il codice QR in OpenBot sul tuo computer. Poi potrai controllare l’agente prima di aggiungerlo.",
  "mobile.link.template.loading": "Caricamento dell’agente…",
  "mobile.link.template.creator": "Creato da {name}",
  "mobile.link.template.section.instructions": "Istruzioni per l’agente",
  "mobile.link.template.section.skills": "Skill",
  "mobile.link.template.section.noSkills": "Nessuna skill presente.",
  "mobile.link.template.section.routines": "Routine",
  "mobile.link.template.section.noRoutines": "Nessuna routine presente.",
  "mobile.link.template.skill.local": "Skill locale (solo il file SKILL.md)",
  "mobile.link.template.skill.marketplace": "Skill del marketplace, versione {version}",
  "mobile.link.template.server.title": "Aggiungi a un server",
  "mobile.link.template.server.footer": "Sono elencati solo i server di cui sei proprietario o admin.",
  "mobile.link.template.server.updateRequired": "Per aggiungere agenti condivisi, aggiorna OpenBot su questo server.",
  "mobile.link.template.server.none":
    "Devi essere proprietario o admin di un server per aggiungere un agente condiviso.",
  "mobile.link.template.install.action": "Aggiungi l’agente",
  "mobile.link.template.install.pending": "Aggiunta…",
  "mobile.link.template.install.failed": "Impossibile aggiungere l’agente.",
  "mobile.link.template.notFound.title": "Non è stato trovato nessun agente",
  "mobile.link.template.notFound.description":
    "Questo agente condiviso non esiste o il suo autore ne ha annullato la pubblicazione.",
  "mobile.link.template.error.title": "Impossibile caricare l’agente",
  "mobile.link.template.error.loadFailed": "Impossibile leggere l’agente condiviso. Riprova.",
  "mobile.link.template.error.unsupported":
    "Questo server non può aggiungere agenti condivisi. Aggiorna OpenBot sul computer che esegue il server.",
} as const satisfies PartialTranslation<typeof source>;
