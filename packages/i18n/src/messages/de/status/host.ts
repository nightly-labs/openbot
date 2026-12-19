import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/host";

export const messages = {
  "status.host.sessionRecovery":
    "OpenBot kann die gespeicherte Sitzung nicht lesen. Der ursprüngliche Schlüsselbund ist möglicherweise gesperrt oder fehlt. Stelle den Zugriff wieder her und starte den Server neu, bevor du dich erneut anmeldest oder den Tresor zurücksetzt.",
  "status.host.registered": "Dieser OpenBot wurde für den WebRTC-Zugriff registriert.",
  "status.host.keyRotated": "Serverschlüssel geändert. Gekoppelte Geräte bleiben gekoppelt.",
  "status.host.identityUpdated": "Serveridentität aktualisiert.",
  "status.host.starting": "WebRTC-Host wird gestartet…",
  "status.host.ready": "Dieser OpenBot ist für WebRTC-Verbindungen bereit.",
  "status.host.readyEmailSubject": "Dein OpenBot-Server ist bereit",
  "status.host.readyEmailTitle": "Dein Server ist bereit",
  "status.host.readyEmailInstructions":
    "Melde dich mit dieser E-Mail-Adresse bei OpenBot an. Wähle dann {name} aus deiner Serverliste aus.",
  "status.host.readyEmailOpen": "Zu OpenBot",
  "status.host.readyEmailHelp": "Brauchst du Hilfe? Antworte auf diese E-Mail.",
  "status.host.readyEmailFooter":
    "Du erhältst diese E-Mail, weil du einen individuell konfigurierten Server bestellt hast.",
  "status.host.signalLost": "Andere Geräte erreichen diesen OpenBot gerade nicht. Er verbindet sich erneut.",
  "status.host.stopping": "Dieser OpenBot wird auf privat gesetzt…",
  "status.host.private": "Dieser OpenBot ist privat.",
  "status.host.removed": "Dieser OpenBot wurde aus deinem Konto entfernt. Veröffentliche ihn erneut, um ihn zu teilen.",
} as const satisfies PartialTranslation<typeof source>;
