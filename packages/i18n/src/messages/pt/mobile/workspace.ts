import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/mobile/workspace";

export const messages = {
  "mobile.workspace.status.notConnected": "Sem conexão",
  "mobile.workspace.status.online": "Online",
  "mobile.workspace.status.offline": "Offline",
  "mobile.workspace.status.error": "Falha de conexão",
  "mobile.workspace.status.reconnecting": "Tentando reconectar",
  "mobile.workspace.status.unreachable": "Servidor inacessível",
  "mobile.workspace.status.unreachableHint": "Verifique se o servidor está ligado e conectado.",
  "mobile.workspace.status.attempt": "Tentativa {attempt}/{limit}",
  "mobile.workspace.status.attemptPrefix": "Tentativa ",
  "mobile.workspace.status.retryIn": "Tentando de novo em {seconds} segundos",
  "mobile.workspace.status.savedCopy": "Cópia salva",
  "mobile.workspace.status.tryNow": "Tentar agora",
  "mobile.workspace.section.agents": "Agentes",
  "mobile.workspace.error.directoryUnavailable": "O diretório do servidor não está disponível.",
  "mobile.workspace.error.sectionsLoadFailed": "Não foi possível carregar as pastas. Tente novamente.",
  "mobile.workspace.error.transportNotReady": "O transporte móvel não está pronto.",
  "mobile.workspace.error.sectionsUnsupported": "Este computador anfitrião não permite alterar pastas.",
  "mobile.workspace.error.sidebarOffline": "Conecte-se a este servidor para alterar as pastas.",
  "mobile.workspace.error.leaveOwnServer": "Só é possível sair de servidores remotos em que você entrou.",
  "mobile.workspace.error.removeOwnedServerOnly": "Somente o proprietário pode remover este servidor.",
  "mobile.workspace.error.agentNotOnHost": "O agente não está neste anfitrião.",
  "mobile.workspace.error.filesUnsupported":
    "Este anfitrião não oferece suporte ao gerenciamento de arquivos. Atualize o OpenBot no anfitrião.",
  "mobile.workspace.error.agentUnavailableOnHost": "O agente não está disponível neste anfitrião.",
  "mobile.workspace.error.agentUnavailable": "O agente não está disponível.",
  "mobile.workspace.error.formUnavailable": "Este formulário não existe mais.",
  "mobile.workspace.error.approvalInactive":
    "Esta solicitação não está mais aguardando. Outro dispositivo a respondeu ou a tarefa parou.",
  "mobile.workspace.error.approvalOffline": "Conecte-se ao servidor para responder a esta solicitação.",
  "mobile.workspace.alert.preferencesTitle": "Falha ao salvar as preferências do chat",
  "mobile.workspace.alert.preferencesBody": "Suas preferências anteriores foram mantidas. Tente de novo.",
  "mobile.workspace.alert.updateRequiredTitle": "É preciso atualizar",
  "mobile.workspace.alert.updateRequiredUnread":
    "Atualize este servidor de computador para marcar conversas como não lidas.",
  "mobile.workspace.alert.markUnreadTitle": "Não foi possível marcar como não lido",
  "mobile.workspace.alert.markUnreadBody": "Reconecte ao servidor e tente de novo.",
  "mobile.workspace.alert.markAllReadTitle": "Não foi possível marcar tudo como lido",
  "mobile.workspace.alert.markAllReadBody":
    "Alguns chats continuam não lidos. Conecte-se novamente ao servidor e tente de novo.",
  "mobile.workspace.alert.serverOrderTitle": "Falha ao salvar a ordem dos servidores",
  "mobile.workspace.alert.serverOrderBody": "Sua ordem anterior foi mantida. Tente de novo.",
  "mobile.workspace.error.connectFailed": "Falha na conexão com o servidor.",
  "mobile.workspace.error.disconnectFailed": "O servidor não foi desconectado corretamente.",
  "mobile.workspace.error.queueEditRejected": "O anfitrião não aceitou esta edição.",
} as const satisfies PartialTranslation<typeof source>;
