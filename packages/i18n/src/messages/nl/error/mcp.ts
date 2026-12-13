import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/mcp";

export const messages = {
  "error.mcp.redirectByName": "Dit adres is niet bereikbaar via een naam.",
  "error.mcp.redirectNotSignIn": "Dit adres hoort niet bij een inlog.",
  "error.mcp.redirectRefused": "Het inloggen is geweigerd. Ga terug naar OpenBot en probeer het opnieuw.",
  "error.mcp.redirectNoSignIn": "Deze inlog is niet meer actief. Ga terug naar OpenBot en start de inlog opnieuw.",
  "error.mcp.redirectNotWaiting":
    "OpenBot op deze computer wacht niet op deze inlog. Heb je de inlog gestart in de OpenBot-webapp, in de telefoonapp of op een andere computer, kopieer dan het volledige adres van deze pagina uit de adresbalk en plak het daar in het inlogvenster. Heb je de inlog op deze computer gestart, dan is die beëindigd of vervangen door een nieuwere inlog. Ga terug naar OpenBot en start de inlog opnieuw.",
  "error.mcp.redirectSignedIn": "OpenBot is ingelogd. Je kunt dit venster sluiten.",
  "error.mcp.redirectNotSaved": "Het inloggen is niet voltooid. Ga terug naar OpenBot om te zien waarom.",
  "error.mcp.signInFileUnreadable": "Het MCP-inlogbestand is onleesbaar.",
  "error.mcp.signInFileTooLarge": "Het MCP-inlogbestand is te groot.",
  "error.mcp.unsupported": "Deze server ondersteunt geen MCP-servers.",
  "error.mcp.signInOnHost": "Inloggen bij een MCP-server werkt alleen in OpenBot op de hostcomputer.",
  "error.mcp.signInPageOnServer":
    "Deze inlogpagina opent alleen op de server. Vraag een eigenaar of beheerder van de server om in te loggen.",
  "error.mcp.signInPageOnServerSwitch":
    "Deze inlogpagina opent alleen op de server. Wissel naar deze server en kies daarna opnieuw Inloggen.",
  "error.mcp.signInAppUnsupported": "Deze server ondersteunt geen inlogapps. Werk OpenBot bij op de host.",
  "error.mcp.redirectRelayed": "OpenBot heeft de inlog naar de server gestuurd. Je kunt dit venster sluiten.",
  "error.mcp.relayEnded": "Deze inlog is afgelopen. Start opnieuw.",
  "error.mcp.signInLinkNotReady": "De aanmeldpagina is nog niet open. Probeer het zo opnieuw.",
  "error.mcp.relayNoState":
    "De inlogpagina van de server beschermt het terugkeeradres niet, dus OpenBot opent hem niet op deze computer.",
  "error.mcp.relayAddressInvalid":
    "Dit is niet het adres aan het einde van deze inlog. Kopieer het volledige adres uit de browser.",
} as const satisfies PartialTranslation<typeof source>;
