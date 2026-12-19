import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/marketplace";

export const messages = {
  "error.marketplace.timezoneInvalid": "Il fuso orario locale è errato.",
  "error.marketplace.installedAgentMissing": "L’agente installato non esiste più.",
  "error.marketplace.differentListing": "Questo agente locale è stato installato da un altro agente del marketplace.",
  "error.marketplace.marketplaceAvatarInvalid": "L'avatar dell'agente del marketplace non è valido.",
  "error.marketplace.shareCardInvalid": "La scheda da condividere non è valida.",
  "error.marketplace.cannotPublish": "Non è possibile pubblicare questo agente.",
  "error.marketplace.templateName": {
    one: "Assegna a questo agente un nome da 1 a {count} caratteri.",
    other: "Assegna a questo agente un nome da 1 a {count} caratteri.",
  },
  "error.marketplace.templateRole": {
    one: "Il ruolo supera {count} carattere. Accorcialo.",
    other: "Il ruolo supera {count} caratteri. Accorcialo.",
  },
  "error.marketplace.templateNoInstructions": "Aggiungi istruzioni a questo agente prima di pubblicarlo.",
  "error.marketplace.templateInstructions": {
    one: "Le istruzioni superano {count} carattere. Accorciale.",
    other: "Le istruzioni superano {count} caratteri. Accorciale.",
  },
  "error.marketplace.templateAvatar":
    "L’avatar di questo agente non è valido. Sceglilo di nuovo nelle impostazioni dell’agente.",
  "error.marketplace.templateSkills": {
    one: "Un agente può pubblicare al massimo {count} skill. Rimuovine qualcuna.",
    other: "Un agente può pubblicare al massimo {count} skill. Rimuovine qualcuna.",
  },
  "error.marketplace.templateLocalSkills": {
    one: "Un agente può pubblicare al massimo {count} skill locale. Rimuovine qualcuna.",
    other: "Un agente può pubblicare al massimo {count} skill locali. Rimuovine qualcuna.",
  },
  "error.marketplace.templateSkill":
    'La skill "{name}" non può essere pubblicata. Controlla il suo nome e il suo SKILL.md.',
  "error.marketplace.templateRoutines": {
    one: "Un agente può pubblicare al massimo {count} routine. Rimuovine qualcuna.",
    other: "Un agente può pubblicare al massimo {count} routine. Rimuovine qualcuna.",
  },
  "error.marketplace.templateRoutine": {
    one: "La routine «{name}» richiede un nome di al massimo {count} carattere e un'istruzione.",
    other: "La routine «{name}» richiede un nome di al massimo {count} caratteri e un'istruzione.",
  },
  "error.marketplace.templateRoutineNoName": "privo di nome",
  "error.marketplace.templateTooLarge":
    "Questo agente è troppo grande da pubblicare. Riduci le sue istruzioni, skill o routine.",
  "error.marketplace.linkInvalid": "Il link dell’agente non è valido.",
  "error.marketplace.changedSinceOpened":
    "Questo agente è cambiato dopo che l'hai aperto. Apri di nuovo il link per vedere la nuova versione.",
  "error.marketplace.avatarInvalid": "L’avatar dell’agente non è valido.",
  "error.marketplace.secretInName": "Rimuovi il segreto o l’indirizzo email dal nome prima di pubblicare.",
  "error.marketplace.secretInTitle": "Rimuovi il segreto o l’indirizzo email dal titolo prima di pubblicare.",
  "error.marketplace.secretInInstructions":
    "Rimuovi il segreto o l’indirizzo email dalle istruzioni prima di pubblicare.",
  "error.marketplace.secretInRoutine":
    'Rimuovi il segreto o l’indirizzo email dalla routine "{name}" prima di pubblicare.',
  "error.marketplace.secretInSkill": "Rimuovi il segreto o l'indirizzo email dalla skill «{name}» prima di pubblicare.",
  "error.marketplace.savedSecretInName":
    "Una parola nel nome è una password o un altro segreto che OpenBot conserva, o ne contiene uno. Cambia quella parola o quel segreto, poi pubblica di nuovo.",
  "error.marketplace.savedSecretInTitle":
    "Una parola nel titolo è una password o un altro segreto che OpenBot conserva, o ne contiene uno. Cambia quella parola o quel segreto, poi pubblica di nuovo.",
  "error.marketplace.savedSecretInInstructions":
    "Una parola nelle istruzioni è una password o un altro segreto che OpenBot conserva, o ne contiene uno. Cambia quella parola o quel segreto, poi pubblica di nuovo.",
  "error.marketplace.savedSecretInRoutine":
    "Una parola nella routine «{name}» è una password o un altro segreto che OpenBot conserva, o ne contiene uno. Cambia quella parola o quel segreto, poi pubblica di nuovo.",
  "error.marketplace.savedSecretInSkill":
    "Una parola nella skill «{name}» è una password o un altro segreto che OpenBot conserva, o ne contiene uno. Cambia quella parola o quel segreto, poi pubblica di nuovo.",
  "error.marketplace.submissionInvalid": "Controlla i campi della proposta e riprova.",
  "error.marketplace.submissionPrivate": "Rimuovi i segreti e gli indirizzi email prima di inviare.",
  "error.marketplace.submissionConflict": "Aggiorna le tue proposte prima di apportare altre modifiche.",
  "error.marketplace.submissionVersion": "Inserisci una versione successiva a quella pubblicata.",
  "error.marketplace.listingLimit":
    "Puoi inviare fino a 5 elementi per tipo. Apri una proposta esistente per inviare una nuova versione.",
  "error.marketplace.submissionLimit": "Hai raggiunto il limite di invii. Riprova più tardi.",
  "error.marketplace.submissionUnavailable": "Il servizio di revisione non è disponibile. Riprova più tardi.",
  "error.marketplace.catalogLoadFailed": "Impossibile caricare il marketplace. Riprova.",
  "error.marketplace.templateUnreadable":
    "Impossibile leggere questo agente condiviso. Forse il suo proprietario lo ha rimosso.",
} as const satisfies PartialTranslation<typeof source>;
