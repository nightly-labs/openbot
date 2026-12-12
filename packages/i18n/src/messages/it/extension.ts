import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/extension";

export const messages = {
  "extension.signIn.title": "Accedi a OpenBot",
  "extension.signIn.withWeb": "Accedi con openbot.run",
  "extension.signIn.waiting": "Completa nella finestra di openbot.run…",
  "extension.signIn.withCode": "Usa invece un codice via email",
  "extension.signIn.cancelled": "L'accesso è stato annullato.",
  "extension.signIn.failed": "Accesso non riuscito.",
  "extension.signIn.sessionFailed": "Impossibile verificare questa sessione.",
  "extension.signIn.unreachable":
    "OpenBot non riesce a connettersi a {host} da questo browser. Verifica che l'estensione possa accedere a {host} nelle impostazioni di accesso ai siti e che nessun firewall, VPN o criterio aziendale lo blocchi. Poi riprova.",
  "extension.signIn.accessOff": "Chrome blocca OpenBot",
  "extension.signIn.accessOffDetail": "L'accesso a {host} è disattivato.",
  "extension.signIn.allow": "Consenti",
  "extension.signIn.cannotReach": "Impossibile raggiungere OpenBot",
  "extension.signIn.tipVpn": "Disattiva la VPN o il proxy.",
  "extension.signIn.tipIt": "Chiedi all'IT di consentire {host}.",
  "extension.signIn.tipFirewall": "Consenti Chrome nel firewall.",
  "extension.signIn.connected": "Connesso a OpenBot",
  "extension.signIn.companyUnsupported":
    "Questa email accede tramite la tua azienda. Torna indietro e usa «Accedi con openbot.run».",
  "extension.home.settings": "Impostazioni",
  "extension.browser.shareTabs": "Condividi le schede del browser",
  "extension.browser.shareTabsDescription":
    "Consenti agli agenti di vedere titoli e indirizzi delle schede aperte senza parametri di query e di chiedere prima di usare una scheda.",
  "extension.signIn.withApp": "Invia alle mie app OpenBot",
  "extension.signIn.appDescription": "Inviamo una richiesta di accesso a OpenBot sul tuo computer e sul tuo telefono.",
  "extension.signIn.email": "Email",
  "extension.signIn.approveTitle": "Approva sul tuo dispositivo",
  "extension.signIn.approveBody": "Apri OpenBot su uno dei tuoi dispositivi e scegli questo numero.",
  "extension.signIn.number": "Numero {value}",
  "extension.signIn.deniedTitle": "Richiesta negata",
  "extension.signIn.deniedBody": "Qualcuno l’ha negata nell’app OpenBot. Nessuno ha eseguito l’accesso.",
  "extension.signIn.blockedTitle": "Numero sbagliato",
  "extension.signIn.blockedBody": "Qualcuno ha scelto un altro numero nell’app OpenBot. Nessuno ha eseguito l’accesso.",
  "extension.signIn.expiredTitle": "Richiesta scaduta",
  "extension.signIn.expiredBody": "Nessuno ha risposto entro 5 minuti. Nessuno ha eseguito l’accesso.",
  "extension.signIn.rateLimited": "Troppe richieste di accesso. Riprova tra {minutes} min.",
} as const satisfies PartialTranslation<typeof source>;
