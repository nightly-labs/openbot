import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/messaging";

export const messages = {
  "status.messaging.working": "Trabalhando nisso…",
  "status.messaging.queued": "Aguardando o fim de uma solicitação anterior. A resposta chegará aqui.",
  "status.messaging.busy": "Há muitas solicitações na fila. Tente novamente mais tarde.",
  "status.messaging.requestRefused":
    "Uma mensagem de {name} não chegou ao agente porque havia muitas solicitações na fila. Envie de novo quando o agente estiver livre.",
  "status.messaging.failed":
    "O OpenBot não conseguiu concluir esta solicitação. Os detalhes estão no computador anfitrião do OpenBot.",
  "status.messaging.noAnswer": "O OpenBot terminou sem uma resposta por escrito.",
  "status.messaging.noAgent": "Nenhum agente pode responder aqui ainda. Adicione o Orquestrador do Slack no OpenBot.",
  "status.messaging.delegated": "Um colega está trabalhando nisso. A resposta chegará aqui.",
  "status.messaging.delegatedBehindOtherWork":
    "Um colega vai começar assim que terminar o trabalho atual. A resposta chegará aqui.",
  "status.messaging.delegatedTo": "O colega {agent} está trabalhando nisso. A resposta chegará aqui.",
  "status.messaging.delegatedToBusy":
    "O colega {agent} vai começar assim que terminar o trabalho atual. A resposta chegará aqui.",
  "status.messaging.stopped": "Interrompido.",
  "status.messaging.stop": "Parar",
  "status.messaging.approvalTitle": "O OpenBot pede aprovação para continuar.",
  "status.messaging.approvalTitleTeammate": "O colega {agent} pede aprovação para continuar.",
  "status.messaging.approvalCommand": "Executar um comando",
  "status.messaging.approvalFileChange": "Alterar arquivos",
  "status.messaging.approvalPermissions": "Obter mais permissões",
  "status.messaging.approve": "Aprovar",
  "status.messaging.deny": "Negar",
  "status.messaging.approvedBy": "Aprovado por {user}.",
  "status.messaging.deniedBy": "Negado por {user}.",
  "status.messaging.answeredOnHost": "Respondido no computador anfitrião do OpenBot.",
  "status.messaging.requestInactive": "Esta solicitação não está mais ativa.",
  "status.messaging.onlyRequester":
    "Somente {user} pode fazer isso. Também é possível responder no computador anfitrião do OpenBot.",
  "status.messaging.hostOnly": "Esta solicitação só pode ser respondida no computador anfitrião do OpenBot.",
  "status.messaging.filesSkipped": "Alguns arquivos não foram enviados: {names}.",
  "status.messaging.orchestratorName": "Orquestrador do Slack",
  "status.messaging.orchestratorTitle": "Responde no Slack e consulta a equipe",
  "status.messaging.discordNoAgent":
    "Nenhum agente pode responder aqui ainda. Adicione o Orquestrador do Discord no OpenBot.",
  "status.messaging.discordOrchestratorName": "Orquestrador do Discord",
  "status.messaging.discordOrchestratorTitle": "Responde no Discord e consulta a equipe",
  "status.messaging.integrationsSection": "Integrações",
  "status.messaging.signInReceived": "O OpenBot recebeu a instalação do Slack. Você pode fechar esta aba.",
  "status.messaging.signInUnknown":
    "O OpenBot não iniciou esta instalação do Slack. Inicie a instalação novamente no OpenBot.",
  "status.messaging.telegramNoAgent":
    "Nenhum agente pode responder aqui ainda. No OpenBot, abra Loja > Apps > Telegram e clique em Adicionar agente.",
  "status.messaging.telegramLinked":
    "O OpenBot está conectado a este chat. Mencione {bot} ou responda a uma mensagem do OpenBot para falar com os agentes.",
  "status.messaging.telegramNotLinked":
    "O OpenBot não está conectado a este chat. Para conectá-lo, abra o app OpenBot, vá em Loja → Apps → Telegram. No computador, selecione primeiro “Conectar Telegram”, ou “Vincular um chat” se você já tem chats vinculados. Depois, selecione “Adicionar a um grupo” ou “Abrir um chat direto”.",
  "status.messaging.telegramLinkTaken":
    "Outra conta do OpenBot está conectada a este chat. Para conectá-lo ao seu OpenBot, primeiro desconecte-o na outra conta: Loja → Apps → Telegram → “Desconectar”.",
  "status.messaging.telegramLinkLimit":
    "Este servidor do OpenBot tem o número máximo de chats do Telegram. Para conectar este chat, desconecte outro chat no OpenBot: Loja → Apps → Telegram.",
  "status.messaging.telegramLinkExpired":
    "Este link expirou ou já foi usado. No OpenBot, vá em Loja → Apps → Telegram. No computador, selecione primeiro “Conectar Telegram”, ou “Vincular um chat” se você já tem chats vinculados. Depois, selecione de novo “Abrir um chat direto” ou “Adicionar a um grupo”.",
  "status.messaging.telegramLinkFailed":
    "O OpenBot não conseguiu conectar este chat. Aguarde alguns minutos. Depois, no OpenBot, vá em Loja → Apps → Telegram. No computador, selecione primeiro “Conectar Telegram”, ou “Vincular um chat” se você já tem chats vinculados. Em seguida, selecione de novo “Adicionar a um grupo” ou “Abrir um chat direto”.",
  "status.messaging.telegramLinkRefusedGroup":
    "O OpenBot não conseguiu conectar este grupo. Causas possíveis: o link expirou, o servidor do OpenBot tem o número máximo de chats ou outra conta do OpenBot está conectada a este grupo. No OpenBot, vá em Loja → Apps → Telegram. No computador, selecione primeiro “Conectar Telegram”, ou “Vincular um chat” se você já tem chats vinculados. Depois, selecione de novo “Adicionar a um grupo”.",
  "status.messaging.telegramOrchestratorName": "Orquestrador do Telegram",
  "status.messaging.telegramOrchestratorTitle": "Responde no Telegram e consulta a equipe",
  "status.messaging.whatsappNoAgent":
    "Nenhum agente pode responder aqui ainda. Adicione o Orquestrador do WhatsApp no OpenBot.",
  "status.messaging.whatsappApprovalMenu": "Responda 1 para aprovar ou 2 para recusar.",
  "status.messaging.whatsappStopMenu": "Responda “stop” para parar.",
  "status.messaging.whatsappPairingCode":
    "Este número só responde a pessoas que o dono permitiu. Passe este código ao dono: {code}",
  "status.messaging.whatsappPairingApproved": "Agora você pode enviar solicitações para este número.",
  "status.messaging.whatsappOwnChat": "Mensagem para você mesmo",
  "status.messaging.whatsappWelcomeOwn":
    "👋 *O OpenBot está conectado*\n\nEscreva aqui para pedir aos seus agentes. O WhatsApp Orchestrator responde ou passa o trabalho para o agente certo.\n\nEnvie *stop* para parar um pedido.",
  "status.messaging.whatsappWelcomeDedicated":
    "👋 *O OpenBot está conectado*\n\nAs pessoas que você permitir no OpenBot já podem escrever para este número. Uma pessoa nova recebe um código: aprove-o no OpenBot, em Pedidos.\n\nEnvie *stop* para parar um pedido.",
  "status.messaging.whatsappOtherOpenBot":
    "Outro OpenBot está conectado a este número do WhatsApp, então você pode receber duas respostas. Para corrigir, abra Dispositivos conectados no WhatsApp do seu celular e desconecte o OpenBot que você não usa.",
  "status.messaging.whatsappPaused":
    "O OpenBot parou de responder aqui por 10 minutos: chegaram mensagens demais em pouco tempo. Se outro OpenBot estiver conectado a este número, abra Dispositivos conectados no WhatsApp do seu celular e desconecte o OpenBot que você não usa.",
  "status.messaging.whatsappNotDelivered": "O WhatsApp não aceitou esta resposta, então a pessoa não a recebeu.",
  "status.messaging.whatsappPartlyDelivered":
    "O WhatsApp não aceitou toda esta resposta, então a pessoa recebeu só uma parte.",
  "status.messaging.whatsappOrchestratorName": "Orquestrador do WhatsApp",
  "status.messaging.whatsappOrchestratorTitle": "Responde no WhatsApp e consulta a equipe",
} as const satisfies PartialTranslation<typeof source>;
