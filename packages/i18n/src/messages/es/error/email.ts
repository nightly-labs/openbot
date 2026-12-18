import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/email";

export const messages = {
  "error.email.serverTooOld": "Este servidor no admite el correo. Actualiza OpenBot en el equipo que lo ejecuta.",
  "error.email.tooLargeToSend": "Este correo es demasiado grande para enviarlo a este cliente.",
  "error.email.auth": "El servidor de correo no acepta este nombre de usuario y esta contraseña.",
  "error.email.appPassword":
    "Este proveedor necesita una contraseña de aplicación, no tu contraseña normal. Crea una contraseña de aplicación en los ajustes de tu cuenta y úsala aquí.",
  "error.email.oauthOnly":
    "Este proveedor solo acepta su propio inicio de sesión, no una contraseña. OpenBot todavía no puede conectarse a él.",
  "error.email.network":
    "OpenBot no puede conectarse al servidor de correo. Comprueba el nombre del servidor, el puerto y la conexión a internet.",
  "error.email.tls":
    "El servidor de correo no dio una conexión segura válida. Comprueba el nombre del servidor y el ajuste de seguridad.",
  "error.email.timeout": "El servidor de correo no respondió a tiempo. Vuelve a intentarlo.",
  "error.email.server": "El servidor de correo rechazó la solicitud. Vuelve a intentarlo más tarde.",
  "error.email.senderRefused":
    "El servidor de correo no permite que este buzón envíe desde esta dirección. Elige otra dirección en De.",
  "error.email.recipientRefused":
    "El servidor de correo rechazó a un destinatario. Revisa las direcciones de Para, Cc y Cco.",
  "error.email.messageRefused":
    "El servidor de correo rechazó este correo y no lo envió. Cambia el correo o pregunta el motivo a tu proveedor de correo.",
  "error.email.busy":
    "El servidor de correo no puede aceptar este correo ahora, así que no se envió. Vuelve a intentarlo más tarde.",
  "error.email.maybeSent":
    "El servidor de correo no confirmó este correo, así que es posible que ya se haya enviado. Pregunta a un destinatario antes de volver a enviarlo.",
  "error.email.keywords": "Este servidor de correo no puede guardar etiquetas en los mensajes.",
  "error.email.duplicate": "Esto ya existe.",
  "error.email.limit": "Este servidor tiene el número máximo de buzones. Elimina uno antes de añadir otro.",
  "error.email.missing": "Esto ya no existe. Vuelve a cargar el correo.",
  "error.email.tooLarge": "Los archivos son demasiado grandes. Envía menos archivos o archivos más pequeños.",
  "error.email.filesGone": "Los archivos adjuntos ya no están en el servidor. Quítalos y adjúntalos de nuevo.",
  "error.email.secretStorage": "OpenBot no puede guardar la contraseña del correo en este equipo.",
  "error.email.saveFailed": "OpenBot no puede guardar los ajustes del correo en este equipo.",
  "error.email.noReply": "El modelo no escribió una respuesta. Inténtalo de nuevo.",
} as const satisfies PartialTranslation<typeof source>;
