import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/computerUse";

export const messages = {
  "computerUse.permission.screenRecording.title": "Bildschirmaufnahme",
  "computerUse.permission.screenRecording.description": "Erlaubt OpenBot, App-Fenster zu sehen.",
  "computerUse.permission.screenRecording.stillMissing":
    "Ist der Schalter schon an, entferne OpenBot mit − aus „Bildschirm- und Systemaudioaufnahme“ und füge es erneut hinzu. Starte OpenBot dann neu.",
  "computerUse.permission.screenRecording.pane": "Bildschirm- und Systemaudioaufnahme",
  "computerUse.permission.accessibility.title": "Bedienungshilfen",
  "computerUse.permission.accessibility.description": "Erlaubt OpenBot, zu klicken und zu tippen.",
  "computerUse.permission.accessibility.stillMissing":
    "Ist der Schalter schon an, entferne OpenBot mit − aus „Bedienungshilfen“ und füge es erneut hinzu.",
  "computerUse.permission.accessibility.pane": "Bedienungshilfen",
  "computerUse.error.check": "OpenBot konnte die Computersteuerung nicht prüfen.",
  "computerUse.error.openSettings": "OpenBot konnte die Systemeinstellungen nicht öffnen.",
  "computerUse.error.startDriver": "OpenBot konnte den Treiber für die Computersteuerung nicht starten.",
  "computerUse.checkAgain": "Erneut prüfen",
  "computerUse.checking": "Computersteuerung wird geprüft",
  "computerUse.unavailable.title": "Computersteuerung ist noch nicht verfügbar",
  "computerUse.permissions.title": "Systemberechtigungen",
  "computerUse.permissions.description": "macOS verwaltet die Berechtigungen.",
  "computerUse.browserProfileAccess.title": "Angemeldete Browserprofile verwenden",
  "computerUse.browserProfileAccess.description":
    "Alle Agenten mit Computerzugriff auf diesem Gerät können über Remote-Debugging auf deine Konten in Chrome und anderen unterstützten Browsern zugreifen. Eine Änderung startet den Computerzugriff neu.",
  "computerUse.ready.title": "Die Computersteuerung ist bereit",
  "computerUse.ready.description":
    "OpenBot kann Apps auf diesem Computer sehen und bedienen. Dieses System fordert keine zusätzliche Berechtigung an.",
  "computerUse.limited.title": "Die Computersteuerung ist auf diesem Desktop eingeschränkt",
  "computerUse.openSettingsFailed.title": "Systemeinstellungen konnten nicht geöffnet werden",
  "computerUse.restartRequired.title": "Neustart erforderlich",
  "computerUse.restartRequired.description":
    "macOS blockiert weiterhin Klicks und Eingaben. Wenn das nach einem Neustart wieder passiert, entferne OpenBot aus „Bedienungshilfen“ und füge es erneut hinzu.",
  "computerUse.restartRequired.action": "OpenBot neu starten",
  "computerUse.compact.title": "Computersteuerung aktivieren",
  "computerUse.compact.description": "Erlaube OpenBot, Apps auf diesem Computer zu sehen und zu bedienen.",
  "computerUse.granted": "Erteilt",
  "computerUse.opening": "Wird geöffnet…",
  "computerUse.manage": "Verwalten",
  "computerUse.grant": "Erteilen",
  "computerUse.manageLabel": "{permission} verwalten",
  "computerUse.grantLabel": "{permission} erteilen",
  "computerUse.help.title": "{permission} aktivieren",
  "computerUse.help.enabled": "{permission} ist aktiv",
  "computerUse.help.enableApp": "Aktiviere den Schalter neben {name}.",
  "computerUse.help.ifMissing": "Fehlt die App? Ziehe sie in die Liste.",
  "computerUse.help.select": "Drücke {shortcut}, um einen Bereich auszuwählen.",
  "computerUse.help.reopen": "Wenn macOS dich dazu auffordert, beende und öffne {name} erneut.",
  "computerUse.help.dragLabel":
    "Ziehe {name} in die Systemeinstellungen oder drücke darauf, um es im Finder anzuzeigen",
  "computerUse.help.showInFinder": "Im Finder anzeigen",
  "computerUse.help.revealFailed": "Die Anwendung konnte nicht im Finder angezeigt werden.",
  "computerUse.help.dragFailed": "Die Anwendung konnte nicht gezogen werden.",
  "computerUse.highlight.working": "OpenBot arbeitet in {title}",
} as const satisfies PartialTranslation<typeof source>;
