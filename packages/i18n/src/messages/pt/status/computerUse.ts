import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/computerUse";

export const messages = {
  "status.computerUse.driverNotStarted": "O driver de Uso do computador não iniciou. {reason}",
  "status.computerUse.driverStoppedBeforeAnswer": "O driver de Uso do computador parou antes de responder.",
  "status.computerUse.driverNoAnswer": "O driver de Uso do computador não respondeu. {reason}",
  "status.computerUse.driverStopped": "O driver de Uso do computador parou.",
  "status.computerUse.unsupported": "O Uso do computador está disponível no macOS, Windows e Linux.",
  "status.computerUse.driverMissing": "Esta versão do OpenBot não inclui um driver de Uso do computador.",
  "status.computerUse.inputRefused":
    "Nesta área de trabalho, o OpenBot não pode digitar nem clicar em outros apps. Para tarefas em sites, peça ao agente para usar o navegador do OpenBot.",
  "status.computerUse.progressActing": "Usando um aplicativo neste computador…",
  "status.computerUse.progressDeciding": "Decidindo a próxima etapa no aplicativo…",
  "status.computerUse.restartedSendMessage":
    "O Uso do computador foi reiniciado. Para continuar, envie uma mensagem quando o agente parar.",
} as const satisfies PartialTranslation<typeof source>;
