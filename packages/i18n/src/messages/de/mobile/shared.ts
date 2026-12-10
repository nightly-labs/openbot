import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/mobile/shared";

export const messages = {
  "mobile.shared.crop.choose": "Auswählen",
  "mobile.shared.crop.label": "Bildausschnitt",
  "mobile.shared.crop.hint": "Ziehe, um das Bild zu bewegen. Ziehe mit zwei Fingern, um die Größe zu ändern.",
  "mobile.shared.splash.loading": "Konto wird geladen",
  "mobile.shared.photo.openFailed": "Dieses Bild konnte nicht geöffnet werden. Versuche es erneut.",
  "mobile.shared.photo.tooLarge":
    "OpenBot konnte dieses Bild nicht ausreichend verkleinern. Wähle ein einfacheres Bild.",
  "mobile.shared.save.changes": "Änderungen speichern",
  "mobile.shared.permission.openSettings": "Einstellungen öffnen",
  "mobile.shared.permission.notNow": "Nicht jetzt",
  "mobile.shared.permission.camera.title": "Kamerazugriff ist aus",
  "mobile.shared.permission.camera.body":
    "Erlaube OpenBot in den Einstellungen die Kamera, um Codes zu scannen und Fotos aufzunehmen.",
  "mobile.shared.permission.microphone.title": "Mikrofon ist aus",
  "mobile.shared.permission.microphone.body":
    "Erlaube OpenBot in den Einstellungen das Mikrofon, um zu diktieren und zu sprechen.",
  "mobile.shared.permission.photos.title": "Fotozugriff ist aus",
  "mobile.shared.permission.photos.body":
    "Erlaube OpenBot in den Einstellungen den Fotozugriff, um Fotos zu sichern und anzuhängen.",
  "mobile.shared.permission.notifications.title": "Mitteilungen sind aus",
  "mobile.shared.permission.notifications.body":
    "Erlaube OpenBot in den Einstellungen Mitteilungen, um Antworten und Anfragen zu erhalten.",
  "mobile.shared.permission.location.title": "Standortzugriff ist aus",
  "mobile.shared.permission.location.body":
    "Erlaube OpenBot in den Einstellungen den Standortzugriff, um deinen Standort zu teilen.",
  "mobile.shared.unavailable.permissionTitle": "Für deine Rolle nicht verfügbar",
  "mobile.shared.unavailable.permissionBody": "Frage einen Eigentümer oder Admin dieses Servers.",
  "mobile.shared.unavailable.updateTitle": "Dieser Server braucht ein Update",
  "mobile.shared.unavailable.updateBody":
    "Aktualisiere OpenBot auf diesem Server, um das auf deinem Telefon zu nutzen.",
  "mobile.shared.unavailable.offlineTitle": "Dieser Server ist offline",
  "mobile.shared.unavailable.offlineBody": "Das erscheint, sobald der Server verbunden ist.",
} as const satisfies PartialTranslation<typeof source>;
