import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/attachment";

export const messages = {
  "error.attachment.notFound": "L’allegato non è stato trovato.",
  "error.attachment.fileTooLarge": "Un file è più grande del limite di 100 MB.",
  "error.attachment.namedFileTooLarge": "{name} supera il limite di 100 MB.",
  "error.attachment.emptyFile":
    "{name} è vuoto o OpenBot non riesce a leggerlo. Salva di nuovo il file, poi allegalo di nuovo.",
  "error.attachment.totalTooLarge": "Il totale degli allegati supera il limite di 250 MB.",
  "error.attachment.unavailable": "Il file non è più disponibile.",
  "error.attachment.noApp":
    "Nessuna app su questo computer ha aperto questo file. Scaricalo, poi aprilo dal tuo gestore di file.",
  "error.attachment.tooMany": "Seleziona fino a {limit} file.",
  "error.attachment.mediaUnsupported":
    "Questo server non supporta gli allegati MP3 o MOV. Aggiorna OpenBot sull’host e riprova.",
  "error.attachment.emlUnsupported":
    "Questo server non supporta gli allegati EML. Aggiorna OpenBot sull’host e riprova.",
  "error.attachment.zipUnsupported":
    "Questo server non supporta gli allegati ZIP. Aggiorna OpenBot sull'host e riprova.",
  "error.attachment.mp4Unsupported":
    "Questo server non supporta gli allegati MP4. Aggiorna OpenBot sull'host e riprova.",
  "error.attachment.svgUnsupported":
    "Questo server non supporta gli allegati SVG. Aggiorna OpenBot sull'host e riprova.",
  "error.attachment.previewTooLarge": "Il file è più grande del limite di 100 MB.",
} as const satisfies PartialTranslation<typeof source>;
