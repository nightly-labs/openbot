import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/extension";

export const messages = {
  "extension.signIn.unreachable":
    "OpenBot no puede conectarse a {host} desde este navegador. Comprueba que la extensión puede acceder a {host} en la configuración de Acceso a sitios y que ningún firewall, VPN o política de empresa lo bloquea. Después, vuelve a intentarlo.",
  "extension.signIn.accessOff": "Chrome bloquea OpenBot",
  "extension.signIn.accessOffDetail": "El acceso a {host} está desactivado.",
  "extension.signIn.allow": "Permitir",
  "extension.signIn.cannotReach": "No se puede conectar con OpenBot",
  "extension.signIn.tipVpn": "Desactiva tu VPN o proxy.",
  "extension.signIn.tipIt": "Pide a TI que permita {host}.",
  "extension.signIn.tipFirewall": "Permite Chrome en tu firewall.",
  "extension.signIn.connected": "Conectado a OpenBot",
  "extension.home.settings": "Ajustes",
  "extension.chat.queued": "En cola",
  "extension.chat.sendNowFailed": "No se pudo enviar el mensaje ahora. El agente lo recibirá cuando termine.",
  "extension.browser.shareTabs": "Compartir pestañas del navegador",
  "extension.browser.shareTabsDescription":
    "Permite a los agentes ver los títulos y direcciones de tus pestañas abiertas sin parámetros de consulta, y preguntar antes de usar una pestaña.",
  "extension.signIn.withApp": "Enviar a mis apps de OpenBot",
  "extension.signIn.appDescription": "Enviamos una solicitud de inicio de sesión a OpenBot en tu equipo y tu teléfono.",
  "extension.signIn.email": "Correo electrónico",
  "extension.signIn.approveTitle": "Aprueba en tu dispositivo",
  "extension.signIn.approveBody": "Abre OpenBot en uno de tus dispositivos y elige este número.",
  "extension.signIn.number": "Número {value}",
  "extension.signIn.deniedTitle": "Solicitud rechazada",
  "extension.signIn.deniedBody": "Alguien la rechazó en la app de OpenBot. Nadie inició sesión.",
  "extension.signIn.blockedTitle": "Número incorrecto",
  "extension.signIn.blockedBody": "Alguien eligió otro número en la app de OpenBot. Nadie inició sesión.",
  "extension.signIn.expiredTitle": "Solicitud caducada",
  "extension.signIn.expiredBody": "Nadie respondió en 5 minutos. Nadie inició sesión.",
  "extension.signIn.rateLimited": "Demasiadas solicitudes de inicio de sesión. Vuelve a intentarlo en {minutes} min.",
} as const satisfies PartialTranslation<typeof source>;
