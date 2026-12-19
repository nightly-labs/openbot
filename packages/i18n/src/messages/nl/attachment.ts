import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/attachment";

export const messages = {
  "attachment.openFile": "Bestand openen",
  "attachment.preview": "Voorvertoning van {name}",
  "attachment.notFound": "Bestand niet gevonden",
  "attachment.download": "{name} downloaden",
  "attachment.downloadProgress": "{received} van {total}",
  "attachment.stopDownload": "Download van {name} stoppen, {percent}%",
  "attachment.downloadFailed": "Download mislukt",
  "attachment.retryDownload": "Download van {name} opnieuw proberen",
  "attachment.open": "{name} openen",
  "attachment.loadMedia": "{name} afspelen",
  "attachment.showPicture": "{name} tonen",
  "attachment.previewUnavailable": "Voorvertoning is niet beschikbaar.",
  "attachment.error.preview": "Kan geen voorvertoning van {name} tonen. Probeer het opnieuw.",
  "attachment.error.download": "Kan bijlagen niet downloaden. Probeer het opnieuw.",
  "attachment.error.open": "Kan deze bijlage niet openen of opslaan. Probeer het opnieuw.",
  "attachment.error.openFile": "Kan dit bestand niet openen. Probeer het opnieuw.",
  "attachment.error.fileFallback": "Bestand",
  "attachment.error.fileNotFound": "“{name}” is niet gevonden op dit pad. Het is misschien verplaatst of verwijderd.",
  "attachment.error.linkBesideOriginal":
    "Deze link is relatief ten opzichte van het originele bestand, en een bijlage bewaart die map niet. Vraag de agent om ook het gelinkte bestand te sturen, of open het originele bestand vanuit de map van de agent.",
  "attachment.error.previewFile": "Kan geen voorvertoning van “{name}” tonen. Probeer het opnieuw.",
} as const satisfies PartialTranslation<typeof source>;
