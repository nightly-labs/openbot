import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/agent";

export const messages = {
  "status.agent.mcpToolApproval": "App {app} verwenden: {tool}",
  "status.agent.claudeWriteOutside":
    "In {path} schreiben, außerhalb des Agentenarbeitsbereichs, des geteilten Ordners und der temporären Ordner.",
  "status.agent.contextCleared": "Kontext geleert. Hier beginnt ein neuer Chat.",
  "status.agent.instructionsChanged": "Hat seine Anweisungen aktualisiert",
  "status.agent.modelSwitchedForLimit": "Nutzungslimit erreicht. Zu {model} gewechselt.",
  "status.agent.modelReturnedAfterLimit": "Nutzungslimit beendet. Zurück zu {model} gewechselt.",
  "status.agent.routineSkippedRunOpen": "Übersprungen: Die letzte Ausführung war noch nicht fertig",
  "status.agent.routineSkippedUsageLimit": "Übersprungen: Nutzungslimit erreicht",
  "status.agent.modelSwitchedForError": "Anbieterfehler. Zu {model} gewechselt.",
  "status.agent.modelSwitchedForErrorReason": "Nach einem Anbieterfehler zu {model} gewechselt: {reason}",
  "status.agent.providerFailureNetwork": "OpenBot konnte keine Verbindung zum Anbieter herstellen.",
  "status.agent.providerFailureTimeout": "Der Anbieter hat nicht rechtzeitig geantwortet.",
  "status.agent.providerFailureRateLimit": "Der Anbieter hat zu viele Anfragen erhalten.",
  "status.agent.providerFailureService": "Der Dienst des Anbieters war nicht verfügbar.",
  "status.agent.providerFailureAuth": "Der Anbieter hat die Anmeldung nicht akzeptiert.",
  "status.agent.providerFailurePermission": "Der Anbieter hat die Anfrage abgelehnt.",
  "status.agent.providerFailureInterrupted": "Die Verbindung wurde getrennt, bevor die Antwort vollständig war.",
  "status.agent.modelSwitchedForSpentBalance":
    "{previous} hat kein Guthaben mehr. Zu {model} gewechselt. Um es wieder zu nutzen, lade Guthaben auf und wähle es dann aus.",
  "status.agent.modelSwitchedForNoLicense":
    "Laut Google kann dein Konto {previous} nicht nutzen. Zu {model} gewechselt. Um es erneut zu versuchen, wähle es aus.",
  "status.agent.modelReturnedAfterError": "Nach dem Anbieterfehler zurück zu {model} gewechselt.",
  "status.agent.modelSwitchedForRemovedModel": "{previous} ist nicht mehr verfügbar. Zu {model} gewechselt.",
  "status.agent.marketplaceSuggested": "Eine Marketplace-App wurde vorgeschlagen: {app}.",
  "status.agent.settingShown": "Eine Einstellung wurde gezeigt: {setting}.",
  "status.agent.channelMemberAdded": "{agent} hat {member} zum Kanal hinzugefügt. {person} hat darum gebeten.",
  "status.agent.channelMemberRemoved": "{agent} hat {member} aus dem Kanal entfernt. {person} hat darum gebeten.",
  "status.agent.channelInstructionsChanged":
    "{agent} hat die Anweisungen des Kanals geändert. {person} hat darum gebeten.",
  "status.agent.channelRoutineCreated": "{agent} hat die Routine {routine} erstellt. {person} hat darum gebeten.",
  "status.agent.channelRoutineUpdated": "{agent} hat die Routine {routine} geändert. {person} hat darum gebeten.",
  "status.agent.channelRoutineDeleted": "{agent} hat die Routine {routine} gelöscht. {person} hat darum gebeten.",
  "status.agent.channelTaskCancelled":
    "{agent} hat die Aufgabe „{task}“ und ihre Teilaufgaben abgebrochen. {person} hat darum gebeten.",
  "status.agent.screenCaptureScreen": "Den Hauptbildschirm aufnehmen und das Bild an das Modell des Agenten senden.",
  "status.agent.screenCaptureChannel":
    "Das Bild erscheint im Kanal {channel}, und jedes Mitglied dieses Servers, das den Kanal liest, kann es sehen.",
  "status.agent.creditImageApproval": "Ein Bild mit {model} erstellen. Das kostet {credits} Credits.",
  "status.agent.creditVideoApproval": "Ein Video mit {model} erstellen. Das kostet {credits} Credits.",
  "status.agent.creditMediaChannel":
    "Das Ergebnis erscheint im Kanal {channel}, und jedes Mitglied dieses Servers, das den Kanal liest, kann es sehen.",
  "status.agent.creditsHoldBalance": "Das kostet {credits} Credits, und das Guthaben beträgt {balance} Credits.",
  "status.agent.creditsHoldAgentsOff": "Agenten auf diesem Server können keine Credits verwenden.",
  "status.agent.screenCapturePermissionNext":
    "macOS kann dich danach bitten, OpenBot die Bildschirmaufnahme zu erlauben.",
  "status.agent.screenCaptureDisplay": "Den Bildschirm {name} aufnehmen und das Bild an das Modell des Agenten senden.",
  "status.agent.screenCaptureWindow": "Das Fenster {name} aufnehmen und das Bild an das Modell des Agenten senden.",
  "status.agent.screenCaptureRegion":
    "Den Bildschirmbereich bei {x}, {y}, {width} × {height} Punkten aufnehmen und das Bild an das Modell des Agenten senden.",
  "status.agent.reportProblem":
    "Daraus wird ein öffentliches GitHub-Issue mit der App-Version und deinem System. Dein Name wird nicht angezeigt.",
  "status.agent.reportPhoneProblem":
    "Daraus wird ein öffentliches GitHub-Issue mit der App-Version, deinem System sowie Version, System und Supportprotokoll deines Telefons. Dein Name wird nicht angezeigt.",
  "status.agent.sendIdea": "Daraus wird ein öffentliches GitHub-Issue. Dein Name wird nicht angezeigt.",
  "status.agent.feedbackRecentErrors": "Letzte Fehler im Chat:",
  "status.agent.feedbackSameAs": "Wird zu Issue #{issue} hinzugefügt",
  "status.agent.feedbackSent": "An das OpenBot-Team gesendet: {title}",
  "status.agent.feedbackWithdrawn": "Von GitHub entfernt: {title}",
  "status.agent.feedbackWithdrawCommand": "Bericht #{issue} von GitHub entfernen",
  "status.agent.feedbackWithdrawReason":
    "Niemand kann diesen Bericht auf GitHub mehr sehen. Das kannst du nicht rückgängig machen. Zum Korrigieren kann der Agent einen korrigierten Bericht senden.",
  "status.agent.feedbackWithdrawing": "Dein Bericht wird von GitHub entfernt…",
  "status.agent.serverInstallCommand":
    "Einen einmaligen Befehl erstellen, der OpenBot auf einem anderen Computer als Server {name} installiert und bei deinem Konto anmeldet. Der Agent führt ihn dort aus.",
  "status.agent.serverInstallCard": "Installationsbefehl für den Server {name}",
  "status.agent.browserProfileNamed":
    "{agents} in das Browser-Profil {profile} verschieben. Sie erhalten seine Anmeldungen und Cookies. Ihre offenen Tabs werden geschlossen.",
  "status.agent.commitCoAuthorOff": "OpenBot nicht mehr als Mitautor in die Commits aller Agenten eintragen.",
  "status.agent.commitCoAuthorOn": "OpenBot wieder als Mitautor in die Commits aller Agenten eintragen.",
  "status.agent.browserProfileNew":
    "Das neue Browser-Profil {profile} erstellen und {agents} dorthin verschieben. Es hat keine Anmeldungen. Ihre offenen Tabs werden geschlossen.",
  "status.agent.browserProfileShared":
    "{agents} in das gemeinsame Browser-Profil verschieben. Sie erhalten seine Anmeldungen und Cookies. Ihre offenen Tabs werden geschlossen.",
  "status.agent.browserProfileOwn":
    "{agents} jeweils ein eigenes Browser-Profil geben. Ihre offenen Tabs werden geschlossen.",
  "status.agent.addFolders": "{agent} darf Dateien in {folders} ändern.",
  "status.agent.newAgentFolders": "Den Agenten {agent} erstellen und ihn Dateien in {folders} ändern lassen.",
  "status.agent.feedbackSending": "Dein Feedback wird an das OpenBot-Team gesendet…",
  "status.agent.workflowDelete":
    "Den Workflow {title} mit seinen Ausführungen und Versionen löschen. Seine offenen Schritte werden beendet.",
  "status.agent.deleteAgents": "{agents} mit ihren Chats und Dateien löschen. Das lässt sich nicht rückgängig machen.",
  "status.agent.nearSignatureReceived": "OpenBot hat die Signatur erhalten. Du kannst diesen Tab schließen.",
  "status.agent.nearSignatureUnknown": "OpenBot wartet nicht auf diese Signatur. Starte sie in OpenBot erneut.",
  "status.agent.nearPayment": "{amount} {symbol} aus der Krypto-Wallet an {recipient} zahlen, für {domain}: {reason}",
  "status.agent.nearPaymentSending": "{amount} wird gezahlt für {domain}: {reason}",
  "status.agent.nearPaymentPaid": "{amount} gezahlt für {domain}: {reason}",
  "status.agent.nearPaymentNotPaid": "Nicht gezahlt: {amount} für {domain}: {reason}",
  "status.agent.nearPaymentUncertain": "Nicht bestätigt: {amount} für {domain}: {reason}",
  "status.agent.nearSummaryCreate":
    "Alle Agenten können bis zu {amount} USD pro Tag zahlen. Du kannst das später in OpenBot ändern.",
  "status.agent.nearSummaryGrant":
    "Diese OpenBot-App {days} Tage lang im Rahmen deiner Regeln aus der Wallet zahlen lassen.",
  "status.agent.nearSummaryBudget": "Das Tagesbudget der Wallet auf {amount} USD ändern.",
  "status.agent.nearSummaryAutoPay":
    "OpenBot ohne deine Signatur zahlen lassen, wenn eine Zahlungsregel es erlaubt. Bei anderen Zahlungen wirst du weiterhin im Chat gefragt.",
  "status.agent.nearSummaryManualPay":
    "Es gibt keine Zahlungsregel mehr. OpenBot fragt dich wieder bei jeder Zahlung nach deiner Signatur.",
  "status.agent.nearSummaryPayment": "Die Zahlung von {amount} an {recipient} genehmigen.",
  "status.agent.nearSummaryFreeze": "Agenten können nicht aus dieser Wallet zahlen, bis du die Zahlungen fortsetzt.",
  "status.agent.nearSummaryUnfreeze": "Agenten können wieder im Rahmen deiner Regeln aus dieser Wallet zahlen.",
  "status.agent.screenCaptureProgress": "Bildschirmaufnahme wird angefragt…",
  "status.agent.screenCaptureReviewing": "Bildschirmaufnahme wird geprüft…",
  "status.agent.browserOpening": "Webseite wird geöffnet…",
  "status.agent.browserReading": "Webseite wird gelesen…",
  "status.agent.browserClicking": "Klick auf der Webseite…",
  "status.agent.browserTyping": "Eingabe auf der Webseite…",
  "status.agent.browserActing": "Webseite wird bedient…",
  "status.agent.browserPaying": "Zahlung wird gesendet…",
  "status.agent.browserReviewing": "Webseite wird geprüft…",
  "status.agent.memoriesSearching": "Erinnerungen werden durchsucht…",
  "status.agent.chatsSearching": "Frühere Chats werden durchsucht…",
  "status.agent.memoriesSearched": {
    one: "Erinnerungen durchsucht: {count} gefunden",
    other: "Erinnerungen durchsucht: {count} gefunden",
  },
  "status.agent.memoriesUpdating": "Erinnerungen werden aktualisiert…",
  "status.agent.skillUsing": "Fähigkeit {name} wird verwendet…",
  "status.agent.backdropSetting": "Hintergrund wird geändert…",
  "status.agent.dashboardUpdating": "Dashboard wird aktualisiert…",
  "status.agent.skillReading": "Fähigkeit wird gelesen…",
  "status.agent.toolStepFailed":
    "Ein Tool-Schritt ist fehlgeschlagen; das Ergebnis wird geprüft und entschieden, was als Nächstes versucht wird…",
  "status.agent.toolResultReviewing": "Das letzte Tool-Ergebnis wird geprüft…",
  "status.agent.sourcesSearching": "Nach aktuellen Informationen wird gesucht…",
  "status.agent.sourcesReviewing": "Die gefundenen Quellen und Informationen werden geprüft…",
  "status.agent.informationGathering": "Die relevanten Informationen werden gesammelt…",
  "status.agent.informationReviewing": "Die gesammelten Informationen werden geprüft…",
  "status.agent.workChecking": "Die Arbeit wird geprüft…",
  "status.agent.workReviewing": "Die Verifizierungsergebnisse werden geprüft…",
  "status.agent.changesMaking": "Die gewünschten Änderungen werden vorgenommen…",
  "status.agent.changesReviewing": "Die vorgenommenen Änderungen werden geprüft…",
  "status.agent.agentCoordinating": "Es wird mit einem anderen Agenten abgestimmt…",
  "status.agent.agentResponseReviewing": "Die Antwort des anderen Agenten wird geprüft…",
  "status.agent.commandRunningUnnamed": "Befehl wird ausgeführt…",
  "status.agent.toolStepWorking": "Der nächste toolgestützte Schritt wird abgearbeitet…",
  "status.agent.webSearching": "Suche im Web nach „{query}“…",
  "status.agent.urlFetching": "{host} wird geöffnet…",
  "status.agent.fileReading": "{name} wird gelesen…",
  "status.agent.filesReading": "Dateien werden gelesen…",
  "status.agent.filesListing": "{path} wird durchgesehen…",
  "status.agent.filesLooking": "Dateien werden durchgesehen…",
  "status.agent.textSearching": "Suche nach „{query}“…",
  "status.agent.filesSearchingText": "Dateien werden durchsucht…",
  "status.agent.folderSizesMeasuring": "Ordnergrößen werden gemessen…",
  "status.agent.diskSpaceChecking": "Freier Speicherplatz wird geprüft…",
  "status.agent.processesChecking": "Laufende Prozesse werden geprüft…",
  "status.agent.gitChecking": "Git-Repository wird geprüft…",
  "status.agent.commandRunning": "{program} wird ausgeführt…",
  "status.agent.memoryChanges": "Erinnerungen: {saved} gespeichert, {updated} aktualisiert, {forgotten} vergessen.",
  "status.agent.memoryChangesWithConflicts":
    "Erinnerungen: {saved} gespeichert, {updated} aktualisiert, {forgotten} vergessen, {notChanged} nicht geändert, weil ein anderer Thread sie zuerst geändert hat.",
  "status.agent.mcpToolCall": "Das Tool {tool} des MCP-Servers {name} ausführen.",
  "status.agent.uiBlockClosedByMessage": "Durch neue Nachricht geschlossen",
  "status.agent.location.field": "Dein Standort",
  "status.agent.location.placeholder": "Stadt, Adresse oder Ort",
  "status.agent.location.submit": "Teilen",
  "status.agent.location.shared": "Standort geteilt",
  "status.agent.nextStepContinues":
    "Der Agent hat vor dem nächsten Schritt angehalten. Er macht weiter ({current} von {limit}).",
  "status.agent.planContinues": "Der Plan hat offene Schritte. Der Agent macht weiter ({current} von {limit}).",
  "status.agent.planStopped":
    "Der Agent hat mit offenen Schritten im Plan aufgehört. Sende eine Nachricht, damit er weitermacht.",
  "status.agent.turnStopped": "Der Agent hat aufgehört.",
  "status.agent.continuationLimitReached":
    "Der Agent hat aufgehört, bevor die Anfrage fertig war. Er kann nicht noch einmal selbst weitermachen. Sende eine Nachricht, damit er weitermacht.",
  "status.agent.compactionContinues":
    "Die Verbindung brach ab, während der Agent seinen Kontext komprimierte. Der Agent macht weiter.",
  "status.agent.providerExitContinues":
    "Der Agent hat aufgehört, bevor seine Antwort fertig war. Der Agent macht weiter.",
  "status.agent.branchTitle": "Abgezweigter Chat",
} as const satisfies PartialTranslation<typeof source>;
