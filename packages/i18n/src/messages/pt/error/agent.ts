import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/agent";

export const messages = {
  "error.agent.historyUnavailable":
    "O histórico está indisponível para esta solicitação. Leia o histórico recente novamente ou use channel_history para trabalho em canais.",
  "error.agent.historyArgumentsInvalid":
    "Argumentos de histórico incorretos: {detail} Corrija os argumentos e tente novamente. openbot.tool_describe fornece o esquema.",
  "error.agent.toolRequestInvalid":
    "Argumentos de descoberta de ferramentas inválidos. Use o esquema declarado e um nome de ferramenta qualificado original.",
  "error.agent.toolCallArgumentsNotObject":
    "A ferramenta não foi executada. Em tool_call, arguments deve ser um objeto JSON, não texto. Envie a chamada de novo com arguments como objeto.",
  "error.agent.toolCallDiscoveryTool":
    "A ferramenta não foi executada. tool_call não pode executar openbot.tool_search nem openbot.tool_describe. Chame-as diretamente com os mesmos argumentos.",
  "error.agent.toolCallEnvelopeKeys":
    "A ferramenta não foi executada. tool_call aceita apenas name e arguments. Coloque os argumentos da ferramenta em arguments, como objeto, e envie a chamada novamente.",
  "error.agent.toolCallMissingName":
    "A ferramenta não foi executada. O tool_call não tem name. Coloque em name o nome qualificado que tool_search fornece, como openbot.history_read, e envie a chamada novamente.",
  "error.agent.toolCallUnknownTool":
    "A ferramenta não foi executada. tool_call não encontrou nenhuma ferramenta com este nome. Use o nome qualificado exato que tool_search fornece, como openbot_browser.snapshot.",
  "error.agent.toolCallUnknownToolSuggest":
    "A ferramenta não foi executada. tool_call não encontrou nenhuma ferramenta com este nome. O nome qualificado talvez seja {name}. Se for, envie a chamada novamente com esse nome.",
  "error.agent.toolCallNullValue":
    "A ferramenta não foi executada. {name} precisa de um objeto ou de uma lista em {paths}, mas cada um desses itens da lista chegou como null. Envie a chamada novamente e dê cada um desses itens como uma string que contenha o seu JSON.",
  "error.agent.toolDescribeUnknownNames":
    "tool_describe não encontrou nenhuma ferramenta do OpenBot chamada {names}. Ele descreve só as ferramentas do OpenBot e do navegador que openbot.tool_search lista, não as ferramentas MCP.",
  "error.agent.toolDescribeDiscoveryNames":
    "Chame {names} diretamente. tool_describe não descreve as ferramentas de busca.",
  "error.agent.routineScheduleArgumentsInvalid":
    "O agendamento da rotina é inválido: {detail} Corrija o agendamento e tente novamente. openbot.tool_describe fornece o esquema.",
  "error.agent.approvalWhileDeleting": "Não é possível conceder aprovação enquanto o agente está sendo excluído.",
  "error.agent.accessLocalOnly": "O acesso do agente só pode ser alterado no computador que executa o agente.",
  "error.agent.duplicateCleanupFailed": "A duplicação do agente falhou e não foi possível remover a cópia incompleta.",
  "error.agent.commitEffectsFailed": "A transação foi confirmada, mas os efeitos salvos falharam.",
  "error.agent.settingsLocalOnly":
    "As configurações do agente só podem ser alteradas no computador que executa o agente.",
  "error.agent.skillsLocalOnly": "As habilidades só podem ser alteradas no computador que executa o agente.",
  "error.agent.addLocalOnly": "Os agentes só podem ser adicionados no computador que os executa.",
  "error.agent.joinedServerUpdate": "Um agente de um servidor ao qual você se conectou não pode ser atualizado daqui.",
  "error.agent.searchQueryRequired": "É necessário informar um termo de busca.",
  "error.agent.searchTimedOut": "A busca demorou demais. Use palavras mais específicas e tente de novo.",
  "error.agent.searchBusy": "Há buscas demais em andamento. Tente de novo em instantes.",
  "error.agent.messageTooLong": "A mensagem é muito longa.",
  "error.agent.messageOrAttachmentRequired": "É necessário incluir uma mensagem ou um anexo.",
  "error.agent.promptAnswersTooLong": "As respostas às perguntas são muito longas.",
  "error.agent.gone": "Este agente não existe mais.",
  "error.agent.instructionsTooLarge":
    "O arquivo de instruções é grande demais para abrir aqui. Encurte-o em um editor de texto.",
  "error.agent.instructionsOutside":
    "O arquivo de instruções aponta para um local fora do espaço de trabalho do agente, então o OpenBot não o abre.",
  "error.agent.instructionsReadFailed": "Não foi possível ler o arquivo de instruções.",
  "error.agent.instructionsSaveFailed": "Não foi possível salvar o arquivo de instruções.",
  "error.agent.profileGenerationBusy": "A geração de perfil já está em andamento. Tente novamente em instantes.",
  "error.agent.instructionsChanged":
    "O agente alterou o arquivo de instruções. Sua última alteração não foi salva. Faça-a novamente.",
  "error.agent.initialMessageRequired": "É necessário informar uma mensagem inicial.",
  "error.agent.initialMessageTooLong": "A mensagem inicial é muito longa.",
  "error.agent.setupCleanupFailed": "A configuração do agente falhou e não foi possível remover o agente incompleto.",
  "error.agent.modelUnavailable": "O modelo selecionado para o agente está indisponível.",
  "error.agent.modelProviderNotConnected":
    'O modelo selecionado para o agente, "{model}", está indisponível: {provider} não está conectado.',
  "error.agent.modelProviderFailed":
    'O modelo selecionado para o agente, "{model}", está indisponível. {provider} tem um erro: {detail}',
  "error.agent.modelProviderFailedCheck":
    'O modelo selecionado para o agente, "{model}", está indisponível. Verifique {provider} em Configurações do servidor > Provedores e tente novamente. Último erro: {detail}',
  "error.agent.modelProviderSignInRequired":
    'O modelo selecionado para o agente, "{model}", está indisponível: {provider} precisa de login. Entre no {provider} e tente de novo.',
  "error.agent.modelProviderNotInstalled":
    'O modelo selecionado para o agente, "{model}", está indisponível: {provider} não está instalado.',
  "error.agent.modelProviderOutdated":
    'O modelo selecionado para o agente, "{model}", está indisponível: {provider} precisa de uma atualização.',
  "error.agent.modelListEmpty":
    'O modelo selecionado para o agente, "{model}", está indisponível: {provider} não listou nenhum modelo. Último erro: {detail}',
  "error.agent.modelListEmptyNoError":
    'O modelo selecionado para o agente, "{model}", está indisponível: {provider} não listou nenhum modelo.',
  "error.agent.modelNotInProviderList":
    'O modelo selecionado para o agente, "{model}", está indisponível: {provider} não o lista.',
  "error.agent.modelVariantNotListed":
    'O modelo selecionado para o agente, "{model}", está indisponível: {provider} não o lista. Use um destes valores que {provider} lista para este modelo: {models}.',
  "error.agent.modelProviderMismatch": "O modelo selecionado não pertence a esse provedor.",
  "error.agent.modelNotListed": 'O modelo "{model}" não está disponível. Modelos disponíveis: {models}.',
  "error.agent.modelEndpointLoading": 'O modelo "{model}" ainda não está disponível. {reason} Depois, tente de novo.',
  "error.agent.endpointLoading": "{runner} lê a última alteração deste endpoint quando a tarefa atual termina.",
  "error.agent.endpointWaitsForAgents":
    "{runner} ainda tem trabalho em segundo plano (um comando em segundo plano ou um subagente) nos chats de {agents}. {runner} lê a última alteração deste endpoint quando esse trabalho termina, até 30 minutos depois que ele fica em silêncio. Reiniciar o {runner} em {settings} lê a alteração agora e para esse trabalho.",
  "error.agent.endpointWaitsForWork":
    "{runner} ainda tem trabalho em segundo plano (um comando em segundo plano ou um subagente) nos seus chats. {runner} lê a última alteração deste endpoint quando esse trabalho termina, até 30 minutos depois que ele fica em silêncio. Reiniciar o {runner} em {settings} lê a alteração agora e para esse trabalho.",
  "error.agent.providerNotListed":
    "Nenhum modelo de {provider} está disponível agora. Chame list_models para ver os modelos disponíveis.",
  "error.agent.providerNotReady": "{provider} não pode funcionar agora: {reason} O usuário corrige isso em {settings}.",
  "error.agent.providerOff": "{provider} está desativado. O usuário o ativa em {settings}.",
  "error.agent.creatorModelNotListed":
    'Seu modelo "{model}" não está na lista de modelos agora, então o novo agente não pode começar nele. Tente de novo em alguns segundos ou defina provider e model com um modelo que list_models mostra.',
  "error.agent.reasoningEffortUnsupported":
    'O modelo "{model}" não oferece suporte ao esforço de raciocínio "{effort}". Esforços disponíveis: {efforts}.',
  "error.agent.reasoningEffortNotConfigurable":
    'O modelo "{model}" não tem configuração de esforço de raciocínio, então não é possível alterá-lo.',
  "error.agent.noStartingModelInSettings":
    "{provider} não tem nenhum modelo disponível, e nenhum outro provedor conectado tem um. Entre em um provedor ou altere o provedor padrão em Configurações do servidor → Provedores.",
  "error.agent.noStartingModel":
    "{provider} não tem nenhum modelo disponível, e nenhum outro provedor conectado tem um. Entre em um provedor ou altere o provedor padrão em Provedores e permissões.",
  "error.agent.waitBeforeProviderChange": "Aguarde o turno ativo e a fila terminarem antes de trocar de provedor.",
  "error.agent.waitForTasksBeforeProviderChange":
    "Há tarefas deste agente em execução. Aguarde que terminem ou pare-as antes de trocar de provedor.",
  "error.agent.waitBeforeClearContext": "Aguarde o turno ativo e a fila terminarem antes de iniciar um novo chat.",
  "error.agent.waitBeforeCompactContext": "Aguarde o turno ativo e a fila terminarem antes de compactar o contexto.",
  "error.agent.waitBeforeDeleteHistory": "Aguarde o turno ativo e a fila terminarem antes de excluir o histórico.",
  "error.agent.compactContextUnavailable": "Este agente não pode compactar o contexto agora.",
  "error.agent.unknown": "Agente desconhecido: {id}",
  "error.agent.onlyUserWidensSettings":
    "Somente o usuário pode conceder Acesso completo a um agente ou ativar Uso do computador. Peça ao usuário para alterar isso nas configurações do agente.",
  "error.agent.queuedMessageCreateFailed": "Não foi possível criar a mensagem na fila.",
  "error.agent.messageUnavailable": "A mensagem não está mais disponível.",
  "error.agent.hostLimit": "Um computador anfitrião pode ter até {limit} agentes.",
  "error.agent.changedWhileDuplicating": "O agente mudou durante a duplicação. Tente novamente.",
  "error.agent.duplicatedAgentGone": "O agente duplicado não existe mais.",
  "error.agent.stateCorrupt":
    "O estado dos agentes está corrompido ou é de uma versão mais recente do OpenBot; ele não será sobrescrito.",
  "error.agent.oldRoleField":
    "Os perfis de agente salvos usam o campo de função antigo; atualize os dados antes de iniciar o OpenBot.",
  "error.agent.duplicateIds": "O estado dos agentes contém IDs de agente duplicados; ele não será sobrescrito.",
  "error.agent.copyNameFailed": "O OpenBot não conseguiu criar um nome exclusivo para a cópia do agente.",
  "error.agent.endpointRemoved": "O endpoint usado por este agente foi removido. Escolha outro modelo para ele.",
  "error.agent.turnStalled":
    "{provider} parou de responder, então o OpenBot encerrou este turno. Envie a mensagem novamente ou escolha outro modelo.",
  "error.agent.stepStalled":
    'A etapa "{detail}" ficou muito tempo sem avançar, então o OpenBot encerrou este turno. Envie a mensagem novamente.',
  "error.agent.promptCancelled": "{provider} cancelou esta mensagem antes de ela começar. Envie a mensagem novamente.",
  "error.agent.toolLoopStopped":
    "{provider} repetiu muitas vezes uma etapa que falhou, então o OpenBot parou este turno. Envie a mensagem de novo ou escolha outro modelo.",
  "error.agent.repeatedStepStopped":
    "{provider} repetiu muitas vezes a mesma etapa, então o OpenBot parou este turno. Envie a mensagem de novo ou escolha outro modelo.",
  "error.agent.answerCutOff":
    "O agente parou antes de terminar a resposta, então a resposta não está completa. Envie a mensagem de novo.",
  "error.agent.compactionConnectionLost":
    "A conexão parou enquanto o agente compactava o contexto, então a tarefa parou. Verifique sua conexão com a internet e envie uma mensagem para continuar.",
  "error.agent.compactionConnectionLostAddress":
    "A conexão parou enquanto o agente compactava o contexto, então a tarefa parou. Verifique sua conexão com a internet e se {variable}, em Variáveis nas configurações de {provider}, é o endereço da API do seu serviço de modelos (muitas vezes termina em /v1). Depois, envie uma mensagem.",
  "error.agent.compactionLoopStopped":
    "{provider} compactou o contexto várias vezes, e em cada vez ele continuou cheio demais para continuar, então o OpenBot parou este turno. Escolha um modelo com uma janela de contexto maior. Se você ou o agente mudaram quando o {provider} compacta, desfaça essa mudança.",
  "error.agent.compactionLoopFreshSession":
    "{provider} compactou o contexto várias vezes, e em cada vez ele continuou cheio demais para continuar, então o OpenBot parou este turno. Sua próxima mensagem inicia uma nova sessão do {provider} neste chat. O agente pode esquecer alguns detalhes do trabalho anterior, então repita o que for importante.",
  "error.agent.compactionRepeatStopped":
    "{provider} teve de encurtar este chat várias vezes em um mesmo turno, porque um arquivo ou o resultado de uma ferramenta não cabe na janela de contexto do modelo. O OpenBot parou este turno. Peça ao agente para ler uma parte menor do arquivo ou escolha um modelo com uma janela de contexto maior.",
  "error.agent.selectedGone": "O agente selecionado não existe mais.",
  "error.agent.profileEndpointsChanged": "Os endpoints personalizados mudaram durante a geração. Tente novamente.",
  "error.agent.profileInvalid": "O provedor retornou um perfil inválido. Tente reformular seu pedido.",
  "error.agent.profileSectionUnavailable":
    "A seção gerada está indisponível. Tente novamente ou escolha uma seção manualmente.",
  "error.agent.profileTimedOut": "O tempo para gerar o perfil esgotou. Tente novamente.",
  "error.agent.profileDisconnected": "O provedor se desconectou durante a geração do perfil.",
  "error.agent.profileToolUse": "O provedor tentou usar uma ferramenta. Tente reformular seu pedido.",
  "error.agent.profileFailed": "O provedor não conseguiu gerar um perfil. Tente novamente.",
  "error.agent.profileTooLarge": "O perfil gerado é muito grande. Tente um pedido mais curto.",
  "error.agent.profileNotStarted": "O provedor não conseguiu iniciar a geração do perfil.",
  "error.agent.deletionBusy": "A exclusão do agente já está em andamento.",
  "error.agent.stopBeforeDelete": "Interrompa o agente e cancele as mensagens na fila antes de excluí-lo.",
  "error.agent.deleteIncomplete":
    "Não foi possível remover todos os dados do agente. Tente excluir o agente novamente.",
  "error.agent.deleteFolderInUse":
    "O trabalho de outro agente ainda usa a pasta deste agente. Exclua este agente de novo quando esse trabalho terminar ou depois de reiniciar o OpenBot.",
  "error.agent.deleteFolderLocked":
    "Outro programa ainda usa a pasta deste agente, por exemplo um programa que o agente iniciou. Feche esse programa ou reinicie o computador em que este agente roda e exclua o agente novamente.",
  "error.agent.deleteFolderNoPermission":
    "O OpenBot não tem permissão para remover alguns arquivos da pasta deste agente. Peça ao administrador do computador em que este agente roda para removê-los e exclua o agente novamente.",
  "error.agent.deleteWhenFolderFree":
    "O trabalho de outro agente ainda usa a pasta deste agente. O OpenBot exclui este agente quando esse trabalho terminar.",
  "error.agent.duplicationBusy": "Este agente já está sendo duplicado.",
  "error.agent.waitBeforeDuplicate": "Aguarde o agente terminar e esvaziar a fila antes de duplicá-lo.",
  "error.agent.saveOtherAgent": "Este registro salvo pertence a outro agente.",
  "error.agent.savedGone": "O agente salvo não existe mais.",
  "error.agent.storedProfileUnreadable":
    'Um perfil de agente salvo tem um valor "{field}" ilegível; atualize os dados antes de iniciar o OpenBot.',
  "error.agent.storedProfileUnreadableId":
    'O perfil de agente salvo {id} tem um valor "{field}" ilegível; atualize os dados antes de iniciar o OpenBot.',
  "error.agent.queueEditRejected": "Edição da fila rejeitada: {reason}",
  "error.agent.computerUseLocalOnly": "Uso do computador só pode ser alterado no computador que executa o agente.",
  "error.agent.automationLocalOnly": "Scripts locais só podem ser permitidos no computador que executa o agente.",
  "error.agent.newChatLocalOnly": "Só o computador que executa o agente pode permitir que ele inicie novos chats.",
  "error.agent.quickAcknowledgementLocalOnly": "Só o computador que executa o agente pode alterar esta configuração.",
  "error.agent.sideQuestionBusy": "Há perguntas à parte demais em andamento. Tente novamente em instantes.",
  "error.agent.sideQuestionFailed": "O agente não conseguiu responder à pergunta à parte. Tente novamente.",
  "error.agent.webSearchSignIn": "A pesquisa na web precisa de login no Codex com uma conta do ChatGPT.",
  "error.agent.webSearchBusy": "Há pesquisas e perguntas paralelas demais em andamento. Tente de novo em instantes.",
  "error.agent.webSearchFailed": "A pesquisa na web não terminou. Tente de novo.",
  "error.agent.busyMessageModeLocalOnly":
    "O que as mensagens fazem enquanto o agente trabalha só pode ser definido no computador que executa o agente.",
  "error.agent.backupModelsLocalOnly":
    "Os modelos de reserva só podem ser definidos no computador que executa o agente.",
  "error.agent.backupModelsAtLimit":
    "Nenhum modelo reserva pode assumir agora: cada um atingiu o limite de uso ou falhou há pouco. Os modelos de uma conta podem dividir um limite. Para continuar agora, adicione um modelo reserva de outro provedor ou de outra conta, ou espere o limite ser renovado.",
  "error.agent.backupModelsWorkspaceOnly":
    "Nenhum modelo reserva pode assumir: no Windows e no Linux, os modelos reserva deste agente não funcionam com Espaço de trabalho. Mude Permissões para Acesso completo nas configurações do agente, adicione um modelo reserva do Claude ou do ChatGPT, ou espere o limite ser renovado.",
  "error.agent.taskLimitLocalOnly": "O limite de tarefas só pode ser definido no computador que executa o agente.",
  "error.agent.localScriptsOff": "Este agente não permite scripts locais.",
  "error.agent.localScriptsRateLimited":
    "Scripts locais enviaram {limit} mensagens ou pedidos de rotina a este agente na última hora. Tente de novo mais tarde.",
  "error.agent.automationOff": "Este agente não permite que scripts locais executem suas rotinas.",
  "error.agent.automationPayloadTooLong": "O payload tem mais de {limit} caracteres.",
  "error.agent.automationRateLimited":
    "Scripts locais executaram as rotinas deste agente {limit} vezes na última hora. Tente de novo mais tarde.",
  "error.agent.workspaceOnlyMacOnly":
    "Para este provedor, o acesso Somente o espaço de trabalho existe apenas no macOS. Escolha Acesso completo nas configurações do agente.",
  "error.agent.lowMemory":
    "Este servidor está com pouca memória. Sua mensagem aguarda na fila e começa quando houver memória livre. Um plano maior oferece mais memória ao servidor.",
  "error.agent.lowMemoryServer":
    "Este servidor está com pouca memória. Sua mensagem aguarda na fila e começa quando houver memória livre.",
  "error.agent.workspaceOnlyToolMissing":
    "O acesso Somente o espaço de trabalho exige {tool}, que o OpenBot não encontrou. Instale a ferramenta ou escolha Acesso completo nas configurações do agente.",
  "error.agent.codexSandboxUnavailable":
    "O acesso Somente o espaço de trabalho precisa do sandbox do Codex, que o Codex não consegue iniciar neste computador, então os comandos do agente falham. Escolha Perguntar antes ou Acesso completo nas configurações do agente.",
  "error.agent.codexSandboxLinkRefused":
    "«Espaço de trabalho» não pode usar uma pasta deste agente, porque o caminho passa por um link que um agente com «Espaço de trabalho» pode alterar. Remova esse link ou escolha «Perguntar antes» ou «Acesso completo» nas configurações do agente.",
  "error.agent.claudeSandboxUnavailable":
    "O acesso Somente o espaço de trabalho precisa do sandbox do Claude, que o Claude não consegue iniciar neste computador: {reason}. Escolha Acesso completo ou outro provedor nas configurações do agente.",
  "error.agent.claudeNoSandbox":
    "O Claude não consegue usar um sandbox neste computador, por isso o acesso Somente o espaço de trabalho não funciona com ele. Escolha Acesso completo ou outro provedor nas configurações do agente.",
  "error.agent.claudeSandboxBlocked":
    "O acesso Somente o espaço de trabalho precisa do sandbox do Claude, que o Claude não consegue iniciar neste computador, então os comandos do agente falham. Escolha Acesso completo ou outro provedor nas configurações do agente.",
  "error.agent.screenCaptureOff":
    "A captura de tela está desativada para este agente. O usuário pode ativar o Uso do computador nas configurações do agente.",
  "error.agent.screenCaptureUnavailable": "A captura de tela não está disponível neste computador.",
  "error.agent.screenCaptureShared":
    "A captura de tela não funciona em uma conversa do Slack, Discord ou Telegram, porque outras pessoas recebem os arquivos dela.",
  "error.agent.screenCaptureDeclined": "O usuário não permitiu esta captura de tela. Nada foi capturado.",
  "error.agent.creditMediaDeclined": "O usuário não permitiu esta geração. Nenhum crédito foi gasto.",
  "error.agent.creditMediaNotSaved": "O arquivo foi criado, mas o OpenBot não conseguiu salvá-lo no chat.",
  "error.agent.mcpToolDeclined":
    "O usuário não permitiu esta chamada da ferramenta MCP. A ferramenta não foi executada.",
  "error.agent.screenCaptureWindowMissing":
    "Essa janela não está aberta agora. Chame list_capture_sources para obter os ids atuais das janelas.",
  "error.agent.screenCaptureDisplayMissing":
    "Esse monitor não está conectado agora. Chame list_capture_sources para obter os ids atuais dos monitores.",
  "error.agent.screenCaptureRegionOutside":
    "A região não está dentro de um único monitor. Use pontos da área de trabalho dentro dos limites de um monitor de list_capture_sources.",
  "error.agent.screenCapturePermissionMissing":
    "O OpenBot não tem a permissão de Gravação de Tela. Peça ao usuário para abrir Ajustes do Sistema > Privacidade e Segurança > Gravação de Tela e Áudio do Sistema, ativar o OpenBot e depois sair e abrir o OpenBot de novo.",
  "error.agent.screenCaptureListPermission":
    "O OpenBot ainda não tem a permissão de Gravação de Tela, então não pode listar as janelas. Para capturar uma tela, chame capture_screen com target screen. O usuário aprova a captura primeiro, e depois o macOS pode pedir a permissão a ele.",
  "error.agent.screenCaptureEmptyWindows":
    "O Windows retornou uma imagem vazia. Peça ao usuário para desbloquear o computador e fechar o conteúdo protegido. Uma política da organização também pode impedir a captura de tela.",
  "error.agent.screenCaptureFailed": "A captura de tela falhou. Tente de novo.",
  "error.agent.terminalNoAgent": "A pasta deste agente não está neste computador.",
  "error.agent.terminalFailed": "Não foi possível iniciar o terminal.",
  "error.agent.retryUnavailable": "Não é possível repetir este turno agora.",
  "error.agent.retryModelUnavailable": "Este modelo não está disponível para este agente agora.",
  "error.agent.memorySourceAccount": "Primeiro entre no app de memória para este agente.",
} as const satisfies PartialTranslation<typeof source>;
