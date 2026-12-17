import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/startup";

export const messages = {
  "startup.failedTitle": "OpenBot konnte nicht starten",
  "startup.failedBody":
    "{message}\n\nDeine lokalen Daten wurden weder zurückgesetzt noch überschrieben. Schritte zur Wiederherstellung findest du in der Anleitung zur Fehlerbehebung.",
  "startup.damagedDataBody":
    "Die OpenBot-Daten auf diesem Computer sind beschädigt, und OpenBot kann sie nicht öffnen. Deine lokalen Daten wurden weder zurückgesetzt noch überschrieben.\n\nLösche den OpenBot-Datenordner nicht. Erstelle eine Kopie davon, bevor du es erneut versuchst. Wenn OpenBot nach mehreren Versuchen nicht öffnet, zeigt es ein Wiederherstellungsfenster. Dort kannst du die Diagnosedaten exportieren und die Datei mit deinem Bericht senden.",
  "startup.archiveChangedTitle": "OpenBot-Dateien wurden geändert",
  "startup.archiveChangedBody":
    "Ein anderes Programm hat die OpenBot-Datei app.asar geändert. OpenBot läuft jetzt, startet aber nicht mehr, wenn du es beendest.\n\nInstalliere OpenBot erneut, um es zu reparieren. Deine lokalen Daten bleiben erhalten.",
  "startup.archiveChangedDownload": "OpenBot laden",
  "startup.filesDamagedBody":
    "Einige OpenBot-Dateien sind beschädigt oder fehlen.\n\nInstalliere OpenBot erneut, um es zu reparieren. Deine lokalen Daten bleiben erhalten.",
  "startup.newerDataUpdatingTitle": "OpenBot wird aktualisiert",
  "startup.newerDataUpdatingBody":
    "Eine neuere Version von OpenBot hat deine Daten gespeichert. OpenBot installiert die neueste Version und startet dann neu.\n\nDeine lokalen Daten wurden nicht zurückgesetzt oder überschrieben.",
  "startup.newerDataTitle": "Neueste OpenBot-Version installieren",
  "startup.newerDataBody":
    "Eine neuere Version von OpenBot hat deine Daten gespeichert, und diese Version ({version}) kann sie nicht öffnen. Installiere die neueste Version, um deine Daten zu öffnen.\n\nDeine lokalen Daten wurden nicht zurückgesetzt oder überschrieben.",
  "startup.newerDataDownload": "OpenBot laden",
  "startup.newerDataGuide": "Anleitung öffnen",
  "startup.newerDataQuit": "Beenden",
  "startup.newerDataLoopTitle": "Das neueste OpenBot hat sich nicht geöffnet",
  "startup.newerDataLoopBody":
    "Eine neuere Version von OpenBot hat deine Daten gespeichert, und diese Version ({version}) kann sie nicht öffnen. OpenBot {loopVersion} wurde mehrmals hintereinander vor dem Öffnen beendet und wird daher nicht erneut installiert.\n\nInstalliere eine Version neuer als {loopVersion}, sobald eine verfügbar ist. Für Hilfe öffne die Anleitung.\n\nDeine lokalen Daten wurden nicht zurückgesetzt oder überschrieben.",
  "startup.newerDataReleases": "Versionen anzeigen",
  "startup.windowBlockedTitle": "OpenBot konnte sein Fenster nicht öffnen",
  "startup.windowBlockedBody":
    "Sicherheitssoftware auf diesem Computer hat wahrscheinlich das OpenBot-Fenster gestoppt. Installiere die neueste Version von OpenBot und starte sie dann erneut. Wenn OpenBot danach nicht öffnet, füge OpenBot.exe in deiner Sicherheitssoftware als vertrauenswürdige Anwendung hinzu. Die intelligente App-Steuerung in der Windows-Sicherheit hat dafür keine Einstellung.\n\nDeine lokalen Daten wurden nicht zurückgesetzt oder überschrieben.",
  "startup.windowBlockedUpdatingBody":
    "Sicherheitssoftware auf diesem Computer hat wahrscheinlich das OpenBot-Fenster gestoppt. OpenBot installiert die neueste Version und startet dann neu.\n\nDeine lokalen Daten wurden nicht zurückgesetzt oder überschrieben.",
  "startup.recoveryWindowTitle": "OpenBot-Wiederherstellung",
  "startup.recoveryTitle": "OpenBot wurde nicht geöffnet",
  "startup.recoveryBody": {
    one: "OpenBot {version} wurde {count} Mal in Folge vor dem Öffnen beendet. Deine lokalen Daten wurden nicht zurückgesetzt oder überschrieben.",
    other:
      "OpenBot {version} wurde {count} Mal in Folge vor dem Öffnen beendet. Deine lokalen Daten wurden nicht zurückgesetzt oder überschrieben.",
  },
  "startup.recoveryHint":
    "Versuche es erneut oder installiere die letzte Version, die sich geöffnet hat. Für Hilfe exportiere die Diagnosedaten und sende die Datei mit deinem Bericht.",
  "startup.recoveryHintLatest":
    "OpenBot hat keine frühere Version gefunden, die deine Daten öffnen kann. Versuche es erneut oder installiere die neueste Version. Für Hilfe exportiere die Diagnosedaten und sende die Datei mit deinem Bericht.",
  "startup.recoveryHintDamagedData":
    "Die OpenBot-Daten auf diesem Computer sind beschädigt. Eine andere OpenBot-Version kann sie auch nicht öffnen. Lösche den Datenordner nicht: Öffne ihn und erstelle eine Kopie. Exportiere dann die Diagnosedaten und sende die Datei mit deinem Bericht.",
  "startup.recoveryRetry": "Wiederholen",
  "startup.recoveryPreviousVersion": "Vorherige Version laden",
  "startup.recoveryLatestVersion": "Neueste Version laden",
  "startup.recoveryExportDiagnostics": "Diagnose exportieren",
  "startup.recoveryOpenDataFolder": "Datenordner öffnen",
  "startup.recoveryQuit": "Beenden",
  "startup.recoveryDiagnosticsSaved": "Die Diagnosedatei ist gespeichert.",
  "startup.recoveryActionFailed": "OpenBot konnte diese Aktion nicht ausführen.",
  "startup.databaseCheckTitle": "Datenbank wird geprüft",
  "startup.databaseCheckBody":
    "OpenBot prüft deine Daten, bevor es sich öffnet. Bei einer großen Datenbank kann das einige Minuten dauern.",
} as const satisfies PartialTranslation<typeof source>;
