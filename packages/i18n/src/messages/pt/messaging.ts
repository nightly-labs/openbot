import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/messaging";

export const messages = {
  "messaging.help.invalid_token":
    "O Slack não aceita mais o OpenBot neste espaço de trabalho. Ele pode ter sido desinstalado. Conecte o espaço de trabalho novamente.",
  "messaging.help.secret_storage_unavailable":
    "O OpenBot não consegue ler os tokens salvos neste computador. Desconecte o espaço de trabalho e conecte-o novamente.",
  "messaging.help.relay_unavailable":
    "O OpenBot não consegue receber eventos do Slack neste computador. Entre na sua conta, dê um nome a este computador nas configurações do servidor e mantenha o OpenBot aberto.",
  "messaging.help.not_linked":
    "Este workspace não está vinculado a este servidor. Selecione Reconectar para vinculá-lo.",
  "messaging.discordHelp.invalid_token":
    "O Discord não aceita mais o OpenBot neste servidor do Discord. Ele pode ter sido removido. Conecte o servidor do Discord novamente.",
  "messaging.discordHelp.secret_storage_unavailable":
    "O OpenBot não consegue ler os tokens salvos neste computador. Desconecte o servidor do Discord e conecte-o novamente.",
  "messaging.discordHelp.relay_unavailable":
    "O OpenBot não consegue receber eventos do Discord neste computador. Entre na sua conta, dê um nome a este computador nas configurações do servidor e mantenha o OpenBot aberto.",
  "messaging.discordHelp.not_linked":
    "Este servidor do Discord não está vinculado a este servidor do OpenBot. Selecione Reconectar para vinculá-lo.",
  "messaging.help.connecting":
    "O OpenBot está se conectando ao Slack. Até terminar, o OpenBot não responde mensagens no Slack.",
  "messaging.discordHelp.connecting":
    "O OpenBot está se conectando ao Discord. Até terminar, o OpenBot não responde mensagens no Discord.",
} as const satisfies PartialTranslation<typeof source>;
