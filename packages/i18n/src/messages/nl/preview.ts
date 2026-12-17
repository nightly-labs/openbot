import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/preview";

export const messages = {
  "preview.panel.label": "Bestandsvoorvertoning",
  "preview.panel.resize": "Grootte van bestandsvoorvertoning wijzigen",
  "preview.panel.copy": "Bestandstekst kopiëren",
  "preview.panel.openExternally": "Bestand extern openen",
  "preview.panel.download": "Bestand downloaden",
  "preview.panel.reveal": "Toon bestand in Finder",
  "preview.panel.transfer.title": "Downloaden van server",
  "preview.panel.transfer.speed": "{size}/s",
  "preview.panel.transfer.timeLeft": "nog {time}",
  "preview.panel.close": "Bestandsvoorvertoning sluiten",
  "preview.panel.back": "Terug",
  "preview.panel.rawMarkdown": "Markdown-bron tonen",
  "preview.panel.rawHtml": "HTML-bron tonen",
  "preview.panel.wrapLines": "Lange regels afbreken",
  "preview.folder.empty": "Deze map is leeg.",
  "preview.folder.truncated": "Alleen de eerste {limit} items worden getoond.",
  "preview.truncated": "Voorvertoning ingekort na {limit} tekens.",
  "preview.unavailable": "Voorvertoning niet beschikbaar.",
  "preview.unsupported.title": "Voorvertoning niet beschikbaar",
  "preview.unsupported.description": "Dit bestandstype kan worden geopend in de standaardapp.",
  "preview.unsupported.openExternally": "Extern openen",
  "preview.tooLarge.title": "Bestand te groot voor voorvertoning",
  "preview.tooLarge.description": "Voorvertoningen stoppen bij 100 MB. Je kunt dit bestand openen in de standaardapp.",
  "preview.tooLarge.pageDescription":
    "HTML-pagina's worden hier getoond tot {megabytes} MB. Open het bestand buiten OpenBot om het te bekijken.",
  "preview.opening": "{name} openen…",
  "preview.spreadsheet.readFailed": "Kan deze spreadsheet niet lezen.",
  "preview.spreadsheet.tooLarge":
    "Deze spreadsheet is te groot voor een voorvertoning. Open of download het bestand om alles te zien.",
  "preview.spreadsheet.truncated": "Voorvertoning beperkt tot de eerste {rows} rijen en {columns} kolommen.",
  "preview.document.readFailed": "Dit document kan niet worden gelezen.",
  "preview.document.empty": "Dit document bevat geen tekst om te tonen.",
  "preview.document.truncated": "Voorvertoning beperkt tot het eerste deel van het document.",
} as const satisfies PartialTranslation<typeof source>;
