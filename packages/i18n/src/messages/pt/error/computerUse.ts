import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/computerUse";

export const messages = {
  "error.computerUse.noAppToDrag": "Esta versão do OpenBot não tem nenhum aplicativo para arrastar.",
  "error.computerUse.helpWindowChanged": "A janela de ajuda de permissões mudou antes de o arrasto começar.",
  "error.computerUse.noAppToShow": "Esta versão do OpenBot não tem nenhum aplicativo para mostrar.",
  "error.computerUse.noDriver": "Este computador não tem um driver do Uso do computador.",
  "error.computerUse.socketPathTooLong":
    "O caminho do socket do Uso do computador tem {length} caracteres, e este sistema permite {limit}.",
  "error.computerUse.socketDirectoryNotDirectory":
    "O diretório do socket do Uso do computador {path} não é um diretório.",
  "error.computerUse.socketDirectoryOtherOwner":
    "O diretório do socket do Uso do computador {path} pertence a outro usuário.",
  "error.computerUse.socketDirectoryShared":
    "O diretório do socket do Uso do computador {path} está aberto a outros usuários.",
  "error.computerUse.socketNotReady": "Ele não aceitou uma conexão em {seconds} segundos. {reason}",
  "error.computerUse.stoppedByUser":
    "O usuário parou o Uso do computador deste agente. Não use o Uso do computador de novo neste turno.",
  "error.computerUse.pressUnconfirmed":
    "{detail}. O app não confirmou este clique, então ele pode já ter tido efeito. Antes de clicar de novo, leia a janela e confira o resultado, por exemplo a fila de impressão.",
} as const satisfies PartialTranslation<typeof source>;
