import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/attachment";

export const messages = {
  "error.attachment.notFound": "Allegato non trovato.",
  "error.attachment.fileTooLarge": "Un file supera il limite di 100 MB.",
  "error.attachment.namedFileTooLarge": "{name} supera il limite di 100 MB.",
  "error.attachment.emptyFile":
    "{name} è vuoto o OpenBot non riesce a leggerlo. Salva di nuovo il file, poi allegalo di nuovo.",
  "error.attachment.totalTooLarge": "Gli allegati superano il limite totale di 250 MB.",
  "error.attachment.unavailable": "Questo file non è più disponibile.",
  "error.attachment.noApp":
    "Nessuna app su questo computer ha aperto questo file. Scaricalo, poi aprilo dal tuo gestore di file.",
  "error.attachment.downloadsUnavailable":
    "OpenBot non riesce a trovare né a creare la cartella Download. Controlla la cartella, poi riprova.",
  "error.attachment.tooMany": "Scegli al massimo {limit} file.",
  "error.attachment.mediaUnsupported":
    "Questo server non supporta gli allegati MP3 o MOV. Aggiorna OpenBot sull'host e riprova.",
  "error.attachment.emlUnsupported":
    "Questo server non supporta gli allegati EML. Aggiorna OpenBot sull'host e riprova.",
  "error.attachment.zipUnsupported":
    "Questo server non supporta gli allegati ZIP. Aggiorna OpenBot sull'host e riprova.",
  "error.attachment.mp4Unsupported":
    "Questo server non supporta gli allegati MP4. Aggiorna OpenBot sull'host e riprova.",
  "error.attachment.svgUnsupported":
    "Questo server non supporta gli allegati SVG. Aggiorna OpenBot sull'host e riprova.",
  "error.attachment.previewTooLarge": "Il file supera il limite di 100 MB.",
} as const satisfies PartialTranslation<typeof source>;
