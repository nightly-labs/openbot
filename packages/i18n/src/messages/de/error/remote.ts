import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/remote";

export const messages = {
  "error.remote.desktopSetupClientUpdate": "Aktualisiere den Client, um den Remote-Desktop einzurichten.",
  "error.remote.desktopSetupUnavailable": "Die Einrichtung des Remote-Desktops ist nicht verfügbar.",
  "error.remote.desktopTestUnavailable": "Remote-Desktop-Tests sind nicht verfügbar.",
  "error.remote.controlUnavailable": "Die Fernsteuerung ist nicht verfügbar.",
  "error.remote.controlSessionNotFound": "Fernsteuerungssitzung nicht gefunden.",
  "error.remote.controlNotAllowed": "Der Eigentümer dieses Computers erlaubt deiner Rolle keine Fernsteuerung.",
  "error.remote.controlDeclined": "Die Person an diesem Computer hat die Fernsteuerung nicht erlaubt.",
  "error.remote.testRuntimeUpdate": "Aktualisiere die macOS-Remote-Desktop-Laufzeit, um diesen Test auszuführen.",
  "error.remote.testOtherSessions": "Beende andere Remote-Desktop-Sitzungen, bevor du einen Test startest.",
  "error.remote.testPermissions":
    "Prüfe die Berechtigungen und die grafische Sitzung auf dem Host, bevor du den Test startest.",
  "error.remote.controlSessionEnded": "Die Fernsteuerungssitzung wurde beendet.",
  "error.remote.testPanelFailed": "Der Host konnte das Testfenster nicht öffnen.",
  "error.remote.sessionCapacity": "Der Host hat bereits vier aktive Sitzungen.",
  "error.remote.linuxNeedsX11": "Remote-Desktop unter Linux benötigt eine X11-Sitzung. Wayland wird nicht unterstützt.",
  "error.remote.macosUpdateRequired":
    "Remote-Desktop benötigt auf dem Host macOS {version} oder neuer. Aktualisiere macOS auf dem Host und versuche es dann erneut.",
  "error.remote.runtimeMissing":
    "Die Sunshine- und Moonlight-Web-Laufzeit fehlt oder wird auf diesem Host nicht unterstützt. Installiere die vollständige OpenBot-Version auf einem Mac, einem Windows-x64-Host oder einem Linux-x64-Host und starte OpenBot neu.",
  "error.remote.testActive": "Ein Remote-Desktop-Test ist aktiv. Versuche es nach seinem Abschluss erneut.",
  "error.remote.screenRecordingDenied":
    "Der Host hat OpenBot keine Bildschirmaufnahme erlaubt. Erlaube die Bildschirmaufnahme auf dem Host und versuche es erneut.",
  "error.remote.windowsSessionDisconnected":
    "Die Windows-Sitzung auf dem Host ist getrennt und hat keinen Bildschirm zum Teilen. Melde dich am Bildschirm des Hosts bei Windows an und versuche es erneut.",
  "error.remote.windowsNoActiveDisplay":
    "Am Host ist kein Bildschirm eingeschaltet, daher gibt es kein Bild zum Teilen. Schalte am Host einen Monitor oder Fernseher ein oder schließe einen an und versuche es erneut.",
  "error.remote.windowsCaptureDenied":
    "Windows auf dem Host lässt OpenBot den Bildschirm nicht aufzeichnen. Entsperre Windows am Bildschirm des Hosts, schließe alle Administrator-Abfragen und versuche es erneut. Wenn das Problem bleibt, starte den Host neu.",
  "error.remote.macScreenLocked":
    "Der Mac ist gesperrt und kann seinen Bildschirm nicht teilen. Entsperre den Mac an seinem Bildschirm und versuche es erneut.",
  "error.remote.streamTooSlowLowerQuality":
    "Die Verbindung zum Host ist zu langsam für das Bild. Versuche es erneut: Die nächste Verbindung nutzt eine niedrigere Qualität.",
  "error.remote.streamTooSlow":
    "Die Verbindung zum Host ist zu langsam für das Bild. Nutze ein schnelleres Netzwerk und versuche es erneut.",
  "error.remote.noPictureSwitchEncoder":
    "Der Host hat kein Bild gesendet. Versuche es erneut: Die nächste Verbindung nutzt eine Videoeinstellung, die auf mehr Computern funktioniert.",
  "error.remote.teamSessionExpired": "Die Teamsitzung ist abgelaufen.",
  "error.remote.finishTestBeforeSwitch": "Beende den Remote-Desktop-Test, bevor du den Bildschirm wechselst.",
  "error.remote.displayNotFound": "Remote-Bildschirm nicht gefunden.",
  "error.remote.displaySwitchInProgress": "Ein Bildschirmwechsel läuft.",
  "error.remote.localTestListenerUnavailable": "Der Empfänger für den lokalen Test ist nicht verfügbar.",
  "error.remote.localTestNotFound": "Lokale Testsitzung nicht gefunden.",
  "error.remote.runtimeUnavailable": "Die Remote-Desktop-Laufzeit ist nicht verfügbar.",
  "error.remote.sunshineStartFailed":
    "Sunshine wurde auf dem Host nicht gestartet. Prüfe die Remote-Desktop-Protokolle auf dem Host und versuche es erneut.",
  "error.remote.moonlightStartFailed":
    "Moonlight Web wurde auf dem Host nicht gestartet. Prüfe die Remote-Desktop-Protokolle auf dem Host und versuche es erneut.",
  "error.remote.pairingFailed":
    "Moonlight konnte auf dem Host nicht mit Sunshine gekoppelt werden. Versuche es erneut. Falls das Problem weiter auftritt, starte OpenBot auf dem Host neu.",
  "error.remote.runtimeStartFailed":
    "Die Remote-Desktop-Laufzeit wurde auf dem Host nicht gestartet. Prüfe die Remote-Desktop-Protokolle auf dem Host und versuche es erneut.",
  "error.remote.hostUnreachable": "Der Host ist nicht erreichbar.",
  "error.remote.signInToHostAgain": "Melde dich erneut bei diesem Host an.",
  "error.remote.invalidData": "Der Host hat ungültige Daten zurückgegeben.",
  "error.remote.unsafeData": "Der Host hat Daten zurückgegeben, die diese App nicht sicher verwenden konnte.",
  "error.remote.requestFailedStatus": "Die Anfrage an den Remote-Server ist fehlgeschlagen ({status}).",
  "error.remote.appUpdateRequired": "Aktualisiere diese OpenBot-App, bevor du dich mit dem Host verbindest.",
  "error.remote.identityNotVerified": "Die Serveridentität konnte nicht überprüft werden.",
  "error.remote.webRtcUnavailable": "Der WebRTC-Transport ist nicht verfügbar.",
  "error.remote.invalidCompatibility": "Der Host hat ungültige Kompatibilitätsinformationen zurückgegeben.",
  "error.remote.serverListUnreadable": "Die Liste der Remote-Server hat kein Format, das diese Version lesen kann.",
  "error.remote.serverNotFound": "Remote-Server nicht gefunden.",
  "error.remote.binaryEvent": "Der Host hat ein binäres Ereignis gesendet.",
  "error.remote.eventTooLarge": "Das Host-Ereignis war zu groß.",
  "error.remote.invalidKnownEvent": "Der Host hat ein ungültiges bekanntes Ereignis zurückgegeben.",
  "error.remote.invalidJson": "Der Host hat ungültiges JSON zurückgegeben.",
  "error.remote.eventsUnavailable": "Entfernte Ereignisse sind nicht verfügbar.",
  "error.remote.signInAgain": "Melde dich erneut an.",
  "error.remote.emailDeliveryUnavailable": "Der E-Mail-Versand ist nicht verfügbar.",
  "error.remote.inviteHostMismatch": "Der Einladungshost stimmt nicht mit seinem Token überein.",
  "error.remote.inviteIdentityMismatch": "Die Identität des Einladungshosts stimmt nicht mit seinem Token überein.",
  "error.remote.inviteAcceptedOtherHost": "Der Kontodienst hat einen anderen Host akzeptiert.",
  "error.remote.inviteIdentityChanged": "Die Identität des Einladungshosts wurde während der Annahme geändert.",
  "error.remote.localServerRemove": "Der lokale Server kann nicht entfernt werden.",
  "error.remote.desktopSetupHostUpdate":
    "Aktualisiere OpenBot auf dem Host, um die Remote-Desktop-Einrichtung zu prüfen.",
  "error.remote.desktopTestHostUpdate":
    "Aktualisiere OpenBot auf dem Host, um die Remote-Desktop-Einrichtung zu testen.",
  "error.remote.viewerProxyUnavailable": "Der lokale Proxy der Fernanzeige ist nicht verfügbar.",
  "error.remote.viewerTransportInvalid": "Der Transport der Fernanzeige ist ungültig.",
  "error.remote.viewerProxyNoPort": "Der lokale Proxy der Fernanzeige hat keinen Port erhalten.",
  "error.remote.inviteNeedsConnection": "Der Host muss sich einmal verbinden, bevor er Einladungen erstellen kann.",
  "error.remote.permanentInviteUnsupported": "Diese Serververbindung unterstützt keine dauerhaften Einladungslinks.",
  "error.remote.bridgeStartFailed": "Die Team-WebRTC-Brücke konnte nicht gestartet werden.",
  "error.remote.bridgeStopped": "Die Team-WebRTC-Brücke wurde gestoppt.",
  "error.remote.bridgeDidNotStart": "Die Team-WebRTC-Brücke wurde nicht gestartet.",
  "error.remote.bridgeNotReady": "Die Team-WebRTC-Brücke ist nicht bereit.",
  "error.remote.bridgeCommandTimeout": "Die Zeit für den Team-WebRTC-Befehl {command} ist abgelaufen.",
  "error.remote.bridgeCommandFailed": "Der Team-WebRTC-Befehl ist fehlgeschlagen.",
  "error.remote.webRtcFailed": "WebRTC ist fehlgeschlagen.",
  "error.remote.ownerCannotLeave": "Der Eigentümer kann diesen Host nicht verlassen.",
  "error.remote.ownerOnlyRemove": "Nur der Eigentümer kann diesen Server entfernen.",
  "error.remote.requestTimeout": "Die Zeit für die entfernte Anfrage ist abgelaufen.",
  "error.remote.requestFailed": "Die entfernte Anfrage ist fehlgeschlagen.",
  "error.remote.hostKeyMissing":
    "OpenBot kann diesen Server nicht prüfen, weil sein Sicherheitsschlüssel fehlt oder sich geändert hat. Bitte den Serverbesitzer, den Server zu prüfen.",
  "error.remote.connectionNotStarted":
    "OpenBot konnte die Verbindung zu diesem Server nicht starten. Wenn das weiter passiert, beende OpenBot und öffne es erneut.",
  "error.remote.connectionServiceUnreachable":
    "Dieser Computer erreicht den Verbindungsdienst von OpenBot nicht. Prüfe seine Internetverbindung. OpenBot verbindet sich automatisch wieder.",
  "error.remote.deviceConnectionServiceUnreachable":
    "Dieses Gerät erreicht den Verbindungsdienst von OpenBot nicht. Prüfe seine Internetverbindung und das VPN. OpenBot verbindet sich automatisch wieder.",
  "error.remote.serverAnswerTimeout":
    "Der Server hat nicht rechtzeitig geantwortet. OpenBot verbindet sich automatisch wieder.",
  "error.remote.signInConnectionClosed":
    "Die Verbindung zum Server wurde bei der Anmeldung getrennt. Wenn das wieder passiert, prüfe Datum und Uhrzeit auf dem Server und auf diesem Gerät.",
  "error.remote.connectionCancelled": "Die entfernte Verbindung wurde abgebrochen.",
  "error.remote.hostDisconnected":
    "Die Verbindung zum Server wurde unterbrochen. Prüfe, ob die Aktion abgeschlossen wurde, und versuche es dann erneut.",
  "error.remote.eventGap": "Die Ereignisfolge des Hosts hat eine Lücke.",
  "error.remote.malformedKnownEvent": "Der Host hat ein fehlerhaft formatiertes bekanntes Ereignis zurückgegeben.",
  "error.remote.fileTransportIsStopped": "Der WebRTC-Dateitransport ist gestoppt.",
  "error.remote.fileTooLarge": "Die Datei ist größer als 100 MB.",
  "error.remote.fileSetTooLarge": "Die aktive Dateimenge ist größer als 250 MB.",
  "error.remote.fileSetBusy":
    "Zu viele große Dateien werden gleichzeitig übertragen. Warte, bis sie fertig sind, und versuche es dann erneut.",
  "error.remote.fileTransferTimeout": "Die Zeit für die WebRTC-Dateiübertragung ist abgelaufen.",
  "error.remote.fileTransferFailed": "Die WebRTC-Dateiübertragung ist fehlgeschlagen.",
  "error.remote.fileResumeFailed":
    "Die WebRTC-Dateiübertragung konnte nicht vor Ablauf ihrer Frist fortgesetzt werden.",
  "error.remote.fileTransportStopped": "Der WebRTC-Dateitransport wurde gestoppt.",
  "error.remote.downloadStopped": "Der Download wurde gestoppt.",
  "error.remote.fileResumeExpired": "Die Frist zum Fortsetzen der WebRTC-Dateiübertragung ist abgelaufen.",
  "error.remote.hostRequestFailed": "Der Host konnte die Anfrage nicht abschließen.",
  "error.remote.responseTooLarge": "Die Antwort des Hosts ist zu groß, um sie an dieses Gerät zu senden.",
  "error.remote.sessionNotReady": "Die entfernte Sitzung ist nicht bereit.",
  "error.remote.peerDisconnected": "Die WebRTC-Gegenstelle hat die Verbindung getrennt.",
  "error.remote.tooManyStreams": "Es sind zu viele Host-Streams geöffnet.",
  "error.remote.streamSocketFailed": "Der Socket des Host-Streams ist fehlgeschlagen.",
  "error.remote.signalRecoveryFailed": "Die Wiederherstellung von Remote Signal ist fehlgeschlagen.",
  "error.remote.signalTimeout": "Die Zeit für die Remote-Signal-Verbindung ist abgelaufen.",
  "error.remote.serverConnectionReplaced": "Die Serververbindung wurde ersetzt.",
  "error.remote.selectedServerOffline": "Der gewählte Server ist offline.",
  "error.remote.hostConnectionOffline": "Die Host-Verbindung ist offline.",
  "error.remote.appInBackground": "Die App ist im Hintergrund.",
  "error.remote.desktopRestoreNeeded": "Die Desktop-Verbindung muss wiederhergestellt werden.",
  "error.remote.desktopOffline": "Der Desktop ist offline gegangen.",
  "error.remote.operationFailed": "Der entfernte Vorgang ist fehlgeschlagen.",
  "error.remote.connectionReplaced": "Die Verbindung wurde ersetzt.",
  "error.remote.desktopDidNotConnect": "Der Desktop hat sich nicht verbunden.",
  "error.remote.connectionDropped": "Der Server hat diese Verbindung nicht mehr. Die Verbindung wird neu aufgebaut.",
  "error.remote.dataBeforeAuth": "Der Host hat vor der Authentifizierung Daten gesendet.",
  "error.remote.eventStreamGap": "Der Ereignisstrom des Hosts hat eine Lücke.",
  "error.remote.malformedEvent": "Der Host hat ein fehlerhaft formatiertes Ereignis zurückgegeben.",
  "error.remote.desktopIdentityNotVerified": "Die Desktop-Identität konnte nicht überprüft werden.",
  "error.remote.attachmentConnectionChanged": "Die Anhangsverbindung wurde geändert.",
  "error.remote.desktopRequestTimeout": "Die Zeit für die Desktop-Anfrage ist abgelaufen.",
  "error.remote.requestNotSent": "Die Anfrage konnte nicht gesendet werden.",
  "error.remote.channelNotOpen": "Der WebRTC-Kanal ist nicht geöffnet.",
  "error.remote.channelBackpressure": "Im WebRTC-Kanal blieb ein Datenrückstau bestehen.",
  "error.remote.signalOffline": "Signal ist offline.",
  "error.remote.webRtcConnectionFailed": "Die WebRTC-Verbindung ist fehlgeschlagen.",
  "error.remote.serverDisconnected": "Der Server hat die Verbindung getrennt.",
  "error.remote.preferencesUnreadable": "Die gespeicherten Chateinstellungen konnten nicht gelesen werden.",
  "error.remote.accountAuthRequired": "Eine Kontoauthentifizierung ist erforderlich.",
  "error.remote.pairedIdentityChanged":
    "Die Identität des gekoppelten Desktops fehlt oder wurde geändert. Scanne einen neuen Code von diesem Desktop.",
  "error.remote.permanentInviteNoEmail": "Dauerhafte Einladungen können nicht per E-Mail gesendet werden.",
  "error.remote.selfHostedInviteNoEmail":
    "Eine Einladung von einem selbst gehosteten Kontodienst kann nicht per E-Mail gesendet werden. Kopiere den Link.",
  "error.remote.inviteOtherService": "Diese Einladung gehört zu einem anderen OpenBot-Dienst.",
  "error.remote.inviteFingerprintMismatch":
    "Die Identität des Einladungshosts stimmt nicht mit seinem Fingerabdruck überein.",
  "error.remote.inviteHostKeyMissing": "Der Schlüssel des Einladungshosts fehlt.",
  "error.remote.inviteKeyConflict": "Die Einladung steht im Konflikt mit dem vertrauenswürdigen Host-Schlüssel.",
  "error.remote.serviceRequestFailed": "Die Anfrage an den OpenBot-Dienst ist fehlgeschlagen.",
  "error.remote.downloadTimeout": "Die Zeit für den Anhangsdownload ist abgelaufen. Versuche es erneut.",
  "error.remote.attachmentConnectionClosed": "Die Anhangsverbindung wurde geschlossen.",
  "error.remote.tooManyDownloads": "Zu viele Anhangsdownloads.",
  "error.remote.downloadIncompleteRetry": "Der Anhangsdownload ist unvollständig. Versuche es erneut.",
  "error.remote.downloadIncomplete": "Der Anhangsdownload ist unvollständig.",
  "error.remote.downloadDamaged": "Der Anhangsdownload ist beschädigt. Versuche es erneut.",
  "error.remote.browserViewChanged": "Die Browseransicht wurde geändert.",
  "error.remote.browserViewNotConnected": "Die Browseransicht ist nicht verbunden.",
  "error.remote.uploadCancelled": "Der Anhangsupload wurde abgebrochen.",
  "error.remote.attachmentRejected": "Der Host hat den Anhang abgelehnt.",
  "error.remote.attachmentTooLarge": "Anhänge dürfen höchstens 10 MB groß sein.",
  "error.remote.attachmentBusy": "Warte, bis der aktuelle Anhang abgeschlossen ist.",
  "error.remote.attachmentChanged": "Die Datei hat sich geändert oder ist nicht verfügbar. Wähle sie erneut aus.",
  "error.remote.uploadTimeout": "Die Zeit für den Anhangsupload ist abgelaufen.",
  "error.remote.hostSessionActive": "Der Host hat bereits eine aktive entfernte Sitzung.",
  "error.remote.tooManyConnections": "Zu viele aktive entfernte Verbindungen.",
  "error.remote.serverRequestFailed": "Die Serveranfrage ist fehlgeschlagen.",
  "error.remote.sessionNotActive": "Die entfernte Sitzung ist nicht aktiv.",
  "error.remote.accountSessionEnded": "Die Kontositzung wurde beendet.",
  "error.remote.hostOffline": "Der Host ist offline.",
  "error.remote.sessionEnded": "Die entfernte Sitzung wurde beendet.",
  "error.remote.ticketInvalidOrExpired": "Das entfernte Ticket ist ungültig oder abgelaufen.",
  "error.remote.signalInvalidMessage": "Signal hat eine ungültige Nachricht zurückgegeben.",
  "error.remote.sessionInvalid": "Die entfernte Sitzung ist ungültig.",
  "error.remote.ticketInvalid": "Das Verbindungsticket ist ungültig.",
  "error.remote.mobileUpdateRequired": "Aktualisiere OpenBot Mobile oder die Desktop-App, bevor du dich verbindest.",
  "error.remote.connectionStepFailed": "Dieser Verbindungsschritt konnte nicht abgeschlossen werden.",
  "error.remote.signalNotConnected": "Signal ist nicht verbunden.",
  "error.remote.signalFrameUnreadable": "Signal hat einen Frame gesendet, den diese Gegenstelle nicht lesen kann.",
  "error.remote.webRtcCommandFailed": "Der WebRTC-Befehl ist fehlgeschlagen.",
  "error.remote.dataChannelFailed": "Der Kanal {kind} ist fehlgeschlagen.",
  "error.remote.hostBusy": "Der Host ist mit einer anderen Verbindung beschäftigt. Versuche es gleich noch einmal.",
  "error.remote.signalPermissionDenied":
    "Dein Konto hat keinen Zugriff auf diesen Host. Bitte den Eigentümer um Zugriff.",
  "error.remote.signalRateLimited": "Zu viele Verbindungsversuche. OpenBot versucht es in {seconds} Sekunden erneut.",
  "error.remote.signalProtocolError":
    "Signal und diese App verwenden kein gemeinsames Verbindungsprotokoll. Aktualisiere OpenBot und versuche es erneut.",
  "error.remote.signalRefused": "Signal hat die Verbindung abgelehnt.",
  "error.remote.signalClosed": "Die Verbindung zu Signal wurde geschlossen, bevor der Host geantwortet hat.",
  "error.remote.relayUnavailable":
    "Signal hat für diese Verbindung keine Relay-Server gesendet. Versuche es später erneut.",
  "error.remote.iceFailed":
    "Es konnte keine direkte Verbindung zum Host hergestellt werden. Eine Firewall, ein VPN oder ein Proxy kann sie blockieren.",
  "error.remote.hostPrivateNetwork":
    "Der Host bietet nur Adressen im privaten Netzwerk an (Tailscale oder dasselbe WLAN), und dieses Gerät erreicht sie nicht. Verbinde dieses Gerät mit diesem Netzwerk. Wenn der Host Privates Netzwerk nutzt, stelle auf dem Host Mobilverbindung > Wie Geräte sich verbinden auf Über OpenBot.",
  "error.remote.iceDisconnected": "Die direkte Verbindung zum Host wurde unterbrochen.",
  "error.remote.webrtcBlocked":
    "Dieses Gerät blockiert die Verbindung, die OpenBot braucht. Wenn der Blockierungsmodus aktiv ist, schalte ihn für OpenBot aus unter Einstellungen > Datenschutz & Sicherheit > Blockierungsmodus.",
  "error.remote.directoryUnreachable": "OpenBot konnte den OpenBot-Dienst nicht erreichen. Prüfe deine Verbindung.",
  "error.remote.directoryTimeout": "Der OpenBot-Dienst hat nicht rechtzeitig geantwortet. Versuche es erneut.",
  "error.remote.inviteAlreadyUsed": "Diese Einladung wurde bereits verwendet. Bitte um eine neue Einladung.",
  "error.remote.inviteNotFound": "Diese Einladung existiert nicht oder ist abgelaufen. Bitte um eine neue Einladung.",
  "error.remote.licenseUsersFull":
    "Die Lizenz des Serverbesitzers hat keinen freien Benutzer. Bitte den Besitzer, der Lizenz einen Benutzer hinzuzufügen.",
  "error.remote.memberLimitReached":
    "Dieser Host hat sein Mitgliederlimit erreicht. Bitte den Eigentümer, Platz zu schaffen.",
  "error.remote.hostNotRegistered": "Dieser Host ist nicht mehr beim OpenBot-Dienst registriert.",
  "error.remote.membershipEnded":
    "Du bist kein Mitglied dieses Hosts mehr. Bitte den Eigentümer um eine neue Einladung.",
  "error.remote.membershipChanged":
    "Jemand hat dieses Mitglied gleichzeitig geändert. Lade die Mitglieder neu und versuche es erneut.",
  "error.remote.accountSessionInactive": "Deine Anmeldung ist nicht mehr aktiv. Melde dich erneut an.",
  "error.remote.hostOtherAccount": "Dieser Host gehört zu einem anderen Konto.",
  "error.remote.remoteNotConfigured": "Remote-Verbindungen sind für diesen OpenBot-Dienst nicht eingerichtet.",
  "error.remote.hostRefused": "Der Host hat die Anfrage abgelehnt ({status}).",
  "error.remote.formUnavailable": "Dieses Formular ist nicht mehr verfügbar.",
  "error.remote.hostedServerRemoval": "Lösche einen gehosteten Server unter „Abrechnung“.",
  "error.remote.hostRemoved": "Der Eigentümer hat diesen Server aus dem Konto entfernt.",
  "error.remote.ownerTransferSelf":
    "Dieser Server gehört bereits dir. Gib die E-Mail-Adresse des neuen Eigentümers ein.",
  "error.remote.ownerTransferHosted": "Ein Server, den OpenBot hostet, kann den Eigentümer nicht wechseln.",
  "error.remote.ownerTransferInvalid":
    "Diese Eigentumsübertragung ist nicht mehr verfügbar. Bitte den Eigentümer, sie erneut zu senden.",
  "error.remote.channelsUnsupported": "Aktualisiere diesen Desktop-Server, um Kanäle zu verwenden.",
  "error.remote.channelDeleteUnsupported": "Aktualisiere diesen Desktop-Server, um Kanäle zu löschen.",
  "error.remote.historyRefreshFailed":
    "Die Nachricht wurde gesendet, aber der Chatverlauf konnte nicht aktualisiert werden.",
  "error.remote.taskHistoryRefreshFailed":
    "Die Aufgabe wurde geändert, aber der Chatverlauf konnte nicht aktualisiert werden.",
  "error.remote.serverNotLoaded": "OpenBot konnte den Server nicht laden. Versuche es erneut.",
  "error.remote.localServerNotStarted":
    "Der Server auf diesem Computer wurde nicht gestartet. Versuche es erneut. Wenn er nicht startet, starte OpenBot auf diesem Computer neu.",
  "error.remote.restoreConflict":
    "Einige Serverdateien fehlen oder wurden geändert. OpenBot kann den Server nicht sicher wiederherstellen.",
  "error.remote.localServerShared":
    "Ein anderes Konto nutzt diesen lokalen Arbeitsbereich. OpenBot kann ihn mit diesem Konto nicht löschen.",
  "error.remote.localServerCleanupPending":
    "OpenBot konnte nicht alle Serverdateien verschieben und versucht es beim nächsten Start erneut.",
  "error.remote.localServerBusy":
    "Warte, bis die Agenten, Workflows und Dateiübertragungen auf diesem Computer fertig sind. Versuche es dann erneut.",
  "error.remote.localServerAccountRemovalFailed":
    "Der Server ist auf seinem Computer gelöscht, aber das Konto führt ihn noch. Lösche ihn erneut, um ihn aus dem Konto zu entfernen.",
} as const satisfies PartialTranslation<typeof source>;
