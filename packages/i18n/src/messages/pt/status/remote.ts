import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/remote";

export const messages = {
  "status.remote.setupMacOnly": "A configuração das permissões só existe no macOS.",
  "status.remote.setupInstallHost": "Instale o componente anfitrião da área de trabalho remota e verifique de novo.",
  "status.remote.setupUpdateRuntime":
    "Atualize o runtime da área de trabalho remota para verificar as permissões do macOS.",
  "status.remote.setupCheckFailed":
    "O Sunshine não conseguiu concluir a verificação de permissões. Verifique a sessão do anfitrião e tente de novo.",
  "status.remote.setupServiceFailed":
    "Não foi possível iniciar o serviço de área de trabalho remota. Verifique se este usuário do macOS tem uma sessão gráfica ativa.",
  "status.remote.connectingSunshine": "Conectando via Sunshine…",
  "status.remote.switchingMonitor": "Mudando o monitor compartilhado…",
  "status.remote.controlConnected": "Controle remoto estabelecido.",
  "status.remote.controlFailed": "O controle remoto falhou.",
  "status.remote.stagePreferences": "Carregando as preferências locais de chat: {reason}",
  "status.remote.stageConnection": "Conectando à área de trabalho: {reason}",
  "status.remote.stageCompatibility": "Verificando a compatibilidade da área de trabalho: {reason}",
  "status.remote.stageAgents": "Carregando os agentes: {reason}",
  "status.remote.stageReads": "Carregando status de leitura: {reason}",
  "status.remote.suspendedDetail": "Atualize o OpenBot Mobile ou o app para computador antes de conectar.\n{detail}",
  "status.remote.cooldownDetail":
    "A conexão falhou após {limit} tentativas. Tentando de novo em {minutes}:{seconds}.\n{detail}",
  "status.remote.cooldown": "A conexão falhou após {limit} tentativas. Tentando de novo em {minutes}:{seconds}.",
  "status.remote.connectionLostDetail": {
    one: "Conexão perdida. Tentando de novo em {count} s.\n{detail}",
    other: "Conexão perdida. Tentando de novo em {count} s.\n{detail}",
  },
  "status.remote.connectionLost": {
    one: "Conexão perdida. Tentando de novo em {count} s.",
    other: "Conexão perdida. Tentando de novo em {count} s.",
  },
  "status.remote.attemptFailedDetail": {
    one: "A tentativa de conexão falhou. Tentando de novo em {count} s.\n{detail}",
    other: "A tentativa de conexão falhou. Tentando de novo em {count} s.\n{detail}",
  },
  "status.remote.attemptFailed": {
    one: "A tentativa de conexão falhou. Tentando de novo em {count} s.",
    other: "A tentativa de conexão falhou. Tentando de novo em {count} s.",
  },
  "status.remote.reconnectingDetail": {
    one: "Tentando reconectar {attempt}/{count}\n{detail}",
    other: "Tentando reconectar {attempt}/{count}\n{detail}",
  },
  "status.remote.reconnecting": {
    one: "Tentando reconectar {attempt}/{count}",
    other: "Tentando reconectar {attempt}/{count}",
  },
  "status.remote.messageCut":
    "[{size} MB desta mensagem não aparecem neste dispositivo. Abra-a no computador que executa o servidor para ler tudo.]",
} as const satisfies PartialTranslation<typeof source>;
