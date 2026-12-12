import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/extension";

export const messages = {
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
  "extension.home.settings": "Impostazioni",
  "extension.chat.queued": "In coda",
  "extension.chat.sendNowFailed":
    "Non è stato possibile inviare il messaggio ora. L'agente lo riceverà quando avrà finito.",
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
