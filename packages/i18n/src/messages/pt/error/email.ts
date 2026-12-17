import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/email";

export const messages = {
  "error.email.serverTooOld":
    "Este servidor não oferece suporte a E-mail. Atualize o OpenBot no computador que o executa.",
  "error.email.tooLargeToSend": "Este e-mail é grande demais para enviar a este cliente.",
  "error.email.auth": "O servidor de e-mail não aceita este nome de usuário e senha.",
  "error.email.appPassword":
    "Este provedor precisa de uma senha de app, não da sua senha normal. Crie uma senha de app nas configurações da sua conta e use-a aqui.",
  "error.email.oauthOnly":
    "Este provedor aceita apenas o próprio login, não uma senha. O OpenBot ainda não consegue se conectar a ele.",
  "error.email.network":
    "O OpenBot não consegue se conectar ao servidor de e-mail. Verifique o nome do servidor, a porta e a conexão com a internet.",
  "error.email.tls":
    "O servidor de e-mail não forneceu uma conexão segura válida. Verifique o nome do servidor e a configuração de segurança.",
  "error.email.timeout": "O servidor de e-mail não respondeu a tempo. Tente novamente.",
  "error.email.server": "O servidor de e-mail recusou a solicitação. Tente novamente mais tarde.",
  "error.email.keywords": "Este servidor de e-mail não consegue manter tags nas mensagens.",
  "error.email.duplicate": "Isto já existe.",
  "error.email.limit": "Este servidor tem o número máximo de caixas de correio. Remova uma antes de adicionar outra.",
  "error.email.missing": "Isto não existe mais. Carregue os e-mails novamente.",
  "error.email.tooLarge": "Os arquivos são grandes demais. Envie menos arquivos ou arquivos menores.",
  "error.email.filesGone": "Os arquivos anexados não estão mais no servidor. Remova-os e anexe-os de novo.",
  "error.email.secretStorage": "O OpenBot não consegue salvar a senha do e-mail neste computador.",
  "error.email.saveFailed": "O OpenBot não consegue salvar as configurações de e-mail neste computador.",
  "error.email.noReply": "O modelo não escreveu uma resposta. Tente novamente.",
} as const satisfies PartialTranslation<typeof source>;
