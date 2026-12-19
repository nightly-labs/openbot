import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/preview";

export const messages = {
  "preview.panel.label": "Anteprima file",
  "preview.panel.resize": "Ridimensiona l’anteprima del file",
  "preview.panel.copy": "Copia il testo contenuto nel file",
  "preview.panel.openExternally": "Apri il file con un’altra app",
  "preview.panel.download": "Scarica questo file",
  "preview.panel.reveal": "Mostra nella cartella",
  "preview.panel.transfer.title": "Download dal server",
  "preview.panel.transfer.speed": "{size}/s",
  "preview.panel.transfer.timeLeft": "mancano {time}",
  "preview.panel.close": "Chiudi l’anteprima del file",
  "preview.panel.back": "Indietro",
  "preview.panel.rawMarkdown": "Vedi il sorgente Markdown",
  "preview.panel.rawHtml": "Vedi il sorgente HTML",
  "preview.panel.wrapLines": "A capo automatico",
  "preview.folder.empty": "La cartella è vuota.",
  "preview.folder.truncated": "Sono mostrati solo i primi {limit} elementi.",
  "preview.truncated": "Anteprima interrotta dopo {limit} caratteri.",
  "preview.unavailable": "L’anteprima non è disponibile.",
  "preview.unsupported.title": "L’anteprima non è disponibile",
  "preview.unsupported.description": "Questo tipo di file può essere aperto nella sua app predefinita.",
  "preview.unsupported.openExternally": "Apri con un’altra app",
  "preview.tooLarge.title": "File troppo grande per l'anteprima",
  "preview.tooLarge.description":
    "L'anteprima arriva fino a 100 MB. Puoi aprire questo file con la sua app predefinita.",
  "preview.spreadsheet.readFailed": "Non è stato possibile leggere questo foglio di calcolo.",
  "preview.spreadsheet.tooLarge":
    "Questo foglio di calcolo è troppo grande per l’anteprima. Apri o scarica il file per vederlo tutto.",
  "preview.spreadsheet.truncated": "L’anteprima mostra solo le prime {rows} righe e {columns} colonne.",
  "preview.spreadsheet.editCell": "Modifica cella {cell}",
  "preview.spreadsheet.readCellFailed": "Impossibile leggere questa cella.",
  "preview.spreadsheet.saveCellFailed": "Impossibile salvare questa cella.",
  "preview.document.readFailed": "Impossibile leggere questo documento.",
  "preview.document.empty": "Questo documento non contiene testo da mostrare.",
  "preview.document.truncated": "Anteprima limitata alla prima parte del documento.",
} as const satisfies PartialTranslation<typeof source>;
