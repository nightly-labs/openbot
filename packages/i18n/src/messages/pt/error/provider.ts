import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/provider";

export const messages = {
  "error.provider.mcpConfig":
    "O OpenBot não conseguiu registrar os servidores MCP na configuração do Codex. Verifique se seu config.toml do Codex é válido e gravável, depois reinicie o OpenBot.",
  "error.provider.computerUseConfig":
    "O OpenBot não conseguiu registrar o Uso do computador na configuração do Codex. Verifique se seu config.toml do Codex é válido e gravável, depois reinicie o OpenBot. Você pode desativar o Uso do computador nas configurações do agente para continuar sem ele.",
  "error.provider.codexUnresponsive": "O Codex parou de responder, então o OpenBot encerrou o processo dele.",
  "error.provider.acpUnresponsive": "O {provider} não respondeu a tempo, então o OpenBot encerrou o processo dele.",
  "error.provider.acpSignInLost":
    "O {provider} perdeu o login, então o OpenBot encerrou o processo dele. Envie sua mensagem de novo.",
  "error.provider.acpRefusedUntilRestart":
    "O {provider} recusou uma mensagem, então o OpenBot encerrou o processo dele. Envie sua mensagem de novo.",
  "error.provider.acpServerLost": "O {provider} perdeu a conexão. Envie sua mensagem de novo.",
  "error.provider.acpServerLostEnded": "O {provider} perdeu a conexão, então o OpenBot encerrou o processo dele.",
  "error.provider.acpSettingsTimedOut": "O {provider} não respondeu a tempo. Tente novamente em instantes.",
  "error.provider.acpPlanUsedUp":
    "O {provider} informa que seu plano se esgotou. Escolha outro modelo ou faça upgrade do seu plano do {provider}.",
  "error.provider.acpMcpNotLoaded":
    "O {provider} não carregou as ferramentas do OpenBot, então este agente não pode usá-las nem falar com os colegas. Uma política de equipe do {provider} pode bloquear servidores MCP locais. Peça ao administrador da sua equipe para permiti-los e tente de novo.",
  "error.provider.acpToolsNotLoaded":
    "O {provider} executou esta mensagem sem as ferramentas do OpenBot, então o agente não pôde falar com os colegas, usar o navegador nem anexar arquivos. Tente de novo.",
  "error.provider.acpOwnMcpServerFailed":
    "O {provider} não conseguiu iniciar o servidor MCP {name}, então a resposta parou. Este servidor está nas suas próprias configurações do {provider}, não no OpenBot. Remova ou repare o servidor lá e depois inicie um novo chat.",
  "error.provider.endpointsReadOnly":
    "Os endpoints salvos foram gravados por uma versão mais recente do OpenBot, ou o arquivo não pode ser lido. Atualize o OpenBot para alterá-los.",
  "error.provider.endpointNoSecureStorage":
    "Este computador não tem armazenamento seguro, por isso não é possível salvar uma chave de API ou um cabeçalho. Remova esses dados ou use um endpoint que não exija credenciais.",
  "error.provider.endpointDuplicate":
    "Já existe um endpoint salvo com este ID de provedor. Remova-o primeiro ou use outro ID.",
  "error.provider.endpointNotSaved": "Este endpoint não está salvo. Atualize a lista e tente novamente.",
  "error.provider.endpointKeyForNewAddress":
    "O endereço aponta para outro servidor ou outra porta. Digite a chave de API e os cabeçalhos novamente para evitar que os dados salvos sejam enviados a ele.",
  "error.provider.endpointSecretUnreadable":
    "Este computador não consegue ler a chave de API e os cabeçalhos salvos. Digite a chave de API e os cabeçalhos novamente para que nenhum deles seja perdido.",
  "error.provider.discoveryTimeout": "{host} não respondeu a tempo.",
  "error.provider.discoveryUnreachable": "O OpenBot não conseguiu se conectar a {host}.",
  "error.provider.discoveryRedirect": "{host} enviou um redirecionamento. Digite o endereço final do servidor.",
  "error.provider.discoveryRefused": "{host} recusou a solicitação. Verifique a chave de API e os cabeçalhos.",
  "error.provider.discoveryHttp": "{host} respondeu com HTTP {status}.",
  "error.provider.discoveryTooLarge": "A lista de modelos de {host} é muito grande.",
  "error.provider.discoveryInvalid": "{host} não enviou uma lista de modelos compatível com OpenAI.",
  "error.provider.detectionSettingsReadOnly":
    "As configurações de detecção foram gravadas por uma versão mais recente do OpenBot, ou o arquivo não pode ser lido. Atualize o OpenBot para alterá-las.",
  "error.provider.detectionEntryInvalid":
    "Um endereço deve ser uma URL http:// ou https:// sem senha, e uma pasta deve ser um caminho absoluto.",
  "error.provider.detectionEntriesTooMany": "Há endereços ou pastas demais.",
  "error.provider.credentialFileUnreadable": "O arquivo de credenciais do provedor não pode ser lido.",
  "error.provider.credentialFileTooLarge": "O arquivo de credenciais do provedor é muito grande.",
  "error.provider.environmentNameInvalid":
    "{name} não é um nome de variável válido. Use letras, dígitos e _, sem começar com um dígito.",
  "error.provider.environmentNameReserved": "O OpenBot define {name} para este provedor. Remova esta variável.",
  "error.provider.environmentNameDuplicate": "{name} aparece mais de uma vez na lista.",
  "error.provider.environmentValueTooLong": "O valor de {name} é longo demais.",
  "error.provider.environmentTooMany": "Um provedor pode ter no máximo {limit} variáveis.",
  "error.provider.environmentSecretsTooLarge":
    "Os valores sensíveis são longos demais juntos. Salve valores mais curtos ou menos valores.",
  "error.provider.archiveSpecialFile":
    "O arquivo compactado do ambiente de execução contém um link ou arquivo especial.",
  "error.provider.archiveUnsafePath": "O arquivo compactado do ambiente de execução contém um caminho inseguro.",
  "error.provider.runtimeSpecialFile": "O ambiente de execução contém um link ou arquivo especial.",
  "error.provider.codexArchivePath": "O arquivo compactado do Codex tem um caminho inesperado.",
  "error.provider.codexVersionUnexpected": "Versão inesperada do ambiente de execução do Codex.",
  "error.provider.claudeArchivePath": "O arquivo compactado do Claude tem um caminho inesperado.",
  "error.provider.claudePackageMismatch": "O pacote do Claude não corresponde ao catálogo de ambientes de execução.",
  "error.provider.claudeChecksum": "A soma de verificação do ambiente de execução do Claude não corresponde.",
  "error.provider.claudeLicenseChecksum": "A soma de verificação da licença do Claude não corresponde.",
  "error.provider.opencodeArchivePath": "O arquivo compactado do OpenCode tem um caminho inesperado.",
  "error.provider.opencodePackageMismatch":
    "O pacote do OpenCode não corresponde ao catálogo de ambientes de execução.",
  "error.provider.opencodeChecksum": "A soma de verificação do ambiente de execução do OpenCode não corresponde.",
  "error.provider.opencodeLicenseChecksum": "A soma de verificação da licença do OpenCode não corresponde.",
  "error.provider.grokChecksum": "A soma de verificação do ambiente de execução do Grok não corresponde.",
  "error.provider.grokLicenseChecksum": "A soma de verificação da licença do Grok não corresponde.",
  "error.provider.grokNoticesChecksum": "A soma de verificação dos avisos do Grok não corresponde.",
  "error.provider.bunArchivePath": "O arquivo compactado do Bun tem um caminho inesperado.",
  "error.provider.bunPackageMismatch": "O pacote do Bun não corresponde ao catálogo de ambientes de execução.",
  "error.provider.bunChecksum": "A soma de verificação do ambiente de execução do Bun não corresponde.",
  "error.provider.bunLicenseChecksum": "A soma de verificação da licença do Bun não corresponde.",
  "error.provider.bunxDamaged": "O executor do gerenciador de pacotes do Bun está ausente ou danificado.",
  "error.provider.releaseSourcesUnreachable":
    "O OpenBot não conseguiu acessar as fontes de versões dos provedores. Verifique a conexão e tente novamente.",
  "error.provider.runtimesUnsupported":
    "Os ambientes de execução dos provedores não estão disponíveis nesta plataforma.",
  "error.provider.closing": "O OpenBot está fechando.",
  "error.provider.removeWhileOn": "Desative o provedor antes de remover o download dele.",
  "error.provider.removeWhileDownloading": "Aguarde o fim do download e depois remova.",
  "error.provider.removeIncomplete": "Um programa usa arquivos desta CLI. Feche-o e tente de novo.",
  "error.provider.removeDownloadsFailed": "Não foi possível remover os downloads da CLI de {providers}.",
  "error.provider.cliOverride": "Remova a substituição explícita do caminho da CLI antes de atualizar pelo OpenBot.",
  "error.provider.runtimeUpdateIncomplete": "A atualização do ambiente de execução não foi concluída.",
  "error.provider.downloadHttp": "O download do ambiente de execução falhou com HTTP {status}.",
  "error.provider.downloadNoData": "O download do ambiente de execução não retornou dados.",
  "error.provider.downloadStalled":
    "O download parou porque nenhum dado chegou durante um minuto. Verifique a conexão com a internet e tente novamente.",
  "error.provider.downloadUnreachable":
    "O OpenBot não conseguiu baixar um arquivo do ambiente de execução. Verifique a conexão com a internet e tente novamente.",
  "error.provider.downloadSize": "O download do ambiente de execução tem um tamanho inesperado.",
  "error.provider.downloadIntegrity": "O download do ambiente de execução falhou na verificação de integridade.",
  "error.provider.runtimeReplacing":
    "Não foi possível instalar o ambiente de execução porque outra instância está substituindo-o.",
  "error.provider.runtimeFilesInUse":
    "Não foi possível instalar o ambiente de execução porque outro programa está com os arquivos dele abertos. Feche esse programa e tente de novo.",
  "error.provider.runtimeInstallFailed":
    "O download terminou, mas o OpenBot não conseguiu instalar os arquivos. Um antivírus ou outro programa pode bloqueá-los. Tente novamente.",
  "error.provider.runtimeSetupFailed": "O OpenBot não conseguiu concluir a configuração. Tente novamente.",
  "error.provider.metadataHttp": "O download dos metadados do ambiente de execução falhou com HTTP {status}.",
  "error.provider.metadataIntegrity": "Os metadados do ambiente de execução falharam na verificação de integridade.",
  "error.provider.diskSpace": "Não há espaço livre em disco suficiente para este provedor.",
  "error.provider.unexpectedVersion": "O ambiente de execução do provedor retornou uma versão inesperada.",
  "error.provider.metadataNoData": "O download dos metadados do ambiente de execução não retornou dados.",
  "error.provider.metadataTooLarge": "Os metadados do ambiente de execução são muito grandes.",
  "error.provider.requestFailed": "O OpenBot não conseguiu baixar {url}. {reason}",
  "error.provider.installRecordMismatch": "O registro de instalação do ambiente de execução não corresponde.",
  "error.provider.runtimeChecksum": "A soma de verificação do ambiente de execução do provedor não corresponde.",
  "error.provider.codexReleaseShape": "A versão do Codex tem um formato inesperado.",
  "error.provider.codexReleaseNoDownload": "A versão do Codex não tem um download verificável para este computador.",
  "error.provider.claudeReleaseShape": "A versão do Claude tem um formato inesperado.",
  "error.provider.grokReleaseVersion": "A versão publicada do Grok tem um número de versão inesperado.",
  "error.provider.blockedListShape": "A lista de versões bloqueadas tem um formato inesperado.",
  "error.provider.releaseNoDownload": "A versão de {name} não tem um download verificável.",
  "error.provider.releaseSizeUnknown": "O download da versão não tem um tamanho conhecido.",
  "error.provider.releaseMetadataNotObject": "Os metadados da versão não são um objeto JSON.",
  "error.provider.releaseCheckHttp": "A verificação de versões falhou com HTTP {status}.",
  "error.provider.releaseMetadataTooLarge": "Os metadados da versão são muito grandes.",
  "error.provider.idInvalid": "Um ID de provedor deve conter letras minúsculas, dígitos, `-` ou `_`.",
  "error.provider.baseUrlInvalid": "A URL base não é uma URL.",
  "error.provider.baseUrlProtocol": "A URL base deve começar com http:// ou https://.",
  "error.provider.baseUrlCredentials":
    "A URL base não deve conter nome de usuário nem senha. Coloque a credencial em um cabeçalho.",
  "error.provider.modelsRequired": "É necessário informar pelo menos um modelo.",
  "error.provider.modelsTooMany": "Há modelos demais.",
  "error.provider.modelIdCharacter": "Um ID de modelo contém um caractere inválido.",
  "error.provider.modelIdDuplicate": "Dois modelos têm o mesmo ID.",
  "error.provider.contextWindowInvalid":
    "A janela de contexto de um modelo deve ser um número inteiro de tokens entre {min} e {max}.",
  "error.provider.maxOutputInvalid":
    "A saída máxima de um modelo deve ser um número inteiro de tokens entre {min} e {max}.",
  "error.provider.reasoningEffortsInvalid": "Os níveis de esforço de um modelo não são válidos.",
  "error.provider.inputsInvalid": "Os tipos de entrada de um modelo não são válidos.",
  "error.provider.headersTooMany": "Há cabeçalhos demais.",
  "error.provider.headerNameCharacter": "O nome de um cabeçalho contém um caractere não permitido pelo HTTP.",
  "error.provider.headerNameTooLong": "O nome de um cabeçalho é muito longo.",
  "error.provider.headerNameDuplicate": "Dois cabeçalhos têm o mesmo nome.",
  "error.provider.headerValueInvalid": "O valor de um cabeçalho está ausente ou é muito longo.",
  "error.provider.headerValueMissing": "Digite um valor para o cabeçalho {name}.",
  "error.provider.apiKeyTooLong": "A chave de API é muito longa.",
  "error.provider.localOnly": "Os provedores só podem ser alterados no computador que executa os agentes.",
  "error.provider.keyRequired": "É necessário informar uma chave de provedor.",
  "error.provider.keyTooLong": "A chave do provedor é muito longa.",
  "error.provider.keyInvalidCharacters":
    "A chave do provedor contém um espaço ou um caractere que uma chave não pode conter.",
  "error.provider.noModel": "O provedor selecionado não tem nenhum modelo disponível.",
  "error.provider.noModelNamed": "{provider} não tem nenhum modelo disponível.",
  "error.provider.acpModelsNotLoaded": "O {provider} não conseguiu carregar os modelos. Envie sua mensagem de novo.",
  "error.provider.acpNoModels":
    "A CLI ACP não anunciou nenhum modelo ACP. O OpenBot não vai escolher um modelo alternativo por suposição.",
  "error.provider.endpointRemoveBusy": "Aguarde o turno ativo e a fila terminarem antes de remover este endpoint.",
  "error.provider.codexOutdated": "A CLI do Codex {version} é muito antiga. O OpenBot exige 0.156.0 ou posterior.",
  "error.provider.codexNotStarted": "A CLI do Codex foi encontrada, mas não foi possível iniciá-la.",
  "error.provider.codexNotStartedHint":
    "A CLI do Codex foi encontrada, mas não foi possível iniciá-la. Execute `codex --version` em um novo terminal.",
  "error.provider.codexManagedNotStarted":
    "O ChatGPT foi baixado, mas não foi possível iniciá-lo. Baixe-o novamente no OpenBot.",
  "error.provider.codexMissing": "O ChatGPT não foi baixado. Baixe-o no OpenBot para continuar.",
  "error.provider.claudeOutdated": "O Claude Code {version} é muito antigo. O OpenBot exige 2.1.232 ou posterior.",
  "error.provider.claudeNotStarted": "A CLI do Claude foi encontrada, mas não foi possível iniciá-la.",
  "error.provider.claudeNotStartedHint":
    "A CLI do Claude foi encontrada, mas não foi possível iniciá-la. Execute `claude --version` em um novo terminal.",
  "error.provider.claudeManagedNotStarted":
    "O Claude foi baixado, mas não foi possível iniciá-lo. Baixe-o novamente no OpenBot.",
  "error.provider.claudeMissing": "O Claude não foi baixado. Baixe-o no OpenBot para continuar.",
  "error.provider.grokOutdated": "A CLI do Grok {version} é muito antiga. O OpenBot exige 1.0.5 ou posterior.",
  "error.provider.grokNotStarted": "A CLI do Grok foi encontrada, mas não foi possível iniciá-la.",
  "error.provider.grokNotStartedHint":
    "A CLI do Grok foi encontrada, mas não foi possível iniciá-la. Execute `grok --version` em um novo terminal.",
  "error.provider.grokMissing": "O Grok não foi baixado. Baixe-o no OpenBot para continuar.",
  "error.provider.opencodeNotStarted": "O OpenCode não conseguiu iniciar. Execute `opencode --version` em um terminal.",
  "error.provider.opencodeMissing": "O OpenCode não foi baixado. Baixe-o no OpenBot para continuar.",
  "error.provider.codexVersionUnreadable": "Não foi possível ler a versão da CLI do Codex.",
  "error.provider.claudeVersionUnreadable": "Não foi possível ler a versão da CLI do Claude.",
  "error.provider.grokVersionUnreadable": "Não foi possível ler a versão da CLI do Grok.",
  "error.provider.opencodeVersionUnreadable": "Não foi possível ler a versão da CLI do OpenCode.",
  "error.provider.bunVersionUnreadable": "Não foi possível ler a versão do ambiente de execução do Bun.",
  "error.provider.connectBeforeProfile": "Conecte o provedor selecionado antes de gerar um perfil.",
  "error.provider.cliNotReady": "A CLI de {provider} não está pronta ou não está autenticada.",
  "error.provider.cliTimedOut":
    "{provider} não respondeu a tempo. O computador pode estar ocupado. O OpenBot tentará de novo.",
  "error.provider.cliTimedOutRefresh":
    "{provider} não respondeu a tempo. O computador pode estar ocupado. Atualize os provedores para tentar de novo.",
  "error.provider.stoppedBeforeStart": "{provider} parou antes de esta mensagem começar. Envie a mensagem de novo.",
  "error.provider.sessionStartTimedOut":
    "{provider} não abriu um novo chat a tempo, então esta mensagem não começou. No computador que executa o OpenBot, abra Provedores, selecione {provider} e clique em Reiniciar. Depois tente de novo.",
  "error.provider.sessionResumeTimedOut":
    "{provider} não abriu este chat a tempo, então esta mensagem não começou. No computador que executa o OpenBot, abra Provedores, selecione {provider} e clique em Reiniciar. Depois tente de novo.",
  "error.provider.acpSessionOpenTimedOut":
    "{provider} não abriu este chat a tempo, então esta mensagem não começou. Envie a mensagem de novo.",
  "error.provider.serviceUnreachable":
    "{provider} não consegue se conectar ao serviço dele. Verifique sua conexão com a internet. O OpenBot tentará de novo.",
  "error.provider.serviceUnreachableRefresh":
    "{provider} não consegue se conectar ao serviço dele. Verifique sua conexão com a internet e depois atualize os provedores.",
  "error.provider.serviceUnreachableTryAgain":
    "{provider} não consegue se conectar ao serviço dele. Verifique sua conexão com a internet e tente de novo.",
  "error.provider.acpStartTimedOut":
    "{provider} não terminou de iniciar em {seconds} s. O computador pode estar ocupado.",
  "error.provider.acpModelsTimedOut":
    "{provider} não listou seus modelos em {seconds} s. O computador pode estar ocupado.",
  "error.provider.startStopped":
    "{provider} não iniciou várias vezes seguidas, então o OpenBot parou de tentar. Atualize os provedores para tentar de novo.",
  "error.provider.startPaused":
    "{provider} não iniciou várias vezes seguidas. O OpenBot tentará novamente na próxima mensagem ou rotina. Para tentar agora, atualize os provedores.",
  "error.provider.tempDiskSpace":
    "{provider} precisa de pelo menos 1 GB de espaço livre em disco para iniciar. Libere espaço e depois atualize os provedores.",
  "error.provider.noCodeSignIn": "Não é possível entrar em {provider} com um código.",
  "error.provider.codeLoginNoLink": "O provedor não mostrou um link de login. Tente novamente.",
  "error.provider.hostSignInEnded": "O login em {provider} não foi concluído. Tente novamente.",
  "error.provider.codeLoginNotWaiting": "Nenhum login está aguardando um código. Inicie o login novamente.",
  "error.provider.codeLoginBadCode": "Cole o código mostrado na página de login.",
  "error.provider.codeLoginRefused": "O provedor não aceitou o código. Inicie o login novamente.",
  "error.provider.codeLoginUnsupported":
    "Este servidor não permite entrar com um código colado. Entre pelo navegador no computador do servidor.",
  "error.provider.claudeLoginNotSaved":
    "O Claude não conseguiu salvar o login no Mac. Reinicie o Mac que executa o OpenBot e conecte o Claude novamente.",
  "error.provider.cliBusyRetry": "A CLI de {provider} está executando um turno. Aguarde o término e tente novamente.",
  "error.provider.cliSigningIn": "A CLI de {provider} está entrando na conta. Conclua ou cancele o login e atualize.",
  "error.provider.cliBusyUpdate": "A CLI de {provider} está executando um turno. Aguarde o término e atualize.",
  "error.provider.cliSelectFailed": "O OpenBot não conseguiu selecionar a CLI instalada e gerenciada.",
  "error.provider.noAuthenticatedAccount": "{provider} não retornou uma conta autenticada.",
  "error.provider.codexModelProvider":
    "O Codex neste computador usa outro provedor de modelos, e esse provedor não usa login do ChatGPT nem chave de API da OpenAI. Os agentes do ChatGPT já podem usar esse provedor. Para usar sua conta do ChatGPT, volte o provedor de modelos do Codex para OpenAI.",
  "error.provider.signInExpired": "Seu login em {provider} expirou. Entre novamente para continuar.",
  "error.provider.cliActivateFailed": "O OpenBot não conseguiu ativar a CLI gerenciada.",
  "error.provider.noMainlandChinaSignIn": "{provider} não tem login para a China continental.",
  "error.provider.cliNewVersionNotStarted": "A nova versão não foi iniciada.",
  "error.provider.cliBusyReconnect": "A CLI de {provider} está executando um turno. Aguarde o término e reconecte.",
  "error.provider.cliBusySignOut":
    "A CLI do {provider} está processando um turno. Aguarde terminar e depois desconecte.",
  "error.provider.opencodeCredentialsRejected":
    "O provedor do modelo recusou a chave de API. Corrija a chave do OpenCode em Configurações, ou a chave do provedor com `opencode auth login`. Depois, tente novamente ou escolha outro modelo.\n{detail}",
  "error.provider.opencodeAuthRequired":
    'O OpenCode não tem login no provedor do modelo "{provider}". Escolha um modelo com o rótulo Grátis ou conecte o provedor: cole uma chave do OpenCode Go nas configurações do OpenCode ou execute `opencode auth login` em um terminal. Depois, tente novamente.',
  "error.provider.opencodeAuthRequiredUnknown":
    "O OpenCode não tem login no provedor deste modelo. Escolha um modelo com o rótulo Grátis ou conecte o provedor: cole uma chave do OpenCode Go nas configurações do OpenCode ou execute `opencode auth login` em um terminal. Depois, tente novamente.",
  "error.provider.opencodeProviderRefused":
    'O provedor do modelo "{provider}" recusou a solicitação. O OpenCode tem uma chave para este provedor, então a causa pode ser a sua rede: alguns provedores bloqueiam VPNs, proxies ou alguns países. Desative a VPN ou use outra rede e tente novamente. Se o erro continuar, a chave pode estar incorreta: execute `opencode auth login` em um terminal e digite a chave novamente.',
  "error.provider.opencodeProviderKeyRefused":
    'O provedor do modelo "{provider}" recusou a chave de API que o OpenCode tem para ele. Execute `opencode auth login` em um terminal e digite a chave correta deste provedor. Depois tente novamente.',
  "error.provider.opencodeFreeModelRefused":
    "O OpenCode recusou este modelo grátis. Alguns modelos grátis não estão disponíveis em todos os países. Escolha outro modelo com o rótulo Grátis ou cole uma chave do OpenCode Go nas configurações do OpenCode e escolha um modelo do OpenCode Go.",
  "error.provider.customEndpointKeyRefused":
    'O endpoint "{provider}" recusou a chave de API ou os cabeçalhos. Digite-os novamente em Configurações do servidor → Provedores e tente novamente.',
  "error.provider.customEndpointAccessRefused":
    'O endpoint "{provider}" recusou a solicitação. A chave de API ou os cabeçalhos podem estar incorretos, ou a conta não pode usar este modelo. Verifique-os em Configurações do servidor → Provedores ou escolha outro modelo. Depois tente novamente.',
  "error.provider.customEndpointKeyMissing":
    'O endpoint "{provider}" precisa de uma chave de API. Adicione a chave em Configurações do servidor → Provedores e tente novamente.',
  "error.provider.customEndpointEffortRefused":
    'O endpoint "{provider}" recusou o esforço de raciocínio deste modelo. Em Configurações do servidor → Provedores, edite "{provider}". Em Esforço, mantenha só os níveis que este modelo aceita, ou selecione Sem raciocínio. Depois tente novamente.',
  "error.provider.customEndpointNotFound":
    'O OpenBot não encontra {host}, o endereço do endpoint "{provider}". Verifique a URL base dele em Configurações do servidor → Provedores. Se o endereço estiver correto, verifique a conexão de rede do computador que executa o OpenBot. Depois tente novamente.\n{detail}',
  "error.provider.customEndpointRefused":
    'O endpoint "{provider}" em {host} não aceitou a conexão ou a fechou. Verifique se o servidor dele está em execução e se nenhum firewall ou proxy o bloqueia. Depois tente novamente.\n{detail}',
  "error.provider.customEndpointCertificate":
    'O computador que executa o OpenBot não confia no certificado de segurança do endpoint "{provider}" em {host}. Em Configurações do servidor → Provedores, use um endereço com um certificado confiável, ou adicione o certificado a esse computador. Depois tente novamente.\n{detail}',
  "error.provider.customEndpointUnreachable":
    'O OpenBot não conseguiu se conectar ao endpoint "{provider}" em {host}. Verifique a URL base dele em Configurações do servidor → Provedores e a conexão de rede do computador que executa o OpenBot. Depois tente novamente.\n{detail}',
  "error.provider.opencodeKeyExpired":
    "Sua chave de API do OpenCode expirou. Crie uma nova chave no OpenCode Console, cole-a nas configurações do OpenCode e tente novamente.",
  "error.provider.opencodeKeyRefused":
    "O OpenCode Go recusou sua chave de API salva. A chave pode ter expirado. Crie uma nova chave no OpenCode Console, cole-a nas configurações do OpenCode e tente novamente.",
  "error.provider.opencodeOwnGoKeyRefused":
    "O OpenCode não usou a chave que você salvou no OpenBot. Ele usou outra chave do OpenCode Go que o próprio OpenCode guarda, e o OpenCode Go recusou essa chave. Para remover essa chave, execute `opencode auth logout opencode-go` em um terminal no computador que executa o agente e escolha a chave. Depois, tente novamente.",
  "error.provider.opencodeGoRequestRefused":
    "O OpenCode Go recusou a solicitação. Uma nova chave de API não resolve isso. Seu plano do OpenCode Go pode não estar ativo, ou o OpenCode Go pode bloquear sua rede: alguns serviços bloqueiam VPNs, proxies ou alguns países. Verifique se o seu plano está ativo no OpenCode Console ou desative a VPN e tente novamente. Você também pode escolher outro modelo.",
  "error.provider.opencodeServiceFailure":
    "O OpenCode não conseguiu concluir este turno porque seu serviço local falhou. Tente novamente. Se o erro continuar, reconecte o OpenCode em Configurações.",
  "error.provider.opencodeStorageFailure":
    "O OpenCode não conseguiu salvar este turno no próprio armazenamento, então o turno parou. Envie sua mensagem novamente. Se isso acontecer com frequência, deixe menos agentes do OpenCode trabalhando ao mesmo tempo e verifique se o disco tem espaço livre.",
  "error.provider.opencodeEventTooLarge":
    "O OpenCode parou porque um agente abriu um arquivo grande demais para ele. Isso parou o trabalho de todos os agentes do OpenCode ao mesmo tempo. Envie sua mensagem novamente. Peça aos seus agentes que não abram arquivos maiores que cerca de 7 MB.",
  "error.provider.opencodeStillStarting": "O OpenCode não terminou de carregar a tempo. O OpenBot vai tentar de novo.",
  "error.provider.opencodeRateLimited":
    "O provedor do modelo recusou a solicitação por causa do limite de requisições. Aguarde alguns minutos ou escolha outro modelo e tente novamente.\n{detail}",
  "error.provider.opencodeBilling":
    "O provedor do modelo recusou a solicitação por causa da cobrança da conta. Aguardar não resolve isso. Adicione uma forma de pagamento ou saldo à conta do provedor, ou escolha outro modelo.\n{detail}",
  "error.provider.opencodeInvalidUpload":
    "O provedor de modelos do OpenCode reportou uma requisição de upload inválida. Escolha outro modelo e continue. Verifique as rotinas salvas antes de recriá-las.\n{detail}",
  "error.provider.opencodeUnreadableContent":
    "Este modelo não consegue ler um arquivo ou uma imagem neste chat. O OpenBot iniciou uma nova sessão do OpenCode com o histórico do chat. Envie sua mensagem de novo sem o arquivo ou escolha um modelo que leia arquivos. Se você adicionou este modelo a um provedor personalizado, desmarque “Imagens” em “Aceita” nas configurações dele.",
  "error.provider.opencodeOutOfMemory":
    "O servidor do modelo ficou sem memória para esta conversa. Comece uma nova conversa, ou carregue o modelo com um contexto menor e informe a mesma janela nas configurações do provedor no OpenBot.",
  "error.provider.opencodeContextTooSmall":
    "Esta conversa não cabe na janela de contexto do modelo. No Ollama ou no LM Studio, carregue o modelo com um contexto maior e informe a mesma janela nas configurações do provedor no OpenBot. Ou escolha um modelo maior.",
  "error.provider.opencodeTokensPerMinuteTooSmall":
    "O plano do provedor do modelo aceita só {limit} tokens por minuto. Esta mensagem precisa de {requested} tokens, porque também contém as instruções e as ferramentas do agente. Aguardar ou enviar uma mensagem mais curta não resolve isso. Escolha outro modelo, ou um plano maior na conta do provedor.",
  "error.provider.opencodeFreeLimit":
    "Os modelos gratuitos do OpenCode atingiram o limite de uso. Todos os modelos gratuitos compartilham esse limite. Para continuar, cole uma chave do OpenCode Go nas configurações do OpenCode ou escolha um modelo de outro provedor.",
  "error.provider.opencodeProviderFailed":
    "Ocorreu uma falha no provedor do modelo. Sua conexão não é a causa. Tente novamente mais tarde ou escolha outro modelo.\n{detail}",
  "error.provider.opencodeModelUnavailable":
    "Este modelo não está disponível para você. Escolha outro modelo para este agente.\n{detail}",
  "error.provider.opencodeIncompleteReply":
    "A resposta do modelo foi interrompida ou não era válida. Envie sua mensagem de novo ou escolha outro modelo.\n{detail}",
  "error.provider.opencodeOutputLimit":
    "A resposta do modelo passou do limite de saída três vezes, então o turno parou. Escolha um esforço menor ou outro modelo e envie sua mensagem de novo.",
  "error.provider.opencodeOutputLimitEndpoint":
    "A resposta do modelo passou do limite de saída três vezes, então o turno parou. Em Configurações, abra Provedor personalizado, clique em Editar neste endpoint e defina uma Saída máxima maior para este modelo. Ou escolha um esforço menor ou outro modelo.",
  "error.provider.opencodeReasoningOverlap":
    "O OpenCode não conseguiu ler o raciocínio deste modelo com este esforço. Selecione um esforço menor ou outro modelo e envie sua mensagem de novo.",
  "error.provider.opencodeModelNotServed":
    "O provedor do modelo não oferece este modelo para a sua conta agora. Escolha outro modelo e envie sua mensagem de novo.",
  "error.provider.opencodeSafetyBlocked":
    "O provedor do modelo bloqueou esta mensagem por causa das regras de segurança dele. Envie sua solicitação de novo com outras palavras. Se ele também bloquear suas próximas mensagens, inicie um novo chat ou escolha outro modelo.",
  "error.provider.opencodeNetwork":
    "O OpenCode não conseguiu se conectar ao provedor do modelo. Verifique a conexão de rede do computador que executa o OpenBot e tente novamente.\n{detail}",
  "error.provider.codexStateBusy":
    "O ChatGPT ainda está preparando o histórico local após uma inicialização anterior. Aguarde alguns minutos e tente novamente.",
  "error.provider.codexWorkspaceMissing":
    "{provider} não aceitou o espaço de trabalho selecionado. Entre novamente e escolha sua conta pessoal ou outro espaço de trabalho.",
  "error.provider.codexThreadInUse":
    "Outro app do Codex está com este chat aberto, como o app do Codex para desktop, o Codex CLI ou uma extensão de IDE. Só um app por vez pode escrever em um chat do Codex. Feche o chat nesse app e envie sua mensagem novamente.",
  "error.provider.realtimeLimitZero":
    "O Linux parou o provedor porque o OpenBot tem um limite de CPU em tempo real igual a 0. O limite vem do seu sistema. Instale e inicie o rtkit (`rtkit-daemon`), execute `systemctl --user restart xdg-desktop-portal` e depois reinicie o OpenBot. Reiniciar apenas o xdg-desktop-portal não resolve enquanto o rtkit estiver ausente.",
  "error.provider.cpuUnsupported":
    "O processador deste computador não consegue executar este provedor. Use outro provedor.",
  "error.provider.largeMemoryPages":
    "Este provedor não pode ser executado neste kernel Linux, porque o kernel usa páginas de memória maiores que 4 KiB, como no Raspberry Pi 5 ou no Asahi Linux. Use um kernel com páginas de 4 KiB ou outro provedor.",
  "error.provider.ipv6Missing":
    "Este provedor precisa de IPv6, e o IPv6 está desativado neste computador. Ative o IPv6 e tente de novo. No WSL, remova ipv6.disable=1 do .wslconfig e execute wsl --shutdown.",
  "error.provider.windowsBlocked":
    "As configurações de segurança do Windows, como o Controle Inteligente de Aplicativos, impediram que este provedor iniciasse. Use outro provedor.",
  "error.provider.opencodeDatabaseNewer":
    "O OpenCode não conseguiu abrir o banco de dados porque uma versão mais recente do OpenCode o alterou. Atualize o OpenCode para a versão 2 ou posterior e tente novamente.",
  "error.provider.grokDefaultModelNotAllowed":
    "O Grok não iniciou porque a configuração allowed_models dele não inclui o modelo padrão. Adicione o modelo padrão a allowed_models, ou remova allowed_models, e tente de novo.",
  "error.provider.opencodeNoAnswer":
    "O modelo do OpenCode encerrou o turno sem resposta. Tente novamente ou escolha outro modelo.",
  "error.provider.opencodeReasoningWithoutAnswer":
    "O modelo do OpenCode encerrou o turno depois do raciocínio, sem resposta. Tente novamente ou escolha outro modelo.",
  "error.provider.opencodeToolCallsAsText":
    "O modelo do OpenCode escreveu as ações como texto e não as executou. Tente novamente ou escolha outro modelo.",
  "error.provider.acpNoAnswer":
    "{provider} encerrou o turno sem resposta. Envie a mensagem novamente ou inicie um novo chat.",
  "error.provider.teammateResultsNoAnswer":
    "{provider} recebeu os resultados dos colegas de equipe e depois encerrou o turno sem resposta. Peça ao agente para continuar.",
  "error.provider.noAnswerAfterSteps":
    "{provider} executou alguns passos e terminou o turno sem resposta. Pergunte ao agente o que ele fez antes de enviar o mesmo pedido de novo.",
  "error.provider.stepsWithoutAnswer":
    "{provider} executou alguns passos, mas não respondeu. Pergunte ao agente o que ele fez antes de tentar de novo.",
  "error.provider.acpRefusedNoReason": "{provider} parou sem resposta. Envie a mensagem novamente.",
  "error.provider.channelNoAnswer":
    "{provider} encerrou o turno sem resposta. No canal, clique em Continuar para executar a tarefa novamente, ou em Reatribuir para passá-la a outro membro.",
  "error.provider.acpProcessStopped": "{provider} parou antes de responder. Envie a mensagem novamente.",
  "error.provider.lowMemoryStopped":
    "{provider} parou enquanto este servidor estava com pouca memória. Deixe menos agentes trabalhando ao mesmo tempo e depois envie a mensagem novamente.",
  "error.provider.lowMemoryStoppedHosted":
    "{provider} parou enquanto este servidor estava com pouca memória. Deixe menos agentes trabalhando ao mesmo tempo e depois envie a mensagem novamente. Um plano maior oferece mais memória ao servidor.",
  "error.provider.chatgptPageFailed": "O OpenBot não conseguiu abrir a página de conexão do ChatGPT.",
  "error.provider.noneReady": "Nenhum provedor de agentes está pronto.",
  "error.provider.claudeTurnActive": "Aguarde o turno ativo do Claude terminar antes de atualizar seu contexto.",
  "error.provider.codexLoginRequired": "O Codex exige login com uma assinatura do ChatGPT. Execute `codex login`.",
  "error.provider.cliUpdateFailed": "O OpenBot não conseguiu atualizar a CLI de {provider}. {reason}",
  "error.provider.tryAgain": "Tente novamente.",
  "error.provider.noAgentProcess": "{provider} não tem nenhum processo em execução para este agente.",
  "error.provider.stoppedBeforeAgentProcess": "{provider} parou antes de o processo do agente iniciar.",
  "error.provider.archiveUnreadable":
    "O arquivo compactado do ambiente de execução não pode ser lido ou usa um formato incompatível.",
  "error.provider.antigravityMissing": "O Gemini não foi baixado. Baixe-o no OpenBot para continuar.",
  "error.provider.antigravityNotStarted": "O servidor do Gemini foi encontrado, mas não é possível ler sua versão.",
  "error.provider.antigravityOverrideInvalid":
    "O servidor do Gemini em OPENBOT_ANTIGRAVITY_PATH não existe ou não é executável. Corrija o caminho ou remova a variável e reinicie o OpenBot.",
  "error.provider.antigravityVersionUnreadable": "Não foi possível ler a versão do servidor do Gemini.",
  "error.provider.antigravitySignIn": "Entre com o Google para usar o Gemini.",
  "error.provider.antigravityModelAtCapacity":
    "O Google não tem capacidade livre para este modelo do Gemini agora. A cota do seu plano não é a causa. Tente novamente em alguns minutos ou escolha outro modelo.\n{detail}",
  "error.provider.antigravityRateLimited":
    "O Gemini recusou a solicitação porque um limite de requisições ou a cota do plano foi atingido. Aguarde alguns minutos ou escolha outro modelo e tente novamente.\n{detail}",
  "error.provider.antigravityQuotaReached":
    "O Google informa que um limite de uso do Gemini foi atingido. O limite pode ser de um único modelo, então a página de uso do seu plano pode mostrar saldo restante. Escolha outro modelo do Gemini ou aguarde a redefinição.\n{detail}",
  "error.provider.antigravityQuotaLocked":
    "O Google bloqueou um grupo de modelos do seu plano até a redefinição do limite. Outro modelo do Gemini pode ter o mesmo limite. Aguarde a redefinição ou escolha um modelo de outro provedor.\n{detail}",
  "error.provider.antigravityModelUnavailable":
    "O Gemini não pode usar este modelo agora. Escolha outro modelo e tente novamente.\n{detail}",
  "error.provider.antigravityServiceFailure":
    "O serviço Gemini do Google não concluiu a solicitação. Tente novamente em alguns minutos.\n{detail}",
  "error.provider.antigravitySignInRefused":
    "O Google não aceitou o login do Gemini para esta solicitação. Envie sua mensagem novamente. Se o erro continuar, reconecte o Gemini em Configurações.\n{detail}",
  "error.provider.antigravityToolFormatRefused":
    "O Gemini não consegue ler o formato de entrada de uma ferramenta de um dos seus apps, então este agente não respondeu. Em Loja, Apps, desative um app por vez e envie sua mensagem novamente, ou escolha um modelo de outro provedor.",
  "error.provider.antigravityRequestRejected":
    "O Gemini recusou esta solicitação. Escolha outro modelo e envie sua mensagem novamente. Se falhar de novo, inicie um novo chat.\n{detail}",
  "error.provider.antigravityNetwork": "O Gemini perdeu a conexão com o Google. Envie sua mensagem de novo. ({cause})",
  "error.provider.antigravitySessionRejected":
    "O Gemini recusou esta solicitação e não informou a causa. Um item do histórico do chat pode causar isso, como uma imagem que o agente abriu. O OpenBot iniciou uma nova sessão do Gemini com o histórico do chat. Tente novamente. Se o erro continuar, escolha outro modelo.",
  "error.provider.antigravityHistoryUnreadable":
    "O Gemini não conseguiu ler o histórico salvo deste chat. O OpenBot iniciou uma nova sessão do Gemini com o histórico do chat. Envie sua mensagem novamente.",
  "error.provider.acpTurnStuck":
    "{provider} não terminou o turno anterior, então não aceitou esta mensagem. O OpenBot iniciou uma nova sessão do {provider} com o histórico do chat. Envie sua mensagem novamente.",
  "error.provider.antigravityLicenseRefused":
    "O Google informa que sua conta não tem licença para usar este modelo. Escolha outro modelo e envie sua mensagem novamente.\n{detail}",
  "error.provider.antigravityLocationUnsupported":
    "O Google não permite que o Gemini funcione a partir da localização de rede do computador que executa este agente. Use o Gemini em outro computador ou escolha outro provedor para este agente.\n{detail}",
  "error.provider.antigravityTurnStopped":
    "O Gemini parou por causa de um erro. Envie sua mensagem de novo. Se ele parar de novo, escolha outro modelo ou provedor.",
  "error.provider.antigravityConnectionLost":
    "O Gemini perdeu a conexão com seu agente e parou. Envie uma mensagem para continuar.",
  "error.provider.grokServiceFailure":
    "O serviço do Grok está ocupado ou com um erro. Tente novamente em alguns minutos ou escolha outro modelo.",
  "error.provider.grokConnectionFailed":
    "O Grok não consegue se conectar ao serviço dele. Verifique sua conexão com a internet e envie a mensagem novamente.",
  "error.provider.grokRefused":
    "O modelo do Grok recusou esta solicitação. Altere a solicitação ou escolha outro modelo para este agente e tente novamente.\n{detail}",
  "error.provider.antigravityRemoteWindowsSignIn":
    "Em um host Windows, o Gemini abre a página do Google no próprio host. Conecte o Gemini no computador host.",
  "error.provider.cursorArchivePath": "O arquivo compactado do Cursor contém um arquivo inesperado.",
  "error.provider.cursorChecksum": "A soma de verificação do ambiente de execução do Cursor não corresponde.",
  "error.provider.cursorReleaseShape": "A versão do Cursor tem um formato inesperado.",
  "error.provider.cursorMissing": "O Cursor não foi baixado. Baixe-o no OpenBot para continuar.",
  "error.provider.cursorNotStarted": "O agente do Cursor foi encontrado, mas não é possível ler sua versão.",
  "error.provider.cursorVersionUnreadable": "Não foi possível ler a versão do agente do Cursor.",
  "error.provider.cursorSignIn": "Entre com o Cursor ou defina CURSOR_API_KEY para usar o Cursor.",
  "error.provider.cursorSignInUnusable":
    "O Cursor não conseguiu se conectar ao servidor com o seu login. Verifique sua conexão com a internet e entre no Cursor novamente.",
  "error.provider.copilotAccountRefused":
    "O GitHub não permite que esta conta use a CLI do Copilot. Entrar novamente não resolve. Peça ao administrador da sua organização no GitHub para ativar a política da CLI do Copilot ou verifique seu plano do Copilot.",
  "error.provider.cursorNoModels":
    'O Cursor não enviou a lista de modelos. Escolha "Conectar" para entrar no Cursor de novo. Se esta mensagem continuar, confira se o seu plano do Cursor inclui modelos.',
  "error.provider.geminiNoModels":
    'O Gemini não enviou a lista de modelos. Escolha "Conectar" para entrar com o Google de novo. Se esta mensagem continuar, confira se a sua conta do Google pode usar o Gemini.',
  "error.provider.clineArchivePath": "O arquivo compactado do Cline tem um caminho inesperado.",
  "error.provider.clinePackageMismatch": "O pacote do Cline não corresponde ao catálogo de ambientes de execução.",
  "error.provider.clineChecksum": "A soma de verificação do ambiente de execução do Cline não corresponde.",
  "error.provider.clineLicenseChecksum": "A soma de verificação da licença do Cline não corresponde.",
  "error.provider.clineMissing": "O Cline não foi baixado. Baixe-o no OpenBot para continuar.",
  "error.provider.clineOutdated": "A CLI do Cline {version} é muito antiga. O OpenBot exige 3.0.68 ou posterior.",
  "error.provider.clineNotStarted": "Não foi possível iniciar o Cline. Execute `cline --version` em um terminal.",
  "error.provider.clineVersionUnreadable": "Não foi possível ler a versão da CLI do Cline.",
  "error.provider.clineSignIn": "Entre com o Cline ou defina CLINE_API_KEY para usar o Cline.",
  "error.provider.kimiArchivePath": "O arquivo compactado do Kimi tem um caminho inesperado.",
  "error.provider.kimiChecksum": "A soma de verificação do ambiente de execução do Kimi não corresponde.",
  "error.provider.kimiLicenseChecksum": "A soma de verificação da licença do Kimi não corresponde.",
  "error.provider.kimiMissing": "O Kimi não foi baixado. Baixe-o no OpenBot para continuar.",
  "error.provider.kimiOutdated": "A CLI do Kimi {version} é muito antiga. O OpenBot exige 1.52.0 ou posterior.",
  "error.provider.kimiNotStarted": "Não foi possível iniciar o Kimi. Execute `kimi --version` em um terminal.",
  "error.provider.kimiVersionUnreadable": "Não foi possível ler a versão da CLI do Kimi.",
  "error.provider.kimiSignIn": "Entre com o Kimi Code para usar o Kimi.",
  "error.provider.devinSignIn": "Entre com o Devin para usar o Devin.",
  "error.provider.copilotSignIn": "Entre com o GitHub ou defina COPILOT_GITHUB_TOKEN para usar o GitHub Copilot.",
  "error.provider.mistralSignIn": "Entre com a Mistral ou defina MISTRAL_API_KEY para usar o Mistral.",
  "error.provider.hermesMissing": "O Hermes Agent não está instalado. Instale-o e tente novamente.",
  "error.provider.hermesNotStarted":
    "Não foi possível iniciar o Hermes Agent. Execute `hermes --version` em um terminal.",
  "error.provider.hermesVersionUnreadable": "Não é possível ler a versão do Hermes Agent.",
  "error.provider.hermesSignIn": "Entre com o Nous Portal ou execute `hermes setup` em um terminal para usar o Hermes.",
  "error.provider.hermesTurnFailed":
    "O Hermes não conseguiu terminar este turno. Se a resposta dele der um motivo, siga o que ela diz. Se não, um servidor MCP deste agente pode estar indisponível: verifique-o na Loja, Apps, e envie sua mensagem de novo.",
  "error.provider.hermesProviderFailed":
    "O Hermes não conseguiu terminar este turno porque o provedor do modelo retornou um erro. Siga a mensagem do provedor abaixo, ou escolha outro modelo para este agente, e envie sua mensagem de novo.\n{detail}",
  "error.provider.hermesRefused":
    "O Hermes recusou esta mensagem antes de começar. Envie-a de novo. Se o Hermes recusar todas as mensagens, reinicie o OpenBot no computador que executa este agente.",
  "error.provider.hermesConnectionLost":
    "O Hermes perdeu a conexão durante esta mensagem, então não sabe se o trabalho terminou. Confira o que o agente fez antes de enviar a mensagem de novo.",
  "error.provider.hermesModelSwitchFailed":
    "O Hermes não conseguiu mudar para esse modelo. Verifique os nomes do modelo e do provedor na sua mensagem ou escolha um modelo para este agente no seletor de modelos.",
  "error.provider.copilotThinkingRejected":
    "O GitHub Copilot não conseguiu usar este modelo: o modelo não aceitou a configuração de raciocínio. Selecione outro modelo para este agente e envie a mensagem de novo.",
  "error.provider.copilotAnswerIncomplete":
    "O modelo parou antes de concluir a resposta. Envie a mensagem de novo ou selecione outro modelo para este agente.",
  "error.provider.usageLimitReached": "A conta atingiu seu limite de uso.",
  "error.provider.claudeContextFull":
    "Este chat ficou longo demais para o Claude. O OpenBot iniciou uma nova sessão do Claude Code com o histórico do chat. Tente novamente.",
  "error.provider.codexContextFull":
    "Este chat ficou longo demais para o {provider}. O OpenBot iniciou uma nova sessão do {provider} com o histórico recente do chat. Envie sua mensagem de novo. Se esta mensagem aparecer de novo, abra as configurações do agente e inicie um novo chat.",
  "error.provider.codexContextRestarted":
    "Este chat ficou longo demais para o {provider}. O OpenBot iniciou uma nova sessão do {provider} com o histórico recente do chat e enviou sua mensagem de novo.",
  "error.provider.claudeApiKeyNoCredit":
    "A chave de API da Anthropic não tem crédito de API. Um plano do Claude não paga as solicitações feitas com uma chave de API. Adicione crédito no Anthropic Console, ou entre no Claude em Configurações e selecione a conta do Claude no menu de modelos do agente.",
  "error.provider.claudeAccountNoCredit":
    "O saldo de créditos da sua conta do Claude está baixo demais. Algumas solicitações, como o modo rápido, usam créditos de uso mesmo quando o seu plano do Claude ainda tem uso disponível. Adicione créditos de uso na sua conta do Claude, ou selecione outro modelo no menu de modelos do agente.",
  "error.provider.claudeExternalApiKeyRefused":
    "O Claude Code usa uma chave de API da Anthropic que não é válida no lugar do seu plano do Claude. Remova a chave das configurações do Claude Code ou das variáveis de ambiente e reinicie o OpenBot.",
  "error.provider.claudeCustomEndpointBilling":
    "O Claude Code envia as solicitações para {host}, não para a Anthropic: as configurações do Claude Code ou as variáveis de ambiente definem este endereço de API. {host} recusou a solicitação por causa do saldo da conta, não por causa do seu plano do Claude. Adicione saldo à sua conta do {host}, ou selecione outro modelo no menu de modelos do agente.\n{detail}",
  "error.provider.claudeServiceBlocked":
    "O serviço do Claude bloqueou esta solicitação. Normalmente é um problema rápido do lado do Claude, não da sua conta. Envie a mensagem de novo em alguns minutos.",
  "error.provider.foreignReasoning":
    "{provider} não aceitou o raciocínio anterior neste chat porque ele foi recebido por outra conta ou chave de API. O OpenBot iniciou uma nova sessão de {provider} com o histórico do chat. Tente novamente.",
  "error.provider.blankHistoryText":
    "O modelo não aceitou este chat porque o histórico salvo tem uma mensagem vazia. O OpenBot iniciou uma nova sessão de {provider} com o histórico do chat. Tente novamente.",
  "error.provider.codexHistoryItemMissing":
    "O Codex não pôde continuar este chat porque falta um item no histórico salvo. O OpenBot iniciou uma nova sessão do Codex com o histórico do chat. Tente novamente.",
  "error.provider.codexRequestRefused":
    "O {provider} recusou a solicitação deste chat e não informou a causa. Isso pode acontecer em um chat longo com muitas imagens. O OpenBot iniciou uma nova sessão do {provider} com o histórico do chat. Tente novamente.",
  "error.provider.codexSafetyBlocked":
    "O {provider} bloqueou esta mensagem por causa das regras de segurança dele: {reason} O agente não vê mais esta mensagem, então ela não impede suas próximas mensagens. Envie sua solicitação de novo com outras palavras.",
  "error.provider.codexSafetyBlockedKept":
    "O {provider} bloqueou esta mensagem por causa das regras de segurança dele: {reason} Se o {provider} também bloquear suas próximas mensagens, inicie um novo chat.",
  "error.provider.claudeSafetyBlocked":
    "O {provider} bloqueou esta mensagem por causa das regras de segurança dele. O agente não vê mais esta mensagem, então ela não impede suas próximas mensagens. Envie sua solicitação de novo com outras palavras.",
  "error.provider.claudeSafetyBlockedKept":
    "O {provider} bloqueou esta mensagem por causa das regras de segurança dele. Se o {provider} também bloquear suas próximas mensagens, inicie um novo chat.",
  "error.provider.codexAudioRefused":
    "Este modelo não consegue ouvir áudio, por isso não aceitou o som deste chat. O OpenBot iniciou uma nova sessão do Codex com o histórico do chat. Para continuar, envie sua solicitação de novo e peça ao agente para trabalhar sem o som. Para verificar o som, selecione no menu de modelos do agente um modelo que consiga ouvir áudio.",
  "error.provider.codexAccountSettingsUnreadable":
    "O Codex não conseguiu carregar as configurações da sua conta do ChatGPT, por isso o agente parou. Tente novamente. Se ele parar de novo, selecione Reconectar para o ChatGPT em Configurações do servidor → Provedores.",
  "error.provider.imageTooSmall":
    "O modelo não aceitou uma imagem deste chat porque a imagem é pequena demais. O OpenBot iniciou uma nova sessão do {provider} com o histórico do chat. Tente novamente.",
  "error.provider.imageTooLarge":
    "O modelo não aceitou uma imagem deste chat porque a imagem é grande demais. O OpenBot iniciou uma nova sessão do {provider} com o histórico do chat. Tente novamente.",
  "error.provider.imageCountLimit":
    "O modelo não aceitou este chat porque ele tem imagens demais. O OpenBot iniciou uma nova sessão do {provider} com o histórico do chat. Tente novamente.",
  "error.provider.imageCountLimitRepeated":
    "O modelo de novo não aceitou este chat: ele tem imagens demais. Uma tarefa abre mais imagens do que este modelo aceita, então uma nova sessão não ajuda. Selecione Novo chat e peça ao agente para abrir menos imagens em cada etapa, ou selecione um modelo que aceite mais imagens.",
  "error.provider.imageUnreadable":
    "O modelo não conseguiu ler uma imagem deste chat. O OpenBot iniciou uma nova sessão do {provider} com o histórico do chat. Tente novamente. Se você enviou uma imagem, envie outra.",
  "error.provider.requestTooLarge":
    "Este chat ficou grande demais para ser enviado ao modelo. As imagens do chat costumam causar isso. O OpenBot iniciou uma nova sessão do {provider} com o histórico do chat. Tente novamente.",
  "error.provider.opencodeSessionRejected":
    "O OpenCode recusou a solicitação e não informou a causa. Isso pode acontecer em um chat longo ou depois de trocar de modelo. O OpenBot iniciou uma nova sessão do OpenCode com o histórico do chat. Tente novamente. Se o erro continuar, escolha outro modelo ou um esforço menor.",
  "error.provider.opencodeInputRefused":
    "O modelo recusou o conteúdo deste chat e não informou a causa. Um arquivo no chat, como um PDF ou uma imagem, pode causar isso. O OpenBot iniciou uma nova sessão do OpenCode com o histórico do chat. Envie sua mensagem de novo sem o arquivo ou escolha outro modelo.",
  "error.provider.opencodeCompactionFailed":
    "O modelo não conseguiu resumir este chat longo para liberar espaço na janela de contexto. O OpenBot iniciou uma nova sessão do OpenCode com o histórico do chat. Tente novamente. Se o erro continuar, escolha um modelo mais potente.",
  "error.provider.museMcpStartupFault":
    "O Muse não conseguiu iniciar um servidor MCP e bloqueou o MCP nesta sessão. O OpenBot iniciou uma nova sessão do Muse com o histórico do chat. Tente novamente. Se o erro continuar, desative o Uso do computador ou o servidor MCP que falhou para este agente.",
  "error.provider.claudeSessionMissing":
    "O Claude Code não encontrou a sessão salva deste chat. O OpenBot iniciou uma nova sessão do Claude Code com o histórico do chat. Tente novamente.",
  "error.provider.claudeMcpHistoryRefused":
    "O modelo não conseguiu ler uma chamada de ferramenta anterior neste chat. O OpenBot iniciou uma nova sessão do Claude Code com o histórico do chat. Tente novamente. Se o erro continuar, selecione outro modelo.",
  "error.provider.opencodeSessionMissing":
    "O OpenCode não encontrou a sessão salva deste chat. O OpenBot iniciou uma nova sessão do OpenCode com o histórico do chat. Tente novamente.",
  "error.provider.sessionTurnLimit":
    "O serviço do modelo permite apenas um número fixo de turnos por sessão, e este chat chegou a ele. O OpenBot iniciou uma nova sessão do {provider} com o histórico do chat. Tente novamente.",
  "error.provider.grokSignIn": "Execute `grok login` ou defina XAI_API_KEY para usar o Grok.",
  "error.provider.acpSignInNoStart":
    "O provedor não iniciou, então o login não pôde começar. Tente de novo ou reinicie o OpenBot.",
  "error.provider.acpSignInTimedOut": "O tempo do login esgotou.",
  "error.provider.acpSignInStopped": "O login parou antes de terminar.",
  "error.provider.geminiNoBrowserUseCode":
    "Este computador não tem um navegador para o login do Google. Escolha “Entrar com código”, abra o link em qualquer dispositivo e cole o código.",
  "error.provider.geminiBrowserUnavailable":
    "O Gemini não conseguiu abrir a página de login. Instale um navegador e o xdg-utils, depois conecte a partir de uma sessão de área de trabalho neste computador anfitrião. Um servidor sem área de trabalho não consegue concluir este login.",
  "error.provider.geminiBrowserOpenFailed":
    "O Gemini não conseguiu abrir a página de login no seu navegador. Verifique o navegador padrão e conecte novamente.",
  "error.provider.acpSignInFailed": "O login não foi concluído.",
  "error.provider.acpSignInFailedReason": "O login não foi concluído: {reason}",
  "error.provider.acpSignInNetwork":
    "O login não conseguiu acessar o servidor do provedor. Verifique a conexão de rede e as configurações de DNS do computador que executa o OpenBot e tente novamente.",
  "error.provider.acpSignOutFailed": "O logout não foi concluído.",
  "error.provider.acpSignOutFailedReason": "O logout não foi concluído: {reason}",
  "error.provider.acpSignInMethodMissing":
    "Este provedor não oferece esta forma de login neste computador. Atualize o provedor e tente novamente.",
  "error.provider.httpsSignInLinkOnly": "Somente links de login HTTPS podem abrir no navegador.",
  "error.provider.geminiKeyRefused":
    "O Gemini recusou a chave de API salva. Substitua ou remova a chave nas Configurações e conecte novamente.",
  "error.provider.geminiKeyRateLimited":
    "O Gemini recusou a solicitação porque sua chave de API do Gemini salva atingiu um limite de requisições ou a cota dela. A chave é usada no lugar do seu plano do Google. Aguarde alguns minutos ou escolha outro modelo e tente novamente. Para usar seu plano do Google, remova a chave nas Configurações.\n{detail}",
  "error.provider.geminiKeyQuotaZero":
    "Sua chave de API do Gemini salva não tem cota para este modelo. A chave é usada no lugar do seu plano do Google. Escolha outro modelo ou remova a chave nas Configurações para usar seu plano do Google.\n{detail}",
  "error.provider.geminiAccountSettingsUnreadable":
    "O Gemini não consegue abrir o arquivo de configurações desta conta, então não consegue entrar. Remova esta conta e adicione-a novamente.",
  "error.provider.geminiSettingsUnreadable":
    "O Gemini não consegue abrir o arquivo de configurações dele neste computador, então não consegue entrar. Feche os outros apps que usam o Gemini e depois feche e abra o OpenBot novamente.",
  "error.provider.geminiVerificationRequired":
    "O Google precisa verificar sua conta antes que o Gemini possa responder. Verifique sua conta do Google em um navegador e envie sua mensagem novamente.",
  "error.provider.keyProviderRefused":
    "O {provider} recusou a chave de API salva. Substitua ou remova a chave nas Configurações e tente novamente.",
  "error.provider.keyProviderNoBalance":
    "A conta do {provider} da chave de API salva não tem saldo. Adicione crédito à conta e tente novamente.",
  "error.provider.keyProviderLowCredit":
    "A conta do {provider} da chave de API salva não tem crédito suficiente para uma resposta deste modelo. Adicione crédito à conta ou selecione outro modelo e tente novamente.",
  "error.provider.modelServiceRefused":
    "O serviço do modelo recusou a solicitação. Escolha outro modelo ou verifique seu acesso a este modelo no serviço.",
  "error.provider.modelServiceRefusedReason":
    "O serviço do modelo recusou a solicitação: {reason}. Escolha outro modelo ou verifique seu acesso a este modelo no serviço.",
  "error.provider.openrouterGuardrailBlocked":
    "A proteção do OpenRouter contra injeção de prompt bloqueou a solicitação. Sua chave funciona. No openrouter.ai, defina Prompt injection detection como Flag ou Off. Este chat guarda o texto bloqueado: inicie um Novo chat nas configurações do agente.",
  "error.provider.openrouterGuardrailBlockedPatterns":
    "A proteção do OpenRouter contra injeção de prompt bloqueou a solicitação. Sua chave funciona. No openrouter.ai, defina Prompt injection detection como Flag ou Off. Este chat guarda o texto bloqueado: inicie um Novo chat nas configurações do agente.\nPadrões: {patterns}",
  "error.provider.messageTooLarge": "O OpenBot interrompeu {provider} porque enviou uma mensagem maior que {limit} MB.",
  "error.provider.customAgentIdInvalid":
    "Um ID de agente deve conter letras minúsculas, dígitos ou `-`, e não pode ser o ID de um provedor integrado.",
  "error.provider.customAgentEnvInvalid":
    "Um nome de variável deve conter letras, dígitos ou `_` e não pode começar com um dígito. Use cada nome uma única vez, com no máximo 16 nomes.",
  "error.provider.customAgentUsagePromptInvalid":
    "Um comando de uso deve ser uma única linha com no máximo 256 caracteres.",
  "error.provider.customAgentCommandInvalid":
    "O comando deve ser um caminho completo, um caminho que comece com ~/ ou um nome de comando sem espaços.",
  "error.provider.customAgentArgsInvalid":
    "Um argumento não pode conter uma quebra de linha. Use no máximo 32 argumentos.",
  "error.provider.customAgentWindowsScript":
    "Um comando .cmd ou .bat só aceita letras, números e - _ . , : = @ + / \\ em seus argumentos.",
  "error.provider.customAgentNotFound":
    "O OpenBot não consegue encontrar {command}. Digite o caminho completo do comando.",
  "error.provider.customAgentCheckTimedOut": "O agente não respondeu em 20 segundos.",
  "error.provider.customAgentCheckStopped": "O agente parou antes de responder.",
  "error.provider.customAgentProtocolVersion": "O agente usa a versão {version} do ACP. O OpenBot usa a versão 1.",
  "error.provider.customAgentCheckFailed": "O agente não respondeu como um agente ACP.",
  "error.provider.customAgentRemoveBusy":
    "Aguarde o turno ativo e a fila terminarem antes de remover este agente personalizado.",
  "error.provider.customAgentNone": "Nenhum agente personalizado está salvo.",
  "error.provider.customAgentMissing": "Este agente personalizado não está salvo agora. Escolha outro modelo.",
  "error.provider.customAgentSignIn": "Entre com o comando do próprio agente e tente novamente.",
  "error.provider.customAgentsReadOnly":
    "Os agentes personalizados salvos foram gravados por uma versão mais recente do OpenBot, ou o arquivo não pode ser lido. Atualize o OpenBot para alterá-los.",
  "error.provider.customAgentNoSecureStorage":
    "Este computador não tem armazenamento seguro, por isso não é possível salvar os valores das variáveis de ambiente. Remova-os e tente novamente.",
  "error.provider.customAgentNotSaved": "Este agente personalizado não está salvo. Atualize a lista e tente novamente.",
  "error.provider.customAgentWorkspaceOnly": "{reason}. «Espaço de trabalho» bloqueia isso. Tente «Acesso completo».",
  "error.provider.customAgentModelsNotListed": "{agent} não listou seus modelos. {reason}",
  "error.provider.customAgentTooMany": "Você pode salvar no máximo {count} agentes personalizados.",
  "error.provider.customAgentEnvValueMissing": "Digite um valor para {name}.",
  "error.provider.off": "{provider} está desligado no OpenBot. Ligue-o nas configurações de provedor primeiro.",
  "error.provider.inUse": "Um agente usa {provider}. Mude o modelo dele antes de desligar este provedor.",
  "error.provider.useBusy": "Aguarde a verificação ou o login do provedor terminar e tente de novo.",
  "error.provider.useSettingsReadOnly":
    "As configurações salvas do provedor não podem ser lidas. Atualize o OpenBot antes de alterá-las.",
  "error.provider.useChangeFailed": "O OpenBot não conseguiu mudar a configuração do provedor.",
  "error.provider.accountsUnsupported": "{provider} aceita apenas uma conta.",
  "error.provider.accountPoolUnsupported":
    "{provider} não pode dividir agentes entre contas. Escolha a conta de cada agente.",
  "error.provider.accountNeedsConnection": "Conecte {provider} antes de adicionar outra conta.",
  "error.provider.usageResetUnsupported": "{provider} não pode redefinir limites de uso.",
  "error.provider.signOutUnsupported": "O OpenBot não pode desconectar o login do {provider}.",
  "error.provider.usageResetNotConnected": "Entre novamente nesta conta do {provider} antes de redefinir o uso dela.",
  "error.provider.accountLimit": "{provider} aceita no máximo {limit} contas.",
  "error.provider.accountNotFound": "Esta conta de {provider} não está neste computador. Atualize e tente novamente.",
  "error.provider.accountAlreadyAdded": "Esta conta de {provider} já está conectada.",
  "error.provider.accountDefault": "A primeira conta de {provider} não pode ser removida.",
  "error.provider.accountUsesKey":
    "Esta conta de {provider} usa a chave de API salva e não tem login. Altere a chave em Configurações do servidor → Provedores.",
  "error.provider.accountNeedsKey":
    "Uma nova conta de {provider} precisa de uma chave de API. Atualize o OpenBot neste dispositivo e adicione a conta de novo.",
  "error.provider.accountKeyRefused": "{provider} não aceitou esta chave de API. Verifique a chave e tente novamente.",
  "error.provider.accountKeyUnreachable":
    "O OpenBot não conseguiu acessar {provider} para verificar a chave de API. Verifique a conexão com a internet e tente novamente.",
  "error.provider.accountKeySignedOut":
    "{provider} não aceita mais a chave de API desta conta. Informe uma nova chave para a conta.",
  "error.provider.accountInUse":
    "Um agente que usa esta conta está trabalhando. Tente novamente quando o agente parar.",
  "error.provider.accountsReadOnly":
    "As contas salvas do provedor não podem ser lidas. Atualize o OpenBot antes de alterá-las.",
  "error.provider.accountSignedOut": "A sessão desta conta de {provider} foi encerrada. Entre novamente.",
  "error.provider.sessionSettingUnavailable": "Esta configuração não está disponível na sessão atual do provedor.",
  "error.provider.sessionSettingInvalid": "Este valor não está disponível para a configuração.",
  "error.provider.sessionSettingsBusy": "Aguarde o turno atual terminar antes de mudar uma configuração de sessão.",
  "error.provider.sessionSettingsTimedOut": "A sessão do agente não respondeu a tempo. Tente novamente.",
  "error.provider.piOutdated":
    "O Pi {version} é antigo demais. Instale o Pi 1.1.0 ou mais recente para suporte a RPC e MCP nativos.",
  "error.provider.nativeMissing": "A CLI do {provider} não está instalada. Baixe-a em Configurações.",
  "error.provider.nativeNotStarted":
    "O OpenBot encontrou o {provider} que você instalou, mas ele não iniciou. Atualize ou reinstale o {provider} e tente novamente.",
  "error.provider.nativeManagedNotStarted":
    "O {provider} não iniciou no computador que executa este servidor. Reinicie o OpenBot nesse computador. Se ainda não iniciar, escolha Ajuda > Relatar um problema.",
  "error.provider.nativeVersionUnreadable": "A versão da CLI do {provider} não pôde ser lida.",
  "error.provider.piSessionBusy": "Aguarde o turno atual do Pi terminar.",
  "error.provider.acpSessionBusy":
    "{provider} ainda está terminando um turno interrompido. Tente novamente em instantes.",
  "error.provider.acpSettingsConflict":
    "{provider} alterou este chat enquanto o OpenBot aplicava as configurações. Tente novamente.",
  "error.provider.acpSessionStale":
    "{provider} não conseguiu carregar a versão mais recente desta conversa. Envie sua mensagem novamente.",
  "error.provider.acpModelNotOffered":
    "{provider} não oferece {model} agora. Escolha outro modelo para este agente e tente novamente.",
  "error.provider.piStopped": "O Pi não está rodando. Conecte o Pi e tente de novo.",
  "error.provider.piStartTimeout": "{provider} demorou demais para iniciar. Reinicie {provider} para tentar de novo.",
  "error.provider.piSessionMissing": "O arquivo de sessão do Pi não está disponível neste computador.",
  "error.provider.piResumeCancelled": "O Pi cancelou a retomada da sessão. Tente de novo.",
  "error.provider.piSessionIdentity": "O Pi retornou uma sessão diferente. A sessão salva não foi substituída.",
  "error.provider.piExtensionFailed":
    "O Pi parou porque não conseguiu carregar uma extensão. Remova ou atualize essa extensão e tente de novo. {detail}",
  "error.provider.piThreadStopped":
    "O Pi parou inesperadamente antes de terminar este turno. Envie uma mensagem para continuar.",
  "error.provider.piModelInvalid": "Selecione um modelo do Pi que inclua seu provedor.",
  "error.provider.piToolInvalid": "A ferramenta retornou um resultado inválido.",
  "error.provider.piSignIn": "Use /login no Pi no computador anfitrião. Feche o Pi quando o login terminar.",
  "error.provider.museBusy": "A sessão do Muse está ocupada.",
  "error.provider.museStopped": "O cliente Muse não está rodando.",
  "error.provider.museUnexpectedProvider": "O Muse retornou um provedor de modelo inesperado.",
  "error.provider.museNoActiveTurn": "O Muse não tem um turno ativo para orientar.",
  "error.provider.museInvalidProtocol": "O Muse retornou uma resposta de protocolo inválida.",
  "error.provider.museNotStarted": "O Muse não iniciou.",
  "error.provider.museNativeWindows": "O Muse exige um executável nativo no Windows.",
  "error.provider.museStartTimeout": "A inicialização do Muse expirou.",
  "error.provider.museStartStopped": "O Muse parou durante a inicialização.",
  "error.provider.museProtocolVersion": "Versão do protocolo Muse não suportada.",
  "error.provider.museHistoryRequired": "O Muse precisa manter o histórico da sessão.",
  "error.provider.museRequestUnsupported": "Requisição de servidor Muse não suportada.",
  "error.provider.museConnectionFailed":
    "A conexão com o Muse falhou. Retome a conversa para recuperar o histórico salvo.",
  "error.provider.museUnknownSession": "Sessão Muse desconhecida.",
  "error.provider.museInvalidToolResult": "Resultado de ferramenta do OpenBot inválido.",
  "error.provider.museMcpRequired": "O Muse precisa suportar servidores MCP de sessão.",
  "error.provider.museSessionMismatch": "O Muse retornou uma sessão diferente.",
  "error.provider.museCompactRejected": "O Muse não aceitou a compactação.",
  "error.provider.museTurnMismatch": "O Muse retornou um turno diferente.",
  "error.provider.museHistoryMismatch": "O histórico do Muse cruzou sessões.",
  "error.provider.museRecoveryFailed": "O Muse não conseguiu recuperar os eventos faltantes.",
  "error.provider.museHistoryStalled": "O cursor de histórico do Muse não avançou.",
  "error.provider.museApprovalUnavailable": "O Muse não ofereceu esta resposta de aprovação.",
  "error.provider.museHistoryOwner": "O histórico do Muse pertence a outra sessão.",
  "error.provider.museHistoryMissing": "O Muse não retornou o histórico da sessão.",
  "error.provider.museEmptyInput": "O Muse precisa de texto ou uma imagem.",
  "error.provider.museMethodUnsupported": "O Muse não suporta {method}.",
  "error.provider.museTurnFailed": "O turno do Muse falhou.",
  "error.provider.museModelUnavailable":
    "O Muse não pode usar este modelo. O Muse pode não estar disponível no país onde este agente é executado, ou esta conta não tem acesso ao modelo. Escolha outro modelo e tente novamente.\n{detail}",
  "error.provider.museSavedKeyFailed":
    "O Muse não conseguiu concluir esta solicitação. O Muse usa a chave de API da Meta salva, não o seu login. Substitua a chave ou remova-a nas Configurações para usar o seu login.\n{detail}",
  "error.provider.museProfileUnsupported":
    "O Muse não consegue gerar um perfil sem acesso a ferramentas externas. Use outro provedor para gerar o perfil e depois selecione o Muse para o agente.",
  "error.provider.museAuthUnverified":
    "A autenticação do Muse não está verificada. Conecte-se no computador anfitrião ou defina uma chave de API da Meta.",
  "error.provider.museSignIn": "Entre no Muse no computador anfitrião para continuar.",
  "error.provider.inceptionSignIn": "Adicione uma chave de API da Inception para continuar.",
  "error.provider.deepseekSignIn": "Adicione uma chave de API da DeepSeek para continuar.",
  "error.provider.openrouterSignIn": "Adicione uma chave de API do OpenRouter para continuar.",
  "error.provider.terminalLoginFailed":
    "O terminal de login não pôde abrir. Abra a CLI do provedor neste computador anfitrião e entre por lá, depois atualize os provedores.",
  "error.provider.nativeArchiveInvalid": "O download do provedor não contém uma instalação válida.",
  "error.provider.nativeChecksum": "A instalação do provedor não passou na verificação de integridade.",
  "error.provider.registryUnavailable": "O registro ACP não está disponível. Tente de novo.",
  "error.provider.registryInvalid": "O registro ACP retornou dados inválidos.",
  "error.provider.registryMissing": "Este agente não está no registro ACP.",
  "error.provider.registryBusy": "Já há uma instalação em andamento para este agente.",
  "error.provider.registryCancelled": "A instalação do agente foi cancelada.",
  "error.provider.registryPrerequisite": "Instale {tool} no computador anfitrião antes de instalar este agente.",
  "error.provider.registryBindingChanged": "O agente personalizado mudou durante a instalação. Tente de novo.",
  "error.provider.registryInstallFailed": "A instalação do agente falhou. A instalação anterior permanece inalterada.",
  "error.provider.hermesInstallFailed": "O Hermes Agent não foi instalado. Tente de novo ou use o guia de instalação.",
  "error.provider.hermesNeedsGitCurl": "O Hermes Agent precisa de git e curl. Instale-os e tente de novo.",
  "error.provider.registryRemoveBusy":
    "Aguarde a instalação do agente e o trabalho ACP ativo terminarem antes de removê-lo.",
} as const satisfies PartialTranslation<typeof source>;
