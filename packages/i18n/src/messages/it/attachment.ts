import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/attachment";

export const messages = {
  "attachment.openFile": "Apri file",
  "attachment.preview": "Mostra anteprima di {name}",
  "attachment.notFound": "Il file non c’è",
  "attachment.download": "Scarica l’allegato {name}",
  "attachment.downloadProgress": "{received} di {total}",
  "attachment.stopDownload": "Interrompi il download di {name}, {percent}%",
  "attachment.downloadFailed": "Download non riuscito",
  "attachment.retryDownload": "Riprova il download di {name}",
  "attachment.open": "Apri l’allegato {name}",
  "attachment.loadMedia": "Avvia {name}",
  "attachment.showPicture": "Mostra {name}",
  "attachment.previewUnavailable": "L’anteprima non è disponibile.",
  "attachment.error.preview": "Impossibile mostrare l’anteprima di {name}. Riprova.",
  "attachment.error.download": "Il download degli allegati non è riuscito. Prova di nuovo.",
  "attachment.error.open": "Non è stato possibile aprire o salvare questo allegato. Prova di nuovo.",
  "attachment.error.openFile": "Non è stato possibile aprire questo file. Prova di nuovo.",
  "attachment.error.fileFallback": "File",
  "attachment.error.fileNotFound":
    "“{name}” non è stato trovato in questo percorso. Potrebbe essere stato spostato o eliminato.",
  "attachment.error.linkBesideOriginal":
    "Questo link è relativo al file originale e un allegato non conserva la sua cartella. Chiedi all’agente di inviare anche il file collegato, oppure apri il file originale dalla cartella dell’agente.",
  "attachment.error.previewFile": "Impossibile mostrare l’anteprima di “{name}”. Riprova.",
} as const satisfies PartialTranslation<typeof source>;
