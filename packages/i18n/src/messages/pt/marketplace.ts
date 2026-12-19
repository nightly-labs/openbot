import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/marketplace";

export const messages = {
  "marketplace.category.coding": "Desenvolvimento",
  "marketplace.category.design": "Design",
  "marketplace.category.dataAnalytics": "Dados e análises",
  "marketplace.category.documents": "Documentos",
  "marketplace.category.productivity": "Produtividade",
  "marketplace.category.research": "Pesquisa",
  "marketplace.category.automation": "Automação",
  "marketplace.category.other": "Demais",
  "marketplace.loadFailed": "Falha ao carregar o marketplace.",
  "marketplace.loading.skills": "Carregando as habilidades",
  "marketplace.loading.agents": "Carregando os agentes",
  "marketplace.noMatch.skills": "Nenhuma habilidade encontrada para esta busca.",
  "marketplace.noMatch.agents": "Nenhum agente encontrado para esta busca.",
  "marketplace.loadMore": "Ver mais",
  "marketplace.version": "Versão: {version}",
  "marketplace.title": "Marketplace",
  "marketplace.kinds": "Tipos de conteúdo do marketplace",
  "marketplace.tab.agents": "Agentes",
  "marketplace.tab.skills": "Habilidades",
  "marketplace.tab.dashboards": "Painéis",
  "marketplace.tab.themes": "Temas",
  "marketplace.description.dashboards": "Adicione uma página ao painel de um agente.",
  "marketplace.description.themes": "Altere as cores do OpenBot.",
  "marketplace.noMatch.dashboards": "Nenhum painel corresponde à busca.",
  "marketplace.noMatch.themes": "Nenhum tema corresponde à busca.",
  "marketplace.noMatch.showDashboards": { one: "Exibir {count} painel", other: "Exibir {count} painéis" },
  "marketplace.noMatch.showThemes": { one: "Exibir {count} tema", other: "Exibir {count} temas" },
  "marketplace.empty.dashboards": "O Marketplace ainda não tem painéis.",
  "marketplace.empty.themes": "O Marketplace ainda não tem temas.",
  "marketplace.community.title": "Comunidade",
  "marketplace.community.missing": "Este item não está mais disponível.",
  "marketplace.community.use": "Usar",
  "marketplace.community.useNamed": "Usar {name}",
  "marketplace.community.inUse": "Em uso",
  "marketplace.community.connect": "Conectar a {name}?",
  "marketplace.community.connectNotice":
    "Os agentes podem enviar dados para este servidor e usar as ferramentas dele. Só se conecte se confiar neste endereço.",
  "marketplace.community.submissions": "Seus envios",
  "marketplace.community.signIn": "Entre para enviar um item para análise.",
  "marketplace.community.refresh": "Atualizar envios",
  "marketplace.community.submit": "Enviar",
  "marketplace.community.submitTitle": "Enviar ao Marketplace",
  "marketplace.community.submitNotice":
    "O OpenBot analisa o conteúdo e seu nome de exibição e publica ambos após a aprovação. Remova os segredos e os dados privados antes de enviar.",
  "marketplace.community.submitReview": "Enviar para análise",
  "marketplace.community.edit": "Editar item",
  "marketplace.community.newVersion": "Nova versão",
  "marketplace.community.submitVersion": "Enviar versão",
  "marketplace.community.save": "Salvar e enviar",
  "marketplace.community.revise": "Fazer alterações",
  "marketplace.community.type": "Tipo",
  "marketplace.community.app": "App",
  "marketplace.community.name": "Nome",
  "marketplace.community.tagline": "Descrição curta",
  "marketplace.community.notes": "Alterações",
  "marketplace.community.endpoint": "URL do servidor MCP",
  "marketplace.community.urlHint":
    "Use um endereço HTTPS público sem credenciais, parâmetros de consulta ou fragmento.",
  "marketplace.community.markdown": "Markdown do painel",
  "marketplace.community.markdownHint": "Use texto, estatísticas e gráficos. Omita HTML, imagens e links de ação.",
  "marketplace.community.import": "Escolher arquivo",
  "marketplace.community.palette": "Escolher um tema salvo",
  "marketplace.community.themeFile": "Escolher arquivo de tema (.json)",
  "marketplace.community.versionHint": "Digite uma versão como 1.0.0.",
  "marketplace.community.review": "Progresso da análise",
  "marketplace.community.submitted": "Enviado",
  "marketplace.community.inReview": "Em análise",
  "marketplace.community.changesRequested": "Alterações solicitadas",
  "marketplace.community.listed": "Publicado",
  "marketplace.community.live": "A versão {version} continua disponível até o OpenBot aprovar a alteração.",
  "marketplace.community.versions": "Versões",
  "marketplace.community.preview.agent": "Gerente de lançamentos",
  "marketplace.community.preview.question": "As notas da versão estão prontas. Posso enviar agora?",
  "marketplace.community.preview.reply": "Sim, envie para a equipe.",
  "marketplace.community.preview.sent": "Enviadas para a equipe.",
  "marketplace.description.apps": "Conecte as ferramentas e os serviços com que seus agentes trabalham.",
  "marketplace.description.agents": "Agentes prontos, com instruções e habilidades próprias.",
  "marketplace.description.skills": "Instruções que ensinam a um agente uma tarefa ou uma ferramenta.",
  "marketplace.plugins.missing": "Este plugin não consta no catálogo do OpenBot.",
  "marketplace.agents.loadingDetail": "Carregando os detalhes do agente…",
  "marketplace.agents.skills": "Habilidades",
  "marketplace.agents.routines": "Rotinas",
  "marketplace.agents.routineInactive": "Desativada",
  "marketplace.agents.by": "por {name}",
  "marketplace.agents.routineCount": { one: "{count} rotina", other: "{count} rotinas" },
  "marketplace.agents.yours": "Seus agentes",
  "marketplace.agents.all": "Todos os agentes",
  "marketplace.agents.missing": "Este agente não está na loja.",
  "marketplace.agents.trust.reviewed": "Criado por outro usuário do OpenBot. O OpenBot o revisou antes da publicação.",
  "marketplace.agents.trust.reviewedBeforeAdd":
    "Criado por outro usuário do OpenBot. O OpenBot o revisou antes da publicação. Depois de adicionado, ele pode agir em seu nome.",
  "marketplace.agents.trust.pending": "Compartilhado pelo criador antes da revisão do OpenBot.",
  "marketplace.agents.trust.pendingBeforeAdd":
    "Compartilhado pelo criador antes da revisão do OpenBot. Depois de adicionado, ele pode agir em seu nome.",
  "marketplace.agents.source.pending": "Ainda não revisado",
  "marketplace.skill.loading": "Carregando a habilidade",
  "marketplace.try.readFailed": "O OpenBot não conseguiu ler as habilidades deste agente. Tente de novo.",
  "marketplace.try.enable": "Para testar esta habilidade, ative-a nas configurações do agente.",
  "marketplace.try.repair": "Para testar esta habilidade, repare-a nas configurações do agente.",
  "marketplace.try.update": "Para testar esta versão, atualize a habilidade.",
  "marketplace.try.composerUnavailable": "O campo de mensagem do agente está indisponível.",
  "marketplace.open": "Abrir {name}",
  "marketplace.tab.apps": "Apps",
  "marketplace.crumbs.label": "Local",
  "marketplace.search.label": "Pesquisar no marketplace",
  "marketplace.search.placeholder": "Pesquisar",
  "marketplace.installs": {
    one: "{installs} instalação",
    other: "{installs} instalações",
  },
  "marketplace.filter.clear": "Remover filtros",
  "marketplace.noMatch.apps": "Nenhum app encontrado para esta busca.",
  "marketplace.noMatch.filters": "Nenhum resultado com esses filtros.",
  "marketplace.noMatch.showAgents": {
    one: "Exibir {count} agente",
    other: "Exibir {count} agentes",
  },
  "marketplace.noMatch.showApps": {
    one: "Exibir {count} app",
    other: "Exibir {count} apps",
  },
  "marketplace.noMatch.showSkills": {
    one: "Exibir {count} habilidade",
    other: "Exibir {count} habilidades",
  },
  "marketplace.empty.agents": "Ainda não há agentes no marketplace.",
  "marketplace.empty.apps": "Ainda não há apps no marketplace.",
  "marketplace.empty.skills": "Ainda não há habilidades no marketplace.",
  "marketplace.properties.creator": "Autor",
  "marketplace.properties.category": "Categoria",
  "marketplace.properties.version": "Versão",
  "marketplace.properties.updated": "Atualizado em",
  "marketplace.properties.installs": "Instalações",
  "marketplace.agent.add": "Incluir",
  "marketplace.agent.addNamed": "Incluir {name}",
  "marketplace.agent.addAgent": "Incluir agente",
  "marketplace.agent.added": "Incluído",
  "marketplace.agent.updateAvailable": "Nova versão disponível",
  "marketplace.agent.update": "Atualizar",
  "marketplace.agent.openChat": "Abrir o chat",
  "marketplace.app.connect": "Conectar",
  "marketplace.app.reconnect": "Reconectar",
  "marketplace.app.connectNamed": "Conectar {name}",
  "marketplace.app.reconnectNamed": "Reconectar {name}",
  "marketplace.app.connected": "Conectado",
  "marketplace.app.attention": "Requer atenção",
  "marketplace.app.partialTitle": "{name} não está completo",
  "marketplace.app.partialDescription":
    "Alguns apps ou habilidades não estão instalados. Reconectar instala esses itens.",
  "marketplace.app.pausedTitle": "{name} está desativado",
  "marketplace.app.pausedDescription": "Os agentes não recebem as ferramentas de {name}. Reconectar ativa o app.",
  "marketplace.app.notConnected": "Desconectado",
  "marketplace.app.paused": "Pausado",
  "marketplace.app.custom": "Servidor MCP",
  "marketplace.app.githubTagline": "Repositórios, issues e pull requests",
  "marketplace.app.onePasswordTagline": "Entre em sites com os logins que você compartilha",
  "marketplace.app.slackTagline": "Menções e mensagens diretas no Slack",
  "marketplace.app.discordTagline": "Menções e mensagens diretas no Discord",
  "marketplace.app.telegramTagline": "Grupos e conversas diretas no Telegram",
  "marketplace.app.whatsappTagline": "Seu próprio chat e as pessoas que você permitir no WhatsApp",
  "marketplace.app.bitwardenTagline": "Entre em sites com logins de uma pasta compartilhada",
  "marketplace.app.protonPassTagline": "Entre em sites com logins de um cofre compartilhado",
  "marketplace.xApp.title": "X",
  "marketplace.xApp.tagline": "Responda a um post no X com @openbot_ e um agente faz o trabalho",
  "marketplace.xApp.description":
    "O X adiciona um agente, também chamado X, a este servidor. No X, responda a qualquer post e mencione @openbot_ com o que você quer: resumir, traduzir, rascunhar uma resposta, salvar uma nota ou criar um lembrete. A extensão OpenBot para Chrome lê o post e o envia ao agente X, e o X publica sua resposta normalmente. A resposta espera no chat do X no OpenBot. O agente X nunca publica, curte, segue nem envia mensagens no X.",
  "marketplace.xApp.developer": "OpenBot",
  "marketplace.xApp.notSetUp": "Não configurado",
  "marketplace.xApp.setUp": "Configurar",
  "marketplace.xApp.howTitle": "Como funciona",
  "marketplace.xApp.howReplyTitle": "Responda no X.",
  "marketplace.xApp.howReply":
    "Responda a qualquer post e mencione @openbot_ com o que você quer, por exemplo “@openbot_ resuma isto”.",
  "marketplace.xApp.howSendTitle": "A extensão envia.",
  "marketplace.xApp.howSend":
    "O OpenBot para Chrome lê o post e os posts acima dele e os envia ao agente X. O X publica sua resposta normalmente.",
  "marketplace.xApp.howWorkTitle": "O X faz o trabalho.",
  "marketplace.xApp.howWork": "A resposta espera no chat do X no OpenBot. Nada do OpenBot aparece no X.",
  "marketplace.xApp.agentTitle": "Agente",
  "marketplace.xApp.agentDescription": "O X responde em seu próprio chat a cada post que você envia do X.",
  "marketplace.xApp.extensionTitle": "No Chrome",
  "marketplace.xApp.extensionDescription": "O X funciona apenas pela extensão OpenBot para Chrome.",
  "marketplace.xApp.extensionName": "OpenBot para Chrome",
  "marketplace.xApp.extensionNote":
    "Abra o painel lateral dela e entre neste servidor. Ela só lê um post quando você responde com @openbot_.",
  "marketplace.xApp.getExtension": "Obter extensão",
  "marketplace.xApp.stepExtension": "Extensão",
  "marketplace.xApp.stepAgent": "Agente",
  "marketplace.xApp.next": "Avançar",
  "marketplace.xApp.extensionStepTitle": "Adicione o OpenBot ao Chrome",
  "marketplace.xApp.extensionStepDescription":
    "A extensão lê um post no X quando você responde com @openbot_ e o envia a este servidor.",
  "marketplace.xApp.extensionStepStore": "Abra a página do OpenBot na Chrome Web Store",
  "marketplace.xApp.extensionStepAdd": "Clique em “Usar no Chrome”",
  "marketplace.xApp.extensionStepSignIn": "Abra o painel lateral do OpenBot e entre neste servidor",
  "marketplace.xApp.agentStepTitle": "Adicione o agente X",
  "marketplace.xApp.agentStepDescription":
    "O X recebe os posts que você envia do X. O OpenBot o adiciona a este servidor.",
  "marketplace.xApp.agentDoesReceive": "Recebe cada post que você responde no X com @openbot_",
  "marketplace.xApp.agentDoesWork": "Resume, traduz, rascunha respostas, salva notas e cria lembretes",
  "marketplace.xApp.agentDoesNoPost": "Nunca publica no X: a resposta espera no chat dele",
  "marketplace.xApp.addAgent": "Adicionar agente",
  "marketplace.xApp.doneTitle": "O X está pronto",
  "marketplace.xApp.doneDescription": "Responda a um post no X e mencione @openbot_. A resposta espera no chat do X.",
  "marketplace.app.onePasswordCategory": "Gerenciamento de logins e credenciais",
  "marketplace.app.yourApps": "Seus aplicativos",
  "marketplace.app.off": "Desativado",
  "marketplace.app.addCustom": "Adicionar personalizado",
  "marketplace.app.server": "Servidor",
  "marketplace.app.command": "Comando",
  "marketplace.app.address": "Endereço",
  "marketplace.app.disconnect.title": "Desconectar {name}",
  "marketplace.app.disconnect.description":
    "Remove {name} e as habilidades dele deste computador. Você pode conectá-lo de novo depois.",
  "marketplace.app.disconnect.action": "Desconectar",
  "marketplace.app.remove.title": "Remover o servidor",
  "marketplace.app.remove.description":
    "Seus agentes não poderão mais usar este servidor. As configurações dele são excluídas.",
  "marketplace.app.remove.action": "Remover",
  "marketplace.app.remove.confirmTitle": "Remover {name}?",
  "marketplace.app.remove.keep": "Manter",
  "marketplace.app.replace.title": "Substituir {server}?",
  "marketplace.app.replace.description":
    "Você já tem um servidor chamado {server}, mas ele não é {name}. Substituir por {name}? O endereço e as chaves salvas dele serão excluídos.",
  "marketplace.app.replace.action": "Substituir",
  "marketplace.app.connection": "Conexão",
  "marketplace.app.access.use": "Pode usar",
  "marketplace.app.access.noAgents": "Nenhum agente",
  "marketplace.app.access.agentsOf": "Agentes que podem usar {name}",
  "marketplace.app.access.chooseAgents": "{name}: {summary}. Escolher agentes",
  "marketplace.app.access.level": "Acesso de {role} a {name}",
  "marketplace.app.setup.account": "Entre com sua conta do {name} no navegador.",
  "marketplace.app.setup.key": "Precisa de uma chave de API da sua conta do {name}.",
  "marketplace.app.setup.keySaved": "{field} fica em {host}.",
  "marketplace.app.account.removeDescription": "O OpenBot apaga o login desta conta em {host}.",
  "marketplace.app.setup.desktop": "Roda no app para desktop do {name} em {address}.",
  "marketplace.app.setup.desktopConnected": "Conectado a {address}.",
  "marketplace.app.setup.open": "Não precisa de login nem de chave.",
  "marketplace.app.blocked.update":
    "{host} usa uma versão antiga do OpenBot que não consegue conectar apps. Atualize o OpenBot em {host} ou peça ao dono para atualizar.",
  "marketplace.app.blocked.member":
    "Só um dono ou administrador de {host} pode conectar apps lá. Peça a um deles para conectar {name} ou para atualizar o OpenBot em {host}, para que membros possam conectar apps.",
  "marketplace.app.blocked.mac": "{name} só funciona em um Mac que executa o OpenBot.",
  "marketplace.app.connectAgain": "Conectar de novo",
  "marketplace.app.automation.askOnInstall": "Pedir acesso ao macOS na instalação",
  "marketplace.app.automation.title": "Acesso aos apps da Apple",
  "marketplace.app.automation.description":
    "O macOS mostra um pedido para cada app. Um app fechado abre por um momento e depois fecha.",
  "marketplace.app.automation.request": "Pedir acesso",
  "marketplace.app.automation.allowed": "Agora o OpenBot pode controlar todos os apps da Apple.",
  "marketplace.app.automation.refused":
    "O macOS não deu acesso a {apps}. Permita o OpenBot em Ajustes do Sistema › Privacidade e Segurança › Automação.",
  "marketplace.app.automation.failed": "O OpenBot não conseguiu perguntar ao macOS sobre {apps}. Tente de novo.",
  "marketplace.app.automation.app.calendar": "Calendário",
  "marketplace.app.automation.app.contacts": "Contatos",
  "marketplace.app.automation.app.mail": "Mail",
  "marketplace.app.automation.app.notes": "Notas",
  "marketplace.app.automation.app.reminders": "Lembretes",
  "marketplace.app.automation.app.messages": "Mensagens",
  "marketplace.app.automation.app.safari": "Safari",
  "marketplace.app.signInTitle": "Entre de novo no {name}",
  "marketplace.app.signInDescription":
    "{name} recusou o login salvo. Seus agentes não podem usá-lo até você entrar de novo.",
  "marketplace.plugin.aave.tagline": "Dados e transações da Aave",
  "marketplace.plugin.aave.description":
    "A Aave ajuda usuários a explorar mercados Aave V3 e V4 ao vivo, revisar posições de carteira e governança da DAO, simular ações de empréstimo e preparar transações não custodiais. Toda transação é retornada sem assinatura: o plugin lê os mercados e escreve a chamada, e a carteira fica com o usuário.",
  "marketplace.plugin.aave.app":
    "Mercados V3 e V4 ao vivo, posições de carteira, governança da DAO e transações preparadas, através de um servidor MCP.",
  "marketplace.plugin.aave.prompt.stablecoinYield": "Onde eu ganho mais com stablecoins na Aave agora?",
  "marketplace.plugin.aave.prompt.usdcRates": "O que paga mais por USDC agora, Aave V3 ou V4 na Ethereum?",
  "marketplace.plugin.aave.prompt.healthFactor":
    "Qual é o fator de saúde de 0x0a42b2f3a0d54157dbd7cc346335a4f1909fc02c e a que distância da liquidação?",
  "marketplace.plugin.t3Code.tagline": "Inicie e acompanhe tópicos do T3 Code",
  "marketplace.plugin.t3Code.description":
    "Os agentes iniciam tópicos do T3 Code nos seus projetos, esperam por eles e leem os resultados. O T3 Code decide o que o OpenBot pode fazer: Read only, Supervised ou Full access.",
  "marketplace.plugin.t3Code.app": "Tópicos, projetos e modelos de um ambiente do T3 Code.",
  "marketplace.plugin.t3Code.prompt.launch":
    "Inicie no meu projeto um tópico do T3 Code que corrija o teste com falha.",
  "marketplace.plugin.t3Code.prompt.wait":
    "Espere meus tópicos do T3 Code terminarem e diga quais precisam de resposta.",
  "marketplace.plugin.t3Code.prompt.list": "Quais tópicos do T3 Code estão em execução agora?",
  "marketplace.t3Code.steps": "Etapas",
  "marketplace.t3Code.step.where": "Local",
  "marketplace.t3Code.step.signIn": "Entrar",
  "marketplace.t3Code.step.agents": "Agentes",
  "marketplace.t3Code.where.title": "Onde o T3 Code é executado?",
  "marketplace.t3Code.where.description": "O OpenBot se conecta ao servidor MCP desse T3 Code.",
  "marketplace.t3Code.where.choice": "Onde o T3 Code é executado",
  "marketplace.t3Code.where.here": "Este computador",
  "marketplace.t3Code.where.server": "Servidor {name}",
  "marketplace.t3Code.where.found": "Encontrado",
  "marketplace.t3Code.where.looking": "Procurando",
  "marketplace.t3Code.where.notRunning": "Inativo",
  "marketplace.t3Code.where.foundHint": "{address} · versão {version}",
  "marketplace.t3Code.where.notRunningHint": "Abra o T3 Code neste computador para usá-lo aqui.",
  "marketplace.t3Code.where.notRunningServerHint": "Inicie o T3 Code em {name} para usá-lo lá.",
  "marketplace.t3Code.where.other": "Outro computador",
  "marketplace.t3Code.where.otherHint": "Use a URL MCP dele em T3 Code › Settings › Sharing & access.",
  "marketplace.t3Code.where.address": "URL MCP",
  "marketplace.t3Code.where.invalid": "Cole a URL MCP que o T3 Code mostra.",
  "marketplace.t3Code.where.notSecure":
    "O login precisa de um endereço https. Ative o T3 Connect no T3 Code e use a URL MCP dele.",
  "marketplace.t3Code.agents.title": "Escolha os agentes que usam o T3 Code",
  "marketplace.t3Code.agents.description":
    "Só esses agentes recebem as ferramentas do T3 Code. Você pode mudar isso depois nesta página.",
  "marketplace.t3Code.agents.label": "Agentes que podem usar o T3 Code",
  "marketplace.plugin.canva.tagline": "Designs, assets e exportações",
  "marketplace.plugin.canva.description":
    "O Canva permite criar e editar designs com palavras, pesquisar a própria biblioteca de designs, enviar e organizar assets, exportar no formato que um canal precisa e deixar comentários onde está o trabalho. Cada usuário entra com a própria conta Canva, e o agente pode fazer o que essa conta pode fazer.",
  "marketplace.plugin.canva.app":
    "Criação e edição de designs, busca na biblioteca, gestão de assets e marca, exportações e comentários, através de um servidor MCP.",
  "marketplace.plugin.canva.prompt.recentDesign": "Mostre meu design do Canva editado mais recentemente.",
  "marketplace.plugin.canva.prompt.socialResize":
    "Redimensione meu pôster de lançamento para o Instagram e exporte os dois como PNG.",
  "marketplace.plugin.canva.prompt.deckFromNotes":
    "Transforme estas notas de release em uma apresentação de seis slides no Canva.",
  "marketplace.plugin.linear.tagline": "Issues e triagem de projeto",
  "marketplace.plugin.linear.description":
    "O Linear permite que agentes listem issues atribuídas, façam triagem do backlog, atualizem status e rascunhem novas issues no espaço de trabalho da conta conectada. Cada usuário entra com a própria conta Linear pelo navegador.",
  "marketplace.plugin.linear.app":
    "Busca de issues, triagem, atualizações de status e criação de issues, através do servidor MCP do Linear com login pelo navegador.",
  "marketplace.plugin.linear.prompt.myWeek": "O que está atribuído a mim esta semana?",
  "marketplace.plugin.linear.prompt.backlog": "Faça triagem do backlog: o que está parado, bloqueado ou sem dono?",
  "marketplace.plugin.linear.prompt.newIssue":
    "Abra uma issue para o crash na fila de sincronização com passos de reprodução.",
  "marketplace.plugin.notion.tagline": "Docs e base de conhecimento",
  "marketplace.plugin.notion.description":
    "O Notion permite que agentes leiam e escrevam páginas, pesquisem o espaço de trabalho e mantenham notas de reunião e especificações onde a equipe já trabalha. Cada usuário entra com a própria conta Notion pelo navegador.",
  "marketplace.plugin.notion.app":
    "Busca, leitura e escrita de páginas e navegação no espaço de trabalho, através do servidor MCP do Notion com login pelo navegador.",
  "marketplace.plugin.notion.prompt.findSpec":
    "Encontre a especificação atual do lançamento e resuma as questões abertas.",
  "marketplace.plugin.notion.prompt.meetingNotes":
    "Transforme estes tópicos em uma nota de reunião estruturada no espaço da minha equipe.",
  "marketplace.plugin.notion.prompt.updateDoc": "Atualize o doc de onboarding com o novo checklist de release.",
  "marketplace.plugin.cobrain.tagline": "Memória compartilhada para seus agentes de IA",
  "marketplace.plugin.cobrain.description":
    "O Cobrain é uma memória em Markdown que toda IA conectada pode ler e escrever. Os agentes carregam o contexto de um cliente ou projeto antes de trabalhar, buscam notas e decisões anteriores e salvam o que aprendem, para que a próxima conversa comece onde a última terminou. Cada usuário entra na própria conta do Cobrain.",
  "marketplace.plugin.cobrain.app": "Leitura, busca e escrita de notas no seu cérebro do Cobrain, por um servidor MCP.",
  "marketplace.plugin.cobrain.prompt.startSession":
    "Carregue meu contexto do Cobrain para este projeto antes de começarmos.",
  "marketplace.plugin.cobrain.prompt.searchDecision":
    "Busque nas minhas notas do Cobrain o que decidimos sobre preços.",
  "marketplace.plugin.cobrain.prompt.saveNote": "Salve uma nota no Cobrain com o que fizemos hoje e o que falta.",
  "marketplace.plugin.honcho.tagline": "Sua memória em todas as ferramentas de IA",
  "marketplace.plugin.honcho.description":
    "O Honcho, da Plastic Labs, dá aos agentes uma memória de longo prazo sobre você que outras ferramentas de IA conectadas podem compartilhar. Os agentes salvam o que aprendem, e o Honcho raciocina sobre isso para criar um modelo das suas preferências, objetivos e formas de trabalhar. Os agentes fazem perguntas a ele antes de começar. Os agentes do OpenBot também têm sua própria memória; o Honcho é a memória que acompanha você em outras ferramentas. As mensagens que os agentes salvam vão para sua conta do Honcho.",
  "marketplace.plugin.honcho.app":
    "Salve e consulte memória de longo prazo nos seus espaços de trabalho do Honcho por um único servidor MCP.",
  "marketplace.plugin.honcho.prompt.recall":
    "Antes de começarmos, pergunte ao Honcho o que ele sabe sobre como gosto de trabalhar.",
  "marketplace.plugin.honcho.prompt.save": "Salve no Honcho as decisões desta conversa.",
  "marketplace.plugin.honcho.prompt.preferences":
    "O que o Honcho diz sobre meu estilo de escrita? Use isso neste rascunho.",
  "marketplace.plugin.honcho.hint.apiKey": "Crie uma chave em app.honcho.dev.",
  "marketplace.plugin.hindsight.tagline": "Memória que aprende com o tempo",
  "marketplace.plugin.hindsight.description":
    "O Hindsight, da Vectorize, dá aos agentes uma memória de longo prazo no Hindsight Cloud. Os agentes retêm fatos e eventos, recuperam-nos por significado, tempo e entidade, e refletem sobre eles para formar modelos mentais. As memórias ficam em bancos, e os agentes podem criar um banco para cada projeto ou pessoa. Os agentes do OpenBot também têm sua própria memória; o Hindsight é a memória que outras ferramentas de IA conectadas podem compartilhar. O que os agentes retêm vai para sua conta do Hindsight Cloud.",
  "marketplace.plugin.hindsight.app":
    "Retenha, recupere e reflita sobre memórias nos seus bancos do Hindsight Cloud por um único servidor MCP.",
  "marketplace.plugin.hindsight.prompt.recall":
    "Antes de começarmos, recupere do Hindsight o que sabemos sobre este projeto.",
  "marketplace.plugin.hindsight.prompt.retain":
    "Retenha no Hindsight as decisões e as perguntas em aberto desta conversa.",
  "marketplace.plugin.hindsight.prompt.reflect":
    "Reflita sobre minhas memórias no Hindsight: que padrões você vê no meu trabalho do último mês?",
  "marketplace.plugin.hindsight.hint.apiKey": "Crie uma chave na página Connect do Hindsight Cloud.",
  "marketplace.plugin.figma.tagline": "Designs e protótipos",
  "marketplace.plugin.figma.description":
    "O Figma permite que agentes leiam arquivos de design, inspecionem componentes, estilos e variáveis, e entreguem especificações de produção a engenheiros. Ele se conecta ao servidor MCP no app de desktop do Figma, neste computador. O servidor só lê designs por enquanto; suporte de escrita está em andamento.",
  "marketplace.plugin.figma.app":
    "Contexto de design, metadados, variáveis e screenshots, através do servidor MCP no app de desktop do Figma. Somente leitura por enquanto.",
  "marketplace.plugin.figma.prompt.handoff":
    "Faça o handoff do arquivo de checkout: liste telas, componentes e estilos.",
  "marketplace.plugin.figma.prompt.audit": "Audite este arquivo quanto a uso inconsistente de espaçamento e cores.",
  "marketplace.plugin.figma.prompt.assets": "Extraia os ícones de marketing em 2x para o pacote do app.",
  "marketplace.plugin.paper.tagline": "Canvas de design construído em HTML e CSS",
  "marketplace.plugin.paper.description":
    "O Paper permite que agentes leiam e escrevam o arquivo de design aberto no Paper Desktop: inspecionar artboards, seleções, estilos computados, JSX e tokens, e criar ou mudar frames, textos e estilos. Instale o Paper Desktop, abra-o uma vez e abra um arquivo antes de começar. O OpenBot inicia a CLI do Paper que o Paper Desktop instala. O Paper não precisa de chave. As ferramentas de escrita alteram o arquivo aberto, então revise cada escrita antes de aprová-la.",
  "marketplace.plugin.paper.app":
    "Lê e escreve o arquivo aberto do Paper Desktop, através do servidor MCP local que a CLI do Paper retransmite. Precisa do Paper Desktop com um arquivo aberto.",
  "marketplace.plugin.paper.prompt.implement":
    "Implemente o frame do Paper selecionado neste código, seguindo nossas convenções.",
  "marketplace.plugin.paper.prompt.codeToDesign":
    "Use os estilos deste repositório e desenhe uma página de configurações no Paper.",
  "marketplace.plugin.paper.prompt.tokens": "Liste os design tokens do arquivo Paper aberto e compare com nosso tema.",
  "marketplace.plugin.higgsfield.tagline": "Imagens, vídeos e áudio com IA",
  "marketplace.plugin.higgsfield.description":
    "O Higgsfield permite que agentes gerem imagens, vídeos, personagens e áudio com modelos do Higgsfield como Seedance, Kling, Veo e MiniMax Hailuo, consultem o saldo de créditos e naveguem pela Asset Library. Os resultados são salvos nos Assets do Higgsfield do usuário. Cada usuário entra na própria conta do Higgsfield pelo navegador. Cada geração usa créditos dessa conta na tarifa padrão, também em um plano ilimitado.",
  "marketplace.plugin.higgsfield.app":
    "Geração de imagens, vídeos e áudio, personagens, créditos e assets, pelo servidor MCP do Higgsfield com login no navegador.",
  "marketplace.plugin.higgsfield.prompt.credits": "Quantos créditos do Higgsfield eu tenho?",
  "marketplace.plugin.higgsfield.prompt.productShot":
    "Faça no Higgsfield uma foto de produto de uma caneca de cerâmica sobre uma mesa de madeira.",
  "marketplace.plugin.higgsfield.prompt.clip": "Faça no Higgsfield um vídeo de 5 segundos de ondas ao pôr do sol.",
  "marketplace.plugin.sunra.tagline": "Imagens, vídeos, áudio e 3D com IA",
  "marketplace.plugin.sunra.description":
    "O Sunra permite que agentes criem imagens, vídeos, áudio e modelos 3D com modelos como GPT Image, Nano Banana, Seedream, FLUX, Seedance, Kling e Veo, consultem o saldo de créditos e leiam os resultados. Os resultados vão para um projeto na conta do Sunra do usuário. Cada usuário entra na própria conta do Sunra pelo navegador. O Sunra informa primeiro o custo de cada geração e só gasta créditos dessa conta depois da confirmação.",
  "marketplace.plugin.sunra.app":
    "Geração de imagens, vídeos, áudio e 3D, créditos e resultados, pelo servidor MCP do Sunra com login no navegador.",
  "marketplace.plugin.sunra.prompt.balance": "Quantos créditos do Sunra eu tenho?",
  "marketplace.plugin.sunra.prompt.poster":
    "Faça no Sunra um pôster de uma feira noturna na chuva, em formato retrato.",
  "marketplace.plugin.sunra.prompt.clip":
    "Faça no Sunra um vídeo de 5 segundos de um barquinho de papel em um rio. Me diga o custo antes.",
  "marketplace.plugin.elevenlabs.tagline": "Fala, vozes e agentes de voz",
  "marketplace.plugin.elevenlabs.description":
    "O ElevenLabs permite que agentes transformem texto em fala, trabalhem com vozes e criem, testem e revisem agentes de voz do ElevenLabs e suas conversas. O áudio gerado volta como um link de download de curta duração. Cada usuário entra na própria conta do ElevenLabs pelo navegador, e cada geração usa créditos dessa conta.",
  "marketplace.plugin.elevenlabs.app":
    "Texto para fala, vozes e gestão de agentes de voz, pelo servidor MCP do ElevenLabs com login no navegador.",
  "marketplace.plugin.elevenlabs.prompt.speech":
    "Leia este parágrafo em voz alta com uma voz calma do ElevenLabs e me dê o áudio.",
  "marketplace.plugin.elevenlabs.prompt.agents": "Liste meus agentes de voz do ElevenLabs e a voz que cada um usa.",
  "marketplace.plugin.elevenlabs.prompt.conversations":
    "Resuma as últimas dez conversas do meu agente de voz de suporte.",
  "marketplace.plugin.appleApps.tagline": "Mail, Calendário e mais no seu Mac",
  "marketplace.plugin.appleApps.description":
    "Apple apps permite que agentes usem Mail, Calendário, Contatos, Lembretes, Notas, Mensagens e Safari neste Mac. Funciona somente no macOS. O OpenBot inicia o mcp-icloud, um servidor da comunidade que não é feito pela Apple nem pelo OpenBot. O servidor controla os apps com AppleScript, neste computador, e não precisa de conta nem de chave. Na instalação, o OpenBot pode pedir ao macOS acesso a todos esses apps de uma vez, com um pedido para cada app. Se você não fizer isso, o macOS pergunta na primeira vez que um agente usa um app. Para mudar isso depois, abra Ajustes do Sistema › Privacidade e Segurança › Automação. Os agentes podem enviar e-mails e iMessages, e alterar ou excluir eventos, contatos e lembretes, então revise cada gravação antes de aprová-la. O que as ferramentas leem, como o texto dos e-mails, vai para o provedor do modelo do agente.",
  "marketplace.plugin.appleApps.app":
    "Mail, Calendário, Contatos, Lembretes, Notas, Mensagens e Safari, pelo servidor local mcp-icloud. Requer macOS e acesso em Automação.",
  "marketplace.plugin.appleApps.prompt.unread": "Resuma meus e-mails não lidos de hoje no Apple Mail.",
  "marketplace.plugin.appleApps.prompt.today": "O que tem no meu Calendário da Apple hoje e amanhã?",
  "marketplace.plugin.appleApps.prompt.schedule":
    "Encontre o e-mail mais recente sobre a reunião do projeto e adicione a reunião ao meu calendário.",
  "marketplace.plugin.sentry.tagline": "Erros e triagem de crashes",
  "marketplace.plugin.sentry.description":
    "O Sentry permite que agentes pesquisem erros recentes, inspecionem stack traces e releases afetados, e resumam o que quebrou depois de um deploy. Cada usuário entra com a própria conta Sentry pelo navegador.",
  "marketplace.plugin.sentry.app":
    "Busca de erros, inspeção de issues e saúde de releases, através do servidor MCP do Sentry com login pelo navegador.",
  "marketplace.plugin.sentry.prompt.newErrors": "Quais erros novos apareceram desde o deploy de ontem?",
  "marketplace.plugin.sentry.prompt.topCrash": "Explique o principal crash do projeto mobile e sua causa provável.",
  "marketplace.plugin.sentry.prompt.releaseHealth": "Quão saudável está o release atual em comparação com o anterior?",
  "marketplace.plugin.gitlab.tagline": "Issues, merge requests e pipelines",
  "marketplace.plugin.gitlab.description":
    "O GitLab permite que agentes busquem projetos, leiam e criem issues, revisem e atualizem merge requests, leiam arquivos e commits do repositório e verifiquem pipelines e jobs de CI no GitLab.com. Cada usuário entra com a própria conta GitLab pelo navegador. Os agentes têm as mesmas permissões que o usuário: podem enviar commits, alterar issues e merge requests e fazer o merge deles. Para um GitLab auto-hospedado, adicione um servidor MCP com o endereço do seu GitLab seguido de /api/v4/mcp nas configurações de servidores MCP e entre por lá.",
  "marketplace.plugin.gitlab.app":
    "Projetos, issues, merge requests, repositórios e pipelines de CI, através do servidor MCP do GitLab com login pelo navegador.",
  "marketplace.plugin.gitlab.prompt.reviewQueue": "Quais merge requests esperam a minha revisão?",
  "marketplace.plugin.gitlab.prompt.failedPipeline": "Por que o último pipeline no branch padrão falhou?",
  "marketplace.plugin.gitlab.prompt.newIssue":
    "Abra uma issue para o crash na fila de sincronização com passos de reprodução.",
  "marketplace.plugin.vercel.tagline": "Deploys, logs de build e projetos",
  "marketplace.plugin.vercel.description":
    "O Vercel permite que agentes listem projetos e deploys recentes, leiam logs de build e de execução, e descubram por que um build falhou. Cada usuário entra com a própria conta Vercel pelo navegador e escolhe as equipes que os agentes podem usar. Nessas equipes, os agentes têm as mesmas permissões da conta do usuário. Eles também podem alterar variáveis de ambiente, domínios, registros DNS e deploys, e comprar domínios.",
  "marketplace.plugin.vercel.app":
    "Projetos, deploys, logs de build e de execução, através do servidor MCP do Vercel com login pelo navegador.",
  "marketplace.plugin.vercel.prompt.failedBuild": "Por que o último deploy de produção falhou?",
  "marketplace.plugin.vercel.prompt.recentDeployments": "Liste os deploys de hoje e o status de cada um.",
  "marketplace.plugin.vercel.prompt.runtimeErrors": "Quais rotas tiveram erros de execução na última hora?",
  "marketplace.plugin.cloudflare.tagline": "Workers, DNS, armazenamento e logs",
  "marketplace.plugin.cloudflare.description":
    "O Cloudflare permite que os agentes listem e gerenciem Workers, registros DNS, R2, D1 e KV pela API da Cloudflare, consultem logs dos Workers e pesquisem a documentação da Cloudflare. Cada pessoa entra na própria conta da Cloudflare pelo navegador. Na página de consentimento da Cloudflare, escolha Somente leitura: o padrão, Mínimo, não deixa os agentes ver Workers, logs nem registros DNS. Com permissões de gravação, os agentes podem implantar e excluir Workers, alterar registros DNS e mudar outras configurações da conta.",
  "marketplace.plugin.cloudflare.app":
    "Workers, DNS, armazenamento e logs, pelo servidor MCP da API da Cloudflare com login pelo navegador.",
  "marketplace.plugin.cloudflare.prompt.workers": "Quais Workers estão implantados na minha conta da Cloudflare?",
  "marketplace.plugin.cloudflare.prompt.errors": "Quais Workers da Cloudflare registraram erros na última hora?",
  "marketplace.plugin.cloudflare.prompt.dns": "Liste os registros DNS de cada zona na minha conta da Cloudflare.",
  "marketplace.plugin.supabase.tagline": "Bancos de dados, logs e edge functions",
  "marketplace.plugin.supabase.description":
    "O Supabase permite que os agentes listem projetos, executem SQL, leiam esquemas de tabelas e logs, verifiquem as recomendações de segurança e desempenho dos advisors, gerenciem edge functions e branches e pesquisem a documentação do Supabase. Cada usuário entra na própria conta do Supabase pelo navegador e escolhe uma organização. Os agentes têm acesso total: podem executar SQL que altera ou exclui dados, aplicar migrações, implantar edge functions e criar ou pausar projetos.",
  "marketplace.plugin.supabase.app":
    "Bancos de dados, logs e edge functions, pelo servidor MCP do Supabase com login no navegador.",
  "marketplace.plugin.supabase.prompt.projects": "Quais projetos estão na minha organização do Supabase?",
  "marketplace.plugin.supabase.prompt.tables": "Liste as tabelas e colunas do meu banco de dados do Supabase.",
  "marketplace.plugin.supabase.prompt.errors": "Quais erros meu projeto do Supabase registrou na última hora?",
  "marketplace.plugin.context7.tagline": "Documentação atual de bibliotecas",
  "marketplace.plugin.context7.description":
    "O Context7 busca documentação e referências de API atuais para bibliotecas e frameworks, então as respostas usam a versão que o projeto realmente roda. Não precisa de conta nem de chave.",
  "marketplace.plugin.context7.app":
    "Consulta de documentação atual de bibliotecas, através do servidor MCP do Context7 sem login.",
  "marketplace.plugin.context7.prompt.apiCheck": "Qual é a API atual para listas virtualizadas neste framework?",
  "marketplace.plugin.context7.prompt.migrate": "O que mudou entre a v2 e a v3 deste router?",
  "marketplace.plugin.context7.prompt.example": "Mostre um exemplo atual de upload de arquivos autenticado.",
  "marketplace.plugin.stripe.tagline": "Revisão de pagamentos e cobrança",
  "marketplace.plugin.stripe.description":
    "O Stripe permite que agentes consultem pagamentos, clientes e faturas, e rascunhem links de pagamento, na conta a que o usuário conectado tem acesso. Cada usuário entra com a própria conta Stripe pelo navegador.",
  "marketplace.plugin.stripe.app":
    "Consulta de pagamentos, clientes e faturas, através do servidor MCP do Stripe com login pelo navegador.",
  "marketplace.plugin.stripe.prompt.payment": "Consulte este pagamento e explique por que ele falhou.",
  "marketplace.plugin.stripe.prompt.customer": "Resuma as faturas deste cliente e o saldo em aberto.",
  "marketplace.plugin.stripe.prompt.link": "Rascunhe um link de pagamento para o plano Pro a 49 por mês.",
  "marketplace.plugin.revenuecat.tagline": "Assinaturas, produtos e paywalls",
  "marketplace.plugin.revenuecat.description":
    "O RevenueCat permite que os agentes leiam e alterem a configuração das suas assinaturas no app: apps, produtos, entitlements, offerings, pacotes, paywalls e experimentos. Os agentes também podem consultar clientes e suas compras, e ler gráficos e métricas. Uma chave de API secreta do RevenueCat vai em um cabeçalho Authorization. A chave dá acesso a um projeto. Com uma chave somente leitura, os agentes só podem ler. Com uma chave de escrita, os agentes podem enviar produtos para revisão na App Store, conceder entitlements a clientes e excluir pacotes, regras de segmentação e webhooks.",
  "marketplace.plugin.revenuecat.app":
    "Produtos, entitlements, offerings, paywalls e métricas, pelo servidor MCP do RevenueCat com uma chave de API secreta.",
  "marketplace.plugin.revenuecat.prompt.offerings": "Quais offerings e pacotes meu projeto do RevenueCat tem?",
  "marketplace.plugin.revenuecat.prompt.revenue":
    "Como minha receita e minhas assinaturas ativas no RevenueCat mudaram este mês?",
  "marketplace.plugin.revenuecat.prompt.customer":
    "Quais entitlements este cliente do RevenueCat tem, e quando eles expiram?",
  "marketplace.plugin.revenuecat.hint.apiKey":
    "No painel do RevenueCat, abra API keys no seu projeto e crie uma chave de API secreta. Uma chave somente leitura basta para ver os dados.",
  "marketplace.plugin.posthog.tagline": "Analytics de produto e flags",
  "marketplace.plugin.posthog.description":
    "O PostHog permite que agentes consultem eventos e funis, inspecionem feature flags e resumam o que mudou depois de um release. Uma chave de API pessoal das configurações do projeto vai em um header Authorization.",
  "marketplace.plugin.posthog.app":
    "Acesso a eventos, funis e feature flags, através do servidor MCP do PostHog com uma chave de API pessoal.",
  "marketplace.plugin.posthog.prompt.funnel": "Como está o funil de cadastro dos últimos 14 dias?",
  "marketplace.plugin.posthog.prompt.flag": "Quais feature flags estão ativas para este usuário?",
  "marketplace.plugin.posthog.prompt.release": "A ativação mudou depois do release da semana passada?",
  "marketplace.plugin.airtable.tagline": "Bases e registros",
  "marketplace.plugin.airtable.description":
    "O Airtable permite que agentes listem bases, leiam e atualizem registros, e resumam o conteúdo de tabelas. Uma chave de API da página da conta é passada ao servidor local como uma variável de ambiente.",
  "marketplace.plugin.airtable.app":
    "Listagem de bases e acesso a registros, através de um servidor MCP local com uma chave de API do Airtable.",
  "marketplace.plugin.airtable.prompt.bases": "A quais bases eu tenho acesso?",
  "marketplace.plugin.airtable.prompt.records": "Resuma a tabela de acompanhamento do lançamento.",
  "marketplace.plugin.airtable.prompt.update":
    "Marque as funcionalidades entregues como concluídas na base do roadmap.",
  "marketplace.plugin.firecrawl.tagline": "Extração e busca na web",
  "marketplace.plugin.firecrawl.description":
    "O Firecrawl permite que agentes raspem páginas, extraiam dados estruturados e pesquisem a web por uma única API. Uma chave de API do painel do Firecrawl é passada ao servidor local como uma variável de ambiente.",
  "marketplace.plugin.firecrawl.app":
    "Raspagem de páginas, extração e busca na web, através de um servidor MCP local com uma chave de API do Firecrawl.",
  "marketplace.plugin.firecrawl.prompt.scrape": "Extraia a tabela de preços desta página como dados estruturados.",
  "marketplace.plugin.firecrawl.prompt.research": "Pesquise os preços dos concorrentes e cite cada página de origem.",
  "marketplace.plugin.firecrawl.prompt.monitor": "O que mudou na nossa página de changelog este mês?",
  "marketplace.plugin.braveSearch.tagline": "Busca web privada",
  "marketplace.plugin.braveSearch.description":
    "O Brave Search permite que agentes pesquisem resultados web e locais sem rastreamento. Uma chave de API do painel da Brave Search API é passada ao servidor local como uma variável de ambiente.",
  "marketplace.plugin.braveSearch.app":
    "Busca web e local, através de um servidor MCP local com uma chave de API do Brave.",
  "marketplace.plugin.braveSearch.prompt.search": "O que os avaliadores estão dizendo sobre esta versão do framework?",
  "marketplace.plugin.braveSearch.prompt.news": "Encontre os anúncios de hoje nesta área de produto.",
  "marketplace.plugin.braveSearch.prompt.compare": "Compare estes dois fornecedores com fontes citadas.",
  "marketplace.plugin.obsidian.tagline": "Notas do seu cofre",
  "marketplace.plugin.obsidian.description":
    "O Obsidian permite que agentes pesquisem, leiam e escrevam as notas do seu cofre, para que o cofre seja a memória deles. O servidor local se conecta ao plugin Local REST API no app Obsidian deste computador. A chave de API do plugin é passada ao servidor local como uma variável de ambiente. Mantenha o Obsidian aberto enquanto os agentes o usam.",
  "marketplace.plugin.obsidian.app":
    "Pesquisa, leitura e edição de notas, por um servidor MCP local com a chave do plugin Local REST API.",
  "marketplace.plugin.obsidian.prompt.recall": "O que minhas notas dizem sobre as decisões deste projeto?",
  "marketplace.plugin.obsidian.prompt.save": "Salve esta decisão como uma nova nota no meu cofre.",
  "marketplace.plugin.obsidian.prompt.log": "Adicione um resumo do trabalho de hoje à minha nota Registro de trabalho.",
  "marketplace.plugin.obsidian.hint.apiKey": "No Obsidian, abra Settings > Local REST API e copie a chave de API.",
  "marketplace.plugin.resend.tagline": "E-mail transacional",
  "marketplace.plugin.resend.description":
    "O Resend permite que agentes enviem e-mails transacionais e verifiquem a entrega por uma única API. Uma chave de API do painel do Resend é passada ao servidor local como uma variável de ambiente.",
  "marketplace.plugin.resend.app":
    "Envio de e-mails e verificação de entrega, através de um servidor MCP local com uma chave de API do Resend.",
  "marketplace.plugin.resend.prompt.send": "Envie o rascunho do anúncio de lançamento para a lista beta.",
  "marketplace.plugin.resend.prompt.status": "O e-mail da fatura chegou ao cliente?",
  "marketplace.plugin.resend.prompt.template": "Rascunhe um e-mail de redefinição de senha para o novo fluxo.",
  "marketplace.plugin.omnisend.tagline": "Marketing por e-mail e SMS",
  "marketplace.plugin.omnisend.description":
    "O Omnisend permite que os agentes leiam relatórios de campanhas e formulários, encontrem contatos e segmentos, e criem e editem campanhas, automações, modelos de e-mail, formulários e produtos. Cada usuário se conecta com uma chave de API da própria conta do Omnisend. Os agentes podem fazer o que a chave permite, o que pode incluir enviar campanhas e excluir dados.",
  "marketplace.plugin.omnisend.app":
    "Campanhas, automações, contatos, segmentos, formulários e relatórios, pelo servidor MCP do Omnisend com uma chave de API.",
  "marketplace.plugin.omnisend.prompt.lastCampaign":
    "Como foram as campanhas da semana passada em comparação com a semana anterior?",
  "marketplace.plugin.omnisend.prompt.segment": "Quantos contatos há no segmento VIP e como ele mudou este mês?",
  "marketplace.plugin.omnisend.prompt.draftCampaign":
    "Crie um rascunho de campanha para a nova coleção, mas não a envie.",
  "marketplace.plugin.postiz.tagline": "Agendamento de redes sociais",
  "marketplace.plugin.omnisend.hint.apiKey": "No Omnisend, abra Store settings > API keys e crie uma chave.",
  "marketplace.plugin.postiz.description":
    "O Postiz permite que os agentes listem os seus canais de redes sociais e redijam, agendem e publiquem posts em mais de 30 redes, como X, LinkedIn, Instagram e TikTok. Os agentes também podem enviar mídia e criar imagens e vídeos com IA. Entre na sua conta do Postiz pelo navegador ou cole a chave de API de Settings › Developers no Postiz. Todos os planos em nuvem do Postiz incluem acesso à API. Os agentes podem publicar um post na hora, então revise cada post antes de aprová-lo.",
  "marketplace.plugin.postiz.app":
    "Canais, rascunhos, posts agendados e mídia, pelo servidor MCP do Postiz com login no navegador ou uma chave de API.",
  "marketplace.plugin.postiz.prompt.channels": "Quais canais de redes sociais estão conectados ao Postiz?",
  "marketplace.plugin.postiz.prompt.week": "Quais posts estão agendados para a próxima semana?",
  "marketplace.plugin.postiz.prompt.draft": "Redija um post no LinkedIn sobre a nossa nova versão, mas não o agende.",
  "marketplace.plugin.trypost.tagline": "Programação de redes sociais",
  "marketplace.plugin.trypost.description":
    "O TryPost permite que os agentes listem seus canais conectados e criem rascunhos, agendem, enfileirem e publiquem posts no X, LinkedIn, Instagram, Facebook, TikTok, YouTube, Threads, Bluesky, Mastodon, Pinterest e mais. Os agentes também podem ler análises, gerenciar ideias e aprovações e definir horários de publicação. Entre na sua conta do TryPost pelo navegador e escolha um espaço de trabalho. Os agentes podem publicar um post na hora, então revise cada post antes de aprová-lo.",
  "marketplace.plugin.trypost.app":
    "Canais, posts, fila, ideias e análises, pelo servidor MCP do TryPost com login pelo navegador.",
  "marketplace.plugin.trypost.prompt.week": "Que posts estão programados para esta semana?",
  "marketplace.plugin.trypost.prompt.draft":
    "Escreva um rascunho de post no LinkedIn sobre nossa nova versão, mas não o agende.",
  "marketplace.plugin.trypost.prompt.analytics": "Qual dos meus posts do mês passado teve mais engajamento?",
  "marketplace.plugin.composio.tagline": "Gmail, Slack, GitHub e mais de 1.000 apps",
  "marketplace.plugin.composio.description":
    "O Composio conecta seus agentes ao Gmail, Slack, GitHub e mais de 1.000 outros apps por um único servidor MCP. Entre com sua conta Composio. Quando um agente precisa de um app, ele pede que você o conecte.",
  "marketplace.plugin.composio.app":
    "Os apps que você conecta na sua conta Composio. Um agente pede que você conecte um app quando precisa dele.",
  "marketplace.plugin.composio.prompt.inbox": "Resuma meus e-mails não lidos e rascunhe respostas para os urgentes.",
  "marketplace.plugin.composio.prompt.handoff": "Publique um resumo deste pull request no canal da nossa equipe.",
  "marketplace.plugin.composio.prompt.apps": "Quais apps e ações você pode usar pelo Composio?",
  "marketplace.plugin.composio.hint.apiKey":
    "Use a chave do Composio Connect que começa com ck_. Ela fica na sua conta Composio, em Settings > Sessions & API Key. Uma chave de projeto que começa com ak_ não funciona aqui, porque precisa de um endereço de sessão próprio.",
  "marketplace.plugin.neon.tagline": "Projetos, branches e migrações de Postgres",
  "marketplace.plugin.neon.description":
    "O Neon permite que agentes listem projetos e branches, executem SQL, leiam esquemas de tabelas, testem mudanças de esquema em uma branch temporária, encontrem consultas lentas e pesquisem a documentação do Neon. Cada usuário entra com a própria conta Neon pelo navegador e pode escolher acesso somente leitura ao autorizar. Com acesso total, os agentes podem executar SQL que altera ou exclui dados, e criar, redefinir ou excluir branches, bancos de dados e projetos. O Neon recomenda seu servidor MCP para desenvolvimento e testes, não para bancos de dados de produção.",
  "marketplace.plugin.neon.app":
    "Projetos, branches, SQL e migrações de Postgres, através do servidor MCP do Neon com login pelo navegador.",
  "marketplace.plugin.neon.prompt.projects": "Quais projetos e branches existem na minha conta Neon?",
  "marketplace.plugin.neon.prompt.slowQueries":
    "Quais consultas são as mais lentas no meu banco de dados Neon, e por quê?",
  "marketplace.plugin.neon.prompt.migration":
    "Adicione um índice à tabela orders em uma branch temporária e me mostre o resultado antes de aplicá-lo.",
  "marketplace.plugin.prisma.tagline": "Bancos de dados Postgres, backups e apps do Compute",
  "marketplace.plugin.prisma.description":
    "O Prisma permite que agentes listem e criem bancos de dados Prisma Postgres, leiam esquemas, executem SQL, listem backups e os restaurem em um novo banco de dados, gerenciem buckets do Object Storage, leiam builds e logs do Compute, e pesquisem a documentação do Prisma. Cada usuário entra com a própria conta Prisma pelo navegador e seleciona um workspace. Os agentes têm acesso total: podem executar SQL que altera ou exclui dados, atualizar esquemas, excluir bancos de dados e buckets, e parar, reverter ou excluir deploys do Compute.",
  "marketplace.plugin.prisma.app":
    "Bancos de dados, SQL, backups e apps do Compute, através do servidor MCP do Prisma com login pelo navegador.",
  "marketplace.plugin.prisma.prompt.databases": "Quais bancos de dados existem no meu workspace do Prisma?",
  "marketplace.plugin.prisma.prompt.backups": "Mostre todos os backups disponíveis do meu banco de dados.",
  "marketplace.plugin.prisma.prompt.logs": "Mostre os logs de execução do meu deploy mais recente do Compute.",
  "marketplace.plugin.netlify.tagline": "Projetos, deploys e logs de requisições",
  "marketplace.plugin.netlify.description":
    "O Netlify permite que agentes listem projetos e deploys, leiam logs de requisições na edge, criem projetos e façam deploy de código em um projeto existente. Cada usuário entra com a própria conta Netlify pelo navegador. Os agentes têm o mesmo acesso da conta do usuário: podem alterar variáveis de ambiente, formulários e o acesso de visitantes, instalar ou remover extensões, e excluir envios de formulários e variáveis de ambiente.",
  "marketplace.plugin.netlify.app":
    "Projetos, deploys, logs de requisições e configurações do site, através do servidor MCP do Netlify com login pelo navegador.",
  "marketplace.plugin.netlify.prompt.latestDeploy":
    "Qual é o status do deploy mais recente de cada um dos meus projetos do Netlify?",
  "marketplace.plugin.netlify.prompt.errors": "Quais URLs do meu site retornaram erros de servidor no último dia?",
  "marketplace.plugin.netlify.prompt.deploy": "Faça o deploy desta pasta no meu projeto existente do Netlify.",
  "marketplace.plugin.railway.tagline": "Projetos, serviços e deploys",
  "marketplace.plugin.railway.description":
    "O Railway permite que agentes listem projetos e serviços, criem projetos, façam novo deploy de serviços e gerenciem feature flags. Os agentes também podem passar trabalho de várias etapas para o Railway Agent, que lê logs, descobre por que um deploy falhou, cria serviços e define variáveis. Cada usuário entra com a própria conta Railway pelo navegador e escolhe os workspaces e projetos que os agentes podem usar. Nesses projetos, os agentes têm acesso total: podem fazer deploy de alterações preparadas, excluir feature flags e alterar serviços, variáveis, bancos de dados e rede através do Railway Agent.",
  "marketplace.plugin.railway.app":
    "Projetos, serviços e deploys, através do servidor MCP do Railway com login pelo navegador.",
  "marketplace.plugin.railway.prompt.projects": "Quais projetos e serviços estão no meu workspace do Railway?",
  "marketplace.plugin.railway.prompt.crash": "Por que meu serviço de backend no Railway falha no deploy?",
  "marketplace.plugin.railway.prompt.redeploy": "Faça um novo deploy do serviço da API no meu projeto do Railway.",
  "marketplace.plugin.render.tagline": "Serviços, deploys e logs",
  "marketplace.plugin.render.description":
    "O Render permite que agentes listem workspaces e serviços, leiam logs, eventos e métricas, vejam o histórico de deploys, iniciem deploys e executem SQL somente leitura no Render Postgres. Uma chave de API do Render vai em um cabeçalho Authorization. A chave alcança todos os workspaces da conta do Render. Os agentes podem criar serviços web, sites estáticos, cron jobs, bancos de dados Postgres e instâncias Key Value, o que pode gerar custos, e podem substituir as variáveis de ambiente de um serviço. O servidor não pode excluir nenhum recurso.",
  "marketplace.plugin.render.app":
    "Serviços, deploys, logs e métricas, através do servidor MCP do Render com uma chave de API.",
  "marketplace.plugin.render.prompt.services": "Quais serviços estão no meu workspace do Render?",
  "marketplace.plugin.render.prompt.logs": "Quais erros meu serviço web no Render registrou na última hora?",
  "marketplace.plugin.render.prompt.deploy": "Por que o último deploy do meu serviço no Render falhou?",
  "marketplace.plugin.atlassian.tagline": "Itens de trabalho do Jira e páginas do Confluence",
  "marketplace.plugin.atlassian.description":
    "O Atlassian permite que agentes pesquisem e leiam itens de trabalho do Jira, páginas do Confluence e pull requests do Bitbucket, e criem ou atualizem itens de trabalho, páginas e comentários. Cada usuário entra com a própria conta Atlassian pelo navegador e aprova o acesso em uma tela de consentimento. Os agentes têm as mesmas permissões do usuário: podem alterar itens de trabalho e páginas, alterar as permissões das páginas e fazer merge de pull requests. As ferramentas que excluem dados do Jira ficam desativadas até que um administrador da organização as ative. Cada chamada de ferramenta consome créditos do Rovo.",
  "marketplace.plugin.atlassian.app":
    "Jira, Confluence e Bitbucket, através do servidor MCP da Atlassian com login pelo navegador.",
  "marketplace.plugin.atlassian.prompt.assigned": "Quais itens de trabalho abertos do Jira estão atribuídos a mim?",
  "marketplace.plugin.atlassian.prompt.releasePage":
    "Encontre a página do Confluence sobre o nosso processo de release e resuma-a.",
  "marketplace.plugin.atlassian.prompt.newItem":
    "Crie um item de trabalho do Jira para o bug de login com os passos para reproduzir.",
  "marketplace.plugin.todoist.tagline": "Tarefas, projetos e lembretes",
  "marketplace.plugin.todoist.description":
    "O Todoist permite que agentes encontrem tarefas por data, texto, etiqueta ou filtro, adicionem e reagendem tarefas e gerenciem projetos, seções, etiquetas, comentários e lembretes. Cada usuário entra na própria conta do Todoist pelo navegador. Os agentes têm acesso de leitura e escrita: podem alterar, concluir e excluir tarefas, projetos e outros itens.",
  "marketplace.plugin.todoist.app":
    "Tarefas, projetos e lembretes, através do servidor MCP do Todoist com login pelo navegador.",
  "marketplace.plugin.todoist.prompt.today": "Quais tarefas do Todoist vencem hoje?",
  "marketplace.plugin.todoist.prompt.capture": "Adicione estes itens de ação à minha Caixa de Entrada do Todoist.",
  "marketplace.plugin.todoist.prompt.overdue": "Mova minhas tarefas atrasadas do Todoist para amanhã.",
  "marketplace.plugin.ticktick.tagline": "Tarefas, listas, hábitos e foco",
  "marketplace.plugin.ticktick.description":
    "O TickTick permite que agentes pesquisem e filtrem tarefas, adicionem e alterem tarefas, e gerenciem listas, seções, pastas, etiquetas e comentários. Os agentes também podem ler e alterar hábitos e registros de foco, e ler eventos dos calendários conectados ao TickTick. Cada usuário entra na própria conta do TickTick pelo navegador. Os agentes recebem acesso de leitura e escrita: podem concluir, mover e excluir tarefas, e excluir etiquetas e registros de foco.",
  "marketplace.plugin.ticktick.app":
    "Tarefas, listas, hábitos e registros de foco, pelo servidor MCP do TickTick com login no navegador.",
  "marketplace.plugin.ticktick.prompt.today": "Quais tarefas do TickTick vencem hoje?",
  "marketplace.plugin.ticktick.prompt.capture": "Adicione estes itens de ação à minha Caixa de entrada do TickTick.",
  "marketplace.plugin.ticktick.prompt.week": "Quais tarefas do TickTick eu concluí na semana passada?",
  "marketplace.plugin.trello.tagline": "Quadros, listas e cartões",
  "marketplace.plugin.trello.description":
    "O Trello permite que os agentes pesquisem e leiam quadros, listas, cartões, checklists e comentários, criem quadros e cartões, movam listas e cartões, marquem cartões como concluídos e adicionem checklists, comentários e etiquetas. Os agentes também podem ler e adicionar cartões na Caixa de Entrada do Trello do usuário e ler eventos do Planner, que podem vir de um calendário Google ou Outlook conectado. Cada usuário entra na própria conta do Trello pelo navegador e escolhe as áreas de trabalho em uma tela de consentimento. Os agentes têm as mesmas permissões que o usuário nessas áreas de trabalho. Eles podem arquivar cartões e listas, mas o servidor não pode excluir nada de forma permanente.",
  "marketplace.plugin.trello.app": "Quadros, listas e cartões, pelo servidor MCP do Trello com login no navegador.",
  "marketplace.plugin.trello.prompt.myCards": "Quais cartões do Trello estão atribuídos a mim?",
  "marketplace.plugin.trello.prompt.board": "Resuma o que está em andamento no meu quadro do Trello.",
  "marketplace.plugin.trello.prompt.newCards": "Adicione estes itens de ação como cartões ao meu quadro do Trello.",
  "marketplace.plugin.gmail.tagline": "Pesquisa de e-mails, rascunhos e marcadores",
  "marketplace.plugin.gmail.description":
    "O Gmail permite que os agentes pesquisem e leiam conversas e mensagens de e-mail, escrevam rascunhos, adicionem e removam marcadores, criem marcadores, movam e-mails para a lixeira e os restaurem, e marquem e-mails como spam. Os agentes enviam e-mails só com aprovação: eles escrevem um rascunho, o OpenBot mostra os destinatários, o assunto e o texto, e o e-mail só sai quando o dono do servidor ou um administrador toca em Enviar. Os agentes não podem excluir e-mails permanentemente. Este é o servidor MCP oficial do Google para o Gmail, em Developer Preview. Cada usuário entra na própria conta do Google pelo navegador e aprova o acesso na tela de consentimento do Google. O OpenBot tem o próprio app de login do Google, então o usuário não precisa configurar o Google Cloud. Um e-mail de outra pessoa pode conter instruções para o agente, então confira o que o agente faz depois de ler e-mails não confiáveis.",
  "marketplace.plugin.gmail.app":
    "Pesquisa de e-mails, rascunhos, marcadores e lixeira, pelo servidor MCP do Gmail do Google com login no navegador.",
  "marketplace.plugin.gmail.prompt.unread": "Resuma meus e-mails não lidos de hoje.",
  "marketplace.plugin.gmail.prompt.thread":
    "Adicione o marcador Newsletters às newsletters não lidas desta semana e mova-as para a lixeira.",
  "marketplace.plugin.gmail.prompt.draft": "Escreva um rascunho de resposta ao e-mail mais recente do meu gestor.",
  "marketplace.plugin.googleDrive.tagline": "Pesquise, leia e adicione arquivos",
  "marketplace.plugin.googleDrive.description":
    "O Google Drive permite que os agentes pesquisem arquivos, listem arquivos recentes, leiam o conteúdo e os detalhes de arquivos, vejam quem tem acesso a um arquivo e criem e copiem arquivos. Os agentes podem ler todos os arquivos que o usuário pode abrir. Eles podem criar arquivos e copiar qualquer arquivo que possam ler. O servidor do Drive do Google não tem nenhuma ferramenta que altere, mova ou exclua um arquivo. Este é o servidor MCP oficial do Google para o Google Drive, em Developer Preview. Cada usuário entra na própria conta do Google pelo navegador e aprova o acesso na tela de consentimento do Google. O OpenBot tem o próprio app de login do Google, então o usuário não precisa configurar o Google Cloud. Um arquivo de outra pessoa pode conter instruções para o agente, então confira o que o agente faz depois de ler um arquivo não confiável.",
  "marketplace.plugin.googleDrive.app":
    "Pesquisa, leitura e criação de arquivos, pelo servidor MCP do Drive do Google com login no navegador.",
  "marketplace.plugin.googleDrive.prompt.find": "Encontre o plano de marketing no meu Google Drive e resuma.",
  "marketplace.plugin.googleDrive.prompt.recent": "Liste os arquivos que usei mais recentemente no Google Drive.",
  "marketplace.plugin.googleDrive.prompt.access":
    "Faça uma cópia do arquivo do orçamento no meu Google Drive para o próximo ano.",
  "marketplace.plugin.googleDocs.tagline": "Leia e edite documentos",
  "marketplace.plugin.googleDocs.description":
    "O Google Docs permite que os agentes leiam documentos e alterem o conteúdo deles. Os agentes podem ler todos os documentos que o usuário pode abrir e editar os documentos que o usuário pode editar. Este é o servidor MCP oficial do Google para o Google Docs, em Developer Preview. Cada usuário entra na própria conta do Google pelo navegador e aprova o acesso na tela de consentimento do Google. O OpenBot tem o próprio app de login do Google, então o usuário não precisa configurar o Google Cloud. Um documento de outra pessoa pode conter instruções para o agente, então confira o que o agente faz depois de ler um documento não confiável.",
  "marketplace.plugin.googleDocs.app":
    "Leitura e edição de documentos, pelo servidor MCP do Docs do Google com login no navegador.",
  "marketplace.plugin.googleDocs.prompt.summarize":
    "Resuma as perguntas em aberto no meu documento do plano de lançamento.",
  "marketplace.plugin.googleDocs.prompt.edit":
    "Adicione um resumo curto no início do meu documento de notas da reunião.",
  "marketplace.plugin.googleDocs.prompt.review":
    "Encontre frases pouco claras no meu documento de proposta de projeto.",
  "marketplace.plugin.googleSheets.tagline": "Leia e atualize planilhas",
  "marketplace.plugin.googleSheets.description":
    "O Google Sheets permite que os agentes leiam planilhas e valores de células, escrevam valores e fórmulas, adicionem linhas e colunas e alterem planilhas. Os agentes podem ler todas as planilhas que o usuário pode abrir e alterar as planilhas que o usuário pode editar. Este é o servidor MCP oficial do Google para o Google Sheets, em Developer Preview. Cada usuário entra na própria conta do Google pelo navegador e aprova o acesso na tela de consentimento do Google. O OpenBot tem o próprio app de login do Google, então o usuário não precisa configurar o Google Cloud. Uma planilha de outra pessoa pode conter instruções para o agente, então confira o que o agente faz depois de ler uma planilha não confiável.",
  "marketplace.plugin.googleSheets.app":
    "Valores, fórmulas e atualizações de planilhas, pelo servidor MCP do Sheets do Google com login no navegador.",
  "marketplace.plugin.googleSheets.prompt.summarize": "Resuma os totais da minha planilha de orçamento.",
  "marketplace.plugin.googleSheets.prompt.addRows":
    "Adicione estas despesas como novas linhas na minha planilha de despesas.",
  "marketplace.plugin.googleSheets.prompt.formula":
    "Adicione à minha planilha de vendas uma coluna com o total de cada linha.",
  "marketplace.plugin.googleSlides.tagline": "Ler e editar apresentações",
  "marketplace.plugin.googleSlides.description":
    "O Google Slides permite que os agentes leiam apresentações, slides e miniaturas de slides, e alterem o conteúdo de uma apresentação: adicionar, alterar e excluir slides, texto, formas e imagens. Os agentes podem ler todas as apresentações que o usuário pode abrir e editar as apresentações que o usuário pode editar. O servidor do Slides do Google não tem nenhuma ferramenta que crie ou exclua uma apresentação. Este é o servidor MCP oficial do Google para o Google Slides, que está em Developer Preview. Cada usuário entra na própria conta do Google pelo navegador e aprova o acesso na página de consentimento do Google. O OpenBot tem o próprio app de login do Google, então o usuário não precisa configurar o Google Cloud. Uma apresentação de outra pessoa pode conter instruções para o agente, então confira o que o agente faz depois de ler uma apresentação não confiável.",
  "marketplace.plugin.googleSlides.app":
    "Leitura e edição de apresentações, pelo servidor MCP do Slides do Google com login no navegador.",
  "marketplace.plugin.googleSlides.prompt.summary": "Resuma minha apresentação de revisão trimestral slide por slide.",
  "marketplace.plugin.googleSlides.prompt.agenda":
    "Adicione um slide de pauta depois do slide de título da minha apresentação para a reunião da equipe.",
  "marketplace.plugin.googleSlides.prompt.typos":
    "Encontre e corrija os erros de ortografia na minha apresentação de lançamento do produto.",
  "marketplace.plugin.googleCalendar.tagline": "Eventos, agendas e horários livres",
  "marketplace.plugin.googleCalendar.description":
    "O Google Calendar permite que os agentes listem agendas, leiam e pesquisem eventos, encontrem horários em que as pessoas estão livres, criem, alterem e excluam eventos e respondam a convites. Este é o servidor MCP oficial do Google para o Google Calendar, em Developer Preview. Cada usuário entra na própria conta do Google pelo navegador e aprova o acesso na tela de consentimento do Google. O OpenBot tem o próprio app de login do Google, então o usuário não precisa configurar o Google Cloud. Um evento de outra pessoa pode conter instruções para o agente, então confira o que o agente faz depois de ler um evento não confiável.",
  "marketplace.plugin.googleCalendar.app":
    "Agendas, eventos e horários livres, pelo servidor MCP do Calendar do Google com login no navegador.",
  "marketplace.plugin.googleCalendar.prompt.today": "O que tenho hoje no meu Google Calendar?",
  "marketplace.plugin.googleCalendar.prompt.week": "Resuma minhas reuniões desta semana.",
  "marketplace.plugin.googleCalendar.prompt.freeTime":
    "Encontre uma hora livre na próxima semana e adicione uma reunião com o Alex à minha agenda.",
  "marketplace.plugin.clickup.tagline": "Tarefas, documentos e novidades do time",
  "marketplace.plugin.clickup.description":
    "O ClickUp permite que os agentes pesquisem tarefas, documentos, comentários e chat, criem e atualizem tarefas, listas e documentos, publiquem comentários, enviem mensagens de chat e registrem o tempo. Cada pessoa entra na própria conta do ClickUp pelo navegador. Os agentes recebem as mesmas permissões da pessoa. Eles podem mover tarefas para a lixeira e excluir comentários.",
  "marketplace.plugin.clickup.app":
    "Tarefas, documentos, comentários, chat e controle de tempo, pelo servidor MCP do ClickUp com login pelo navegador.",
  "marketplace.plugin.clickup.prompt.findTasks":
    "Encontre minhas tarefas abertas do ClickUp com prazo para esta semana.",
  "marketplace.plugin.clickup.prompt.createTask":
    "Crie uma tarefa no ClickUp para estes itens de ação e atribua a mim.",
  "marketplace.plugin.clickup.prompt.summarizeDoc":
    "Encontre a atualização mais recente do projeto no ClickUp e resuma as questões em aberto.",
  "marketplace.plugin.coinbase.tagline": "Preços de cripto, carteiras e negociação",
  "marketplace.plugin.coinbase.description":
    "A Coinbase permite que agentes leiam preços, saldos, carteiras, ordens e taxas no Coinbase Advanced Trade, visualizem e enviem ordens, convertam entre ativos e movam fundos entre carteiras. Cada usuário entra na própria conta Coinbase pelo navegador. Os agentes têm as mesmas permissões do usuário. Ordens e conversões usam fundos reais, e os agentes podem pagar solicitações x402 com o saldo em USDC.",
  "marketplace.plugin.coinbase.app":
    "Preços, saldos, carteiras, ordens e conversões, pelo servidor MCP da Coinbase com login no navegador.",
  "marketplace.plugin.coinbase.prompt.balances": "Quais são meus saldos na Coinbase em cada carteira?",
  "marketplace.plugin.coinbase.prompt.price": "Mostre o preço de BTC-USD na Coinbase e como ele variou nesta semana.",
  "marketplace.plugin.coinbase.prompt.previewOrder":
    "Visualize uma compra a mercado de 50 USD em ETH na Coinbase. Não envie a ordem.",
  "marketplace.plugin.robinhood.tagline": "Contas de corretagem e negociação por agentes",
  "marketplace.plugin.robinhood.description":
    "A Robinhood permite que agentes leiam as contas, posições, saldos, histórico de transações e listas de observação de um cliente Robinhood, leiam dados de mercado e enviem ordens de ações, opções e cripto. Cada usuário entra na própria conta Robinhood pelo navegador. No primeiro login, a Robinhood pede ao usuário que abra uma conta Agentic separada. Os agentes só podem negociar nessa conta e, por padrão, enviam ordens sem pedir ao usuário que aprove cada uma.",
  "marketplace.plugin.robinhood.app":
    "Contas, posições, dados de mercado e negociações, pelo servidor MCP da Robinhood com login no navegador.",
  "marketplace.plugin.robinhood.prompt.positions": "Resuma minhas posições na Robinhood e como elas variaram hoje.",
  "marketplace.plugin.robinhood.prompt.watchlist":
    "Como cada ação da minha lista de observação na Robinhood variou nesta semana?",
  "marketplace.plugin.robinhood.prompt.agenticCash": "Quanto dinheiro há na minha conta Agentic da Robinhood?",
  "marketplace.plugin.huggingface.tagline": "Modelos, datasets e artigos no Hub",
  "marketplace.plugin.huggingface.description":
    "O Hugging Face permite que agentes pesquisem modelos, datasets, Spaces, coleções e artigos no Hugging Face Hub, leiam model cards e arquivos de repositórios, vejam uma prévia de datasets e pesquisem na documentação do Hugging Face. Ele usa dados públicos do Hub e não precisa de conta nem de chave. As ferramentas apenas leem: os agentes não podem criar repositórios nem executar jobs.",
  "marketplace.plugin.huggingface.app":
    "Busca de modelos, datasets, Spaces, artigos e documentação, através do servidor MCP do Hugging Face sem login.",
  "marketplace.plugin.huggingface.prompt.models":
    "Encontre modelos abertos pequenos de reconhecimento de fala no Hugging Face.",
  "marketplace.plugin.huggingface.prompt.papers": "Quais artigos estão em alta no Hugging Face hoje?",
  "marketplace.plugin.huggingface.prompt.dataset":
    "Encontre um dataset de séries temporais de clima e mostre as colunas dele.",
  "marketplace.auth.apiKey": "Chave de API",
  "marketplace.auth.personalApiKey": "Chave de API pessoal",
  "marketplace.auth.createKey": "Criar uma chave",
  "marketplace.skill.doc": "SKILL.md",
  "marketplace.try.in": "Experimentar em {name}",
  "marketplace.skills.yours": "Suas habilidades",
  "marketplace.skills.seeAll": "Ver tudo",
  "marketplace.skills.seeAllName": "Ver tudo: {name}",
  "marketplace.skills.none": "Nenhum agente tem uma habilidade ainda.",
  "marketplace.skills.noneHint": "Uma habilidade ensina uma tarefa a um agente. Adicione uma abaixo ou crie a sua.",
  "marketplace.skills.sourceLabel": "Origem",
  "marketplace.skills.source.all": "Todas",
  "marketplace.skills.source.verified": "Verificadas",
  "marketplace.skills.source.public": "Públicas",
  "marketplace.skills.source.verifiedLong": "Verificada pelo OpenBot",
  "marketplace.skills.source.publicLong": "Revisada pelo OpenBot",
  "marketplace.skills.sortLabel": "Ordenar",
  "marketplace.skills.sortName": "Ordenar: {name}",
  "marketplace.skills.sort.installs": "Mais usadas",
  "marketplace.skills.sort.updated": "Atualizadas recentemente",
  "marketplace.skills.sort.name": "Nome",
  "marketplace.skills.featured": "Destaques",
  "marketplace.skills.all": "Todas as habilidades",
  "marketplace.skills.count": { one: "{count} habilidade", other: "{count} habilidades" },
  "marketplace.skills.searchIn": "Pesquisar em {name}",
  "marketplace.skills.missing": "Esta habilidade não está na loja.",
  "marketplace.skills.state.off": "Desativada",
  "marketplace.skills.state.repair": "Precisa de reparo",
  "marketplace.skills.state.update": "Atualização disponível",
  "marketplace.skills.state.modified": "Alterada por você",
  "marketplace.skills.stateOn": "{state} em {agents}",
  "marketplace.skills.version": "Versão {version}",
  "marketplace.skills.origin.local": "Criada neste computador",
  "marketplace.skills.origin.workspace": "Na pasta deste agente",
  "marketplace.skills.origin.marketplace": "Da loja · versão {version}",
  "marketplace.skills.origin.github": "Do GitHub · {repository}",
  "marketplace.skills.github.search": "Busque ou cole um link do GitHub",
  "marketplace.skills.github.reading": "Procurando habilidades no repositório",
  "marketplace.skills.github.trust":
    "O OpenBot não revisou as habilidades do GitHub. Leia uma habilidade antes de adicioná-la.",
  "marketplace.skills.github.source": "GitHub · {repository} no commit {commit}",
  "marketplace.skills.github.open": "GitHub",
  "marketplace.skills.github.openName": "Abrir {repository} no GitHub",
  "marketplace.skills.status.notAdded": "Não adicionada",
  "marketplace.skills.status.on": "Ativada em {agents}",
  "marketplace.skills.agentCount": { one: "{count} agente", other: "{count} agentes" },
  "marketplace.skills.allAgents": "todos os agentes",
  "marketplace.skills.agentsTitle": "Agentes · {total}",
  "marketplace.skills.agents.search": "Pesquisar agentes",
  "marketplace.skills.agents.searchName": "Pesquisar os agentes com {name}",
  "marketplace.skills.agents.noMatch": "Nenhum agente corresponde a “{query}”.",
  "marketplace.skills.agents.removeAll": "Remover todos",
  "marketplace.skills.agents.removeAllName": {
    one: "Remover {name} de {count} agente",
    other: "Remover {name} de todos os {count} agentes",
  },
  "marketplace.skills.agent.toggle": "{name} para {agent}",
  "marketplace.skills.agent.remove": "Remover",
  "marketplace.skills.agent.removeName": "Remover {name} de {agent}",
  "marketplace.skills.add": "Adicionar",
  "marketplace.skills.addName": "Adicionar {name} a agentes",
  "marketplace.skills.addToAgents": "Adicionar a agentes",
  "marketplace.skills.onOf": "Ativada em {have} de {total}",
  "marketplace.skills.chooseAgents": "{name} está em {agents}. Escolher agentes",
  "marketplace.skills.dialog.list": "Agentes com {name}",
  "marketplace.skills.dialog.search": { one: "Pesquisar {count} agente", other: "Pesquisar {count} agentes" },
  "marketplace.skills.dialog.all": { one: "{count} agente", other: "Todos os {count} agentes" },
  "marketplace.skills.dialog.allMatches": { one: "{count} resultado", other: "Todos os {count} resultados" },
  "marketplace.skills.dialog.checked": "{checked} de {total}",
  "marketplace.skills.dialog.save": "Salvar",
  "marketplace.skills.dialog.saveBoth": "Salvar: adicionar {added}, remover {removed}",
  "marketplace.skills.dialog.addTo": "Adicionar a {agents}",
  "marketplace.skills.dialog.removeFrom": "Remover de {agents}",
  "marketplace.skills.dialog.full": "Limite de habilidades atingido",
  "marketplace.skills.dialog.unread": "Habilidades não lidas",
  "marketplace.skills.local.gone": "Nenhum agente tem esta habilidade agora.",
  "marketplace.skills.library.deleteTitle": "Excluir da biblioteca",
  "marketplace.skills.library.deleteDescription":
    "Exclui esta habilidade da biblioteca de habilidades. Os agentes que a têm também a perdem.",
  "marketplace.skills.library.confirmTitle": 'Excluir "{name}"?',
  "marketplace.skills.library.confirmDescription":
    "Isto exclui a habilidade da biblioteca de habilidades. Não é possível desfazer.",
  "marketplace.skills.library.confirm": "Excluir habilidade",
  "marketplace.skills.library.removedFrom": { one: "Removida de {count} agente", other: "Removida de {count} agentes" },
  "marketplace.skills.library.unused": "Em nenhum agente",
  "marketplace.skills.library.selectAll": "Selecionar tudo",
  "marketplace.skills.library.deleteCount": { one: "Excluir {count}", other: "Excluir {count}" },
  "marketplace.skills.library.select": "Selecionar {name}",
  "marketplace.skills.library.toDelete": "Habilidades a excluir",
  "marketplace.skills.library.confirmManyTitle": {
    one: "Excluir {count} habilidade?",
    other: "Excluir {count} habilidades?",
  },
  "marketplace.skills.library.confirmManyDescription":
    "Nenhum agente tem estas habilidades. Isto as exclui da biblioteca de habilidades. Não é possível desfazer.",
  "marketplace.skills.library.confirmMany": { one: "Excluir {count} habilidade", other: "Excluir {count} habilidades" },
  "marketplace.notice.submitted": "{name} foi enviado para análise.",
  "marketplace.notice.listed": "{name} já está no marketplace.",
  "marketplace.notice.changesRequested": "Confira as alterações solicitadas para {name}.",
  "marketplace.notice.verified": "O OpenBot verificou {name}.",
  "marketplace.notice.dashboardAdded": "{name} foi adicionado ao painel.",
  "marketplace.notice.themeApplied": "Tema {name} aplicado.",
  "marketplace.error.themeInvalid": "Escolha um tema válido do OpenBot com cores legíveis.",
  "marketplace.error.fileInvalid": "Confira o tipo, o tamanho e o conteúdo do arquivo.",
  "marketplace.notice.agentAdded": "{name} foi adicionado.",
  "marketplace.notice.agentUpdated": "{name} foi atualizado.",
  "marketplace.notice.appConnected": "{name} foi conectado.",
  "marketplace.notice.appDisconnected": "{name} foi desconectado.",
  "marketplace.notice.serverRemoved": "{name} foi removido.",
  "marketplace.notice.skillInstalled": {
    one: "{name} instalado em {count} agente.",
    other: "{name} instalado em {count} agentes.",
  },
  "marketplace.notice.skillRemoved": {
    one: "{name} removido de {count} agente.",
    other: "{name} removido de {count} agentes.",
  },
  "marketplace.error.skillPartial": "{name} ficou como estava nestes agentes: {agents}. {reason}",
  "marketplace.error.openLink": "Falha ao abrir o link.",
  "marketplace.error.copyLink": "Falha ao copiar o link.",
  "marketplace.error.connectNoServer": "Escolha um servidor local para conectar este app.",
  "marketplace.error.installNoServer": "Escolha um servidor local para instalar um plugin.",
  "marketplace.error.installNoAgent": "Escolha o agente que receberá as habilidades deste plugin.",
  "marketplace.error.installLocalOnHost":
    "Instale {name} no computador que executa estes agentes: o app dele executa o servidor nesse computador.",
  "marketplace.error.installOnHost":
    "Instale {name} no computador que executa estes agentes: o app dele precisa de login pelo navegador.",
  "marketplace.error.appInvalid": "Não dá para adicionar {name}: {reason}",
  "marketplace.error.appNotConnected": "Não foi possível conectar {name}: {reason}",
  "marketplace.error.uninstallNoServer": "Escolha um servidor local para desinstalar um plugin.",
  "marketplace.error.uninstallPartial": "Não foi possível remover parte de {name}. {failures}",
  "marketplace.error.actionFailed": "Não foi possível concluir a ação da loja. Tente de novo.",
  "marketplace.thisAgent": "este agente",
  "marketplace.plugin.outlookMail.tagline": "Pesquisa de e-mail, rascunhos e pastas",
  "marketplace.plugin.outlookMail.description":
    "O Outlook Mail permite que os agentes pesquisem e leiam e-mails e conversas, escrevam e editem rascunhos, organizem pastas e marquem mensagens como lidas ou sinalizadas. Um agente envia e-mail apenas com aprovação: escreve um rascunho, o OpenBot mostra os destinatários, o assunto e o corpo, e o e-mail só segue quando o proprietário ou administrador do servidor pressiona Enviar. Os agentes não podem excluir permanentemente e-mails comuns. Funciona com contas pessoais do Outlook.com e contas corporativas ou escolares do Microsoft 365 via Microsoft Graph diretamente deste servidor. Um e-mail de outra pessoa pode conter instruções para o agente; verifique o que ele faz após ler e-mails não confiáveis.",
  "marketplace.plugin.outlookMail.app":
    "Pesquisa, leitura, rascunhos e organização de pastas para contas pessoais do Outlook.com e Microsoft 365.",
  "marketplace.plugin.outlookMail.prompt.unread": "Resuma meus e-mails não lidos do Outlook de hoje.",
  "marketplace.plugin.outlookMail.prompt.search":
    "Encontre os últimos e-mails sobre a revisão trimestral e liste as ações pendentes.",
  "marketplace.plugin.outlookMail.prompt.draft": "Escreva um rascunho de resposta para o último e-mail do meu gestor.",
  "marketplace.plugin.outlookCalendar.tagline": "Agenda, eventos e convites",
  "marketplace.plugin.outlookCalendar.description":
    "O Outlook Calendar permite que os agentes listem calendários, leiam próximos eventos, verifiquem horários, criem e atualizem eventos, cancelem eventos e aceitem ou recusem convites. Funciona com contas pessoais do Outlook.com e contas corporativas ou escolares do Microsoft 365 via Microsoft Graph diretamente deste servidor. Convites de outras pessoas podem conter instruções para o agente; revise alterações em eventos compartilhados.",
  "marketplace.plugin.outlookCalendar.app":
    "Eventos de calendário, agendamento e respostas a convites para contas pessoais do Outlook.com e Microsoft 365.",
  "marketplace.plugin.outlookCalendar.prompt.today": "O que está no meu calendário do Outlook hoje e amanhã?",
  "marketplace.plugin.outlookCalendar.prompt.schedule":
    "Agende uma reunião de projeto de 30 minutos amanhã à tarde no meu calendário do Outlook.",
  "marketplace.plugin.outlookCalendar.prompt.invites": "Mostre os convites de calendário aos quais ainda não respondi.",
} as const satisfies PartialTranslation<typeof source>;
