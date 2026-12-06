import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/extension";

export const messages = {
  "extension.signIn.unreachable":
    "OpenBot kan vanuit deze browser geen verbinding maken met {host}. Controleer of de extensie in de instellingen voor Toegang tot sites toegang heeft tot {host}, en of geen firewall, vpn of bedrijfsbeleid het blokkeert. Probeer het daarna opnieuw.",
  "extension.signIn.allowAccess": "Toegang tot {host} toestaan",
  "extension.home.settings": "Instellingen",
  "extension.browser.shareTabs": "Browsertabbladen delen",
  "extension.browser.shareTabsDescription":
    "Laat agents titels en pagina-adressen van geopende tabbladen zonder queryparameters zien, en vraag eerst voordat een tabblad wordt gebruikt.",
  "extension.signIn.withApp": "Naar mijn OpenBot-apps sturen",
  "extension.signIn.appDescription": "We sturen een inlogverzoek naar OpenBot op je computer en je telefoon.",
  "extension.signIn.email": "E-mail",
  "extension.signIn.approveTitle": "Keur goed op je apparaat",
  "extension.signIn.approveBody": "Open OpenBot op een van je apparaten en kies dit nummer.",
  "extension.signIn.number": "Nummer {value}",
  "extension.signIn.deniedTitle": "Verzoek geweigerd",
  "extension.signIn.deniedBody": "Iemand heeft het geweigerd in de OpenBot-app. Niemand is ingelogd.",
  "extension.signIn.blockedTitle": "Verkeerd nummer",
  "extension.signIn.blockedBody": "Iemand koos een ander nummer in de OpenBot-app. Niemand is ingelogd.",
  "extension.signIn.expiredTitle": "Verzoek verlopen",
  "extension.signIn.expiredBody": "Niemand antwoordde binnen 5 minuten. Niemand is ingelogd.",
  "extension.signIn.rateLimited": "Te veel inlogverzoeken. Probeer het over {minutes} min. opnieuw.",
} as const satisfies PartialTranslation<typeof source>;
