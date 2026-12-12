import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/mobile/shared";

export const messages = {
  "mobile.shared.crop.choose": "Conferma",
  "mobile.shared.crop.label": "Ritaglia la foto",
  "mobile.shared.crop.hint": "Trascina per spostare la foto. Pizzica per ridimensionarla.",
  "mobile.shared.splash.loading": "Caricamento dell’account",
  "mobile.shared.photo.openFailed": "Non è stato possibile aprire questa foto. Riprova.",
  "mobile.shared.photo.tooLarge":
    "OpenBot non è riuscito a rimpicciolire abbastanza questa foto. Scegli una foto più semplice.",
  "mobile.shared.save.changes": "Salva le modifiche",
  "mobile.shared.permission.openSettings": "Apri Impostazioni",
  "mobile.shared.permission.notNow": "Non ora",
  "mobile.shared.permission.camera.title": "L’accesso alla fotocamera è disattivato",
  "mobile.shared.permission.camera.body":
    "Attiva la fotocamera per OpenBot in Impostazioni per scansionare codici e scattare foto.",
  "mobile.shared.permission.microphone.title": "Il microfono è disattivato",
  "mobile.shared.permission.microphone.body": "Attiva il microfono per OpenBot in Impostazioni per dettare e parlare.",
  "mobile.shared.permission.photos.title": "L’accesso alle foto è disattivato",
  "mobile.shared.permission.photos.body":
    "Attiva l’accesso alle foto per OpenBot in Impostazioni per salvare e allegare foto.",
  "mobile.shared.permission.notifications.title": "Le notifiche sono disattivate",
  "mobile.shared.permission.notifications.body":
    "Attiva le notifiche per OpenBot in Impostazioni per ricevere risposte e richieste.",
  "mobile.shared.permission.location.title": "L’accesso alla posizione è disattivato",
  "mobile.shared.permission.location.body":
    "Attiva l’accesso alla posizione per OpenBot in Impostazioni per condividere la tua posizione.",
  "mobile.shared.unavailable.permissionTitle": "Non disponibile per il tuo ruolo",
  "mobile.shared.unavailable.permissionBody": "Chiedi a un proprietario o a un admin di questo server.",
  "mobile.shared.unavailable.updateTitle": "Questo server deve essere aggiornato",
  "mobile.shared.unavailable.updateBody": "Aggiorna OpenBot su questo server per usarlo sul telefono.",
  "mobile.shared.unavailable.offlineTitle": "Questo server è offline",
  "mobile.shared.unavailable.offlineBody": "Appare quando il server si connette.",
} as const satisfies PartialTranslation<typeof source>;
