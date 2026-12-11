import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/site";

export const messages = {
  "error.site.absolutePath": "Indica il percorso assoluto della directory del sito.",
  "error.site.rootSymlink": "I link simbolici non sono ammessi nei siti ospitati.",
  "error.site.notDirectory": "L’origine del sito deve essere una cartella.",
  "error.site.outsideWorkspace": "Il sito deve stare nel workspace di questo agente oppure in OpenBot Shared.",
  "error.site.packageJsonInvalid": "Il file package.json del sito non è valido.",
  "error.site.astroServerOutput": "Astro deve usare l’output statico.",
  "error.site.astroAdapter": "Gli adapter server di Astro e l’integrazione React non sono ammessi.",
  "error.site.astroApiRoutes": "Le route API e le azioni server di Astro non sono consentite.",
  "error.site.astroMiddleware": "Il middleware di Astro e il codice sorgente del server non sono ammessi.",
  "error.site.astroNotBuilt": "Compila prima il progetto Astro. La sua cartella dist/ esistente è necessaria.",
  "error.site.astroDistNotDirectory": "La dist/ di Astro deve essere una cartella reale.",
  "error.site.astroDistOutside": "La cartella dist/ di Astro deve restare dentro la cartella del progetto.",
  "error.site.directoryOutsideRoot": "Le cartelle del sito devono restare dentro la radice dei sorgenti.",
  "error.site.siteTooLarge": "Le dimensioni del sito superano il limite di 2 MB.",
  "error.site.missingIndex": "Nella radice del sito deve esserci index.html.",
  "error.site.symlink": "I link simbolici non sono ammessi: {name}",
  "error.site.unsupportedEntry": "Voce del sito non gestita: {name}",
  "error.site.tooManyFiles": "Un sito non può superare {limit} file.",
  "error.site.hiddenFile": "I file nascosti non sono ammessi: {path}",
  "error.site.unsafePath": "Questo percorso di file non è ammesso: {path}",
  "error.site.secretFile": "Credenziali, chiavi private e codice sorgente del server non sono ammessi: {path}",
  "error.site.fileType": "Questo tipo di file non è ammesso: {path}",
  "error.site.fileOutsideRoot": "I file del sito devono restare dentro la radice dei sorgenti: {path}",
  "error.site.fileTooLarge": "Un file è più grande del limite di 1 MB: {path}",
  "error.site.serverLimit": {
    one: "Questo server ha raggiunto il limite di {count} sito attivo. Per pubblicare un altro sito, elimina un sito o usa un server cloud con un piano che ha più siti.",
    other:
      "Questo server ha raggiunto il limite di {count} siti attivi. Per pubblicare un altro sito, elimina un sito o usa un server cloud con un piano che ha più siti.",
  },
  "error.site.sharedLimit":
    "I server del tuo account senza piano condividono i loro siti attivi, e sono tutti in uso. Per pubblicare un sito qui, elimina un sito su uno di questi server, aggiungi utenti alla tua licenza o usa un server cloud con un piano che ha più siti.",
  "error.site.accountLimit":
    "Il tuo account ha il numero massimo di siti attivi su tutti i suoi server: {count}. Per pubblicare un altro sito, elimina un sito.",
  "error.site.unlinkedLimit": {
    one: "Questo computer non è un server, e il suo account ha raggiunto il limite di {count} sito attivo. Per pubblicare un altro sito, elimina un sito o usa un server cloud con un piano che ha più siti.",
    other:
      "Questo computer non è un server, e il suo account ha raggiunto il limite di {count} siti attivi. Per pubblicare un altro sito, elimina un sito o usa un server cloud con un piano che ha più siti.",
  },
} as const satisfies PartialTranslation<typeof source>;
