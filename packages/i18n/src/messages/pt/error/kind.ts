import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/kind";

export const messages = {
  "error.kind.network": "Falha ao conectar. Verifique sua conexão e tente de novo.",
  "error.kind.timeout": "A solicitação demorou demais. Verifique se a ação foi concluída antes de tentar de novo.",
  "error.kind.storage":
    "Não há espaço de armazenamento suficiente. Libere espaço no computador que executa o OpenBot e tente de novo.",
  "error.kind.filePermission":
    "O OpenBot não tem permissão para concluir esta ação. Verifique as permissões do arquivo ou da pasta e tente de novo.",
  "error.kind.notFound":
    "Um arquivo ou uma pasta necessária não foi encontrado. Restaure-o ou escolha outro e tente novamente.",
  "error.kind.readOnly": "Esta pasta é somente leitura. Escolha uma pasta em que você possa gravar e tente de novo.",
  "error.kind.conflict": "Já existe um item com este nome. Escolha um nome diferente e tente novamente.",
  "error.kind.auth": "Falha na autenticação. Verifique sua conta ou a conexão com o servidor e tente de novo.",
  "error.kind.permission": "Você não tem permissão para esta ação. Peça acesso ao proprietário.",
  "error.kind.rateLimit": "Solicitações demais. Aguarde um momento e tente novamente.",
  "error.kind.service": "O serviço está indisponível. Aguarde um momento e tente de novo.",
  "error.kind.clock":
    "Não foi possível estabelecer uma conexão segura porque a data ou a hora do computador que executa o OpenBot provavelmente está errada. Corrija a data e a hora e tente novamente.",
  "error.kind.interrupted": "A conexão foi encerrada antes de a resposta terminar. Envie sua mensagem novamente.",
} as const satisfies PartialTranslation<typeof source>;
