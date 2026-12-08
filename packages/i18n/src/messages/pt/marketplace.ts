import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/marketplace";

export const messages = {
  "marketplace.category.coding": "Programação",
  "marketplace.category.design": "Design",
  "marketplace.category.dataAnalytics": "Dados e análise",
  "marketplace.category.documents": "Documentos",
  "marketplace.category.productivity": "Produtividade",
  "marketplace.category.research": "Pesquisa",
  "marketplace.category.automation": "Automação",
  "marketplace.category.other": "Outros",
  "marketplace.loadFailed": "Não foi possível carregar a loja.",
  "marketplace.loading.skills": "Carregando habilidades",
  "marketplace.loading.agents": "Carregando agentes",
  "marketplace.noMatch.skills": "Nenhuma habilidade corresponde a esta busca.",
  "marketplace.noMatch.agents": "Nenhum agente corresponde a esta busca.",
  "marketplace.loadMore": "Carregar mais",
  "marketplace.version": "Versão {version}",
  "marketplace.title": "Loja",
  "marketplace.kinds": "Tipos de conteúdo da loja",
  "marketplace.tab.agents": "Agentes",
  "marketplace.tab.skills": "Habilidades",
  "marketplace.description.apps": "Conecte as ferramentas e os serviços com que seus agentes trabalham.",
  "marketplace.description.agents": "Agentes prontos, com instruções e habilidades próprias.",
  "marketplace.description.skills": "Instruções que ensinam a um agente uma tarefa ou uma ferramenta.",
  "marketplace.plugins.missing": "Este plugin não está no catálogo do OpenBot.",
  "marketplace.agents.loadingDetail": "Carregando detalhes do agente…",
  "marketplace.agents.skills": "Habilidades",
  "marketplace.agents.routines": "Rotinas",
  "marketplace.agents.routineInactive": "Inativa",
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
  "marketplace.skill.loading": "Carregando habilidade",
  "marketplace.try.readFailed": "O OpenBot não conseguiu ler as habilidades deste agente. Tente novamente.",
  "marketplace.try.enable": "Ative esta habilidade nas configurações do agente para testá-la.",
  "marketplace.try.repair": "Repare esta habilidade nas configurações do agente para testá-la.",
  "marketplace.try.update": "Atualize esta habilidade para testar esta versão.",
  "marketplace.try.composerUnavailable": "O campo de mensagem do agente está indisponível.",
  "marketplace.open": "Abrir {name}",
  "marketplace.tab.apps": "Apps",
  "marketplace.crumbs.label": "Localização",
  "marketplace.search.label": "Buscar na loja",
  "marketplace.search.placeholder": "Buscar",
  "marketplace.installs": { one: "{installs} instalação", other: "{installs} instalações" },
  "marketplace.filter.clear": "Limpar filtros",
  "marketplace.noMatch.apps": "Nenhum app corresponde a esta busca.",
  "marketplace.noMatch.filters": "Nada corresponde aos filtros.",
  "marketplace.noMatch.showAgents": { one: "Mostrar {count} agente", other: "Mostrar {count} agentes" },
  "marketplace.noMatch.showApps": { one: "Mostrar {count} app", other: "Mostrar {count} apps" },
  "marketplace.noMatch.showSkills": { one: "Mostrar {count} habilidade", other: "Mostrar {count} habilidades" },
  "marketplace.empty.agents": "Ainda não há agentes na loja.",
  "marketplace.empty.apps": "Ainda não há apps na loja.",
  "marketplace.empty.skills": "Ainda não há habilidades na loja.",
  "marketplace.properties.creator": "Criador",
  "marketplace.properties.category": "Categoria",
  "marketplace.properties.version": "Versão",
  "marketplace.properties.updated": "Atualizado",
  "marketplace.properties.installs": "Instalações",
  "marketplace.agent.add": "Adicionar",
  "marketplace.agent.addNamed": "Adicionar {name}",
  "marketplace.agent.addAgent": "Adicionar agente",
  "marketplace.agent.added": "Adicionado",
  "marketplace.agent.updateAvailable": "Atualização disponível",
  "marketplace.agent.update": "Atualizar",
  "marketplace.agent.openChat": "Abrir chat",
  "marketplace.app.connect": "Conectar",
  "marketplace.app.reconnect": "Reconectar",
  "marketplace.app.connectNamed": "Conectar {name}",
  "marketplace.app.reconnectNamed": "Reconectar {name}",
  "marketplace.app.connected": "Conectado",
  "marketplace.app.attention": "Precisa de atenção",
  "marketplace.app.partialTitle": "{name} não está completo",
  "marketplace.app.partialDescription":
    "Alguns apps ou habilidades não estão instalados. Reconectar instala esses itens.",
  "marketplace.app.pausedTitle": "{name} está desativado",
  "marketplace.app.pausedDescription": "Os agentes não recebem as ferramentas de {name}. Reconectar ativa o app.",
  "marketplace.app.notConnected": "Não conectado",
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
  "marketplace.app.yourApps": "Seus apps",
  "marketplace.app.off": "Desativado",
  "marketplace.app.addCustom": "Adicionar personalizado",
  "marketplace.app.server": "Servidor",
  "marketplace.app.command": "Comando",
  "marketplace.app.address": "Endereço",
  "marketplace.app.disconnect.title": "Desconectar {name}",
  "marketplace.app.disconnect.description":
    "Remova {name} e suas habilidades deste computador. Você pode conectá-lo novamente depois.",
  "marketplace.app.disconnect.action": "Desconectar",
  "marketplace.app.remove.title": "Remover servidor",
  "marketplace.app.remove.description":
    "Seus agentes não poderão mais usar este servidor. Suas configurações serão excluídas.",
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
    "O Cloudflare permite que os agentes listem e gerenciem Workers, registros DNS, R2, D1 e KV pela API do Cloudflare, consultem os logs dos Workers e pesquisem a documentação do Cloudflare. Cada usuário entra na própria conta do Cloudflare pelo navegador. Na página de consentimento do Cloudflare, escolha Read only: com a opção padrão, Minimal, os agentes não veem Workers, logs nem registros DNS. Com permissões de escrita, os agentes podem implantar e excluir Workers, alterar registros DNS e alterar outras configurações da conta.",
  "marketplace.plugin.cloudflare.app":
    "Workers, DNS, armazenamento e logs, pelo servidor MCP da API do Cloudflare com login no navegador.",
  "marketplace.plugin.cloudflare.prompt.workers": "Quais Workers estão implantados na minha conta do Cloudflare?",
  "marketplace.plugin.cloudflare.prompt.errors": "Quais Workers do Cloudflare registraram erros na última hora?",
  "marketplace.plugin.cloudflare.prompt.dns": "Liste os registros DNS de cada zona da minha conta do Cloudflare.",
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
  "marketplace.plugin.trypost.tagline": "Agendamento de redes sociais",
  "marketplace.plugin.trypost.description":
    "O TryPost permite que os agentes listem os seus canais conectados e redijam, agendem, coloquem na fila e publiquem posts no X, LinkedIn, Instagram, Facebook, TikTok, YouTube, Threads, Bluesky, Mastodon, Pinterest e outras redes. Os agentes também podem ler as análises, gerenciar ideias e aprovações e definir os horários de publicação. Entre na sua conta do TryPost pelo navegador e escolha um workspace. Os agentes podem publicar um post na hora, então revise cada post antes de aprová-lo.",
  "marketplace.plugin.trypost.app":
    "Canais, posts, fila, ideias e análises, pelo servidor MCP do TryPost com login no navegador.",
  "marketplace.plugin.trypost.prompt.week": "Quais posts estão agendados para esta semana?",
  "marketplace.plugin.trypost.prompt.draft": "Redija um post no LinkedIn sobre a nossa nova versão, mas não o agende.",
  "marketplace.plugin.trypost.prompt.analytics": "Quais dos meus posts do mês passado tiveram mais engajamento?",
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
  "marketplace.plugin.clickup.tagline": "Tarefas, documentos e novidades da equipe",
  "marketplace.plugin.clickup.description":
    "O ClickUp permite que os agentes pesquisem tarefas, documentos, comentários e chats, criem e atualizem tarefas, listas e documentos, publiquem comentários, enviem mensagens no chat e registrem tempo. Cada usuário entra na própria conta do ClickUp pelo navegador. Os agentes têm as mesmas permissões que o usuário. Eles podem mover tarefas para a lixeira e excluir comentários.",
  "marketplace.plugin.clickup.app":
    "Tarefas, documentos, comentários, chat e registro de tempo, pelo servidor MCP do ClickUp com login no navegador.",
  "marketplace.plugin.clickup.prompt.findTasks": "Encontre minhas tarefas abertas do ClickUp com prazo nesta semana.",
  "marketplace.plugin.clickup.prompt.createTask":
    "Crie uma tarefa do ClickUp com estes itens de ação e atribua-a a mim.",
  "marketplace.plugin.clickup.prompt.summarizeDoc":
    "Encontre a atualização mais recente do projeto no ClickUp e resuma as perguntas em aberto.",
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
  "marketplace.plugin.mem0.tagline": "Camada de memória para agentes de IA",
  "marketplace.plugin.mem0.description":
    "O Mem0 dá aos agentes uma memória de longo prazo na sua conta Mem0. Os agentes adicionam fatos e preferências, pesquisam por significado e atualizam ou apagam o que salvaram. Outras ferramentas de IA que você conecta ao Mem0 compartilham as mesmas memórias. Para deixar o Mem0 como a única memória de um agente, desative a memória do OpenBot nas configurações do agente. O que os agentes salvam vai para a sua conta Mem0.",
  "marketplace.plugin.mem0.app":
    "Adicione, pesquise, atualize e apague memórias na sua conta Mem0 através do servidor MCP do Mem0 com login pelo navegador.",
  "marketplace.plugin.mem0.prompt.recall":
    "Pesquise no Mem0 o que você sabe sobre meus projetos atuais antes de começarmos.",
  "marketplace.plugin.mem0.prompt.save":
    "Adicione ao Mem0 que eu prefiro atualizações de status curtas, com as dúvidas em aberto primeiro.",
  "marketplace.plugin.mem0.prompt.clean":
    "Liste minhas memórias do Mem0 sobre o escritório antigo e apague as que estão desatualizadas.",
  "marketplace.plugin.appsignal.tagline": "Erros, desempenho e logs",
  "marketplace.plugin.appsignal.description":
    "O AppSignal permite que agentes pesquisem incidentes de erro e stack traces, encontrem ações e traces lentos, leiam logs, métricas, check-ins e monitores de disponibilidade, e criem dashboards. Cada usuário entra com a própria conta AppSignal pelo navegador. O login dá acesso a todas as ferramentas de leitura e escrita, então os agentes também podem mudar o estado, a gravidade e o responsável de um incidente e adicionar notas.",
  "marketplace.plugin.appsignal.app":
    "Incidentes de erro, desempenho, logs, métricas e dashboards, através do servidor MCP do AppSignal com login pelo navegador.",
  "marketplace.plugin.appsignal.prompt.newErrors": "Que novos erros meu app em produção teve desde o último deploy?",
  "marketplace.plugin.appsignal.prompt.slowActions": "Quais ações foram as mais lentas esta semana, e por quê?",
  "marketplace.plugin.appsignal.prompt.uptime":
    "Algum monitor de disponibilidade ou check-in falhou nas últimas 24 horas?",
  "marketplace.plugin.cloud66.tagline": "Aplicações, deploys e servidores",
  "marketplace.plugin.cloud66.description":
    "O Cloud 66 permite que agentes listem contas, aplicações, servidores e nuvens, leiam deploys e seus logs, iniciem deploys, gerenciem perfis de deploy e criem clusters Deploy v3. Cada usuário entra com a própria conta Cloud 66 pelo navegador e escolhe as permissões na página de consentimento. Os agentes não podem fazer mais do que o papel do usuário no Cloud 66 permite. Fazer deploys e criar servidores pode gerar custos. Para apagar uma aplicação ou um perfil de deploy, ou para adicionar uma nuvem, o Cloud 66 pede que o agente mostre um link de confirmação. Quando o chat não consegue mostrá-lo, faça essas ações no painel do Cloud 66.",
  "marketplace.plugin.cloud66.app":
    "Aplicações, deploys, servidores, nuvens e clusters, através do servidor MCP do Cloud 66 com login pelo navegador.",
  "marketplace.plugin.cloud66.prompt.applications": "Quais aplicações estão nas minhas contas do Cloud 66?",
  "marketplace.plugin.cloud66.prompt.failedDeploy": "Por que o último deploy do meu app falhou? Leia os logs dele.",
  "marketplace.plugin.cloud66.prompt.deploy": "Faça o deploy da minha aplicação de staging e me avise quando terminar.",
  "marketplace.plugin.openpanel.tagline": "Análise web e de produto de código aberto",
  "marketplace.plugin.openpanel.description":
    "O OpenPanel permite que agentes consultem eventos, sessões, perfis, funis, retenção, páginas principais e origens de tráfego, e leiam dashboards e relatórios no OpenPanel. Um cliente de leitura vê um projeto. Um cliente root vê todos os projetos da organização e também pode alterar dashboards e relatórios. O token MCP de Settings → API Clients vai em um único cabeçalho Authorization.",
  "marketplace.plugin.openpanel.app":
    "Eventos, sessões, perfis, funis, retenção e dashboards, através do servidor MCP do OpenPanel com um token MCP.",
  "marketplace.plugin.openpanel.prompt.overview":
    "Quantos visitantes e sessões tivemos nos últimos 7 dias, em comparação com a semana anterior?",
  "marketplace.plugin.openpanel.prompt.funnel":
    "Mostre o funil de cadastro dos últimos 30 dias e a etapa com a maior queda.",
  "marketplace.plugin.openpanel.prompt.retention":
    "Qual é a retenção semanal dos usuários que se cadastraram neste mês?",
  "marketplace.plugin.bulkpublish.tagline": "Agendamento de redes sociais",
  "marketplace.plugin.bulkpublish.description":
    "O BulkPublish permite que agentes listem seus canais de redes sociais conectados, enviem imagens e vídeos, e rascunhem, agendem ou publiquem posts em 15 redes, como Instagram, TikTok, YouTube, LinkedIn, X e Pinterest. Os agentes também podem ler as análises dos posts, além de ler e responder comentários, mensagens diretas e avaliações na Inbox. Entre na sua conta BulkPublish pelo navegador. Os agentes podem publicar um post imediatamente, então revise cada post antes de aprovar.",
  "marketplace.plugin.bulkpublish.app":
    "Canais, posts, mídia, análises e a Inbox, através do servidor MCP do BulkPublish com login pelo navegador.",
  "marketplace.plugin.bulkpublish.prompt.channels": "Quais canais de redes sociais estão conectados ao BulkPublish?",
  "marketplace.plugin.bulkpublish.prompt.week": "Quais posts estão agendados para a próxima semana?",
  "marketplace.plugin.bulkpublish.prompt.draft":
    "Rascunhe um post no LinkedIn sobre nossa nova versão, mas não o agende.",
  "marketplace.plugin.1inch.tagline": "Documentação da API e exemplos de SDK",
  "marketplace.plugin.1inch.description":
    "A 1inch permite que agentes pesquisem a documentação da API 1inch Business e leiam exemplos de código do SDK para swaps, ordens limite e outras integrações. A pesquisa na documentação e os exemplos de SDK não precisam de conta nem de chave.",
  "marketplace.plugin.1inch.app":
    "Pesquisa na documentação da 1inch e exemplos de SDK, através do servidor MCP da 1inch sem login.",
  "marketplace.plugin.1inch.prompt.swapApi":
    "Como obtenho uma cotação de swap com a API da 1inch? Mostre os parâmetros da requisição.",
  "marketplace.plugin.1inch.prompt.sdkExample": "Mostre o exemplo de SDK para criar uma ordem limite.",
  "marketplace.plugin.1inch.prompt.chains": "Quais chains a API Swap da 1inch suporta?",
  "marketplace.plugin.21st.tagline": "Catálogo de componentes de UI em React",
  "marketplace.plugin.21st.description":
    "O 21st permite que agentes pesquisem um catálogo de componentes de UI em React e adicionem ao projeto os componentes escolhidos. Cada usuário entra com a própria conta 21st pelo navegador.",
  "marketplace.plugin.21st.app":
    "Busca e instalação de componentes de UI, através do servidor MCP do 21st com login pelo navegador.",
  "marketplace.plugin.21st.prompt.pricingTable":
    "Encontre um componente de tabela de preços que combine com esta landing page.",
  "marketplace.plugin.21st.prompt.navbar": "Adicione um componente de barra de navegação responsiva ao cabeçalho.",
  "marketplace.plugin.21st.prompt.compare": "Mostre três componentes de seletor de data e compare suas props.",
  "marketplace.plugin.2chat.tagline": "WhatsApp, SMS e voz",
  "marketplace.plugin.2chat.description":
    "O 2Chat permite que agentes leiam conversas de WhatsApp e SMS, busquem e adicionem contatos e rascunhem respostas nos números 2Chat da conta conectada. Cada usuário entra com a própria conta 2Chat pelo navegador.",
  "marketplace.plugin.2chat.app":
    "Ferramentas de WhatsApp, SMS, contatos e chamadas, através do servidor MCP do 2Chat com login pelo navegador.",
  "marketplace.plugin.2chat.prompt.unread": "Resuma as conversas de WhatsApp que ainda não têm resposta.",
  "marketplace.plugin.2chat.prompt.contact": "Adicione um contato para Ana Ruiz com o telefone e a empresa dela.",
  "marketplace.plugin.2chat.prompt.draftReply":
    "Rascunhe uma resposta à última mensagem deste cliente sobre a data de entrega.",
  "marketplace.plugin.adobeAnalytics.tagline": "Relatórios e segmentos de análise web",
  "marketplace.plugin.adobeAnalytics.description":
    "O Adobe Analytics permite que agentes encontrem report suites, dimensões, métricas, segmentos e projetos do Workspace, e executem relatórios ranqueados e de tendência. Cada usuário entra com o próprio Adobe ID pelo navegador e escolhe uma organização. Um administrador da Adobe precisa antes dar à conta MCP Read-only Access ou MCP Full Access. Com MCP Full Access, os agentes também podem criar e atualizar segmentos, métricas calculadas, intervalos de datas e projetos do Workspace.",
  "marketplace.plugin.adobeAnalytics.app":
    "Report suites, relatórios, segmentos e projetos do Workspace, através do servidor MCP da Adobe com login pelo navegador.",
  "marketplace.plugin.adobeAnalytics.prompt.topPages": "Quais páginas tiveram mais visitas na semana passada?",
  "marketplace.plugin.adobeAnalytics.prompt.trend": "Mostre os pedidos diários deste mês e compare com o mês passado.",
  "marketplace.plugin.adobeAnalytics.prompt.segment":
    "Quais segmentos temos para visitantes de celular, e como eles são definidos?",
  "marketplace.plugin.adspirer.tagline": "Relatórios de campanhas de anúncios",
  "marketplace.plugin.adspirer.description":
    "O Adspirer permite que agentes leiam o desempenho de campanhas e rascunhem mudanças nelas em contas de Google Ads, Meta Ads, LinkedIn Ads e TikTok Ads que o usuário conecta no Adspirer. Cada usuário entra com a própria conta Adspirer pelo navegador.",
  "marketplace.plugin.adspirer.app":
    "Relatórios de contas de anúncios e gestão de campanhas, através do servidor MCP do Adspirer com login pelo navegador.",
  "marketplace.plugin.adspirer.prompt.weekly":
    "Como foram minhas campanhas do Google Ads na semana passada em comparação com a semana anterior?",
  "marketplace.plugin.adspirer.prompt.waste": "Quais palavras-chave gastaram mais neste mês sem nenhuma conversão?",
  "marketplace.plugin.adspirer.prompt.draftAds":
    "Rascunhe três novos títulos de anúncio para a campanha de liquidação de primavera.",
  "marketplace.plugin.affinity.tagline": "CRM de relacionamento para fechar negócios",
  "marketplace.plugin.affinity.description":
    "O Affinity permite que agentes pesquisem pessoas, empresas e oportunidades, leiam notas e o histórico de interações e atualizem listas no CRM da conta conectada. Cada usuário entra com a própria conta Affinity pelo navegador.",
  "marketplace.plugin.affinity.app":
    "Busca no CRM, notas e atualizações de listas, através do servidor MCP do Affinity com login pelo navegador.",
  "marketplace.plugin.affinity.prompt.whoKnows": "Quem da minha equipe tem a conexão mais forte com esta empresa?",
  "marketplace.plugin.affinity.prompt.pipeline":
    "Resuma os negócios da minha lista de pipeline que ficaram 30 dias sem contato.",
  "marketplace.plugin.affinity.prompt.meetingPrep":
    "Prepare um resumo sobre este fundador com base nas nossas notas e nos e-mails anteriores.",
  "marketplace.plugin.agentmail.tagline": "Caixas de e-mail para agentes",
  "marketplace.plugin.agentmail.description":
    "O AgentMail permite que agentes criem caixas de e-mail, leiam threads e rascunhem e enviem mensagens a partir dessas caixas. Cada usuário entra com a própria conta AgentMail pelo navegador.",
  "marketplace.plugin.agentmail.app":
    "Ferramentas de caixas de entrada, threads e mensagens, através do servidor MCP do AgentMail com login pelo navegador.",
  "marketplace.plugin.agentmail.prompt.newInbox": "Crie uma caixa de entrada para o agente de suporte.",
  "marketplace.plugin.agentmail.prompt.summarize": "Resuma as threads não lidas da caixa de entrada do suporte.",
  "marketplace.plugin.agentmail.prompt.draft": "Rascunhe uma resposta à última mensagem da thread de cobrança.",
  "marketplace.plugin.ahrefs.tagline": "Dados de SEO e palavras-chave",
  "marketplace.plugin.ahrefs.description":
    "O Ahrefs permite que agentes pesquisem palavras-chave, backlinks, tráfego orgânico e sites concorrentes com os dados do Ahrefs. Cada usuário entra com a própria conta Ahrefs pelo navegador.",
  "marketplace.plugin.ahrefs.app":
    "Pesquisa de palavras-chave, backlinks e sites, através do servidor MCP do Ahrefs com login pelo navegador.",
  "marketplace.plugin.ahrefs.prompt.keywords":
    "Encontre palavras-chave de baixa dificuldade sobre máquinas de espresso para casa.",
  "marketplace.plugin.ahrefs.prompt.competitors": "Quais páginas trazem mais tráfego orgânico para este concorrente?",
  "marketplace.plugin.ahrefs.prompt.backlinks": "Liste os novos backlinks para o nosso site nos últimos 30 dias.",
  "marketplace.plugin.airwallex.tagline": "Contas e cartões empresariais",
  "marketplace.plugin.airwallex.description":
    "A Airwallex permite que agentes leiam saldos e transações, criem relatórios de fluxo de caixa, cadastrem beneficiários e emitam cartões na conta de produção do usuário conectado. Cada usuário entra com a própria conta Airwallex pelo navegador.",
  "marketplace.plugin.airwallex.app":
    "Saldos, transações, relatórios, beneficiários e cartões, através do servidor MCP da Airwallex com login pelo navegador.",
  "marketplace.plugin.airwallex.prompt.balances": "Quais são meus saldos em cada moeda hoje?",
  "marketplace.plugin.airwallex.prompt.cashflow": "Crie um relatório de fluxo de caixa do mês passado.",
  "marketplace.plugin.airwallex.prompt.cardSpend": "Quais cartões tiveram mais gastos neste trimestre?",
  "marketplace.plugin.akiflow.tagline": "Tarefas e planejamento da agenda",
  "marketplace.plugin.akiflow.description":
    "O Akiflow permite que agentes leiam e adicionem tarefas, planejem o dia e consultem eventos da agenda na conta conectada. Cada usuário entra com a própria conta Akiflow pelo navegador.",
  "marketplace.plugin.akiflow.app":
    "Ferramentas de tarefas, agenda e planejamento, através do servidor MCP do Akiflow com login pelo navegador.",
  "marketplace.plugin.akiflow.prompt.today": "O que tenho no meu plano para hoje?",
  "marketplace.plugin.akiflow.prompt.addTask":
    "Adicione uma tarefa para revisar o rascunho do contrato na sexta de manhã.",
  "marketplace.plugin.akiflow.prompt.freeTime": "Onde tenho duas horas livres esta semana para trabalho focado?",
  "marketplace.plugin.aleph.tagline": "Dados financeiros para FP&A",
  "marketplace.plugin.aleph.description":
    "O Aleph permite que agentes consultem os dados financeiros, relatórios e modelos do espaço de trabalho Aleph do usuário conectado. Cada usuário entra com a própria conta Aleph pelo navegador.",
  "marketplace.plugin.aleph.app":
    "Consultas de dados financeiros e relatórios, através do servidor MCP do Aleph com login pelo navegador.",
  "marketplace.plugin.aleph.prompt.variance": "Explique a variação entre orçado e realizado no último trimestre.",
  "marketplace.plugin.aleph.prompt.burn": "Qual é a nossa taxa de queima mensal nos últimos seis meses?",
  "marketplace.plugin.aleph.prompt.boardSummary":
    "Rascunhe um resumo das tendências de receita e margem para o material do conselho.",
  "marketplace.plugin.algolia.tagline": "Gestão de índices de busca",
  "marketplace.plugin.algolia.description":
    "O Algolia permite que agentes pesquisem índices, leiam e atualizem as configurações de índices e consultem as análises de busca nas aplicações que o usuário conectado pode acessar. Cada usuário entra com a própria conta Algolia pelo navegador.",
  "marketplace.plugin.algolia.app":
    "Busca em índices, configurações e análises, através do servidor MCP do Algolia com login pelo navegador.",
  "marketplace.plugin.algolia.prompt.noResults": "Quais buscas não retornaram resultados na semana passada?",
  "marketplace.plugin.algolia.prompt.settings":
    "Mostre os atributos pesquisáveis e as configurações de ranking do índice products.",
  "marketplace.plugin.algolia.prompt.testQuery": "Pesquise 'running shoes' no índice products e explique o ranking.",
  "marketplace.plugin.allo.tagline": "Telefone e SMS empresariais",
  "marketplace.plugin.allo.description":
    "O Allo permite que agentes leiam transcrições de chamadas e SMS, busquem e atualizem contatos e rascunhem mensagens de texto no espaço de trabalho conectado. Cada usuário entra com a própria conta Allo pelo navegador.",
  "marketplace.plugin.allo.app":
    "Ferramentas de chamadas, SMS e contatos, através do servidor MCP do Allo com login pelo navegador.",
  "marketplace.plugin.allo.prompt.missed": "Quais chamadas eu perdi hoje, e o que quem ligou queria?",
  "marketplace.plugin.allo.prompt.transcript": "Resuma minha última chamada com este cliente.",
  "marketplace.plugin.allo.prompt.contact": "Atualize o contato de Tom Becker com o nome da nova empresa dele.",
  "marketplace.plugin.alphavantage.tagline": "Dados de ações e mercado",
  "marketplace.plugin.alphavantage.description":
    "O Alpha Vantage permite que agentes consultem preços de ações, fundamentos de empresas, cotações de câmbio e cripto, indicadores econômicos e indicadores técnicos. Cada usuário entra com a própria conta Alpha Vantage pelo navegador.",
  "marketplace.plugin.alphavantage.app":
    "Preços de mercado, fundamentos e indicadores, através do servidor MCP do Alpha Vantage com login pelo navegador.",
  "marketplace.plugin.alphavantage.prompt.quote": "Qual é o último preço e a variação do dia da MSFT?",
  "marketplace.plugin.alphavantage.prompt.earnings":
    "Compare os resultados dos últimos quatro trimestres da AAPL e da GOOGL.",
  "marketplace.plugin.alphavantage.prompt.rsi": "Mostre o RSI de 14 dias da NVDA no último mês.",
  "marketplace.plugin.amplemarket.tagline": "Prospecção de vendas e enriquecimento de dados",
  "marketplace.plugin.amplemarket.description":
    "O Amplemarket permite que agentes encontrem e pesquisem leads, enriqueçam dados de empresas e contatos, revisem a atividade de prospecção e adicionem leads a listas na conta conectada. Cada usuário entra com a própria conta Amplemarket pelo navegador.",
  "marketplace.plugin.amplemarket.app":
    "Busca de leads, enriquecimento e dados de prospecção, através do servidor MCP do Amplemarket com login pelo navegador.",
  "marketplace.plugin.amplemarket.prompt.findLeads":
    "Encontre diretores financeiros de empresas de logística na Alemanha com 200 a 1.000 funcionários.",
  "marketplace.plugin.amplemarket.prompt.account":
    "Pesquise esta empresa: stack de tecnologia, contratações recentes e investimento.",
  "marketplace.plugin.amplemarket.prompt.touchpoints":
    "Quais foram nossos pontos de contato anteriores com este endereço de e-mail?",
  "marketplace.plugin.amplitude.tagline": "Análise de produto",
  "marketplace.plugin.amplitude.description":
    "O Amplitude permite que agentes consultem eventos, gráficos, dashboards e experimentos nos projetos que o usuário conectado pode acessar. Cada usuário entra com a própria conta Amplitude pelo navegador.",
  "marketplace.plugin.amplitude.app":
    "Consultas e gráficos de análise de produto, através do servidor MCP do Amplitude com login pelo navegador.",
  "marketplace.plugin.amplitude.prompt.retention":
    "Como a retenção na primeira semana mudou depois do último lançamento?",
  "marketplace.plugin.amplitude.prompt.funnel": "Onde os usuários desistem no funil de cadastro?",
  "marketplace.plugin.amplitude.prompt.experiment": "Resuma os resultados do experimento de checkout em andamento.",
  "marketplace.plugin.ando.tagline": "Chat de equipe com agentes",
  "marketplace.plugin.ando.description":
    "O Ando permite que agentes entrem em um espaço de trabalho como membros, leiam canais e threads e publiquem mensagens. Cada usuário entra com a própria conta Ando pelo navegador.",
  "marketplace.plugin.ando.app":
    "Ferramentas de canais, threads e mensagens, através do servidor MCP do Ando com login pelo navegador.",
  "marketplace.plugin.ando.prompt.catchUp": "Resuma o que aconteceu hoje no canal de produto.",
  "marketplace.plugin.ando.prompt.mentions": "Quais threads me mencionam e ainda precisam de resposta?",
  "marketplace.plugin.ando.prompt.draftUpdate": "Rascunhe uma atualização de status para a thread do lançamento.",
  "marketplace.plugin.apify.tagline": "Web scraping e automação",
  "marketplace.plugin.apify.description":
    "O Apify permite que agentes pesquisem na Apify Store, executem Actors que coletam e extraem dados da web e leiam os resultados. Cada usuário entra com a própria conta Apify pelo navegador.",
  "marketplace.plugin.apify.app":
    "Busca de Actors, execuções e resultados de datasets, através do servidor MCP do Apify com login pelo navegador.",
  "marketplace.plugin.apify.prompt.findActor": "Encontre um Actor que extraia avaliações do Google Maps.",
  "marketplace.plugin.apify.prompt.scrape": "Colete os nomes e os preços dos produtos desta página de categoria.",
  "marketplace.plugin.apify.prompt.lastRun": "Mostre os resultados da minha última execução de Actor.",
  "marketplace.plugin.apollo.tagline": "Contatos B2B e prospecção",
  "marketplace.plugin.apollo.description":
    "O Apollo permite que agentes pesquisem contatos e empresas B2B, enriqueçam registros e revisem sequências na conta conectada. Cada usuário entra com a própria conta Apollo pelo navegador.",
  "marketplace.plugin.apollo.app":
    "Busca de contatos, enriquecimento e sequências, através do servidor MCP do Apollo com login pelo navegador.",
  "marketplace.plugin.apollo.prompt.findContacts": "Encontre VPs de engenharia de empresas de fintech em Londres.",
  "marketplace.plugin.apollo.prompt.enrich": "Enriqueça esta lista de empresas com porte, setor e localização.",
  "marketplace.plugin.apollo.prompt.sequences": "Qual das minhas sequências teve a melhor taxa de resposta neste mês?",
  "marketplace.plugin.artie.tagline": "Pipelines de dados em tempo real",
  "marketplace.plugin.artie.description":
    "O Artie permite que agentes criem, verifiquem e gerenciem os pipelines de replicação de banco de dados em tempo real da conta conectada. Cada usuário entra com a própria conta Artie pelo navegador.",
  "marketplace.plugin.artie.app":
    "Configuração, status e gestão de pipelines, através do servidor MCP do Artie com login pelo navegador.",
  "marketplace.plugin.artie.prompt.status": "Quais dos meus pipelines estão com erros ou atrasos agora?",
  "marketplace.plugin.artie.prompt.tables": "Liste as tabelas que o pipeline do Postgres replica para o Snowflake.",
  "marketplace.plugin.artie.prompt.newPipeline":
    "Ajude-me a configurar um pipeline do nosso banco de dados MySQL para o BigQuery.",
  "marketplace.plugin.atlan.tagline": "Catálogo de dados e linhagem",
  "marketplace.plugin.atlan.description":
    "O Atlan permite que agentes pesquisem ativos de dados, leiam linhagem e responsáveis e atualizem os metadados dos ativos com as permissões do usuário conectado. Cada usuário entra com a própria conta Atlan pelo navegador.",
  "marketplace.plugin.atlan.app":
    "Busca de ativos, linhagem e metadados, através do servidor MCP do Atlan com login pelo navegador.",
  "marketplace.plugin.atlan.prompt.findTable": "Qual tabela guarda os números de receita certificados?",
  "marketplace.plugin.atlan.prompt.lineage": "Mostre a linhagem de origem do dashboard mensal de churn.",
  "marketplace.plugin.atlan.prompt.owner": "Quem é o responsável pela tabela orders, e quais dashboards a usam?",
  "marketplace.plugin.attio.tagline": "Registros de CRM e negócios",
  "marketplace.plugin.attio.description":
    "O Attio permite que agentes pesquisem registros, atualizem negócios, registrem notas e criem tarefas no espaço de trabalho da conta conectada. Cada usuário entra com a própria conta Attio pelo navegador.",
  "marketplace.plugin.attio.app":
    "Busca de registros, atualizações de negócios, notas e tarefas, através do servidor MCP do Attio com login pelo navegador.",
  "marketplace.plugin.attio.prompt.staleDeals":
    "Quais negócios em aberto ficaram sem atividade nas últimas duas semanas?",
  "marketplace.plugin.attio.prompt.logNote": "Registre uma nota no negócio da Acme com os pontos da chamada de hoje.",
  "marketplace.plugin.attio.prompt.followUp": "Crie uma tarefa para dar retorno a este contato na próxima terça.",
  "marketplace.plugin.awsKnowledge.tagline": "Consulta à documentação da AWS",
  "marketplace.plugin.awsKnowledge.description":
    "O AWS Knowledge permite que agentes pesquisem e leiam a documentação atual da AWS e verifiquem quais serviços e recursos estão disponíveis em cada região da AWS. Não precisa de conta nem de chave.",
  "marketplace.plugin.awsKnowledge.app":
    "Busca na documentação da AWS e disponibilidade por região, através do servidor MCP do AWS Knowledge sem login.",
  "marketplace.plugin.awsKnowledge.prompt.region": "O Amazon Bedrock está disponível em eu-central-1?",
  "marketplace.plugin.awsKnowledge.prompt.bestPractice":
    "O que a documentação da AWS recomenda para o controle de acesso de buckets do S3?",
  "marketplace.plugin.awsKnowledge.prompt.limits":
    "Quais são os limites padrão de concorrência do Lambda, e como faço para aumentá-los?",
  "marketplace.plugin.base44.tagline": "Criador de apps com IA",
  "marketplace.plugin.base44.description":
    "O Base44 permite que agentes criem e gerenciem projetos do Base44, editem o código de um app no sandbox dele e chamem a API da plataforma Base44. Cada usuário entra com a própria conta Base44 pelo navegador.",
  "marketplace.plugin.base44.app":
    "Ferramentas de projetos, código de apps e plataforma, através do servidor MCP do Base44 com login pelo navegador.",
  "marketplace.plugin.base44.prompt.listApps": "Liste meus apps do Base44 e quando cada um mudou pela última vez.",
  "marketplace.plugin.base44.prompt.newApp": "Crie um app do Base44 para reservar salas de reunião.",
  "marketplace.plugin.base44.prompt.fix": "Corrija a validação do formulário na página de cadastro do meu app.",
  "marketplace.plugin.basecamp.tagline": "Projetos, tarefas e mensagens",
  "marketplace.plugin.basecamp.description":
    "O Basecamp permite que agentes leiam projetos e threads de mensagens, adicionem tarefas e publiquem atualizações com o acesso que o usuário conectado já tem. Cada usuário entra com a própria conta Basecamp pelo navegador.",
  "marketplace.plugin.basecamp.app":
    "Ferramentas de projetos, tarefas e mensagens, através do servidor MCP do Basecamp com login pelo navegador.",
  "marketplace.plugin.basecamp.prompt.catchUp": "Me atualize sobre o projeto de redesign do site nesta semana.",
  "marketplace.plugin.basecamp.prompt.overdue": "Quais tarefas atribuídas a mim estão atrasadas?",
  "marketplace.plugin.basecamp.prompt.addTodo":
    "Adicione uma tarefa para revisar a checklist de lançamento até quinta.",
  "marketplace.plugin.beehiiv.tagline": "Posts e assinantes de newsletter",
  "marketplace.plugin.beehiiv.description":
    "O beehiiv permite que agentes leiam posts, assinantes e dados de desempenho, e rascunhem posts nas publicações da conta conectada. Cada usuário entra com a própria conta beehiiv pelo navegador.",
  "marketplace.plugin.beehiiv.app":
    "Ferramentas de posts, assinantes e análises, através do servidor MCP do beehiiv com login pelo navegador.",
  "marketplace.plugin.beehiiv.prompt.topPosts":
    "Quais dos meus últimos dez posts tiveram as melhores taxas de abertura e de clique?",
  "marketplace.plugin.beehiiv.prompt.growth": "Como o número de assinantes mudou neste mês, e de quais origens?",
  "marketplace.plugin.beehiiv.prompt.draftPost": "Rascunhe um post que anuncia nossos novos preços.",
  "marketplace.plugin.betterstack.tagline": "Disponibilidade, logs e incidentes",
  "marketplace.plugin.betterstack.description":
    "O Better Stack permite que agentes verifiquem monitores e incidentes, consultem logs e métricas e leiam escalas de plantão na equipe conectada. Cada usuário entra com a própria conta Better Stack pelo navegador.",
  "marketplace.plugin.betterstack.app":
    "Ferramentas de monitores, incidentes e logs, através do servidor MCP do Better Stack com login pelo navegador.",
  "marketplace.plugin.betterstack.prompt.incidents": "Quais incidentes estão abertos, e o que os causou?",
  "marketplace.plugin.betterstack.prompt.errors": "Encontre os erros mais frequentes nos logs da API na última hora.",
  "marketplace.plugin.betterstack.prompt.onCall": "Quem está de plantão neste fim de semana?",
  "marketplace.plugin.bird.tagline": "APIs de e-mail, SMS e WhatsApp",
  "marketplace.plugin.bird.description":
    "A Bird permite que agentes enviem e-mails, SMS e mensagens de WhatsApp, verifiquem domínios, gerenciem números e inspecionem a entrega das mensagens no espaço de trabalho da conta conectada. Cada usuário entra com a própria conta Bird pelo navegador.",
  "marketplace.plugin.bird.app":
    "Ferramentas de mensagens, domínios, números e entregas, através do servidor MCP da Bird com login pelo navegador.",
  "marketplace.plugin.bird.prompt.delivery":
    "Por que o último e-mail de redefinição de senha para este endereço falhou?",
  "marketplace.plugin.bird.prompt.domain":
    "Verifique os registros DNS do nosso domínio de envio e me diga o que está faltando.",
  "marketplace.plugin.bird.prompt.testSms": "Envie um SMS de teste para o meu próprio número com o novo modelo.",
  "marketplace.plugin.blotato.tagline": "Publicação em redes sociais",
  "marketplace.plugin.blotato.description":
    "O Blotato permite que agentes rascunhem, agendem e publiquem posts nas contas de redes sociais que o usuário conecta no Blotato. Cada usuário entra com a própria conta Blotato pelo navegador.",
  "marketplace.plugin.blotato.app":
    "Rascunho, agendamento e publicação de posts, através do servidor MCP do Blotato com login pelo navegador.",
  "marketplace.plugin.blotato.prompt.draftThread": "Rascunhe um post no LinkedIn a partir deste artigo do blog.",
  "marketplace.plugin.blotato.prompt.schedule": "Agende este post para terça às 9:00 na minha conta do X.",
  "marketplace.plugin.blotato.prompt.queue": "Quais posts estão agendados para esta semana?",
  "marketplace.plugin.brex.tagline": "Despesas, cartões e contas a pagar",
  "marketplace.plugin.brex.description":
    "O Brex permite que agentes consultem despesas, usuários, cartões, transações bancárias e contas a pagar na conta do usuário conectado. Cada usuário entra com a própria conta Brex pelo navegador.",
  "marketplace.plugin.brex.app":
    "Consulta de despesas, cartões, transações e contas a pagar, através do servidor MCP do Brex com login pelo navegador.",
  "marketplace.plugin.brex.prompt.missingReceipts": "Quais das minhas despesas deste mês estão sem comprovante?",
  "marketplace.plugin.brex.prompt.teamSpend": "Resuma os gastos com cartão por equipe no último trimestre.",
  "marketplace.plugin.brex.prompt.bills": "Quais contas vencem nas próximas duas semanas?",
  "marketplace.plugin.brightdata.tagline": "Busca e coleta de dados na web",
  "marketplace.plugin.brightdata.description":
    "A Bright Data permite que agentes pesquisem na web, leiam páginas como Markdown e coletem dados estruturados de sites públicos pela infraestrutura de desbloqueio e de navegador da Bright Data. Cada usuário entra com a própria conta Bright Data pelo navegador, e as requisições usam a cota dessa conta.",
  "marketplace.plugin.brightdata.app":
    "Busca na web, coleta de páginas e dados estruturados da web, através do servidor MCP da Bright Data com login pelo navegador.",
  "marketplace.plugin.brightdata.prompt.search": "Pesquise na web avaliações recentes deste produto e resuma-as.",
  "marketplace.plugin.brightdata.prompt.scrape": "Leia esta página como Markdown e liste os preços que ela mostra.",
  "marketplace.plugin.brightdata.prompt.compare":
    "Colete as páginas públicas de preços destes três concorrentes e compare os planos.",
  "marketplace.plugin.browserless.tagline": "Navegadores na nuvem para agentes",
  "marketplace.plugin.browserless.description":
    "O Browserless permite que agentes abram páginas em um navegador hospedado, leiam o conteúdo, tirem capturas de tela e gerem PDFs, inclusive em sites que precisam de JavaScript. Cada usuário entra com a própria conta Browserless pelo navegador.",
  "marketplace.plugin.browserless.app":
    "Sessões de navegador hospedado, conteúdo de páginas, capturas de tela e PDFs, através do servidor MCP do Browserless com login pelo navegador.",
  "marketplace.plugin.browserless.prompt.readPage": "Abra esta página em um navegador e me dê o texto principal dela.",
  "marketplace.plugin.browserless.prompt.screenshot":
    "Tire uma captura de tela da página inteira da nossa página de preços.",
  "marketplace.plugin.browserless.prompt.pdf": "Gere um PDF deste artigo.",
  "marketplace.plugin.buffer.tagline": "Agendamento de redes sociais",
  "marketplace.plugin.buffer.description":
    "O Buffer permite que agentes leiam os canais conectados, a fila de posts, rascunhos e ideias, leiam as análises dos posts e rascunhem, agendem ou editem posts. Cada usuário entra com a própria conta Buffer pelo navegador.",
  "marketplace.plugin.buffer.app":
    "Canais, fila, rascunhos, ideias e análises de posts, através do servidor MCP do Buffer com login pelo navegador.",
  "marketplace.plugin.buffer.prompt.queue": "O que tenho na minha fila do Buffer para esta semana?",
  "marketplace.plugin.buffer.prompt.draft":
    "Rascunhe um post no LinkedIn sobre nossa nova versão e salve como rascunho no Buffer.",
  "marketplace.plugin.buffer.prompt.analytics": "Quais dos meus posts do mês passado tiveram mais engajamento?",
  "marketplace.plugin.buildkite.tagline": "Pipelines e builds de CI",
  "marketplace.plugin.buildkite.description":
    "O Buildkite permite que agentes leiam pipelines, builds, jobs, logs e resultados de testes, e descubram por que um build falhou, nas organizações da conta conectada. Cada usuário entra com a própria conta Buildkite pelo navegador.",
  "marketplace.plugin.buildkite.app":
    "Pipelines, builds, logs de jobs e resultados de testes, através do servidor MCP do Buildkite com login pelo navegador.",
  "marketplace.plugin.buildkite.prompt.failedBuild": "Por que o último build na main falhou?",
  "marketplace.plugin.buildkite.prompt.flaky": "Quais testes mais falharam nos builds da última semana?",
  "marketplace.plugin.buildkite.prompt.status": "Mostre o status dos builds em aberto desta branch.",
  "marketplace.plugin.calendly.tagline": "Agendamento e disponibilidade",
  "marketplace.plugin.calendly.description":
    "O Calendly permite que agentes verifiquem a disponibilidade, consultem eventos agendados e convidados e gerenciem tipos de evento e links de agendamento. Cada usuário entra com a própria conta Calendly pelo navegador.",
  "marketplace.plugin.calendly.app":
    "Disponibilidade, eventos agendados e links de agendamento, através do servidor MCP do Calendly com login pelo navegador.",
  "marketplace.plugin.calendly.prompt.week": "Quais reuniões do Calendly tenho esta semana?",
  "marketplace.plugin.calendly.prompt.availability": "Quando estou livre para uma reunião de 30 minutos na quinta?",
  "marketplace.plugin.calendly.prompt.link": "Me dê o link de agendamento do meu tipo de evento de conversa inicial.",
  "marketplace.plugin.cartesia.tagline": "Fala e vozes",
  "marketplace.plugin.cartesia.description":
    "A Cartesia permite que agentes transformem texto em fala, transcrevam áudio e listem, clonem e localizem vozes. Cada usuário entra com a própria conta Cartesia pelo navegador, e cada geração usa créditos dessa conta.",
  "marketplace.plugin.cartesia.app":
    "Texto para fala, transcrição e gestão de vozes, através do servidor MCP da Cartesia com login pelo navegador.",
  "marketplace.plugin.cartesia.prompt.speech":
    "Leia este parágrafo em voz alta com uma voz acolhedora da Cartesia e me dê o áudio.",
  "marketplace.plugin.cartesia.prompt.voices": "Liste as vozes da Cartesia que falam alemão.",
  "marketplace.plugin.cartesia.prompt.transcribe": "Transcreva este arquivo de áudio.",
  "marketplace.plugin.circleback.tagline": "Notas e transcrições de reuniões",
  "marketplace.plugin.circleback.description":
    "O Circleback permite que agentes pesquisem reuniões, leiam notas, transcrições e itens de ação e consultem as pessoas e empresas que aparecem nelas. Cada usuário entra com a própria conta Circleback pelo navegador.",
  "marketplace.plugin.circleback.app":
    "Reuniões, notas, transcrições e itens de ação, através do servidor MCP do Circleback com login pelo navegador.",
  "marketplace.plugin.circleback.prompt.lastMeeting": "Resuma minha última reunião com a Acme e os itens de ação dela.",
  "marketplace.plugin.circleback.prompt.mentions":
    "Encontre onde preços foram assunto nas transcrições das reuniões deste mês.",
  "marketplace.plugin.circleback.prompt.openItems": "Quais itens de ação atribuídos a mim ainda estão em aberto?",
  "marketplace.plugin.clarify.tagline": "Dados e sinais industriais",
  "marketplace.plugin.clarify.description":
    "O Clarify permite que agentes leiam sinais, séries temporais e eventos dos dados industriais da organização Clarify conectada. Cada usuário entra com a própria conta Clarify pelo navegador.",
  "marketplace.plugin.clarify.app":
    "Sinais industriais, séries temporais e eventos, através do servidor MCP do Clarify com login pelo navegador.",
  "marketplace.plugin.clarify.prompt.trend": "Como os sinais de temperatura deste local mudaram nas últimas 24 horas?",
  "marketplace.plugin.clarify.prompt.anomalies": "Quais sinais saíram da faixa normal esta semana?",
  "marketplace.plugin.clarify.prompt.find": "Encontre os sinais que medem a pressão da bomba.",
  "marketplace.plugin.clerk.tagline": "Autenticação e usuários",
  "marketplace.plugin.clerk.description":
    "O Clerk permite que agentes criem e configurem aplicações Clerk, vejam as configurações de autenticação, gerenciem usuários e verifiquem os registros DNS de instâncias de produção. Cada usuário entra com a própria conta Clerk pelo navegador.",
  "marketplace.plugin.clerk.app":
    "Aplicações, configurações de autenticação e usuários, através do servidor MCP do Clerk com login pelo navegador.",
  "marketplace.plugin.clerk.prompt.apps": "Liste minhas aplicações do Clerk e as instâncias delas.",
  "marketplace.plugin.clerk.prompt.signups": "Quem se cadastrou na minha instância de desenvolvimento esta semana?",
  "marketplace.plugin.clerk.prompt.dns": "Quais registros DNS minha instância de produção ainda precisa?",
  "marketplace.plugin.clickhouse.tagline": "Consultas somente leitura no ClickHouse Cloud",
  "marketplace.plugin.clickhouse.description":
    "O ClickHouse Cloud permite que agentes listem serviços, bancos de dados e tabelas, executem consultas SELECT somente leitura e leiam backups, ClickPipes e custos. Cada usuário entra com a própria conta ClickHouse Cloud pelo navegador, e o servidor MCP remoto precisa estar ativado em cada serviço.",
  "marketplace.plugin.clickhouse.app":
    "Serviços, esquemas, consultas somente leitura e custos, através do servidor MCP do ClickHouse Cloud com login pelo navegador.",
  "marketplace.plugin.clickhouse.prompt.tables":
    "Quais tabelas estão no banco de dados analytics do meu serviço de produção?",
  "marketplace.plugin.clickhouse.prompt.query": "Quantos eventos por dia armazenamos na semana passada?",
  "marketplace.plugin.clickhouse.prompt.cost": "Quanto minha organização do ClickHouse Cloud custou no mês passado?",
  "marketplace.plugin.close.tagline": "CRM de vendas",
  "marketplace.plugin.close.description":
    "O Close permite que agentes pesquisem leads, contatos e oportunidades, leiam o histórico de atividades e registrem notas e tarefas. Cada usuário entra com a própria conta Close pelo navegador e escolhe os escopos de acesso no login.",
  "marketplace.plugin.close.app":
    "Leads, contatos, oportunidades e atividades, através do servidor MCP do Close com login pelo navegador.",
  "marketplace.plugin.close.prompt.stale":
    "Quais oportunidades em aberto ficaram sem atividade nas últimas duas semanas?",
  "marketplace.plugin.close.prompt.lead": "Resuma o histórico do lead da Acme.",
  "marketplace.plugin.close.prompt.note": "Registre uma nota neste lead com os pontos da chamada de hoje.",
  "marketplace.plugin.cloudinary.tagline": "Assets de imagem e vídeo",
  "marketplace.plugin.cloudinary.description":
    "O Cloudinary permite que agentes pesquisem, enviem, etiquetem e organizem imagens, vídeos e arquivos, e criem URLs de transformação. Cada usuário entra com a própria conta Cloudinary pelo navegador.",
  "marketplace.plugin.cloudinary.app":
    "Busca, envio e etiquetas de assets, e pastas, através do servidor MCP do Cloudinary com login pelo navegador.",
  "marketplace.plugin.cloudinary.prompt.find":
    "Encontre as imagens de produto com a tag summer na minha conta do Cloudinary.",
  "marketplace.plugin.cloudinary.prompt.upload": "Envie esta imagem para a pasta marketing.",
  "marketplace.plugin.cloudinary.prompt.resize":
    "Me dê uma URL desta imagem redimensionada para 800 pixels de largura.",
  "marketplace.plugin.coda.tagline": "Docs, páginas e tabelas",
  "marketplace.plugin.coda.description":
    "O Coda permite que agentes leiam e escrevam docs, páginas e tabelas no espaço de trabalho da conta conectada. Cada usuário entra com a própria conta Coda pelo navegador.",
  "marketplace.plugin.coda.app": "Docs, páginas e tabelas, através do servidor MCP do Coda com login pelo navegador.",
  "marketplace.plugin.coda.prompt.summary": "Resuma o doc do plano do projeto no Coda.",
  "marketplace.plugin.coda.prompt.table":
    "Quais linhas da tabela do acompanhamento de lançamento ainda estão em aberto?",
  "marketplace.plugin.coda.prompt.page": "Rascunhe uma nova página neste doc com as notas da reunião de hoje.",
  "marketplace.plugin.coingecko.tagline": "Dados do mercado cripto",
  "marketplace.plugin.coingecko.description":
    "O CoinGecko permite que agentes leiam preços atuais e históricos de criptomoedas, capitalização de mercado, volume de negociação e dados de tokens da API do CoinGecko. O servidor público não precisa de conta nem de chave.",
  "marketplace.plugin.coingecko.app":
    "Preços e dados de mercado cripto, através do servidor MCP do CoinGecko sem login.",
  "marketplace.plugin.coingecko.prompt.price": "Quais são os preços atuais do Bitcoin e do Ethereum em EUR?",
  "marketplace.plugin.coingecko.prompt.topMovers": "Qual das 100 maiores moedas mais se moveu nas últimas 24 horas?",
  "marketplace.plugin.coingecko.prompt.history": "Mostre o preço de fechamento diário da Solana nos últimos 30 dias.",
  "marketplace.plugin.coinmarketcap.tagline": "Dados do mercado cripto e notícias",
  "marketplace.plugin.coinmarketcap.description":
    "O CoinMarketCap permite que agentes leiam preços de criptomoedas, dados de mercado, indicadores técnicos, métricas on-chain, sentimento de mercado e notícias cripto do CoinMarketCap. Cada usuário entra com a própria conta CoinMarketCap pelo navegador, ou conecta com uma chave de API. Uma conta gratuita inclui créditos mensais. As ferramentas só leem dados: elas não negociam nem movem fundos.",
  "marketplace.plugin.coinmarketcap.app":
    "Preços cripto, dados de mercado, indicadores e notícias, através do servidor MCP do CoinMarketCap com login pelo navegador ou uma chave de API.",
  "marketplace.plugin.coinmarketcap.prompt.price":
    "Quais são os preços atuais do Bitcoin e do Ethereum, e como eles mudaram nos últimos 7 dias?",
  "marketplace.plugin.coinmarketcap.prompt.market":
    "Me dê uma visão geral do mercado: capitalização total, dominância do Bitcoin e o índice Fear and Greed.",
  "marketplace.plugin.coinmarketcap.prompt.rsi":
    "Mostre o RSI de 14 dias e o MACD da Solana e me diga o que eles sugerem.",
  "marketplace.plugin.convex.tagline": "Guia de configuração de apps Convex",
  "marketplace.plugin.convex.description":
    "O Convex dá aos agentes o runbook do Convex para começar um app novo ou adicionar o Convex a um projeto existente, além de orientações sobre índices, paginação e escala. Essas ferramentas de orientação não precisam de conta nem de chave.",
  "marketplace.plugin.convex.app":
    "Guia de configuração e escala de apps Convex, através do servidor MCP do Convex sem login.",
  "marketplace.plugin.convex.prompt.newApp":
    "Comece um novo app Convex para uma lista de tarefas compartilhada com login.",
  "marketplace.plugin.convex.prompt.addConvex": "Adicione o Convex como backend deste projeto React existente.",
  "marketplace.plugin.convex.prompt.scaling":
    "Como devo indexar e paginar uma tabela de mensagens que vai crescer para milhões de linhas?",
  "marketplace.plugin.craft.tagline": "Notas, docs e tarefas",
  "marketplace.plugin.craft.description":
    "O Craft permite que agentes leiam, pesquisem e atualizem documentos e tarefas no espaço do Craft que o usuário aprova. Cada usuário entra com a própria conta Craft pelo navegador.",
  "marketplace.plugin.craft.app":
    "Documentos, busca e tarefas, através do servidor MCP do Craft com login pelo navegador.",
  "marketplace.plugin.craft.prompt.search": "Encontre minhas notas do Craft sobre o roadmap do 3º trimestre.",
  "marketplace.plugin.craft.prompt.summary": "Resuma as notas diárias desta semana.",
  "marketplace.plugin.craft.prompt.tasks": "Adicione estes itens de ação como tarefas no Craft.",
  "marketplace.plugin.crustdata.tagline": "Dados de empresas e pessoas",
  "marketplace.plugin.crustdata.description":
    "O Crustdata permite que agentes pesquisem e enriqueçam dados de empresas e pessoas, pesquisem vagas e acompanhem posts sociais. Cada usuário entra com a própria conta Crustdata pelo navegador, e cada requisição usa créditos dessa conta.",
  "marketplace.plugin.crustdata.app":
    "Busca e enriquecimento de empresas e pessoas, vagas e posts, através do servidor MCP do Crustdata com login pelo navegador.",
  "marketplace.plugin.crustdata.prompt.companies":
    "Encontre empresas de fintech na Série A em Berlim com 50 a 200 funcionários.",
  "marketplace.plugin.crustdata.prompt.profile":
    "Me dê um perfil desta empresa: número de funcionários, investimento e contratações recentes.",
  "marketplace.plugin.crustdata.prompt.jobs": "Para quais vagas de engenharia esta empresa está contratando agora?",
  "marketplace.plugin.customerio.tagline": "Dados de mensagens para clientes",
  "marketplace.plugin.customerio.description":
    "O Customer.io permite que agentes leiam pessoas, segmentos, campanhas, broadcasts e métricas de mensagens nos espaços de trabalho que o usuário escolhe. Cada usuário entra com a própria conta Customer.io pelo navegador, e um administrador precisa ativar o MCP na conta antes.",
  "marketplace.plugin.customerio.app":
    "Pessoas, segmentos, campanhas e métricas de mensagens, através do servidor MCP do Customer.io com login pelo navegador.",
  "marketplace.plugin.customerio.prompt.campaigns": "Como minhas campanhas ativas do Customer.io foram no mês passado?",
  "marketplace.plugin.customerio.prompt.segment": "Quantas pessoas há no segmento de usuários em teste?",
  "marketplace.plugin.customerio.prompt.person": "Mostre o perfil e as mensagens recentes deste cliente.",
  "marketplace.plugin.dart.tagline": "Tarefas e docs de projetos",
  "marketplace.plugin.dart.description":
    "O Dart permite que agentes leiam, criem e atualizem tarefas, projetos e docs no espaço de trabalho da conta conectada. Cada usuário entra com a própria conta Dart pelo navegador.",
  "marketplace.plugin.dart.app": "Tarefas, projetos e docs, através do servidor MCP do Dart com login pelo navegador.",
  "marketplace.plugin.dart.prompt.mine": "Quais tarefas do Dart estão atribuídas a mim esta semana?",
  "marketplace.plugin.dart.prompt.create": "Crie tarefas no Dart para cada etapa deste plano.",
  "marketplace.plugin.dart.prompt.doc": "Resuma o doc do briefing do projeto no Dart.",
  "marketplace.plugin.datadog.tagline": "Monitoramento, logs e traces",
  "marketplace.plugin.datadog.description":
    "O Datadog permite que agentes pesquisem logs, métricas, traces, monitores, dashboards e incidentes na organização da conta conectada. Cada usuário entra com a própria conta Datadog no site US1 pelo navegador.",
  "marketplace.plugin.datadog.app":
    "Logs, métricas, traces, monitores e incidentes, através do servidor MCP do Datadog com login pelo navegador.",
  "marketplace.plugin.datadog.prompt.errors": "Quais serviços tiveram mais erros na última hora?",
  "marketplace.plugin.datadog.prompt.monitor": "Por que o monitor de latência do checkout está alertando?",
  "marketplace.plugin.datadog.prompt.incident": "Resuma os incidentes em aberto e o status deles.",
  "marketplace.plugin.datadogEu.tagline": "Monitoramento, logs e traces",
  "marketplace.plugin.datadogEu.description":
    "O Datadog EU permite que agentes pesquisem logs, métricas, traces, monitores, dashboards e incidentes na organização da conta conectada. Cada usuário entra com a própria conta Datadog no site EU (datadoghq.eu) pelo navegador.",
  "marketplace.plugin.datadogEu.app":
    "Logs, métricas, traces, monitores e incidentes, através do servidor MCP EU do Datadog com login pelo navegador.",
  "marketplace.plugin.datadogEu.prompt.errors": "Quais serviços tiveram mais erros na última hora?",
  "marketplace.plugin.datadogEu.prompt.monitor": "Por que o monitor de latência do checkout está alertando?",
  "marketplace.plugin.datadogEu.prompt.incident": "Resuma os incidentes em aberto e o status deles.",
  "marketplace.plugin.dataforseo.tagline": "Dados de SEO e busca",
  "marketplace.plugin.dataforseo.description":
    "O DataForSEO permite que agentes leiam resultados de busca, volumes de palavras-chave, backlinks, rankings e dados on-page. Cada usuário entra com a própria conta DataForSEO pelo navegador, e cada requisição é paga com o saldo dessa conta.",
  "marketplace.plugin.dataforseo.app":
    "Resultados de busca, palavras-chave, backlinks e rankings, através do servidor MCP do DataForSEO com login pelo navegador.",
  "marketplace.plugin.dataforseo.prompt.keywords": "Qual é o volume de busca mensal destas palavras-chave nos EUA?",
  "marketplace.plugin.dataforseo.prompt.serp": "Quem está entre os dez primeiros no Google para esta busca?",
  "marketplace.plugin.dataforseo.prompt.backlinks": "Resuma o perfil de backlinks deste domínio.",
  "marketplace.plugin.dealroom.tagline": "Dados de startups e investidores",
  "marketplace.plugin.dealroom.description":
    "O Dealroom permite que agentes pesquisem empresas, investidores, rodadas de investimento e fundadores, e analisem investidores e coinvestidores. Cada usuário entra com a própria conta Dealroom pelo navegador, e o acesso por MCP exige uma licença Dealroom Premium.",
  "marketplace.plugin.dealroom.app":
    "Empresas, investidores, rodadas de investimento e fundadores, através do servidor MCP do Dealroom com login pelo navegador.",
  "marketplace.plugin.dealroom.prompt.rounds":
    "Quais startups de tecnologia climática na Europa levantaram uma Série A neste trimestre?",
  "marketplace.plugin.dealroom.prompt.investor": "Em quais empresas este investidor apostou nos últimos dois anos?",
  "marketplace.plugin.dealroom.prompt.company":
    "Me dê um perfil desta startup: investimento, investidores e número de funcionários.",
  "marketplace.plugin.deepledger.tagline": "Contabilidade para QuickBooks e Xero",
  "marketplace.plugin.deepledger.description":
    "O DeepLedger permite que agentes leiam e registrem transações, relatórios, contas a receber e contas a pagar no QuickBooks Online, no Xero e no Bill.com, e ajudem com conciliação e fechamento do mês. Cada usuário entra com a própria conta DeepLedger pelo navegador.",
  "marketplace.plugin.deepledger.app":
    "Contabilidade, relatórios e fechamento do mês, através do servidor MCP do DeepLedger com login pelo navegador.",
  "marketplace.plugin.deepledger.prompt.pnl": "Mostre a demonstração de resultados do mês passado.",
  "marketplace.plugin.deepledger.prompt.uncategorized": "Quais transações bancárias ainda estão sem categoria?",
  "marketplace.plugin.deepledger.prompt.receivables": "Quais faturas estão atrasadas há mais de 30 dias?",
  "marketplace.plugin.deepwiki.tagline": "Docs de repositórios públicos do GitHub",
  "marketplace.plugin.deepwiki.description":
    "O DeepWiki permite que agentes leiam a documentação gerada de repositórios públicos do GitHub e façam perguntas sobre o código deles. Não precisa de conta nem de chave.",
  "marketplace.plugin.deepwiki.app":
    "Documentação de repositórios e perguntas sobre código, através do servidor MCP do DeepWiki sem login.",
  "marketplace.plugin.deepwiki.prompt.architecture": "Explique a arquitetura do repositório facebook/react.",
  "marketplace.plugin.deepwiki.prompt.whereDefined": "No vercel/next.js, onde o cache do roteador é implementado?",
  "marketplace.plugin.deepwiki.prompt.topics": "Liste os tópicos de documentação do repositório tokio-rs/tokio.",
  "marketplace.plugin.dida365.tagline": "Tarefas e listas",
  "marketplace.plugin.dida365.description":
    "O DIDA (滴答清单) permite que agentes leiam, adicionem e atualizem tarefas e listas. Cada usuário entra com a própria conta DIDA pelo navegador.",
  "marketplace.plugin.dida365.app": "Tarefas e listas, através do servidor MCP do DIDA com login pelo navegador.",
  "marketplace.plugin.dida365.prompt.today": "Quais tarefas do DIDA vencem hoje?",
  "marketplace.plugin.dida365.prompt.capture": "Adicione estes itens de ação à minha Inbox do DIDA.",
  "marketplace.plugin.dida365.prompt.week": "Quais tarefas do DIDA eu concluí na semana passada?",
  "marketplace.plugin.digitalocean.tagline": "Recursos de nuvem e apps",
  "marketplace.plugin.digitalocean.description":
    "A DigitalOcean permite que agentes encontrem e executem ferramentas do App Platform, Droplets, bancos de dados, Kubernetes, Spaces e rede por um único endereço de roteador. Cada usuário entra com a própria conta DigitalOcean pelo navegador.",
  "marketplace.plugin.digitalocean.app":
    "Apps, Droplets, bancos de dados e outros recursos de nuvem, através do servidor MCP da DigitalOcean com login pelo navegador.",
  "marketplace.plugin.digitalocean.prompt.droplets": "Liste meus Droplets com as regiões e os tamanhos deles.",
  "marketplace.plugin.digitalocean.prompt.deploy": "Por que o último deploy do meu app no App Platform falhou?",
  "marketplace.plugin.digitalocean.prompt.databases":
    "Quais bancos de dados gerenciados eu tenho, e qual plano cada um usa?",
  "marketplace.plugin.dropbox.tagline": "Arquivos e pastas",
  "marketplace.plugin.dropbox.description":
    "O Dropbox permite que agentes listem, pesquisem, leiam e enviem arquivos e pastas, e criem links de compartilhamento. Cada usuário entra com a própria conta Dropbox pelo navegador.",
  "marketplace.plugin.dropbox.app":
    "Busca, leitura, envio e compartilhamento de arquivos, através do servidor MCP do Dropbox com login pelo navegador.",
  "marketplace.plugin.dropbox.prompt.find":
    "Encontre a versão mais recente do relatório do 3º trimestre no meu Dropbox.",
  "marketplace.plugin.dropbox.prompt.summary": "Resuma os PDFs da minha pasta Contratos.",
  "marketplace.plugin.dropbox.prompt.save": "Salve este rascunho na minha pasta Rascunhos do Dropbox.",
  "marketplace.plugin.eden.tagline": "Conteúdo e posts de criadores",
  "marketplace.plugin.eden.description":
    "O Eden permite que agentes pesquisem posts sociais, leiam análises de várias plataformas e rascunhem e agendem posts, que aguardam a aprovação do usuário. Cada usuário entra com a própria conta Eden pelo navegador.",
  "marketplace.plugin.eden.app":
    "Pesquisa de posts, análises, rascunhos e agendamento, através do servidor MCP do Eden com login pelo navegador.",
  "marketplace.plugin.eden.prompt.trends": "Quais posts do meu nicho tiveram o melhor desempenho esta semana?",
  "marketplace.plugin.eden.prompt.analytics": "Como meus posts foram nas várias plataformas no mês passado?",
  "marketplace.plugin.eden.prompt.draft": "Rascunhe três ideias de post a partir deste artigo e salve-as no Eden.",
  "marketplace.plugin.era.tagline": "Finanças pessoais",
  "marketplace.plugin.era.description":
    "A Era permite que agentes leiam as contas, transações e insights das contas bancárias que o usuário conecta à Era. Cada usuário entra com a própria conta Era pelo navegador.",
  "marketplace.plugin.era.app":
    "Contas, transações e insights, através do servidor MCP da Era com login pelo navegador.",
  "marketplace.plugin.era.prompt.spending": "Quanto gastei em restaurantes no mês passado?",
  "marketplace.plugin.era.prompt.subscriptions": "Quais assinaturas recorrentes eu estou pagando?",
  "marketplace.plugin.era.prompt.balances": "Resuma os saldos das minhas contas.",
  "marketplace.plugin.etoro.tagline": "Carteira e dados de mercado",
  "marketplace.plugin.etoro.description":
    "O eToro permite que agentes leiam a carteira, as posições e os dados de mercado do usuário pela API pública do eToro, e consultem as rotas da API. Cada usuário entra com a própria conta eToro pelo navegador, e o servidor também pode chamar rotas da API que alteram a conta, como ordens.",
  "marketplace.plugin.etoro.app":
    "Carteira, posições e rotas da API pública, através do servidor MCP do eToro com login pelo navegador.",
  "marketplace.plugin.etoro.prompt.portfolio": "Resuma minha carteira do eToro e como ela se moveu hoje.",
  "marketplace.plugin.etoro.prompt.copied": "Quais traders eu copio, e como eles estão indo?",
  "marketplace.plugin.etoro.prompt.routes": "Quais rotas da API pública do eToro retornam dados de mercado?",
  "marketplace.plugin.evernote.tagline": "Notas e cadernos",
  "marketplace.plugin.evernote.description":
    "O Evernote permite que agentes leiam, pesquisem e criem notas. Cada usuário entra com a própria conta Evernote pelo navegador.",
  "marketplace.plugin.evernote.app":
    "Busca, leitura e criação de notas, através do servidor MCP do Evernote com login pelo navegador.",
  "marketplace.plugin.evernote.prompt.search": "Encontre minhas notas do Evernote sobre a reforma da cozinha.",
  "marketplace.plugin.evernote.prompt.summary": "Resuma as notas que salvei na semana passada.",
  "marketplace.plugin.evernote.prompt.create": "Crie uma nota no Evernote com estas anotações da reunião.",
  "marketplace.plugin.exa.tagline": "Busca na web para agentes",
  "marketplace.plugin.exa.description":
    "O Exa permite que agentes pesquisem na web e leiam páginas como texto limpo. Não precisa de conta nem de chave.",
  "marketplace.plugin.exa.app": "Busca na web e leitura de páginas, através do servidor MCP do Exa sem login.",
  "marketplace.plugin.exa.prompt.findPapers":
    "Encontre artigos recentes sobre avaliação de geração aumentada por recuperação.",
  "marketplace.plugin.exa.prompt.companyResearch":
    "Encontre as páginas oficiais de documentação da API Stripe Billing.",
  "marketplace.plugin.exa.prompt.readPage": "Leia este post de blog e liste os pontos principais.",
  "marketplace.plugin.excalidraw.tagline": "Diagramas feitos à mão",
  "marketplace.plugin.excalidraw.description":
    "O Excalidraw permite que agentes desenhem diagramas em estilo feito à mão no chat e os exportem para excalidraw.com como um link compartilhável. Não precisa de conta nem de chave.",
  "marketplace.plugin.excalidraw.app":
    "Desenho e exportação de diagramas, através do servidor MCP do Excalidraw sem login.",
  "marketplace.plugin.excalidraw.prompt.architecture":
    "Desenhe um diagrama de um app web com um balanceador de carga, dois servidores de API e um banco de dados.",
  "marketplace.plugin.excalidraw.prompt.flow": "Esboce o fluxo de cadastro, da landing page até o primeiro login.",
  "marketplace.plugin.excalidraw.prompt.export": "Exporte este diagrama para o Excalidraw e me dê o link.",
  "marketplace.plugin.extend.tagline": "Cartões virtuais e gastos",
  "marketplace.plugin.extend.description":
    "O Extend permite que agentes consultem cartões virtuais, transações de cartão e comprovantes na conta Extend conectada. Cada usuário entra com a própria conta Extend pelo navegador.",
  "marketplace.plugin.extend.app":
    "Consulta de cartões virtuais, transações e comprovantes, através do servidor MCP do Extend com login pelo navegador.",
  "marketplace.plugin.extend.prompt.cardSpend": "Quais cartões virtuais tiveram mais gastos neste mês?",
  "marketplace.plugin.extend.prompt.missingReceipts":
    "Liste as transações da semana passada que estão sem comprovante.",
  "marketplace.plugin.extend.prompt.cardSummary":
    "Resuma os limites e o saldo restante dos meus cartões virtuais ativos.",
  "marketplace.plugin.fal.tagline": "Modelos de mídia generativa",
  "marketplace.plugin.fal.description":
    "O fal permite que agentes encontrem modelos de geração de imagem, vídeo e áudio e os executem com a conta fal conectada. Cada usuário entra com a própria conta fal pelo navegador.",
  "marketplace.plugin.fal.app":
    "Busca de modelos e geração de imagem, vídeo e áudio, através do servidor MCP do fal com login pelo navegador.",
  "marketplace.plugin.fal.prompt.findModel":
    "Quais modelos do fal podem transformar a foto de um produto em um vídeo curto?",
  "marketplace.plugin.fal.prompt.generateImage":
    "Gere uma imagem quadrada de um farol ao amanhecer em estilo de ilustração plana.",
  "marketplace.plugin.fal.prompt.modelInputs": "Quais entradas e opções o modelo de imagem FLUX aceita no fal?",
  "marketplace.plugin.fanvue.tagline": "Insights da conta de criador",
  "marketplace.plugin.fanvue.description":
    "O Fanvue permite que agentes leiam ganhos, assinantes, mensagens e posts na conta de criador Fanvue conectada. Cada usuário entra com a própria conta Fanvue pelo navegador.",
  "marketplace.plugin.fanvue.app":
    "Acesso a ganhos, assinantes, mensagens e posts, através do servidor MCP do Fanvue com login pelo navegador.",
  "marketplace.plugin.fanvue.prompt.earnings": "Como meus ganhos deste mês se comparam com os do mês passado?",
  "marketplace.plugin.fanvue.prompt.unread": "Quais mensagens de assinantes ainda estão esperando resposta?",
  "marketplace.plugin.fanvue.prompt.draftPost":
    "Rascunhe uma legenda para um post que anuncia minha nova programação semanal.",
  "marketplace.plugin.fastmail.tagline": "E-mail, agenda e contatos",
  "marketplace.plugin.fastmail.description":
    "O Fastmail permite que agentes pesquisem e leiam e-mails, consultem agendas e busquem contatos na conta Fastmail conectada. Cada usuário entra pelo navegador e escolhe qual acesso dar, incluindo o envio.",
  "marketplace.plugin.fastmail.app":
    "Acesso a e-mail, agenda e contatos, através do servidor MCP do Fastmail com login pelo navegador.",
  "marketplace.plugin.fastmail.prompt.inboxSummary": "Resuma os e-mails não lidos de hoje na minha caixa de entrada.",
  "marketplace.plugin.fastmail.prompt.calendar": "O que tenho na agenda para amanhã?",
  "marketplace.plugin.fastmail.prompt.draftReply": "Rascunhe uma resposta ao último e-mail do meu locador.",
  "marketplace.plugin.fathom.tagline": "Notas e transcrições de reuniões",
  "marketplace.plugin.fathom.description":
    "O Fathom permite que agentes pesquisem reuniões gravadas e leiam os resumos, as transcrições e os itens de ação na conta Fathom conectada. Cada usuário entra com a própria conta Fathom pelo navegador.",
  "marketplace.plugin.fathom.app":
    "Busca de reuniões, resumos, transcrições e itens de ação, através do servidor MCP do Fathom com login pelo navegador.",
  "marketplace.plugin.fathom.prompt.lastCall": "Resuma minha última chamada com um cliente e liste os itens de ação.",
  "marketplace.plugin.fathom.prompt.searchMeetings": "Encontre as reuniões deste mês em que preços foram assunto.",
  "marketplace.plugin.fathom.prompt.followUp":
    "Rascunhe um e-mail de acompanhamento da reunião de ontem com a equipe de design.",
  "marketplace.plugin.feishu.tagline": "Docs, mensagens e grupos",
  "marketplace.plugin.feishu.description":
    "O Feishu permite que agentes leiam e editem documentos na nuvem e leiam mensagens e grupos na conta Feishu conectada. Cada usuário entra com a própria conta Feishu pelo navegador.",
  "marketplace.plugin.feishu.app":
    "Acesso a documentos na nuvem, mensagens e grupos, através do servidor MCP do Feishu com login pelo navegador.",
  "marketplace.plugin.feishu.prompt.docSummary":
    "Resuma o documento do Feishu sobre o plano de lançamento do 3º trimestre.",
  "marketplace.plugin.feishu.prompt.groupCatchup": "O que o grupo do projeto discutiu hoje?",
  "marketplace.plugin.feishu.prompt.draftDoc":
    "Rascunhe um documento do Feishu com a pauta da reunião de equipe da próxima semana.",
  "marketplace.plugin.fellow.tagline": "Notas e ações de reuniões",
  "marketplace.plugin.fellow.description":
    "O Fellow permite que agentes pesquisem reuniões e leiam os resumos, as transcrições e os itens de ação no espaço de trabalho Fellow conectado. Um administrador do espaço de trabalho precisa ativar o servidor MCP, e cada usuário entra pelo navegador.",
  "marketplace.plugin.fellow.app":
    "Resumos, transcrições e itens de ação de reuniões, através do servidor MCP do Fellow com login pelo navegador.",
  "marketplace.plugin.fellow.prompt.openActions":
    "Quais itens de ação das minhas reuniões desta semana ainda estão em aberto?",
  "marketplace.plugin.fellow.prompt.meetingSummary": "Resuma a última reunião de revisão de produto.",
  "marketplace.plugin.fellow.prompt.prep":
    "Prepare tópicos de conversa para minha próxima reunião individual com base nas nossas reuniões anteriores.",
  "marketplace.plugin.fireflies.tagline": "Transcrições de reuniões e busca",
  "marketplace.plugin.fireflies.description":
    "O Fireflies.ai permite que agentes pesquisem transcrições de reuniões e leiam resumos e itens de ação na conta Fireflies conectada. Cada usuário entra com a própria conta Fireflies pelo navegador.",
  "marketplace.plugin.fireflies.app":
    "Busca de transcrições, resumos e itens de ação, através do servidor MCP do Fireflies.ai com login pelo navegador.",
  "marketplace.plugin.fireflies.prompt.recentMeetings":
    "Liste minhas reuniões desta semana com um resumo de uma linha de cada.",
  "marketplace.plugin.fireflies.prompt.searchTopic":
    "Encontre o que foi dito sobre a data de renovação nas minhas chamadas com a Acme.",
  "marketplace.plugin.fireflies.prompt.actionItems": "Reúna os itens de ação atribuídos a mim nas reuniões de ontem.",
  "marketplace.plugin.floot.tagline": "Crie e edite apps web",
  "marketplace.plugin.floot.description":
    "O Floot permite que agentes criem, editem, executem e publiquem apps Floot na conta Floot conectada. Cada usuário entra com a própria conta Floot pelo navegador.",
  "marketplace.plugin.floot.app":
    "Criação, edição, execução e publicação de apps, através do servidor MCP do Floot com login pelo navegador.",
  "marketplace.plugin.floot.prompt.newApp": "Crie um app Floot que acompanha as metas semanais da minha equipe.",
  "marketplace.plugin.floot.prompt.listApps": "Liste meus apps do Floot e quando cada um foi alterado pela última vez.",
  "marketplace.plugin.floot.prompt.editApp":
    "Adicione um botão de modo escuro ao meu app de acompanhamento de hábitos.",
  "marketplace.plugin.folk.tagline": "CRM de relacionamento",
  "marketplace.plugin.folk.description":
    "O folk permite que agentes pesquisem e atualizem pessoas, empresas, notas e negócios no espaço de trabalho folk conectado. Cada usuário entra com a própria conta folk pelo navegador.",
  "marketplace.plugin.folk.app":
    "Acesso a pessoas, empresas, notas e negócios, através do servidor MCP do folk com login pelo navegador.",
  "marketplace.plugin.folk.prompt.findContact":
    "Encontre as pessoas da Acme no meu espaço de trabalho do folk e quando falei com elas pela última vez.",
  "marketplace.plugin.folk.prompt.addNote":
    "Adicione ao perfil de Jane Doe no folk uma nota sobre a chamada inicial de hoje.",
  "marketplace.plugin.folk.prompt.staleDeals": "Quais negócios estão sem atividade há mais de 30 dias?",
  "marketplace.plugin.freee.tagline": "Contabilidade, RH e faturas",
  "marketplace.plugin.freee.description":
    "O freee permite que agentes leiam e atualizem dados de contabilidade, faturas, RH e folha de pagamento e controle de horas na conta freee conectada. Cada usuário entra com a própria conta freee pelo navegador.",
  "marketplace.plugin.freee.app":
    "Acesso a contabilidade, faturas, RH e controle de horas, através do servidor MCP do freee com login pelo navegador.",
  "marketplace.plugin.freee.prompt.monthlyPl": "Resuma as receitas e despesas deste mês na contabilidade do freee.",
  "marketplace.plugin.freee.prompt.unpaidInvoices": "Liste as faturas que passaram do vencimento.",
  "marketplace.plugin.freee.prompt.draftInvoice": "Rascunhe uma fatura de 10 horas de consultoria para a Example Co.",
  "marketplace.plugin.futu.tagline": "Dados de mercado e carteira",
  "marketplace.plugin.futu.description":
    "A Futu permite que agentes leiam cotações de ações, dados de mercado e posições da carteira na conta Futu conectada. Cada usuário entra com a própria conta Futu pelo navegador.",
  "marketplace.plugin.futu.app":
    "Acesso a cotações, dados de mercado e carteira, através do servidor MCP da Futu com login pelo navegador.",
  "marketplace.plugin.futu.prompt.quote": "Qual é a última cotação e a variação do dia da Tencent (00700)?",
  "marketplace.plugin.futu.prompt.positions": "Resuma minhas posições atuais e o lucro e a perda de cada uma.",
  "marketplace.plugin.futu.prompt.watchlist":
    "Compare o desempenho em 30 dias das ações da minha lista de acompanhamento.",
  "marketplace.plugin.gitbook.tagline": "Espaços de documentação",
  "marketplace.plugin.gitbook.description":
    "O GitBook permite que agentes pesquisem e leiam páginas nos espaços de documentação da organização GitBook conectada. Cada usuário entra com a própria conta GitBook pelo navegador.",
  "marketplace.plugin.gitbook.app":
    "Busca na documentação e acesso a páginas, através do servidor MCP do GitBook com login pelo navegador.",
  "marketplace.plugin.gitbook.prompt.searchDocs":
    "Pesquise na nossa documentação do GitBook como as chaves de API são rotacionadas.",
  "marketplace.plugin.gitbook.prompt.outdated":
    "Quais páginas do espaço de referência da API mencionam os endpoints antigos da v1?",
  "marketplace.plugin.gitbook.prompt.draftPage":
    "Rascunhe uma página de primeiros passos a partir da documentação de instalação existente.",
  "marketplace.plugin.godaddy.tagline": "Busca de nomes de domínio",
  "marketplace.plugin.godaddy.description":
    "A GoDaddy permite que agentes verifiquem se nomes de domínio estão disponíveis e sugiram nomes a partir de palavras-chave ou da descrição de um negócio. Ela lê apenas dados públicos de domínios e não pode comprar domínios nem alterar o DNS. Não precisa de conta nem de chave.",
  "marketplace.plugin.godaddy.app":
    "Verificação de disponibilidade de domínios e sugestões de nomes, através do servidor MCP da GoDaddy sem login.",
  "marketplace.plugin.godaddy.prompt.availability":
    "O northwind-bakery.com está disponível? Verifique também os nomes .com, .co e .shop.",
  "marketplace.plugin.godaddy.prompt.suggest":
    "Sugira dez nomes de domínio curtos para um negócio de banho e tosa de cães a domicílio.",
  "marketplace.plugin.godaddy.prompt.compare":
    "Quais destes cinco nomes ainda estão disponíveis: brightdesk, deskly, workbay, tasknest, plannr?",
  "marketplace.plugin.gojiberry.tagline": "Sinais de leads B2B",
  "marketplace.plugin.gojiberry.description":
    "O Gojiberry permite que agentes leiam sinais de leads B2B, dados enriquecidos de leads e resultados de campanhas na conta Gojiberry conectada. Cada usuário entra com a própria conta Gojiberry pelo navegador.",
  "marketplace.plugin.gojiberry.app":
    "Acesso a sinais de leads, enriquecimento e campanhas, através do servidor MCP do Gojiberry com login pelo navegador.",
  "marketplace.plugin.gojiberry.prompt.newLeads": "Quais leads mostraram sinais de compra esta semana?",
  "marketplace.plugin.gojiberry.prompt.leadProfile": "Resuma o que o Gojiberry sabe sobre os leads da Acme.",
  "marketplace.plugin.gojiberry.prompt.campaignResults": "Como estão minhas campanhas ativas em respostas?",
  "marketplace.plugin.grafana.tagline": "Dashboards, métricas e logs",
  "marketplace.plugin.grafana.description":
    "O Grafana Cloud permite que agentes pesquisem dashboards, consultem métricas e logs e leiam alertas e incidentes na stack do Grafana Cloud conectada. O usuário precisa do papel Cloud MCP User e entra pelo navegador.",
  "marketplace.plugin.grafana.app":
    "Acesso a dashboards, métricas, logs e alertas, através do servidor MCP da Grafana Labs com login pelo navegador.",
  "marketplace.plugin.grafana.prompt.firingAlerts": "Quais alertas estão disparando agora e desde quando?",
  "marketplace.plugin.grafana.prompt.errorLogs": "Mostre os logs de erro do serviço de checkout da última hora.",
  "marketplace.plugin.grafana.prompt.findDashboard":
    "Encontre o dashboard de latência da API e resuma as últimas 24 horas.",
  "marketplace.plugin.granola.tagline": "Busca em notas de reuniões",
  "marketplace.plugin.granola.description":
    "O Granola permite que agentes pesquisem e leiam notas e transcrições de reuniões na conta Granola conectada. Cada usuário entra com a própria conta Granola pelo navegador.",
  "marketplace.plugin.granola.app":
    "Busca em notas e transcrições de reuniões, através do servidor MCP do Granola com login pelo navegador.",
  "marketplace.plugin.granola.prompt.weekRecap":
    "Faça um resumo das minhas reuniões desta semana e das decisões que tomamos.",
  "marketplace.plugin.granola.prompt.findNote":
    "Encontre minhas notas da chamada em que discutimos o plano de contratação.",
  "marketplace.plugin.granola.prompt.followUp":
    "Rascunhe um e-mail de acompanhamento a partir das notas da minha última reunião.",
  "marketplace.plugin.greenhouse.tagline": "Recrutamento e candidatos",
  "marketplace.plugin.greenhouse.description":
    "O Greenhouse permite que agentes leiam vagas, candidatos, candidaturas e feedback de entrevistas na conta Greenhouse conectada. Cada usuário entra com a própria conta Greenhouse pelo navegador.",
  "marketplace.plugin.greenhouse.app":
    "Acesso a vagas, candidatos, candidaturas e feedback, através do servidor MCP do Greenhouse com login pelo navegador.",
  "marketplace.plugin.greenhouse.prompt.openJobs":
    "Liste minhas vagas abertas e quantos candidatos ativos cada uma tem.",
  "marketplace.plugin.greenhouse.prompt.candidateSummary":
    "Resuma o feedback das entrevistas do candidato mais recente a engenheiro de backend.",
  "marketplace.plugin.greenhouse.prompt.stuck": "Quais candidaturas ficaram na mesma etapa por mais de duas semanas?",
  "marketplace.plugin.guru.tagline": "Busca no conhecimento da empresa",
  "marketplace.plugin.guru.description":
    "O Guru permite que agentes pesquisem o conhecimento verificado da empresa, respondam perguntas com base nele e rascunhem novos cards no espaço de trabalho Guru conectado. Cada usuário entra com a própria conta Guru pelo navegador.",
  "marketplace.plugin.guru.app":
    "Busca de conhecimento, respostas e rascunhos de cards, através do servidor MCP do Guru com login pelo navegador.",
  "marketplace.plugin.guru.prompt.policy": "Qual é a nossa política de despesas de viagem segundo o Guru?",
  "marketplace.plugin.guru.prompt.onboarding":
    "Encontre os cards do Guru que um novo agente de suporte deve ler primeiro.",
  "marketplace.plugin.guru.prompt.draftCard":
    "Rascunhe um card do Guru que explique como redefinir a senha de um cliente.",
  "marketplace.plugin.harmonic.tagline": "Dados de empresas e investidores",
  "marketplace.plugin.harmonic.description":
    "O Harmonic permite que agentes pesquisem empresas, pessoas e investidores e leiam dados de investimento e de número de funcionários com a conta Harmonic conectada. Cada usuário entra com a própria conta Harmonic pelo navegador.",
  "marketplace.plugin.harmonic.app":
    "Busca de empresas, pessoas e investidores, através do servidor MCP do Harmonic com login pelo navegador.",
  "marketplace.plugin.harmonic.prompt.findStartups":
    "Encontre startups climáticas em estágio seed na Europa que levantaram investimento nos últimos seis meses.",
  "marketplace.plugin.harmonic.prompt.companyProfile":
    "Resuma o histórico de investimentos e o crescimento do número de funcionários da Acme Robotics.",
  "marketplace.plugin.harmonic.prompt.founders":
    "Quem são os fundadores da Acme Robotics e onde eles trabalharam antes?",
  "marketplace.plugin.helium10.tagline": "Pesquisa para vendedores da Amazon",
  "marketplace.plugin.helium10.description":
    "O Helium 10 permite que agentes pesquisem produtos e palavras-chave da Amazon e leiam dados de vendedores com a conta Helium 10 conectada. Cada usuário entra com a própria conta Helium 10 pelo navegador.",
  "marketplace.plugin.helium10.app":
    "Acesso a dados de produtos, palavras-chave e vendedores, através do servidor MCP do Helium 10 com login pelo navegador.",
  "marketplace.plugin.helium10.prompt.keywords":
    "Encontre palavras-chave de alto volume para uma garrafa de água de aço inoxidável na Amazon EUA.",
  "marketplace.plugin.helium10.prompt.productResearch":
    "Compare os 10 principais anúncios de tapetes de yoga por vendas e avaliações.",
  "marketplace.plugin.helium10.prompt.listingDraft":
    "Rascunhe um título de produto e cinco tópicos para a minha tábua de corte de bambu.",
  "marketplace.plugin.helpscout.tagline": "Conversas de suporte e relatórios",
  "marketplace.plugin.helpscout.description":
    "O Help Scout permite que agentes pesquisem conversas de suporte, gerem relatórios e pesquisem artigos do Docs na conta Help Scout conectada. O acesso é somente leitura, e cada usuário entra pelo navegador.",
  "marketplace.plugin.helpscout.app":
    "Busca de conversas, relatórios e busca no Docs, através do servidor MCP do Help Scout com login pelo navegador.",
  "marketplace.plugin.helpscout.prompt.topIssues": "Quais foram os problemas mais comuns dos clientes esta semana?",
  "marketplace.plugin.helpscout.prompt.report": "Gere o relatório de tempo de resposta do mês passado.",
  "marketplace.plugin.helpscout.prompt.findConversation":
    "Encontre as conversas em que clientes perguntaram sobre reembolsos de planos anuais.",
  "marketplace.plugin.hevy.tagline": "Registro de treinos",
  "marketplace.plugin.hevy.description":
    "O Hevy permite que agentes leiam seus treinos, rotinas, histórico de exercícios e medidas corporais. Os agentes também podem registrar ou alterar treinos, rotinas e medidas, e adicionar exercícios personalizados e pastas de rotinas. Um servidor MCP da comunidade roda no computador que executa o OpenBot, com a chave de API da sua conta Hevy. A chave de API exige o Hevy Pro. Os agentes não podem apagar dados no Hevy.",
  "marketplace.plugin.hevy.app":
    "Treinos, rotinas, histórico de exercícios e medidas corporais, através de um servidor MCP local com a sua chave de API do Hevy.",
  "marketplace.plugin.hevy.prompt.week": "Resuma meus treinos da última semana.",
  "marketplace.plugin.hevy.prompt.progress": "Como meu supino mudou nos últimos três meses?",
  "marketplace.plugin.hevy.prompt.routine": "Monte uma rotina de três dias de empurrar, puxar e pernas no Hevy.",
  "marketplace.plugin.hex.tagline": "Projetos e análises de dados",
  "marketplace.plugin.hex.description":
    "O Hex permite que agentes pesquisem projetos, leiam os resultados e façam perguntas sobre dados no espaço de trabalho Hex conectado. Exige um plano Team ou Enterprise, e cada usuário entra pelo navegador.",
  "marketplace.plugin.hex.app":
    "Busca de projetos, resultados e perguntas sobre dados, através do servidor MCP do Hex com login pelo navegador.",
  "marketplace.plugin.hex.prompt.findProject": "Encontre o projeto do Hex que acompanha os usuários ativos semanais.",
  "marketplace.plugin.hex.prompt.question": "Como a receita por região mudou no último trimestre?",
  "marketplace.plugin.hex.prompt.explain":
    "Explique o que o projeto de análise de churn calcula e quais tabelas ele usa.",
  "marketplace.plugin.heyreach.tagline": "Campanhas de prospecção no LinkedIn",
  "marketplace.plugin.heyreach.description":
    "O HeyReach permite que agentes leiam campanhas de prospecção no LinkedIn, listas de leads e conversas no espaço de trabalho HeyReach conectado. Cada usuário entra com a própria conta HeyReach pelo navegador.",
  "marketplace.plugin.heyreach.app":
    "Acesso a campanhas, listas de leads e conversas, através do servidor MCP do HeyReach com login pelo navegador.",
  "marketplace.plugin.heyreach.prompt.campaignStats":
    "Como estão minhas campanhas ativas em taxas de aceitação e de resposta?",
  "marketplace.plugin.heyreach.prompt.replies": "Liste os leads que responderam esta semana e o que eles disseram.",
  "marketplace.plugin.heyreach.prompt.draftMessage":
    "Rascunhe um breve acompanhamento no LinkedIn para um lead que aceitou, mas não respondeu.",
  "marketplace.plugin.highlevel.tagline": "CRM e espaço de marketing",
  "marketplace.plugin.highlevel.description":
    "O HighLevel permite que agentes leiam e atualizem contatos, conversas, oportunidades e agendas em uma subconta do HighLevel. Cada usuário conecta com um token de Private Integration e o ID de localização da própria subconta.",
  "marketplace.plugin.highlevel.app":
    "Acesso a contatos, conversas, oportunidades e agenda, através do servidor MCP do HighLevel com um token de Private Integration.",
  "marketplace.plugin.highlevel.prompt.newLeads": "Liste os contatos que foram adicionados esta semana.",
  "marketplace.plugin.highlevel.prompt.pipeline": "Resuma as oportunidades do meu funil de vendas por etapa.",
  "marketplace.plugin.highlevel.prompt.appointments": "Quais compromissos estão marcados na minha agenda para amanhã?",
  "marketplace.plugin.hospitable.tagline": "Operação de aluguel por temporada",
  "marketplace.plugin.hospitable.description":
    "O Hospitable permite que agentes leiam imóveis, reservas, agendas e transações, e rascunhem respostas a mensagens de hóspedes na conta de anfitrião conectada. Cada usuário entra com a própria conta Hospitable pelo navegador.",
  "marketplace.plugin.hospitable.app":
    "Imóveis, reservas, agendas e mensagens de hóspedes, através do servidor MCP do Hospitable com login pelo navegador.",
  "marketplace.plugin.hospitable.prompt.checkIns": "Quais hóspedes fazem check-in esta semana, e em quais imóveis?",
  "marketplace.plugin.hospitable.prompt.guestInbox": "Resuma as mensagens de hóspedes que ainda precisam de resposta.",
  "marketplace.plugin.hospitable.prompt.draftReply":
    "Rascunhe uma resposta à última pergunta de um hóspede sobre estacionamento.",
  "marketplace.plugin.hostinger.tagline": "Hospedagem, domínios e DNS",
  "marketplace.plugin.hostinger.description":
    "A Hostinger permite que agentes leiam e gerenciem sites, domínios, registros DNS e instâncias de VPS na conta Hostinger conectada. Cada usuário entra com a própria conta Hostinger pelo navegador.",
  "marketplace.plugin.hostinger.app":
    "Gestão de hospedagem, domínios, DNS e VPS, através do servidor MCP da Hostinger com login pelo navegador.",
  "marketplace.plugin.hostinger.prompt.domains": "Liste meus domínios e mostre quais expiram nos próximos 60 dias.",
  "marketplace.plugin.hostinger.prompt.dns": "Mostre os registros DNS do meu domínio principal.",
  "marketplace.plugin.hostinger.prompt.vps": "Qual é o status e o plano de cada uma das minhas instâncias de VPS?",
  "marketplace.plugin.hubspot.tagline": "Registros de CRM, negócios e notas",
  "marketplace.plugin.hubspot.description":
    "O HubSpot permite que agentes pesquisem e leiam contatos, empresas, negócios e tickets, e criem ou atualizem registros, associações, notas e tarefas. O servidor local do próprio HubSpot roda com uma chave de serviço da sua conta HubSpot. Os escopos da chave definem o que os agentes podem ler e alterar. O servidor não tem ferramentas de exclusão.",
  "marketplace.plugin.hubspot.app":
    "Busca no CRM, atualização de registros e associações, notas e tarefas, através do servidor MCP local do HubSpot com uma chave de serviço.",
  "marketplace.plugin.hubspot.prompt.deals": "Resuma meus negócios em aberto por etapa e valor.",
  "marketplace.plugin.hubspot.prompt.contact": "O que sabemos sobre os contatos desta empresa?",
  "marketplace.plugin.hubspot.prompt.note": "Adicione uma nota sobre a chamada de hoje a este contato no HubSpot.",
  "marketplace.plugin.ibkr.tagline": "Dados da conta de corretora",
  "marketplace.plugin.ibkr.description":
    "A IBKR permite que agentes leiam posições, saldos, ordens e dados de mercado da conta Interactive Brokers conectada. Cada usuário entra com a própria conta Interactive Brokers pelo navegador.",
  "marketplace.plugin.ibkr.app":
    "Posições, saldos, ordens e dados de mercado, através do servidor MCP da Interactive Brokers com login pelo navegador.",
  "marketplace.plugin.ibkr.prompt.positions":
    "Resuma minhas posições atuais e o lucro e a perda não realizados de cada uma.",
  "marketplace.plugin.ibkr.prompt.balances": "Qual é o meu saldo em dinheiro e o meu poder de compra?",
  "marketplace.plugin.ibkr.prompt.quote": "Mostre a última cotação e a variação do dia da AAPL.",
  "marketplace.plugin.ifttt.tagline": "Conecte apps e dispositivos",
  "marketplace.plugin.ifttt.description":
    "O IFTTT permite que agentes executem ações nos serviços e dispositivos conectados à conta IFTTT conectada, como uma mensagem no Slack ou luzes inteligentes, e criem applets. Cada usuário entra com a própria conta IFTTT pelo navegador.",
  "marketplace.plugin.ifttt.app":
    "Ações em serviços conectados e criação de applets, através do servidor MCP do IFTTT com login pelo navegador.",
  "marketplace.plugin.ifttt.prompt.services": "Quais dos meus serviços conectados você pode usar pelo IFTTT?",
  "marketplace.plugin.ifttt.prompt.ideas":
    "Sugira applets que salvem anexos de novos e-mails no armazenamento em nuvem.",
  "marketplace.plugin.ifttt.prompt.draftApplet": "Configure um applet que acenda a luz da minha varanda ao pôr do sol.",
  "marketplace.plugin.incidentio.tagline": "Incidentes e plantão",
  "marketplace.plugin.incidentio.description":
    "O incident.io permite que agentes leiam incidentes, alertas, escalas de plantão e entradas do catálogo, e atualizem incidentes na organização conectada. Um administrador precisa ativar o servidor MCP em Settings, e cada usuário entra pelo navegador.",
  "marketplace.plugin.incidentio.app":
    "Incidentes, alertas, escalas de plantão e catálogo, através do servidor MCP do incident.io com login pelo navegador.",
  "marketplace.plugin.incidentio.prompt.openIncidents": "Liste os incidentes em aberto e a gravidade de cada um.",
  "marketplace.plugin.incidentio.prompt.onCall": "Quem está de plantão na equipe de plataforma agora?",
  "marketplace.plugin.incidentio.prompt.incidentSummary":
    "Rascunhe um resumo do incidente de banco de dados de ontem para o postmortem.",
  "marketplace.plugin.instantly.tagline": "Campanhas de cold e-mail",
  "marketplace.plugin.instantly.description":
    "O Instantly permite que agentes leiam campanhas, leads e análises, e rascunhem campanhas e listas de leads no espaço de trabalho conectado. Cada usuário entra com a própria conta Instantly pelo navegador.",
  "marketplace.plugin.instantly.app":
    "Campanhas, leads e análises, através do servidor MCP do Instantly com login pelo navegador.",
  "marketplace.plugin.instantly.prompt.campaignStats":
    "Compare as taxas de abertura e de resposta das minhas campanhas ativas.",
  "marketplace.plugin.instantly.prompt.leads": "Quais leads responderam esta semana, e a qual campanha?",
  "marketplace.plugin.instantly.prompt.draftSequence":
    "Rascunhe uma sequência de acompanhamento de três etapas para a nova lista de leads de SaaS, mas não a inicie.",
  "marketplace.plugin.intercom.tagline": "Conversas de suporte ao cliente",
  "marketplace.plugin.intercom.description":
    "O Intercom permite que agentes pesquisem e leiam conversas, tickets e contatos no espaço de trabalho conectado. Cada usuário entra com a própria conta Intercom pelo navegador; este endereço é para espaços de trabalho hospedados nos EUA.",
  "marketplace.plugin.intercom.app":
    "Busca de conversas, tickets e contatos, através do servidor MCP do Intercom com login pelo navegador.",
  "marketplace.plugin.intercom.prompt.openConversations": "Resuma as conversas em aberto das últimas 24 horas.",
  "marketplace.plugin.intercom.prompt.customer": "Mostre as conversas e os tickets recentes deste e-mail de cliente.",
  "marketplace.plugin.intercom.prompt.themes":
    "Quais são os assuntos mais comuns nas conversas de suporte desta semana?",
  "marketplace.plugin.invideo.tagline": "Geração de vídeo com IA",
  "marketplace.plugin.invideo.description":
    "O invideo permite que agentes gerem vídeos a partir de um roteiro ou de um prompt na conta invideo conectada. Cada usuário entra com a própria conta invideo pelo navegador.",
  "marketplace.plugin.invideo.app":
    "Geração de vídeo a partir de roteiros e prompts, através do servidor MCP do invideo com login pelo navegador.",
  "marketplace.plugin.invideo.prompt.explainer":
    "Faça um vídeo explicativo de 60 segundos sobre como nosso app sincroniza arquivos.",
  "marketplace.plugin.invideo.prompt.script": "Transforme este post de blog em um vídeo curto com narração.",
  "marketplace.plugin.invideo.prompt.social":
    "Crie um vídeo vertical de 30 segundos que anuncie nossa liquidação de primavera.",
  "marketplace.plugin.jobtread.tagline": "Gestão de obras",
  "marketplace.plugin.jobtread.description":
    "O JobTread permite que agentes leiam e atualizem obras, orçamentos, diários de obra, tarefas e documentos na organização JobTread conectada. Cada usuário entra com a própria conta JobTread pelo navegador.",
  "marketplace.plugin.jobtread.app":
    "Obras, orçamentos, diários de obra e tarefas, através do servidor MCP do JobTread com login pelo navegador.",
  "marketplace.plugin.jobtread.prompt.activeJobs": "Liste minhas obras ativas e o status atual de cada uma.",
  "marketplace.plugin.jobtread.prompt.budget":
    "Compare o orçamento e os custos reais da reforma da cozinha da família Smith.",
  "marketplace.plugin.jobtread.prompt.dailyLog":
    "Rascunhe o diário de obra de hoje da obra da Main Street a partir destas notas.",
  "marketplace.plugin.kajabi.tagline": "Cursos e negócios de criadores",
  "marketplace.plugin.kajabi.description":
    "O Kajabi permite que agentes leiam e gerenciem produtos, cursos, contatos e ofertas no site Kajabi conectado. Ele não pode receber pagamentos nem enviar broadcasts de e-mail.",
  "marketplace.plugin.kajabi.app":
    "Produtos, cursos, contatos e ofertas, através do servidor MCP do Kajabi com login pelo navegador.",
  "marketplace.plugin.kajabi.prompt.products": "Liste meus produtos e cursos e quantos membros cada um tem.",
  "marketplace.plugin.kajabi.prompt.contacts": "Quais contatos entraram nos últimos 30 dias?",
  "marketplace.plugin.kajabi.prompt.courseOutline": "Rascunhe um esboço para um novo módulo de curso sobre preços.",
  "marketplace.plugin.kensho.tagline": "Dados financeiros da S&P Global",
  "marketplace.plugin.kensho.description":
    "O Kensho permite que agentes leiam balanços de empresas da S&P Global, transcrições de teleconferências de resultados e dados de mercado pela API Kensho LLM-ready. Exige uma assinatura da S&P Global ou do Kensho, e cada usuário entra pelo navegador.",
  "marketplace.plugin.kensho.app":
    "Balanços de empresas, transcrições e dados de mercado, através do servidor MCP do Kensho com login pelo navegador.",
  "marketplace.plugin.kensho.prompt.financials":
    "Mostre a receita e a margem operacional da Microsoft nos últimos cinco anos.",
  "marketplace.plugin.kensho.prompt.transcript": "Resuma a última teleconferência de resultados da Nvidia.",
  "marketplace.plugin.kensho.prompt.compare": "Compare a dívida líquida das três maiores companhias aéreas dos EUA.",
  "marketplace.plugin.kit.tagline": "Newsletters por e-mail para criadores",
  "marketplace.plugin.kit.description":
    "O Kit permite que agentes leiam assinantes, tags, segmentos, sequências e broadcasts, gerenciem assinantes e rascunhem broadcasts na conta Kit conectada. Ele nunca envia um broadcast e exige um plano pago do Kit.",
  "marketplace.plugin.kit.app":
    "Assinantes, tags, sequências e rascunhos de broadcasts, através do servidor MCP do Kit com login pelo navegador.",
  "marketplace.plugin.kit.prompt.growth": "Quantos assinantes ganhei neste mês, e de quais formulários?",
  "marketplace.plugin.kit.prompt.broadcastStats":
    "Compare as taxas de abertura e de clique dos meus últimos cinco broadcasts.",
  "marketplace.plugin.kit.prompt.draftBroadcast": "Rascunhe um broadcast que anuncie meu novo workshop.",
  "marketplace.plugin.klaviyo.tagline": "Marketing por e-mail e SMS",
  "marketplace.plugin.klaviyo.description":
    "O Klaviyo permite que agentes leiam campanhas, fluxos, listas, segmentos, perfis e relatórios de desempenho, e rascunhem campanhas na conta Klaviyo conectada. Cada usuário entra pelo navegador com o papel de Owner, Admin ou Manager.",
  "marketplace.plugin.klaviyo.app":
    "Campanhas, fluxos, segmentos e relatórios, através do servidor MCP do Klaviyo com login pelo navegador.",
  "marketplace.plugin.klaviyo.prompt.campaignReport":
    "Quais campanhas de e-mail tiveram a maior receita no mês passado?",
  "marketplace.plugin.klaviyo.prompt.flows":
    "Resuma o desempenho dos meus fluxos de boas-vindas e de carrinho abandonado.",
  "marketplace.plugin.klaviyo.prompt.draftCampaign":
    "Rascunhe uma campanha de e-mail para a nova coleção de verão, mas não a agende.",
  "marketplace.plugin.knowify.tagline": "Gestão de obras para empreiteiros",
  "marketplace.plugin.knowify.description":
    "O Knowify permite que agentes leiam obras, clientes, orçamentos, faturas e registros de horas na conta Knowify conectada. Cada usuário entra com a própria conta Knowify pelo navegador.",
  "marketplace.plugin.knowify.app":
    "Obras, clientes, orçamentos e faturas, através do servidor MCP do Knowify com login pelo navegador.",
  "marketplace.plugin.knowify.prompt.activeJobs": "Liste minhas obras ativas e quanto de cada orçamento já foi usado.",
  "marketplace.plugin.knowify.prompt.unpaid": "Quais faturas estão vencidas, e de quais clientes?",
  "marketplace.plugin.knowify.prompt.estimate":
    "Rascunhe um orçamento para a reforma de um banheiro a partir destas notas.",
  "marketplace.plugin.krisp.tagline": "Notas e transcrições de reuniões",
  "marketplace.plugin.krisp.description":
    "O Krisp permite que agentes pesquisem e leiam transcrições de reuniões, resumos, itens de ação e próximas reuniões na conta Krisp conectada. Cada usuário entra com a própria conta Krisp pelo navegador.",
  "marketplace.plugin.krisp.app":
    "Transcrições de reuniões, resumos e itens de ação, através do servidor MCP do Krisp com login pelo navegador.",
  "marketplace.plugin.krisp.prompt.actionItems": "Liste os itens de ação das minhas reuniões desta semana.",
  "marketplace.plugin.krisp.prompt.meetingSummary": "Resuma a chamada de ontem com a equipe de design.",
  "marketplace.plugin.krisp.prompt.upcoming":
    "Que reuniões tenho amanhã, e o que discutimos da última vez com cada grupo?",
  "marketplace.plugin.lark.tagline": "Docs e mensagens de equipe",
  "marketplace.plugin.lark.description":
    "O Lark permite que agentes pesquisem, leiam, criem e comentem docs, leiam chats em grupo e mensagens, e encontrem usuários no espaço de trabalho Lark conectado. Cada usuário entra com a própria conta Lark pelo navegador.",
  "marketplace.plugin.lark.app":
    "Docs, chats em grupo e busca de usuários, através do servidor MCP do Lark com login pelo navegador.",
  "marketplace.plugin.lark.prompt.findDoc": "Encontre o doc mais recente do roadmap de produto e resuma-o.",
  "marketplace.plugin.lark.prompt.chatSummary": "Resuma as mensagens de hoje no chat em grupo do projeto.",
  "marketplace.plugin.lark.prompt.draftDoc": "Crie um doc com as notas da reunião a partir destes tópicos.",
  "marketplace.plugin.launchdarkly.tagline": "Feature flags e experimentos",
  "marketplace.plugin.launchdarkly.description":
    "O LaunchDarkly permite que agentes leiam, criem e atualizem feature flags, segmentos e AI configs na conta LaunchDarkly conectada. Cada usuário entra pelo navegador; instâncias EU e Federal não são compatíveis.",
  "marketplace.plugin.launchdarkly.app":
    "Feature flags, segmentos e AI configs, através do servidor MCP do LaunchDarkly com login pelo navegador.",
  "marketplace.plugin.launchdarkly.prompt.staleFlags":
    "Quais feature flags não mudaram em 90 dias e podem ser removidas com segurança?",
  "marketplace.plugin.launchdarkly.prompt.flagStatus":
    "Mostre as regras de segmentação da flag new-checkout em produção.",
  "marketplace.plugin.launchdarkly.prompt.newFlag":
    "Crie uma flag booleana para o lançamento do modo escuro, desativada em todos os ambientes.",
  "marketplace.plugin.lemlist.tagline": "Campanhas de prospecção de vendas",
  "marketplace.plugin.lemlist.description":
    "O lemlist permite que agentes leiam campanhas, leads e estatísticas de campanhas, e rascunhem sequências e listas de leads na equipe conectada. Cada usuário entra com a própria conta lemlist pelo navegador.",
  "marketplace.plugin.lemlist.app":
    "Campanhas, leads e estatísticas, através do servidor MCP do lemlist com login pelo navegador.",
  "marketplace.plugin.lemlist.prompt.campaignStats": "Compare as taxas de resposta das minhas campanhas ativas.",
  "marketplace.plugin.lemlist.prompt.interested": "Quais leads foram marcados como interessados esta semana?",
  "marketplace.plugin.lemlist.prompt.draftSequence":
    "Rascunhe uma sequência de quatro etapas para fundadores de agências, mas não a inicie.",
  "marketplace.plugin.littlebird.tagline": "Memória pessoal de trabalho",
  "marketplace.plugin.littlebird.description":
    "O Littlebird permite que agentes pesquisem a memória do Littlebird do usuário conectado sobre reuniões, decisões e trabalhos anteriores. Exige um plano Littlebird Power ou superior, e cada usuário entra pelo navegador.",
  "marketplace.plugin.littlebird.app":
    "Busca em reuniões, decisões e trabalhos anteriores, através do servidor MCP do Littlebird com login pelo navegador.",
  "marketplace.plugin.littlebird.prompt.decisions": "O que decidimos sobre a mudança de preços na semana passada?",
  "marketplace.plugin.littlebird.prompt.recap": "Resuma no que trabalhei ontem.",
  "marketplace.plugin.littlebird.prompt.context": "Encontre o que conversei com a Anna sobre o plano de lançamento.",
  "marketplace.plugin.localmcp.tagline": "Apps no seu computador",
  "marketplace.plugin.localmcp.description":
    "O LMCP permite que agentes usem e-mail, agenda, arquivos e outros apps no próprio Mac ou computador Windows do usuário pelo relay do LMCP. O usuário precisa instalar o app LMCP e ativar o Cloud Data Forwarding, e depois entrar pelo navegador.",
  "marketplace.plugin.localmcp.app":
    "E-mail, agenda e arquivos no computador do usuário, através do servidor MCP da Colibird com login pelo navegador.",
  "marketplace.plugin.localmcp.prompt.calendar": "O que tenho na agenda amanhã?",
  "marketplace.plugin.localmcp.prompt.unreadMail": "Resuma meus e-mails não lidos de hoje.",
  "marketplace.plugin.localmcp.prompt.draftMail":
    "Rascunhe uma resposta ao último e-mail do meu gerente, mas não o envie.",
  "marketplace.plugin.longbridge.tagline": "Corretora e dados de mercado",
  "marketplace.plugin.longbridge.description":
    "A Longbridge permite que agentes leiam cotações, dados de mercado, posições e saldos da conta Longbridge conectada. Cada usuário entra com a própria conta Longbridge pelo navegador.",
  "marketplace.plugin.longbridge.app":
    "Cotações, dados de mercado, posições e saldos, através do servidor MCP da Longbridge com login pelo navegador.",
  "marketplace.plugin.longbridge.prompt.positions": "Resuma minhas posições e o lucro e a perda de cada uma hoje.",
  "marketplace.plugin.longbridge.prompt.quote": "Mostre a última cotação e o volume negociado da TSLA.",
  "marketplace.plugin.longbridge.prompt.watch": "Compare a variação de preço neste mês de AAPL, MSFT e NVDA.",
  "marketplace.plugin.lovable.tagline": "Crie apps a partir de prompts",
  "marketplace.plugin.lovable.description":
    "O Lovable permite que agentes criem projetos, enviem pedidos de build, leiam análises de projetos e publiquem projetos no espaço de trabalho Lovable conectado. Cada usuário entra com a própria conta Lovable pelo navegador.",
  "marketplace.plugin.lovable.app":
    "Criação de projetos, pedidos de build e análises, através do servidor MCP do Lovable com login pelo navegador.",
  "marketplace.plugin.lovable.prompt.projects":
    "Liste meus projetos do Lovable e quando cada um foi alterado pela última vez.",
  "marketplace.plugin.lovable.prompt.newApp":
    "Comece um novo projeto para um acompanhador de hábitos simples com página de login.",
  "marketplace.plugin.lovable.prompt.change":
    "No projeto da minha landing page, adicione uma seção de preços com três planos.",
  "marketplace.plugin.lusha.tagline": "Dados de contatos e empresas B2B",
  "marketplace.plugin.lusha.description":
    "O Lusha permite que agentes pesquisem e enriqueçam contatos e empresas com dados B2B da conta Lusha conectada. O enriquecimento usa os créditos Lusha da conta.",
  "marketplace.plugin.lusha.app":
    "Busca e enriquecimento de contatos e empresas, através do servidor MCP do Lusha com login pelo navegador.",
  "marketplace.plugin.lusha.prompt.company": "Encontre o porte, o setor e a localização da empresa Acme Robotics.",
  "marketplace.plugin.lusha.prompt.prospects":
    "Encontre diretores de marketing de empresas de software em Berlim com 50 a 200 funcionários.",
  "marketplace.plugin.lusha.prompt.enrich": "Enriqueça esta lista de cinco contatos com cargos e empresas.",
  "marketplace.plugin.magicpatterns.tagline": "Protótipos de UI com IA",
  "marketplace.plugin.magicpatterns.description":
    "O Magic Patterns permite que agentes criem e leiam designs e protótipos de UI na conta Magic Patterns conectada. Cada usuário entra com a própria conta Magic Patterns pelo navegador.",
  "marketplace.plugin.magicpatterns.app":
    "Geração de designs e protótipos de UI, através do servidor MCP do Magic Patterns com login pelo navegador.",
  "marketplace.plugin.magicpatterns.prompt.dashboard":
    "Desenhe uma página de configurações para um app de gerenciamento de projetos.",
  "marketplace.plugin.magicpatterns.prompt.iterate": "Deixe o design do onboarding mais simples, com menos etapas.",
  "marketplace.plugin.magicpatterns.prompt.code":
    "Pegue o código do meu design mais recente para eu adicioná-lo ao app.",
  "marketplace.plugin.magnific.tagline": "Ferramentas de imagem e vídeo com IA",
  "marketplace.plugin.magnific.description":
    "O Magnific permite que agentes gerem, ampliem e editem imagens e vídeos com a conta Magnific conectada. Exige um plano pago do Magnific e usa os créditos da conta.",
  "marketplace.plugin.magnific.app":
    "Geração e ampliação de imagens e vídeos, através do servidor MCP do Magnific com login pelo navegador.",
  "marketplace.plugin.magnific.prompt.heroImage":
    "Gere uma imagem principal de um espaço de trabalho tranquilo ao nascer do sol.",
  "marketplace.plugin.magnific.prompt.upscale": "Amplie esta foto de produto para 4K.",
  "marketplace.plugin.magnific.prompt.variations": "Faça três variações de estilo deste esboço de logo.",
  "marketplace.plugin.mailerlite.tagline": "Marketing por e-mail",
  "marketplace.plugin.mailerlite.description":
    "O MailerLite permite que agentes leiam assinantes, grupos, campanhas e automações, e rascunhem campanhas na conta MailerLite conectada. Cada usuário entra com a própria conta MailerLite pelo navegador.",
  "marketplace.plugin.mailerlite.app":
    "Assinantes, grupos, campanhas e automações, através do servidor MCP do MailerLite com login pelo navegador.",
  "marketplace.plugin.mailerlite.prompt.campaignStats":
    "Compare as taxas de abertura e de clique das minhas últimas cinco campanhas.",
  "marketplace.plugin.mailerlite.prompt.groups": "Quantos assinantes ativos há em cada grupo?",
  "marketplace.plugin.mailerlite.prompt.draftCampaign":
    "Rascunhe uma newsletter sobre nossos novos recursos, mas não a envie.",
  "marketplace.plugin.make.tagline": "Automação visual de fluxos de trabalho",
  "marketplace.plugin.make.description":
    "O Make permite que agentes listem, leiam e executem os cenários da organização Make conectada. Cada usuário entra com a própria conta Make pelo navegador.",
  "marketplace.plugin.make.app":
    "Busca e execução de cenários, através do servidor MCP do Make com login pelo navegador.",
  "marketplace.plugin.make.prompt.scenarios": "Liste meus cenários ativos e quais falharam esta semana.",
  "marketplace.plugin.make.prompt.explain": "Explique o que meu cenário de entrada de leads faz, passo a passo.",
  "marketplace.plugin.make.prompt.inputs": "Quais entradas meu cenário do relatório semanal precisa?",
  "marketplace.plugin.massive.tagline": "Dados de mercado de ações e cripto",
  "marketplace.plugin.massive.description":
    "O Massive permite que agentes leiam dados de mercado de ações, opções, câmbio e criptomoedas, como preços, agregados e detalhes de empresas, com a conta Massive conectada. Cada usuário entra com a própria conta Massive pelo navegador.",
  "marketplace.plugin.massive.app":
    "Dados de mercado de ações, opções, câmbio e cripto, através do servidor MCP do Massive com login pelo navegador.",
  "marketplace.plugin.massive.prompt.dailyBars": "Mostre os preços de fechamento diários da AAPL no último mês.",
  "marketplace.plugin.massive.prompt.compare": "Compare os retornos no ano de SPY, QQQ e IWM.",
  "marketplace.plugin.massive.prompt.crypto": "Qual é o preço atual e o volume de 24 horas do Bitcoin?",
  "marketplace.plugin.mem.tagline": "Notas e coleções",
  "marketplace.plugin.mem.description":
    "O Mem permite que agentes pesquisem, leiam e criem notas e as organizem em coleções. Cada usuário entra com a própria conta Mem pelo navegador.",
  "marketplace.plugin.mem.app":
    "Busca, leitura e criação de notas, e coleções, através do servidor MCP do Mem com login pelo navegador.",
  "marketplace.plugin.mem.prompt.findNotes":
    "Encontre minhas notas sobre a reunião de planejamento do 3º trimestre e resuma-as.",
  "marketplace.plugin.mem.prompt.newNote": "Crie uma nota com os itens de ação desta conversa.",
  "marketplace.plugin.mem.prompt.collection": "Liste as notas da minha coleção Research do último mês.",
  "marketplace.plugin.mercury.tagline": "Contas bancárias e transações empresariais",
  "marketplace.plugin.mercury.description":
    "O Mercury permite que agentes leiam saldos de contas, transações, cartões e destinatários, e rascunhem pedidos de pagamento que precisam de aprovação no Mercury. Cada usuário entra com a própria conta Mercury pelo navegador.",
  "marketplace.plugin.mercury.app":
    "Saldos, transações, cartões e pedidos de pagamento, através do servidor MCP do Mercury com login pelo navegador.",
  "marketplace.plugin.mercury.prompt.balances": "Quais são os saldos atuais das minhas contas do Mercury?",
  "marketplace.plugin.mercury.prompt.spend": "Resuma os gastos com cartão do mês passado por categoria.",
  "marketplace.plugin.mercury.prompt.receipts": "Quais transações deste mês estão sem comprovante ou sem nota?",
  "marketplace.plugin.metaAds.tagline": "Campanhas de anúncios no Facebook e no Instagram",
  "marketplace.plugin.metaAds.description":
    "O Meta Ads permite que agentes leiam o desempenho de campanhas, conjuntos de anúncios e anúncios, e rascunhem mudanças nas campanhas das contas de anúncios que o usuário pode gerenciar. Cada usuário entra com a própria conta Meta pelo navegador.",
  "marketplace.plugin.metaAds.app":
    "Relatórios e gestão de campanhas, através do servidor MCP da Meta com login pelo navegador.",
  "marketplace.plugin.metaAds.prompt.performance":
    "Como foram minhas campanhas na semana passada? Mostre gasto, resultados e custo por resultado.",
  "marketplace.plugin.metaAds.prompt.underperform":
    "Quais conjuntos de anúncios têm o maior custo por resultado neste mês?",
  "marketplace.plugin.metaAds.prompt.draftAd":
    "Rascunhe três opções de título e de texto principal para um novo anúncio da liquidação de primavera.",
  "marketplace.plugin.metricool.tagline": "Análises e planejamento de redes sociais",
  "marketplace.plugin.metricool.description":
    "O Metricool permite que agentes leiam análises de redes sociais e de anúncios das marcas conectadas e planejem posts no calendário de conteúdo. Cada usuário entra com a própria conta Metricool pelo navegador.",
  "marketplace.plugin.metricool.app":
    "Análises de redes sociais e planejamento de posts, através do servidor MCP do Metricool com login pelo navegador.",
  "marketplace.plugin.metricool.prompt.bestPosts":
    "Quais dos meus posts no Instagram tiveram mais engajamento no mês passado?",
  "marketplace.plugin.metricool.prompt.bestTime":
    "Quais são os melhores horários para postar no LinkedIn para a minha marca?",
  "marketplace.plugin.metricool.prompt.draftPost":
    "Rascunhe um post para a próxima terça sobre a atualização do nosso produto, mas não o agende.",
  "marketplace.plugin.miro.tagline": "Quadros, diagramas e docs",
  "marketplace.plugin.miro.description":
    "O Miro permite que agentes leiam o conteúdo de quadros e criem diagramas, documentos e tabelas nos quadros que o usuário pode acessar. Cada usuário entra com a própria conta Miro pelo navegador.",
  "marketplace.plugin.miro.app":
    "Leitura de quadros e criação de diagramas, através do servidor MCP do Miro com login pelo navegador.",
  "marketplace.plugin.miro.prompt.summarizeBoard": "Resuma as notas adesivas do meu quadro de retrospectiva.",
  "marketplace.plugin.miro.prompt.flowchart":
    "Crie, em um novo quadro, um fluxograma do processo de cadastro de usuários.",
  "marketplace.plugin.miro.prompt.boardToSpec":
    "Transforme as ideias deste quadro em uma especificação de produto curta.",
  "marketplace.plugin.mixpanel.tagline": "Análises e relatórios de produto",
  "marketplace.plugin.mixpanel.description":
    "O Mixpanel permite que agentes consultem eventos, funis, retenção e relatórios salvos nos projetos que o usuário pode acessar. Cada usuário entra com a própria conta Mixpanel pelo navegador.",
  "marketplace.plugin.mixpanel.app":
    "Consultas de eventos, funis e retenção, através do servidor MCP do Mixpanel com login pelo navegador.",
  "marketplace.plugin.mixpanel.prompt.signups": "Quantos cadastros tivemos em cada semana deste trimestre?",
  "marketplace.plugin.mixpanel.prompt.funnel": "Onde os usuários desistem no funil de onboarding?",
  "marketplace.plugin.mixpanel.prompt.retention":
    "Compare a retenção em 30 dias dos usuários das duas últimas versões.",
  "marketplace.plugin.mobbin.tagline": "Referências de UI de apps reais",
  "marketplace.plugin.mobbin.description":
    "O Mobbin permite que agentes pesquisem telas, fluxos e elementos de UI de apps móveis e web reais como referência de design. Cada usuário entra com a própria conta Mobbin pelo navegador.",
  "marketplace.plugin.mobbin.app":
    "Busca de telas, fluxos e elementos de UI, através do servidor MCP do Mobbin com login pelo navegador.",
  "marketplace.plugin.mobbin.prompt.onboarding": "Mostre fluxos de onboarding de apps financeiros populares.",
  "marketplace.plugin.mobbin.prompt.paywall": "Encontre exemplos de telas de paywall no iOS.",
  "marketplace.plugin.mobbin.prompt.compare": "Compare como três apps de viagem desenham a tela de busca.",
  "marketplace.plugin.monarch.tagline": "Finanças pessoais e orçamentos",
  "marketplace.plugin.monarch.description":
    "O Monarch permite que agentes leiam contas, transações, orçamentos e fluxo de caixa na conta Monarch do usuário. Cada usuário entra com a própria conta Monarch pelo navegador.",
  "marketplace.plugin.monarch.app":
    "Contas, transações, orçamentos e fluxo de caixa, através do servidor MCP do Monarch com login pelo navegador.",
  "marketplace.plugin.monarch.prompt.spending": "Quanto gastei comendo fora no mês passado?",
  "marketplace.plugin.monarch.prompt.budget": "Em quais categorias do orçamento estou acima do limite neste mês?",
  "marketplace.plugin.monarch.prompt.cashFlow": "Resuma minhas receitas e despesas dos últimos três meses.",
  "marketplace.plugin.monday.tagline": "Quadros, itens e atualizações",
  "marketplace.plugin.monday.description":
    "O monday.com permite que agentes leiam quadros e itens, criem e atualizem itens e publiquem atualizações nos espaços de trabalho que o usuário pode acessar. Um administrador da conta pode precisar instalar antes o app MCP do monday.",
  "marketplace.plugin.monday.app":
    "Leitura de quadros e itens, criação de itens e atualizações, através do servidor MCP do monday.com com login pelo navegador.",
  "marketplace.plugin.monday.prompt.myItems": "Quais itens estão atribuídos a mim e vencem esta semana?",
  "marketplace.plugin.monday.prompt.stuck": "Quais itens do quadro do roadmap de produto estão travados?",
  "marketplace.plugin.monday.prompt.newItem":
    "Crie um item no quadro de marketing para o lançamento da newsletter com prazo na sexta.",
  "marketplace.plugin.moomoo.tagline": "Cotações de mercado e conta de corretora",
  "marketplace.plugin.moomoo.description":
    "O moomoo permite que agentes leiam cotações de mercado, posições e ordens, e enviem ordens na conta de corretora conectada. As ordens usam dinheiro real.",
  "marketplace.plugin.moomoo.app":
    "Dados de mercado, posições e ordens, através do servidor MCP do moomoo com login pelo navegador.",
  "marketplace.plugin.moomoo.prompt.quote": "Qual é a última cotação da AAPL e como ela se moveu hoje?",
  "marketplace.plugin.moomoo.prompt.positions":
    "Resuma minhas posições atuais e o lucro e a perda não realizados de cada uma.",
  "marketplace.plugin.moomoo.prompt.orders": "Liste minhas ordens em aberto e as execuções recentes.",
  "marketplace.plugin.mural.tagline": "Telas, notas adesivas e diagramas",
  "marketplace.plugin.mural.description":
    "O Mural permite que agentes leiam murais e adicionem notas adesivas, textos e diagramas a eles nos espaços de trabalho que o usuário pode acessar. Cada usuário entra com a própria conta Mural pelo navegador.",
  "marketplace.plugin.mural.app":
    "Leitura de murais e edição da tela, através do servidor MCP do Mural com login pelo navegador.",
  "marketplace.plugin.mural.prompt.summarize": "Resuma as ideias do meu mural de brainstorming.",
  "marketplace.plugin.mural.prompt.cluster": "Agrupe as notas adesivas deste mural por temas.",
  "marketplace.plugin.mural.prompt.journey": "Crie, em um novo mural, um mapa da jornada do cliente no nosso checkout.",
  "marketplace.plugin.navan.tagline": "Dados de viagens e despesas",
  "marketplace.plugin.navan.description":
    "O Navan permite que agentes leiam dados de viagens e despesas, como resumos de gastos, transações e detalhes da política. Cada usuário entra com a própria conta Navan pelo navegador.",
  "marketplace.plugin.navan.app":
    "Relatórios de viagens e despesas, através do servidor MCP do Navan com login pelo navegador.",
  "marketplace.plugin.navan.prompt.travelSpend": "Quanto nossa equipe gastou com viagens no último trimestre?",
  "marketplace.plugin.navan.prompt.outOfPolicy": "Liste as despesas do mês passado que estão fora da política.",
  "marketplace.plugin.navan.prompt.topVendors": "Com quais hotéis e companhias aéreas mais gastamos neste ano?",
  "marketplace.plugin.northbeam.tagline": "Dados de atribuição de marketing",
  "marketplace.plugin.northbeam.description":
    "O Northbeam permite que agentes leiam receita atribuída, gastos e retorno sobre o investimento em anúncios nos canais e campanhas de marketing. Cada usuário entra com a própria conta Northbeam pelo navegador.",
  "marketplace.plugin.northbeam.app":
    "Relatórios de atribuição e de desempenho por canal, através do servidor MCP do Northbeam com login pelo navegador.",
  "marketplace.plugin.northbeam.prompt.roas": "Qual foi o ROAS por canal nos últimos 30 dias?",
  "marketplace.plugin.northbeam.prompt.campaigns":
    "Quais campanhas da Meta geraram mais receita atribuída na semana passada?",
  "marketplace.plugin.northbeam.prompt.spendTrend": "Compare os gastos e a receita deste mês com os do mês passado.",
  "marketplace.plugin.omneky.tagline": "Geração de criativos de anúncios com IA",
  "marketplace.plugin.omneky.description":
    "O Omneky permite que agentes leiam dados da marca e gerem criativos de anúncios em imagem e vídeo. A geração usa créditos do Omneky.",
  "marketplace.plugin.omneky.app":
    "Dados da marca e geração de criativos de anúncios, através do servidor MCP do Omneky com login pelo navegador.",
  "marketplace.plugin.omneky.prompt.brand": "Resuma as diretrizes da marca salvas na minha conta do Omneky.",
  "marketplace.plugin.omneky.prompt.imageAds":
    "Gere três opções de anúncio em imagem para a nossa liquidação de verão.",
  "marketplace.plugin.omneky.prompt.adCopy": "Rascunhe títulos para um anúncio em vídeo do nosso novo produto.",
  "marketplace.plugin.openart.tagline": "Imagens e vídeos com IA",
  "marketplace.plugin.openart.description":
    "O OpenArt permite que agentes gerem e editem imagens e vídeos com modelos de IA. A geração usa créditos do OpenArt.",
  "marketplace.plugin.openart.app":
    "Geração de imagens e vídeos, através do servidor MCP do OpenArt com login pelo navegador.",
  "marketplace.plugin.openart.prompt.image": "Gere uma ilustração em aquarela de um farol ao pôr do sol.",
  "marketplace.plugin.openart.prompt.video": "Faça um vídeo curto desta foto de produto girando devagar.",
  "marketplace.plugin.openart.prompt.variations": "Crie três variações de estilo da minha última imagem.",
  "marketplace.plugin.opusclip.tagline": "Clipes curtos de vídeos longos",
  "marketplace.plugin.opusclip.description":
    "O OpusClip permite que agentes transformem vídeos longos em clipes curtos e leiam os clipes e projetos da conta do usuário. Cada usuário entra com a própria conta OpusClip pelo navegador.",
  "marketplace.plugin.opusclip.app":
    "Geração de clipes e acesso a projetos, através do servidor MCP do OpusClip com login pelo navegador.",
  "marketplace.plugin.opusclip.prompt.clip": "Faça clipes curtos a partir do link deste episódio de podcast.",
  "marketplace.plugin.opusclip.prompt.projects": "Liste meus projetos recentes e o status deles.",
  "marketplace.plugin.opusclip.prompt.bestClips":
    "Quais clipes do meu último projeto têm a maior pontuação de viralidade?",
  "marketplace.plugin.otter.tagline": "Transcrições e notas de reuniões",
  "marketplace.plugin.otter.description":
    "O Otter.ai permite que agentes pesquisem e leiam transcrições e resumos de reuniões na conta Otter do usuário. O acesso é somente leitura.",
  "marketplace.plugin.otter.app":
    "Busca de reuniões e leitura de transcrições, através do servidor MCP do Otter.ai com login pelo navegador.",
  "marketplace.plugin.otter.prompt.lastMeeting": "Resuma minha última reunião e liste os itens de ação.",
  "marketplace.plugin.otter.prompt.search": "Encontre as reuniões deste mês em que se discutiram preços.",
  "marketplace.plugin.otter.prompt.followUp":
    "Rascunhe um e-mail de acompanhamento da chamada de ontem com um cliente.",
  "marketplace.plugin.pandadoc.tagline": "Documentos, propostas e assinaturas eletrônicas",
  "marketplace.plugin.pandadoc.description":
    "O PandaDoc permite que agentes listem documentos e modelos, verifiquem o status de documentos e criem documentos a partir de modelos. Cada usuário entra com a própria conta PandaDoc pelo navegador.",
  "marketplace.plugin.pandadoc.app":
    "Acesso a documentos e modelos e criação de documentos, através do servidor MCP do PandaDoc com login pelo navegador.",
  "marketplace.plugin.pandadoc.prompt.status": "Quais dos meus documentos estão aguardando assinatura?",
  "marketplace.plugin.pandadoc.prompt.templates": "Liste meus modelos de proposta.",
  "marketplace.plugin.pandadoc.prompt.draft":
    "Crie um rascunho de proposta para a Acme Corp a partir do meu modelo padrão.",
  "marketplace.plugin.parallel.tagline": "Busca e extração na web",
  "marketplace.plugin.parallel.description":
    "O Parallel permite que agentes pesquisem na web, extraiam conteúdo de páginas e respondam perguntas com base em evidências atuais da web. A busca e a extração de páginas não precisam de conta nem de chave.",
  "marketplace.plugin.parallel.app":
    "Busca na web, extração de páginas e respostas baseadas na web, através do servidor MCP do Parallel sem login.",
  "marketplace.plugin.parallel.prompt.search":
    "Encontre as últimas notas de versão do PostgreSQL e resuma os novos recursos.",
  "marketplace.plugin.parallel.prompt.extract": "Extraia a tabela de preços desta página.",
  "marketplace.plugin.parallel.prompt.question":
    "Quais países europeus já adotaram a carteira digital eIDAS 2.0? Cite as fontes.",
  "marketplace.plugin.pennylane.tagline": "Contabilidade e faturas",
  "marketplace.plugin.pennylane.description":
    "O Pennylane permite que agentes leiam dados contábeis, como faturas, transações e lançamentos do razão. O acesso é somente leitura.",
  "marketplace.plugin.pennylane.app":
    "Leitura de faturas, transações e razão, através do servidor MCP do Pennylane com login pelo navegador.",
  "marketplace.plugin.pennylane.prompt.unpaid": "Liste as faturas de clientes que estão atrasadas.",
  "marketplace.plugin.pennylane.prompt.expenses":
    "Resuma as despesas com fornecedores por categoria no último trimestre.",
  "marketplace.plugin.pennylane.prompt.revenue":
    "Como a receita deste mês se compara com a do mesmo mês do ano passado?",
  "marketplace.plugin.picsart.tagline": "Ferramentas de imagem, vídeo e áudio com IA",
  "marketplace.plugin.picsart.description":
    "O Picsart permite que agentes gerem e editem imagens, vídeos e áudio com ferramentas de IA, como remoção de fundo e ampliação. Algumas ferramentas usam créditos do Picsart.",
  "marketplace.plugin.picsart.app":
    "Geração e edição de imagens, vídeos e áudio, através do servidor MCP do Picsart com login pelo navegador.",
  "marketplace.plugin.picsart.prompt.removeBg": "Remova o fundo desta foto de produto.",
  "marketplace.plugin.picsart.prompt.upscale": "Amplie esta imagem para o dobro do tamanho.",
  "marketplace.plugin.picsart.prompt.generate": "Gere uma imagem de banner para a inauguração de uma cafeteria.",
  "marketplace.plugin.pipedrive.tagline": "Negócios e contatos do CRM de vendas",
  "marketplace.plugin.pipedrive.description":
    "O Pipedrive permite que agentes pesquisem e leiam negócios, contatos e atividades, e criem e atualizem registros no CRM do usuário. Cada usuário entra com a própria conta Pipedrive pelo navegador.",
  "marketplace.plugin.pipedrive.app":
    "Gestão de negócios, contatos e atividades, através do servidor MCP do Pipedrive com login pelo navegador.",
  "marketplace.plugin.pipedrive.prompt.pipeline": "Resuma meus negócios em aberto por etapa e valor.",
  "marketplace.plugin.pipedrive.prompt.stale": "Quais negócios ficaram sem atividade nas últimas duas semanas?",
  "marketplace.plugin.pipedrive.prompt.activity":
    "Adicione uma atividade de chamada de acompanhamento para o negócio da Acme na próxima segunda.",
  "marketplace.plugin.planetscale.tagline": "Bancos de dados, branches e insights de consultas",
  "marketplace.plugin.planetscale.description":
    "O PlanetScale permite que agentes listem bancos de dados e branches, leiam esquemas e insights de consultas, e executem consultas conforme o administrador da organização permitir. Cada usuário entra com a própria conta PlanetScale pelo navegador.",
  "marketplace.plugin.planetscale.app":
    "Acesso a bancos de dados, branches, esquemas e insights de consultas, através do servidor MCP do PlanetScale com login pelo navegador.",
  "marketplace.plugin.planetscale.prompt.databases": "Liste meus bancos de dados e os branches deles.",
  "marketplace.plugin.planetscale.prompt.slowQueries":
    "Quais consultas foram as mais lentas no branch main esta semana?",
  "marketplace.plugin.planetscale.prompt.schema": "Mostre o esquema da tabela users no branch main.",
  "marketplace.plugin.planningcenter.tagline": "Pessoas, cultos e grupos de igrejas",
  "marketplace.plugin.planningcenter.description":
    "O Planning Center permite que agentes leiam dados de pessoas, escalas de culto, grupos, inscrições, check-ins, calendário e contribuições na organização do usuário. Cada usuário entra com a própria conta Planning Center pelo navegador.",
  "marketplace.plugin.planningcenter.app":
    "Dados de pessoas, cultos, grupos e contribuições, através do servidor MCP do Planning Center com login pelo navegador.",
  "marketplace.plugin.planningcenter.prompt.sunday":
    "Quem está escalado para servir neste domingo, e quem ainda não confirmou?",
  "marketplace.plugin.planningcenter.prompt.checkins": "Como a presença nos check-ins mudou nos últimos dois meses?",
  "marketplace.plugin.planningcenter.prompt.groups": "Liste os grupos que se reúnem em noites de dias úteis.",
  "marketplace.plugin.plaud.tagline": "Gravações, transcrições e resumos",
  "marketplace.plugin.plaud.description":
    "O Plaud permite que agentes pesquisem gravações e leiam transcrições e resumos de IA da conta Plaud do usuário. Cada usuário entra com a própria conta Plaud pelo navegador.",
  "marketplace.plugin.plaud.app":
    "Busca de gravações, transcrições e resumos, através do servidor MCP do Plaud com login pelo navegador.",
  "marketplace.plugin.plaud.prompt.latest": "Resuma minha gravação mais recente.",
  "marketplace.plugin.plaud.prompt.search": "Encontre as gravações desta semana que mencionam o orçamento.",
  "marketplace.plugin.plaud.prompt.notes":
    "Rascunhe notas de reunião a partir da gravação de ontem, com decisões e itens de ação.",
  "marketplace.plugin.postman.tagline": "Coleções e espaços de trabalho de API",
  "marketplace.plugin.postman.description":
    "O Postman permite que agentes leiam e atualizem espaços de trabalho, coleções, ambientes e especificações de API na conta Postman do usuário. Cada usuário entra com a própria conta Postman pelo navegador.",
  "marketplace.plugin.postman.app":
    "Acesso a espaços de trabalho, coleções, ambientes e especificações, através do servidor MCP do Postman com login pelo navegador.",
  "marketplace.plugin.postman.prompt.collections": "Liste as coleções do espaço de trabalho da minha equipe.",
  "marketplace.plugin.postman.prompt.document": "Escreva a documentação das requisições da minha coleção Payments API.",
  "marketplace.plugin.profound.tagline": "Análise de visibilidade em buscas com IA",
  "marketplace.plugin.profound.description":
    "O Profound permite que agentes leiam como uma marca aparece em mecanismos de resposta de IA, incluindo visibilidade, citações e dados de prompts. Cada usuário entra com a própria conta Profound pelo navegador.",
  "marketplace.plugin.profound.app":
    "Relatórios de visibilidade, citações e prompts, através do servidor MCP do Profound com login pelo navegador.",
  "marketplace.plugin.profound.prompt.visibility":
    "Como a visibilidade da nossa marca nas respostas de IA mudou neste mês?",
  "marketplace.plugin.profound.prompt.citations":
    "Quais domínios são mais citados nas respostas sobre a nossa categoria?",
  "marketplace.plugin.profound.prompt.competitors":
    "Compare nossa visibilidade com a dos nossos três principais concorrentes.",
  "marketplace.plugin.public.tagline": "Contas de corretora e negociação",
  "marketplace.plugin.public.description":
    "O Public permite que agentes leiam as contas, a carteira, o histórico de ordens e as cotações de mercado de um cliente do Public, e visualizem e enviem ordens. Cada usuário entra com a própria conta Public pelo navegador, e uma ordem enviada por ele é uma ordem real com dinheiro real.",
  "marketplace.plugin.public.app":
    "Contas, carteira, dados de mercado e ordens, através do servidor MCP do Public com login pelo navegador.",
  "marketplace.plugin.public.prompt.portfolio": "Resuma minha carteira do Public e como ela se moveu hoje.",
  "marketplace.plugin.public.prompt.quotes": "Quais são as últimas cotações da AAPL e da MSFT?",
  "marketplace.plugin.public.prompt.orders": "Quais das minhas ordens foram executadas esta semana?",
  "marketplace.plugin.pylon.tagline": "Tickets de suporte ao cliente",
  "marketplace.plugin.pylon.description":
    "O Pylon permite que agentes consultem e atualizem tickets de suporte, contas e contatos no espaço de trabalho Pylon do usuário conectado. Um administrador do Pylon precisa ativar antes o acesso MCP do espaço de trabalho.",
  "marketplace.plugin.pylon.app":
    "Tickets de suporte, contas e contatos, através do servidor MCP do Pylon com login pelo navegador.",
  "marketplace.plugin.pylon.prompt.waiting": "Quais tickets de alta prioridade ainda estão esperando nossa resposta?",
  "marketplace.plugin.pylon.prompt.accountIssues": "Resuma os tickets em aberto da conta Acme.",
  "marketplace.plugin.pylon.prompt.draftReply": "Rascunhe uma resposta ao ticket mais recente sobre erros de login.",
  "marketplace.plugin.qonto.tagline": "Banco empresarial e cartões",
  "marketplace.plugin.qonto.description":
    "O Qonto permite que agentes leiam contas empresariais, saldos, cartões e transações, e ajam sobre os dados do Qonto dentro das permissões do usuário conectado. Cada usuário entra com a própria conta Qonto pelo navegador.",
  "marketplace.plugin.qonto.app":
    "Contas, cartões e transações, através do servidor MCP do Qonto com login pelo navegador.",
  "marketplace.plugin.qonto.prompt.balances": "Qual é o saldo de cada uma das minhas contas do Qonto?",
  "marketplace.plugin.qonto.prompt.missingReceipts":
    "Liste as transações de cartão do mês passado que estão sem comprovante.",
  "marketplace.plugin.qonto.prompt.spendCategories": "Resuma nossos gastos por categoria neste trimestre.",
  "marketplace.plugin.quo.tagline": "Chamadas e mensagens de texto empresariais",
  "marketplace.plugin.quo.description":
    "O Quo (antes OpenPhone) permite que agentes leiam chamadas, mensagens de texto, transcrições de chamadas e contatos no espaço de trabalho Quo do usuário conectado, e enviem mensagens. Cada usuário entra com a própria conta Quo pelo navegador.",
  "marketplace.plugin.quo.app":
    "Chamadas, mensagens, transcrições e contatos, através do servidor MCP do Quo com login pelo navegador.",
  "marketplace.plugin.quo.prompt.missedCalls": "Resuma as chamadas que perdi ontem.",
  "marketplace.plugin.quo.prompt.lastCall": "O que o cliente disse na minha última chamada com o Jordan?",
  "marketplace.plugin.quo.prompt.draftText": "Rascunhe uma resposta por texto à mensagem não lida mais recente.",
  "marketplace.plugin.raindrop.tagline": "Favoritos e destaques",
  "marketplace.plugin.raindrop.description":
    "O Raindrop.io permite que agentes pesquisem, salvem e organizem os favoritos, coleções, tags e destaques do usuário conectado. O servidor MCP está em beta e exige um plano Raindrop.io Pro.",
  "marketplace.plugin.raindrop.app":
    "Favoritos, coleções, tags e destaques, através do servidor MCP do Raindrop.io com login pelo navegador.",
  "marketplace.plugin.raindrop.prompt.findSaved": "Encontre meus artigos salvos sobre desempenho de TypeScript.",
  "marketplace.plugin.raindrop.prompt.untagged": "Quais favoritos da minha coleção Unsorted estão sem tags?",
  "marketplace.plugin.raindrop.prompt.highlights": "Resuma os destaques que salvei neste mês.",
  "marketplace.plugin.ramp.tagline": "Gastos, cartões e contas a pagar",
  "marketplace.plugin.ramp.description":
    "O Ramp permite que agentes trabalhem com dados de gastos, como transações, cartões e contas a pagar, como o usuário conectado, dentro das permissões dele. No login, o usuário escolhe acesso total ou somente leitura.",
  "marketplace.plugin.ramp.app":
    "Transações, cartões e contas a pagar, através do servidor MCP do Ramp com login pelo navegador.",
  "marketplace.plugin.ramp.prompt.missingReceipts":
    "Quais das minhas transações de cartão deste mês estão sem comprovante?",
  "marketplace.plugin.ramp.prompt.departmentSpend":
    "Resuma os gastos com cartão corporativo por departamento no último trimestre.",
  "marketplace.plugin.ramp.prompt.bills": "Quais contas vencem nas próximas duas semanas?",
  "marketplace.plugin.readai.tagline": "Relatórios e transcrições de reuniões",
  "marketplace.plugin.readai.description":
    "O Read AI permite que agentes pesquisem e leiam os relatórios, resumos, transcrições e itens de ação de reuniões do usuário conectado. Cada usuário entra com a própria conta Read AI pelo navegador.",
  "marketplace.plugin.readai.app":
    "Relatórios de reuniões, transcrições e itens de ação, através do servidor MCP do Read AI com login pelo navegador.",
  "marketplace.plugin.readai.prompt.yesterday": "Resuma minhas reuniões de ontem.",
  "marketplace.plugin.readai.prompt.actionItems": "Quais itens de ação foram atribuídos a mim esta semana?",
  "marketplace.plugin.readai.prompt.decision":
    "O que decidimos sobre a data de lançamento na última reunião de produto?",
  "marketplace.plugin.readwise.tagline": "Destaques e leituras salvas",
  "marketplace.plugin.readwise.description":
    "O Readwise permite que agentes pesquisem os destaques do usuário conectado e leiam os documentos salvos no Readwise Reader. Cada usuário entra com a própria conta Readwise pelo navegador.",
  "marketplace.plugin.readwise.app":
    "Destaques e documentos do Reader, através do servidor MCP do Readwise com login pelo navegador.",
  "marketplace.plugin.readwise.prompt.topicHighlights": "Encontre meus destaques sobre formação de hábitos.",
  "marketplace.plugin.readwise.prompt.unread": "O que salvei no Reader esta semana e ainda não li?",
  "marketplace.plugin.readwise.prompt.bookSummary": "Resuma os destaques do último livro que terminei.",
  "marketplace.plugin.refero.tagline": "Referências de design de UI",
  "marketplace.plugin.refero.description":
    "O Refero permite que agentes pesquisem uma biblioteca de telas, fluxos e estilos de apps e sites reais como referência de design. Exige uma assinatura Refero Pro.",
  "marketplace.plugin.refero.app":
    "Busca de referências de design, através do servidor MCP do Refero com login pelo navegador.",
  "marketplace.plugin.refero.prompt.onboarding": "Encontre telas de onboarding de apps de fintech.",
  "marketplace.plugin.refero.prompt.pricing": "Mostre páginas de preços que têm um alternador entre mensal e anual.",
  "marketplace.plugin.refero.prompt.emptyStates": "Encontre designs de estado vazio para um gerenciador de tarefas.",
  "marketplace.plugin.restream.tagline": "Transmissões ao vivo e gravações",
  "marketplace.plugin.restream.description":
    "O Restream permite que agentes leiam e gerenciem eventos de transmissão, destinos, gravações, clipes e análises de transmissões na conta do usuário conectado. Cada usuário entra com a própria conta Restream pelo navegador.",
  "marketplace.plugin.restream.app":
    "Eventos, destinos, gravações e análises, através do servidor MCP do Restream com login pelo navegador.",
  "marketplace.plugin.restream.prompt.upcoming": "Liste minhas próximas transmissões agendadas.",
  "marketplace.plugin.restream.prompt.viewers":
    "Qual dos meus destinos teve mais espectadores na minha última transmissão?",
  "marketplace.plugin.restream.prompt.recordings": "Encontre as gravações das minhas transmissões da semana passada.",
  "marketplace.plugin.riverside.tagline": "Gravações, clipes e transcrições",
  "marketplace.plugin.riverside.description":
    "O Riverside permite que agentes pesquisem transcrições de gravações, criem clipes e editem gravações nos estúdios do usuário conectado. Exige um plano Riverside Grow ou superior.",
  "marketplace.plugin.riverside.app":
    "Gravações, clipes e transcrições, através do servidor MCP do Riverside com login pelo navegador.",
  "marketplace.plugin.riverside.prompt.findTopic":
    "Encontre onde meu convidado falou sobre preços no episódio da semana passada.",
  "marketplace.plugin.riverside.prompt.clipIdeas": "Sugira três clipes curtos da minha gravação mais recente.",
  "marketplace.plugin.riverside.prompt.transcriptSummary": "Resuma a transcrição da minha gravação mais recente.",
  "marketplace.plugin.roam.tagline": "Notas e páginas em grafo",
  "marketplace.plugin.roam.description":
    "O Roam Research permite que agentes pesquisem, leiam e adicionem blocos e páginas nos grafos Roam do usuário conectado. Cada usuário entra com a própria conta Roam pelo navegador.",
  "marketplace.plugin.roam.app":
    "Busca no grafo, páginas e blocos, através do servidor MCP do Roam Research com login pelo navegador.",
  "marketplace.plugin.roam.prompt.dailyNotes": "O que escrevi nas minhas notas diárias esta semana?",
  "marketplace.plugin.roam.prompt.backlinks": "Encontre todos os blocos que apontam para [[Project Atlas]].",
  "marketplace.plugin.roam.prompt.addNotes": "Adicione à minha página diária um bloco com as notas da reunião de hoje.",
  "marketplace.plugin.runpod.tagline": "Pods de GPU e serverless",
  "marketplace.plugin.runpod.description":
    "O Runpod permite que agentes listem e gerenciem pods, endpoints serverless, modelos e volumes de rede na conta do usuário conectado. Os pods e endpoints que um agente cria usam o crédito da conta.",
  "marketplace.plugin.runpod.app":
    "Pods, endpoints serverless, modelos e volumes, através do servidor MCP do Runpod com login pelo navegador.",
  "marketplace.plugin.runpod.prompt.runningPods": "Liste meus pods em execução e os tipos de GPU deles.",
  "marketplace.plugin.runpod.prompt.volumes": "Quais volumes de rede eu tenho, e em quais data centers?",
  "marketplace.plugin.runpod.prompt.templates": "Mostre os modelos que criei.",
  "marketplace.plugin.runway.tagline": "Geração de imagens e vídeos com IA",
  "marketplace.plugin.runway.description":
    "O Runway permite que agentes gerem imagens e vídeos com modelos do Runway na conta do usuário conectado. Cada geração usa créditos da conta.",
  "marketplace.plugin.runway.app":
    "Geração de imagens e vídeos, através do servidor MCP do Runway com login pelo navegador.",
  "marketplace.plugin.runway.prompt.productImage":
    "Gere uma imagem quadrada de produto de uma caneca de cerâmica sobre uma mesa de madeira.",
  "marketplace.plugin.runway.prompt.shortVideo": "Faça um vídeo de 5 segundos de um barquinho de papel na chuva.",
  "marketplace.plugin.runway.prompt.imageToVideo":
    "Transforme esta imagem em um vídeo curto com um movimento lento de câmera.",
  "marketplace.plugin.ryze.tagline": "Análises de campanhas de anúncios",
  "marketplace.plugin.ryze.description":
    "O Ryze AI permite que agentes leiam e analisem o desempenho de campanhas do Google Ads e do Meta Ads nas contas de anúncios que o usuário conectado liga ao Ryze AI.",
  "marketplace.plugin.ryze.app":
    "Análises do Google Ads e do Meta Ads, através do servidor MCP do Ryze AI com login pelo navegador.",
  "marketplace.plugin.ryze.prompt.costPerConversion":
    "Quais campanhas do Google Ads tiveram o maior custo por conversão na semana passada?",
  "marketplace.plugin.ryze.prompt.metaRoas": "Compare o gasto e o ROAS do Meta Ads nos últimos 30 dias.",
  "marketplace.plugin.ryze.prompt.lowPerformers":
    "Quais conjuntos de anúncios vão mal o suficiente para eu revisá-los?",
  "marketplace.plugin.salesloft.tagline": "Funil de vendas e cadências",
  "marketplace.plugin.salesloft.description":
    "O Salesloft permite que agentes leiam pessoas, contas, cadências, chamadas e negócios no espaço de trabalho Salesloft do usuário conectado. Cada usuário entra com a própria conta Salesloft pelo navegador.",
  "marketplace.plugin.salesloft.app":
    "Pessoas, contas, cadências, chamadas e negócios, através do servidor MCP do Salesloft com login pelo navegador.",
  "marketplace.plugin.salesloft.prompt.staleDeals": "Quais dos meus negócios ficaram duas semanas sem atividade?",
  "marketplace.plugin.salesloft.prompt.callSummary": "Resuma minha última chamada com a conta da Acme.",
  "marketplace.plugin.salesloft.prompt.replies": "Quais pessoas das minhas cadências responderam esta semana?",
  "marketplace.plugin.sanity.tagline": "Consultas de conteúdo e documentos",
  "marketplace.plugin.sanity.description":
    "O Sanity permite que agentes executem consultas GROQ, leiam e editem documentos e pesquisem na documentação do Sanity nos projetos do usuário conectado. Cada usuário entra com a própria conta Sanity pelo navegador.",
  "marketplace.plugin.sanity.app":
    "Consultas GROQ, documentos e busca na documentação, através do servidor MCP do Sanity com login pelo navegador.",
  "marketplace.plugin.sanity.prompt.recentPosts":
    "Liste os posts de blog publicados neste mês no meu dataset de produção.",
  "marketplace.plugin.sanity.prompt.groq": "Escreva uma consulta GROQ para todos os produtos que não têm imagem.",
  "marketplace.plugin.sanity.prompt.draftDoc":
    'Rascunhe um novo documento de artigo com o título "Notas de versão da primavera".',
  "marketplace.plugin.scrapecreators.tagline": "Dados públicos de redes sociais",
  "marketplace.plugin.scrapecreators.description":
    "O Scrape Creators permite que agentes leiam perfis, posts e comentários públicos de plataformas sociais como TikTok, Instagram e YouTube. No login, o usuário informa no navegador uma chave de API do Scrape Creators, e cada requisição usa créditos da conta.",
  "marketplace.plugin.scrapecreators.app":
    "Perfis e posts públicos de redes sociais, através do servidor MCP do Scrape Creators com login pelo navegador.",
  "marketplace.plugin.scrapecreators.prompt.latestPosts": "Pegue os 10 últimos posts da conta @nasa no Instagram.",
  "marketplace.plugin.scrapecreators.prompt.followers": "Compare o número de seguidores no TikTok de @nike e @adidas.",
  "marketplace.plugin.scrapecreators.prompt.channelVideos": "Resuma os vídeos mais recentes do canal MKBHD no YouTube.",
  "marketplace.plugin.searchatlas.tagline": "Dados de SEO, conteúdo e anúncios",
  "marketplace.plugin.searchatlas.description":
    "O Search Atlas permite que agentes leiam dados de SEO, auditoria de site, conteúdo e PPC na conta Search Atlas do usuário conectado.",
  "marketplace.plugin.searchatlas.app":
    "Dados de SEO, auditoria de site, conteúdo e PPC, através do servidor MCP do Search Atlas com login pelo navegador.",
  "marketplace.plugin.searchatlas.prompt.lostRank": "Quais palavras-chave do meu site perderam posição esta semana?",
  "marketplace.plugin.searchatlas.prompt.audit": "Resuma os principais problemas da minha última auditoria de site.",
  "marketplace.plugin.searchatlas.prompt.outline": "Rascunhe um esboço para um post de blog sobre SEO local.",
  "marketplace.plugin.semrush.tagline": "Dados de SEO e tráfego",
  "marketplace.plugin.semrush.description":
    "O Semrush permite que agentes leiam dados de palavras-chave, domínios, backlinks e tráfego com a conta Semrush do usuário conectado. As requisições usam as unidades de API dessa conta.",
  "marketplace.plugin.semrush.app":
    "Dados de palavras-chave, domínios, backlinks e tráfego, através do servidor MCP do Semrush com login pelo navegador.",
  "marketplace.plugin.semrush.prompt.competitors": "Quais domínios concorrem com notion.so na busca orgânica?",
  "marketplace.plugin.semrush.prompt.longTail":
    "Encontre palavras-chave de cauda longa sobre tênis de corrida com baixa dificuldade.",
  "marketplace.plugin.semrush.prompt.backlinks": "Compare os perfis de backlinks de asana.com e monday.com.",
  "marketplace.plugin.seranking.tagline": "Dados de SEO e auditorias de site",
  "marketplace.plugin.seranking.description":
    "O SE Ranking permite que agentes leiam dados de palavras-chave, backlinks, concorrentes e auditoria de site com a conta SE Ranking do usuário conectado.",
  "marketplace.plugin.seranking.app":
    "Dados de palavras-chave, backlinks, concorrentes e auditoria, através do servidor MCP do SE Ranking com login pelo navegador.",
  "marketplace.plugin.seranking.prompt.rankings": "Como minhas palavras-chave monitoradas se moveram esta semana?",
  "marketplace.plugin.seranking.prompt.competitorKeywords":
    "Para quais palavras-chave meu principal concorrente aparece e eu não?",
  "marketplace.plugin.seranking.prompt.auditErrors": "Liste os erros mais graves da minha última auditoria de site.",
  "marketplace.plugin.servicem8.tagline": "Serviços de campo",
  "marketplace.plugin.servicem8.description":
    "O ServiceM8 permite que agentes consultem e atualizem trabalhos, clientes, orçamentos e agendas na conta ServiceM8 do usuário conectado.",
  "marketplace.plugin.servicem8.app":
    "Trabalhos, clientes, orçamentos e agendamento, através do servidor MCP do ServiceM8 com login pelo navegador.",
  "marketplace.plugin.servicem8.prompt.tomorrow": "Quais trabalhos estão agendados para amanhã?",
  "marketplace.plugin.servicem8.prompt.openQuotes":
    "Liste os orçamentos enviados neste mês que ainda não foram aceitos.",
  "marketplace.plugin.servicem8.prompt.jobNote":
    "Rascunhe uma nota de serviço para o reparo hidráulico na 12 King Street.",
  "marketplace.plugin.smartlead.tagline": "Campanhas de cold e-mail",
  "marketplace.plugin.smartlead.description":
    "O Smartlead permite que agentes leiam e gerenciem campanhas de e-mail, leads e contas de envio, e verifiquem estatísticas de campanhas e entregabilidade, na conta Smartlead do usuário conectado.",
  "marketplace.plugin.smartlead.app":
    "Campanhas, leads e entregabilidade, através do servidor MCP do Smartlead com login pelo navegador.",
  "marketplace.plugin.smartlead.prompt.replyRates":
    "Quais campanhas tiveram a maior taxa de resposta na semana passada?",
  "marketplace.plugin.smartlead.prompt.warmup": "Quais das minhas contas de e-mail têm problemas de aquecimento?",
  "marketplace.plugin.smartlead.prompt.draftSequence":
    "Rascunhe uma sequência de acompanhamento de três etapas para uma nova campanha, mas não a inicie.",
  "marketplace.plugin.snaptrade.tagline": "Dados de carteiras de corretoras",
  "marketplace.plugin.snaptrade.description":
    "O SnapTrade permite que agentes leiam saldos, posições, ordens e a atividade das contas de corretora que o usuário conectado liga ao SnapTrade. Este servidor é somente leitura e não pode fazer negociações.",
  "marketplace.plugin.snaptrade.app":
    "Saldos, posições, ordens e atividade, através do servidor MCP do SnapTrade com login pelo navegador.",
  "marketplace.plugin.snaptrade.prompt.positions":
    "Resuma minhas posições em todas as minhas contas de corretora conectadas.",
  "marketplace.plugin.snaptrade.prompt.balances": "Quanto dinheiro há em cada uma das minhas contas de corretora?",
  "marketplace.plugin.snaptrade.prompt.activity": "Quais dividendos recebi no mês passado?",
  "marketplace.plugin.sonarqube.tagline": "Qualidade de código e problemas de segurança",
  "marketplace.plugin.sonarqube.description":
    "O SonarQube Cloud permite que agentes leiam problemas, security hotspots, status do quality gate e métricas de projetos nas organizações do usuário conectado. Este endereço é para a região EU do SonarQube Cloud.",
  "marketplace.plugin.sonarqube.app":
    "Problemas, security hotspots e quality gates, através do servidor MCP do SonarQube Cloud com login pelo navegador.",
  "marketplace.plugin.sonarqube.prompt.qualityGate": "O quality gate passou na branch main do meu projeto?",
  "marketplace.plugin.sonarqube.prompt.criticalIssues":
    "Liste os problemas críticos do meu projeto que ainda estão em aberto.",
  "marketplace.plugin.sonarqube.prompt.hotspot":
    "Explique o security hotspot mais recente do meu projeto e sugira uma correção.",
  "marketplace.plugin.spacefast.tagline": "Publique páginas como Spaces",
  "marketplace.plugin.spacefast.description":
    "O Spacefast permite que agentes publiquem sites, relatórios e dashboards como Spaces, e listem e atualizem os Spaces do usuário conectado.",
  "marketplace.plugin.spacefast.app":
    "Publicação e atualização de Spaces, através do servidor MCP do Spacefast com login pelo navegador.",
  "marketplace.plugin.spacefast.prompt.publishReport": "Publique este relatório como um Space.",
  "marketplace.plugin.spacefast.prompt.listSpaces":
    "Liste meus Spaces e quando cada um foi atualizado pela última vez.",
  "marketplace.plugin.spacefast.prompt.bakerySite":
    "Faça um site de uma página para a minha padaria e publique como um Space.",
  "marketplace.plugin.speko.tagline": "Agentes de voz com IA",
  "marketplace.plugin.speko.description":
    "O Speko permite que agentes criem e gerenciem agentes de voz com IA, e leiam as chamadas, sessões, bases de conhecimento e avaliações deles, na conta Speko do usuário conectado.",
  "marketplace.plugin.speko.app":
    "Agentes de voz, chamadas e bases de conhecimento, através do servidor MCP do Speko com login pelo navegador.",
  "marketplace.plugin.speko.prompt.listAgents": "Liste meus agentes de voz e os números de telefone deles.",
  "marketplace.plugin.speko.prompt.todayCalls": "Resuma as chamadas que meu agente de suporte atendeu hoje.",
  "marketplace.plugin.speko.prompt.draftPrompt":
    "Rascunhe um prompt de sistema para um agente de voz que marca consultas odontológicas.",
  "marketplace.plugin.square.tagline": "Pagamentos, pedidos e catálogo",
  "marketplace.plugin.square.description":
    "O Square permite que agentes leiam e gerenciem pagamentos, pedidos, itens do catálogo, clientes e estoque na conta Square do vendedor conectado.",
  "marketplace.plugin.square.app":
    "Pagamentos, pedidos, catálogo e clientes, através do servidor MCP do Square com login pelo navegador.",
  "marketplace.plugin.square.prompt.sales": "Qual foi o total das minhas vendas de ontem?",
  "marketplace.plugin.square.prompt.lowStock": "Quais itens do catálogo estão com estoque baixo?",
  "marketplace.plugin.square.prompt.regulars": "Quais clientes visitaram mais de cinco vezes neste mês?",
  "marketplace.plugin.statsig.tagline": "Feature gates e experimentos",
  "marketplace.plugin.statsig.description":
    "O Statsig permite que agentes consultem feature gates, configs dinâmicas, experimentos e métricas em um projeto Statsig, e rascunhem mudanças às quais as regras de revisão do projeto continuam se aplicando. Cada usuário entra com a própria conta Statsig pelo navegador.",
  "marketplace.plugin.statsig.app":
    "Consulta e edição de feature gates, experimentos e métricas, através do servidor MCP do Statsig com login pelo navegador.",
  "marketplace.plugin.statsig.prompt.staleGates":
    "Quais feature gates estão totalmente liberadas há mais de um mês e podem ser removidas?",
  "marketplace.plugin.statsig.prompt.experimentResults": "Resuma os resultados do experimento de checkout até agora.",
  "marketplace.plugin.statsig.prompt.gateDraft":
    "Rascunhe uma nova feature gate para a página de busca beta, voltada apenas para usuários internos.",
  "marketplace.plugin.sunsama.tagline": "Planejamento diário e tarefas",
  "marketplace.plugin.sunsama.description":
    "O Sunsama permite que agentes leiam o plano do dia, criem e atualizem tarefas e subtarefas e as organizem em canais. Cada usuário entra com a própria conta Sunsama pelo navegador.",
  "marketplace.plugin.sunsama.app":
    "Gestão do plano diário, de tarefas e de subtarefas, através do servidor MCP do Sunsama com login pelo navegador.",
  "marketplace.plugin.sunsama.prompt.today": "O que tenho no meu plano para hoje, e quanto tempo está planejado?",
  "marketplace.plugin.sunsama.prompt.backlog": "Quais tarefas do meu backlog estão sem estimativa de tempo?",
  "marketplace.plugin.sunsama.prompt.addTask":
    "Adicione uma tarefa para amanhã para revisar o orçamento trimestral, com estimativa de 30 minutos.",
  "marketplace.plugin.superhuman.tagline": "E-mail e agenda",
  "marketplace.plugin.superhuman.description":
    "O Superhuman Mail permite que agentes pesquisem a caixa de entrada, leiam threads, rascunhem respostas e consultem eventos da agenda na conta Superhuman conectada. Os rascunhos aparecem no Superhuman Mail para o usuário revisar.",
  "marketplace.plugin.superhuman.app":
    "Busca na caixa de entrada, leitura de threads, rascunhos de respostas e consulta da agenda, através do servidor MCP do Superhuman com login pelo navegador.",
  "marketplace.plugin.superhuman.prompt.inboxSummary":
    "Resuma os e-mails não lidos desta manhã que precisam de resposta.",
  "marketplace.plugin.superhuman.prompt.findThread":
    "Encontre a última thread com a agência de design sobre a data de lançamento.",
  "marketplace.plugin.superhuman.prompt.draftReply":
    "Rascunhe uma resposta para a Anna propondo uma reunião na quinta à tarde.",
  "marketplace.plugin.superme.tagline": "Conselhos de pessoas experientes",
  "marketplace.plugin.superme.description":
    "O SuperMe permite que agentes façam perguntas a perfis de IA que profissionais treinam com os próprios textos e trabalhos, e recebam respostas baseadas na experiência deles. Cada usuário entra com a própria conta SuperMe pelo navegador.",
  "marketplace.plugin.superme.app":
    "Perguntas a perfis de IA de especialistas, através do servidor MCP do SuperMe com login pelo navegador.",
  "marketplace.plugin.superme.prompt.pricingAdvice":
    "Pergunte a pessoas que já tocaram startups B2B como elas definiram os primeiros preços.",
  "marketplace.plugin.superme.prompt.hiring":
    "O que gestores de engenharia experientes dizem sobre contratar o primeiro engenheiro de plataforma?",
  "marketplace.plugin.superme.prompt.fundraise":
    "Encontre pessoas que já levantaram uma rodada seed e resuma os conselhos delas sobre atualizações para investidores.",
  "marketplace.plugin.supermemory.tagline": "Memória entre conversas",
  "marketplace.plugin.supermemory.description":
    "O Supermemory permite que agentes salvem fatos e preferências e se lembrem deles depois, em outras conversas e ferramentas. Cada usuário entra com a própria conta Supermemory pelo navegador.",
  "marketplace.plugin.supermemory.app":
    "Salvar e recordar memórias, através do servidor MCP do Supermemory com login pelo navegador.",
  "marketplace.plugin.supermemory.prompt.recall":
    "O que você lembra sobre as minhas preferências para revisões de código?",
  "marketplace.plugin.supermemory.prompt.save":
    "Lembre-se de que o banco de dados de staging vai para a nova região na semana que vem.",
  "marketplace.plugin.supermemory.prompt.project": "O que decidimos sobre o projeto de onboarding no mês passado?",
  "marketplace.plugin.svelte.tagline": "Docs do Svelte e do SvelteKit",
  "marketplace.plugin.svelte.description":
    "O Svelte dá aos agentes a documentação atual do Svelte 5 e do SvelteKit, verifica problemas em componentes Svelte e cria links do Playground. Não precisa de conta nem de chave.",
  "marketplace.plugin.svelte.app":
    "Documentação do Svelte, verificação de componentes e links do Playground, através do servidor MCP do Svelte sem login.",
  "marketplace.plugin.svelte.prompt.runes": "Como migro este componente de stores para runes?",
  "marketplace.plugin.svelte.prompt.autofix":
    "Verifique este componente Svelte em busca de problemas e sugira correções.",
  "marketplace.plugin.svelte.prompt.load": "Como carrego dados no servidor em uma página do SvelteKit?",
  "marketplace.plugin.syncro.tagline": "Tickets e ativos de MSP",
  "marketplace.plugin.syncro.description":
    "O Syncro permite que agentes leiam e atualizem tickets, clientes, ativos e faturas na conta Syncro PSA e RMM. Cada usuário entra com a própria conta Syncro pelo navegador.",
  "marketplace.plugin.syncro.app":
    "Acesso a tickets, clientes, ativos e faturas, através do servidor MCP do Syncro com login pelo navegador.",
  "marketplace.plugin.syncro.prompt.openTickets": "Quais tickets em aberto estão sem atualização há três dias?",
  "marketplace.plugin.syncro.prompt.customerAssets":
    "Liste os ativos do cliente Acme Dental e o último check-in de cada um.",
  "marketplace.plugin.syncro.prompt.ticketNote":
    "Rascunhe uma nota no ticket da impressora resumindo os passos feitos até agora.",
  "marketplace.plugin.tableau.tagline": "Análises do Tableau Cloud",
  "marketplace.plugin.tableau.description":
    "O Tableau permite que agentes encontrem fontes de dados publicadas, as consultem e leiam pastas de trabalho, visualizações e métricas Pulse no Tableau Cloud com as permissões do usuário conectado. Cada usuário entra com o próprio site do Tableau Cloud pelo navegador.",
  "marketplace.plugin.tableau.app":
    "Consultas a fontes de dados, busca de pastas de trabalho e visualizações, e métricas Pulse, através do servidor MCP do Tableau com login pelo navegador.",
  "marketplace.plugin.tableau.prompt.salesRegion":
    "Qual região teve as maiores vendas no último trimestre na fonte de dados Superstore?",
  "marketplace.plugin.tableau.prompt.findDashboard":
    "Encontre os dashboards sobre churn de clientes e me diga quem é o responsável por eles.",
  "marketplace.plugin.tableau.prompt.metricTrend": "Como a métrica de usuários ativos semanais mudou no último mês?",
  "marketplace.plugin.tavily.tagline": "Busca na web para agentes",
  "marketplace.plugin.tavily.description":
    "O Tavily permite que agentes pesquisem na web, extraiam o conteúdo de páginas e rastreiem ou mapeiem um site. Cada usuário entra com a própria conta Tavily pelo navegador, e as buscas usam os créditos dessa conta.",
  "marketplace.plugin.tavily.app":
    "Busca na web, extração de páginas e rastreamento de sites, através do servidor MCP do Tavily com login pelo navegador.",
  "marketplace.plugin.tavily.prompt.news":
    "Pesquise as notícias desta semana sobre a regulamentação de IA na UE e resuma com as fontes.",
  "marketplace.plugin.tavily.prompt.extract": "Extraia a tabela de preços da página de preços do fornecedor.",
  "marketplace.plugin.tavily.prompt.siteMap": "Mapeie o site de documentação e liste as páginas sobre autenticação.",
  "marketplace.plugin.tessie.tagline": "Dados de veículos Tesla",
  "marketplace.plugin.tessie.description":
    "O Tessie permite que agentes leiam o estado dos veículos Tesla do usuário, como bateria, carregamento, localização e histórico de viagens, e enviem comandos ao veículo que a conta permite. Cada usuário conecta com um token de acesso da própria conta Tessie. O token pode controlar os veículos, então entregue-o apenas a agentes em que você confia.",
  "marketplace.plugin.tessie.app":
    "Estado do veículo, histórico de viagens e comandos ao veículo, através do servidor MCP do Tessie com um token de acesso.",
  "marketplace.plugin.tessie.prompt.battery": "Qual é o nível de bateria e a autonomia do meu carro agora?",
  "marketplace.plugin.tessie.prompt.drives": "Resuma minhas viagens da semana passada, com distância e energia usada.",
  "marketplace.plugin.tessie.prompt.charging": "Quanto carreguei em casa neste mês?",
  "marketplace.plugin.tinyfish.tagline": "Busca e navegação na web",
  "marketplace.plugin.tinyfish.description":
    "O TinyFish permite que agentes pesquisem na web, busquem páginas e executem agentes de navegador que navegam em sites e extraem dados. Cada usuário entra com a própria conta TinyFish pelo navegador, e as execuções de navegador e de agentes usam os créditos dessa conta.",
  "marketplace.plugin.tinyfish.app":
    "Busca na web, busca de páginas e agentes de navegador, através do servidor MCP do TinyFish com login pelo navegador.",
  "marketplace.plugin.tinyfish.prompt.comparePrices":
    "Compare os preços anunciados deste modelo de notebook em três sites de varejo.",
  "marketplace.plugin.tinyfish.prompt.extractList":
    "Colete os nomes e as datas dos próximos eventos deste site de conferência.",
  "marketplace.plugin.tinyfish.prompt.search":
    "Pesquise avaliações recentes de mesas para trabalhar em pé e resuma-as.",
  "marketplace.plugin.tradingview.tagline": "Dados de mercado e análises",
  "marketplace.plugin.tradingview.description":
    "O TradingView permite que agentes leiam dados de mercado e análises de símbolos, como preços e indicadores técnicos, com a conta TradingView conectada. Ele não faz negociações.",
  "marketplace.plugin.tradingview.app":
    "Dados de mercado e análise técnica, através do servidor MCP do TradingView com login pelo navegador.",
  "marketplace.plugin.tradingview.prompt.symbolOverview":
    "Me dê uma visão geral do comportamento do preço da AAPL no último mês.",
  "marketplace.plugin.tradingview.prompt.indicators":
    "O que o RSI e as médias móveis mostram para BTCUSD no gráfico diário?",
  "marketplace.plugin.tradingview.prompt.compare": "Compare o desempenho no ano do S&P 500 e do Nasdaq 100.",
  "marketplace.plugin.transcriptapi.tagline": "Transcrições do YouTube",
  "marketplace.plugin.transcriptapi.description":
    "O TranscriptAPI permite que agentes obtenham as transcrições de vídeos do YouTube e pesquisem vídeos e canais do YouTube. Cada usuário entra com a própria conta TranscriptAPI pelo navegador, e as requisições usam os créditos dessa conta.",
  "marketplace.plugin.transcriptapi.app":
    "Transcrições do YouTube e busca de vídeos, através do servidor MCP do TranscriptAPI com login pelo navegador.",
  "marketplace.plugin.transcriptapi.prompt.summarizeVideo":
    "Pegue a transcrição deste vídeo do YouTube e resuma os pontos principais.",
  "marketplace.plugin.transcriptapi.prompt.quotes":
    "Encontre o que o palestrante diz sobre preços nesta palestra, com marcações de tempo.",
  "marketplace.plugin.transcriptapi.prompt.channelVideos":
    "Liste os vídeos mais recentes deste canal e os assuntos deles.",
  "marketplace.plugin.truthifi.tagline": "Insights de contas de investimento",
  "marketplace.plugin.truthifi.description":
    "O Truthifi permite que agentes leiam as contas de investimento vinculadas do usuário, as posições, as taxas e o desempenho. O acesso é somente leitura, e cada usuário entra com a própria conta Truthifi pelo navegador.",
  "marketplace.plugin.truthifi.app":
    "Dados somente leitura de contas de investimento, através do servidor MCP do Truthifi com login pelo navegador.",
  "marketplace.plugin.truthifi.prompt.allocation": "Qual é a minha alocação de ativos atual em todas as contas?",
  "marketplace.plugin.truthifi.prompt.fees": "Quais dos meus fundos têm as maiores taxas?",
  "marketplace.plugin.truthifi.prompt.performance":
    "Como minha carteira foi neste ano em comparação com o ano passado?",
  "marketplace.plugin.turso.tagline": "Bancos de dados do Turso Cloud",
  "marketplace.plugin.turso.description":
    "O Turso permite que agentes listem e gerenciem bancos de dados em uma conta Turso Cloud e executem SQL neles. Cada usuário entra com a própria conta Turso pelo navegador.",
  "marketplace.plugin.turso.app":
    "Gestão de bancos de dados e consultas SQL, através do servidor MCP do Turso com login pelo navegador.",
  "marketplace.plugin.turso.prompt.listDbs": "Liste meus bancos de dados do Turso e as regiões em que eles rodam.",
  "marketplace.plugin.turso.prompt.schema": "Mostre o esquema das tabelas do banco de dados app.",
  "marketplace.plugin.turso.prompt.query": "Quantos usuários se cadastraram nos últimos sete dias, na tabela users?",
  "marketplace.plugin.twilioDocs.tagline": "Documentação da API da Twilio",
  "marketplace.plugin.twilioDocs.description":
    "O Twilio Docs permite que agentes pesquisem a documentação da Twilio e leiam os esquemas completos de parâmetros das operações da API da Twilio, como Messaging, Voice e Verify. Não precisa de conta nem de chave.",
  "marketplace.plugin.twilioDocs.app":
    "Consulta à documentação e aos esquemas da API da Twilio, através do servidor MCP da Twilio sem login.",
  "marketplace.plugin.twilioDocs.prompt.sendSms":
    "Quais parâmetros a API da Twilio precisa para enviar um SMS com um callback de status?",
  "marketplace.plugin.twilioDocs.prompt.verify":
    "Como inicio e verifico uma verificação de telefone com o Twilio Verify?",
  "marketplace.plugin.twilioDocs.prompt.a2p": "O que preciso para me registrar para mensagens A2P 10DLC nos EUA?",
  "marketplace.plugin.typeform.tagline": "Formulários e respostas",
  "marketplace.plugin.typeform.description":
    "O Typeform permite que agentes criem e editem formulários, e leiam e analisem as respostas dos formulários na conta conectada. Cada usuário entra com a própria conta Typeform pelo navegador.",
  "marketplace.plugin.typeform.app":
    "Criação de formulários e análise de respostas, através do servidor MCP do Typeform com login pelo navegador.",
  "marketplace.plugin.typeform.prompt.summarizeResponses":
    "Resuma as respostas do formulário de feedback de clientes deste mês.",
  "marketplace.plugin.typeform.prompt.draftForm": "Rascunhe um formulário de inscrição em evento com cinco perguntas.",
  "marketplace.plugin.typeform.prompt.lowScores": "Quais respondentes deram nota abaixo de 6, e o que eles disseram?",
  "marketplace.plugin.typefully.tagline": "Rascunhos de posts sociais",
  "marketplace.plugin.typefully.description":
    "O Typefully permite que agentes escrevam e editem rascunhos, gerenciem a fila de publicação e agendem posts nas contas sociais do usuário conectado. Cada usuário entra com a própria conta Typefully pelo navegador.",
  "marketplace.plugin.typefully.app":
    "Redação de rascunhos, gestão da fila e agendamento, através do servidor MCP do Typefully com login pelo navegador.",
  "marketplace.plugin.typefully.prompt.threadDraft":
    "Rascunhe uma thread sobre o que lançamos esta semana a partir destas notas de versão.",
  "marketplace.plugin.typefully.prompt.queue": "Quais posts estão na minha fila para os próximos sete dias?",
  "marketplace.plugin.typefully.prompt.rewrite":
    "Reescreva meu rascunho mais recente para ficar mais curto e mais claro.",
  "marketplace.plugin.ubersuggest.tagline": "Pesquisa de palavras-chave para SEO",
  "marketplace.plugin.ubersuggest.description":
    "O Ubersuggest permite que agentes leiam ideias de palavras-chave, volume de busca, tráfego de domínios, backlinks e dados de auditoria de site. O acesso é somente leitura, e cada usuário entra com a própria conta Ubersuggest pelo navegador.",
  "marketplace.plugin.ubersuggest.app":
    "Dados de palavras-chave, tráfego, backlinks e auditoria de site, através do servidor MCP da NP Digital com login pelo navegador.",
  "marketplace.plugin.ubersuggest.prompt.keywords":
    "Encontre ideias de palavras-chave para software de gerenciamento de projetos com o volume de busca delas.",
  "marketplace.plugin.ubersuggest.prompt.competitor":
    "Quais são as páginas principais do domínio de um concorrente por tráfego estimado?",
  "marketplace.plugin.ubersuggest.prompt.backlinks":
    "Resuma os backlinks do meu site e os domínios de referência mais fortes.",
  "marketplace.plugin.upwork.tagline": "Trabalhos freelance e talentos",
  "marketplace.plugin.upwork.description":
    "O Upwork permite que agentes pesquisem trabalhos e freelancers, rascunhem anúncios de vagas e revisem propostas e contratos na conta Upwork conectada. Cada usuário entra com a própria conta Upwork pelo navegador.",
  "marketplace.plugin.upwork.app":
    "Busca de trabalhos e talentos, rascunhos de anúncios de vagas e revisão de propostas, através do servidor MCP do Upwork com login pelo navegador.",
  "marketplace.plugin.upwork.prompt.findTalent":
    "Encontre desenvolvedores React freelancers com boas avaliações e valor abaixo de US$ 80 por hora.",
  "marketplace.plugin.upwork.prompt.draftJob":
    "Rascunhe um anúncio de vaga para um projeto de design de logo de duas semanas.",
  "marketplace.plugin.upwork.prompt.proposals":
    "Resuma as propostas do meu trabalho de entrada de dados e classifique-as.",
  "marketplace.plugin.videogen.tagline": "Criação de vídeo com IA",
  "marketplace.plugin.videogen.description":
    "O VideoGen permite que agentes criem vídeos, imagens, narrações e músicas a partir de um roteiro ou de um prompt na conta VideoGen conectada. Cada usuário entra com a própria conta VideoGen pelo navegador.",
  "marketplace.plugin.videogen.app":
    "Geração de vídeo, imagem e narração, através do servidor MCP do VideoGen com login pelo navegador.",
  "marketplace.plugin.videogen.prompt.explainer":
    "Faça um vídeo explicativo de 60 segundos a partir desta descrição de produto.",
  "marketplace.plugin.videogen.prompt.voiceover": "Crie uma narração para este roteiro com uma voz calma e clara.",
  "marketplace.plugin.videogen.prompt.socialClip":
    "Transforme este post de blog em um vídeo vertical curto para redes sociais.",
  "marketplace.plugin.vidiq.tagline": "Pesquisa e análises do YouTube",
  "marketplace.plugin.vidiq.description":
    "O vidIQ permite que agentes leiam estatísticas de canais e vídeos do YouTube, dados de palavras-chave e tendências. O acesso é somente leitura, e cada usuário entra com a própria conta vidIQ pelo navegador.",
  "marketplace.plugin.vidiq.app":
    "Análises de canais do YouTube e pesquisa de palavras-chave, através do servidor MCP do vidIQ com login pelo navegador.",
  "marketplace.plugin.vidiq.prompt.topVideos": "Quais dos meus vídeos tiveram mais visualizações nos últimos 90 dias?",
  "marketplace.plugin.vidiq.prompt.keywords":
    "Encontre ideias de palavras-chave para um vídeo sobre espresso em casa, com a concorrência de cada uma.",
  "marketplace.plugin.vidiq.prompt.competitors": "Compare o crescimento do meu canal com o de dois canais parecidos.",
  "marketplace.plugin.webflow.tagline": "Sites e conteúdo de CMS",
  "marketplace.plugin.webflow.description":
    "O Webflow permite que agentes leiam e atualizem sites, páginas e coleções de CMS nos espaços de trabalho Webflow que o usuário conectado autoriza. Cada usuário entra com a própria conta Webflow pelo navegador.",
  "marketplace.plugin.webflow.app":
    "Gestão de sites, páginas e CMS, através do servidor MCP do Webflow com login pelo navegador.",
  "marketplace.plugin.webflow.prompt.cmsItems":
    "Liste os itens em rascunho da coleção do blog e quando foram editados pela última vez.",
  "marketplace.plugin.webflow.prompt.seoCheck": "Quais páginas do meu site estão sem meta description?",
  "marketplace.plugin.webflow.prompt.draftPost": "Crie um rascunho de post de blog no CMS a partir destas notas.",
  "marketplace.plugin.wellnessproject.tagline": "Dados de fitness e saúde",
  "marketplace.plugin.wellnessproject.description":
    "O Wellness Project permite que agentes leiam e registrem treinos, nutrição, sono, medidas corporais e dados de dispositivos vestíveis na conta conectada. Cada usuário entra com a própria conta Wellness Project pelo navegador.",
  "marketplace.plugin.wellnessproject.app":
    "Dados de treinos, nutrição, sono e dispositivos vestíveis, através do servidor MCP do Wellness Project com login pelo navegador.",
  "marketplace.plugin.wellnessproject.prompt.trainingWeek":
    "Resuma meu volume de treino desta semana em comparação com a semana passada.",
  "marketplace.plugin.wellnessproject.prompt.sleepTrend": "Como meu sono mudou no último mês?",
  "marketplace.plugin.wellnessproject.prompt.logWorkout":
    "Registre o treino de hoje: 5 séries de 5 agachamentos com 100 kg.",
  "marketplace.plugin.whop.tagline": "Produtos digitais e assinaturas",
  "marketplace.plugin.whop.description":
    "O Whop permite que agentes leiam e alterem dados ao vivo na conta Whop conectada, como produtos, assinaturas e pagamentos, e pesquisem a documentação para desenvolvedores do Whop. Cada usuário entra com a própria conta Whop pelo navegador.",
  "marketplace.plugin.whop.app":
    "Dados ao vivo do Whop e busca na documentação, através do servidor MCP do Whop com login pelo navegador.",
  "marketplace.plugin.whop.prompt.members": "Quantas assinaturas ativas cada um dos meus produtos tem?",
  "marketplace.plugin.whop.prompt.revenue": "Resuma os pagamentos dos últimos 30 dias por produto.",
  "marketplace.plugin.whop.prompt.apiDocs": "Como verifico um webhook do Whop no meu app? Consulte a documentação.",
  "marketplace.plugin.windsor.tagline": "Dados de marketing de várias fontes",
  "marketplace.plugin.windsor.description":
    "O Windsor.ai permite que agentes consultem dados de marketing e análises das fontes conectadas à conta Windsor.ai do usuário, como Google Ads, Meta Ads, GA4 e HubSpot. Cada usuário entra com a própria conta Windsor.ai pelo navegador.",
  "marketplace.plugin.windsor.app":
    "Consultas a dados de marketing e análises, através do servidor MCP do Windsor.ai com login pelo navegador.",
  "marketplace.plugin.windsor.prompt.adSpend":
    "Compare o gasto com anúncios e as conversões entre o Google Ads e o Meta Ads no mês passado.",
  "marketplace.plugin.windsor.prompt.campaigns": "Quais campanhas tiveram o maior custo por aquisição neste trimestre?",
  "marketplace.plugin.windsor.prompt.traffic": "Resuma as sessões do GA4 por canal nos últimos 30 dias.",
  "marketplace.plugin.withings.tagline": "Medições de saúde",
  "marketplace.plugin.withings.description":
    "O Withings permite que agentes leiam os dados de peso, composição corporal, pressão arterial, sono e atividade do usuário, e registrem medições depois que o usuário aprova. Exige uma assinatura Withings+ ativa, e cada usuário entra com a própria conta Withings pelo navegador.",
  "marketplace.plugin.withings.app":
    "Dados de peso, pressão arterial, sono e atividade, através do servidor MCP do Withings com login pelo navegador.",
  "marketplace.plugin.withings.prompt.weightTrend": "Como meu peso mudou nos últimos três meses?",
  "marketplace.plugin.withings.prompt.bloodPressure":
    "Resuma minhas medições de pressão arterial do último mês para o meu médico.",
  "marketplace.plugin.withings.prompt.sleepSteps": "Eu dormi melhor nos dias em que caminhei mais de 8.000 passos?",
  "marketplace.plugin.wix.tagline": "Sites Wix e documentação para desenvolvedores",
  "marketplace.plugin.wix.description":
    "O Wix permite que agentes pesquisem a documentação para desenvolvedores do Wix, listem os sites da conta conectada e chamem APIs do Wix em um site selecionado. Cada usuário entra com a própria conta Wix pelo navegador.",
  "marketplace.plugin.wix.app":
    "Busca na documentação do Wix, consulta de sites e chamadas de API do site, através do servidor MCP do Wix com login pelo navegador.",
  "marketplace.plugin.wix.prompt.listSites":
    "Liste os sites da minha conta do Wix e quando cada um foi publicado pela última vez.",
  "marketplace.plugin.wix.prompt.apiDocs":
    "Como consulto os produtos da loja com a API REST do Wix? Mostre um exemplo de requisição.",
  "marketplace.plugin.wix.prompt.bookings": "Quais serviços do Bookings meu site oferece, e quanto cada um custa?",
  "marketplace.plugin.wordpress.tagline": "Sites e posts do WordPress.com",
  "marketplace.plugin.wordpress.description":
    "O WordPress.com permite que agentes leiam posts, páginas, comentários e configurações do site, e rascunhem conteúdo nos sites da conta conectada. Cada usuário entra com a própria conta WordPress.com pelo navegador e escolhe acesso total ou somente leitura.",
  "marketplace.plugin.wordpress.app":
    "Acesso a sites, posts e comentários, através do servidor MCP do WordPress.com com login pelo navegador.",
  "marketplace.plugin.wordpress.prompt.recentPosts":
    "Liste meus dez posts mais recentes e o status de publicação de cada um.",
  "marketplace.plugin.wordpress.prompt.comments": "Quais comentários do meu site estão aguardando moderação?",
  "marketplace.plugin.wordpress.prompt.draftPost":
    "Rascunhe um post sobre nosso horário de funcionamento na primavera, mas não o publique.",
  "marketplace.plugin.workable.tagline": "Funil de contratação e RH",
  "marketplace.plugin.workable.description":
    "O Workable permite que agentes consultem vagas, candidatos e etapas do funil, e leiam registros de funcionários e de folgas na conta conectada. As permissões do usuário conectado no Workable limitam o que o agente pode ver e fazer.",
  "marketplace.plugin.workable.app":
    "Acesso a vagas, candidatos e registros de RH, através do servidor MCP do Workable com login pelo navegador.",
  "marketplace.plugin.workable.prompt.openJobs": "Liste nossas vagas abertas e quantos candidatos há em cada etapa.",
  "marketplace.plugin.workable.prompt.candidateSummary":
    "Resuma os candidatos na etapa de entrevista para a vaga de engenheiro de backend.",
  "marketplace.plugin.workable.prompt.timeOff": "Quem da equipe estará de folga na próxima semana?",
  "marketplace.plugin.workos.tagline": "Administração de autenticação e SSO",
  "marketplace.plugin.workos.description":
    "O WorkOS permite que agentes gerenciem organizações, usuários, conexões SSO e diretórios, e revisem a atividade recente de login no espaço de trabalho WorkOS conectado. O agente age com o próprio papel do usuário no dashboard e usa o ambiente de sandbox por padrão.",
  "marketplace.plugin.workos.app":
    "Gestão de organizações, usuários, SSO e diretórios, através do servidor MCP do WorkOS com login pelo navegador.",
  "marketplace.plugin.workos.prompt.draftSso": "Quais conexões SSO ainda estão em rascunho, e de quais organizações?",
  "marketplace.plugin.workos.prompt.directorySync": "Quais diretórios não sincronizaram na última semana?",
  "marketplace.plugin.workos.prompt.signInActivity": "Mostre as tentativas suspeitas de login das últimas 24 horas.",
  "marketplace.plugin.wpvibe.tagline": "Gestão de WordPress auto-hospedado",
  "marketplace.plugin.wpvibe.description":
    "O WPVibe permite que agentes leiam e editem posts, mídia, campos de SEO, dados do WooCommerce e arquivos de tema em um site WordPress auto-hospedado que roda o plugin WPVibe. Cada usuário entra com a conta WPVibe pelo navegador e autoriza o próprio site.",
  "marketplace.plugin.wpvibe.app":
    "Acesso a conteúdo, mídia e loja do WordPress, através do servidor MCP do WPVibe com login pelo navegador.",
  "marketplace.plugin.wpvibe.prompt.seoAudit": "Quais posts publicados estão sem meta description?",
  "marketplace.plugin.wpvibe.prompt.draftPage":
    "Rascunhe uma página Sobre a partir destas notas e salve como rascunho.",
  "marketplace.plugin.wpvibe.prompt.lowStock": "Liste os produtos do WooCommerce com menos de cinco itens em estoque.",
  "marketplace.plugin.ynab.tagline": "Revisão de orçamento e gastos",
  "marketplace.plugin.ynab.description":
    "O YNAB permite que agentes leiam os orçamentos, categorias, contas e transações da conta conectada, para responder a perguntas sobre gastos e planos. Cada usuário entra com a própria conta YNAB pelo navegador.",
  "marketplace.plugin.ynab.app":
    "Consulta de orçamentos, categorias e transações, através do servidor MCP do YNAB com login pelo navegador.",
  "marketplace.plugin.ynab.prompt.overspent": "Quais categorias estouraram o orçamento neste mês?",
  "marketplace.plugin.ynab.prompt.dining": "Quanto gastei comendo fora em cada um dos últimos três meses?",
  "marketplace.plugin.ynab.prompt.uncategorized":
    "Liste as transações das últimas duas semanas que estão sem categoria.",
  "marketplace.plugin.you.tagline": "Busca e pesquisa na web",
  "marketplace.plugin.you.description":
    "O You.com permite que agentes pesquisem na web, leiam o conteúdo de páginas e façam pesquisas em várias etapas com fontes citadas. Cada usuário entra com a própria conta You.com pelo navegador.",
  "marketplace.plugin.you.app":
    "Busca na web, conteúdo de páginas e pesquisa, através do servidor MCP do You.com com login pelo navegador.",
  "marketplace.plugin.you.prompt.news": "O que mudou na regulamentação de IA na UE neste mês? Cite as fontes.",
  "marketplace.plugin.you.prompt.compare":
    "Compare os preços atuais dos três maiores provedores de Postgres gerenciado.",
  "marketplace.plugin.you.prompt.readPage": "Leia este artigo e resuma as principais afirmações dele.",
  "marketplace.plugin.zapier.tagline": "Ações entre apps conectados",
  "marketplace.plugin.zapier.description":
    "O Zapier permite que agentes executem ações nos apps que o usuário conectado conectou no Zapier, como encontrar uma linha de planilha ou rascunhar um e-mail. Cada usuário entra com a própria conta Zapier pelo navegador e escolhe as ações que o agente pode usar.",
  "marketplace.plugin.zapier.app":
    "Ações em apps conectados, através do servidor MCP do Zapier com login pelo navegador.",
  "marketplace.plugin.zapier.prompt.listActions": "Quais ações do Zapier você pode usar para mim agora?",
  "marketplace.plugin.zapier.prompt.findRow": "Encontre a linha do pedido 1042 na minha planilha de pedidos.",
  "marketplace.plugin.zapier.prompt.draftEmail":
    "Rascunhe uma resposta no Gmail à última mensagem da equipe de design, mas não a envie.",
  "marketplace.plugin.zoominfo.tagline": "Dados de empresas e contatos B2B",
  "marketplace.plugin.zoominfo.description":
    "O ZoomInfo permite que agentes consultem empresas e contatos, enriqueçam registros de contas e encontrem sinais de compra nos dados do ZoomInfo. Cada usuário entra com a própria conta ZoomInfo pelo navegador, e o plano e os direitos da conta limitam os dados.",
  "marketplace.plugin.zoominfo.app":
    "Busca e enriquecimento de empresas e contatos, através do servidor MCP do ZoomInfo com login pelo navegador.",
  "marketplace.plugin.zoominfo.prompt.companyProfile":
    "Me dê um perfil da Acme Robotics: porte, setor e investimento recente.",
  "marketplace.plugin.zoominfo.prompt.findContacts":
    "Encontre os diretores de TI de empresas de logística na Polônia com mais de 500 funcionários.",
  "marketplace.plugin.zoominfo.prompt.intent":
    "Quais contas da minha lista mostram intenção de compra por ferramentas de data warehouse?",
  "marketplace.plugin.figma.auth.desktopApp": "App do Figma para desktop",
  "marketplace.plugin.render.hint.apiKey": "Render Account settings → API keys",
  "marketplace.plugin.posthog.hint.apiKey": "PostHog Project settings → Personal API keys",
  "marketplace.plugin.openpanel.hint.mcpToken":
    "OpenPanel Settings → API Clients: crie um cliente de leitura ou root e copie o token MCP dele.",
  "marketplace.plugin.airtable.hint.apiKey": "Airtable account page → API",
  "marketplace.plugin.firecrawl.hint.apiKey": "Firecrawl dashboard → API keys",
  "marketplace.plugin.braveSearch.hint.apiKey": "Brave Search API dashboard → API keys",
  "marketplace.plugin.resend.hint.apiKey": "Resend dashboard → API keys",
  "marketplace.plugin.postiz.hint.apiKey": "Postiz Settings › Developers › Your API key",
  "marketplace.plugin.coinmarketcap.hint.apiKey":
    "No CoinMarketCap, abra API > Dashboard > API Keys e copie sua chave.",
  "marketplace.plugin.hevy.hint.apiKey":
    "Em hevy.com, abra Settings > Developer e crie uma chave de API. Ela exige o Hevy Pro.",
  "marketplace.plugin.highlevel.hint.token":
    "Na sua subconta do HighLevel, abra Settings > Private Integrations e crie um token.",
  "marketplace.plugin.highlevel.hint.locationId":
    "Na sua subconta do HighLevel, abra Settings > Business Profile e copie o Location ID.",
  "marketplace.plugin.hubspot.hint.serviceKey":
    "No HubSpot, abra Development > Keys > Service keys, crie uma chave com os escopos de CRM de que você precisa e copie-a. Um token de acesso de app privado também funciona.",
  "marketplace.plugin.tessie.hint.accessToken": "No Tessie, abra Settings > Developer e crie um token de acesso.",
  "marketplace.auth.apiKey": "Chave de API",
  "marketplace.auth.personalApiKey": "Chave de API pessoal",
  "marketplace.auth.createKey": "Criar uma chave",
  "marketplace.auth.mcpToken": "Token MCP",
  "marketplace.auth.getToken": "Obter um token",
  "marketplace.auth.privateIntegrationToken": "Token Private Integration",
  "marketplace.auth.createToken": "Criar um token",
  "marketplace.auth.locationId": "ID da localização",
  "marketplace.auth.serviceKey": "Chave de serviço",
  "marketplace.auth.accessToken": "Token de acesso",
  "marketplace.skill.doc": "SKILL.md",
  "marketplace.try.in": "Testar em {name}",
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
  "marketplace.notice.agentAdded": "{name} adicionado.",
  "marketplace.notice.agentUpdated": "{name} atualizado.",
  "marketplace.notice.appConnected": "{name} conectado.",
  "marketplace.notice.appDisconnected": "{name} desconectado.",
  "marketplace.notice.serverRemoved": "{name} removido.",
  "marketplace.notice.skillInstalled": {
    one: "{name} instalada em {count} agente.",
    other: "{name} instalada em {count} agentes.",
  },
  "marketplace.notice.skillRemoved": {
    one: "{name} removida de {count} agente.",
    other: "{name} removida de {count} agentes.",
  },
  "marketplace.error.skillPartial": "{name} não mudou nestes agentes: {agents}. {reason}",
  "marketplace.error.openLink": "Não foi possível abrir o link.",
  "marketplace.error.copyLink": "Não foi possível copiar o link.",
  "marketplace.error.connectNoServer": "Selecione um servidor local para conectar este app.",
  "marketplace.error.installNoServer": "Selecione um servidor local para instalar um plugin.",
  "marketplace.error.installNoAgent": "Escolha um agente para instalar as habilidades deste plugin.",
  "marketplace.error.installLocalOnHost":
    "Instale {name} no computador que executa estes agentes: o app executa seu servidor nesse computador.",
  "marketplace.error.installOnHost":
    "Instale {name} no computador que executa estes agentes: o app precisa de login pelo navegador.",
  "marketplace.error.appInvalid": "Não é possível adicionar {name}: {reason}",
  "marketplace.error.appNotConnected": "Não foi possível conectar {name}: {reason}",
  "marketplace.error.uninstallNoServer": "Selecione um servidor local para desinstalar um plugin.",
  "marketplace.error.uninstallPartial": "Não foi possível remover todas as partes de {name}. {failures}",
  "marketplace.error.actionFailed": "Não foi possível concluir a ação na loja. Tente novamente.",
  "marketplace.thisAgent": "este agente",
} as const satisfies PartialTranslation<typeof source>;
