import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/computerUse";

export const messages = {
  "computerUse.permission.screenRecording.title": "Grabación de pantalla",
  "computerUse.permission.screenRecording.description": "Permite que OpenBot vea las ventanas de las aplicaciones.",
  "computerUse.permission.screenRecording.stillMissing":
    "Si el interruptor ya está activado, quita OpenBot de Grabación de pantalla y audio del sistema con − y añádelo de nuevo. Después, reinicia OpenBot.",
  "computerUse.permission.screenRecording.pane": "Grabación de pantalla y audio del sistema",
  "computerUse.permission.accessibility.title": "Accesibilidad",
  "computerUse.permission.accessibility.description": "Permite que OpenBot haga clic y escriba.",
  "computerUse.permission.accessibility.stillMissing":
    "Si el interruptor ya está activado, quita OpenBot de Accesibilidad con − y añádelo de nuevo.",
  "computerUse.permission.accessibility.pane": "Accesibilidad",
  "computerUse.error.check": "OpenBot no pudo comprobar el uso del equipo.",
  "computerUse.error.openSettings": "OpenBot no pudo abrir los Ajustes del Sistema.",
  "computerUse.error.startDriver": "OpenBot no pudo iniciar el controlador de uso del equipo.",
  "computerUse.checkAgain": "Comprobar",
  "computerUse.checking": "Comprobando el uso del equipo",
  "computerUse.unavailable.title": "El uso del equipo aún no está disponible",
  "computerUse.permissions.title": "Permisos del sistema",
  "computerUse.permissions.description": "macOS gestiona los permisos.",
  "computerUse.browserProfileAccess.title": "Usar perfiles del navegador con sesión iniciada",
  "computerUse.browserProfileAccess.description":
    "Todos los agentes con acceso al uso de este ordenador pueden usar la depuración remota para acceder a tus cuentas en Chrome y otros navegadores compatibles. Cambiar este ajuste reinicia el uso del ordenador.",
  "computerUse.ready.title": "El uso del equipo está listo",
  "computerUse.ready.description":
    "OpenBot puede ver las aplicaciones de este equipo e interactuar con ellas. Este sistema no solicita permisos adicionales.",
  "computerUse.limited.title": "El uso del equipo está limitado en este escritorio",
  "computerUse.openSettingsFailed.title": "No se pudieron abrir los Ajustes del Sistema",
  "computerUse.restartRequired.title": "Hay que reiniciar",
  "computerUse.restartRequired.description":
    "macOS sigue bloqueando los clics y la escritura. Si vuelve a pasar tras reiniciar, quita OpenBot de Accesibilidad y añádelo de nuevo.",
  "computerUse.restartRequired.action": "Reiniciar OpenBot",
  "computerUse.compact.title": "Activar el uso del equipo",
  "computerUse.compact.description": "Permite que OpenBot vea las aplicaciones de este equipo e interactúe con ellas.",
  "computerUse.granted": "Concedido",
  "computerUse.opening": "Abriendo…",
  "computerUse.manage": "Gestionar",
  "computerUse.grant": "Conceder",
  "computerUse.manageLabel": "Gestionar {permission}",
  "computerUse.grantLabel": "Conceder {permission}",
  "computerUse.help.title": "Activa {permission}",
  "computerUse.help.enabled": "Se ha activado {permission}",
  "computerUse.help.enableApp": "Activa el interruptor junto a {name}.",
  "computerUse.help.ifMissing": "Si la app no aparece, arrástrala a la lista.",
  "computerUse.help.select": "Pulsa {shortcut} para seleccionar un área.",
  "computerUse.help.reopen": "Si macOS te lo pide, cierra {name} y vuelve a abrirla.",
  "computerUse.help.dragLabel": "Arrastra {name} a los Ajustes del Sistema o pulsa para mostrarlo en Finder",
  "computerUse.help.showInFinder": "Mostrar en Finder",
  "computerUse.help.revealFailed": "No se pudo mostrar la aplicación en Finder.",
  "computerUse.help.dragFailed": "No se pudo arrastrar la aplicación.",
  "computerUse.highlight.working": "OpenBot está trabajando en {title}",
} as const satisfies PartialTranslation<typeof source>;
