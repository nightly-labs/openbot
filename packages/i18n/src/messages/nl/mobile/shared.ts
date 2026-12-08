import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/mobile/shared";

export const messages = {
  "mobile.shared.crop.choose": "Kies",
  "mobile.shared.crop.label": "Foto bijsnijden",
  "mobile.shared.crop.hint": "Sleep om de foto te verplaatsen. Knijp om te schalen.",
  "mobile.shared.splash.loading": "Account laden",
  "mobile.shared.photo.openFailed": "Kan deze foto niet openen. Probeer opnieuw.",
  "mobile.shared.photo.tooLarge": "OpenBot kan deze foto niet klein genoeg maken. Kies een eenvoudigere foto.",
  "mobile.shared.save.changes": "Wijzigingen opslaan",
  "mobile.shared.permission.openSettings": "Open Instellingen",
  "mobile.shared.permission.notNow": "Niet nu",
  "mobile.shared.permission.camera.title": "Cameratoegang staat uit",
  "mobile.shared.permission.camera.body":
    "Zet de camera voor OpenBot aan in Instellingen om codes te scannen en foto's te maken.",
  "mobile.shared.permission.microphone.title": "Microfoon staat uit",
  "mobile.shared.permission.microphone.body":
    "Zet de microfoon voor OpenBot aan in Instellingen om te dicteren en te praten.",
  "mobile.shared.permission.photos.title": "Fototoegang staat uit",
  "mobile.shared.permission.photos.body":
    "Zet fototoegang voor OpenBot aan in Instellingen om foto's te bewaren en toe te voegen.",
  "mobile.shared.permission.notifications.title": "Meldingen staan uit",
  "mobile.shared.permission.notifications.body":
    "Zet meldingen voor OpenBot aan in Instellingen om antwoorden en verzoeken te krijgen.",
  "mobile.shared.permission.location.title": "Locatietoegang staat uit",
  "mobile.shared.permission.location.body":
    "Zet locatietoegang voor OpenBot aan in Instellingen om je locatie te delen.",
  "mobile.shared.unavailable.permissionTitle": "Niet beschikbaar voor je rol",
  "mobile.shared.unavailable.permissionBody": "Vraag het een eigenaar of beheerder van deze server.",
  "mobile.shared.unavailable.updateTitle": "Deze server heeft een update nodig",
  "mobile.shared.unavailable.updateBody": "Werk OpenBot op deze server bij om dit op je telefoon te gebruiken.",
  "mobile.shared.unavailable.offlineTitle": "Deze server is offline",
  "mobile.shared.unavailable.offlineBody": "Dit verschijnt zodra de server verbindt.",
} as const satisfies PartialTranslation<typeof source>;
