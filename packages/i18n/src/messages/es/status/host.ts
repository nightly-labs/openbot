import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/host";

export const messages = {
  "status.host.sessionRecovery":
    "OpenBot no puede leer la sesión guardada. Es posible que el llavero original esté bloqueado o no esté disponible. Recupera el acceso y reinicia el servidor antes de volver a iniciar sesión o restablecer la bóveda.",
  "status.host.registered": "Se registró este OpenBot para el acceso WebRTC.",
  "status.host.keyRotated": "Clave del servidor cambiada. Los dispositivos vinculados siguen vinculados.",
  "status.host.identityUpdated": "Identidad del servidor actualizada.",
  "status.host.starting": "Iniciando el host WebRTC…",
  "status.host.ready": "Este OpenBot está listo para conexiones WebRTC.",
  "status.host.readyEmailSubject": "Tu servidor de OpenBot está listo",
  "status.host.readyEmailTitle": "Tu servidor está listo",
  "status.host.readyEmailInstructions":
    "Inicia sesión en OpenBot con esta dirección de correo electrónico. Luego selecciona {name} en tu lista de servidores.",
  "status.host.readyEmailOpen": "Ir a OpenBot",
  "status.host.readyEmailHelp": "¿Necesitas ayuda? Responde a este correo.",
  "status.host.readyEmailFooter": "Recibes este correo porque pediste un servidor personalizado.",
  "status.host.signalLost": "Otros dispositivos no pueden llegar a este OpenBot ahora. Se vuelve a conectar.",
  "status.host.stopping": "Haciendo privado este OpenBot…",
  "status.host.private": "Este OpenBot es privado.",
  "status.host.removed": "Este OpenBot se quitó de tu cuenta. Publícalo de nuevo para compartirlo.",
} as const satisfies PartialTranslation<typeof source>;
