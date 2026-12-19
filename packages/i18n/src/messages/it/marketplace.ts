import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/marketplace";

export const messages = {
  "marketplace.category.coding": "Sviluppo software",
  "marketplace.category.design": "Design",
  "marketplace.category.dataAnalytics": "Dati e analytics",
  "marketplace.category.documents": "Documenti",
  "marketplace.category.productivity": "Produttività",
  "marketplace.category.research": "Ricerche",
  "marketplace.category.automation": "Automazioni",
  "marketplace.category.other": "Varie",
  "marketplace.loadFailed": "Impossibile caricare il marketplace.",
  "marketplace.loading.skills": "Caricamento skill",
  "marketplace.loading.agents": "Caricamento agenti",
  "marketplace.noMatch.skills": "Nessuna skill trovata per questa ricerca.",
  "marketplace.noMatch.agents": "Nessun agente trovato per questa ricerca.",
  "marketplace.loadMore": "Carica altri",
  "marketplace.version": "Versione: {version}",
  "marketplace.title": "Marketplace",
  "marketplace.kinds": "Tipi di contenuto del marketplace",
  "marketplace.tab.agents": "Agenti",
  "marketplace.tab.skills": "Skill",
  "marketplace.tab.dashboards": "Dashboard",
  "marketplace.tab.themes": "Temi",
  "marketplace.description.dashboards": "Aggiungi una pagina alla dashboard di un agente.",
  "marketplace.description.themes": "Cambia i colori di OpenBot.",
  "marketplace.noMatch.dashboards": "Nessuna dashboard corrisponde alla ricerca.",
  "marketplace.noMatch.themes": "Nessun tema corrisponde alla ricerca.",
  "marketplace.noMatch.showDashboards": {
    one: "Vedi {count} dashboard",
    many: "Vedi {count} di dashboard",
    other: "Vedi {count} dashboard",
  },
  "marketplace.noMatch.showThemes": {
    one: "Vedi {count} tema",
    many: "Vedi {count} di temi",
    other: "Vedi {count} temi",
  },
  "marketplace.empty.dashboards": "Non ci sono ancora dashboard nel Marketplace.",
  "marketplace.empty.themes": "Non ci sono ancora temi nel Marketplace.",
  "marketplace.community.title": "Community",
  "marketplace.community.missing": "Questa scheda non è più disponibile.",
  "marketplace.community.use": "Usa",
  "marketplace.community.useNamed": "Usa {name}",
  "marketplace.community.inUse": "In uso",
  "marketplace.community.connect": "Connettersi a {name}?",
  "marketplace.community.connectNotice":
    "Gli agenti possono inviare dati a questo server e usarne gli strumenti. Connettiti solo se ritieni affidabile questo indirizzo.",
  "marketplace.community.submissions": "Le tue proposte",
  "marketplace.community.signIn": "Accedi per inviare una proposta da esaminare.",
  "marketplace.community.refresh": "Aggiorna proposte",
  "marketplace.community.submit": "Proponi",
  "marketplace.community.submitTitle": "Proponi al Marketplace",
  "marketplace.community.submitNotice":
    "OpenBot esamina il contenuto e il nome visualizzato e li pubblica dopo l’approvazione. Rimuovi i segreti e i dati privati prima dell’invio.",
  "marketplace.community.submitReview": "Invia per revisione",
  "marketplace.community.edit": "Modifica scheda",
  "marketplace.community.newVersion": "Nuova versione",
  "marketplace.community.submitVersion": "Invia versione",
  "marketplace.community.save": "Salva e invia",
  "marketplace.community.revise": "Apporta modifiche",
  "marketplace.community.type": "Tipo",
  "marketplace.community.app": "App",
  "marketplace.community.name": "Nome",
  "marketplace.community.tagline": "Descrizione breve",
  "marketplace.community.notes": "Modifiche",
  "marketplace.community.endpoint": "URL del server MCP",
  "marketplace.community.urlHint": "Usa un indirizzo HTTPS pubblico senza credenziali, query o frammenti.",
  "marketplace.community.markdown": "Markdown della dashboard",
  "marketplace.community.markdownHint": "Usa testo, statistiche e grafici. Ometti HTML, immagini e link di azione.",
  "marketplace.community.import": "Scegli file",
  "marketplace.community.palette": "Scegli un tema salvato",
  "marketplace.community.themeFile": "Scegli un file del tema (.json)",
  "marketplace.community.versionHint": "Inserisci una versione come 1.0.0.",
  "marketplace.community.review": "Stato della revisione",
  "marketplace.community.submitted": "Inviato",
  "marketplace.community.inReview": "In revisione",
  "marketplace.community.changesRequested": "Modifiche richieste",
  "marketplace.community.listed": "Pubblicato",
  "marketplace.community.live": "La versione {version} resta disponibile finché OpenBot non approva la modifica.",
  "marketplace.community.versions": "Versioni",
  "marketplace.community.preview.agent": "Responsabile dei rilasci",
  "marketplace.community.preview.question": "Le note di rilascio sono pronte. Le invio ora?",
  "marketplace.community.preview.reply": "Sì, inviale al team.",
  "marketplace.community.preview.sent": "Inviate al team.",

  "marketplace.description.apps": "Collega gli strumenti e i servizi con cui lavorano i tuoi agenti.",
  "marketplace.description.agents": "Agenti pronti all’uso, con istruzioni e skill proprie.",
  "marketplace.description.skills":
    "Istruzioni con cui un agente impara a svolgere un compito o a usare uno strumento.",
  "marketplace.plugins.missing": "Questo plugin non figura nel catalogo di OpenBot.",

  "marketplace.agents.loadingDetail": "Caricamento dettagli agente…",
  "marketplace.agents.skills": "Skill",
  "marketplace.agents.routines": "Routine",
  "marketplace.agents.routineInactive": "Inattiva",
  "marketplace.agents.by": "di {name}",
  "marketplace.agents.routineCount": { one: "{count} routine", other: "{count} routine" },
  "marketplace.agents.yours": "I tuoi agenti",
  "marketplace.agents.all": "Tutti gli agenti",
  "marketplace.agents.missing": "Questo agente non è nel Marketplace.",
  "marketplace.agents.trust.reviewed":
    "Creato da un altro utente di OpenBot. OpenBot lo ha revisionato prima della pubblicazione.",
  "marketplace.agents.trust.reviewedBeforeAdd":
    "Creato da un altro utente di OpenBot. OpenBot lo ha revisionato prima della pubblicazione. Una volta aggiunto, può agire per tuo conto.",
  "marketplace.agents.trust.pending": "Condiviso dal suo creatore prima della revisione di OpenBot.",
  "marketplace.agents.trust.pendingBeforeAdd":
    "Condiviso dal suo creatore prima della revisione di OpenBot. Una volta aggiunto, può agire per tuo conto.",
  "marketplace.agents.source.pending": "Non ancora esaminato",

  "marketplace.skill.loading": "Caricamento skill",
  "marketplace.try.readFailed": "Non è stato possibile leggere le skill di questo agente. Riprova.",
  "marketplace.try.enable": "Attiva questa skill nelle impostazioni dell’agente per provarla.",
  "marketplace.try.repair": "Ripara questa skill nelle impostazioni dell’agente per provarla.",
  "marketplace.try.update": "Per provare questa versione, aggiorna la skill.",
  "marketplace.try.composerUnavailable": "Il campo di scrittura dell’agente non è disponibile.",
  "marketplace.open": "Vai a {name}",
  "marketplace.tab.apps": "App",
  "marketplace.crumbs.label": "Percorso",
  "marketplace.search.label": "Cerca nel marketplace",
  "marketplace.search.placeholder": "Cerca",
  "marketplace.installs": {
    one: "{installs} installazione",
    many: "{installs} di installazioni",
    other: "{installs} installazioni",
  },
  "marketplace.filter.clear": "Cancella i filtri",
  "marketplace.noMatch.apps": "Nessuna app trovata per questa ricerca.",
  "marketplace.noMatch.filters": "Nulla corrisponde ai filtri.",
  "marketplace.noMatch.showAgents": {
    one: "Vedi {count} agente",
    many: "Vedi {count} di agenti",
    other: "Vedi {count} agenti",
  },
  "marketplace.noMatch.showApps": {
    one: "Vedi {count} app",
    many: "Vedi {count} di app",
    other: "Vedi {count} app",
  },
  "marketplace.noMatch.showSkills": {
    one: "Vedi {count} skill",
    many: "Vedi {count} di skill",
    other: "Vedi {count} skill",
  },
  "marketplace.empty.agents": "Nel marketplace non ci sono ancora agenti.",
  "marketplace.empty.apps": "Nel marketplace non ci sono ancora app.",
  "marketplace.empty.skills": "Nel marketplace non ci sono ancora skill.",
  "marketplace.properties.creator": "Creatore",
  "marketplace.properties.category": "Categoria",
  "marketplace.properties.version": "Versione",

  "marketplace.properties.updated": "Ultimo aggiornamento",
  "marketplace.properties.installs": "Installazioni",
  "marketplace.agent.add": "Aggiungi",
  "marketplace.agent.addNamed": "Aggiungi {name}",
  "marketplace.agent.addAgent": "Aggiungi l’agente",
  "marketplace.agent.added": "Aggiunto",

  "marketplace.agent.updateAvailable": "Aggiornabile",
  "marketplace.agent.update": "Aggiorna",
  "marketplace.agent.openChat": "Apri la chat",
  "marketplace.app.connect": "Connetti",
  "marketplace.app.reconnect": "Riconnetti",
  "marketplace.app.connectNamed": "Connetti {name}",
  "marketplace.app.reconnectNamed": "Riconnetti {name}",
  "marketplace.app.connected": "Connesso",
  "marketplace.app.attention": "Da controllare",

  "marketplace.app.partialTitle": "{name} non è completo",
  "marketplace.app.partialDescription": "Alcune delle sue app o skill non sono installate. Riconnetti le installa.",
  "marketplace.app.pausedTitle": "{name} è disattivata",
  "marketplace.app.pausedDescription": "Gli agenti non ricevono gli strumenti di {name}. Riconnetti la attiva.",
  "marketplace.app.notConnected": "Non connessa",
  "marketplace.app.paused": "In pausa",
  "marketplace.app.custom": "Server MCP",
  "marketplace.app.githubTagline": "Repository, issue e pull request",
  "marketplace.app.onePasswordTagline": "Accedi ai siti con i login che condividi",
  "marketplace.app.slackTagline": "Menzioni e messaggi diretti in Slack",
  "marketplace.app.discordTagline": "Menzioni e messaggi diretti in Discord",
  "marketplace.app.telegramTagline": "Gruppi e chat dirette in Telegram",
  "marketplace.app.whatsappTagline": "La tua chat personale e le persone che autorizzi in WhatsApp",
  "marketplace.app.bitwardenTagline": "Accedi ai siti con le credenziali di una cartella condivisa",
  "marketplace.app.protonPassTagline": "Accedi ai siti con le credenziali di una cassaforte condivisa",
  "marketplace.xApp.title": "X",
  "marketplace.xApp.tagline": "Rispondi a un post su X con @openbot_ e un agente fa il lavoro",
  "marketplace.xApp.description":
    "X aggiunge a questo server un agente, chiamato anch’esso X. Su X, rispondi a un post qualsiasi e menziona @openbot_ con ciò che vuoi: riassumerlo, tradurlo, scrivere una bozza di risposta, salvare una nota o impostare un promemoria. L’estensione OpenBot per Chrome legge il post e lo invia all’agente X, e X pubblica la tua risposta come sempre. La risposta ti aspetta nella chat di X in OpenBot. L’agente X non pubblica, non mette Mi piace, non segue nessuno e non invia messaggi su X.",
  "marketplace.xApp.developer": "OpenBot",
  "marketplace.xApp.notSetUp": "Non configurato",
  "marketplace.xApp.setUp": "Configura",
  "marketplace.xApp.howTitle": "Come funziona",
  "marketplace.xApp.howReplyTitle": "Rispondi su X.",
  "marketplace.xApp.howReply":
    "Rispondi a un post qualsiasi e menziona @openbot_ con ciò che vuoi, ad esempio «@openbot_ riassumi questo».",
  "marketplace.xApp.howSendTitle": "L’estensione lo invia.",
  "marketplace.xApp.howSend":
    "OpenBot per Chrome legge il post e i post sopra di esso e li invia all’agente X. X pubblica la tua risposta come sempre.",
  "marketplace.xApp.howWorkTitle": "X fa il lavoro.",
  "marketplace.xApp.howWork": "La risposta ti aspetta nella chat di X in OpenBot. Su X non compare nulla di OpenBot.",
  "marketplace.xApp.agentTitle": "Agente",
  "marketplace.xApp.agentDescription": "X risponde nella propria chat a ogni post che invii da X.",
  "marketplace.xApp.extensionTitle": "In Chrome",
  "marketplace.xApp.extensionDescription": "X funziona solo tramite l’estensione OpenBot per Chrome.",
  "marketplace.xApp.extensionName": "OpenBot per Chrome",
  "marketplace.xApp.extensionNote":
    "Apri il suo pannello laterale e accedi a questo server. Legge un post solo quando rispondi con @openbot_.",
  "marketplace.xApp.getExtension": "Ottieni l’estensione",
  "marketplace.xApp.stepExtension": "Estensione",
  "marketplace.xApp.stepAgent": "Agente",
  "marketplace.xApp.next": "Avanti",
  "marketplace.xApp.extensionStepTitle": "Aggiungi OpenBot a Chrome",
  "marketplace.xApp.extensionStepDescription":
    "L’estensione legge un post su X quando rispondi con @openbot_ e lo invia a questo server.",
  "marketplace.xApp.extensionStepStore": "Apri la pagina di OpenBot nel Chrome Web Store",
  "marketplace.xApp.extensionStepAdd": "Fai clic su «Aggiungi a Chrome»",
  "marketplace.xApp.extensionStepSignIn": "Apri il pannello laterale di OpenBot e accedi a questo server",
  "marketplace.xApp.agentStepTitle": "Aggiungi l’agente X",
  "marketplace.xApp.agentStepDescription": "X riceve i post che invii da X. OpenBot lo aggiunge a questo server.",
  "marketplace.xApp.agentDoesReceive": "Riceve ogni post a cui rispondi su X con @openbot_",
  "marketplace.xApp.agentDoesWork": "Riassume, traduce, scrive bozze di risposta, salva note e imposta promemoria",
  "marketplace.xApp.agentDoesNoPost": "Non pubblica mai su X: la risposta ti aspetta nella sua chat",
  "marketplace.xApp.addAgent": "Aggiungi agente",
  "marketplace.xApp.doneTitle": "X è pronto",
  "marketplace.xApp.doneDescription":
    "Rispondi a un post su X e menziona @openbot_. La risposta ti aspetta nella chat di X.",
  "marketplace.app.onePasswordCategory": "Gestione di login e credenziali",
  "marketplace.app.yourApps": "Le tue app",
  "marketplace.app.off": "Disattivata",
  "marketplace.app.addCustom": "Aggiungi personalizzata",
  "marketplace.app.server": "Server",
  "marketplace.app.command": "Comando",
  "marketplace.app.address": "Indirizzo",
  "marketplace.app.disconnect.title": "Disconnetti {name}",
  "marketplace.app.disconnect.description":
    "Rimuovi {name} e le sue skill da questo computer. Potrai connetterlo di nuovo in seguito.",
  "marketplace.app.disconnect.action": "Disconnetti",
  "marketplace.app.remove.title": "Elimina server",
  "marketplace.app.remove.description":
    "I tuoi agenti non potranno più usare questo server e le sue impostazioni verranno cancellate.",
  "marketplace.app.remove.action": "Elimina",
  "marketplace.app.remove.confirmTitle": "Eliminare {name}?",
  "marketplace.app.remove.keep": "Conserva",
  "marketplace.app.replace.title": "Sostituire {server}?",
  "marketplace.app.replace.description":
    "Hai già un server chiamato {server}, ma non è {name}. Sostituirlo con {name}? Il suo indirizzo e le chiavi salvate verranno eliminati.",
  "marketplace.app.replace.action": "Sostituisci",
  "marketplace.app.connection": "Connessione",
  "marketplace.app.access.use": "Può usare",
  "marketplace.app.access.noAgents": "Nessun agente",
  "marketplace.app.access.agentsOf": "Agenti che possono usare {name}",
  "marketplace.app.access.chooseAgents": "{name}: {summary}. Scegli gli agenti",
  "marketplace.app.access.level": "Accesso di {role} a {name}",
  "marketplace.app.setup.account": "Accedi con il tuo account {name} nel browser.",
  "marketplace.app.setup.key": "Richiede una chiave API del tuo account {name}.",
  "marketplace.app.setup.keySaved": "{field} si trova su {host}.",
  "marketplace.app.account.removeDescription": "OpenBot elimina l'accesso di questo account su {host}.",
  "marketplace.app.setup.desktop": "Funziona nell'app desktop di {name} all'indirizzo {address}.",
  "marketplace.app.setup.desktopConnected": "Connessa a {address}.",
  "marketplace.app.setup.open": "Non servono accesso né chiave.",
  "marketplace.app.blocked.update":
    "{host} usa una versione precedente di OpenBot che non può collegare app. Aggiorna OpenBot su {host} o chiedi al proprietario di aggiornarlo.",
  "marketplace.app.blocked.member":
    "Solo un proprietario o un admin di {host} può collegare app lì. Chiedi a uno di loro di collegare {name} o di aggiornare OpenBot su {host}, così i membri potranno collegare app.",
  "marketplace.app.blocked.mac": "{name} funziona solo su un Mac che esegue OpenBot.",
  "marketplace.app.connectAgain": "Connetti di nuovo",
  "marketplace.app.automation.askOnInstall": "Chiedi accesso a macOS all'installazione",
  "marketplace.app.automation.title": "Accesso alle app Apple",
  "marketplace.app.automation.description":
    "macOS mostra una richiesta per ogni app. Un'app chiusa si apre per un momento, poi si chiude.",
  "marketplace.app.automation.request": "Chiedi accesso",
  "marketplace.app.automation.allowed": "Ora OpenBot può controllare tutte le app Apple.",
  "marketplace.app.automation.refused":
    "macOS non ha dato accesso a {apps}. Consenti OpenBot in Impostazioni di Sistema › Privacy e sicurezza › Automazione.",
  "marketplace.app.automation.failed": "OpenBot non è riuscito a chiedere a macOS per {apps}. Riprova.",
  "marketplace.app.automation.app.calendar": "Calendario",
  "marketplace.app.automation.app.contacts": "Contatti",
  "marketplace.app.automation.app.mail": "Mail",
  "marketplace.app.automation.app.notes": "Note",
  "marketplace.app.automation.app.reminders": "Promemoria",
  "marketplace.app.automation.app.messages": "Messaggi",
  "marketplace.app.automation.app.safari": "Safari",
  "marketplace.app.signInTitle": "Accedi di nuovo a {name}",
  "marketplace.app.signInDescription":
    "{name} ha rifiutato l’accesso salvato. I tuoi agenti non possono usarlo finché non accedi di nuovo.",
  "marketplace.plugin.aave.tagline": "Dati e operazioni su Aave",
  "marketplace.plugin.aave.description":
    "Aave aiuta gli utenti a esplorare i mercati Aave V3 e V4 in tempo reale, controllare le posizioni dei wallet e la governance della DAO, simulare azioni di prestito e preparare transazioni non custodial. Ogni transazione viene restituita non firmata: il plugin legge i mercati e scrive la chiamata, mentre il wallet resta all'utente.",
  "marketplace.plugin.aave.app":
    "Mercati V3 e V4 in tempo reale, posizioni dei wallet, governance della DAO e transazioni preparate, tramite un unico server MCP.",
  "marketplace.plugin.aave.prompt.stablecoinYield":
    "Dove posso ottenere il rendimento più alto sulle stablecoin tra i mercati di Aave in questo momento?",
  "marketplace.plugin.aave.prompt.usdcRates": "Quale paga di più per USDC in questo momento, Aave V3 o V4 su Ethereum?",
  "marketplace.plugin.aave.prompt.healthFactor":
    "Qual è l'health factor di 0x0a42b2f3a0d54157dbd7cc346335a4f1909fc02c, e quanto è lontano dalla liquidazione?",
  "marketplace.plugin.t3Code.tagline": "Avvia e segui i thread di T3 Code",
  "marketplace.plugin.t3Code.description":
    "Gli agenti avviano thread di T3 Code nei tuoi progetti, li attendono e ne leggono i risultati. T3 Code decide cosa può fare OpenBot: Read only, Supervised o Full access.",
  "marketplace.plugin.t3Code.app": "Thread, progetti e modelli di un ambiente T3 Code.",
  "marketplace.plugin.t3Code.prompt.launch":
    "Avvia nel mio progetto un thread di T3 Code che corregga il test che fallisce.",
  "marketplace.plugin.t3Code.prompt.wait":
    "Attendi che i miei thread di T3 Code finiscano e dimmi quali richiedono una risposta.",
  "marketplace.plugin.t3Code.prompt.list": "Quali thread di T3 Code sono in esecuzione ora?",
  "marketplace.t3Code.steps": "Passi",
  "marketplace.t3Code.step.where": "Posizione",
  "marketplace.t3Code.step.signIn": "Accedi",
  "marketplace.t3Code.step.agents": "Agenti",
  "marketplace.t3Code.where.title": "Dove viene eseguito T3 Code?",
  "marketplace.t3Code.where.description": "OpenBot si connette al server MCP di quel T3 Code.",
  "marketplace.t3Code.where.choice": "Dove viene eseguito T3 Code",
  "marketplace.t3Code.where.here": "Questo computer",
  "marketplace.t3Code.where.server": "Server {name}",
  "marketplace.t3Code.where.found": "Trovato",
  "marketplace.t3Code.where.looking": "Ricerca",
  "marketplace.t3Code.where.notRunning": "Non attivo",
  "marketplace.t3Code.where.foundHint": "{address} · versione {version}",
  "marketplace.t3Code.where.notRunningHint": "Apri T3 Code su questo computer per usarlo qui.",
  "marketplace.t3Code.where.notRunningServerHint": "Avvia T3 Code su {name} per usarlo lì.",
  "marketplace.t3Code.where.other": "Altro computer",
  "marketplace.t3Code.where.otherHint": "Usa il suo URL MCP da T3 Code › Settings › Sharing & access.",
  "marketplace.t3Code.where.address": "URL MCP",
  "marketplace.t3Code.where.invalid": "Incolla l'URL MCP mostrato da T3 Code.",
  "marketplace.t3Code.where.notSecure":
    "L'accesso richiede un indirizzo https. Attiva T3 Connect in T3 Code e usa il suo URL MCP.",
  "marketplace.t3Code.agents.title": "Scegli gli agenti che usano T3 Code",
  "marketplace.t3Code.agents.description":
    "Solo questi agenti ricevono gli strumenti di T3 Code. Puoi cambiarlo più tardi in questa pagina.",
  "marketplace.t3Code.agents.label": "Agenti che possono usare T3 Code",
  "marketplace.plugin.canva.tagline": "Progetti grafici, risorse ed esportazioni",
  "marketplace.plugin.canva.description":
    "Canva permette agli utenti di creare e modificare design a parole, cercare nella propria libreria di design, caricare e organizzare risorse, esportare nel formato che serve a un canale e lasciare commenti dove si lavora. Ogni utente accede al proprio account Canva, e l'agente può fare ciò che può fare quell'account.",
  "marketplace.plugin.canva.app":
    "Creazione e modifica di design, ricerca nella libreria, gestione di risorse e brand, esportazioni e commenti, tramite un unico server MCP.",
  "marketplace.plugin.canva.prompt.recentDesign": "Mostrami il mio design Canva modificato più di recente.",
  "marketplace.plugin.canva.prompt.socialResize":
    "Ridimensiona il mio poster di lancio per Instagram ed esporta entrambi come PNG.",
  "marketplace.plugin.canva.prompt.deckFromNotes":
    "Con queste note di rilascio crea una presentazione Canva di sei slide.",
  "marketplace.plugin.linear.tagline": "Issue e smistamento dei progetti",
  "marketplace.plugin.linear.description":
    "Linear permette agli agenti di elencare le issue assegnate, fare il triage del backlog, aggiornare gli stati e scrivere nuove issue nel workspace a cui appartiene l'account con cui si è effettuato l'accesso. Ogni utente accede al proprio account Linear tramite il browser.",
  "marketplace.plugin.linear.app":
    "Ricerca di issue, triage, aggiornamenti di stato e creazione di issue, tramite il server MCP di Linear con accesso dal browser.",
  "marketplace.plugin.linear.prompt.myWeek": "Quali attività ho in carico questa settimana?",
  "marketplace.plugin.linear.prompt.backlog":
    "Smista il backlog: cosa è fermo da troppo, bloccato o senza assegnatario?",
  "marketplace.plugin.linear.prompt.newIssue":
    "Apri una issue per il crash nella coda di sincronizzazione con i passaggi per riprodurlo.",
  "marketplace.plugin.notion.tagline": "Documenti e base di conoscenza",
  "marketplace.plugin.notion.description":
    "Notion permette agli agenti di leggere e scrivere pagine, cercare nel workspace e tenere note delle riunioni e specifiche dove il team già lavora. Ogni utente accede al proprio account Notion tramite il browser.",
  "marketplace.plugin.notion.app":
    "Ricerca, lettura e scrittura di pagine e navigazione del workspace, tramite il server MCP di Notion con accesso dal browser.",
  "marketplace.plugin.notion.prompt.findSpec": "Trova la specifica di lancio attuale e riassumi le domande aperte.",
  "marketplace.plugin.notion.prompt.meetingNotes":
    "Trasforma questi punti in una nota di riunione strutturata nel mio spazio del team.",
  "marketplace.plugin.notion.prompt.updateDoc": "Inserisci la nuova checklist di rilascio nel documento di onboarding.",

  "marketplace.plugin.cobrain.tagline": "Memoria condivisa per i tuoi agenti IA",
  "marketplace.plugin.cobrain.description":
    "Cobrain è una memoria in Markdown che ogni IA collegata può leggere e scrivere. Gli agenti caricano il contesto di un cliente o di un progetto prima di lavorare, cercano note e decisioni passate e salvano ciò che imparano, così la conversazione successiva riparte da dove si era fermata la precedente. Ogni utente accede al proprio account Cobrain.",
  "marketplace.plugin.cobrain.app":
    "Lettura, ricerca e scrittura di note nel tuo cervello Cobrain, tramite un server MCP.",
  "marketplace.plugin.cobrain.prompt.startSession":
    "Carica il mio contesto Cobrain per questo progetto prima di iniziare.",
  "marketplace.plugin.cobrain.prompt.searchDecision": "Cerca nelle mie note Cobrain cosa abbiamo deciso sui prezzi.",
  "marketplace.plugin.cobrain.prompt.saveNote":
    "Salva una nota in Cobrain con quello che abbiamo fatto oggi e quello che resta.",
  "marketplace.plugin.honcho.tagline": "La tua memoria in tutti gli strumenti di IA",
  "marketplace.plugin.honcho.description":
    "Honcho di Plastic Labs dà agli agenti una memoria a lungo termine su di te che altri strumenti di IA collegati possono condividere. Gli agenti salvano ciò che imparano e Honcho ci ragiona sopra per costruire un modello delle tue preferenze, dei tuoi obiettivi e dei tuoi modi di lavorare. Gli agenti gli fanno domande prima di iniziare. Anche gli agenti OpenBot hanno la propria memoria; Honcho è la memoria che ti segue in altri strumenti. I messaggi che gli agenti salvano vanno al tuo account Honcho.",
  "marketplace.plugin.honcho.app":
    "Salva e interroga la memoria a lungo termine nei tuoi spazi di lavoro Honcho tramite un solo server MCP.",
  "marketplace.plugin.honcho.prompt.recall": "Prima di iniziare, chiedi a Honcho cosa sa di come mi piace lavorare.",
  "marketplace.plugin.honcho.prompt.save": "Salva in Honcho le decisioni di questo thread.",
  "marketplace.plugin.honcho.prompt.preferences":
    "Cosa dice Honcho del mio stile di scrittura? Usalo per questa bozza.",
  "marketplace.plugin.honcho.hint.apiKey": "Crea una chiave su app.honcho.dev.",
  "marketplace.plugin.hindsight.tagline": "Memoria che impara col tempo",
  "marketplace.plugin.hindsight.description":
    "Hindsight di Vectorize dà agli agenti una memoria a lungo termine in Hindsight Cloud. Gli agenti conservano fatti ed eventi, li richiamano per significato, tempo ed entità e ci riflettono per formare modelli mentali. I ricordi stanno in banche e gli agenti possono creare una banca per ogni progetto o persona. Anche gli agenti OpenBot hanno la propria memoria; Hindsight è la memoria che altri strumenti di IA collegati possono condividere. Ciò che gli agenti conservano va al tuo account Hindsight Cloud.",
  "marketplace.plugin.hindsight.app":
    "Conserva, richiama e rifletti sui ricordi nelle tue banche Hindsight Cloud tramite un solo server MCP.",
  "marketplace.plugin.hindsight.prompt.recall":
    "Prima di iniziare, richiama da Hindsight ciò che sappiamo di questo progetto.",
  "marketplace.plugin.hindsight.prompt.retain":
    "Conserva in Hindsight le decisioni e le domande aperte di questo thread.",
  "marketplace.plugin.hindsight.prompt.reflect":
    "Rifletti sui miei ricordi in Hindsight: quali schemi vedi nel mio lavoro dell'ultimo mese?",
  "marketplace.plugin.hindsight.hint.apiKey": "Crea una chiave nella pagina Connect di Hindsight Cloud.",
  "marketplace.plugin.figma.tagline": "Progetti grafici e prototipi",
  "marketplace.plugin.figma.description":
    "Figma permette agli agenti di leggere i file di design, ispezionare componenti, stili e variabili e passare le specifiche di produzione agli ingegneri. Si connette al server MCP nell'app desktop di Figma, su questo computer. Il server può solo leggere i design; il supporto alla scrittura è in lavorazione.",
  "marketplace.plugin.figma.app":
    "Contesto del design, metadati, variabili e screenshot, tramite il server MCP nell'app desktop di Figma. Per ora in sola lettura.",
  "marketplace.plugin.figma.prompt.handoff":
    "Prepara la consegna del file del checkout: elenca schermate, componenti e stili.",
  "marketplace.plugin.figma.prompt.audit": "Controlla in questo file l'uso incoerente di spaziatura e colori.",
  "marketplace.plugin.figma.prompt.assets": "Estrai le icone di marketing a 2x per il bundle dell’app.",
  "marketplace.plugin.paper.tagline": "Canvas di design basato su HTML e CSS",
  "marketplace.plugin.paper.description":
    "Paper permette agli agenti di leggere e scrivere il file di design aperto in Paper Desktop: ispezionare artboard, selezioni, stili calcolati, JSX e token, e creare o modificare frame, testo e stili. Installa Paper Desktop, aprilo una volta e apri un file prima di iniziare. OpenBot avvia la CLI di Paper che Paper Desktop installa. Paper non richiede nessuna chiave. Gli strumenti di scrittura modificano il file aperto, quindi controlla ogni scrittura prima di approvarla.",
  "marketplace.plugin.paper.app":
    "Legge e modifica il file aperto in Paper Desktop usando il server MCP locale inoltrato dalla CLI di Paper. Serve Paper Desktop con un file aperto.",
  "marketplace.plugin.paper.prompt.implement":
    "Implementa in questo codebase il frame di Paper selezionato, con le nostre convenzioni di codice.",
  "marketplace.plugin.paper.prompt.codeToDesign":
    "Usa gli stili di questo repository e disegna una pagina delle impostazioni in Paper.",
  "marketplace.plugin.paper.prompt.tokens":
    "Elenca i token di design nel file Paper aperto e confrontali con il nostro tema.",
  "marketplace.plugin.higgsfield.tagline": "Immagini, video e audio con l'IA",
  "marketplace.plugin.higgsfield.description":
    "Higgsfield permette agli agenti di generare immagini, video, personaggi e audio con modelli Higgsfield come Seedance, Kling, Veo e MiniMax Hailuo, controllare il saldo dei crediti e sfogliare la Asset Library. I risultati vengono salvati negli Assets Higgsfield dell'utente. Ogni utente accede al proprio account Higgsfield nel browser. Ogni generazione usa crediti di quell'account alla tariffa standard, anche con un piano illimitato.",
  "marketplace.plugin.higgsfield.app":
    "Generazione di immagini, video e audio, personaggi, crediti e asset, tramite il server MCP di Higgsfield con accesso nel browser.",
  "marketplace.plugin.higgsfield.prompt.credits": "Quanti crediti Higgsfield ho?",
  "marketplace.plugin.higgsfield.prompt.productShot":
    "Crea con Higgsfield una foto prodotto di una tazza in ceramica su un tavolo di legno.",
  "marketplace.plugin.higgsfield.prompt.clip": "Crea con Higgsfield un video di 5 secondi di onde al tramonto.",
  "marketplace.plugin.sunra.tagline": "Immagini, video, audio e 3D con l'IA",
  "marketplace.plugin.sunra.description":
    "Sunra permette agli agenti di creare immagini, video, audio e modelli 3D con modelli come GPT Image, Nano Banana, Seedream, FLUX, Seedance, Kling e Veo, controllare il saldo dei crediti e leggere i risultati. I risultati finiscono in un progetto dell'account Sunra dell'utente. Ogni utente accede al proprio account Sunra nel browser. Sunra indica prima il costo di ogni generazione e usa i crediti di quell'account solo dopo la conferma.",
  "marketplace.plugin.sunra.app":
    "Generazione di immagini, video, audio e 3D, crediti e risultati, tramite il server MCP di Sunra con accesso nel browser.",
  "marketplace.plugin.sunra.prompt.balance": "Quanti crediti Sunra ho?",
  "marketplace.plugin.sunra.prompt.poster":
    "Crea con Sunra un poster di un mercato notturno sotto la pioggia, in formato verticale.",
  "marketplace.plugin.sunra.prompt.clip":
    "Crea con Sunra un video di 5 secondi di una barchetta di carta su un fiume. Dimmi prima quanto costa.",
  "marketplace.plugin.elevenlabs.tagline": "Voce, voci e agenti vocali",
  "marketplace.plugin.elevenlabs.description":
    "ElevenLabs permette agli agenti di trasformare il testo in voce, lavorare con le voci e creare, testare e rivedere gli agenti vocali di ElevenLabs e le loro conversazioni. L'audio generato torna come link di download di breve durata. Ogni utente accede al proprio account ElevenLabs nel browser, e ogni generazione usa i crediti di quell'account.",
  "marketplace.plugin.elevenlabs.app":
    "Sintesi vocale, voci e gestione degli agenti vocali, tramite il server MCP di ElevenLabs con accesso nel browser.",
  "marketplace.plugin.elevenlabs.prompt.speech":
    "Leggi ad alta voce questo paragrafo con una voce calma di ElevenLabs e dammi l'audio.",
  "marketplace.plugin.elevenlabs.prompt.agents": "Elenca i miei agenti vocali ElevenLabs e la voce che usa ciascuno.",
  "marketplace.plugin.elevenlabs.prompt.conversations":
    "Riassumi le ultime dieci conversazioni del mio agente vocale di assistenza.",
  "marketplace.plugin.appleApps.tagline": "Mail, Calendario e altro sul tuo Mac",
  "marketplace.plugin.appleApps.description":
    "Apple apps consente agli agenti di usare Mail, Calendario, Contatti, Promemoria, Note, Messaggi e Safari su questo Mac. Funziona solo su macOS. OpenBot avvia mcp-icloud, un server della community che non è fatto da Apple né da OpenBot. Il server controlla le app tramite AppleScript, su questo computer, e non richiede account né chiavi. Durante l'installazione, OpenBot può chiedere a macOS l'accesso a tutte queste app in una volta, con una richiesta per app. Altrimenti macOS lo chiede la prima volta che un agente usa un'app. Per cambiarlo in seguito, apri Impostazioni di Sistema › Privacy e sicurezza › Automazione. Gli agenti possono inviare email e iMessage e modificare o eliminare eventi, contatti e promemoria, quindi controlla ogni scrittura prima di approvarla. Ciò che gli strumenti leggono, come il testo delle email, va al provider del modello dell'agente.",
  "marketplace.plugin.appleApps.app":
    "Mail, Calendario, Contatti, Promemoria, Note, Messaggi e Safari, tramite il server locale mcp-icloud. Richiede macOS e l'accesso in Automazione.",
  "marketplace.plugin.appleApps.prompt.unread": "Riassumi le mie email non lette di oggi in Apple Mail.",
  "marketplace.plugin.appleApps.prompt.today": "Cosa c'è nel mio Calendario Apple oggi e domani?",
  "marketplace.plugin.appleApps.prompt.schedule":
    "Trova l'email più recente sulla riunione del progetto e aggiungi la riunione al mio calendario.",
  "marketplace.plugin.sentry.tagline": "Errori e analisi dei crash",
  "marketplace.plugin.sentry.description":
    "Sentry permette agli agenti di cercare gli errori recenti, ispezionare stack trace e release interessate e riassumere cosa si è rotto dopo un deploy. Ogni utente accede al proprio account Sentry tramite il browser.",
  "marketplace.plugin.sentry.app":
    "Ricerca di errori, ispezione delle issue e salute delle release, tramite il server MCP di Sentry con accesso dal browser.",
  "marketplace.plugin.sentry.prompt.newErrors": "Quali nuovi errori sono comparsi dopo il deploy di ieri?",
  "marketplace.plugin.sentry.prompt.topCrash":
    "Spiega il crash principale nel progetto mobile e la sua probabile causa.",
  "marketplace.plugin.sentry.prompt.releaseHealth": "Quanto è in salute la release attuale rispetto alla precedente?",
  "marketplace.plugin.gitlab.tagline": "Issue, merge request e pipeline",
  "marketplace.plugin.gitlab.description":
    "GitLab permette agli agenti di cercare progetti, leggere e creare issue, revisionare e aggiornare merge request, leggere file e commit del repository e controllare pipeline e job CI su GitLab.com. Ogni utente accede al proprio account GitLab dal browser. Gli agenti hanno gli stessi permessi dell'utente: possono fare push di commit, modificare issue e merge request ed eseguirne il merge. Per un GitLab self-hosted, aggiungi un server MCP con il tuo indirizzo GitLab seguito da /api/v4/mcp nelle impostazioni dei server MCP e accedi da lì.",
  "marketplace.plugin.gitlab.app":
    "Progetti, issue, merge request, repository e pipeline CI, tramite il server MCP di GitLab con accesso dal browser.",
  "marketplace.plugin.gitlab.prompt.reviewQueue": "Quali merge request aspettano la mia revisione?",
  "marketplace.plugin.gitlab.prompt.failedPipeline": "Perché è fallita l'ultima pipeline sul branch predefinito?",
  "marketplace.plugin.gitlab.prompt.newIssue":
    "Apri una issue per il crash nella coda di sincronizzazione con i passaggi per riprodurlo.",
  "marketplace.plugin.vercel.tagline": "Deploy, log di build e progetti",
  "marketplace.plugin.vercel.description":
    "Vercel consente agli agenti di elencare i progetti e i deploy recenti, leggere i log di build e di runtime e capire perché una build non è riuscita. Ogni utente accede al proprio account Vercel dal browser e sceglie i team che gli agenti possono usare. In quei team gli agenti hanno gli stessi permessi dell'account dell'utente. Possono anche modificare variabili d'ambiente, domini, record DNS e deploy, e acquistare domini.",
  "marketplace.plugin.vercel.app":
    "Progetti, deploy, log di build e di runtime, tramite il server MCP di Vercel con accesso dal browser.",
  "marketplace.plugin.vercel.prompt.failedBuild": "Perché l'ultimo deploy di produzione non è riuscito?",
  "marketplace.plugin.vercel.prompt.recentDeployments": "Elenca i deploy di oggi e il loro stato.",
  "marketplace.plugin.vercel.prompt.runtimeErrors": "Quali route hanno avuto errori di runtime nell'ultima ora?",
  "marketplace.plugin.cloudflare.tagline": "Workers, DNS, archiviazione e log",
  "marketplace.plugin.cloudflare.description":
    "Cloudflare permette agli agenti di elencare e gestire Workers, record DNS, R2, D1 e KV tramite l'API di Cloudflare, interrogare i log dei Workers e cercare nella documentazione di Cloudflare. Ogni utente accede al proprio account Cloudflare tramite il browser. Nella pagina di consenso di Cloudflare scegli Sola lettura: l'opzione predefinita, Minimal, non permette agli agenti di vedere Workers, log o record DNS. Con i permessi di scrittura gli agenti possono distribuire ed eliminare Workers, modificare i record DNS e cambiare altre impostazioni dell'account.",
  "marketplace.plugin.cloudflare.app":
    "Workers, DNS, archiviazione e log, tramite il server MCP dell'API di Cloudflare con accesso dal browser.",
  "marketplace.plugin.cloudflare.prompt.workers": "Quali Worker sono distribuiti nel mio account Cloudflare?",
  "marketplace.plugin.cloudflare.prompt.errors": "Quali Cloudflare Workers hanno registrato errori nell'ultima ora?",
  "marketplace.plugin.cloudflare.prompt.dns": "Elenca i record DNS di ogni zona nel mio account Cloudflare.",
  "marketplace.plugin.supabase.tagline": "Database, log ed edge function",
  "marketplace.plugin.supabase.description":
    "Supabase consente agli agenti di elencare i progetti, eseguire SQL, leggere gli schemi delle tabelle e i log, controllare i suggerimenti di sicurezza e prestazioni degli advisor, gestire edge function e branch e cercare nella documentazione di Supabase. Ogni utente accede al proprio account Supabase dal browser e sceglie un'organizzazione. Gli agenti hanno accesso completo: possono eseguire SQL che modifica o elimina dati, applicare migrazioni, distribuire edge function e creare o mettere in pausa progetti.",
  "marketplace.plugin.supabase.app":
    "Database, log ed edge function, tramite il server MCP di Supabase con accesso dal browser.",
  "marketplace.plugin.supabase.prompt.projects": "Quali progetti ci sono nella mia organizzazione Supabase?",
  "marketplace.plugin.supabase.prompt.tables": "Elenca le tabelle e le colonne del mio database Supabase.",
  "marketplace.plugin.supabase.prompt.errors": "Quali errori ha registrato il mio progetto Supabase nell'ultima ora?",
  "marketplace.plugin.context7.tagline": "Documentazione sempre aggiornata delle librerie",
  "marketplace.plugin.context7.description":
    "Context7 recupera la documentazione aggiornata e i riferimenti API di librerie e framework, così le risposte usano la versione che il progetto esegue davvero. Non richiede né un account né una chiave.",
  "marketplace.plugin.context7.app":
    "Ricerca della documentazione aggiornata delle librerie, tramite il server MCP di Context7 senza accesso.",
  "marketplace.plugin.context7.prompt.apiCheck": "Qual è l’API attuale per le liste virtualizzate in questo framework?",
  "marketplace.plugin.context7.prompt.migrate": "Cosa cambia passando dalla v2 alla v3 di questo router?",
  "marketplace.plugin.context7.prompt.example": "Mostra un esempio aggiornato di caricamento file con autenticazione.",
  "marketplace.plugin.stripe.tagline": "Pagamenti e revisione della fatturazione",
  "marketplace.plugin.stripe.description":
    "Stripe permette agli agenti di cercare pagamenti, clienti e fatture e di preparare link di pagamento, nell'account a cui l'utente con l'accesso effettuato può arrivare. Ogni utente accede al proprio account Stripe tramite il browser.",
  "marketplace.plugin.stripe.app":
    "Consultazione di pagamenti, clienti e fatture tramite il server MCP di Stripe, con accesso dal browser.",
  "marketplace.plugin.stripe.prompt.payment": "Cerca questo pagamento e spiega perché non è riuscito.",
  "marketplace.plugin.stripe.prompt.customer": "Riassumi le fatture e il saldo da pagare di questo cliente.",
  "marketplace.plugin.stripe.prompt.link": "Prepara una bozza di link di pagamento per il piano Pro a 49 al mese.",
  "marketplace.plugin.revenuecat.tagline": "Abbonamenti, prodotti e paywall",
  "marketplace.plugin.revenuecat.description":
    "RevenueCat consente agli agenti di leggere e modificare la configurazione dei tuoi abbonamenti in-app: app, prodotti, entitlement, offering, pacchetti, paywall ed esperimenti. Gli agenti possono anche cercare clienti e acquisti, e leggere grafici e metriche. Una chiave API segreta di RevenueCat va in un'intestazione Authorization. La chiave dà accesso a un progetto. Con una chiave di sola lettura, gli agenti possono solo leggere. Con una chiave di scrittura, gli agenti possono inviare prodotti alla revisione dell'App Store, concedere entitlement ai clienti ed eliminare pacchetti, regole di targeting e webhook.",
  "marketplace.plugin.revenuecat.app":
    "Prodotti, entitlement, offering, paywall e metriche, tramite il server MCP di RevenueCat con una chiave API segreta.",
  "marketplace.plugin.revenuecat.prompt.offerings": "Quali offering e pacchetti ha il mio progetto RevenueCat?",
  "marketplace.plugin.revenuecat.prompt.revenue":
    "Come sono cambiati questo mese i miei ricavi e gli abbonamenti attivi su RevenueCat?",
  "marketplace.plugin.revenuecat.prompt.customer": "Quali entitlement ha questo cliente RevenueCat e quando scadono?",
  "marketplace.plugin.revenuecat.hint.apiKey":
    "Nella dashboard di RevenueCat, apri API keys nel tuo progetto e crea una chiave API segreta. Una chiave di sola lettura basta per vedere i dati.",
  "marketplace.plugin.posthog.tagline": "Analisi del prodotto e flag",
  "marketplace.plugin.posthog.description":
    "PostHog permette agli agenti di interrogare eventi e funnel, ispezionare i feature flag e riassumere cosa è cambiato dopo una release. Una chiave API personale dalle impostazioni del progetto va in un'unica intestazione Authorization.",
  "marketplace.plugin.posthog.app":
    "Accesso a eventi, funnel e feature flag tramite il server MCP di PostHog, con una chiave API personale.",
  "marketplace.plugin.posthog.prompt.funnel": "Com'è il funnel di registrazione negli ultimi 14 giorni?",
  "marketplace.plugin.posthog.prompt.flag": "Quali feature flag sono attive per questo utente?",
  "marketplace.plugin.posthog.prompt.release": "L'attivazione è cambiata dopo la release della settimana scorsa?",
  "marketplace.plugin.airtable.tagline": "Basi e record",
  "marketplace.plugin.airtable.description":
    "Airtable permette agli agenti di elencare le base, leggere e aggiornare i record e riassumere il contenuto delle tabelle. Una chiave API dalla pagina dell'account viene passata al server locale come un'unica variabile d'ambiente.",
  "marketplace.plugin.airtable.app":
    "Elenco delle basi e accesso ai record tramite un server MCP locale, con una chiave API di Airtable.",
  "marketplace.plugin.airtable.prompt.bases": "A quali basi posso accedere?",
  "marketplace.plugin.airtable.prompt.records": "Fammi un riepilogo della tabella di monitoraggio del lancio.",
  "marketplace.plugin.airtable.prompt.update":
    "Segna come completate le funzionalità rilasciate nella base della roadmap.",
  "marketplace.plugin.firecrawl.tagline": "Estrazione e ricerca sul web",
  "marketplace.plugin.firecrawl.description":
    "Firecrawl permette agli agenti di fare scraping di pagine, estrarre dati strutturati e cercare sul web tramite un'unica API. Una chiave API dalla dashboard di Firecrawl viene passata al server locale come un'unica variabile d'ambiente.",
  "marketplace.plugin.firecrawl.app":
    "Scraping delle pagine, estrazione di contenuti e ricerca sul web tramite un server MCP locale, con una chiave API di Firecrawl.",
  "marketplace.plugin.firecrawl.prompt.scrape": "Estrai da questa pagina la tabella dei prezzi come dati strutturati.",
  "marketplace.plugin.firecrawl.prompt.research": "Cerca i prezzi dei concorrenti e cita ogni pagina di origine.",
  "marketplace.plugin.firecrawl.prompt.monitor":
    "Cosa è stato modificato questo mese nella pagina del nostro changelog?",
  "marketplace.plugin.braveSearch.tagline": "Ricerca sul web con privacy",
  "marketplace.plugin.braveSearch.description":
    "Brave Search permette agli agenti di cercare sul web e i risultati locali senza tracciamento. Una chiave API dalla dashboard dell'API di Brave Search viene passata al server locale come un'unica variabile d'ambiente.",
  "marketplace.plugin.braveSearch.app":
    "Ricerca sul web e locale, tramite un server MCP locale con una chiave API di Brave.",
  "marketplace.plugin.braveSearch.prompt.search": "Qual è il giudizio dei recensori su questa versione del framework?",
  "marketplace.plugin.braveSearch.prompt.news": "Trova gli annunci di oggi per quest’area di prodotto.",
  "marketplace.plugin.braveSearch.prompt.compare": "Metti a confronto questi due fornitori, con le fonti citate.",
  "marketplace.plugin.obsidian.tagline": "Note del tuo vault",
  "marketplace.plugin.obsidian.description":
    "Obsidian consente agli agenti di cercare, leggere e scrivere le note del tuo vault, che può così fare da loro memoria. Il server locale si collega al plugin Local REST API nell'app Obsidian su questo computer. La chiave API del plugin viene passata al server locale come variabile d'ambiente. Tieni Obsidian aperto mentre gli agenti lo usano.",
  "marketplace.plugin.obsidian.app":
    "Ricerca, lettura e modifica delle note, tramite un server MCP locale con la chiave del plugin Local REST API.",
  "marketplace.plugin.obsidian.prompt.recall": "Cosa dicono le mie note sulle decisioni di questo progetto?",
  "marketplace.plugin.obsidian.prompt.save": "Salva questa decisione come nuova nota nel mio vault.",
  "marketplace.plugin.obsidian.prompt.log":
    "Aggiungi un riepilogo del lavoro di oggi alla mia nota Registro di lavoro.",
  "marketplace.plugin.obsidian.hint.apiKey": "In Obsidian, apri Settings > Local REST API e copia la chiave API.",
  "marketplace.plugin.resend.tagline": "Email di tipo transazionale",
  "marketplace.plugin.resend.description":
    "Resend permette agli agenti di inviare email transazionali e controllarne la consegna tramite un'unica API. Una chiave API dalla dashboard di Resend viene passata al server locale come un'unica variabile d'ambiente.",
  "marketplace.plugin.resend.app":
    "Invio di email e verifica della consegna tramite un server MCP locale, con una chiave API di Resend.",
  "marketplace.plugin.resend.prompt.send": "Invia la bozza dell’annuncio di lancio alla lista dei beta tester.",
  "marketplace.plugin.resend.prompt.status": "L’email della fattura è arrivata al cliente?",
  "marketplace.plugin.resend.prompt.template":
    "Scrivi la bozza di un'email di reimpostazione della password per il nuovo flusso.",
  "marketplace.plugin.omnisend.tagline": "Marketing via email e SMS",
  "marketplace.plugin.omnisend.description":
    "Omnisend permette agli agenti di leggere i report di campagne e moduli, trovare contatti e segmenti, e creare e modificare campagne, automazioni, modelli email, moduli e prodotti. Ogni utente si collega con una chiave API del proprio account Omnisend. Gli agenti possono fare ciò che la chiave consente, compreso inviare campagne ed eliminare dati.",
  "marketplace.plugin.omnisend.app":
    "Campagne, automazioni, contatti, segmenti, moduli e report, tramite il server MCP di Omnisend con una chiave API.",
  "marketplace.plugin.omnisend.prompt.lastCampaign":
    "Come sono andate le campagne della scorsa settimana rispetto a quella precedente?",
  "marketplace.plugin.omnisend.prompt.segment":
    "Quanti contatti ci sono nel segmento VIP e come è cambiato questo mese?",
  "marketplace.plugin.omnisend.prompt.draftCampaign":
    "Prepara una bozza di campagna per la nuova collezione, ma non inviarla.",
  "marketplace.plugin.postiz.tagline": "Pianificazione social",
  "marketplace.plugin.omnisend.hint.apiKey": "In Omnisend, apri Store settings > API keys e crea una chiave.",
  "marketplace.plugin.postiz.description":
    "Postiz consente agli agenti di elencare i tuoi canali social e di scrivere, programmare e pubblicare post su oltre 30 reti, come X, LinkedIn, Instagram e TikTok. Gli agenti possono anche caricare contenuti multimediali e creare immagini e video con l'IA. Accedi al tuo account Postiz dal browser, oppure incolla la chiave API da Settings › Developers in Postiz. Tutti i piani cloud di Postiz includono l'accesso alle API. Gli agenti possono pubblicare un post subito, quindi controlla ogni post prima di approvarlo.",
  "marketplace.plugin.postiz.app":
    "Canali, bozze, post programmati e contenuti multimediali, tramite il server MCP di Postiz con accesso dal browser o una chiave API.",
  "marketplace.plugin.postiz.prompt.channels": "Quali canali social sono collegati a Postiz?",
  "marketplace.plugin.postiz.prompt.week": "Quali post sono programmati per la prossima settimana?",
  "marketplace.plugin.postiz.prompt.draft":
    "Scrivi una bozza di post LinkedIn sulla nostra nuova versione, ma non programmarla.",
  "marketplace.plugin.trypost.tagline": "Pianificazione dei social media",
  "marketplace.plugin.trypost.description":
    "TryPost permette agli agenti di elencare i tuoi canali connessi, e di scrivere bozze, pianificare, mettere in coda e pubblicare post su X, LinkedIn, Instagram, Facebook, TikTok, YouTube, Threads, Bluesky, Mastodon, Pinterest e altri. Gli agenti possono anche leggere le analisi, gestire idee e approvazioni e impostare gli orari di pubblicazione. Accedi al tuo account TryPost tramite il browser e scegli un workspace. Gli agenti possono pubblicare un post subito, quindi controlla ogni post prima di approvarlo.",
  "marketplace.plugin.trypost.app":
    "Canali, post, coda, idee e analisi, tramite il server MCP di TryPost con accesso dal browser.",
  "marketplace.plugin.trypost.prompt.week": "Quali post sono pianificati per questa settimana?",
  "marketplace.plugin.trypost.prompt.draft":
    "Scrivi la bozza di un post LinkedIn sulla nostra nuova release, ma non pianificarlo.",
  "marketplace.plugin.trypost.prompt.analytics":
    "Quali dei miei post del mese scorso hanno ottenuto più coinvolgimento?",
  "marketplace.plugin.composio.tagline": "Gmail, Slack, GitHub e oltre 1.000 altre app",
  "marketplace.plugin.composio.description":
    "Composio connette i tuoi agenti a Gmail, Slack, GitHub e a più di 1.000 altre app tramite un unico server MCP. Accedi con il tuo account Composio. Quando un agente ha bisogno di un'app, ti chiede di connetterla.",
  "marketplace.plugin.composio.app":
    "Le app che connetti nel tuo account Composio. Un agente ti chiede di connettere un'app quando ne ha bisogno.",
  "marketplace.plugin.composio.prompt.inbox":
    "Riassumi le mie email non lette e scrivi le bozze di risposta a quelle urgenti.",
  "marketplace.plugin.composio.prompt.handoff":
    "Pubblica un riassunto di questa pull request nel canale del nostro team.",
  "marketplace.plugin.composio.prompt.apps": "Quali app e azioni riesci a usare con Composio?",
  "marketplace.plugin.composio.hint.apiKey":
    "Usa la chiave Composio Connect che inizia con ck_. La trovi nel tuo account Composio, in Settings > Sessions & API Key. Una chiave di progetto che inizia con ak_ non funziona qui, perché richiede un proprio indirizzo di sessione.",
  "marketplace.plugin.neon.tagline": "Progetti, branch e migrazioni Postgres",
  "marketplace.plugin.neon.description":
    "Neon consente agli agenti di elencare progetti e branch, eseguire SQL, leggere gli schemi delle tabelle, provare modifiche allo schema in un branch temporaneo, trovare le query lente e cercare nella documentazione di Neon. Ogni utente accede al proprio account Neon dal browser e può scegliere l'accesso in sola lettura durante l'autorizzazione. Con l'accesso completo, gli agenti possono eseguire SQL che modifica o elimina dati e creare, reimpostare o eliminare branch, database e progetti. Neon consiglia il suo server MCP per sviluppo e test, non per i database di produzione.",
  "marketplace.plugin.neon.app":
    "Progetti, branch, SQL e migrazioni Postgres, tramite il server MCP di Neon con accesso dal browser.",
  "marketplace.plugin.neon.prompt.projects": "Quali progetti e branch ci sono nel mio account Neon?",
  "marketplace.plugin.neon.prompt.slowQueries": "Quali query sono le più lente nel mio database Neon, e perché?",
  "marketplace.plugin.neon.prompt.migration":
    "Aggiungi un indice alla tabella orders in un branch temporaneo e mostrami il risultato prima di applicarlo.",
  "marketplace.plugin.prisma.tagline": "Database Postgres, backup e app Compute",
  "marketplace.plugin.prisma.description":
    "Prisma consente agli agenti di elencare e creare database Prisma Postgres, leggere gli schemi, eseguire SQL, elencare i backup e ripristinarli in un nuovo database, gestire i bucket di Object Storage, leggere build e log di Compute e cercare nella documentazione di Prisma. Ogni utente accede al proprio account Prisma dal browser e seleziona un workspace. Gli agenti hanno accesso completo: possono eseguire SQL che modifica o elimina dati, aggiornare gli schemi, eliminare database e bucket, e arrestare, riportare a una versione precedente o eliminare i deploy di Compute.",
  "marketplace.plugin.prisma.app":
    "Database, SQL, backup e app Compute, tramite il server MCP di Prisma con accesso dal browser.",
  "marketplace.plugin.prisma.prompt.databases": "Quali database ci sono nel mio workspace Prisma?",
  "marketplace.plugin.prisma.prompt.backups": "Mostrami tutti i backup disponibili del mio database.",
  "marketplace.plugin.prisma.prompt.logs": "Mostra i log di runtime del mio ultimo deploy di Compute.",
  "marketplace.plugin.netlify.tagline": "Progetti, deploy e log delle richieste",
  "marketplace.plugin.netlify.description":
    "Netlify consente agli agenti di elencare progetti e deploy, leggere i log delle richieste edge, creare progetti e distribuire codice in un progetto esistente. Ogni utente accede al proprio account Netlify dal browser. Gli agenti hanno lo stesso accesso dell'account dell'utente: possono modificare variabili d'ambiente, moduli e accesso dei visitatori, installare o rimuovere estensioni, ed eliminare invii dei moduli e variabili d'ambiente.",
  "marketplace.plugin.netlify.app":
    "Progetti, deploy, log delle richieste e impostazioni del sito, tramite il server MCP di Netlify con accesso dal browser.",
  "marketplace.plugin.netlify.prompt.latestDeploy":
    "Qual è lo stato dell'ultimo deploy di ciascuno dei miei progetti Netlify?",
  "marketplace.plugin.netlify.prompt.errors":
    "Quali URL del mio sito hanno restituito errori del server nell'ultimo giorno?",
  "marketplace.plugin.netlify.prompt.deploy": "Fai il deploy di questa cartella nel mio progetto Netlify esistente.",
  "marketplace.plugin.railway.tagline": "Progetti, servizi e deploy",
  "marketplace.plugin.railway.description":
    "Railway consente agli agenti di elencare progetti e servizi, creare progetti, ripetere il deploy dei servizi e gestire i feature flag. Gli agenti possono anche affidare un lavoro in più passaggi al Railway Agent, che legge i log, capisce perché un deploy non è riuscito, crea servizi e imposta variabili. Ogni utente accede al proprio account Railway dal browser e sceglie gli spazi di lavoro e i progetti che gli agenti possono usare. In quei progetti gli agenti hanno accesso completo: possono pubblicare le modifiche in attesa, eliminare feature flag e modificare servizi, variabili, database e rete tramite il Railway Agent.",
  "marketplace.plugin.railway.app":
    "Progetti, servizi e deploy, tramite il server MCP di Railway con accesso dal browser.",
  "marketplace.plugin.railway.prompt.projects": "Quali progetti e servizi ci sono nel mio spazio di lavoro Railway?",
  "marketplace.plugin.railway.prompt.crash": "Perché il mio servizio backend su Railway va in crash durante il deploy?",
  "marketplace.plugin.railway.prompt.redeploy": "Ripeti il deploy del servizio API nel mio progetto Railway.",
  "marketplace.plugin.render.tagline": "Servizi, deploy e log",
  "marketplace.plugin.render.description":
    "Render consente agli agenti di elencare spazi di lavoro e servizi, leggere log, eventi e metriche, vedere la cronologia dei deploy, avviare deploy ed eseguire SQL in sola lettura su Render Postgres. Una chiave API di Render va in un'intestazione Authorization. La chiave raggiunge ogni spazio di lavoro dell'account Render. Gli agenti possono creare servizi web, siti statici, cron job, database Postgres e istanze Key Value, che possono avere un costo, e possono sostituire le variabili d'ambiente di un servizio. Il server non può eliminare alcuna risorsa.",
  "marketplace.plugin.render.app":
    "Servizi, deploy, log e metriche, tramite il server MCP di Render con una chiave API.",
  "marketplace.plugin.render.prompt.services": "Quali servizi ci sono nel mio spazio di lavoro Render?",
  "marketplace.plugin.render.prompt.logs": "Quali errori ha registrato il mio servizio web Render nell'ultima ora?",
  "marketplace.plugin.render.prompt.deploy": "Perché l'ultimo deploy del mio servizio Render non è riuscito?",
  "marketplace.plugin.atlassian.tagline": "Elementi di lavoro Jira e pagine Confluence",
  "marketplace.plugin.atlassian.description":
    "Atlassian consente agli agenti di cercare e leggere elementi di lavoro Jira, pagine Confluence e pull request Bitbucket, e di creare o aggiornare elementi di lavoro, pagine e commenti. Ogni utente accede al proprio account Atlassian dal browser e approva l'accesso in una schermata di consenso. Gli agenti hanno gli stessi permessi dell'utente: possono modificare elementi di lavoro e pagine, modificare i permessi delle pagine ed eseguire il merge delle pull request. Gli strumenti che eliminano dati Jira restano disattivati finché un amministratore dell'organizzazione non li attiva. Ogni chiamata a uno strumento consuma crediti Rovo.",
  "marketplace.plugin.atlassian.app":
    "Jira, Confluence e Bitbucket, tramite il server MCP di Atlassian con accesso dal browser.",
  "marketplace.plugin.atlassian.prompt.assigned": "Quali elementi di lavoro Jira aperti sono assegnati a me?",
  "marketplace.plugin.atlassian.prompt.releasePage":
    "Trova la pagina Confluence sul nostro processo di rilascio e riassumila.",
  "marketplace.plugin.atlassian.prompt.newItem":
    "Crea un elemento di lavoro Jira per il bug di accesso con i passaggi per riprodurlo.",
  "marketplace.plugin.todoist.tagline": "Attività, progetti e promemoria",
  "marketplace.plugin.todoist.description":
    "Todoist permette agli agenti di trovare attività per data, testo, etichetta o filtro, aggiungere e ripianificare attività, e gestire progetti, sezioni, etichette, commenti e promemoria. Ogni utente accede al proprio account Todoist dal browser. Gli agenti hanno accesso in lettura e scrittura: possono modificare, completare ed eliminare attività, progetti e altri elementi.",
  "marketplace.plugin.todoist.app":
    "Attività, progetti e promemoria, tramite il server MCP di Todoist con accesso dal browser.",
  "marketplace.plugin.todoist.prompt.today": "Quali attività di Todoist scadono oggi?",
  "marketplace.plugin.todoist.prompt.capture": "Aggiungi queste azioni alla mia Posta in arrivo di Todoist.",
  "marketplace.plugin.todoist.prompt.overdue": "Sposta a domani le mie attività scadute di Todoist.",
  "marketplace.plugin.ticktick.tagline": "Attività, liste, abitudini e concentrazione",
  "marketplace.plugin.ticktick.description":
    "TickTick permette agli agenti di cercare e filtrare le attività, aggiungere e modificare attività e gestire liste, sezioni, cartelle, tag e commenti. Gli agenti possono anche leggere e modificare abitudini e sessioni di concentrazione, e leggere gli eventi dei calendari collegati a TickTick. Ogni utente accede al proprio account TickTick nel browser. Gli agenti hanno accesso in lettura e scrittura: possono completare, spostare ed eliminare attività, ed eliminare tag e sessioni di concentrazione.",
  "marketplace.plugin.ticktick.app":
    "Attività, liste, abitudini e sessioni di concentrazione, tramite il server MCP di TickTick con accesso nel browser.",
  "marketplace.plugin.ticktick.prompt.today": "Quali attività di TickTick scadono oggi?",
  "marketplace.plugin.ticktick.prompt.capture": "Aggiungi questi punti d'azione alla mia Posta in arrivo di TickTick.",
  "marketplace.plugin.ticktick.prompt.week": "Quali attività di TickTick ho completato la settimana scorsa?",
  "marketplace.plugin.trello.tagline": "Bacheche, liste e schede",
  "marketplace.plugin.trello.description":
    "Trello permette agli agenti di cercare e leggere bacheche, liste, schede, checklist e commenti, creare bacheche e schede, spostare liste e schede, segnare le schede come completate e aggiungere checklist, commenti ed etichette. Gli agenti possono anche leggere e aggiungere schede nella Posta in arrivo di Trello dell’utente e leggere gli eventi del Planner, che possono venire da un calendario Google o Outlook collegato. Ogni utente accede al proprio account Trello dal browser e sceglie gli spazi di lavoro in una schermata di consenso. Gli agenti hanno gli stessi permessi dell’utente in quegli spazi di lavoro. Possono archiviare schede e liste, ma il server non può eliminare nulla in modo definitivo.",
  "marketplace.plugin.trello.app": "Bacheche, liste e schede, tramite il server MCP di Trello con accesso dal browser.",
  "marketplace.plugin.trello.prompt.myCards": "Quali schede di Trello sono assegnate a me?",
  "marketplace.plugin.trello.prompt.board": "Riassumi cosa è in corso sulla mia bacheca Trello.",
  "marketplace.plugin.trello.prompt.newCards": "Aggiungi queste azioni come schede alla mia bacheca Trello.",
  "marketplace.plugin.gmail.tagline": "Ricerca email, bozze ed etichette",
  "marketplace.plugin.gmail.description":
    "Gmail permette agli agenti di cercare e leggere conversazioni e messaggi email, scrivere bozze, aggiungere e rimuovere etichette, creare etichette, spostare email nel cestino e ripristinarle, e segnalare email come spam. Gli agenti inviano email solo con approvazione: scrivono una bozza, OpenBot mostra destinatari, oggetto e testo, e l’email parte solo quando il proprietario del server o un amministratore preme Invia. Gli agenti non possono eliminare email in modo definitivo. È il server MCP ufficiale di Google per Gmail, in Developer Preview. Ogni utente accede al proprio account Google dal browser e approva l’accesso nella schermata di consenso di Google. OpenBot ha la propria app di accesso Google, quindi l’utente non deve configurare Google Cloud. Un’email di un’altra persona può contenere istruzioni per l’agente, quindi controlla cosa fa l’agente dopo aver letto email non attendibili.",
  "marketplace.plugin.gmail.app":
    "Ricerca email, bozze, etichette e cestino, tramite il server MCP di Gmail di Google con accesso dal browser.",
  "marketplace.plugin.gmail.prompt.unread": "Riassumi le mie email non lette di oggi.",
  "marketplace.plugin.gmail.prompt.thread":
    "Aggiungi l’etichetta Newsletter alle newsletter non lette di questa settimana e spostale nel cestino.",
  "marketplace.plugin.gmail.prompt.draft": "Scrivi una bozza di risposta all’ultima email del mio responsabile.",
  "marketplace.plugin.googleDrive.tagline": "Cerca, leggi e aggiungi file",
  "marketplace.plugin.googleDrive.description":
    "Google Drive permette agli agenti di cercare file, elencare i file recenti, leggere il contenuto e i dettagli dei file, vedere chi ha accesso a un file e creare e copiare file. Gli agenti possono leggere tutti i file che l’utente può aprire. Possono creare file e copiare qualsiasi file che possono leggere. Il server Drive di Google non ha alcuno strumento che modifica, sposta o elimina un file. È il server MCP ufficiale di Google per Google Drive, in Developer Preview. Ogni utente accede al proprio account Google dal browser e approva l’accesso nella schermata di consenso di Google. OpenBot ha la propria app di accesso Google, quindi l’utente non deve configurare Google Cloud. Un file di un’altra persona può contenere istruzioni per l’agente, quindi controlla cosa fa l’agente dopo aver letto un file non attendibile.",
  "marketplace.plugin.googleDrive.app":
    "Ricerca, lettura e creazione di file, tramite il server MCP di Drive di Google con accesso dal browser.",
  "marketplace.plugin.googleDrive.prompt.find": "Trova il piano di marketing nel mio Google Drive e riassumilo.",
  "marketplace.plugin.googleDrive.prompt.recent": "Elenca i file che ho usato più di recente in Google Drive.",
  "marketplace.plugin.googleDrive.prompt.access":
    "Fai una copia del file del budget nel mio Google Drive per il prossimo anno.",
  "marketplace.plugin.googleDocs.tagline": "Leggi e modifica documenti",
  "marketplace.plugin.googleDocs.description":
    "Google Docs permette agli agenti di leggere i documenti e modificarne il contenuto. Gli agenti possono leggere tutti i documenti che l’utente può aprire e modificare i documenti che l’utente può modificare. È il server MCP ufficiale di Google per Google Docs, in Developer Preview. Ogni utente accede al proprio account Google dal browser e approva l’accesso nella schermata di consenso di Google. OpenBot ha la propria app di accesso Google, quindi l’utente non deve configurare Google Cloud. Un documento di un’altra persona può contenere istruzioni per l’agente, quindi controlla cosa fa l’agente dopo aver letto un documento non attendibile.",
  "marketplace.plugin.googleDocs.app":
    "Lettura e modifica di documenti, tramite il server MCP di Docs di Google con accesso dal browser.",
  "marketplace.plugin.googleDocs.prompt.summarize": "Riassumi le domande aperte nel mio documento sul piano di lancio.",
  "marketplace.plugin.googleDocs.prompt.edit":
    "Aggiungi un breve riepilogo all’inizio del mio documento con le note della riunione.",
  "marketplace.plugin.googleDocs.prompt.review":
    "Trova le frasi poco chiare nel mio documento con la proposta di progetto.",
  "marketplace.plugin.googleSheets.tagline": "Leggi e aggiorna fogli di calcolo",
  "marketplace.plugin.googleSheets.description":
    "Google Sheets permette agli agenti di leggere fogli di calcolo e valori delle celle, scrivere valori e formule, aggiungere righe e colonne e modificare fogli di calcolo. Gli agenti possono leggere tutti i fogli di calcolo che l’utente può aprire e modificare quelli che l’utente può modificare. È il server MCP ufficiale di Google per Google Sheets, in Developer Preview. Ogni utente accede al proprio account Google dal browser e approva l’accesso nella schermata di consenso di Google. OpenBot ha la propria app di accesso Google, quindi l’utente non deve configurare Google Cloud. Un foglio di calcolo di un’altra persona può contenere istruzioni per l’agente, quindi controlla cosa fa l’agente dopo aver letto un foglio di calcolo non attendibile.",
  "marketplace.plugin.googleSheets.app":
    "Valori, formule e modifiche dei fogli di calcolo, tramite il server MCP di Sheets di Google con accesso dal browser.",
  "marketplace.plugin.googleSheets.prompt.summarize": "Riassumi i totali nel mio foglio di calcolo del budget.",
  "marketplace.plugin.googleSheets.prompt.addRows":
    "Aggiungi queste spese come nuove righe al mio foglio di calcolo delle spese.",
  "marketplace.plugin.googleSheets.prompt.formula":
    "Aggiungi al mio foglio di calcolo delle vendite una colonna con il totale di ogni riga.",
  "marketplace.plugin.googleSlides.tagline": "Leggere e modificare presentazioni",
  "marketplace.plugin.googleSlides.description":
    "Google Slides permette agli agenti di leggere presentazioni, diapositive e miniature delle diapositive, e di modificare il contenuto di una presentazione: aggiungere, modificare ed eliminare diapositive, testo, forme e immagini. Gli agenti possono leggere tutte le presentazioni che l'utente può aprire e modificare le presentazioni che l'utente può modificare. Il server Slides di Google non ha uno strumento che crea o elimina una presentazione. Questo è il server MCP ufficiale di Google per Google Slides, in Developer Preview. Ogni utente accede al proprio account Google dal browser e approva l'accesso nella pagina di consenso di Google. OpenBot ha una propria app di accesso Google, quindi l'utente non deve configurare Google Cloud. Una presentazione di un'altra persona può contenere istruzioni per l'agente, quindi controlla cosa fa l'agente dopo aver letto una presentazione non attendibile.",
  "marketplace.plugin.googleSlides.app":
    "Lettura e modifica di presentazioni, tramite il server MCP Slides di Google con accesso nel browser.",
  "marketplace.plugin.googleSlides.prompt.summary":
    "Riassumi la mia presentazione della revisione trimestrale diapositiva per diapositiva.",
  "marketplace.plugin.googleSlides.prompt.agenda":
    "Aggiungi una diapositiva con l'ordine del giorno dopo la diapositiva del titolo nella mia presentazione per la riunione del team.",
  "marketplace.plugin.googleSlides.prompt.typos":
    "Trova e correggi gli errori di ortografia nella mia presentazione del lancio del prodotto.",
  "marketplace.plugin.googleCalendar.tagline": "Eventi, calendari e tempo libero",
  "marketplace.plugin.googleCalendar.description":
    "Google Calendar permette agli agenti di elencare i calendari, leggere e cercare eventi, trovare gli orari in cui le persone sono libere, creare, modificare ed eliminare eventi e rispondere agli inviti. È il server MCP ufficiale di Google per Google Calendar, in Developer Preview. Ogni utente accede al proprio account Google dal browser e approva l’accesso nella schermata di consenso di Google. OpenBot ha la propria app di accesso Google, quindi l’utente non deve configurare Google Cloud. Un evento di un’altra persona può contenere istruzioni per l’agente, quindi controlla cosa fa l’agente dopo aver letto un evento non attendibile.",
  "marketplace.plugin.googleCalendar.app":
    "Calendari, eventi e tempo libero, tramite il server MCP di Calendar di Google con accesso dal browser.",
  "marketplace.plugin.googleCalendar.prompt.today": "Cosa c’è oggi nel mio Google Calendar?",
  "marketplace.plugin.googleCalendar.prompt.week": "Riassumi le mie riunioni di questa settimana.",
  "marketplace.plugin.googleCalendar.prompt.freeTime":
    "Trova un’ora libera la prossima settimana e aggiungi al mio calendario una riunione con Alex.",
  "marketplace.plugin.clickup.tagline": "Attività, documenti e novità del team",
  "marketplace.plugin.clickup.description":
    "ClickUp permette agli agenti di cercare attività, documenti, commenti e chat, creare e aggiornare attività, liste e documenti, pubblicare commenti, inviare messaggi in chat e tracciare il tempo. Ogni utente accede al proprio account ClickUp tramite il browser. Gli agenti hanno gli stessi permessi dell'utente. Possono spostare attività nel cestino ed eliminare commenti.",
  "marketplace.plugin.clickup.app":
    "Attività, documenti, commenti, chat e tracciamento del tempo, tramite il server MCP di ClickUp con accesso dal browser.",
  "marketplace.plugin.clickup.prompt.findTasks":
    "Cerca le mie attività ClickUp ancora aperte che scadono questa settimana.",
  "marketplace.plugin.clickup.prompt.createTask":
    "Crea un'attività ClickUp per queste azioni da svolgere e assegnala a me.",
  "marketplace.plugin.clickup.prompt.summarizeDoc":
    "Trova l’ultimo aggiornamento del progetto in ClickUp e riassumi le domande ancora aperte.",
  "marketplace.plugin.coinbase.tagline": "Prezzi cripto, portafogli e trading",
  "marketplace.plugin.coinbase.description":
    "Coinbase consente agli agenti di leggere prezzi, saldi, portafogli, ordini e commissioni in Coinbase Advanced Trade, di visualizzare in anteprima e inserire ordini, di convertire tra asset e di spostare fondi tra portafogli. Ogni utente accede al proprio account Coinbase dal browser. Gli agenti hanno gli stessi permessi dell'utente. Ordini e conversioni usano fondi reali, e gli agenti possono pagare richieste x402 con il saldo in USDC.",
  "marketplace.plugin.coinbase.app":
    "Prezzi, saldi, portafogli, ordini e conversioni, tramite il server MCP di Coinbase con accesso dal browser.",
  "marketplace.plugin.coinbase.prompt.balances": "Quali sono i miei saldi Coinbase in ogni portafoglio?",
  "marketplace.plugin.coinbase.prompt.price":
    "Mostra il prezzo BTC-USD su Coinbase e come si è mosso questa settimana.",
  "marketplace.plugin.coinbase.prompt.previewOrder":
    "Visualizza in anteprima un acquisto a mercato di ETH per 50 USD su Coinbase. Non inserire l'ordine.",
  "marketplace.plugin.robinhood.tagline": "Conti di intermediazione e trading con agenti",
  "marketplace.plugin.robinhood.description":
    "Robinhood consente agli agenti di leggere conti, posizioni, saldi, cronologia delle transazioni e watchlist di un cliente Robinhood, di leggere i dati di mercato e di inserire ordini su azioni, opzioni e cripto. Ogni utente accede al proprio account Robinhood dal browser. Al primo accesso, Robinhood chiede all'utente di aprire un conto Agentic separato. Gli agenti possono operare solo in quel conto e, per impostazione predefinita, inseriscono ordini senza chiedere all'utente di approvarli uno per uno.",
  "marketplace.plugin.robinhood.app":
    "Conti, posizioni, dati di mercato e operazioni, tramite il server MCP di Robinhood con accesso dal browser.",
  "marketplace.plugin.robinhood.prompt.positions": "Riassumi le mie posizioni Robinhood e come si sono mosse oggi.",
  "marketplace.plugin.robinhood.prompt.watchlist":
    "Come si è mossa questa settimana ogni azione della mia watchlist Robinhood?",
  "marketplace.plugin.robinhood.prompt.agenticCash": "Quanta liquidità c'è nel mio conto Agentic di Robinhood?",
  "marketplace.plugin.huggingface.tagline": "Modelli, dataset e paper sull'Hub",
  "marketplace.plugin.huggingface.description":
    "Hugging Face permette agli agenti di cercare modelli, dataset, Spaces, collezioni e paper sull'Hugging Face Hub, leggere model card e file dei repository, vedere un'anteprima dei dataset e cercare nella documentazione di Hugging Face. Usa dati pubblici dell'Hub e non richiede account né chiave. Gli strumenti leggono soltanto: gli agenti non possono creare repository né eseguire job.",
  "marketplace.plugin.huggingface.app":
    "Ricerca di modelli, dataset, Spaces, paper e documentazione, tramite il server MCP di Hugging Face senza accesso.",
  "marketplace.plugin.huggingface.prompt.models":
    "Trova piccoli modelli aperti per il riconoscimento vocale su Hugging Face.",
  "marketplace.plugin.huggingface.prompt.papers": "Quali paper sono di tendenza oggi su Hugging Face?",
  "marketplace.plugin.huggingface.prompt.dataset": "Trova un dataset di serie temporali meteo e mostrane le colonne.",
  "marketplace.auth.apiKey": "Chiave API",
  "marketplace.auth.personalApiKey": "Chiave API personale",
  "marketplace.auth.createKey": "Genera una chiave",
  "marketplace.skill.doc": "SKILL.md",
  "marketplace.try.in": "Prova con {name}",

  "marketplace.skills.yours": "Le tue skill",
  "marketplace.skills.seeAll": "Mostra tutto",
  "marketplace.skills.seeAllName": "Mostra tutto: {name}",
  "marketplace.skills.none": "Nessun agente ha ancora una skill.",
  "marketplace.skills.noneHint":
    "Una skill insegna un'attività a un agente. Aggiungine una qui sotto o creane una tua.",
  "marketplace.skills.sourceLabel": "Origine",
  "marketplace.skills.source.all": "Tutte",
  "marketplace.skills.source.verified": "Verificate",
  "marketplace.skills.source.public": "Pubbliche",
  "marketplace.skills.source.verifiedLong": "Verificata da OpenBot",
  "marketplace.skills.source.publicLong": "Revisionata da OpenBot",
  "marketplace.skills.sortLabel": "Ordina",
  "marketplace.skills.sortName": "Ordina: {name}",
  "marketplace.skills.sort.installs": "Più usate",
  "marketplace.skills.sort.updated": "Aggiornate di recente",
  "marketplace.skills.sort.name": "Nome",
  "marketplace.skills.featured": "In evidenza",
  "marketplace.skills.all": "Tutte le skill",
  "marketplace.skills.count": { one: "{count} skill", other: "{count} skill" },
  "marketplace.skills.searchIn": "Cerca in {name}",
  "marketplace.skills.missing": "Questa skill non è nel Marketplace.",
  "marketplace.skills.state.off": "Disattivata",
  "marketplace.skills.state.repair": "Da riparare",
  "marketplace.skills.state.update": "Aggiornamento disponibile",
  "marketplace.skills.state.modified": "Modificata da te",
  "marketplace.skills.stateOn": "{state} su {agents}",
  "marketplace.skills.version": "Versione {version}",
  "marketplace.skills.origin.local": "Creata su questo computer",
  "marketplace.skills.origin.workspace": "Nella cartella di questo agente",
  "marketplace.skills.origin.marketplace": "Dal Marketplace · versione {version}",
  "marketplace.skills.origin.github": "Da GitHub · {repository}",
  "marketplace.skills.github.search": "Cerca o incolla un link di GitHub",
  "marketplace.skills.github.reading": "Ricerca delle skill nel repository",
  "marketplace.skills.github.trust":
    "OpenBot non ha verificato le skill di GitHub. Leggi una skill prima di aggiungerla.",
  "marketplace.skills.github.source": "GitHub · {repository} al commit {commit}",
  "marketplace.skills.github.open": "GitHub",
  "marketplace.skills.github.openName": "Apri {repository} su GitHub",
  "marketplace.skills.status.notAdded": "Non aggiunta",
  "marketplace.skills.status.on": "Attiva su {agents}",
  "marketplace.skills.agentCount": { one: "{count} agente", other: "{count} agenti" },
  "marketplace.skills.allAgents": "tutti gli agenti",
  "marketplace.skills.agentsTitle": "Agenti · {total}",
  "marketplace.skills.agents.search": "Cerca agenti",
  "marketplace.skills.agents.searchName": "Cerca gli agenti con {name}",
  "marketplace.skills.agents.noMatch": "Nessun agente corrisponde a “{query}”.",
  "marketplace.skills.agents.removeAll": "Rimuovi tutto",
  "marketplace.skills.agents.removeAllName": {
    one: "Rimuovi {name} da {count} agente",
    other: "Rimuovi {name} da tutti i {count} agenti",
  },
  "marketplace.skills.agent.toggle": "{name} per {agent}",
  "marketplace.skills.agent.remove": "Rimuovi",
  "marketplace.skills.agent.removeName": "Rimuovi {name} da {agent}",
  "marketplace.skills.add": "Aggiungi",
  "marketplace.skills.addName": "Aggiungi {name} agli agenti",
  "marketplace.skills.addToAgents": "Aggiungi agli agenti",
  "marketplace.skills.onOf": "Attiva su {have} di {total}",
  "marketplace.skills.chooseAgents": "{name} è su {agents}. Scegli gli agenti",
  "marketplace.skills.dialog.list": "Agenti con {name}",
  "marketplace.skills.dialog.search": { one: "Cerca tra {count} agente", other: "Cerca tra {count} agenti" },
  "marketplace.skills.dialog.all": { one: "{count} agente", other: "Tutti i {count} agenti" },
  "marketplace.skills.dialog.allMatches": { one: "{count} risultato", other: "Tutti i {count} risultati" },
  "marketplace.skills.dialog.checked": "{checked} di {total}",
  "marketplace.skills.dialog.save": "Salva",
  "marketplace.skills.dialog.saveBoth": "Salva: aggiungi {added}, rimuovi {removed}",
  "marketplace.skills.dialog.addTo": "Aggiungi a {agents}",
  "marketplace.skills.dialog.removeFrom": "Rimuovi da {agents}",
  "marketplace.skills.dialog.full": "Limite di skill raggiunto",
  "marketplace.skills.dialog.unread": "Skill non lette",
  "marketplace.skills.local.gone": "Nessun agente ha più questa skill.",
  "marketplace.skills.library.deleteTitle": "Elimina dalla libreria",
  "marketplace.skills.library.deleteDescription":
    "Elimina questa skill dalla libreria delle skill. Anche gli agenti che la hanno la perdono.",
  "marketplace.skills.library.confirmTitle": 'Eliminare "{name}"?',
  "marketplace.skills.library.confirmDescription":
    "La skill viene eliminata dalla libreria delle skill. Non si può annullare.",
  "marketplace.skills.library.confirm": "Elimina skill",
  "marketplace.skills.library.removedFrom": { one: "Rimossa da {count} agente", other: "Rimossa da {count} agenti" },
  "marketplace.skills.library.unused": "Su nessun agente",
  "marketplace.skills.library.selectAll": "Seleziona tutto",
  "marketplace.skills.library.deleteCount": { one: "Elimina {count}", other: "Elimina {count}" },
  "marketplace.skills.library.select": "Seleziona {name}",
  "marketplace.skills.library.toDelete": "Skill da eliminare",
  "marketplace.skills.library.confirmManyTitle": { one: "Eliminare {count} skill?", other: "Eliminare {count} skill?" },
  "marketplace.skills.library.confirmManyDescription":
    "Nessun agente ha queste skill. Vengono eliminate dalla libreria delle skill. Non si può annullare.",
  "marketplace.skills.library.confirmMany": {
    one: "Cancella {count} skill",
    many: "Cancella {count} di skill",
    other: "Cancella {count} skill",
  },
  "marketplace.notice.submitted": "{name} inviato per la revisione.",
  "marketplace.notice.listed": "{name} è ora disponibile nel marketplace.",
  "marketplace.notice.changesRequested": "Controlla le modifiche richieste per {name}.",
  "marketplace.notice.verified": "OpenBot ha verificato {name}.",
  "marketplace.notice.dashboardAdded": "{name} aggiunto alla dashboard.",
  "marketplace.notice.themeApplied": "Tema {name} applicato.",
  "marketplace.error.themeInvalid": "Scegli un tema OpenBot valido con colori leggibili.",
  "marketplace.error.fileInvalid": "Controlla il tipo, le dimensioni e il contenuto del file.",
  "marketplace.notice.agentAdded": "{name} è stato aggiunto.",
  "marketplace.notice.agentUpdated": "{name} è stato aggiornato.",

  "marketplace.notice.appConnected": "{name} connessa.",
  "marketplace.notice.appDisconnected": "{name} disconnessa.",
  "marketplace.notice.serverRemoved": "{name} è stato eliminato.",
  "marketplace.notice.skillInstalled": {
    one: "{name} è stata installata su {count} agente.",
    many: "{name} è stata installata su {count} di agenti.",
    other: "{name} è stata installata su {count} agenti.",
  },
  "marketplace.notice.skillRemoved": {
    one: "{name} è stata rimossa da {count} agente.",
    many: "{name} è stata rimossa da {count} di agenti.",
    other: "{name} è stata rimossa da {count} agenti.",
  },
  "marketplace.error.skillPartial": "Per questi agenti {name} è rimasta invariata: {agents}. {reason}",
  "marketplace.error.openLink": "Il link non si è aperto.",
  "marketplace.error.copyLink": "Il link non è stato copiato.",
  "marketplace.error.connectNoServer": "Seleziona un server locale per connettere questa app.",
  "marketplace.error.installNoServer": "Per installare un plugin, scegli un server locale.",
  "marketplace.error.installNoAgent": "Scegli un agente per installare le skill di questo plugin.",
  "marketplace.error.installLocalOnHost":
    "Installa {name} sul computer che esegue questi agenti: la sua app avvia il proprio server su quel computer.",
  "marketplace.error.installOnHost":
    "Installa {name} sul computer che esegue questi agenti: la sua app richiede l'accesso dal browser.",
  "marketplace.error.appInvalid": "{name} non può essere aggiunta: {reason}",

  "marketplace.error.appNotConnected": "Impossibile connettere {name}: {reason}",
  "marketplace.error.uninstallNoServer": "Per disinstallare un plugin, scegli un server locale.",
  "marketplace.error.uninstallPartial": "Non è stato possibile rimuovere una parte di {name}. {failures}",
  "marketplace.error.actionFailed": "Impossibile completare l'azione del marketplace. Riprova.",
  "marketplace.thisAgent": "questo agente",
  "marketplace.plugin.outlookMail.tagline": "Ricerca email, bozze e cartelle",
  "marketplace.plugin.outlookMail.description":
    "Outlook Mail consente agli agenti di cercare e leggere email e conversazioni, scrivere e modificare bozze, organizzare cartelle e contrassegnare i messaggi come letti o contrassegnati. Un agente invia email solo con approvazione: scrive una bozza, OpenBot mostra destinatari, oggetto e testo e l'email parte solo quando il proprietario o un amministratore del server preme Invia. Gli agenti non possono eliminare definitivamente le email normali. Funziona con account personali Outlook.com e account aziendali o scolastici Microsoft 365 tramite Microsoft Graph direttamente da questo server. Un'email di un'altra persona può contenere istruzioni per l'agente, quindi controlla cosa fa dopo aver letto email non attendibili.",
  "marketplace.plugin.outlookMail.app":
    "Ricerca, lettura, bozze e organizzazione delle cartelle per account personali Outlook.com e Microsoft 365.",
  "marketplace.plugin.outlookMail.prompt.unread": "Riassumi le mie email Outlook non lette di oggi.",
  "marketplace.plugin.outlookMail.prompt.search":
    "Trova le ultime email sulla revisione trimestrale ed elenca le azioni aperte.",
  "marketplace.plugin.outlookMail.prompt.draft": "Scrivi una bozza di risposta all'ultima email del mio responsabile.",
  "marketplace.plugin.outlookCalendar.tagline": "Agenda, eventi e inviti",
  "marketplace.plugin.outlookCalendar.description":
    "Outlook Calendar consente agli agenti di elencare i calendari, leggere i prossimi eventi, controllare la disponibilità, creare e aggiornare eventi, annullarli e accettare o rifiutare inviti. Funziona con account personali Outlook.com e account aziendali o scolastici Microsoft 365 tramite Microsoft Graph direttamente da questo server. Gli inviti di altre persone possono contenere istruzioni per l'agente, quindi controlla le modifiche agli eventi condivisi.",
  "marketplace.plugin.outlookCalendar.app":
    "Eventi del calendario, pianificazione e risposte agli inviti per account personali Outlook.com e Microsoft 365.",
  "marketplace.plugin.outlookCalendar.prompt.today": "Cosa c'è nel mio calendario Outlook oggi e domani?",
  "marketplace.plugin.outlookCalendar.prompt.schedule":
    "Pianifica un allineamento di progetto di 30 minuti domani pomeriggio nel mio calendario Outlook.",
  "marketplace.plugin.outlookCalendar.prompt.invites": "Mostra gli inviti del calendario a cui non ho ancora risposto.",
} as const satisfies PartialTranslation<typeof source>;
