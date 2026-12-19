import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/backend";

export const messages = {
  "error.backend.eventsUnavailable": "Os eventos não estão disponíveis neste computador anfitrião.",
  "error.backend.databaseIntegrity": "O banco de dados do OpenBot falhou na verificação de integridade.",
  "error.backend.creditsHoldAdminOnly":
    "Somente um proprietário ou administrador deste servidor pode permitir que os agentes usem créditos.",
  "error.backend.creditsHoldShort": "Ainda não há créditos suficientes.",
  "error.backend.creditsHoldAgentsOff":
    "Os agentes deste servidor não podem usar créditos. Peça a um proprietário ou administrador do servidor para ativar.",
  "error.backend.webhookRouteLimit": "Um computador anfitrião pode ter no máximo {limit} rotinas de webhook.",
  "error.backend.webhookSettingsInvalid": "Verifique as configurações do webhook e tente de novo.",
  "error.backend.webhookSenderSecretInvalid":
    "Cole o segredo de assinatura completo do remetente. Ele tem de 16 a 1024 caracteres e nenhum espaço.",
  "error.backend.webhookRouteUnavailable":
    "A rota pública do webhook não está pronta. Verifique a conexão do computador anfitrião e tente de novo.",
  "error.backend.browserViewRemoteOnly":
    "Uma visualização ao vivo do navegador só vale para um computador anfitrião remoto.",
  "error.backend.browserViewUnsupported":
    "Este computador anfitrião remoto não oferece suporte a uma visualização ao vivo do navegador.",
  "error.backend.browserViewLimit": "Há visualizações de navegador demais abertas neste computador anfitrião.",
  "error.backend.browserViewEnded": "A visualização ao vivo desta página foi encerrada.",
  "error.backend.browserViewFailed": "Houve uma falha na visualização ao vivo desta página.",
  "error.backend.windowTemporarilyUnavailable": "A janela do OpenBot não pode ser acessada no momento.",
  "error.backend.windowUnavailable": "A janela do OpenBot não pode ser acessada.",
  "error.backend.sunshineApiHttp": "A API do Sunshine retornou HTTP {status}.",
  "error.backend.sunshinePortsUnavailable":
    "Não foi possível reservar uma família de portas livres do Sunshine para a Área de Trabalho Remota.",
  "error.backend.moonlightPortsUnavailable":
    "Não foi possível reservar um intervalo de portas WebRTC livres do Moonlight para a Área de Trabalho Remota.",
  "error.backend.iceServerNoPort": "O servidor ICE da área de trabalho remota não recebeu uma porta.",
  "error.backend.remoteDesktopStoppedWhileStarting":
    "O ambiente da área de trabalho remota foi parado enquanto iniciava.",
  "error.backend.sunshineNotStarted": "O Sunshine não iniciou em uma família de portas reservada.",
  "error.backend.moonlightNoHost": "O Moonlight não tem nenhum computador anfitrião local pareado.",
  "error.backend.sunshineNoDesktop": "O Sunshine não expôs o aplicativo Desktop.",
  "error.backend.sunshineAmbiguousPairing": "O Sunshine retornou solicitações de pareamento local ambíguas.",
  "error.backend.sunshineNoPairingRequest": "O Sunshine não recebeu a solicitação de pareamento local esperada.",
  "error.backend.moonlightPairingHttp": "O pareamento com o Moonlight falhou (HTTP {status}).",
  "error.backend.moonlightRejectedPairing": "O Moonlight rejeitou o pareamento do Sunshine.",
  "error.backend.moonlightNoPin": "O Moonlight não devolveu um PIN de pareamento.",
  "error.backend.moonlightPairingIncomplete": "O pareamento com o Moonlight não foi finalizado.",
  "error.backend.moonlightWebNotEmbedded": "O Moonlight Web não é uma versão incorporada do OpenBot.",
  "error.backend.moonlightEmptyResponse": "O Moonlight devolveu uma resposta em branco.",
  "error.backend.remoteDesktopTimeout": "A solicitação da área de trabalho remota excedeu o tempo limite.",
  "error.backend.moonlightApiHttp": "A API do Moonlight retornou HTTP {status}.",
  "error.backend.sunshineExited": "O Sunshine saiu antes de a API HTTPS dele na porta {port} ficar pronta.",
  "error.backend.sunshineNoAnswer": "Sem resposta do Sunshine.",
  "error.backend.sunshineTlsUnexpected": "O Sunshine apresentou um certificado TLS inesperado.",
  "error.backend.moonlightWebExited": "O Moonlight Web saiu antes de {url} ficar pronto.",
  "error.backend.moonlightWebNotReady": "O Moonlight Web não ficou disponível.",
  "error.backend.channelDeleteUnsupported": "Este servidor não permite excluir canais.",
  "error.backend.browserNavigateUnsupported":
    "Este computador anfitrião remoto não oferece suporte à navegação pela barra de endereço em uma aba existente.",
  "error.backend.browserUserControlBusy":
    "Esta aba do navegador está esperando um segredo. Responda primeiro ao pedido do segredo.",
  "error.backend.browserTeachBusy": "Outra pessoa controla esta aba do navegador. Tente novamente quando ela terminar.",
  "error.backend.browserTeachUnavailable":
    "Este separador do navegador não tem um agente que possa aprender uma tarefa.",
  "error.backend.browserTeachUnsupported": "Este anfitrião remoto não suporta a gravação de uma tarefa.",
  "error.backend.browserUserControlUnsupported":
    "Este computador anfitrião remoto não oferece suporte para assumir o controle de uma aba do navegador.",
  "error.backend.browserSignInUnsupported": "Este host remoto não pode receber um início de sessão deste computador.",
  "error.backend.browserSignInOpenFailed": "O OpenBot não conseguiu abrir a janela de login.",
  "error.backend.browserSignInLoadFailed":
    "O OpenBot não conseguiu carregar a página na janela de login. Verifique a conexão com a internet e abra a janela de login novamente.",
  "error.backend.browserSignInReadFailed": "O OpenBot não conseguiu ler o login da janela.",
  "error.backend.browserSignInSitePrompt":
    "Este site pede o próprio nome de usuário e senha. O OpenBot não pode enviar esse tipo de login a partir deste computador.",
  "error.backend.browserStopUnsupported":
    "Este computador anfitrião remoto não consegue parar o carregamento de uma página.",
  "error.backend.browserLocationFailed": "Não foi possível definir a localização da página.",
  "error.backend.browserPermissionsUnsupported": "Este host remoto não pode responder a pedidos de localização.",
  "error.backend.browserLocationRequired": "Envie a localização do dispositivo para permitir o pedido.",
  "error.backend.browserHttpSignInInactive": "Este site não pede mais login. Recarregue a página para tentar de novo.",
  "error.backend.browserHttpSignInUnsupported": "Este host remoto não pode receber um login de site.",
  "error.backend.browserElementNotesUnavailable":
    "Notas sobre elementos da página não estão disponíveis nesta aba ou neste host.",
  "error.backend.sharedDataLocalOnly":
    "Os dados compartilhados são gerenciados no computador em que estes agentes rodam.",
  "error.backend.browserUrlProtocol": "O navegador só aceita URLs HTTP(S).",
  "error.backend.sunshineNotReady": "O Sunshine não ficou disponível.",
  "error.backend.sunshineNotReadyReason": "O Sunshine não ficou disponível. {reason}",
  "error.backend.channelLeadModelUnavailable": "O modelo do líder do canal não está acessível.",
  "error.backend.contextCompactionIneffective":
    "A compactação não reduz este chat: após duas compactações, ele ainda usa {percent}% da janela de contexto do modelo, por isso o OpenBot para de compactá-lo. Ferramentas e instruções usam a maior parte da janela. Desative os servidores MCP ou o uso do computador de que este agente não precisa, ou escolha um modelo com uma janela maior. Depois, inicie um novo chat.",
  "error.backend.contextCompactionStopped":
    'Duas compactações seguidas deste chat falharam, então o OpenBot para de compactá-lo automaticamente. Cada tentativa envia o chat inteiro ao modelo e consome o limite do seu plano. Selecione "Compactar agora" para tentar de novo ou inicie um novo chat.',
  "error.backend.contextCompactionRetrying":
    "O provedor não conseguiu compactar este chat e está tentando de novo. As novas mensagens deste chat esperam até a compactação terminar. Se ela não terminar logo, o OpenBot a interrompe e envia suas mensagens.",
  "error.backend.contextCompactionFailed":
    "A compactação deste chat falhou. O chat não mudou. As mensagens em espera vão agora para o agente.",
  "error.backend.contextCompactionTimedOut":
    "A compactação deste chat demorou demais, então o OpenBot a interrompeu. O chat não mudou. As mensagens em espera vão agora para o agente.",
  "error.backend.providerModelAtCapacity":
    "O modelo está no limite da capacidade. O provedor vai tentar de novo em alguns minutos. Para continuar agora, pare o turno e escolha outro modelo.",
  "error.backend.providerRetrying":
    "O provedor falhou nesta solicitação {attempts} vezes e tenta novamente. Se o agente não continuar, pare o turno.",
  "error.backend.providerRetryingLargeContext":
    "O provedor falhou nesta solicitação {attempts} vezes e tenta novamente. Este chat usa {percent}% da janela de contexto do modelo. Se o agente não continuar, pare o turno: o OpenBot compacta o chat antes da próxima mensagem.",
  "error.backend.sharedDataUnavailable": "Os dados compartilhados não estão acessíveis.",
  "error.backend.shuttingDown": "O OpenBot está sendo encerrado.",
  "error.backend.channelUnconfirmedStart":
    "O canal tem um início de atribuição não confirmado. Verifique o resultado antes de excluí-lo.",
  "error.backend.channelNotFound": "Não encontramos o canal.",
  "error.backend.channelMemberUnavailable": "Um membro do canal não está acessível.",
  "error.backend.channelInstructionsTooLong":
    "Encurte as instruções para 2.000 caracteres. Instruções mais longas não são salvas.",
  "error.backend.channelWaitBeforeNewConversation":
    "Aguarde o trabalho neste canal terminar e depois inicie uma nova conversa.",
  "error.backend.channelWaitBeforeCompact": "Aguarde o trabalho neste canal terminar e depois compacte-o.",
  "error.backend.channelWaitBeforeDeleteHistory":
    "Aguarde o trabalho neste canal terminar e depois exclua o histórico.",
  "error.backend.channelCompactUnavailable":
    "Nenhum membro deste canal pode compactar o contexto agora. Um membro precisa responder no canal primeiro, e o provedor dele precisa suportar compactação.",
  "error.backend.channelCompactNoSession":
    "Os membros deste canal ainda não têm uma conversa para compactar. Compacte depois que um membro responder no canal.",
  "error.backend.channelCompactNotSupported":
    "Nenhum membro deste canal pode compactar sob demanda. Os membros que suportam isso compactam o contexto automaticamente quando ele está quase cheio.",
  "error.backend.channelCompactProviderUnavailable":
    "O provedor dos membros do canal não está funcionando agora. Atualize os provedores e compacte o canal de novo.",
  "error.backend.channelArchived": "Restaure este canal para poder enviar mensagens ou alterar tarefas.",
  "error.backend.channelArchiveRunning": "Pare o trabalho em andamento neste canal e depois exclua-o.",
  "error.backend.channelReferenceUnavailable": "A mensagem do canal referenciada está indisponível.",
  "error.backend.channelTaskNotFound": "Não encontramos a tarefa do canal.",
  "error.backend.channelTaskComplete": "Esta tarefa já foi concluída.",
  "error.backend.channelTaskNotStopped": "Só é possível cancelar uma tarefa parada ou com falha.",
  "error.backend.channelSelectAgent": "Escolha um agente.",
  "error.backend.channelLeadRequired":
    "Escolha um líder de canal que esteja disponível ou atribua a tarefa a um membro.",
  "error.backend.channelRoutingTooLong":
    "Esta solicitação excede o limite de contexto de roteamento. Selecione um membro ou envie uma solicitação mais curta.",
  "error.backend.channelTaskMemberRequired": "Selecione o membro responsável por esta tarefa.",
  "error.backend.channelTaskStopped": "Parada. Continue ou reatribua esta tarefa.",
  "error.backend.channelSteerUnconfirmed":
    "O agente não confirmou que recebeu sua nova mensagem. Confira a última resposta dele e depois continue ou reatribua esta tarefa.",
  "error.backend.channelRoutingUnreadable": "O líder não conseguiu encaminhar esta mensagem. Reatribua-a a um membro.",
  "error.backend.channelRoutingFailed": "O encaminhamento falhou. Escolha um membro ou tente novamente.",
  "error.backend.channelLeadTimedOut": "O líder do canal não respondeu a tempo. Escolha um membro ou tente novamente.",
  "error.backend.channelLeadFailed":
    "O líder do canal não conseguiu encaminhar esta mensagem. Escolha um membro ou tente novamente.",
  "error.backend.channelLeadBusy":
    "O modelo do líder está ocupado agora. Tente novamente em alguns minutos ou escolha um membro.",
  "error.backend.channelLeadOffline": "O modelo do líder perdeu a conexão. Tente novamente ou escolha um membro.",
  "error.backend.channelLeadSignIn": "O login no provedor do líder expirou. Entre novamente ou escolha um membro.",
  "error.backend.channelLeadModelGone":
    "O modelo do líder não está disponível. Escolha outro modelo para o líder ou escolha um membro.",
  "error.backend.channelLeadRefused":
    "O modelo do líder recusou esta solicitação. Escolha um membro ou outro modelo para o líder.",
  "error.backend.channelLeadNotPermitted":
    "O provedor do líder recusou o acesso desta conta. Verifique a conta ou escolha um membro.",
  "error.backend.channelLeadBilling":
    "A conta do líder não tem crédito, ou o plano dela não inclui este modelo. Verifique o plano ou escolha um membro.",
  "error.backend.channelLeadUsageLimit":
    "O modelo do líder atingiu o limite de uso. Escolha um membro ou outro modelo para o líder.",
  "error.backend.channelLeadBlocked":
    "O provedor do líder bloqueou esta solicitação. Altere a solicitação ou escolha um membro.",
  "error.backend.channelLeadNoAnswer":
    "O modelo do líder não deu nenhuma resposta. Tente novamente ou escolha um membro.",
  "error.backend.channelLeadProviderError":
    "O provedor do líder teve um erro. Tente novamente em alguns minutos ou escolha um membro.",
  "error.backend.channelLeadStopped":
    "O modelo do líder parou antes de responder. Tente novamente ou escolha um membro.",
  "error.backend.channelRequestMemberRequired": "Selecione o membro que vai receber esta solicitação.",
  "error.backend.channelDeliveryNotCreated": "A entrega no canal não foi criada.",
  "error.backend.channelAssignmentStopped": "Esta atribuição do canal foi interrompida ou substituída.",
  "error.backend.channelAssigneeUnavailable": "O agente atribuído está indisponível.",
  "error.backend.channelAssigneeRemoved": "O membro responsável foi removido.",
  "error.backend.channelAssigneeReassign": "O membro responsável está indisponível. Reatribua esta tarefa.",
  "error.backend.channelAssignmentChanged": "Esta atribuição do canal mudou.",
  "error.backend.channelMemberRequired": "Escolha um membro deste canal que esteja disponível.",
  "error.backend.memoryEssentialBudget":
    "As memórias essenciais excedem o limite do prompt. Marque uma entrada para pesquisar quando necessário e tente de novo.",
  "error.backend.memorySelectionConflict": "A memória mudou. Recarregue-a e tente de novo.",
  "error.backend.memorySelectionUserControlled":
    "O usuário controla esta seleção de memória. Mantenha a escolha do usuário.",
  "error.backend.memorySearchQuery": "Digite uma ou mais palavras de busca, até 256 caracteres.",
  "error.backend.memoryOperationFailed": "A operação de memória falhou. Tente de novo.",
  "error.backend.memoryGone": "Esta memória já não existe.",
  "error.backend.routineGone": "Esta rotina já não existe.",
  "error.backend.routineCheckScriptInvalid":
    "O script de verificação deve ser o nome de um arquivo na pasta de scripts do agente.",
  "error.backend.routineRunGone": "Esta execução da rotina não existe mais.",
  "error.backend.routineRunFailedNoReason":
    "A execução parou com um erro, mas nenhum motivo foi informado. Abra a execução para ver o que o agente fez.",
  "error.backend.turnNotStarted": "O provedor não iniciou este turno.",
  "error.backend.turnStartUnconfirmed":
    "{provider} não confirmou a tempo que iniciou esta mensagem. O OpenBot não a envia de novo, para que o trabalho não seja executado duas vezes. O OpenBot espera até 5 minutos para o agente começar.",
  "error.backend.turnStartAbandoned": "O agente não iniciou esta mensagem em 5 minutos. Envie a mensagem de novo.",
  "error.backend.routineResultConnectionOff":
    "Esta conexão de mensagens está desativada ou foi removida. Escolha outro lugar.",
  "error.backend.routineResultNoDelivery": "Esta execução não tem uma resposta para enviar de novo.",
  "error.backend.channelMemoryLimit": "Cada canal pode ter até {limit} memórias.",
  "error.backend.channelRoutineLimit": "Cada canal comporta no máximo {limit} rotinas.",
  "error.backend.agentRoutineLimit": "Cada agente comporta no máximo {limit} rotinas.",
  "error.backend.agentMemoryLimit": "Cada agente pode ter até {limit} memórias.",
  "error.backend.agentMemoryLimitReached":
    "Você tem {saved} de {limit} memórias. Para abrir espaço, atualize uma memória pelo memoryId com o texto combinado de duas memórias relacionadas e esqueça a outra, ou esqueça uma memória que não é mais verdadeira. Depois tente de novo.",
  "error.backend.agentMemoryArchivesLeastUsed":
    "Você tem {saved} de {limit} memórias. Quando esta memória for salva, a memória que está há mais tempo sem uso vai para o arquivo. search_memories também encontra memórias arquivadas e as restaura.",
  "error.backend.agentMemoryArchiveFull":
    "Este agente tem {limit} memórias, e nenhuma delas pode ir para o arquivo. Exclua ou arquive uma memória primeiro.",
  "error.backend.agentMemoryLimitExceeded":
    "Você tem {saved} memórias, e o limite é {limit}. O usuário definiu o limite abaixo do número de memórias salvas. Não esqueça memórias para abrir espaço. Diga ao usuário que esta memória não foi salva.",
  "error.backend.channelHistoryArriving":
    "Uma mensagem compartilhada ainda está sendo recebida. Retome quando ela terminar de chegar.",
  "error.backend.channelHistoryLeadRequired": "Para preparar o histórico compartilhado, escolha um líder de canal.",
  "error.backend.channelHistoryInvalid": "O resumo do histórico é inválido. Retome para tentar de novo.",
  "error.backend.channelContextTooLong":
    "Esta atribuição excede o limite de contexto compartilhado. Envie uma solicitação mais curta ou reatribua-a.",
  "error.backend.draftAttachmentLimit": "Mantenha no máximo {limit} anexos no rascunho.",
  "error.backend.recipientRequired": "É preciso pelo menos um destinatário.",
  "error.backend.recipientLimit": "Cada mensagem aceita no máximo {limit} destinatários.",
  "error.backend.attachmentDraftGone": "Um arquivo anexado não está mais disponível. Remova-o e anexe-o novamente.",
  "error.backend.attachmentInQueueEdit": "Este anexo faz parte de uma edição da fila.",
  "error.backend.messageEmpty": "A mensagem não pode ficar em branco.",
  "error.backend.attachLimit": "O limite é de {limit} arquivos anexados.",
  "error.backend.queuedMessageNotFound": "Não encontramos a mensagem da fila.",
  "error.backend.cancelQueuedOnly": "Só é possível cancelar mensagens da fila.",
  "error.backend.messageBeingEdited": "Esta mensagem está em edição. Salve ou cancele a edição antes.",
  "error.backend.queuedMessageUnavailable": "Esta mensagem da fila deixou de estar disponível.",
  "error.backend.editedOnOtherDevice": "Esta mensagem está em edição em outro dispositivo.",
  "error.backend.editUnavailable": "Esta edição deixou de estar disponível.",
  "error.backend.attachmentInOtherEdit": "Este anexo pertence a outra edição.",
  "error.backend.messageBeingSaved": "Esta mensagem está sendo salva. Tente de novo quando terminar.",
  "error.backend.editQueuedOnly": "Só é possível editar mensagens da fila.",
  "error.backend.attachmentNotInMessage": "Este anexo não faz parte da mensagem da fila.",
  "error.backend.queueOrderStale": "A ordem da fila está desatualizada. Atualize a fila e tente de novo.",
  "error.backend.fileGone": "O arquivo não existe ou já foi apagado.",
  "error.backend.managedAttachmentChanged": "O anexo gerenciado está ausente ou mudou: {name}",
  "error.backend.mailboxStateCorrupt":
    "O estado da caixa de mensagens está corrompido ou é de uma versão mais nova do OpenBot; ele não será sobrescrito.",
  "error.backend.recipientDeleting": "O destinatário está sendo excluído. Tente de novo quando a exclusão terminar.",
  "error.backend.recipientHidden": "Este agente está oculto. Restaure-o para enviar mensagens.",
  "error.backend.agentIdUnknown":
    "Nenhum agente tem o ID {id}. Obtenha os IDs com openbot.list_agents e tente novamente.",
  "error.backend.agentIdNear":
    "Nenhum agente tem o ID {id}. O agente {name} tem o ID {nearId}, quase igual. Se você quer esse agente, tente novamente com o ID dele.",
  "error.backend.attachBetween": "Anexe entre 1 e {limit} arquivos.",
  "error.backend.attachmentNotFile": "Este anexo não é um arquivo: {path}",
  "error.backend.generatedImageTooLarge": "A imagem gerada passa do limite de 100 MB.",
  "error.backend.generatedVideoTooLarge": "O vídeo gerado excede o limite de 100 MB.",
  "error.backend.videoGenerationFailed": "A geração do vídeo falhou.",
  "error.backend.videoGenerationNoVideo": "A geração do vídeo não retornou nenhum vídeo.",
  "error.backend.videoGenerationInterrupted": "A geração do vídeo foi interrompida.",
  "error.backend.grokVideoNoQuota": "Sua conta do Grok não pode criar vídeos. Gere o vídeo com créditos.",
  "error.backend.attachmentNotRegularFile": "Só é possível anexar arquivos comuns: {name}",
  "error.backend.attachmentCopyFailed": "O OpenBot não pôde copiar {name}.",
  "error.backend.routineNameRequired": "O nome da rotina é obrigatório.",
  "error.backend.routineNameTooLong": "O nome da rotina passou do tamanho máximo.",
  "error.backend.routineInstructionRequired": "A instrução da rotina é obrigatória.",
  "error.backend.routineInstructionTooLong": "A instrução da rotina passou do tamanho máximo.",
  "error.backend.routineScheduleInvalid": "O agendamento da rotina não é válido.",
  "error.backend.routineIntervalTooShort":
    "Os intervalos de rotina devem ser de pelo menos {minutes} minutos. Use {minutes} minutos ou mais, ou um agendamento diário, semanal ou cron.",
  "error.backend.routineIntervalTooShortFixed":
    "Os intervalos de rotina devem ser de pelo menos {minutes} minutos. Use {minutes} minutos ou mais, ou um horário fixo.",
  "error.backend.routineCronTooOften":
    "Os agendamentos personalizados não podem rodar com mais frequência que a cada {minutes} minutos.",
  "error.backend.routineAnchorInvalid": "A âncora do intervalo da rotina é inválida.",
  "error.backend.routineNoOccurrence": "O agendamento não tem ocorrências nos próximos cinco anos.",
  "error.backend.routineOncePassed": "O horário desta rotina única já passou. Escolha uma data ou hora posterior.",
  "error.backend.routineTimezoneInvalid": "O fuso horário da rotina não é válido.",
  "error.backend.routineCronFields": "Agendamentos personalizados devem usar cinco campos cron.",
  "error.backend.routineCronValueInvalid": "O valor de {field} do cron é inválido.",
  "error.backend.routineCronFieldEmpty": "O campo {field} do cron está vazio.",
  "error.backend.routineDeletionBusy": "Já há outra exclusão de rotina em andamento para este agente.",
  "error.backend.routineWaitForAgent": "Espere a operação do agente terminar para executar uma rotina.",
  "error.backend.routineRunStarting":
    "Esta execução da rotina ainda está começando. Tente de novo depois que o turno começar.",
  "error.backend.routineRunNoSession":
    "O OpenBot não consegue interromper a execução ativa da rotina porque a sessão do provedor dela está indisponível.",
  "error.backend.interruptSelf": "Um agente não pode se interromper.",
  "error.backend.interruptOtherWork":
    "Este agente trabalha em uma tarefa que sua mensagem não iniciou. Somente o usuário ou quem enviou essa tarefa pode pará-la.",
  "error.backend.interruptSharedWork":
    "O turno deste agente trabalha na sua mensagem e também numa mensagem do usuário ou de outro agente. Só o usuário pode pará-lo, com Parar agente no chat desse agente.",
  "error.backend.interruptStarting":
    "Este agente ainda está iniciando um turno. Tente de novo depois que o turno começar.",
  "error.backend.interruptNoSession":
    "O OpenBot não consegue interromper este agente porque a sessão do provedor dele está indisponível.",
  "error.backend.memoryTextRequired": "O texto da memória é obrigatório.",
  "error.backend.memoryTextTooLong": "O texto da memória passou do tamanho máximo.",
  "error.backend.mcpServerGone": "Este servidor MCP já não existe.",
  "error.backend.routineFlowLinkGone": "Esta conexão não existe mais.",
  "error.backend.routineFlowSameAgent": "Um agente não pode passar trabalho para si mesmo.",
  "error.backend.routineFlowIntoOwner":
    "A rotina começa com o próprio agente, então esse agente não pode receber trabalho de outro.",
  "error.backend.routineFlowNotOnPath": "Este agente ainda não faz parte da rotina. Conecte-o à rotina primeiro.",
  "error.backend.routineFlowDuplicate": "Estes agentes já estão conectados nesta rotina.",
  "error.backend.routineFlowCycle": "Esta conexão criaria um loop.",
  "error.backend.routineFlowLinkLimit": "Uma rotina pode ter no máximo {limit} conexões.",
  "error.backend.agentWaitLimit":
    "Este agente já tem {count} esperas abertas. Feche uma espera com openbot.close_wait antes de abrir outra.",
  "error.backend.agentWaitGone": "Esta espera não está aberta. O agente a fechou ou alguém a cancelou.",
  "error.backend.agentWaitNoRequest": "Uma espera precisa de uma mensagem para continuar. Este turno não tem mensagem.",
  "error.backend.agentWaitOwnChatOnly":
    "Abra uma espera no seu próprio chat ou em uma thread lateral. Uma conversa de canal ou de mensagens não pode esperar.",
  "error.backend.agentWaitNoteRequired": "Escreva uma nota curta que diga para que serve a espera.",
  "error.backend.agentWaitRoutineGone": "Este agente não tem nenhuma rotina com este id.",
  "error.backend.agentWaitNoRoutine":
    "Somente uma execução de uma das suas rotinas desperta uma espera, e você não tem nenhuma rotina. Crie uma com openbot.create_routine e depois abra a espera.",
  "error.backend.markUnreadRemoteUnsupported":
    "Marcar uma mensagem como não lida só está disponível para agentes neste computador.",
  "error.backend.messageDeleteUnsupported": "Este servidor não permite excluir mensagens.",
  "error.backend.messageDeleteNotFound": "Esta mensagem não está no chat.",
  "error.backend.messageDeleteBusy":
    "Esta mensagem faz parte de um turno em andamento. Exclua-a quando o turno terminar.",
  "error.backend.messageDeleteForbidden": "Você só pode excluir as mensagens que enviou.",
  "error.backend.messagePinNotFound": "Esta mensagem não está no chat.",
  "error.backend.messagePinLimit": "Este chat tem 50 mensagens fixadas. Desafixe uma antes de fixar outra.",
  "error.backend.routineFlowHandoffFailed": "A rotina não conseguiu passar o trabalho para este agente.",
  "error.backend.mcpServerLimit": "O OpenBot aceita até {limit} servidores MCP.",
  "error.backend.mcpServerNameTaken": "Um servidor MCP chamado {name} já existe.",
  "error.backend.mcpServerInvalid": "O OpenBot não pode salvar esta configuração de servidor MCP.",
  "error.backend.mcpHeaderNameInvalid":
    "Os nomes de cabeçalho não podem ter espaços nem símbolos como : ( ) /. Use um nome como Authorization e coloque a chave ou o token em Valor.",
  "error.backend.mcpServerNoAnswer": "O servidor ficou {seconds} segundos sem responder.",
  "error.backend.mcpServerNoAnswerWithOutput":
    "O servidor ficou {seconds} segundos sem responder. Ele escreveu: {detail}",
  "error.backend.mcpSignInNotAccepted": "O servidor não aceitou esse login.",
  "error.backend.mcpSignInGrantRefused":
    "O servidor não aceitou o login. Entre novamente. Se o problema continuar, verifique se sua conta está no mesmo site ou região que este app.",
  "error.backend.mcpSignInAccountRefused":
    "O servidor recusou a conta com que você entrou. Verifique se essa conta pode usar o serviço. Para usar outra conta, saia e entre de novo.",
  "error.backend.mcpSignInClientRefused":
    "O servidor de login não aceitou o OpenBot ao concluir o login. Entre de novo: o OpenBot se registra outra vez no servidor.",
  "error.backend.googleSignInNeedsAccount":
    "Primeiro, entre na sua conta OpenBot. O OpenBot precisa dela para concluir um login no Google.",
  "error.backend.googleSignInUnavailable":
    "O OpenBot não conseguiu concluir o login no Google. Tente de novo mais tarde.",
  "error.backend.googleMcpDailyLimit":
    "{service} atingiu o limite de hoje do OpenBot para esta conta Google. Volta a funcionar amanhã.",
  "error.backend.googleMcpLimited": "O Google limitou o uso de {service} por enquanto. Tente de novo mais tarde.",
  "error.backend.googleAppsLimitReached":
    "{service} parou: este servidor usou o limite mensal de créditos para os apps do Google. Um proprietário ou administrador pode alterar o limite em Configurações do servidor > Apps do Google.",
  "error.backend.googleAppsNoCredits":
    "{service} parou: este servidor não tem créditos suficientes para mais chamadas aos apps do Google. Um proprietário ou administrador pode comprar créditos em Configurações do servidor > Apps do Google.",
  "error.backend.googleAppsCreditsUnavailable":
    "O OpenBot não consegue obter créditos para as chamadas ao {service} agora. Tente de novo mais tarde.",
  "error.backend.googleAppsMonthlyLimit":
    "Este servidor não tem mais chamadas pagas aos apps do Google este mês. Adicione créditos e tente de novo.",
  "error.backend.mcpSignInAppRefused":
    "O servidor de login não aceitou o app de login deste servidor. Confira o ID do cliente e o segredo do cliente do app de login e entre de novo.",
  "error.backend.mcpSignInAppSecretMissing":
    "O servidor de login precisa de um segredo do cliente. Informe o segredo do cliente no app de login deste servidor e entre de novo.",
  "error.backend.mcpCommandNotFound": "Não encontramos o comando: {command}",
  "error.backend.mcpProviderLimit":
    "Este agente só pode usar um número limitado de servidores MCP. Para usar este servidor, desative um servidor MCP de que o agente não precisa.",
  "error.backend.mcpRegistrationRefused":
    "O servidor de login ainda não aceita o OpenBot como app. A causa não é a sua conta. Use outra forma de conectar, como um servidor MCP local.",
  "error.backend.mcpRegistrationUnavailable":
    "O servidor de login não consegue registrar o OpenBot como aplicativo. Sua conta não é a causa. Para conectar, salve este servidor na Loja, Apps, e depois adicione um app de login a ele.",
  "error.backend.mcpSignInAppNeeded":
    "O servidor de login não consegue registrar o OpenBot como aplicativo. Sua conta não é a causa. Para conectar, abra este servidor na Loja, Apps, clique em Testar conexão e depois adicione um app de login.",
  "error.backend.mcpSignInAbandonedGeneric": "O login foi abandonado.",
  "error.backend.mcpSignInForgotten": "O login MCP foi esquecido enquanto estava em andamento.",
  "error.backend.mcpSignInAbandoned": "O login MCP foi abandonado.",
  "error.backend.mcpSignInNoBrowser": "Este login MCP não consegue abrir um navegador.",
  "error.backend.mcpSignInNotWebPage": "O endereço de login não é uma página da web.",
  "error.backend.mcpSignInRequired":
    "Este servidor pede que você se autentique. Escolha Entrar para continuar no navegador.",
  "error.backend.mcpSignInOnHost": "Este servidor pede login. Entre nele pelo OpenBot no computador anfitrião.",
  "error.backend.mcpSignInNeedsHttps":
    "Este servidor pede login, e o OpenBot só faz login por https. Altere a URL para {url}.",
  "error.backend.mcpSignInOtherAddress":
    "Este servidor só faz login em {url}. Altere a URL para este endereço e depois entre de novo.",
  "error.backend.mcpSignInCancelled": "O login foi cancelado.",
  "error.backend.mcpSignInTimedOut": "O login não foi concluído no navegador.",
  "error.backend.mcpSignInRefused": "A página de login recusou o acesso. Entre novamente.",
  "error.backend.mcpSignInResponseTimedOut": "A resposta do login não chegou a tempo.",
  "error.backend.mcpSignInMetadataUnreadable":
    "O OpenBot não pôde ler as informações de login deste servidor. Verifique o endereço do servidor e tente de novo.",
  "error.backend.mcpSignInAnswerUnreadable":
    "O servidor de login enviou uma resposta que o OpenBot não consegue ler. Se o serviço fornecer uma chave de API ou um token, adicione-o nas configurações deste servidor e teste a conexão novamente.",
  "error.backend.mcpServerExited":
    "O servidor parou antes de responder. Execute o comando em um terminal para ver o erro.",
  "error.backend.mcpServerExitedWithOutput": "O servidor parou antes de responder. Ele escreveu: {detail}",
  "error.backend.mcpServerDownloadFailed":
    "O servidor não iniciou, porque o download falhou. Verifique a conexão com a internet e tente novamente.",
  "error.backend.mcpServerFailedToStart": "O servidor não iniciou: {reason}",
  "error.backend.mcpServerProgramMissing":
    "O OpenBot não conseguiu iniciar o servidor MCP {name}, porque o programa dele não está instalado no computador que executa o OpenBot. Instale o app que fornece {name} nesse computador, ou desative {name} na Loja, Apps.",
  "error.backend.mcpServerToolSchemaUnsupported":
    "{provider} não pode usar o servidor MCP {name}, porque a ferramenta {tool} tem um formato de entrada que {provider} não suporta. Os agentes de {provider} funcionam sem {name}. Agentes com outros provedores ainda podem usá-lo.",
  "error.backend.mcpServerToolCheckPending":
    "Os agentes de {provider} não usam o servidor MCP {name} neste chat, porque {name} não enviou a lista de ferramentas a tempo. Um chat posterior pode usar {name} quando o OpenBot tiver verificado as ferramentas.",
  "error.backend.mcpServerStartAbandoned":
    "{provider} parou de esperar antes de o servidor iniciar, por isso os agentes dele não recebem as ferramentas deste servidor.",
  "error.backend.mcpServerStoppedDuringCall": "O servidor MCP parou antes de responder a esta chamada.",
  "error.backend.mcpToolSchemaRefused":
    "A ferramenta {tool} dele tem um formato de entrada que este provedor não consegue ler. Agentes de outros provedores continuam recebendo o servidor.",
  "error.backend.mcpServerSignInForProvider":
    "{provider} não conseguiu usar o servidor MCP {name} porque o servidor pede que você entre. Abra {name} na Loja, Apps, e escolha Entrar.",
  "error.backend.mcpServerKeyForProvider":
    "{provider} não conseguiu usar o servidor MCP {name} porque o servidor pede uma chave. Abra {name} na Loja, Apps, escolha Editar e digite a chave correta em Cabeçalhos.",
  "error.backend.mcpServerFailedForProvider":
    "{provider} não conseguiu iniciar o servidor MCP {name}. Abra {name} na Loja, Apps, e escolha Testar conexão para ver a causa.",
  "error.backend.mcpServerFailedInProvider":
    "{provider} não conseguiu iniciar o servidor MCP {name}. As ferramentas dele não estão disponíveis para o {provider}. O {provider} inicia o servidor por conta própria, então o teste de conexão no OpenBot pode funcionar. Inicie um novo chat para tentar de novo.",
  "error.backend.mcpServerTimedOutInProvider":
    "{provider} não conseguiu iniciar o servidor MCP {name}, porque o servidor não respondeu a tempo. Inicie um novo chat para tentar de novo.",
  "error.backend.mcpServerUnavailableInProvider":
    "{provider} não conseguiu iniciar o servidor MCP {name}, porque o servidor não está disponível agora. Aguarde alguns minutos e depois inicie um novo chat para tentar de novo.",
  "error.backend.mcpServerUnreachableInProvider":
    "{provider} não conseguiu acessar o servidor MCP {name}. Abra {name} na Loja, Apps, e confira se o endereço está correto e se o servidor está em execução. Depois inicie um novo chat para tentar de novo.",
  "error.backend.mcpServerProgramNotFoundForProvider":
    "{provider} não conseguiu iniciar o servidor MCP {name} porque o OpenBot não encontrou o programa dele. Inicie um novo chat para tentar novamente. Se ainda não iniciar, abra {name} na Loja, Apps, escolha Editar e verifique o comando.",
  "error.backend.mcpServerNameConflictForProvider":
    "{provider} não pode usar o servidor MCP {name} porque outro servidor MCP tem o mesmo nome para {provider}. Abra {name} na Loja, Apps, escolha Editar e dê outro nome a ele.",
  "error.backend.mcpServerWorkingDirectoryForProvider":
    "{provider} não pode iniciar o servidor MCP {name} porque {provider} não pode iniciar um servidor em uma pasta de trabalho. Agentes com outros provedores ainda podem usar {name}.",
  "error.backend.mcpServerOverLimitForProvider":
    "Os agentes de {provider} não recebem o servidor MCP {name} porque só podem usar um número limitado de servidores MCP. Para usar {name}, desative um servidor MCP de que os agentes não precisam.",
  "error.backend.mcpServerConnectionForProvider":
    "{provider} não conseguiu usar o servidor MCP {name} porque o OpenBot não conseguiu preparar a conexão dele. Reinicie o OpenBot e tente novamente.",
  "error.backend.githubToolsNotStarted":
    "{provider} não conseguiu obter as ferramentas do GitHub, porque o GitHub não respondeu. Abra o GitHub na Loja, Apps, e conecte-o de novo se ele pedir. Depois inicie um novo chat para tentar de novo.",
  "error.backend.computerUseNotStarted":
    "{provider} não conseguiu iniciar o uso do computador, então os agentes não podem usar outros apps agora. Inicie um novo chat para tentar de novo. Se falhar de novo, reinicie o OpenBot e verifique a configuração em Configurações, Uso do computador.",
  "error.backend.mcpAppReconnect":
    "{name} no ChatGPT pede que você entre de novo. Reconecte {name} no ChatGPT e peça de novo ao agente.",
  "error.backend.mcpAppAutoReview":
    "Este app do ChatGPT não funciona quando o agente tem Perguntar antes ou Acesso completo. O app precisa da revisão automática de aprovações do Codex, que o OpenBot ainda não suporta. Você pode tentar Espaço de trabalho em Acesso, nas configurações do agente, e pedir de novo ao agente.",
  "error.backend.mcpServerSignInPage":
    "O servidor MCP {name} pediu que você entre em uma página da web. O OpenBot não abre essa página para um servidor, então recusou o pedido. Abra {name} na Loja, Apps, entre e peça de novo ao agente.",
  "error.backend.mcpServerRequestDeclined":
    "O servidor MCP {name} pediu algo que o OpenBot não consegue mostrar, então o OpenBot recusou o pedido.",
  "error.backend.mcpRequestDeclined":
    "Um servidor MCP pediu algo que o OpenBot não consegue mostrar, então o OpenBot recusou o pedido.",
  "error.backend.mcpOAuthProxyUnavailable":
    "O OpenBot não conseguiu iniciar a conexão local de login para este servidor. Reinicie o OpenBot e tente novamente.",
  "error.backend.mcpOAuthSignInNeeded":
    "O login neste servidor MCP terminou. O usuário precisa entrar novamente no OpenBot.",
  "error.backend.mcpServerUnreachable": "O OpenBot não conseguiu acessar o servidor. Verifique a URL e sua rede.",
  "error.backend.mcpServerCertificateUntrusted":
    "O OpenBot não confia no certificado de segurança deste servidor. Verifique se o computador que executa o OpenBot confia nele. Se você confiou nele depois de abrir o OpenBot, feche o OpenBot nesse computador e abra-o novamente.",
  "error.backend.mcpLocalServerOff":
    "Nenhum servidor responde em {address} neste computador. Inicie o servidor ou ative-o no app que o executa e tente novamente.",
  "error.backend.mcpServerBlocked":
    "Este computador bloqueou a conexão com o servidor. Verifique seu firewall ou software de segurança e tente novamente.",
  "error.backend.mcpServerIncompatible":
    "Algo respondeu neste endereço, mas não como um servidor MCP por Streamable HTTP. Verifique a URL e atualize o app que executa o servidor.",
  "error.backend.mcpServerKeyNotAccepted": "O servidor não aceitou a chave de API. Confira a chave e tente de novo.",
  "error.backend.mcpRemoteBridge":
    "{reason} Este comando executa a ponte mcp-remote. Escolha Streamable HTTP com a URL {url} e o OpenBot faz o login para você.",
  "error.backend.oauthNotHttps": "O endpoint OAuth {origin} não é https, então as credenciais não foram enviadas.",
  "error.backend.oauthTooManyRedirects": "O endpoint OAuth fez redirecionamentos demais.",
  "error.backend.oauthRedirectOrigin":
    "O endpoint OAuth redirecionou para {origin}, então as credenciais não foram encaminhadas.",
  "error.backend.oauthTimedOut": "O endpoint OAuth {origin} não respondeu a tempo.",
  "error.backend.oauthResponseTooLarge": "O endpoint OAuth {origin} enviou uma resposta grande demais.",
  "error.backend.oauthResponseUnreadable": "Não foi possível ler a resposta do endpoint OAuth {origin}.",
  "error.backend.mcpOAuthPrivateEndpoint":
    "O endpoint OAuth {origin} está em uma rede privada, mas o servidor MCP é público, por isso as credenciais não foram enviadas.",
  "error.backend.sidebarSectionLimit": "Cada servidor pode ter até {limit} seções na barra lateral.",
  "error.backend.sectionNameRequired": "O nome da seção é obrigatório.",
  "error.backend.sectionNameTooLong": "O nome da seção passou do tamanho máximo.",
  "error.backend.sidebarFolderTooDeep": "As pastas só podem ter três níveis.",
  "error.backend.sidebarFolderMoveInvalid": "Esta pasta não pode ser movida para lá.",
  "error.backend.libraryFolderName": "O nome de uma pasta deve ter de 1 a {limit} caracteres.",
  "error.backend.libraryFolderLimit": "Um servidor pode ter até {limit} pastas da Biblioteca.",
  "error.backend.libraryFolderFileLimit": "Há arquivos demais nas pastas da Biblioteca.",
  "error.backend.libraryFolderTooDeep": "As pastas da Biblioteca podem ter apenas {limit} níveis.",
  "error.backend.libraryFolderGone": "A pasta não existe ou já foi excluída.",
  "error.backend.libraryFolderOtherAgent": "Um arquivo só pode ir para uma pasta do seu agente.",
  "error.backend.libraryFolderMoveInvalid": "Esta pasta não pode ser movida para lá.",
  "error.backend.dashboardCardLimit": "O Painel pode ter apenas {limit} cartões.",
  "error.backend.dashboardCardGone": "O cartão não existe ou já foi removido.",
  "error.backend.customWidgetLimit": "Este servidor pode guardar apenas {limit} widgets da tela de início.",
  "error.backend.customWidgetGone": "O widget não existe ou já foi removido.",
  "error.backend.customWidgetPictureGone": "A imagem do widget não existe ou já foi substituída.",
  "error.backend.dashboardCardSize": "O cartão não pode ter este tamanho.",
  "error.backend.dashboardChart": "O gráfico do cartão não é válido.",
  "error.backend.dashboardContent": "O título ou o conteúdo do cartão está vazio ou é longo demais.",
  "error.backend.dashboardRefresh":
    "A atualização automática precisa de um comando e de um intervalo de 10 segundos a 1 dia.",
  "error.backend.dashboardPageLimit": "O Painel pode ter apenas {limit} páginas.",
  "error.backend.dashboardPageGone": "A página não existe ou já foi removida.",
  "error.backend.dashboardPagePublishUnavailable": "Entre no OpenBot para publicar uma página.",
  "error.backend.dashboardPageContent":
    "O título ou o texto da página está vazio ou é longo demais, ou suas fontes ou sua rotina não são válidas.",
  "error.backend.dashboardPageMasked":
    "O OpenBot oculta segredos quando mostra uma página e ocultaria parte do texto de {field} na linha {line}, caractere {column}. Ali, uma senha, um PIN ou uma chave salvos podem fazer parte de uma palavra ou de uma cor, ou um campo pode ter um nome secreto, como key. Altere essa parte e depois escreva a página de novo.",
  "error.backend.workflowFolderLimit": "Um servidor pode ter até {limit} pastas de fluxos de trabalho.",
  "error.backend.workflowFolderPlacementLimit": "Há fluxos de trabalho demais nas pastas.",
  "error.backend.sectionNameDuplicate": "Os nomes das seções devem ser únicos.",
  "error.backend.directMessageRequired": "Antes, escreva uma mensagem.",
  "error.backend.directMessageTooLong": "Uma mensagem direta tem limite de {limit} caracteres.",
  "error.backend.directMessageSelf": "Você não pode mandar uma mensagem direta para si mesmo.",
  "error.backend.readBoundaryUnavailable": "O limite de leitura deixou de estar disponível.",
  "error.backend.sharedFileOutside": "O arquivo compartilhado precisa estar no diretório compartilhado.",
  "error.backend.sharedPathIsFolder": "O caminho compartilhado é uma pasta, não um arquivo.",
  "error.backend.pathIsFolder":
    "Este link aponta para uma pasta, não para um arquivo. Peça ao agente um link para um arquivo da pasta.",
  "error.backend.spreadsheetTooLarge": "Esta pasta de trabalho é grande demais para editar aqui. Abra-a em outro app.",
  "error.backend.spreadsheetSheetMissing": "Esta planilha não está mais na pasta de trabalho. Abra o arquivo de novo.",
  "error.backend.spreadsheetEditFailed": "O OpenBot não conseguiu alterar esta pasta de trabalho.",
  "error.backend.sharedPathNotFile": "O caminho compartilhado não aponta para um arquivo.",
  "error.backend.workspaceFileOutside":
    "O arquivo do espaço de trabalho precisa estar no espaço de trabalho do agente.",
  "error.backend.workspacePathNotFile": "O caminho do espaço de trabalho não aponta para um arquivo.",
  "error.backend.workspacePathNotDirectory": "O caminho do espaço de trabalho não é uma pasta.",
  "error.backend.workspacePathMissing": "Nada existe em {path} no espaço de trabalho do agente {root}.",
  "error.backend.workspacePathMissingForMember": "Nada existe em {path} no espaço de trabalho do agente.",
  "error.backend.useChannelTaskControls": "Use os controles de tarefa do canal para esta atribuição.",
  "error.backend.editFinished": "Esta edição já foi encerrada.",
  "error.backend.editCancelled": "Esta edição foi cancelada, então a mensagem mantém o texto original.",
  "error.backend.editSaved": "Esta edição já está salva.",
  "error.backend.editSavedDifferent":
    "Esta edição já foi salva com conteúdo diferente. Suas alterações não foram salvas.",
  "error.backend.useChannelTaskControlsWork": "Use os controles de tarefa do canal para o trabalho do canal.",
  "error.backend.steerTurnChanged": "O turno ativo mudou antes que esta mensagem pudesse orientá-lo.",
  "error.backend.steerUnsupported": "Este provedor não pode orientar um turno em execução. Sua mensagem fica na fila.",
  "error.backend.steerRoutineRun": "Uma rotina está em execução. Sua mensagem fica na fila e começa depois da rotina.",
  "error.backend.steerQueuedOnly": "Somente mensagens na fila podem orientar o turno ativo.",
  "error.backend.promptInactive": "Este prompt não está mais ativo.",
  "error.backend.promptAnswerMismatch": "Uma resposta do prompt não corresponde a uma pergunta ativa.",
  "error.backend.approvalInactive": "Esta aprovação deixou de estar ativa.",
  "error.backend.feedbackNeedsPhone":
    "Só o app do OpenBot para celular pode enviar este relato, porque ele adiciona a versão e o registro de suporte do celular. Abra este chat no celular. Se você vir esta mensagem lá, atualize o app do celular.",
  "error.backend.takeoverInactive": "Esta assunção de controle do navegador não está mais ativa.",
  "error.backend.authSubmitting": "Já há um envio de autenticação em curso.",
  "error.backend.apiKeyListFailed": "O OpenBot não conseguiu ler as chaves de API salvas.",
  "error.backend.apiKeySaveFailed": "O OpenBot não conseguiu salvar a chave de API. Tente novamente.",
  "error.backend.apiKeySaving": "A chave de API já está sendo salva.",
  "error.backend.apiKeyAnswerUnreadable":
    "O OpenBot não conseguiu ler a chave de API. Digite uma chave de até 8.000 caracteres e escolha quem pode usá-la.",
  "error.backend.authRequestInactive": "Esta solicitação de autenticação segura deixou de estar ativa.",
  "error.backend.secureAuthUnavailable": "Não há autenticação segura disponível.",
  "error.backend.browserUrlRequired": "É preciso informar uma URL do navegador.",
  "error.backend.browserUrlTooLong": "A URL do navegador passou do tamanho máximo.",
  "error.backend.browserTabLimit": "O navegador comporta até {limit} abas abertas.",
  "error.backend.browserProfileMissing":
    "O perfil de navegador deste agente não existe mais. Escolha outro perfil nas configurações do agente.",
  "error.backend.browserProfileNotFound": "Este perfil de navegador não existe mais.",
  "error.backend.browserProfileNameTaken": "Já existe um perfil de navegador com este nome.",
  "error.backend.browserSessionInUse": "Uma aba ainda usa esta sessão do navegador. Tente novamente.",
  "error.backend.browserProfileLimit": "Você pode ter até {limit} perfis de navegador.",
  "error.backend.browserProxyNotFound": "Este proxy não existe mais.",
  "error.backend.browserProxyAddressInvalid":
    "Digite um endereço de proxy, como socks5://host:1080 ou http://user:password@host:3128.",
  "error.backend.browserProxyLimit": "Você pode ter até {limit} proxies.",
  "error.backend.browserProxyTaken": "Já existe um proxy com este endereço.",
  "error.backend.browserProxyChanged":
    "Este proxy mudou depois que você o abriu. Verifique-o novamente e tente de novo.",
  "error.backend.browserProxyUnreachable": "O proxy {name} não responde, por isso a página não abriu.",
  "error.backend.browserProxySignInRefused": "O proxy {name} recusou o início de sessão, por isso a página não abriu.",
  "error.backend.browserSystemProxyFailed":
    "O proxy nas configurações do computador que executa o OpenBot não responde ou recusou a conexão, por isso a página não abriu. Verifique as configurações de proxy desse computador.",
  "error.backend.browserSystemProxyOrSiteClosed":
    "O site ou o proxy nas configurações do computador que executa o OpenBot fechou a conexão sem resposta, por isso a página não abriu. Se nenhum site abrir, verifique as configurações de proxy desse computador.",
  "error.backend.browserProfileProxyOrSiteClosed":
    "O site ou o proxy deste perfil do navegador fechou a conexão sem resposta, por isso a página não abriu. Se nenhum site abrir, verifique o proxy do perfil.",
  "error.backend.browserProxyComputerUnreachable":
    "O computador que este perfil usa não responde, por isso a página não abriu.",
  "error.backend.browserProxyMemberComputerOffline":
    "O computador de {name} está offline, por isso a página não abriu. Abra o OpenBot nesse computador. Um proprietário ou administrador também pode mudar o proxy deste perfil do navegador para “Automático”.",
  "error.backend.browserProxyComputerOffline":
    "O computador que este perfil usa está offline, por isso a página não abriu. Abra o OpenBot nesse computador. Um proprietário ou administrador também pode mudar o proxy deste perfil do navegador para “Automático”.",
  "error.backend.browserProxyComputerSiteNotFound":
    "O computador que este perfil usa não encontra este site, por isso a página não abriu. Verifique o endereço. Se nenhum site abrir, verifique a ligação à internet desse computador.",
  "error.backend.browserProxyComputerSiteNoAnswer":
    "Este site não responde ao computador que este perfil usa, por isso a página não abriu. Tente novamente mais tarde. Se nenhum site abrir, verifique a ligação à internet desse computador.",
  "error.backend.browserProxyComputerLocalAddress":
    "O computador que este perfil usa abre apenas sites públicos. Ele não abre endereços de uma rede local, por isso a página não abriu.",
  "error.backend.browserCertificateUntrusted":
    "O certificado de segurança deste site não é confiável, por isso a página não abriu.",
  "error.backend.browserLowMemory":
    "Este servidor está com pouca memória, então o navegador não pode abrir outra aba. Feche uma aba ou espere os outros agentes terminarem.",
  "error.backend.browserNoMemory":
    "Este servidor está quase sem memória, por isso o navegador não pode abrir uma aba agora. Aguarde os outros agentes terminarem e tente novamente.",
  "error.backend.browserOpenFailed": "Falha ao abrir {url}: {reason}",
  "error.backend.popupSecureInput":
    "Pop-ups ficam bloqueados durante a entrada segura. Conclua ou cancele a entrada segura e tente de novo na página.",
  "error.backend.popupUnsupportedType":
    "Este tipo de pop-up não é compatível. Use um link comum ou o botão de login da página.",
  "error.backend.popupUnsupportedAddress":
    "Este pop-up usa um endereço não compatível. Use uma opção de login HTTP ou HTTPS na página.",
  "error.backend.popupTabLimit": "O limite de abas do navegador foi atingido. Feche uma aba e tente de novo na página.",
  "error.backend.popupLoadFailed": "Não foi possível carregar o pop-up. Tente entrar de novo na página original.",
  "error.backend.browserTabNotFound": "Não encontramos a aba do navegador.",
  "error.backend.authActive": "Já existe uma autenticação ativa.",
  "error.backend.authWebPageRequired": "A autenticação segura exige HTTP/HTTPS.",
  "error.backend.authDigitsRange": "Os códigos de autenticação têm de 4 a 12 dígitos.",
  "error.backend.authExpired": "A solicitação de autenticação venceu.",
  "error.backend.authDigitsRequired": "Digite o número de dígitos solicitado.",
  "error.backend.browserViewProtected": "A visualização do navegador fica protegida durante a autenticação.",
  "error.backend.browserPreviewPageChanged": "A página do navegador mudou durante a prévia. Tente de novo.",
  "error.backend.browserInputProtected": "A entrada do navegador fica protegida durante a autenticação.",
  "error.backend.mcpServerHttpCredentials":
    "O servidor respondeu {status}. Verifique a chave de API ou outras credenciais.",
  "error.backend.mcpServerHttpUrl":
    "O servidor respondeu {status}. Verifique a URL. O link pode estar errado, expirado ou excluído.",
  "error.backend.mcpServerTemporaryFailure": "{host} está com um problema agora. Tente novamente em alguns minutos.",
  "error.backend.mcpServerBlocksNetwork":
    "{host} bloqueia conexões da rede do computador que executa o OpenBot. Entrar novamente não resolve. Tente novamente mais tarde ou use outra rede.",
  "error.backend.mcpServerBearerKey":
    "Este servidor usa uma chave de API, não um login. Em Cabeçalhos, defina a chave como Authorization e o valor como Bearer, um espaço e sua chave de API.",
  "error.backend.mcpSignInAppUrl": "O app de login precisa de uma URL de servidor válida.",
  "error.backend.mcpSignInAppClientId": "Digite o ID do cliente do app de login.",
  "error.backend.mcpSignInAppIssuerChanged":
    "O servidor de login deste servidor MCP mudou, então o OpenBot não enviou o app de login a ele. Se a mudança estiver correta, remova o app de login e adicione-o de novo.",
  "error.backend.mcpSignInAppNoServer":
    "Salve este servidor MCP como servidor de URL antes de adicionar um app de login.",
  "error.backend.mcpSignInAppUnavailable": "Este computador não consegue guardar um app de login.",
  "error.backend.taskMoveRefused":
    "Só uma mensagem que você enviou apenas para este agente pode ser executada como tarefa.",
  "error.backend.taskNotFound": "Esta tarefa não está disponível.",
  "error.backend.taskClosed": "Esta tarefa está fechada. Abra-a de novo para enviar uma mensagem.",
  "error.backend.taskStillRunning": "Esta tarefa ainda está em execução. Aguarde até ela parar e depois feche-a.",
  "error.backend.threadNotFound": "Este tópico não está disponível.",
  "error.backend.threadStillRunning": "Este tópico ainda está em execução. Interrompa-o e tente de novo.",
  "error.backend.threadArchived": "Este tópico está arquivado. Restaure-o para enviar uma mensagem.",
  "error.backend.threadTitleRequired": "Dê um título curto ao tópico.",
  "error.backend.threadOpenLimitReached":
    "Este agente tem {count} tópicos abertos. Arquive um tópico e depois inicie ou restaure outro.",
  "error.backend.threadRemoteUnsupported": "Os tópicos só estão disponíveis para agentes neste computador.",
  "error.backend.branchSourceBusy": "Interrompa o turno atual antes de criar uma ramificação deste chat.",
  "error.backend.branchMessageNotFound":
    "Só é possível criar uma ramificação a partir de uma resposta concluída do agente.",
  "error.backend.branchRemoteUnsupported": "As ramificações só estão disponíveis para agentes neste computador.",
  "error.backend.feedbackWithdrawRemoteUnsupported": "Para remover este relato, peça ao agente para removê-lo.",
  "error.backend.threadMoveRefused":
    "Só uma mensagem que você enviou apenas para este agente pode ser executada em um novo tópico.",
  "error.backend.taskTitleRequired": "Dê um título curto à tarefa.",
  "error.backend.taskToolInvalid":
    "Dê à tarefa um título de no máximo 120 caracteres e uma instrução que diga o que fazer.",
  "error.backend.taskControlInvalid":
    "Informe o taskId de uma tarefa que você iniciou. Uma mensagem também precisa de texto.",
  "error.backend.taskOwnChatOnly":
    "Inicie uma tarefa só a partir do seu próprio chat. Um canal, uma conversa de mensagens ou outra tarefa não pode iniciar uma.",
  "error.backend.taskUnfinishedLimit":
    "Este agente já tem {count} tarefas não concluídas. Inicie outra tarefa quando uma delas terminar.",
  "error.backend.taskOpenLimitReached":
    "Este agente tem {count} tarefas abertas. Feche uma tarefa e depois inicie ou abra outra.",
  "error.backend.taskRemoteUnsupported": "As tarefas só estão disponíveis para agentes neste computador.",
  "error.backend.taskMessageFailed":
    "O OpenBot não conseguiu enviar a mensagem para a tarefa. Tente novamente mais tarde.",
  "error.backend.taskStartFailed": "O OpenBot não conseguiu iniciar a tarefa. Faça o trabalho neste turno.",
  "error.backend.uiBlockActionRunning": "O OpenBot ainda está fazendo isso. Aguarde até terminar.",
  "error.backend.gmailDraftChanged":
    "O rascunho mudou depois que o OpenBot o mostrou, então não foi enviado. Peça ao agente para mostrá-lo de novo.",
  "error.backend.gmailSendFailed": "O Gmail não enviou o rascunho: {reason}",
  "error.backend.outlookSendFailed": "O Outlook não enviou o rascunho: {reason}",
  "error.backend.memorySourceSignedOut":
    "O {name} não está conectado para este agente. Peça ao usuário para entrar de novo nas suas configurações.",
  "error.backend.memorySourceUnavailable":
    "O {name} não está disponível para este agente. Peça ao usuário para reconectá-lo nas suas configurações.",
  "error.backend.webhookDomainInvalid": "Digite um nome de domínio, por exemplo hooks.example.com.",
  "error.backend.webhookDomainUnreachable":
    "O OpenBot não conseguiu acessar https://{domain}. Verifique o registro DNS e o certificado TLS e tente novamente.",
  "error.backend.webhookDomainNotForwarded":
    "{domain} não envia as solicitações de webhook sem alterações para hooks.openbot.run. Verifique o proxy e tente novamente.",
  "error.backend.dashboardPageChanged": "A página do painel mudou. Confira e tente novamente.",
} as const satisfies PartialTranslation<typeof source>;
