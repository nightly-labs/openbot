import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/remote";

export const messages = {
  "error.remote.desktopSetupClientUpdate": "Atualize o cliente para usar a configuração de área de trabalho remota.",
  "error.remote.desktopSetupUnavailable": "Não há configuração de área de trabalho remota disponível.",
  "error.remote.desktopTestUnavailable": "O teste da área de trabalho remota está indisponível.",
  "error.remote.controlUnavailable": "Não há controle remoto disponível.",
  "error.remote.controlSessionNotFound": "Não encontramos a sessão de controle remoto.",
  "error.remote.controlNotAllowed": "O proprietário deste computador não permite que sua função o controle.",
  "error.remote.controlDeclined": "A pessoa neste computador não permitiu o controle remoto.",
  "error.remote.testRuntimeUpdate": "Atualize o runtime da área de trabalho remota do macOS para executar este teste.",
  "error.remote.testOtherSessions": "Encerre as outras sessões da área de trabalho remota antes de iniciar um teste.",
  "error.remote.testPermissions": "Verifique as permissões e a sessão gráfica no anfitrião antes de iniciar o teste.",
  "error.remote.controlSessionEnded": "A sessão de controle remoto foi encerrada.",
  "error.remote.testPanelFailed": "O anfitrião não conseguiu abrir o painel de teste.",
  "error.remote.sessionCapacity": "O anfitrião já tem quatro sessões ativas.",
  "error.remote.linuxNeedsX11":
    "A área de trabalho remota no Linux precisa de uma sessão X11. O Wayland não é compatível.",
  "error.remote.macosUpdateRequired":
    "A área de trabalho remota precisa do macOS {version} ou posterior no host. Atualize o macOS no host e tente novamente.",
  "error.remote.runtimeMissing":
    "O ambiente de execução do Sunshine e do Moonlight Web está ausente ou não é compatível com este computador anfitrião. Instale a versão completa do OpenBot em um Mac, em um computador anfitrião Windows x64 ou Linux x64 e reinicie o OpenBot.",
  "error.remote.testActive": "Há um teste da área de trabalho remota ativo. Tente de novo quando ele terminar.",
  "error.remote.screenRecordingDenied":
    "O computador anfitrião não permitiu que o OpenBot grave a tela dele. Conceda a gravação de tela no computador anfitrião e tente novamente.",
  "error.remote.windowsSessionDisconnected":
    "A sessão do Windows no computador anfitrião está desconectada, então não há tela para compartilhar. Entre no Windows na tela do computador anfitrião e tente novamente.",
  "error.remote.windowsNoActiveDisplay":
    "O computador anfitrião não tem nenhuma tela ligada, então não há imagem para compartilhar. Ligue ou conecte um monitor ou uma TV no computador anfitrião e tente novamente.",
  "error.remote.windowsCaptureDenied":
    "O Windows no computador anfitrião não permite que o OpenBot grave a tela. Desbloqueie o Windows na tela do computador anfitrião, feche qualquer aviso de administrador e tente novamente. Se o problema continuar, reinicie o computador anfitrião.",
  "error.remote.macScreenLocked":
    "O Mac está bloqueado, então não pode compartilhar a tela. Desbloqueie o Mac na tela dele e tente novamente.",
  "error.remote.streamTooSlowLowerQuality":
    "A conexão com o computador anfitrião está lenta demais para a imagem. Tente novamente: a próxima conexão usará uma qualidade mais baixa.",
  "error.remote.streamTooSlow":
    "A conexão com o computador anfitrião está lenta demais para a imagem. Use uma rede mais rápida e tente novamente.",
  "error.remote.noPictureSwitchEncoder":
    "O computador anfitrião não enviou nenhuma imagem. Tente novamente: a próxima conexão usa uma configuração de vídeo que funciona em mais computadores.",
  "error.remote.teamSessionExpired": "A sessão da equipe venceu.",
  "error.remote.finishTestBeforeSwitch": "Conclua o teste da área de trabalho remota antes de trocar de tela.",
  "error.remote.displayNotFound": "Não encontramos a tela remota.",
  "error.remote.displaySwitchInProgress": "Há uma troca de tela em curso.",
  "error.remote.localTestListenerUnavailable": "O listener do teste local está indisponível.",
  "error.remote.localTestNotFound": "Não encontramos a sessão de teste local.",
  "error.remote.runtimeUnavailable": "O runtime da área de trabalho remota está indisponível.",
  "error.remote.sunshineStartFailed":
    "O Sunshine não iniciou no computador anfitrião. Verifique os logs da área de trabalho remota no computador anfitrião e tente novamente.",
  "error.remote.moonlightStartFailed":
    "O Moonlight Web não iniciou no computador anfitrião. Verifique os logs da área de trabalho remota no computador anfitrião e tente novamente.",
  "error.remote.pairingFailed":
    "O Moonlight não conseguiu parear com o Sunshine no computador anfitrião. Tente novamente. Se o problema continuar, reinicie o OpenBot no computador anfitrião.",
  "error.remote.runtimeStartFailed":
    "O ambiente de execução da área de trabalho remota não iniciou no computador anfitrião. Verifique os logs da área de trabalho remota no computador anfitrião e tente novamente.",
  "error.remote.hostUnreachable": "O computador anfitrião não está acessível.",
  "error.remote.signInToHostAgain": "Entre neste computador anfitrião de novo.",
  "error.remote.invalidData": "O anfitrião retornou dados inválidos.",
  "error.remote.unsafeData": "O computador anfitrião retornou dados que este app não conseguiu usar com segurança.",
  "error.remote.requestFailedStatus": "Falha na solicitação ao servidor remoto ({status}).",
  "error.remote.appUpdateRequired": "Atualize este app OpenBot antes de se conectar ao computador anfitrião.",
  "error.remote.identityNotVerified": "Falha ao verificar a identidade do servidor.",
  "error.remote.webRtcUnavailable": "Não há transporte WebRTC disponível.",
  "error.remote.invalidCompatibility": "O anfitrião retornou informações de compatibilidade inválidas.",
  "error.remote.serverListUnreadable":
    "A lista de servidores remotos não está em um formato que esta versão consiga ler.",
  "error.remote.serverNotFound": "Não encontramos o servidor remoto.",
  "error.remote.binaryEvent": "O anfitrião enviou um evento binário.",
  "error.remote.eventTooLarge": "O evento do computador anfitrião era grande demais.",
  "error.remote.invalidKnownEvent": "O anfitrião retornou um evento conhecido inválido.",
  "error.remote.invalidJson": "O anfitrião retornou JSON inválido.",
  "error.remote.eventsUnavailable": "Não há eventos remotos disponíveis.",
  "error.remote.signInAgain": "Entre de novo.",
  "error.remote.emailDeliveryUnavailable": "O envio de e-mail está indisponível.",
  "error.remote.inviteHostMismatch": "O computador anfitrião do convite não corresponde ao token dele.",
  "error.remote.inviteIdentityMismatch":
    "A identidade do computador anfitrião do convite não corresponde ao token dele.",
  "error.remote.inviteAcceptedOtherHost": "O serviço de conta aceitou outro computador anfitrião.",
  "error.remote.inviteIdentityChanged":
    "A identidade do computador anfitrião do convite mudou enquanto ele era aceito.",
  "error.remote.localServerRemove": "Não é possível remover o servidor local.",
  "error.remote.desktopSetupHostUpdate":
    "Atualize o OpenBot no anfitrião para verificar a configuração da área de trabalho remota.",
  "error.remote.desktopTestHostUpdate":
    "Atualize o OpenBot no anfitrião para testar a configuração da área de trabalho remota.",
  "error.remote.viewerProxyUnavailable": "Não há proxy local do visualizador remoto disponível.",
  "error.remote.viewerTransportInvalid": "O transporte do visualizador remoto não é válido.",
  "error.remote.viewerProxyNoPort": "O proxy local do visualizador remoto ficou sem porta.",
  "error.remote.inviteNeedsConnection":
    "O computador anfitrião precisa se conectar uma vez antes de poder criar convites.",
  "error.remote.permanentInviteUnsupported":
    "Esta conexão com o servidor não oferece suporte a links de convite permanentes.",
  "error.remote.bridgeStartFailed": "A ponte Team WebRTC não conseguiu iniciar.",
  "error.remote.bridgeStopped": "A ponte WebRTC da equipe parou.",
  "error.remote.bridgeDidNotStart": "A ponte WebRTC da equipe não iniciou.",
  "error.remote.bridgeNotReady": "A ponte WebRTC da equipe não está pronta.",
  "error.remote.bridgeCommandTimeout": "O comando {command} do Team WebRTC excedeu o tempo limite.",
  "error.remote.bridgeCommandFailed": "O comando WebRTC da equipe falhou.",
  "error.remote.webRtcFailed": "Falha no WebRTC.",
  "error.remote.ownerCannotLeave": "O proprietário não pode sair deste anfitrião.",
  "error.remote.ownerOnlyRemove": "Somente o proprietário pode remover este servidor.",
  "error.remote.requestTimeout": "A solicitação remota excedeu o tempo limite.",
  "error.remote.requestFailed": "Falha na solicitação remota.",
  "error.remote.hostKeyMissing":
    "O OpenBot não pode verificar este servidor porque a chave de segurança dele está ausente ou mudou. Peça ao proprietário do servidor para verificá-lo.",
  "error.remote.connectionNotStarted":
    "O OpenBot não conseguiu iniciar a conexão com este servidor. Se isso continuar, feche o OpenBot e abra-o novamente.",
  "error.remote.connectionServiceUnreachable":
    "Este computador não consegue acessar o serviço de conexão do OpenBot. Verifique a conexão com a internet. O OpenBot se reconecta automaticamente.",
  "error.remote.deviceConnectionServiceUnreachable":
    "Este dispositivo não consegue acessar o serviço de conexão do OpenBot. Verifique a conexão com a internet e a VPN. O OpenBot se reconecta automaticamente.",
  "error.remote.serverAnswerTimeout": "O servidor não respondeu a tempo. O OpenBot se reconecta automaticamente.",
  "error.remote.signInConnectionClosed":
    "A conexão com o servidor foi fechada durante o início da sessão. Se isso continuar, verifique se a data e a hora estão corretas no servidor e neste dispositivo.",
  "error.remote.connectionCancelled": "Conexão remota cancelada.",
  "error.remote.hostDisconnected":
    "A conexão com o servidor foi perdida. Verifique se a ação foi concluída e tente novamente.",
  "error.remote.eventGap": "A sequência de eventos do computador anfitrião tem uma lacuna.",
  "error.remote.malformedKnownEvent": "O anfitrião retornou um evento conhecido malformado.",
  "error.remote.fileTransportIsStopped": "O transporte de arquivos do WebRTC está parado.",
  "error.remote.fileTooLarge": "O arquivo é maior que 100 MB.",
  "error.remote.fileSetTooLarge": "O conjunto de arquivos ativo é maior que 250 MB.",
  "error.remote.fileSetBusy":
    "Muitos arquivos grandes estão sendo transferidos ao mesmo tempo. Aguarde a conclusão e tente novamente.",
  "error.remote.fileTransferTimeout": "A transferência de arquivo por WebRTC excedeu o tempo limite.",
  "error.remote.fileTransferFailed": "A transferência de arquivo por WebRTC falhou.",
  "error.remote.fileResumeFailed": "A transferência de arquivo por WebRTC não conseguiu ser retomada antes do prazo.",
  "error.remote.fileTransportStopped": "O transporte de arquivos do WebRTC foi interrompido.",
  "error.remote.downloadStopped": "O download foi interrompido.",
  "error.remote.fileResumeExpired": "O prazo para retomar a transferência de arquivo por WebRTC expirou.",
  "error.remote.hostRequestFailed": "O anfitrião não conseguiu concluir a solicitação.",
  "error.remote.responseTooLarge":
    "A resposta do computador anfitrião é grande demais para ser enviada a este dispositivo.",
  "error.remote.sessionNotReady": "A sessão remota ainda não está pronta.",
  "error.remote.peerDisconnected": "O ponto WebRTC foi desconectado.",
  "error.remote.tooManyStreams": "Há streams do computador anfitrião demais abertos.",
  "error.remote.streamSocketFailed": "O socket de stream do computador anfitrião falhou.",
  "error.remote.signalRecoveryFailed": "A recuperação do Signal remoto falhou.",
  "error.remote.signalTimeout": "A conexão com o Signal remoto excedeu o tempo limite.",
  "error.remote.serverConnectionReplaced": "A conexão com o servidor foi trocada.",
  "error.remote.selectedServerOffline": "O servidor selecionado está offline.",
  "error.remote.hostConnectionOffline": "A conexão com o computador anfitrião está offline.",
  "error.remote.appInBackground": "O app está em segundo plano.",
  "error.remote.desktopRestoreNeeded": "A conexão com o computador desktop precisa ser restaurada.",
  "error.remote.desktopOffline": "O computador ficou offline.",
  "error.remote.operationFailed": "Falha na operação remota.",
  "error.remote.connectionReplaced": "A conexão foi trocada.",
  "error.remote.desktopDidNotConnect": "O computador desktop não se conectou.",
  "error.remote.connectionDropped": "O servidor não tem mais esta conexão. Conectando novamente.",
  "error.remote.dataBeforeAuth": "O anfitrião enviou dados antes da autenticação.",
  "error.remote.eventStreamGap": "O fluxo de eventos do computador anfitrião tem uma lacuna.",
  "error.remote.malformedEvent": "O anfitrião retornou um evento malformado.",
  "error.remote.desktopIdentityNotVerified": "Não foi possível verificar a identidade do computador desktop.",
  "error.remote.attachmentConnectionChanged": "A conexão do anexo foi alterada.",
  "error.remote.desktopRequestTimeout": "A solicitação ao computador desktop excedeu o tempo limite.",
  "error.remote.requestNotSent": "Falha ao enviar a solicitação.",
  "error.remote.channelNotOpen": "O canal WebRTC está fechado.",
  "error.remote.channelBackpressure": "O canal WebRTC permaneceu sob contrapressão.",
  "error.remote.signalOffline": "O Signal está offline.",
  "error.remote.webRtcConnectionFailed": "Falha na conexão WebRTC.",
  "error.remote.serverDisconnected": "O servidor foi desconectado.",
  "error.remote.preferencesUnreadable": "Não foi possível ler as preferências de chat salvas.",
  "error.remote.accountAuthRequired": "A autenticação da conta é obrigatória.",
  "error.remote.pairedIdentityChanged":
    "A identidade do computador desktop pareado está ausente ou mudou. Escaneie um novo código nesse computador.",
  "error.remote.permanentInviteNoEmail": "Não é possível enviar convites permanentes por e-mail.",
  "error.remote.selfHostedInviteNoEmail":
    "Um convite de um serviço de conta auto-hospedado não pode ser enviado por e-mail. Copie o link.",
  "error.remote.inviteOtherService": "Este convite é de outro serviço do OpenBot.",
  "error.remote.inviteFingerprintMismatch":
    "A identidade do computador anfitrião do convite não corresponde à impressão digital dele.",
  "error.remote.inviteHostKeyMissing": "A chave do anfitrião do convite está ausente.",
  "error.remote.inviteKeyConflict": "O convite entra em conflito com a chave de anfitrião confiável.",
  "error.remote.serviceRequestFailed": "Falha na solicitação ao serviço do OpenBot.",
  "error.remote.downloadTimeout": "O download do anexo excedeu o tempo limite. Tente novamente.",
  "error.remote.attachmentConnectionClosed": "A conexão do anexo foi encerrada.",
  "error.remote.tooManyDownloads": "Downloads de anexos demais.",
  "error.remote.downloadIncompleteRetry": "O download do anexo está incompleto. Tente de novo.",
  "error.remote.downloadIncomplete": "O download do anexo ficou incompleto.",
  "error.remote.downloadDamaged": "O download do anexo está corrompido. Tente de novo.",
  "error.remote.browserViewChanged": "A visualização do navegador foi alterada.",
  "error.remote.browserViewNotConnected": "A visualização do navegador está desconectada.",
  "error.remote.uploadCancelled": "O upload do anexo foi cancelado.",
  "error.remote.attachmentRejected": "O anfitrião rejeitou o anexo.",
  "error.remote.attachmentTooLarge": "Os anexos devem ter 10 MB ou menos.",
  "error.remote.attachmentBusy": "Espere o anexo atual terminar.",
  "error.remote.attachmentChanged": "O arquivo mudou ou não está disponível. Selecione-o novamente.",
  "error.remote.uploadTimeout": "O envio do anexo excedeu o tempo limite.",
  "error.remote.hostSessionActive": "O anfitrião já tem uma sessão remota ativa.",
  "error.remote.tooManyConnections": "Conexões remotas ativas demais.",
  "error.remote.serverRequestFailed": "Falha na solicitação ao servidor.",
  "error.remote.sessionNotActive": "A sessão remota está inativa.",
  "error.remote.accountSessionEnded": "A sessão da conta foi encerrada.",
  "error.remote.hostOffline": "O computador anfitrião está offline.",
  "error.remote.sessionEnded": "A sessão remota foi encerrada.",
  "error.remote.ticketInvalidOrExpired": "O ticket remoto é inválido ou expirou.",
  "error.remote.signalInvalidMessage": "O Signal devolveu uma mensagem inválida.",
  "error.remote.sessionInvalid": "A sessão remota não é válida.",
  "error.remote.ticketInvalid": "O ticket de conexão é inválido.",
  "error.remote.mobileUpdateRequired": "Atualize o OpenBot Mobile ou o app para computador antes de se conectar.",
  "error.remote.connectionStepFailed": "Não foi possível concluir esta etapa da conexão.",
  "error.remote.signalNotConnected": "O Signal está desconectado.",
  "error.remote.signalFrameUnreadable": "O Signal enviou um frame que este par não consegue ler.",
  "error.remote.webRtcCommandFailed": "Falha no comando WebRTC.",
  "error.remote.dataChannelFailed": "Falha no canal {kind}.",
  "error.remote.hostBusy": "O computador anfitrião está ocupado com outra conexão. Tente novamente em instantes.",
  "error.remote.signalPermissionDenied":
    "Sua conta não tem acesso a este computador anfitrião. Peça acesso ao proprietário.",
  "error.remote.signalRateLimited": "Muitas tentativas de conexão. O OpenBot tenta novamente em {seconds} segundos.",
  "error.remote.signalProtocolError":
    "O Signal e este aplicativo usam protocolos de conexão incompatíveis. Atualize o OpenBot e tente novamente.",
  "error.remote.signalRefused": "O Signal recusou a conexão.",
  "error.remote.signalClosed": "A conexão com o Signal foi fechada antes de o computador anfitrião responder.",
  "error.remote.relayUnavailable":
    "O Signal não enviou servidores de retransmissão para esta conexão. Tente novamente mais tarde.",
  "error.remote.iceFailed":
    "Não foi possível estabelecer uma conexão direta com o computador anfitrião. Um firewall, VPN ou proxy pode bloqueá-la.",
  "error.remote.hostPrivateNetwork":
    "O computador anfitrião ofereceu só endereços da rede privada (Tailscale ou o mesmo Wi-Fi), e este dispositivo não consegue alcançá-los. Conecte este dispositivo a essa rede. Se o anfitrião usa Rede privada, defina no anfitrião Mobile Connect > Como os dispositivos se conectam como Pelo OpenBot.",
  "error.remote.iceDisconnected": "A conexão direta com o computador anfitrião foi perdida.",
  "error.remote.webrtcBlocked":
    "Este dispositivo bloqueia a conexão de que o OpenBot precisa. Se o Modo de Isolamento estiver ativado, desative-o para o OpenBot em Ajustes > Privacidade e Segurança > Modo de Isolamento.",
  "error.remote.directoryUnreachable": "O OpenBot não conseguiu acessar o serviço do OpenBot. Verifique sua conexão.",
  "error.remote.directoryTimeout": "O serviço do OpenBot não respondeu a tempo. Tente novamente.",
  "error.remote.inviteAlreadyUsed": "Este convite já foi usado. Peça um novo convite.",
  "error.remote.inviteNotFound": "Este convite não existe ou expirou. Peça um novo convite.",
  "error.remote.licenseUsersFull":
    "A licença do proprietário do servidor não tem usuários livres. Peça ao proprietário para adicionar um usuário à licença.",
  "error.remote.memberLimitReached":
    "Este computador anfitrião atingiu o limite de membros. Peça ao proprietário para liberar espaço.",
  "error.remote.hostNotRegistered": "Este computador anfitrião não está mais registrado no serviço do OpenBot.",
  "error.remote.membershipEnded":
    "Você não é mais membro deste computador anfitrião. Peça um novo convite ao proprietário.",
  "error.remote.membershipChanged":
    "Outra pessoa alterou este membro ao mesmo tempo. Carregue os membros novamente e tente de novo.",
  "error.remote.accountSessionInactive": "Seu login não está mais ativo. Entre novamente.",
  "error.remote.hostOtherAccount": "Este computador anfitrião pertence a outra conta.",
  "error.remote.remoteNotConfigured": "As conexões remotas não estão configuradas neste serviço do OpenBot.",
  "error.remote.hostRefused": "O computador anfitrião recusou a solicitação ({status}).",
  "error.remote.formUnavailable": "Este formulário não está mais disponível.",
  "error.remote.hostedServerRemoval": "Use a seção Cobrança para excluir um servidor hospedado.",
  "error.remote.hostRemoved": "O proprietário removeu este servidor da conta.",
  "error.remote.ownerTransferSelf": "Você já é o proprietário deste servidor. Digite o e-mail do novo proprietário.",
  "error.remote.ownerTransferHosted": "Um servidor hospedado pela OpenBot não pode mudar de proprietário.",
  "error.remote.ownerTransferInvalid":
    "Esta transferência de propriedade não está mais disponível. Peça ao proprietário para enviá-la de novo.",
  "error.remote.channelsUnsupported": "Atualize este servidor no computador para usar canais.",
  "error.remote.channelDeleteUnsupported": "Atualize este servidor no computador para excluir canais.",
  "error.remote.historyRefreshFailed": "A mensagem foi enviada, mas não foi possível atualizar o histórico do chat.",
  "error.remote.taskHistoryRefreshFailed": "A tarefa foi alterada, mas não foi possível atualizar o histórico do chat.",
  "error.remote.serverNotLoaded": "O OpenBot não conseguiu carregar o servidor. Tente novamente.",
  "error.remote.localServerNotStarted":
    "O servidor neste computador não iniciou. Tente novamente. Se ele não iniciar, reinicie o OpenBot neste computador.",
  "error.remote.restoreConflict":
    "Alguns arquivos do servidor estão ausentes ou foram alterados. O OpenBot não pode restaurar o servidor com segurança.",
  "error.remote.localServerShared":
    "Outra conta usa este espaço de trabalho local. O OpenBot não pode excluí-lo por esta conta.",
  "error.remote.localServerCleanupPending":
    "O OpenBot não conseguiu mover todos os arquivos do servidor. Ele tentará de novo na próxima inicialização.",
  "error.remote.localServerBusy":
    "Aguarde a conclusão das tarefas dos agentes, dos fluxos de trabalho e das transferências de arquivos neste computador. Depois tente novamente.",
  "error.remote.localServerAccountRemovalFailed":
    "O servidor foi excluído no computador dele, mas a conta ainda o mostra. Exclua de novo para removê-lo da conta.",
} as const satisfies PartialTranslation<typeof source>;
