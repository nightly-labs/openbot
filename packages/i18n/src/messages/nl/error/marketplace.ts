import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/marketplace";

export const messages = {
  "error.marketplace.timezoneInvalid": "De lokale tijdzone is ongeldig.",
  "error.marketplace.installedAgentMissing": "De geïnstalleerde agent bestaat niet meer.",
  "error.marketplace.differentListing": "Deze lokale agent is geïnstalleerd vanuit een andere agent op de marktplaats.",
  "error.marketplace.marketplaceAvatarInvalid": "De avatar van de agent op de marktplaats is ongeldig.",
  "error.marketplace.shareCardInvalid": "De deelkaart is ongeldig.",
  "error.marketplace.cannotPublish": "Deze agent kan niet worden gepubliceerd.",
  "error.marketplace.templateName": {
    one: "Geef deze agent een naam van 1 tot {count} teken.",
    other: "Geef deze agent een naam van 1 tot {count} tekens.",
  },
  "error.marketplace.templateRole": {
    one: "De rol is langer dan {count} teken. Maak hem korter.",
    other: "De rol is langer dan {count} tekens. Maak hem korter.",
  },
  "error.marketplace.templateNoInstructions": "Voeg instructies toe aan deze agent voordat je hem publiceert.",
  "error.marketplace.templateInstructions": {
    one: "De instructies zijn langer dan {count} teken. Maak ze korter.",
    other: "De instructies zijn langer dan {count} tekens. Maak ze korter.",
  },
  "error.marketplace.templateAvatar":
    "De avatar van deze agent is niet geldig. Kies hem opnieuw in de instellingen van de agent.",
  "error.marketplace.templateSkills": {
    one: "Een agent kan maximaal {count} vaardigheid publiceren. Verwijder er een paar.",
    other: "Een agent kan maximaal {count} vaardigheden publiceren. Verwijder er een paar.",
  },
  "error.marketplace.templateLocalSkills": {
    one: "Een agent kan maximaal {count} lokale vaardigheid publiceren. Verwijder er een paar.",
    other: "Een agent kan maximaal {count} lokale vaardigheden publiceren. Verwijder er een paar.",
  },
  "error.marketplace.templateSkill":
    "De vaardigheid “{name}” kan niet worden gepubliceerd. Controleer de naam en de SKILL.md.",
  "error.marketplace.templateRoutines": {
    one: "Een agent kan maximaal {count} routine publiceren. Verwijder er een paar.",
    other: "Een agent kan maximaal {count} routines publiceren. Verwijder er een paar.",
  },
  "error.marketplace.templateRoutine": {
    one: "De routine “{name}” heeft een naam van maximaal {count} teken en een instructie nodig.",
    other: "De routine “{name}” heeft een naam van maximaal {count} tekens en een instructie nodig.",
  },
  "error.marketplace.templateRoutineNoName": "zonder naam",
  "error.marketplace.templateTooLarge":
    "Deze agent is te groot om te publiceren. Maak de instructies, vaardigheden of routines korter.",
  "error.marketplace.linkInvalid": "De link naar de agent is ongeldig.",
  "error.marketplace.changedSinceOpened":
    "Deze agent is gewijzigd nadat je hem hebt geopend. Open de link opnieuw om de nieuwe versie te bekijken.",
  "error.marketplace.avatarInvalid": "De avatar van de agent is ongeldig.",
  "error.marketplace.secretInName": "Verwijder het geheim of e-mailadres uit de naam voordat je publiceert.",
  "error.marketplace.secretInTitle": "Verwijder het geheim of e-mailadres uit de titel voordat je publiceert.",
  "error.marketplace.secretInInstructions":
    "Verwijder het geheim of e-mailadres uit de instructies voordat je publiceert.",
  "error.marketplace.secretInRoutine":
    "Verwijder het geheim of e-mailadres uit de routine “{name}” voordat je publiceert.",
  "error.marketplace.secretInSkill":
    "Verwijder het geheim of e-mailadres uit de vaardigheid “{name}” voordat je publiceert.",
  "error.marketplace.savedSecretInName":
    "Een woord in de naam is een wachtwoord of ander geheim dat OpenBot bewaart, of bevat er een. Wijzig dat woord of dat geheim en publiceer opnieuw.",
  "error.marketplace.savedSecretInTitle":
    "Een woord in de titel is een wachtwoord of ander geheim dat OpenBot bewaart, of bevat er een. Wijzig dat woord of dat geheim en publiceer opnieuw.",
  "error.marketplace.savedSecretInInstructions":
    "Een woord in de instructies is een wachtwoord of ander geheim dat OpenBot bewaart, of bevat er een. Wijzig dat woord of dat geheim en publiceer opnieuw.",
  "error.marketplace.savedSecretInRoutine":
    "Een woord in de routine “{name}” is een wachtwoord of ander geheim dat OpenBot bewaart, of bevat er een. Wijzig dat woord of dat geheim en publiceer opnieuw.",
  "error.marketplace.savedSecretInSkill":
    "Een woord in de vaardigheid “{name}” is een wachtwoord of ander geheim dat OpenBot bewaart, of bevat er een. Wijzig dat woord of dat geheim en publiceer opnieuw.",
  "error.marketplace.submissionInvalid": "Controleer de velden en probeer het opnieuw.",
  "error.marketplace.submissionPrivate": "Verwijder geheimen en e-mailadressen voordat je de inzending verstuurt.",
  "error.marketplace.submissionConflict": "Vernieuw je inzendingen voordat je nog een wijziging aanbrengt.",
  "error.marketplace.submissionVersion": "Voer een hogere versie in dan de gepubliceerde versie.",
  "error.marketplace.listingLimit":
    "Je kunt maximaal 5 items per type indienen. Open een eerdere inzending om een nieuwe versie in te dienen.",
  "error.marketplace.submissionLimit": "Je hebt de limiet voor inzendingen bereikt. Probeer het later opnieuw.",
  "error.marketplace.submissionUnavailable": "De beoordelingsdienst is niet beschikbaar. Probeer het later opnieuw.",
  "error.marketplace.catalogLoadFailed": "De marktplaats kon niet worden geladen. Probeer het opnieuw.",
  "error.marketplace.templateUnreadable":
    "Deze gedeelde agent kon niet worden gelezen. De eigenaar heeft hem misschien verwijderd.",
} as const satisfies PartialTranslation<typeof source>;
