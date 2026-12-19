import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/computerUse";

export const messages = {
  "computerUse.permission.screenRecording.title": "Registrazione dello schermo",
  "computerUse.permission.screenRecording.description": "Consente a OpenBot di vedere le finestre delle app.",
  "computerUse.permission.screenRecording.stillMissing":
    "Se l’interruttore è già attivo, rimuovi OpenBot da Registrazione dello schermo e dell’audio di sistema con − e aggiungilo di nuovo. Poi riavvia OpenBot.",
  "computerUse.permission.screenRecording.pane": "Registrazione dello schermo e dell’audio di sistema",
  "computerUse.permission.accessibility.title": "Accessibilità",
  "computerUse.permission.accessibility.description": "Consente a OpenBot di fare clic e digitare.",
  "computerUse.permission.accessibility.stillMissing":
    "Se l’interruttore è già attivo, rimuovi OpenBot da Accessibilità con − e aggiungilo di nuovo.",
  "computerUse.permission.accessibility.pane": "Accessibilità",
  "computerUse.error.check": "OpenBot non ha potuto verificare il Controllo del computer.",
  "computerUse.error.openSettings": "OpenBot non è riuscito ad aprire Impostazioni di Sistema.",
  "computerUse.error.startDriver": "OpenBot non ha potuto avviare il driver del Controllo del computer.",
  "computerUse.checkAgain": "Ricontrolla",
  "computerUse.checking": "Verifica del Controllo del computer in corso",
  "computerUse.unavailable.title": "Controllo del computer: non ancora disponibile",
  "computerUse.permissions.title": "Autorizzazioni di sistema",
  "computerUse.permissions.description": "Le autorizzazioni sono gestite da macOS.",
  "computerUse.browserProfileAccess.title": "Usa i profili del browser con accesso effettuato",
  "computerUse.browserProfileAccess.description":
    "Tutti gli agenti autorizzati a usare questo computer possono accedere ai tuoi account in Chrome e negli altri browser supportati tramite il debug remoto. La modifica riavvia l’uso del computer.",
  "computerUse.ready.title": "Controllo del computer pronto",
  "computerUse.ready.description":
    "OpenBot può vedere e usare le app su questo computer. Questo sistema non richiede altri permessi.",
  "computerUse.limited.title": "Il Controllo del computer è limitato su questo desktop",
  "computerUse.openSettingsFailed.title": "Impossibile aprire Impostazioni di Sistema",
  "computerUse.restartRequired.title": "Riavvio necessario",
  "computerUse.restartRequired.description":
    "macOS blocca ancora clic e digitazione. Se succede di nuovo dopo il riavvio, rimuovi OpenBot da Accessibilità e aggiungilo di nuovo.",
  "computerUse.restartRequired.action": "Riavvia OpenBot",
  "computerUse.compact.title": "Abilita il Controllo del computer",
  "computerUse.compact.description": "Consenti a OpenBot di vedere e usare le app su questo computer.",
  "computerUse.granted": "Consentito",
  "computerUse.opening": "Apertura in corso…",
  "computerUse.manage": "Gestisci",
  "computerUse.grant": "Consenti",
  "computerUse.manageLabel": "Gestisci l’autorizzazione {permission}",
  "computerUse.grantLabel": "Consenti l’accesso a {permission}",
  "computerUse.help.title": "Abilita {permission}",
  "computerUse.help.enabled": "{permission} è attiva",
  "computerUse.help.enableApp": "Attiva l’interruttore accanto a {name}.",
  "computerUse.help.ifMissing": "Se l’app non compare, trascinala nell’elenco.",
  "computerUse.help.select": "Premi {shortcut} per selezionare un’area.",
  "computerUse.help.reopen": "Se macOS lo chiede, chiudi e riapri {name}.",
  "computerUse.help.dragLabel": "Trascina {name} in Impostazioni di Sistema, oppure premi per mostrarlo nel Finder",
  "computerUse.help.showInFinder": "Mostra nel Finder",
  "computerUse.help.revealFailed": "Impossibile mostrare l’applicazione nel Finder.",
  "computerUse.help.dragFailed": "Impossibile trascinare l’applicazione.",
  "computerUse.highlight.working": "OpenBot è al lavoro in {title}",
} as const satisfies PartialTranslation<typeof source>;
