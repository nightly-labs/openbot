import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/menu";

export const messages = {
  "menu.stopAllAgents": "Detener todos los agentes",
  "menu.checkForUpdates": "Buscar actualizaciones…",
  "menu.preferences": "Ajustes…",
  "menu.actualSize": "Tamaño real",
  "menu.zoomIn": "Ampliar",
  "menu.zoomOut": "Reducir",
  "menu.closeDeveloperTools": "Cerrar herramientas para desarrolladores",
  "menu.copyLink": "Copiar enlace",
  "menu.copyImage": "Copiar imagen",
  "menu.quit": "Salir de OpenBot",
  "menu.quitConfirmTitle": "¿Salir de OpenBot?",
  "menu.quitConfirmBody": "Los agentes y las rutinas se detienen hasta que vuelvas a abrir OpenBot.",
  "menu.quitConfirm": "Salir",
  "menu.quitHint": "Mantén pulsado ⌘Q o púlsalo dos veces para salir",
  "menu.closeWorkingTitle": { one: "{count} agente sigue trabajando", other: "{count} agentes siguen trabajando" },
  "menu.closeWorkingBody":
    "Si sales de OpenBot, los agentes se detienen. Déjalo abierto para que terminen. Para ver la ventana de nuevo, abre OpenBot.",
  "menu.closeKeepRunning": "Seguir",
  "menu.closeChoiceTitle": "¿Mantener OpenBot en ejecución después de cerrar la ventana?",
  "menu.closeChoiceBody":
    "Así los agentes, las rutinas y el acceso remoto continúan, y el icono de OpenBot en la bandeja del sistema vuelve a abrir la ventana. Si sales, se detienen hasta que vuelvas a abrir OpenBot. Puedes cambiarlo más tarde en Ajustes > Comportamiento de la aplicación.",
  "menu.trayOpen": "Abrir OpenBot",
  "menu.trayQuit": "Salir de OpenBot",
  "menu.trayTooltip": "OpenBot",
  "menu.hideDynamicIsland": "Ocultar Dynamic Island",
  "menu.undo": "Deshacer",
  "menu.redo": "Rehacer",
  "menu.cut": "Cortar",
  "menu.copy": "Copiar",
  "menu.paste": "Pegar",
  "menu.pasteAndMatchStyle": "Pegar y adaptar estilo",
  "menu.delete": "Eliminar",
  "menu.selectAll": "Seleccionar todo",
} as const satisfies PartialTranslation<typeof source>;
