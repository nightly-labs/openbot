import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/mobile/shared";

export const messages = {
  "mobile.shared.crop.choose": "Elegir",
  "mobile.shared.crop.label": "Recorte de foto",
  "mobile.shared.crop.hint": "Arrastra para mover la foto. Pellizca para cambiar su tamaño.",
  "mobile.shared.splash.loading": "Cargando cuenta",
  "mobile.shared.photo.openFailed": "No se pudo abrir esta foto. Vuelve a intentarlo.",
  "mobile.shared.photo.tooLarge": "OpenBot no pudo reducir esta foto lo suficiente. Elige una foto más sencilla.",
  "mobile.shared.save.changes": "Guardar cambios",
  "mobile.shared.permission.openSettings": "Abrir Ajustes",
  "mobile.shared.permission.notNow": "Ahora no",
  "mobile.shared.permission.camera.title": "El acceso a la cámara está desactivado",
  "mobile.shared.permission.camera.body":
    "Activa la cámara para OpenBot en Ajustes para escanear códigos y hacer fotos.",
  "mobile.shared.permission.microphone.title": "El micrófono está desactivado",
  "mobile.shared.permission.microphone.body": "Activa el micrófono para OpenBot en Ajustes para dictar y hablar.",
  "mobile.shared.permission.photos.title": "El acceso a las fotos está desactivado",
  "mobile.shared.permission.photos.body":
    "Activa el acceso a las fotos para OpenBot en Ajustes para guardar y adjuntar fotos.",
  "mobile.shared.permission.notifications.title": "Las notificaciones están desactivadas",
  "mobile.shared.permission.notifications.body":
    "Activa las notificaciones para OpenBot en Ajustes para recibir respuestas y solicitudes.",
  "mobile.shared.permission.location.title": "El acceso a la ubicación está desactivado",
  "mobile.shared.permission.location.body":
    "Activa el acceso a la ubicación para OpenBot en Ajustes para compartir tu ubicación.",
  "mobile.shared.unavailable.permissionTitle": "No disponible para tu rol",
  "mobile.shared.unavailable.permissionBody": "Pregunta a un propietario o administrador de este servidor.",
  "mobile.shared.unavailable.updateTitle": "Este servidor necesita una actualización",
  "mobile.shared.unavailable.updateBody": "Actualiza OpenBot en este servidor para usar esto en tu teléfono.",
  "mobile.shared.unavailable.offlineTitle": "Este servidor está desconectado",
  "mobile.shared.unavailable.offlineBody": "Esto aparece cuando el servidor se conecta.",
} as const satisfies PartialTranslation<typeof source>;
