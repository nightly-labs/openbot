import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/extension";

export const messages = {
  "extension.signIn.title": "Inloggen bij OpenBot",
  "extension.signIn.withWeb": "Inloggen met openbot.run",
  "extension.signIn.waiting": "Rond het af in het openbot.run-venster…",
  "extension.signIn.withCode": "Gebruik in plaats daarvan een e-mailcode",
  "extension.signIn.cancelled": "Het inloggen is geannuleerd.",
  "extension.signIn.failed": "Inloggen mislukt.",
  "extension.signIn.sessionFailed": "Kan deze sessie niet controleren.",
  "extension.signIn.unreachable":
    "OpenBot kan vanuit deze browser geen verbinding maken met {host}. Controleer of de extensie in de instellingen voor Toegang tot sites toegang heeft tot {host}, en of geen firewall, vpn of bedrijfsbeleid het blokkeert. Probeer het daarna opnieuw.",
  "extension.signIn.accessOff": "Chrome blokkeert OpenBot",
  "extension.signIn.accessOffDetail": "Toegang tot {host} staat uit.",
  "extension.signIn.allow": "Toestaan",
  "extension.signIn.cannotReach": "OpenBot is niet bereikbaar",
  "extension.signIn.tipVpn": "Zet je VPN of proxy uit.",
  "extension.signIn.tipIt": "Vraag IT om {host} toe te staan.",
  "extension.signIn.tipFirewall": "Laat Chrome door je firewall.",
  "extension.signIn.connected": "Verbonden met OpenBot",
  "extension.signIn.companyUnsupported":
    "Dit e-mailadres logt in via je bedrijf. Ga terug en gebruik 'Inloggen met openbot.run'.",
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
