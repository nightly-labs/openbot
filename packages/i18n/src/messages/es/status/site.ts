import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/site";

export const messages = {
  "status.site.protectedTitle": "Página protegida",
  "status.site.passwordPrompt": "Esta página necesita una contraseña.",
  "status.site.passwordLabel": "Contraseña de la página",
  "status.site.open": "Abrir",
  "status.site.wrongPassword": "La contraseña no es correcta.",
  "status.site.unsupported": "Este navegador no puede abrir esta página.",
  "status.site.showPassword": "Mostrar la contraseña",
  "status.site.hidePassword": "Ocultar la contraseña",
  "status.site.encryptedNote": "Esta página está cifrada. Solo la contraseña puede abrirla.",
  "status.site.publishDashboard": "¿Publicar la última versión de «{title}» para cualquiera que tenga el enlace?",
  "status.site.publishLockedDashboard": "¿Publicar la última versión de «{title}» con contraseña?",
  "status.site.stopDashboard": "¿Dejar de publicar «{title}»?",
  "status.site.deleteDashboard": "¿Eliminar «{title}» para todos los miembros? No puedes deshacer esta acción.",
} as const satisfies PartialTranslation<typeof source>;
