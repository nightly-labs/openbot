import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/backend";

export const messages = {
  "error.backend.eventsUnavailable": "Auf diesem Host sind keine Ereignisse verfügbar.",
  "error.backend.databaseIntegrity": "Die OpenBot-Datenbank hat die Integritätsprüfung nicht bestanden.",
  "error.backend.creditsHoldAdminOnly":
    "Nur ein Eigentümer oder Admin dieses Servers kann Agenten erlauben, Credits zu verwenden.",
  "error.backend.creditsHoldShort": "Es sind noch nicht genug Credits vorhanden.",
  "error.backend.creditsHoldAgentsOff":
    "Agenten auf diesem Server können keine Credits verwenden. Bitte einen Eigentümer oder Admin des Servers, es einzuschalten.",
  "error.backend.webhookRouteLimit": "Ein Host kann höchstens {limit} Webhook-Routinen haben.",
  "error.backend.webhookSettingsInvalid": "Prüfe die Webhook-Einstellungen und versuche es erneut.",
  "error.backend.webhookSenderSecretInvalid":
    "Füge das vollständige Signaturgeheimnis des Absenders ein. Es hat 16 bis 1024 Zeichen und keine Leerzeichen.",
  "error.backend.webhookRouteUnavailable":
    "Die öffentliche Webhook-Route ist nicht bereit. Prüfe die Host-Verbindung und versuche es erneut.",
  "error.backend.browserViewRemoteOnly": "Eine Live-Browseransicht ist nur für einen entfernten Host verfügbar.",
  "error.backend.browserViewUnsupported": "Dieser entfernte Host unterstützt keine Live-Browseransicht.",
  "error.backend.browserViewLimit": "Auf diesem Host sind zu viele Browseransichten geöffnet.",
  "error.backend.browserViewEnded": "Die Live-Ansicht dieser Seite wurde beendet.",
  "error.backend.browserViewFailed": "Die Live-Ansicht dieser Seite ist fehlgeschlagen.",
  "error.backend.windowTemporarilyUnavailable": "Das OpenBot-Fenster ist vorübergehend nicht verfügbar.",
  "error.backend.windowUnavailable": "Das OpenBot-Fenster ist nicht verfügbar.",
  "error.backend.sunshineApiHttp": "Die Sunshine-API ist mit HTTP {status} fehlgeschlagen.",
  "error.backend.sunshinePortsUnavailable":
    "Für den Remote-Desktop konnte keine freie Sunshine-Portfamilie reserviert werden.",
  "error.backend.moonlightPortsUnavailable":
    "Für den Remote-Desktop konnte kein freier Moonlight-WebRTC-Portbereich reserviert werden.",
  "error.backend.iceServerNoPort": "Der ICE-Server des Remote-Desktops hat keinen Port erhalten.",
  "error.backend.remoteDesktopStoppedWhileStarting": "Die Remote-Desktop-Laufzeit wurde während des Starts gestoppt.",
  "error.backend.sunshineNotStarted": "Sunshine wurde nicht auf einer reservierten Portfamilie gestartet.",
  "error.backend.moonlightNoHost": "Moonlight hat keinen gekoppelten lokalen Host.",
  "error.backend.sunshineNoDesktop": "Sunshine hat die Anwendung „Desktop“ nicht veröffentlicht.",
  "error.backend.sunshineAmbiguousPairing": "Sunshine hat mehrdeutige lokale Kopplungsanfragen zurückgegeben.",
  "error.backend.sunshineNoPairingRequest": "Sunshine hat die erwartete lokale Kopplungsanfrage nicht erhalten.",
  "error.backend.moonlightPairingHttp": "Die Moonlight-Kopplung ist mit HTTP {status} fehlgeschlagen.",
  "error.backend.moonlightRejectedPairing": "Moonlight hat die Kopplung mit Sunshine abgelehnt.",
  "error.backend.moonlightNoPin": "Moonlight hat keine Kopplungs-PIN zurückgegeben.",
  "error.backend.moonlightPairingIncomplete": "Die Moonlight-Kopplung wurde nicht abgeschlossen.",
  "error.backend.moonlightWebNotEmbedded": "Moonlight Web ist keine in OpenBot eingebettete Version.",
  "error.backend.moonlightEmptyResponse": "Moonlight hat eine leere Antwort zurückgegeben.",
  "error.backend.remoteDesktopTimeout": "Die Zeit für die Remote-Desktop-Anfrage ist abgelaufen.",
  "error.backend.moonlightApiHttp": "Die Moonlight-API ist mit HTTP {status} fehlgeschlagen.",
  "error.backend.sunshineExited": "Sunshine wurde beendet, bevor seine HTTPS-API auf Port {port} bereit war.",
  "error.backend.sunshineNoAnswer": "Sunshine hat nicht geantwortet.",
  "error.backend.sunshineTlsUnexpected": "Sunshine hat ein unerwartetes TLS-Zertifikat zurückgegeben.",
  "error.backend.moonlightWebExited": "Moonlight Web wurde beendet, bevor {url} bereit war.",
  "error.backend.moonlightWebNotReady": "Moonlight Web wurde nicht bereit.",
  "error.backend.channelDeleteUnsupported": "Dieser Server unterstützt das Löschen von Kanälen nicht.",
  "error.backend.browserNavigateUnsupported":
    "Dieser entfernte Host unterstützt die Navigation über die Adressleiste in einem vorhandenen Tab nicht.",
  "error.backend.browserUserControlBusy":
    "Dieser Browser-Tab wartet auf ein Geheimnis. Beantworte zuerst die Anfrage nach dem Geheimnis.",
  "error.backend.browserTeachBusy":
    "Eine andere Person steuert diesen Browser-Tab. Versuche es erneut, wenn sie fertig ist.",
  "error.backend.browserTeachUnavailable": "Dieser Browser-Tab hat keinen Agenten, der eine Aufgabe lernen kann.",
  "error.backend.browserTeachUnsupported": "Dieser Remote-Host unterstützt die Aufzeichnung einer Aufgabe nicht.",
  "error.backend.browserUserControlUnsupported":
    "Dieser entfernte Host unterstützt die Übernahme eines Browser-Tabs nicht.",
  "error.backend.browserSignInUnsupported":
    "Dieser entfernte Host kann keine Anmeldung von diesem Computer übernehmen.",
  "error.backend.browserSignInOpenFailed": "OpenBot konnte das Anmeldefenster nicht öffnen.",
  "error.backend.browserSignInLoadFailed":
    "OpenBot konnte die Seite im Anmeldefenster nicht laden. Prüfe die Internetverbindung und öffne das Anmeldefenster dann erneut.",
  "error.backend.browserSignInReadFailed": "OpenBot konnte die Anmeldung im Fenster nicht lesen.",
  "error.backend.browserSignInSitePrompt":
    "Diese Website fragt nach ihrem eigenen Benutzernamen und Passwort. OpenBot kann diese Art der Anmeldung nicht von diesem Computer senden.",
  "error.backend.browserStopUnsupported": "Dieser entfernte Host kann das Laden einer Seite nicht stoppen.",
  "error.backend.browserLocationFailed": "Der Standort für die Seite konnte nicht festgelegt werden.",
  "error.backend.browserPermissionsUnsupported": "Dieser entfernte Host kann Standortanfragen nicht beantworten.",
  "error.backend.browserLocationRequired": "Sende den Gerätestandort, um die Anfrage zu erlauben.",
  "error.backend.browserHttpSignInInactive":
    "Diese Website fragt nicht mehr nach einer Anmeldung. Lade die Seite neu, um es noch einmal zu versuchen.",
  "error.backend.browserHttpSignInUnsupported":
    "Dieser entfernte Host kann keine Anmeldung bei einer Website übernehmen.",
  "error.backend.browserElementNotesUnavailable":
    "Notizen zu Seitenelementen sind auf diesem Tab oder Host nicht verfügbar.",
  "error.backend.sharedDataLocalOnly":
    "Geteilte Daten werden auf dem Computer verwaltet, auf dem diese Agenten laufen.",
  "error.backend.browserUrlProtocol": "Im Browser sind nur HTTP(S)-URLs erlaubt.",
  "error.backend.sunshineNotReady": "Sunshine wurde nicht bereit.",
  "error.backend.sunshineNotReadyReason": "Sunshine wurde nicht bereit. {reason}",
  "error.backend.channelLeadModelUnavailable": "Das Modell der Kanalleitung ist nicht verfügbar.",
  "error.backend.contextCompactionIneffective":
    "Die Komprimierung macht diesen Chat nicht kleiner: Nach zwei Komprimierungen nutzt er noch {percent}% des Kontextfensters des Modells, daher komprimiert OpenBot ihn nicht mehr. Tools und Anweisungen nutzen den größten Teil des Fensters. Schalte die MCP-Server oder die Computersteuerung aus, die dieser Agent nicht braucht, oder wähle ein Modell mit größerem Fenster. Starte dann einen neuen Chat.",
  "error.backend.contextCompactionStopped":
    "Zwei Komprimierungen dieses Chats sind nacheinander fehlgeschlagen, daher komprimiert OpenBot ihn nicht mehr automatisch. Jeder Versuch sendet den ganzen Chat an das Modell und verbraucht dein Planlimit. Wähle „Jetzt komprimieren“, um es erneut zu versuchen, oder starte einen neuen Chat.",
  "error.backend.contextCompactionRetrying":
    "Der Anbieter konnte diesen Chat nicht komprimieren und versucht es erneut. Neue Nachrichten in diesem Chat warten, bis die Komprimierung endet. Wenn sie nicht bald endet, stoppt OpenBot sie und sendet deine Nachrichten.",
  "error.backend.contextCompactionFailed":
    "Die Komprimierung dieses Chats ist fehlgeschlagen. Der Chat wurde nicht geändert. Wartende Nachrichten gehen jetzt an den Agenten.",
  "error.backend.contextCompactionTimedOut":
    "Die Komprimierung dieses Chats hat zu lange gedauert, daher hat OpenBot sie gestoppt. Der Chat wurde nicht geändert. Wartende Nachrichten gehen jetzt an den Agenten.",
  "error.backend.providerModelAtCapacity":
    "Das Modell ist ausgelastet. Der Anbieter versucht es in einigen Minuten erneut. Um sofort weiterzumachen, stoppe den Durchlauf und wähle ein anderes Modell.",
  "error.backend.providerRetrying":
    "Der Anbieter hat diese Anfrage {attempts}-mal nicht ausgeführt und versucht es erneut. Wenn der Agent nicht weitermacht, stoppe den Durchlauf.",
  "error.backend.providerRetryingLargeContext":
    "Der Anbieter hat diese Anfrage {attempts}-mal nicht ausgeführt und versucht es erneut. Dieser Chat nutzt {percent}% des Kontextfensters des Modells. Wenn der Agent nicht weitermacht, stoppe den Durchlauf: OpenBot komprimiert den Chat dann vor der nächsten Nachricht.",
  "error.backend.sharedDataUnavailable": "Geteilte Daten sind nicht verfügbar.",
  "error.backend.shuttingDown": "OpenBot wird beendet.",
  "error.backend.channelUnconfirmedStart":
    "Im Kanal gibt es einen unbestätigten Auftragsstart. Prüfe das Ergebnis, bevor du den Kanal löschst.",
  "error.backend.channelNotFound": "Kanal nicht gefunden.",
  "error.backend.channelMemberUnavailable": "Ein Kanalmitglied ist nicht verfügbar.",
  "error.backend.channelInstructionsTooLong":
    "Kürze die Anweisungen auf 2.000 Zeichen. Längere Anweisungen werden nicht gespeichert.",
  "error.backend.channelWaitBeforeNewConversation":
    "Warte, bis die Arbeit in diesem Kanal endet, und starte dann eine neue Unterhaltung.",
  "error.backend.channelWaitBeforeCompact": "Warte, bis die Arbeit in diesem Kanal endet, und komprimiere ihn dann.",
  "error.backend.channelWaitBeforeDeleteHistory":
    "Warte, bis die Arbeit in diesem Kanal endet, und lösche dann seinen Verlauf.",
  "error.backend.channelCompactUnavailable":
    "Kein Mitglied dieses Kanals kann seinen Kontext jetzt komprimieren. Ein Mitglied muss zuerst im Kanal antworten, und sein Anbieter muss das Komprimieren unterstützen.",
  "error.backend.channelCompactNoSession":
    "Die Mitglieder dieses Kanals haben noch keine Unterhaltung zum Komprimieren. Komprimiere ihn, nachdem ein Mitglied im Kanal geantwortet hat.",
  "error.backend.channelCompactNotSupported":
    "Kein Mitglied dieses Kanals kann auf Anfrage komprimieren. Mitglieder, die es unterstützen, komprimieren ihren Kontext automatisch, wenn er fast voll ist.",
  "error.backend.channelCompactProviderUnavailable":
    "Der Anbieter der Kanalmitglieder funktioniert gerade nicht. Aktualisiere die Anbieter und komprimiere den Kanal dann erneut.",
  "error.backend.channelArchived":
    "Stelle diesen Kanal wieder her, bevor du Nachrichten sendest oder Aufgaben änderst.",
  "error.backend.channelArchiveRunning": "Stoppe die laufende Arbeit in diesem Kanal und lösche ihn dann.",
  "error.backend.channelReferenceUnavailable": "Die referenzierte Kanalnachricht ist nicht verfügbar.",
  "error.backend.channelTaskNotFound": "Kanalaufgabe nicht gefunden.",
  "error.backend.channelTaskComplete": "Diese Aufgabe ist bereits abgeschlossen.",
  "error.backend.channelTaskNotStopped": "Nur eine gestoppte oder fehlgeschlagene Aufgabe kann abgebrochen werden.",
  "error.backend.channelSelectAgent": "Wähle einen Agenten.",
  "error.backend.channelLeadRequired": "Wähle eine verfügbare Kanalleitung oder weise diese Aufgabe einem Mitglied zu.",
  "error.backend.channelRoutingTooLong":
    "Diese Anfrage überschreitet die Kontextgrenze für die Zuweisung. Wähle ein Mitglied oder sende eine kürzere Anfrage.",
  "error.backend.channelTaskMemberRequired": "Wähle ein Mitglied für diese Aufgabe.",
  "error.backend.channelTaskStopped": "Gestoppt. Setze diese Aufgabe fort oder weise sie neu zu.",
  "error.backend.channelSteerUnconfirmed":
    "Der Agent hat nicht bestätigt, dass er deine neue Nachricht erhalten hat. Prüfe seine letzte Antwort, dann setze diese Aufgabe fort oder weise sie neu zu.",
  "error.backend.channelRoutingUnreadable":
    "Die Leitung konnte diese Nachricht nicht zuweisen. Weise sie einem Mitglied zu.",
  "error.backend.channelRoutingFailed": "Die Zuweisung ist fehlgeschlagen. Wähle ein Mitglied oder versuche es erneut.",
  "error.backend.channelLeadTimedOut":
    "Die Kanalleitung hat nicht rechtzeitig geantwortet. Wähle ein Mitglied oder versuche es erneut.",
  "error.backend.channelLeadFailed":
    "Die Kanalleitung konnte diese Nachricht nicht zuweisen. Wähle ein Mitglied oder versuche es erneut.",
  "error.backend.channelLeadBusy":
    "Das Modell der Kanalleitung ist gerade ausgelastet. Versuche es in ein paar Minuten erneut, oder wähle ein Mitglied.",
  "error.backend.channelLeadOffline":
    "Das Modell der Kanalleitung hat die Verbindung verloren. Versuche es erneut, oder wähle ein Mitglied.",
  "error.backend.channelLeadSignIn":
    "Die Anmeldung beim Anbieter der Kanalleitung ist abgelaufen. Melde dich erneut an, oder wähle ein Mitglied.",
  "error.backend.channelLeadModelGone":
    "Das Modell der Kanalleitung ist nicht verfügbar. Wähle ein anderes Modell für die Leitung, oder wähle ein Mitglied.",
  "error.backend.channelLeadRefused":
    "Das Modell der Kanalleitung hat diese Anfrage abgelehnt. Wähle ein Mitglied oder ein anderes Modell für die Leitung.",
  "error.backend.channelLeadNotPermitted":
    "Der Anbieter der Kanalleitung hat den Zugriff für dieses Konto verweigert. Prüfe das Konto, oder wähle ein Mitglied.",
  "error.backend.channelLeadBilling":
    "Das Konto der Kanalleitung hat kein Guthaben, oder sein Tarif enthält dieses Modell nicht. Prüfe den Tarif, oder wähle ein Mitglied.",
  "error.backend.channelLeadUsageLimit":
    "Das Modell der Kanalleitung hat sein Nutzungslimit erreicht. Wähle ein Mitglied, oder wähle ein anderes Modell für die Kanalleitung.",
  "error.backend.channelLeadBlocked":
    "Der Anbieter der Kanalleitung hat diese Anfrage blockiert. Ändere die Anfrage, oder wähle ein Mitglied.",
  "error.backend.channelLeadNoAnswer":
    "Das Modell der Kanalleitung hat keine Antwort gegeben. Versuche es erneut, oder wähle ein Mitglied.",
  "error.backend.channelLeadProviderError":
    "Beim Anbieter der Kanalleitung ist ein Fehler aufgetreten. Versuche es in ein paar Minuten erneut, oder wähle ein Mitglied.",
  "error.backend.channelLeadStopped":
    "Das Modell der Kanalleitung wurde vor seiner Antwort beendet. Versuche es erneut, oder wähle ein Mitglied.",
  "error.backend.channelRequestMemberRequired": "Wähle ein Mitglied für diese Anfrage.",
  "error.backend.channelDeliveryNotCreated": "Die Kanalzustellung wurde nicht erstellt.",
  "error.backend.channelAssignmentStopped": "Dieser Kanalauftrag wurde gestoppt oder ersetzt.",
  "error.backend.channelAssigneeUnavailable": "Der zugewiesene Agent ist nicht verfügbar.",
  "error.backend.channelAssigneeRemoved": "Das zugewiesene Mitglied wurde entfernt.",
  "error.backend.channelAssigneeReassign": "Das zugewiesene Mitglied ist nicht verfügbar. Weise diese Aufgabe neu zu.",
  "error.backend.channelAssignmentChanged": "Dieser Kanalauftrag wurde geändert.",
  "error.backend.channelMemberRequired": "Wähle ein verfügbares Mitglied dieses Kanals.",
  "error.backend.memoryEssentialBudget":
    "Die wesentlichen Erinnerungen überschreiten das Prompt-Limit. Stelle einen Eintrag auf „Bei Bedarf suchen“ und versuche es erneut.",
  "error.backend.memorySelectionConflict": "Die Erinnerung hat sich geändert. Lade sie neu und versuche es erneut.",
  "error.backend.memorySelectionUserControlled":
    "Der Nutzer steuert diese Auswahl der Erinnerung. Behalte die Wahl des Nutzers bei.",
  "error.backend.memorySearchQuery": "Gib ein oder mehrere Suchwörter mit bis zu 256 Zeichen ein.",
  "error.backend.memoryOperationFailed": "Der Vorgang für die Erinnerung ist fehlgeschlagen. Versuche es erneut.",
  "error.backend.memoryGone": "Diese Erinnerung existiert nicht mehr.",
  "error.backend.routineGone": "Diese Routine existiert nicht mehr.",
  "error.backend.routineCheckScriptInvalid":
    "Das Prüfskript muss der Name einer Datei im Skriptordner des Agenten sein.",
  "error.backend.routineRunGone": "Dieser Routinelauf existiert nicht mehr.",
  "error.backend.routineRunFailedNoReason":
    "Der Lauf wurde mit einem Fehler beendet, aber ohne Grund. Öffne den Lauf, um zu sehen, was der Agent getan hat.",
  "error.backend.turnNotStarted": "Der Anbieter hat diesen Durchlauf nicht gestartet.",
  "error.backend.turnStartUnconfirmed":
    "{provider} hat nicht rechtzeitig bestätigt, dass diese Nachricht gestartet wurde. OpenBot sendet sie nicht erneut, damit die Arbeit nicht doppelt läuft. OpenBot wartet bis zu 5 Minuten, bis der Agent startet.",
  "error.backend.turnStartAbandoned":
    "Der Agent hat diese Nachricht in 5 Minuten nicht gestartet. Sende die Nachricht erneut.",
  "error.backend.routineResultConnectionOff":
    "Diese Messaging-Verbindung ist aus oder entfernt. Wähle einen anderen Ort.",
  "error.backend.routineResultNoDelivery": "Diese Ausführung hat keine Antwort, die erneut gesendet werden kann.",
  "error.backend.channelMemoryLimit": "Ein Kanal kann bis zu {limit} Erinnerungen haben.",
  "error.backend.channelRoutineLimit": "Ein Kanal kann höchstens {limit} Routinen haben.",
  "error.backend.agentRoutineLimit": "Ein Agent kann höchstens {limit} Routinen haben.",
  "error.backend.agentMemoryLimit": "Ein Agent kann bis zu {limit} Erinnerungen haben.",
  "error.backend.agentMemoryLimitReached":
    "Du hast {saved} von {limit} Erinnerungen. Um Platz zu schaffen, aktualisiere eine Erinnerung über ihre memoryId mit dem kombinierten Text zweier verwandter Erinnerungen und vergiss dann die andere, oder vergiss eine Erinnerung, die nicht mehr stimmt. Versuche es dann erneut.",
  "error.backend.agentMemoryArchivesLeastUsed":
    "Du hast {saved} von {limit} Erinnerungen. Wenn diese Erinnerung gespeichert wird, kommt die am längsten nicht genutzte Erinnerung ins Archiv. search_memories findet auch archivierte Erinnerungen und stellt sie wieder her.",
  "error.backend.agentMemoryArchiveFull":
    "Dieser Agent hat {limit} Erinnerungen, und keine davon kann ins Archiv verschoben werden. Lösche oder archiviere zuerst eine Erinnerung.",
  "error.backend.agentMemoryLimitExceeded":
    "Du hast {saved} Erinnerungen, und das Limit ist {limit}. Der Benutzer hat das Limit unter die Zahl der gespeicherten Erinnerungen gesetzt. Vergiss keine Erinnerungen, um Platz zu schaffen. Sag dem Benutzer, dass diese Erinnerung nicht gespeichert wurde.",
  "error.backend.channelHistoryArriving":
    "Eine geteilte Nachricht wird noch empfangen. Setze fort, wenn sie vollständig ist.",
  "error.backend.channelHistoryLeadRequired": "Wähle eine Kanalleitung, um den geteilten Verlauf vorzubereiten.",
  "error.backend.channelHistoryInvalid":
    "Die Zusammenfassung des Verlaufs ist ungültig. Setze fort, um es erneut zu versuchen.",
  "error.backend.channelContextTooLong":
    "Dieser Auftrag überschreitet die Grenze des geteilten Kontexts. Sende eine kürzere Anfrage oder weise ihn neu zu.",
  "error.backend.draftAttachmentLimit": "Behalte höchstens {limit} Anhangsentwürfe.",
  "error.backend.recipientRequired": "Mindestens ein Empfänger ist erforderlich.",
  "error.backend.recipientLimit": "Eine Nachricht kann höchstens {limit} Empfänger haben.",
  "error.backend.attachmentDraftGone":
    "Eine angehängte Datei ist nicht mehr verfügbar. Entferne sie und hänge sie erneut an.",
  "error.backend.attachmentInQueueEdit": "Ein Anhang gehört zu einer Bearbeitung der Warteschlange.",
  "error.backend.messageEmpty": "Die Nachricht darf nicht leer sein.",
  "error.backend.attachLimit": "Hänge höchstens {limit} Dateien an.",
  "error.backend.queuedMessageNotFound": "Die Nachricht in der Warteschlange wurde nicht gefunden.",
  "error.backend.cancelQueuedOnly": "Nur Nachrichten in der Warteschlange können storniert werden.",
  "error.backend.messageBeingEdited":
    "Diese Nachricht wird bearbeitet. Speichere die Bearbeitung zuerst oder brich sie ab.",
  "error.backend.queuedMessageUnavailable": "Diese Nachricht in der Warteschlange ist nicht mehr verfügbar.",
  "error.backend.editedOnOtherDevice": "Diese Nachricht wird auf einem anderen Gerät bearbeitet.",
  "error.backend.editUnavailable": "Diese Bearbeitung ist nicht mehr verfügbar.",
  "error.backend.attachmentInOtherEdit": "Ein Anhang gehört zu einer anderen Bearbeitung.",
  "error.backend.messageBeingSaved": "Diese Nachricht wird gespeichert. Versuche es nach Abschluss erneut.",
  "error.backend.editQueuedOnly": "Nur Nachrichten in der Warteschlange können bearbeitet werden.",
  "error.backend.attachmentNotInMessage": "Ein Anhang gehört nicht zur Nachricht in der Warteschlange.",
  "error.backend.queueOrderStale":
    "Die Reihenfolge der Warteschlange ist veraltet. Aktualisiere die Warteschlange und versuche es erneut.",
  "error.backend.fileGone": "Die Datei existiert nicht oder wurde bereits gelöscht.",
  "error.backend.managedAttachmentChanged": "Der verwaltete Anhang fehlt oder wurde geändert: {name}",
  "error.backend.mailboxStateCorrupt":
    "Der Postfachzustand ist beschädigt oder stammt aus einer neueren OpenBot-Version. Er wird nicht überschrieben.",
  "error.backend.recipientDeleting":
    "Der Empfänger wird gelöscht. Versuche es nach Abschluss des Löschvorgangs erneut.",
  "error.backend.recipientHidden": "Dieser Agent ist ausgeblendet. Stelle ihn wieder her, um Nachrichten zu senden.",
  "error.backend.agentIdUnknown":
    "Kein Agent hat die ID {id}. Hole die IDs mit openbot.list_agents und versuche es erneut.",
  "error.backend.agentIdNear":
    "Kein Agent hat die ID {id}. Der Agent {name} hat die fast gleiche ID {nearId}. Wenn du diesen Agenten meinst, versuche es mit seiner ID erneut.",
  "error.backend.attachBetween": "Hänge zwischen 1 und {limit} Dateien an.",
  "error.backend.attachmentNotFile": "Der Anhang ist keine Datei: {path}",
  "error.backend.generatedImageTooLarge": "Das erstellte Bild überschreitet die Grenze von 100 MB.",
  "error.backend.generatedVideoTooLarge": "Das erstellte Video überschreitet die Grenze von 100 MB.",
  "error.backend.videoGenerationFailed": "Die Videoerstellung ist fehlgeschlagen.",
  "error.backend.videoGenerationNoVideo": "Die Videoerstellung hat kein Video zurückgegeben.",
  "error.backend.videoGenerationInterrupted": "Die Videoerstellung wurde unterbrochen.",
  "error.backend.grokVideoNoQuota":
    "Dein Grok-Konto kann keine Videos erstellen. Erstelle das Video stattdessen mit Credits.",
  "error.backend.attachmentNotRegularFile": "Nur reguläre Dateien können angehängt werden: {name}",
  "error.backend.attachmentCopyFailed": "OpenBot konnte {name} nicht kopieren.",
  "error.backend.routineNameRequired": "Ein Name für die Routine ist erforderlich.",
  "error.backend.routineNameTooLong": "Der Name der Routine ist zu lang.",
  "error.backend.routineInstructionRequired": "Eine Anweisung für die Routine ist erforderlich.",
  "error.backend.routineInstructionTooLong": "Die Anweisung der Routine ist zu lang.",
  "error.backend.routineScheduleInvalid": "Der Zeitplan der Routine ist ungültig.",
  "error.backend.routineIntervalTooShort":
    "Routinenintervalle müssen mindestens {minutes} Minuten betragen. Verwende {minutes} Minuten oder mehr oder einen täglichen, wöchentlichen oder cron-Zeitplan.",
  "error.backend.routineIntervalTooShortFixed":
    "Routine-Intervalle müssen mindestens {minutes} Minuten betragen. Verwende {minutes} Minuten oder mehr oder eine feste Uhrzeit.",
  "error.backend.routineCronTooOften":
    "Benutzerdefinierte Zeitpläne dürfen höchstens alle {minutes} Minuten ausgeführt werden.",
  "error.backend.routineAnchorInvalid": "Der Startpunkt des Routinenintervalls ist ungültig.",
  "error.backend.routineNoOccurrence": "Der Zeitplan enthält in den nächsten fünf Jahren keine Ausführung.",
  "error.backend.routineOncePassed":
    "Der Zeitpunkt dieser einmaligen Routine liegt in der Vergangenheit. Wähle ein späteres Datum oder eine spätere Uhrzeit.",
  "error.backend.routineTimezoneInvalid": "Die Zeitzone der Routine ist ungültig.",
  "error.backend.routineCronFields": "Benutzerdefinierte Zeitpläne müssen fünf cron-Felder verwenden.",
  "error.backend.routineCronValueInvalid": "Der cron-Wert {field} ist ungültig.",
  "error.backend.routineCronFieldEmpty": "Das cron-Feld {field} ist leer.",
  "error.backend.routineDeletionBusy": "Für diesen Agenten wird bereits eine andere Routine gelöscht.",
  "error.backend.routineWaitForAgent":
    "Warte, bis der Agentenvorgang abgeschlossen ist, bevor du eine Routine ausführst.",
  "error.backend.routineRunStarting":
    "Diese Routine wird noch gestartet. Versuche es erneut, sobald ihr Durchlauf beginnt.",
  "error.backend.routineRunNoSession":
    "OpenBot kann die aktive Routinen-Ausführung nicht unterbrechen, da ihre Anbietersitzung nicht verfügbar ist.",
  "error.backend.interruptSelf": "Ein Agent kann sich nicht selbst unterbrechen.",
  "error.backend.interruptOtherWork":
    "Dieser Agent arbeitet an einer Aufgabe, die nicht durch deine Nachricht gestartet wurde. Nur der Benutzer oder der Absender dieser Aufgabe kann ihn stoppen.",
  "error.backend.interruptSharedWork":
    "Der Durchgang dieses Agenten bearbeitet deine Nachricht und auch eine Nachricht des Benutzers oder eines anderen Agenten. Nur der Benutzer kann ihn stoppen, mit Agenten stoppen im Chat dieses Agenten.",
  "error.backend.interruptStarting":
    "Dieser Agent startet noch einen Durchlauf. Versuche es erneut, sobald der Durchlauf beginnt.",
  "error.backend.interruptNoSession":
    "OpenBot kann diesen Agenten nicht unterbrechen, da seine Anbietersitzung nicht verfügbar ist.",
  "error.backend.memoryTextRequired": "Ein Erinnerungstext ist erforderlich.",
  "error.backend.memoryTextTooLong": "Der Erinnerungstext ist zu lang.",
  "error.backend.mcpServerGone": "Dieser MCP-Server existiert nicht mehr.",
  "error.backend.routineFlowLinkGone": "Diese Verbindung existiert nicht mehr.",
  "error.backend.routineFlowSameAgent": "Ein Agent kann keine Arbeit an sich selbst übergeben.",
  "error.backend.routineFlowIntoOwner":
    "Die Routine beginnt mit ihrem eigenen Agenten. Dieser Agent kann daher keine Arbeit von einem anderen übernehmen.",
  "error.backend.routineFlowNotOnPath":
    "Dieser Agent gehört noch nicht zur Routine. Verbinde ihn zuerst mit der Routine.",
  "error.backend.routineFlowDuplicate": "Diese Agenten sind in dieser Routine bereits verbunden.",
  "error.backend.routineFlowCycle": "Diese Verbindung würde eine Schleife erzeugen.",
  "error.backend.routineFlowLinkLimit": "Eine Routine kann höchstens {limit} Verbindungen haben.",
  "error.backend.agentWaitLimit":
    "Dieser Agent hat bereits {count} offene Wartevorgänge. Schließe einen Wartevorgang mit openbot.close_wait, bevor du einen neuen öffnest.",
  "error.backend.agentWaitGone":
    "Dieser Wartevorgang ist nicht offen. Der Agent hat ihn geschlossen, oder jemand hat ihn abgebrochen.",
  "error.backend.agentWaitNoRequest":
    "Ein Wartevorgang braucht eine Nachricht, um fortzufahren. Dieser Durchlauf hat keine Nachricht.",
  "error.backend.agentWaitOwnChatOnly":
    "Öffne einen Wartevorgang in deinem eigenen Chat oder in einem Nebenthread. Eine Kanal- oder Messaging-Unterhaltung kann nicht warten.",
  "error.backend.agentWaitNoteRequired": "Gib eine kurze Notiz an, wofür der Wartevorgang ist.",
  "error.backend.agentWaitRoutineGone": "Dieser Agent hat keine Routine mit dieser ID.",
  "error.backend.agentWaitNoRoutine":
    "Nur eine Ausführung einer deiner Routinen weckt einen Wartevorgang, und du hast keine Routine. Erstelle eine mit openbot.create_routine und öffne dann den Wartevorgang.",
  "error.backend.markUnreadRemoteUnsupported":
    "Eine Nachricht als ungelesen markieren ist nur für Agenten auf diesem Computer verfügbar.",
  "error.backend.messageDeleteUnsupported": "Dieser Server unterstützt das Löschen von Nachrichten nicht.",
  "error.backend.messageDeleteNotFound": "Diese Nachricht ist nicht im Chat.",
  "error.backend.messageDeleteBusy":
    "Diese Nachricht gehört zu einem laufenden Durchlauf. Lösche sie, wenn der Durchlauf endet.",
  "error.backend.messageDeleteForbidden": "Du kannst nur die Nachrichten löschen, die du gesendet hast.",
  "error.backend.messagePinNotFound": "Diese Nachricht ist nicht im Chat.",
  "error.backend.messagePinLimit":
    "Dieser Chat hat 50 angeheftete Nachrichten. Löse eine, bevor du eine weitere anheftest.",
  "error.backend.routineFlowHandoffFailed": "Die Routine konnte die Arbeit nicht an diesen Agenten übergeben.",
  "error.backend.mcpServerLimit": "OpenBot verwaltet bis zu {limit} MCP-Server.",
  "error.backend.mcpServerNameTaken": "Ein MCP-Server mit dem Namen {name} existiert bereits.",
  "error.backend.mcpServerInvalid": "OpenBot kann diese MCP-Server-Konfiguration nicht speichern.",
  "error.backend.mcpHeaderNameInvalid":
    "Header-Namen dürfen keine Leerzeichen oder Zeichen wie : ( ) / enthalten. Verwende einen Namen wie Authorization und trage den Schlüssel oder das Token unter Wert ein.",
  "error.backend.mcpServerNoAnswer": "Der Server hat innerhalb von {seconds} Sekunden nicht geantwortet.",
  "error.backend.mcpServerNoAnswerWithOutput":
    "Der Server hat innerhalb von {seconds} Sekunden nicht geantwortet. Er schrieb: {detail}",
  "error.backend.mcpSignInNotAccepted": "Der Server hat diese Anmeldung nicht akzeptiert.",
  "error.backend.mcpSignInGrantRefused":
    "Der Server hat die Anmeldung nicht akzeptiert. Melde dich erneut an. Wenn das Problem bleibt, prüfe, ob dein Konto auf derselben Site oder in derselben Region wie diese App ist.",
  "error.backend.mcpSignInAccountRefused":
    "Der Server hat das Konto abgelehnt, mit dem du dich angemeldet hast. Prüfe, ob dieses Konto den Dienst nutzen darf. Für ein anderes Konto melde dich ab und dann wieder an.",
  "error.backend.mcpSignInClientRefused":
    "Der Anmeldeserver hat OpenBot beim Abschluss der Anmeldung nicht akzeptiert. Melde dich erneut an: OpenBot registriert sich erneut beim Server.",
  "error.backend.googleSignInNeedsAccount":
    "Melde dich zuerst bei deinem OpenBot-Konto an. OpenBot braucht es, um eine Google-Anmeldung abzuschließen.",
  "error.backend.googleSignInUnavailable":
    "OpenBot konnte die Google-Anmeldung nicht abschließen. Versuche es später erneut.",
  "error.backend.googleMcpDailyLimit":
    "{service} hat das heutige OpenBot-Limit für dieses Google-Konto erreicht. Ab morgen funktioniert es wieder.",
  "error.backend.googleMcpLimited":
    "Google hat die Nutzung von {service} vorübergehend begrenzt. Versuche es später erneut.",
  "error.backend.googleAppsLimitReached":
    "{service} wurde gestoppt: Dieser Server hat sein monatliches Credit-Limit für Google-Apps erreicht. Ein Owner oder Admin kann das Limit unter Servereinstellungen > Google-Apps ändern.",
  "error.backend.googleAppsNoCredits":
    "{service} wurde gestoppt: Dieser Server hat nicht genug Credits für weitere Aufrufe von Google-Apps. Ein Owner oder Admin kann unter Servereinstellungen > Google-Apps Credits kaufen.",
  "error.backend.googleAppsCreditsUnavailable":
    "OpenBot kann gerade keine Credits für Aufrufe von {service} bekommen. Versuche es später erneut.",
  "error.backend.googleAppsMonthlyLimit":
    "Dieser Server hat in diesem Monat keine bezahlten Aufrufe von Google-Apps mehr. Füge Credits hinzu und versuche es dann erneut.",
  "error.backend.mcpSignInAppRefused":
    "Der Anmeldeserver hat die Anmelde-App dieses Servers nicht akzeptiert. Prüfe die Client-ID und das Client-Secret der Anmelde-App und melde dich dann erneut an.",
  "error.backend.mcpSignInAppSecretMissing":
    "Der Anmeldeserver braucht ein Client-Secret. Gib das Client-Secret in der Anmelde-App dieses Servers ein und melde dich dann erneut an.",
  "error.backend.mcpCommandNotFound": "Befehl nicht gefunden: {command}",
  "error.backend.mcpProviderLimit":
    "Dieser Agent kann nur eine begrenzte Anzahl von MCP-Servern nutzen. Um diesen Server zu nutzen, schalte einen MCP-Server aus, den der Agent nicht braucht.",
  "error.backend.mcpRegistrationRefused":
    "Der Anmeldeserver akzeptiert OpenBot noch nicht als Anwendung. Dein Konto ist nicht die Ursache. Verwende eine andere Verbindungsmethode, etwa einen lokalen MCP-Server.",
  "error.backend.mcpRegistrationUnavailable":
    "Der Anmeldeserver kann OpenBot nicht als Anwendung registrieren. Dein Konto ist nicht die Ursache. Speichere zum Verbinden diesen Server unter Marketplace, Apps und füge ihm dann eine Anmelde-App hinzu.",
  "error.backend.mcpSignInAppNeeded":
    "Der Anmeldeserver kann OpenBot nicht als Anwendung registrieren. Dein Konto ist nicht die Ursache. Öffne zum Verbinden diesen Server unter Marketplace, Apps, klicke auf Verbindung testen und füge dann eine Anmelde-App hinzu.",
  "error.backend.mcpSignInAbandonedGeneric": "Die Anmeldung wurde abgebrochen.",
  "error.backend.mcpSignInForgotten": "Die MCP-Anmeldung wurde während ihrer Ausführung verworfen.",
  "error.backend.mcpSignInAbandoned": "Die MCP-Anmeldung wurde abgebrochen.",
  "error.backend.mcpSignInNoBrowser": "Diese MCP-Anmeldung kann keinen Browser öffnen.",
  "error.backend.mcpSignInNotWebPage": "Die Anmeldeadresse ist keine Webseite.",
  "error.backend.mcpSignInRequired":
    "Dieser Server verlangt eine Anmeldung. Wähle „Anmelden“, um im Browser fortzufahren.",
  "error.backend.mcpSignInOnHost":
    "Dieser Server verlangt eine Anmeldung. Melde dich in OpenBot auf dem Host-Computer bei ihm an.",
  "error.backend.mcpSignInNeedsHttps":
    "Dieser Server verlangt eine Anmeldung, und OpenBot meldet sich nur über https an. Ändere die URL in {url}.",
  "error.backend.mcpSignInOtherAddress":
    "Dieser Server meldet sich nur unter {url} an. Ändere die URL in diese Adresse und melde dich dann erneut an.",
  "error.backend.mcpSignInCancelled": "Die Anmeldung wurde abgebrochen.",
  "error.backend.mcpSignInTimedOut": "Die Anmeldung wurde im Browser nicht abgeschlossen.",
  "error.backend.mcpSignInRefused": "Die Anmeldeseite hat den Zugriff abgelehnt. Melde dich erneut an.",
  "error.backend.mcpSignInResponseTimedOut": "Die Antwort auf die Anmeldung kam nicht rechtzeitig an.",
  "error.backend.mcpSignInMetadataUnreadable":
    "OpenBot konnte die Anmeldeinformationen dieses Servers nicht lesen. Prüfe die Serveradresse und versuche es noch einmal.",
  "error.backend.mcpSignInAnswerUnreadable":
    "Der Anmeldeserver hat eine Antwort gesendet, die OpenBot nicht lesen kann. Wenn der Dienst dir einen API-Schlüssel oder ein Token gibt, füge ihn in den Einstellungen dieses Servers hinzu und teste die Verbindung erneut.",
  "error.backend.mcpServerExited":
    "Der Server wurde beendet, bevor er geantwortet hat. Führe den Befehl in einem Terminal aus, um seinen Fehler zu sehen.",
  "error.backend.mcpServerExitedWithOutput": "Der Server wurde beendet, bevor er geantwortet hat. Er schrieb: {detail}",
  "error.backend.mcpServerDownloadFailed":
    "Der Server ist nicht gestartet, weil sein Download fehlgeschlagen ist. Prüfe die Internetverbindung und versuche es dann erneut.",
  "error.backend.mcpServerFailedToStart": "Der Server ist nicht gestartet: {reason}",
  "error.backend.mcpServerProgramMissing":
    "OpenBot konnte den MCP-Server {name} nicht starten, weil sein Programm nicht auf dem Computer installiert ist, auf dem OpenBot läuft. Installiere die App, die {name} bereitstellt, auf diesem Computer, oder schalte {name} unter Marketplace, Apps aus.",
  "error.backend.mcpServerToolSchemaUnsupported":
    "{provider} kann den MCP-Server {name} nicht verwenden, weil sein Tool {tool} ein Eingabeformat hat, das {provider} nicht unterstützt. {provider}-Agenten arbeiten ohne {name}. Agenten mit anderen Anbietern können ihn weiter verwenden.",
  "error.backend.mcpServerToolCheckPending":
    "{provider}-Agenten verwenden den MCP-Server {name} in diesem Chat nicht, weil {name} seine Toolliste nicht rechtzeitig gesendet hat. Ein späterer Chat kann {name} verwenden, sobald OpenBot seine Tools geprüft hat.",
  "error.backend.mcpServerStartAbandoned":
    "{provider} hat nicht mehr gewartet, bevor der Server gestartet ist. Seine Agenten erhalten die Tools dieses Servers daher nicht.",
  "error.backend.mcpServerStoppedDuringCall":
    "Der MCP-Server hat angehalten, bevor er auf diesen Aufruf geantwortet hat.",
  "error.backend.mcpToolSchemaRefused":
    "Sein Tool {tool} hat ein Eingabeformat, das dieser Anbieter nicht lesen kann. Agenten mit anderen Anbietern erhalten den Server weiterhin.",
  "error.backend.mcpServerSignInForProvider":
    "{provider} konnte den MCP-Server {name} nicht verwenden, weil der Server eine Anmeldung verlangt. Öffne {name} unter Marketplace, Apps und wähle Anmelden.",
  "error.backend.mcpServerKeyForProvider":
    "{provider} konnte den MCP-Server {name} nicht verwenden, weil der Server einen Schlüssel verlangt. Öffne {name} unter Marketplace, Apps, wähle Bearbeiten und gib unter Header den richtigen Schlüssel ein.",
  "error.backend.mcpServerFailedForProvider":
    "{provider} konnte den MCP-Server {name} nicht starten. Öffne {name} unter Marketplace, Apps und wähle Verbindung testen, um die Ursache zu sehen.",
  "error.backend.mcpServerFailedInProvider":
    "{provider} konnte den MCP-Server {name} nicht starten. Seine Werkzeuge stehen {provider} nicht zur Verfügung. {provider} startet den Server selbst, daher kann der Verbindungstest in OpenBot erfolgreich sein. Starte einen neuen Chat, um es erneut zu versuchen.",
  "error.backend.mcpServerTimedOutInProvider":
    "{provider} konnte den MCP-Server {name} nicht starten, weil der Server nicht rechtzeitig geantwortet hat. Starte einen neuen Chat, um es erneut zu versuchen.",
  "error.backend.mcpServerUnavailableInProvider":
    "{provider} konnte den MCP-Server {name} nicht starten, weil der Server gerade nicht erreichbar ist. Warte ein paar Minuten und starte dann einen neuen Chat, um es erneut zu versuchen.",
  "error.backend.mcpServerUnreachableInProvider":
    "{provider} konnte den MCP-Server {name} nicht erreichen. Öffne {name} unter Marketplace, Apps und prüfe, ob die Adresse stimmt und der Server läuft. Starte dann einen neuen Chat, um es erneut zu versuchen.",
  "error.backend.mcpServerProgramNotFoundForProvider":
    "{provider} konnte den MCP-Server {name} nicht starten, weil OpenBot sein Programm nicht gefunden hat. Starte einen neuen Chat, um es erneut zu versuchen. Wenn er dann immer noch nicht startet, öffne {name} unter Marketplace, Apps, wähle Bearbeiten und prüfe seinen Befehl.",
  "error.backend.mcpServerNameConflictForProvider":
    "{provider} kann den MCP-Server {name} nicht verwenden, weil ein anderer MCP-Server für {provider} denselben Namen hat. Öffne {name} unter Marketplace, Apps, wähle Bearbeiten und gib ihm einen anderen Namen.",
  "error.backend.mcpServerWorkingDirectoryForProvider":
    "{provider} kann den MCP-Server {name} nicht starten, weil {provider} keinen Server in einem Arbeitsordner starten kann. Agenten mit anderen Anbietern können {name} weiter verwenden.",
  "error.backend.mcpServerOverLimitForProvider":
    "{provider}-Agenten bekommen den MCP-Server {name} nicht, weil sie nur eine begrenzte Anzahl von MCP-Servern nutzen können. Um {name} zu nutzen, schalte einen MCP-Server aus, den die Agenten nicht brauchen.",
  "error.backend.mcpServerConnectionForProvider":
    "{provider} konnte den MCP-Server {name} nicht verwenden, weil OpenBot seine Verbindung nicht vorbereiten konnte. Starte OpenBot neu und versuche es dann erneut.",
  "error.backend.githubToolsNotStarted":
    "{provider} konnte die GitHub-Tools nicht laden, weil GitHub nicht geantwortet hat. Öffne GitHub unter Marketplace, Apps und verbinde es erneut, wenn du dazu aufgefordert wirst. Starte dann einen neuen Chat, um es erneut zu versuchen.",
  "error.backend.computerUseNotStarted":
    "{provider} konnte die PC-Steuerung nicht starten, deshalb können Agenten gerade keine anderen Apps verwenden. Starte einen neuen Chat, um es erneut zu versuchen. Wenn es wieder fehlschlägt, starte OpenBot neu und prüfe die Einrichtung unter Einstellungen, PC-Steuerung.",
  "error.backend.mcpOAuthProxyUnavailable":
    "OpenBot konnte die lokale Anmeldeverbindung für diesen Server nicht starten. Starte OpenBot neu und versuche es dann erneut.",
  "error.backend.mcpOAuthSignInNeeded":
    "Die Anmeldung bei diesem MCP-Server ist beendet. Der Benutzer muss sich in OpenBot erneut anmelden.",
  "error.backend.mcpServerUnreachable": "OpenBot konnte den Server nicht erreichen. Prüfe die URL und dein Netzwerk.",
  "error.backend.mcpServerCertificateUntrusted":
    "OpenBot vertraut dem Sicherheitszertifikat dieses Servers nicht. Sorge dafür, dass der Computer, auf dem OpenBot läuft, ihm vertraut. Wenn du es nach dem Start von OpenBot als vertrauenswürdig markiert hast, beende OpenBot auf diesem Computer und öffne es erneut.",
  "error.backend.mcpLocalServerOff":
    "Unter {address} antwortet auf diesem Computer kein Server. Starte den Server oder schalte ihn in der App ein, die ihn ausführt, und versuche es dann erneut.",
  "error.backend.mcpServerBlocked":
    "Dieser Computer hat die Verbindung zum Server blockiert. Prüfe deine Firewall oder Sicherheitssoftware und versuche es dann erneut.",
  "error.backend.mcpServerIncompatible":
    "Unter dieser Adresse hat etwas geantwortet, aber nicht als MCP-Server über Streamable HTTP. Prüfe die URL und aktualisiere die App, die den Server ausführt.",
  "error.backend.mcpServerKeyNotAccepted":
    "Der Server hat den API-Schlüssel nicht akzeptiert. Prüfe den Schlüssel und versuche es erneut.",
  "error.backend.mcpRemoteBridge":
    "{reason} Dieser Befehl startet die mcp-remote-Brücke. Wähle stattdessen Streamable HTTP mit der URL {url}, dann meldet OpenBot dich an.",
  "error.backend.oauthNotHttps":
    "Der OAuth-Endpunkt {origin} verwendet kein https. Die Zugangsdaten wurden daher nicht gesendet.",
  "error.backend.oauthTooManyRedirects": "Der OAuth-Endpunkt hat zu oft weitergeleitet.",
  "error.backend.oauthRedirectOrigin":
    "Der OAuth-Endpunkt hat zu {origin} weitergeleitet. Die Zugangsdaten wurden daher nicht weitergegeben.",
  "error.backend.oauthTimedOut": "Der OAuth-Endpunkt {origin} hat nicht rechtzeitig geantwortet.",
  "error.backend.oauthResponseTooLarge": "Der OAuth-Endpunkt {origin} hat eine zu große Antwort gesendet.",
  "error.backend.oauthResponseUnreadable": "Die Antwort des OAuth-Endpunkts {origin} konnte nicht gelesen werden.",
  "error.backend.mcpOAuthPrivateEndpoint":
    "Der OAuth-Endpunkt {origin} liegt in einem privaten Netzwerk, der MCP-Server ist aber öffentlich. Die Zugangsdaten wurden daher nicht gesendet.",
  "error.backend.sidebarSectionLimit": "Ein Server kann bis zu {limit} Seitenleistenabschnitte haben.",
  "error.backend.sectionNameRequired": "Ein Abschnittsname ist erforderlich.",
  "error.backend.sectionNameTooLong": "Der Abschnittsname ist zu lang.",
  "error.backend.sidebarFolderTooDeep": "Ordner können nur drei Ebenen tief sein.",
  "error.backend.sidebarFolderMoveInvalid": "Dieser Ordner kann nicht dorthin verschoben werden.",
  "error.backend.libraryFolderName": "Ein Ordnername muss 1 bis {limit} Zeichen haben.",
  "error.backend.libraryFolderLimit": "Ein Server kann bis zu {limit} Bibliotheksordner haben.",
  "error.backend.libraryFolderFileLimit": "In den Bibliotheksordnern sind zu viele Dateien.",
  "error.backend.libraryFolderTooDeep": "Bibliotheksordner können nur {limit} Ebenen tief sein.",
  "error.backend.libraryFolderGone": "Der Ordner existiert nicht oder wurde bereits gelöscht.",
  "error.backend.libraryFolderOtherAgent": "Eine Datei kann nur in einen Ordner ihres Agenten verschoben werden.",
  "error.backend.libraryFolderMoveInvalid": "Dieser Ordner kann nicht dorthin verschoben werden.",
  "error.backend.dashboardCardLimit": "Das Dashboard kann nur {limit} Karten enthalten.",
  "error.backend.dashboardCardGone": "Die Karte existiert nicht oder wurde bereits entfernt.",
  "error.backend.customWidgetLimit": "Dieser Server kann nur {limit} Home-Bildschirm-Widgets speichern.",
  "error.backend.customWidgetGone": "Das Widget existiert nicht oder wurde bereits entfernt.",
  "error.backend.customWidgetPictureGone": "Das Widget-Bild existiert nicht oder wurde bereits ersetzt.",
  "error.backend.dashboardCardSize": "Die Karte kann diese Größe nicht haben.",
  "error.backend.dashboardChart": "Das Diagramm auf der Karte ist ungültig.",
  "error.backend.dashboardContent": "Titel oder Inhalt der Karte ist leer oder zu lang.",
  "error.backend.dashboardRefresh":
    "Die automatische Aktualisierung braucht einen Befehl und ein Intervall von 10 Sekunden bis 1 Tag.",
  "error.backend.dashboardPageLimit": "Das Dashboard kann nur {limit} Seiten enthalten.",
  "error.backend.dashboardPageGone": "Die Seite existiert nicht oder wurde bereits entfernt.",
  "error.backend.dashboardPagePublishUnavailable": "Melde dich bei OpenBot an, um eine Seite zu veröffentlichen.",
  "error.backend.dashboardPageContent":
    "Titel oder Text der Seite ist leer oder zu lang, oder ihre Quellen oder Routine sind ungültig.",
  "error.backend.dashboardPageMasked":
    "OpenBot verbirgt Geheimnisse, wenn es eine Seite zeigt, und würde einen Teil von {field} in Zeile {line}, Zeichen {column} verbergen. Dort kann ein gespeichertes Passwort, eine PIN oder ein Schlüssel Teil eines Wortes oder einer Farbe sein, oder ein Feld hat dort einen geheimen Namen wie key. Ändere diese Stelle und schreibe die Seite dann erneut.",
  "error.backend.workflowFolderLimit": "Ein Server kann bis zu {limit} Workflow-Ordner haben.",
  "error.backend.workflowFolderPlacementLimit": "In den Ordnern sind zu viele Workflows.",
  "error.backend.sectionNameDuplicate": "Abschnittsnamen müssen eindeutig sein.",
  "error.backend.directMessageRequired": "Schreibe zuerst eine Nachricht.",
  "error.backend.directMessageTooLong": "Eine Direktnachricht kann bis zu {limit} Zeichen haben.",
  "error.backend.directMessageSelf": "Du kannst dir selbst keine Direktnachricht senden.",
  "error.backend.readBoundaryUnavailable": "Die Leseposition ist nicht mehr verfügbar.",
  "error.backend.sharedFileOutside": "Die geteilte Datei muss im geteilten Verzeichnis liegen.",
  "error.backend.sharedPathIsFolder": "Der geteilte Pfad ist ein Ordner, keine Datei.",
  "error.backend.pathIsFolder":
    "Dieser Link führt zu einem Ordner, nicht zu einer Datei. Bitte den Agenten um einen Link zu einer Datei im Ordner.",
  "error.backend.spreadsheetTooLarge":
    "Diese Arbeitsmappe ist zu groß, um sie hier zu bearbeiten. Öffne sie in einer anderen App.",
  "error.backend.spreadsheetSheetMissing": "Dieses Blatt ist nicht mehr in der Arbeitsmappe. Öffne die Datei erneut.",
  "error.backend.spreadsheetEditFailed": "OpenBot konnte diese Arbeitsmappe nicht ändern.",
  "error.backend.sharedPathNotFile": "Der geteilte Pfad ist keine Datei.",
  "error.backend.workspaceFileOutside": "Die Arbeitsbereichsdatei muss im Arbeitsbereich des Agenten liegen.",
  "error.backend.workspacePathNotFile": "Der Arbeitsbereichspfad ist keine Datei.",
  "error.backend.workspacePathNotDirectory": "Der Arbeitsbereichspfad ist kein Ordner.",
  "error.backend.workspacePathMissing": "Unter {path} im Agentenarbeitsbereich {root} existiert nichts.",
  "error.backend.workspacePathMissingForMember": "Unter {path} im Agentenarbeitsbereich existiert nichts.",
  "error.backend.useChannelTaskControls": "Verwende für diesen Auftrag die Aufgabensteuerung des Kanals.",
  "error.backend.editFinished": "Diese Bearbeitung ist bereits abgeschlossen.",
  "error.backend.editCancelled":
    "Diese Bearbeitung wurde abgebrochen. Die Nachricht behält daher ihren ursprünglichen Text.",
  "error.backend.editSaved": "Diese Bearbeitung wurde bereits gespeichert.",
  "error.backend.editSavedDifferent":
    "Diese Bearbeitung wurde bereits mit anderem Inhalt gespeichert. Deine Änderungen wurden nicht gespeichert.",
  "error.backend.useChannelTaskControlsWork": "Verwende für Kanalarbeit die Aufgabensteuerung des Kanals.",
  "error.backend.steerTurnChanged":
    "Der aktive Durchlauf wurde geändert, bevor diese Nachricht gesteuert werden konnte.",
  "error.backend.steerUnsupported":
    "Dieser Anbieter kann einen laufenden Durchlauf nicht steuern. Deine Nachricht bleibt in der Warteschlange.",
  "error.backend.steerRoutineRun":
    "Gerade läuft eine Routine. Deine Nachricht bleibt in der Warteschlange und startet nach der Routine.",
  "error.backend.steerQueuedOnly": "Nur Nachrichten in der Warteschlange können gesteuert werden.",
  "error.backend.promptInactive": "Diese Rückfrage ist nicht mehr aktiv.",
  "error.backend.promptAnswerMismatch": "Eine Antwort passt zu keiner aktiven Frage.",
  "error.backend.approvalInactive": "Diese Genehmigung ist nicht mehr aktiv.",
  "error.backend.feedbackNeedsPhone":
    "Nur die OpenBot-Telefon-App kann diesen Bericht senden, weil sie Version und Supportprotokoll des Telefons hinzufügt. Öffne diesen Chat auf dem Telefon. Wenn du diese Meldung dort siehst, aktualisiere die Telefon-App.",
  "error.backend.takeoverInactive": "Diese Browserübernahme ist nicht mehr aktiv.",
  "error.backend.authSubmitting": "Die Authentifizierung wird bereits übermittelt.",
  "error.backend.apiKeyListFailed": "OpenBot konnte die gespeicherten API-Schlüssel nicht lesen.",
  "error.backend.apiKeySaveFailed": "OpenBot konnte den API-Schlüssel nicht speichern. Versuche es erneut.",
  "error.backend.apiKeySaving": "Der API-Schlüssel wird bereits gespeichert.",
  "error.backend.apiKeyAnswerUnreadable":
    "OpenBot konnte den API-Schlüssel nicht lesen. Gib einen Schlüssel mit höchstens 8.000 Zeichen ein und wähle, wer ihn nutzen darf.",
  "error.backend.authRequestInactive": "Diese sichere Authentifizierungsanfrage ist nicht mehr aktiv.",
  "error.backend.secureAuthUnavailable": "Die sichere Authentifizierung ist nicht verfügbar.",
  "error.backend.browserUrlRequired": "Eine Browser-URL ist erforderlich.",
  "error.backend.browserUrlTooLong": "Die Browser-URL ist zu lang.",
  "error.backend.browserTabLimit": "Im Browser können bis zu {limit} Tabs geöffnet sein.",
  "error.backend.browserProfileMissing":
    "Das Browserprofil dieses Agenten existiert nicht mehr. Wähle in den Agenteneinstellungen ein anderes Profil.",
  "error.backend.browserProfileNotFound": "Dieses Browserprofil existiert nicht mehr.",
  "error.backend.browserProfileNameTaken": "Es gibt bereits ein Browserprofil mit diesem Namen.",
  "error.backend.browserSessionInUse": "Ein Tab verwendet diese Browsersitzung noch. Versuche es noch einmal.",
  "error.backend.browserProfileLimit": "Du kannst bis zu {limit} Browserprofile haben.",
  "error.backend.browserProxyNotFound": "Dieser Proxy existiert nicht mehr.",
  "error.backend.browserProxyAddressInvalid":
    "Gib eine Proxy-Adresse ein, etwa socks5://host:1080 oder http://user:password@host:3128.",
  "error.backend.browserProxyLimit": "Du kannst bis zu {limit} Proxys haben.",
  "error.backend.browserProxyTaken": "Ein Proxy mit dieser Adresse existiert bereits.",
  "error.backend.browserProxyChanged":
    "Dieser Proxy wurde geändert, nachdem du ihn geöffnet hast. Sieh ihn dir erneut an und versuche es noch einmal.",
  "error.backend.browserProxyUnreachable": "Der Proxy {name} antwortet nicht, daher wurde die Seite nicht geöffnet.",
  "error.backend.browserProxySignInRefused":
    "Der Proxy {name} hat die Anmeldung abgelehnt, daher wurde die Seite nicht geöffnet.",
  "error.backend.browserSystemProxyFailed":
    "Der Proxy in den Einstellungen des Computers, auf dem OpenBot läuft, antwortet nicht oder hat die Verbindung abgelehnt, daher wurde die Seite nicht geöffnet. Prüfe die Proxy-Einstellungen dieses Computers.",
  "error.backend.browserSystemProxyOrSiteClosed":
    "Die Website oder der Proxy in den Einstellungen des Computers, auf dem OpenBot läuft, hat die Verbindung ohne Antwort geschlossen, daher wurde die Seite nicht geöffnet. Wenn sich keine Website öffnet, prüfe die Proxy-Einstellungen dieses Computers.",
  "error.backend.browserProfileProxyOrSiteClosed":
    "Die Website oder der Proxy dieses Browserprofils hat die Verbindung ohne Antwort geschlossen, daher wurde die Seite nicht geöffnet. Wenn sich keine Website öffnet, prüfe den Proxy des Profils.",
  "error.backend.browserProxyComputerUnreachable":
    "Der Computer dieses Profils antwortet nicht, daher wurde die Seite nicht geöffnet.",
  "error.backend.browserProxyMemberComputerOffline":
    "Der Computer von {name} ist offline, daher wurde die Seite nicht geöffnet. Öffne OpenBot auf diesem Computer. Ein Inhaber oder Admin kann den Proxy dieses Browserprofils auch auf „Automatisch“ stellen.",
  "error.backend.browserProxyComputerOffline":
    "Der Computer dieses Profils ist offline, daher wurde die Seite nicht geöffnet. Öffne OpenBot auf diesem Computer. Ein Inhaber oder Admin kann den Proxy dieses Browserprofils auch auf „Automatisch“ stellen.",
  "error.backend.browserProxyComputerSiteNotFound":
    "Der Computer dieses Profils findet diese Website nicht, daher wurde die Seite nicht geöffnet. Prüfe die Adresse. Wenn keine Website geöffnet wird, prüfe die Internetverbindung dieses Computers.",
  "error.backend.browserProxyComputerSiteNoAnswer":
    "Diese Website antwortet dem Computer dieses Profils nicht, daher wurde die Seite nicht geöffnet. Versuche es später erneut. Wenn keine Website geöffnet wird, prüfe die Internetverbindung dieses Computers.",
  "error.backend.browserProxyComputerLocalAddress":
    "Der Computer, den dieses Profil verwendet, öffnet nur öffentliche Websites. Adressen in einem lokalen Netzwerk öffnet er nicht, daher wurde die Seite nicht geöffnet.",
  "error.backend.browserCertificateUntrusted":
    "Das Sicherheitszertifikat dieser Website ist nicht vertrauenswürdig, daher wurde die Seite nicht geöffnet.",
  "error.backend.browserLowMemory":
    "Dieser Server hat wenig freien Arbeitsspeicher. Der Browser kann daher keinen weiteren Tab öffnen. Schließe einen Tab oder warte, bis andere Agenten fertig sind.",
  "error.backend.browserNoMemory":
    "Der Arbeitsspeicher dieses Servers ist fast voll. Der Browser kann daher jetzt keinen Tab öffnen. Warte, bis andere Agenten fertig sind, und versuche es dann erneut.",
  "error.backend.browserOpenFailed": "{url} konnte nicht geöffnet werden: {reason}",
  "error.backend.popupSecureInput":
    "Pop-ups sind während der sicheren Eingabe blockiert. Beende die sichere Eingabe oder brich sie ab und versuche es dann erneut auf der Seite.",
  "error.backend.popupUnsupportedType":
    "Dieser Pop-up-Typ wird nicht unterstützt. Verwende einen normalen Link oder eine Anmeldeschaltfläche auf der Seite.",
  "error.backend.popupUnsupportedAddress":
    "Dieses Pop-up verwendet eine nicht unterstützte Adresse. Verwende eine HTTP- oder HTTPS-Anmeldeoption auf der Seite.",
  "error.backend.popupTabLimit":
    "Die Grenze für Browser-Tabs wurde erreicht. Schließe einen Tab und versuche es dann erneut auf der Seite.",
  "error.backend.popupLoadFailed":
    "Das Pop-up konnte nicht geladen werden. Versuche die Anmeldung erneut auf der ursprünglichen Seite.",
  "error.backend.browserTabNotFound": "Browser-Tab nicht gefunden.",
  "error.backend.authActive": "Die Authentifizierung ist bereits aktiv.",
  "error.backend.authWebPageRequired": "Die sichere Authentifizierung erfordert HTTP/HTTPS.",
  "error.backend.authDigitsRange": "Authentifizierungscodes benötigen 4–12 Ziffern.",
  "error.backend.authExpired": "Die Authentifizierungsanfrage ist abgelaufen.",
  "error.backend.authDigitsRequired": "Gib die angeforderte Anzahl an Ziffern ein.",
  "error.backend.browserViewProtected": "Die Browseransicht ist während der Authentifizierung geschützt.",
  "error.backend.browserPreviewPageChanged":
    "Die Browserseite wurde während der Vorschau geändert. Versuche es erneut.",
  "error.backend.browserInputProtected": "Die Browsereingabe ist während der Authentifizierung geschützt.",
  "error.backend.mcpServerHttpCredentials":
    "Der Server hat mit {status} geantwortet. Prüfe den API-Schlüssel oder andere Zugangsdaten.",
  "error.backend.mcpServerHttpUrl":
    "Der Server hat mit {status} geantwortet. Prüfe die URL. Der Link ist möglicherweise falsch, abgelaufen oder gelöscht.",
  "error.backend.mcpServerTemporaryFailure": "{host} hat gerade ein Problem. Versuche es in ein paar Minuten erneut.",
  "error.backend.mcpServerBlocksNetwork":
    "{host} blockiert Verbindungen aus dem Netzwerk des Computers, auf dem OpenBot läuft. Erneutes Anmelden hilft nicht. Versuche es später erneut oder nutze ein anderes Netzwerk.",
  "error.backend.mcpServerBearerKey":
    "Dieser Server nutzt einen API-Schlüssel, keine Anmeldung. Setze unter Header den Schlüssel auf Authorization und den Wert auf Bearer, ein Leerzeichen und deinen API-Schlüssel.",
  "error.backend.mcpSignInAppUrl": "Die Anmelde-App braucht eine gültige Server-URL.",
  "error.backend.mcpSignInAppClientId": "Gib die Client-ID der Anmelde-App ein.",
  "error.backend.mcpSignInAppIssuerChanged":
    "Der Anmeldeserver dieses MCP-Servers hat sich geändert, daher hat OpenBot ihm die Anmelde-App nicht gesendet. Wenn die Änderung korrekt ist, entferne die Anmelde-App und füge sie erneut hinzu.",
  "error.backend.mcpSignInAppNoServer":
    "Speichere diesen MCP-Server als URL-Server, bevor du eine Anmelde-App hinzufügst.",
  "error.backend.mcpSignInAppUnavailable": "Dieser Computer kann keine Anmelde-App speichern.",
  "error.backend.taskMoveRefused":
    "Nur eine Nachricht, die du allein an diesen Agenten gesendet hast, kann als Aufgabe laufen.",
  "error.backend.taskNotFound": "Diese Aufgabe ist nicht verfügbar.",
  "error.backend.taskClosed": "Diese Aufgabe ist geschlossen. Öffne sie wieder, um eine Nachricht zu senden.",
  "error.backend.taskStillRunning": "Diese Aufgabe läuft noch. Warte, bis sie stoppt, und schließe sie dann.",
  "error.backend.threadNotFound": "Dieser Thread ist nicht verfügbar.",
  "error.backend.threadStillRunning": "Dieser Thread läuft noch. Stoppe ihn und versuche es dann erneut.",
  "error.backend.threadArchived": "Dieser Thread ist archiviert. Stelle ihn wieder her, um eine Nachricht zu senden.",
  "error.backend.threadTitleRequired": "Gib dem Thread einen kurzen Titel.",
  "error.backend.threadOpenLimitReached":
    "Dieser Agent hat {count} offene Threads. Archiviere einen Thread und starte dann einen anderen oder stelle einen wieder her.",
  "error.backend.threadRemoteUnsupported": "Threads sind nur für Agenten auf diesem Computer verfügbar.",
  "error.backend.branchSourceBusy": "Stoppe die laufende Runde, bevor du diesen Chat abzweigst.",
  "error.backend.branchMessageNotFound": "Du kannst nur von einer fertigen Antwort des Agenten abzweigen.",
  "error.backend.branchRemoteUnsupported": "Abzweigungen sind nur für Agenten auf diesem Computer verfügbar.",
  "error.backend.feedbackWithdrawRemoteUnsupported": "Bitte den Agenten, diesen Bericht zu entfernen.",
  "error.backend.threadMoveRefused":
    "Nur eine Nachricht, die du allein an diesen Agenten gesendet hast, kann in einem neuen Thread laufen.",
  "error.backend.taskTitleRequired": "Gib der Aufgabe einen kurzen Titel.",
  "error.backend.taskToolInvalid":
    "Gib der Aufgabe einen Titel mit höchstens 120 Zeichen und eine kurze Beschreibung, was zu tun ist.",
  "error.backend.taskControlInvalid":
    "Gib die taskId einer Aufgabe an, die du gestartet hast. Eine Nachricht braucht auch Text.",
  "error.backend.taskOwnChatOnly":
    "Starte eine Aufgabe nur aus deinem eigenen Chat. Ein Kanal, eine Messaging-Unterhaltung oder eine andere Aufgabe kann keine starten.",
  "error.backend.taskUnfinishedLimit":
    "Dieser Agent hat bereits {count} unfertige Aufgaben. Starte eine weitere Aufgabe, wenn eine davon endet.",
  "error.backend.taskOpenLimitReached":
    "Dieser Agent hat {count} offene Aufgaben. Schließe eine Aufgabe und starte oder öffne dann eine andere.",
  "error.backend.taskRemoteUnsupported": "Aufgaben sind nur für Agenten auf diesem Computer verfügbar.",
  "error.backend.taskMessageFailed":
    "OpenBot konnte die Nachricht nicht an die Aufgabe senden. Versuche es später erneut.",
  "error.backend.taskStartFailed":
    "OpenBot konnte die Aufgabe nicht starten. Erledige die Arbeit stattdessen in diesem Durchlauf.",
  "error.backend.uiBlockActionRunning": "OpenBot führt das noch aus. Warte, bis es fertig ist.",
  "error.backend.gmailDraftChanged":
    "Der Entwurf hat sich geändert, nachdem OpenBot ihn gezeigt hat, und wurde nicht gesendet. Bitte den Agenten, ihn erneut zu zeigen.",
  "error.backend.gmailSendFailed": "Gmail hat den Entwurf nicht gesendet: {reason}",
  "error.backend.outlookSendFailed": "Outlook hat den Entwurf nicht gesendet: {reason}",
  "error.backend.memorySourceSignedOut":
    "{name} ist für diesen Agenten nicht angemeldet. Bitte den Nutzer, sich in deinen Einstellungen erneut anzumelden.",
  "error.backend.memorySourceUnavailable":
    "{name} ist für diesen Agenten nicht verfügbar. Bitte den Nutzer, es in deinen Einstellungen erneut zu verbinden.",
  "error.backend.webhookDomainInvalid": "Gib einen Domainnamen ein, zum Beispiel hooks.example.com.",
  "error.backend.webhookDomainUnreachable":
    "OpenBot konnte https://{domain} nicht erreichen. Prüfe den DNS-Eintrag und das TLS-Zertifikat und versuche es erneut.",
  "error.backend.webhookDomainNotForwarded":
    "{domain} sendet Webhook-Anfragen nicht unverändert an hooks.openbot.run. Prüfe den Proxy und versuche es erneut.",
  "error.backend.dashboardPageChanged": "Die Dashboard-Seite hat sich geändert. Prüfe sie und versuche es erneut.",
} as const satisfies PartialTranslation<typeof source>;
