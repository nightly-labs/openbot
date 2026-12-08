import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/marketplace";

export const messages = {
  "marketplace.category.coding": "Programmazione",
  "marketplace.category.design": "Design",
  "marketplace.category.dataAnalytics": "Dati e analisi",
  "marketplace.category.documents": "Documenti",
  "marketplace.category.productivity": "Produttività",
  "marketplace.category.research": "Ricerca",
  "marketplace.category.automation": "Automazione",
  "marketplace.category.other": "Altro",
  "marketplace.loadFailed": "Impossibile caricare il Marketplace.",
  "marketplace.loading.skills": "Caricamento skill",
  "marketplace.loading.agents": "Caricamento agenti",
  "marketplace.noMatch.skills": "Nessuna skill corrisponde a questa ricerca.",
  "marketplace.noMatch.agents": "Nessun agente corrisponde a questa ricerca.",
  "marketplace.loadMore": "Carica altro",
  "marketplace.version": "Versione {version}",

  "marketplace.title": "Marketplace",
  "marketplace.kinds": "Tipi di contenuto del Marketplace",
  "marketplace.tab.agents": "Agenti",
  "marketplace.tab.skills": "Skill",
  "marketplace.description.apps": "Collega gli strumenti e i servizi con cui lavorano i tuoi agenti.",
  "marketplace.description.agents": "Agenti pronti all’uso, con istruzioni e skill proprie.",
  "marketplace.description.skills": "Istruzioni che insegnano a un agente un compito o uno strumento.",

  "marketplace.plugins.missing": "Questo plugin non è nel catalogo di OpenBot.",

  "marketplace.agents.loadingDetail": "Caricamento dettagli agente…",
  "marketplace.agents.skills": "Skill",
  "marketplace.agents.routines": "Routine",
  "marketplace.agents.routineInactive": "Non attiva",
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
  "marketplace.agents.source.pending": "Non ancora revisionato",

  "marketplace.skill.loading": "Caricamento skill",
  "marketplace.try.readFailed": "OpenBot non è riuscito a leggere le skill di questo agente. Riprova.",
  "marketplace.try.enable": "Attiva questa skill nelle impostazioni dell'agente per provarla.",
  "marketplace.try.repair": "Ripara questa skill nelle impostazioni dell'agente per provarla.",
  "marketplace.try.update": "Aggiorna questa skill per provare questa versione.",
  "marketplace.try.composerUnavailable": "Il campo di scrittura dell'agente non è disponibile.",

  "marketplace.open": "Apri {name}",
  "marketplace.tab.apps": "App",
  "marketplace.crumbs.label": "Posizione",
  "marketplace.search.label": "Cerca nel Marketplace",
  "marketplace.search.placeholder": "Cerca",
  "marketplace.installs": { one: "{installs} installazione", other: "{installs} installazioni" },
  "marketplace.filter.clear": "Rimuovi filtri",
  "marketplace.noMatch.apps": "Nessuna app corrisponde a questa ricerca.",
  "marketplace.noMatch.filters": "Nessun risultato per i filtri scelti.",
  "marketplace.noMatch.showAgents": { one: "Mostra {count} agente", other: "Mostra {count} agenti" },
  "marketplace.noMatch.showApps": { one: "Mostra {count} app", other: "Mostra {count} app" },
  "marketplace.noMatch.showSkills": { one: "Mostra {count} skill", other: "Mostra {count} skill" },
  "marketplace.empty.agents": "Non ci sono ancora agenti nel Marketplace.",
  "marketplace.empty.apps": "Non ci sono ancora app nel Marketplace.",
  "marketplace.empty.skills": "Non ci sono ancora skill nel Marketplace.",
  "marketplace.properties.creator": "Autore",
  "marketplace.properties.category": "Categoria",
  "marketplace.properties.version": "Versione",
  "marketplace.properties.updated": "Ultimo aggiornamento",
  "marketplace.properties.installs": "Installazioni",

  "marketplace.agent.add": "Aggiungi",
  "marketplace.agent.addNamed": "Aggiungi {name}",
  "marketplace.agent.addAgent": "Aggiungi agente",
  "marketplace.agent.added": "Aggiunto",
  "marketplace.agent.updateAvailable": "Aggiornabile",
  "marketplace.agent.update": "Aggiorna",
  "marketplace.agent.openChat": "Apri chat",

  "marketplace.app.connect": "Connetti",
  "marketplace.app.reconnect": "Riconnetti",
  "marketplace.app.connectNamed": "Connetti {name}",
  "marketplace.app.reconnectNamed": "Riconnetti {name}",
  "marketplace.app.connected": "Connessa",
  "marketplace.app.attention": "Richiede attenzione",
  "marketplace.app.partialTitle": "{name} non è completo",
  "marketplace.app.partialDescription": "Alcune delle sue app o skill non sono installate. Riconnetti le installa.",
  "marketplace.app.pausedTitle": "{name} è disattivata",
  "marketplace.app.pausedDescription": "Gli agenti non ricevono gli strumenti di {name}. Riconnetti la attiva.",
  "marketplace.app.notConnected": "Non connessa",
  "marketplace.app.paused": "In pausa",
  "marketplace.app.custom": "Server MCP",
  "marketplace.app.githubTagline": "Repository, issue e pull request",
  "marketplace.app.onePasswordTagline": "Accedi ai siti con le credenziali che condividi",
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
  "marketplace.app.onePasswordCategory": "Gestione di accessi e credenziali",
  "marketplace.app.yourApps": "Le tue app",
  "marketplace.app.off": "Disattivata",
  "marketplace.app.addCustom": "Aggiungi personalizzata",
  "marketplace.app.server": "Server",
  "marketplace.app.command": "Comando",
  "marketplace.app.address": "Indirizzo",
  "marketplace.app.disconnect.title": "Disconnetti {name}",
  "marketplace.app.disconnect.description":
    "Rimuovi {name} e le sue skill da questo computer. Potrai connetterla di nuovo più tardi.",
  "marketplace.app.disconnect.action": "Disconnetti",
  "marketplace.app.remove.title": "Rimuovi server",
  "marketplace.app.remove.description":
    "I tuoi agenti non potranno più usare questo server. Le sue impostazioni vengono eliminate.",
  "marketplace.app.remove.action": "Rimuovi",
  "marketplace.app.remove.confirmTitle": "Rimuovere {name}?",
  "marketplace.app.remove.keep": "Mantieni",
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
    "{name} ha rifiutato l'accesso salvato. I tuoi agenti non possono usarla finché non accedi di nuovo.",

  "marketplace.plugin.aave.tagline": "Dati e transazioni di Aave",
  "marketplace.plugin.aave.description":
    "Aave aiuta a esplorare i mercati Aave V3 e V4 in tempo reale, controllare le posizioni dei wallet e la governance della DAO, simulare operazioni di prestito e preparare transazioni non custodial. Ogni transazione viene restituita non firmata: il plugin legge i mercati e scrive la chiamata, mentre il wallet resta all'utente.",
  "marketplace.plugin.aave.app":
    "Mercati V3 e V4 in tempo reale, posizioni dei wallet, governance della DAO e transazioni preparate, tramite un solo server MCP.",
  "marketplace.plugin.aave.prompt.stablecoinYield":
    "Dove posso guadagnare di più con le stablecoin su Aave in questo momento?",
  "marketplace.plugin.aave.prompt.usdcRates": "Cosa rende di più per USDC adesso, Aave V3 o V4 su Ethereum?",
  "marketplace.plugin.aave.prompt.healthFactor":
    "Qual è l'health factor di 0x0a42b2f3a0d54157dbd7cc346335a4f1909fc02c e quanto è lontano dalla liquidazione?",
  "marketplace.plugin.canva.tagline": "Design, risorse ed esportazioni",
  "marketplace.plugin.canva.description":
    "Canva permette di creare e modificare design a parole, cercare nella propria libreria, caricare e organizzare risorse, esportare nel formato che serve a un canale e lasciare commenti dove si lavora. Ogni utente accede al proprio account Canva e l'agente può fare ciò che può fare quell'account.",
  "marketplace.plugin.canva.app":
    "Creazione e modifica di design, ricerca nella libreria, gestione di risorse e brand, esportazioni e commenti, tramite un solo server MCP.",
  "marketplace.plugin.canva.prompt.recentDesign": "Mostrami il design Canva che ho modificato più di recente.",
  "marketplace.plugin.canva.prompt.socialResize":
    "Ridimensiona il mio poster di lancio per Instagram ed esporta entrambi in PNG.",
  "marketplace.plugin.canva.prompt.deckFromNotes":
    "Trasforma queste note di rilascio in una presentazione Canva di sei slide.",
  "marketplace.plugin.linear.tagline": "Issue e triage dei progetti",
  "marketplace.plugin.linear.description":
    "Linear permette agli agenti di elencare le issue assegnate, fare il triage del backlog, aggiornare gli stati e preparare nuove issue nel workspace a cui appartiene l'account collegato. Ogni utente accede al proprio account Linear dal browser.",
  "marketplace.plugin.linear.app":
    "Ricerca di issue, triage, aggiornamento degli stati e creazione di issue, tramite il server MCP di Linear con accesso dal browser.",
  "marketplace.plugin.linear.prompt.myWeek": "Cosa mi è stato assegnato questa settimana?",
  "marketplace.plugin.linear.prompt.backlog":
    "Fai il triage del backlog: cosa è fermo da tempo, bloccato o senza responsabile?",
  "marketplace.plugin.linear.prompt.newIssue":
    "Apri una issue per il crash nella coda di sincronizzazione, con i passaggi per riprodurlo.",
  "marketplace.plugin.notion.tagline": "Documenti e knowledge base",
  "marketplace.plugin.notion.description":
    "Notion permette agli agenti di leggere e scrivere pagine, cercare nel workspace e tenere note di riunione e specifiche dove il team già lavora. Ogni utente accede al proprio account Notion dal browser.",
  "marketplace.plugin.notion.app":
    "Ricerca, lettura e scrittura di pagine e navigazione nel workspace, tramite il server MCP di Notion con accesso dal browser.",
  "marketplace.plugin.notion.prompt.findSpec": "Trova le specifiche di lancio attuali e riassumi le questioni aperte.",
  "marketplace.plugin.notion.prompt.meetingNotes":
    "Trasforma questi punti in una nota di riunione strutturata nello spazio del mio team.",
  "marketplace.plugin.notion.prompt.updateDoc":
    "Aggiorna il documento di onboarding con la nuova checklist di rilascio.",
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
  "marketplace.plugin.figma.tagline": "Design e prototipi",
  "marketplace.plugin.figma.description":
    "Figma permette agli agenti di leggere i file di design, ispezionare componenti, stili e variabili e passare le specifiche di produzione agli sviluppatori. Si collega al server MCP dell'app desktop di Figma, su questo computer. Il server può solo leggere i design; il supporto alla scrittura è in sviluppo.",
  "marketplace.plugin.figma.app":
    "Contesto di design, metadati, variabili e screenshot, tramite il server MCP dell'app desktop di Figma. Per ora in sola lettura.",
  "marketplace.plugin.figma.prompt.handoff":
    "Prepara la consegna del file checkout: elenca schermate, componenti e stili.",
  "marketplace.plugin.figma.prompt.audit": "Controlla questo file per trovare incoerenze di spaziatura e colori.",
  "marketplace.plugin.figma.prompt.assets": "Estrai le icone di marketing a 2x per il bundle dell'app.",
  "marketplace.plugin.paper.tagline": "Tela di design basata su HTML e CSS",
  "marketplace.plugin.paper.description":
    "Paper permette agli agenti di leggere e scrivere il file di design aperto in Paper Desktop: ispezionare artboard, selezioni, stili calcolati, JSX e token, e creare o modificare frame, testi e stili. Installa Paper Desktop, aprilo una volta e apri un file prima di iniziare. OpenBot avvia la CLI di Paper che Paper Desktop installa. Paper non richiede chiavi. I tool di scrittura modificano il file aperto, quindi controlla ogni scrittura prima di approvarla.",
  "marketplace.plugin.paper.app":
    "Legge e scrive il file aperto in Paper Desktop, tramite il server MCP locale che la CLI di Paper inoltra. Richiede Paper Desktop con un file aperto.",
  "marketplace.plugin.paper.prompt.implement":
    "Implementa il frame Paper selezionato in questo codice, seguendo le nostre convenzioni.",
  "marketplace.plugin.paper.prompt.codeToDesign":
    "Usa gli stili di questo repository e progetta una pagina delle impostazioni in Paper.",
  "marketplace.plugin.paper.prompt.tokens":
    "Elenca i design token del file Paper aperto e confrontali con il nostro tema.",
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
  "marketplace.plugin.sentry.tagline": "Errori e triage dei crash",
  "marketplace.plugin.sentry.description":
    "Sentry permette agli agenti di cercare gli errori recenti, ispezionare stack trace e versioni coinvolte e riassumere cosa si è rotto dopo un deploy. Ogni utente accede al proprio account Sentry dal browser.",
  "marketplace.plugin.sentry.app":
    "Ricerca di errori, ispezione delle issue e salute delle versioni, tramite il server MCP di Sentry con accesso dal browser.",
  "marketplace.plugin.sentry.prompt.newErrors": "Quali nuovi errori sono comparsi dal deploy di ieri?",
  "marketplace.plugin.sentry.prompt.topCrash":
    "Spiega il crash principale del progetto mobile e la sua causa probabile.",
  "marketplace.plugin.sentry.prompt.releaseHealth": "Quanto è stabile la versione attuale rispetto alla precedente?",
  "marketplace.plugin.gitlab.tagline": "Issue, merge request e pipeline",
  "marketplace.plugin.gitlab.description":
    "GitLab permette agli agenti di cercare progetti, leggere e creare issue, revisionare e aggiornare merge request, leggere file e commit del repository e controllare pipeline e job CI su GitLab.com. Ogni utente accede al proprio account GitLab dal browser. Gli agenti hanno gli stessi permessi dell'utente: possono fare push di commit, modificare issue e merge request ed eseguirne il merge. Per un GitLab self-hosted, aggiungi un server MCP con il tuo indirizzo GitLab seguito da /api/v4/mcp nelle impostazioni dei server MCP e accedi da lì.",
  "marketplace.plugin.gitlab.app":
    "Progetti, issue, merge request, repository e pipeline CI, tramite il server MCP di GitLab con accesso dal browser.",
  "marketplace.plugin.gitlab.prompt.reviewQueue": "Quali merge request aspettano la mia revisione?",
  "marketplace.plugin.gitlab.prompt.failedPipeline": "Perché è fallita l'ultima pipeline sul branch predefinito?",
  "marketplace.plugin.gitlab.prompt.newIssue":
    "Apri una issue per il crash nella coda di sincronizzazione, con i passaggi per riprodurlo.",
  "marketplace.plugin.vercel.tagline": "Deploy, log di build e progetti",
  "marketplace.plugin.vercel.description":
    "Vercel consente agli agenti di elencare i progetti e i deploy recenti, leggere i log di build e di runtime e capire perché una build non è riuscita. Ogni utente accede al proprio account Vercel dal browser e sceglie i team che gli agenti possono usare. In quei team gli agenti hanno gli stessi permessi dell'account dell'utente. Possono anche modificare variabili d'ambiente, domini, record DNS e deploy, e acquistare domini.",
  "marketplace.plugin.vercel.app":
    "Progetti, deploy, log di build e di runtime, tramite il server MCP di Vercel con accesso dal browser.",
  "marketplace.plugin.vercel.prompt.failedBuild": "Perché l'ultimo deploy di produzione non è riuscito?",
  "marketplace.plugin.vercel.prompt.recentDeployments": "Elenca i deploy di oggi e il loro stato.",
  "marketplace.plugin.vercel.prompt.runtimeErrors": "Quali route hanno avuto errori di runtime nell'ultima ora?",
  "marketplace.plugin.cloudflare.tagline": "Workers, DNS, storage e log",
  "marketplace.plugin.cloudflare.description":
    "Cloudflare consente agli agenti di elencare e gestire Workers, record DNS, R2, D1 e KV tramite l'API di Cloudflare, interrogare i log dei Workers e cercare nella documentazione di Cloudflare. Ogni utente accede al proprio account Cloudflare dal browser. Nella pagina di consenso di Cloudflare, scegli Read only: con l'opzione predefinita, Minimal, gli agenti non vedono Workers, log né record DNS. Con i permessi di scrittura, gli agenti possono distribuire ed eliminare Workers, modificare i record DNS e cambiare altre impostazioni dell'account.",
  "marketplace.plugin.cloudflare.app":
    "Workers, DNS, storage e log, tramite il server MCP dell'API di Cloudflare con accesso dal browser.",
  "marketplace.plugin.cloudflare.prompt.workers": "Quali Workers sono distribuiti nel mio account Cloudflare?",
  "marketplace.plugin.cloudflare.prompt.errors": "Quali Workers di Cloudflare hanno registrato errori nell'ultima ora?",
  "marketplace.plugin.cloudflare.prompt.dns": "Elenca i record DNS di ogni zona del mio account Cloudflare.",
  "marketplace.plugin.supabase.tagline": "Database, log ed edge function",
  "marketplace.plugin.supabase.description":
    "Supabase consente agli agenti di elencare i progetti, eseguire SQL, leggere gli schemi delle tabelle e i log, controllare i suggerimenti di sicurezza e prestazioni degli advisor, gestire edge function e branch e cercare nella documentazione di Supabase. Ogni utente accede al proprio account Supabase dal browser e sceglie un'organizzazione. Gli agenti hanno accesso completo: possono eseguire SQL che modifica o elimina dati, applicare migrazioni, distribuire edge function e creare o mettere in pausa progetti.",
  "marketplace.plugin.supabase.app":
    "Database, log ed edge function, tramite il server MCP di Supabase con accesso dal browser.",
  "marketplace.plugin.supabase.prompt.projects": "Quali progetti ci sono nella mia organizzazione Supabase?",
  "marketplace.plugin.supabase.prompt.tables": "Elenca le tabelle e le colonne del mio database Supabase.",
  "marketplace.plugin.supabase.prompt.errors": "Quali errori ha registrato il mio progetto Supabase nell'ultima ora?",
  "marketplace.plugin.context7.tagline": "Documentazione aggiornata delle librerie",
  "marketplace.plugin.context7.description":
    "Context7 recupera la documentazione e i riferimenti API aggiornati di librerie e framework, così le risposte usano la versione che il progetto usa davvero. Non servono né un account né una chiave.",
  "marketplace.plugin.context7.app":
    "Ricerca nella documentazione aggiornata delle librerie, tramite il server MCP di Context7 senza accesso.",
  "marketplace.plugin.context7.prompt.apiCheck": "Qual è l'API attuale per le liste virtualizzate in questo framework?",
  "marketplace.plugin.context7.prompt.migrate": "Cosa è cambiato tra la v2 e la v3 di questo router?",
  "marketplace.plugin.context7.prompt.example": "Mostrami un esempio aggiornato di upload di file autenticato.",
  "marketplace.plugin.stripe.tagline": "Pagamenti e controllo della fatturazione",
  "marketplace.plugin.stripe.description":
    "Stripe permette agli agenti di cercare pagamenti, clienti e fatture e di preparare link di pagamento, nell'account a cui l'utente collegato ha accesso. Ogni utente accede al proprio account Stripe dal browser.",
  "marketplace.plugin.stripe.app":
    "Ricerca di pagamenti, clienti e fatture, tramite il server MCP di Stripe con accesso dal browser.",
  "marketplace.plugin.stripe.prompt.payment": "Cerca questo pagamento e spiega perché è fallito.",
  "marketplace.plugin.stripe.prompt.customer": "Riassumi le fatture di questo cliente e il saldo da pagare.",
  "marketplace.plugin.stripe.prompt.link": "Prepara un link di pagamento per il piano Pro a 49 al mese.",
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
  "marketplace.plugin.posthog.tagline": "Analisi di prodotto e flag",
  "marketplace.plugin.posthog.description":
    "PostHog permette agli agenti di interrogare eventi e funnel, ispezionare i feature flag e riassumere cosa è cambiato dopo un rilascio. Una chiave API personale, presa dalle impostazioni del progetto, va in un unico header Authorization.",
  "marketplace.plugin.posthog.app":
    "Accesso a eventi, funnel e feature flag, tramite il server MCP di PostHog con una chiave API personale.",
  "marketplace.plugin.posthog.prompt.funnel": "Com'è andato il funnel di iscrizione negli ultimi 14 giorni?",
  "marketplace.plugin.posthog.prompt.flag": "Quali feature flag sono attivi per questo utente?",
  "marketplace.plugin.posthog.prompt.release": "L'attivazione è cambiata dopo il rilascio della settimana scorsa?",
  "marketplace.plugin.airtable.tagline": "Base e record",
  "marketplace.plugin.airtable.description":
    "Airtable permette agli agenti di elencare le base, leggere e aggiornare i record e riassumere il contenuto delle tabelle. Una chiave API presa dalla pagina dell'account viene passata al server locale come variabile d'ambiente.",
  "marketplace.plugin.airtable.app":
    "Elenco delle base e accesso ai record, tramite un server MCP locale con una chiave API di Airtable.",
  "marketplace.plugin.airtable.prompt.bases": "A quali base ho accesso?",
  "marketplace.plugin.airtable.prompt.records": "Riassumi la tabella del tracker di lancio.",
  "marketplace.plugin.airtable.prompt.update": "Segna come completate le funzioni rilasciate nella base della roadmap.",
  "marketplace.plugin.firecrawl.tagline": "Estrazione dal web e ricerca",
  "marketplace.plugin.firecrawl.description":
    "Firecrawl permette agli agenti di fare scraping di pagine, estrarre dati strutturati e cercare sul web con una sola API. Una chiave API presa dalla dashboard di Firecrawl viene passata al server locale come variabile d'ambiente.",
  "marketplace.plugin.firecrawl.app":
    "Scraping di pagine, estrazione e ricerca sul web, tramite un server MCP locale con una chiave API di Firecrawl.",
  "marketplace.plugin.firecrawl.prompt.scrape": "Estrai la tabella dei prezzi da questa pagina come dati strutturati.",
  "marketplace.plugin.firecrawl.prompt.research":
    "Fai una ricerca sui prezzi dei concorrenti e cita ogni pagina fonte.",
  "marketplace.plugin.firecrawl.prompt.monitor": "Cosa è cambiato questo mese nella nostra pagina del changelog?",
  "marketplace.plugin.braveSearch.tagline": "Ricerca web privata",
  "marketplace.plugin.braveSearch.description":
    "Brave Search permette agli agenti di cercare sul web e tra i risultati locali senza tracciamento. Una chiave API presa dalla dashboard di Brave Search API viene passata al server locale come variabile d'ambiente.",
  "marketplace.plugin.braveSearch.app":
    "Ricerca web e locale, tramite un server MCP locale con una chiave API di Brave.",
  "marketplace.plugin.braveSearch.prompt.search": "Cosa dicono i recensori di questa versione del framework?",
  "marketplace.plugin.braveSearch.prompt.news": "Trova gli annunci di oggi per quest'area di prodotto.",
  "marketplace.plugin.braveSearch.prompt.compare": "Confronta questi due fornitori citando le fonti.",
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
  "marketplace.plugin.resend.tagline": "Email transazionali",
  "marketplace.plugin.resend.description":
    "Resend permette agli agenti di inviare email transazionali e controllarne la consegna con una sola API. Una chiave API presa dalla dashboard di Resend viene passata al server locale come variabile d'ambiente.",
  "marketplace.plugin.resend.app":
    "Invio di email e controllo della consegna, tramite un server MCP locale con una chiave API di Resend.",
  "marketplace.plugin.resend.prompt.send": "Invia la bozza dell'annuncio di lancio alla lista beta.",
  "marketplace.plugin.resend.prompt.status": "L'email della fattura è arrivata al cliente?",
  "marketplace.plugin.resend.prompt.template":
    "Prepara una bozza di email per reimpostare la password nel nuovo flusso.",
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
  "marketplace.plugin.trypost.tagline": "Programmazione dei social media",
  "marketplace.plugin.trypost.description":
    "TryPost permette agli agenti di elencare i tuoi canali collegati e di scrivere, programmare, mettere in coda e pubblicare post su X, LinkedIn, Instagram, Facebook, TikTok, YouTube, Threads, Bluesky, Mastodon, Pinterest e altri. Gli agenti possono anche leggere le statistiche, gestire idee e approvazioni e impostare gli orari di pubblicazione. Accedi al tuo account TryPost nel browser e scegli un workspace. Gli agenti possono pubblicare un post subito, quindi controlla ogni post prima di approvarlo.",
  "marketplace.plugin.trypost.app":
    "Canali, post, coda, idee e statistiche, tramite il server MCP di TryPost con accesso dal browser.",
  "marketplace.plugin.trypost.prompt.week": "Quali post sono programmati per questa settimana?",
  "marketplace.plugin.trypost.prompt.draft":
    "Scrivi una bozza di post LinkedIn sulla nostra nuova versione, ma non programmarlo.",
  "marketplace.plugin.trypost.prompt.analytics": "Quali dei miei post del mese scorso hanno avuto più interazioni?",
  "marketplace.plugin.composio.tagline": "Gmail, Slack, GitHub e oltre 1.000 altre app",
  "marketplace.plugin.composio.description":
    "Composio collega i tuoi agenti a Gmail, Slack, GitHub e oltre 1.000 altre app tramite un solo server MCP. Accedi con il tuo account Composio. Quando un agente ha bisogno di un'app, ti chiede di collegarla.",
  "marketplace.plugin.composio.app":
    "Le app che colleghi nel tuo account Composio. Un agente ti chiede di collegare un'app quando ne ha bisogno.",
  "marketplace.plugin.composio.prompt.inbox": "Riassumi le mie email non lette e prepara le risposte a quelle urgenti.",
  "marketplace.plugin.composio.prompt.handoff":
    "Pubblica nel canale del nostro team un riassunto di questa pull request.",
  "marketplace.plugin.composio.prompt.apps": "Quali app e azioni puoi usare tramite Composio?",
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
  "marketplace.plugin.clickup.tagline": "Attività, documenti e aggiornamenti del team",
  "marketplace.plugin.clickup.description":
    "ClickUp permette agli agenti di cercare attività, documenti, commenti e chat, creare e aggiornare attività, liste e documenti, pubblicare commenti, inviare messaggi in chat e registrare il tempo. Ogni utente accede al proprio account ClickUp dal browser. Gli agenti hanno gli stessi permessi dell'utente. Possono spostare attività nel cestino ed eliminare commenti.",
  "marketplace.plugin.clickup.app":
    "Attività, documenti, commenti, chat e registrazione del tempo, tramite il server MCP di ClickUp con accesso dal browser.",
  "marketplace.plugin.clickup.prompt.findTasks": "Trova le mie attività ClickUp aperte in scadenza questa settimana.",
  "marketplace.plugin.clickup.prompt.createTask": "Crea un'attività ClickUp con queste azioni e assegnala a me.",
  "marketplace.plugin.clickup.prompt.summarizeDoc":
    "Trova l'ultimo aggiornamento del progetto in ClickUp e riassumi le domande aperte.",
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
  "marketplace.plugin.mem0.tagline": "Livello di memoria per agenti IA",
  "marketplace.plugin.mem0.description":
    "Mem0 dà agli agenti una memoria a lungo termine nel tuo account Mem0. Gli agenti aggiungono fatti e preferenze, li cercano per significato e li aggiornano o li eliminano. Gli altri strumenti IA che colleghi a Mem0 condividono gli stessi ricordi. Per fare di Mem0 l'unica memoria di un agente, disattiva la memoria di OpenBot nelle impostazioni dell'agente. Ciò che gli agenti salvano va nel tuo account Mem0.",
  "marketplace.plugin.mem0.app":
    "Aggiungi, cerca, aggiorna ed elimina ricordi nel tuo account Mem0 tramite il server MCP di Mem0 con accesso dal browser.",
  "marketplace.plugin.mem0.prompt.recall": "Cerca in Mem0 cosa sai dei miei progetti attuali prima di iniziare.",
  "marketplace.plugin.mem0.prompt.save":
    "Aggiungi a Mem0 che preferisco aggiornamenti di stato brevi, con le domande aperte all'inizio.",
  "marketplace.plugin.mem0.prompt.clean":
    "Elenca i miei ricordi Mem0 sul vecchio ufficio ed elimina quelli non più aggiornati.",
  "marketplace.plugin.appsignal.tagline": "Errori, prestazioni e log",
  "marketplace.plugin.appsignal.description":
    "AppSignal permette agli agenti di cercare incidenti di errore e stack trace, trovare azioni e trace lente, leggere log, metriche, check-in e monitor di uptime, e creare dashboard. Ogni utente accede al proprio account AppSignal dal browser. L'accesso dà tutti gli strumenti di lettura e scrittura, quindi gli agenti possono anche cambiare stato, gravità e assegnatario di un incidente e aggiungere note.",
  "marketplace.plugin.appsignal.app":
    "Incidenti di errore, prestazioni, log, metriche e dashboard, tramite il server MCP di AppSignal con accesso dal browser.",
  "marketplace.plugin.appsignal.prompt.newErrors":
    "Quali nuovi errori ha avuto la mia app in produzione dall'ultimo deploy?",
  "marketplace.plugin.appsignal.prompt.slowActions": "Quali azioni sono state le più lente questa settimana, e perché?",
  "marketplace.plugin.appsignal.prompt.uptime": "Qualche monitor di uptime o check-in è fallito nelle ultime 24 ore?",
  "marketplace.plugin.cloud66.tagline": "Applicazioni, deploy e server",
  "marketplace.plugin.cloud66.description":
    "Cloud 66 permette agli agenti di elencare account, applicazioni, server e cloud, leggere i deploy e i loro log, avviare deploy, gestire i profili di deploy e creare cluster Deploy v3. Ogni utente accede al proprio account Cloud 66 dal browser e sceglie i permessi nella pagina di consenso. Gli agenti non possono fare più di quanto consente il ruolo dell'utente in Cloud 66. Fare deploy e creare server può costare denaro. Per eliminare un'applicazione o un profilo di deploy, o per aggiungere un cloud, Cloud 66 chiede all'agente di mostrare un link di conferma. Se la chat non può mostrarlo, fai queste azioni nella dashboard di Cloud 66.",
  "marketplace.plugin.cloud66.app":
    "Applicazioni, deploy, server, cloud e cluster, tramite il server MCP di Cloud 66 con accesso dal browser.",
  "marketplace.plugin.cloud66.prompt.applications": "Quali applicazioni ci sono nei miei account Cloud 66?",
  "marketplace.plugin.cloud66.prompt.failedDeploy": "Perché è fallito l'ultimo deploy della mia app? Leggi i suoi log.",
  "marketplace.plugin.cloud66.prompt.deploy":
    "Fai il deploy della mia applicazione di staging e dimmi quando è finito.",
  "marketplace.plugin.openpanel.tagline": "Analisi web e di prodotto open source",
  "marketplace.plugin.openpanel.description":
    "OpenPanel permette agli agenti di interrogare eventi, sessioni, profili, funnel, retention, pagine principali e referrer, e di leggere dashboard e report in OpenPanel. Un client di lettura vede un solo progetto. Un client root vede tutti i progetti dell'organizzazione e può anche modificare dashboard e report. Il token MCP di Settings → API Clients va in un solo header Authorization.",
  "marketplace.plugin.openpanel.app":
    "Eventi, sessioni, profili, funnel, retention e dashboard, tramite il server MCP di OpenPanel con un token MCP.",
  "marketplace.plugin.openpanel.prompt.overview":
    "Quanti visitatori e sessioni abbiamo avuto negli ultimi 7 giorni, rispetto alla settimana prima?",
  "marketplace.plugin.openpanel.prompt.funnel":
    "Mostrami il funnel di registrazione degli ultimi 30 giorni e il passaggio con il calo maggiore.",
  "marketplace.plugin.openpanel.prompt.retention":
    "Qual è la retention settimanale degli utenti che si sono registrati questo mese?",
  "marketplace.plugin.bulkpublish.tagline": "Pianificazione dei social media",
  "marketplace.plugin.bulkpublish.description":
    "BulkPublish permette agli agenti di elencare i tuoi canali social collegati, caricare immagini e video, e preparare, pianificare o pubblicare post su 15 reti, come Instagram, TikTok, YouTube, LinkedIn, X e Pinterest. Gli agenti possono anche leggere le analisi dei post, e leggere e rispondere a commenti, messaggi diretti e recensioni nella Inbox. Accedi al tuo account BulkPublish dal browser. Gli agenti possono pubblicare un post subito, quindi controlla ogni post prima di approvarlo.",
  "marketplace.plugin.bulkpublish.app":
    "Canali, post, contenuti multimediali, analisi e Inbox, tramite il server MCP di BulkPublish con accesso dal browser.",
  "marketplace.plugin.bulkpublish.prompt.channels": "Quali canali social sono collegati a BulkPublish?",
  "marketplace.plugin.bulkpublish.prompt.week": "Quali post sono pianificati per la prossima settimana?",
  "marketplace.plugin.bulkpublish.prompt.draft":
    "Prepara una bozza di post LinkedIn sulla nostra nuova versione, ma non pianificarlo.",
  "marketplace.plugin.1inch.tagline": "Documentazione API ed esempi SDK",
  "marketplace.plugin.1inch.description":
    "1inch permette agli agenti di cercare nella documentazione della 1inch Business API e di leggere esempi di codice SDK per swap, ordini limite e altre integrazioni. La ricerca nella documentazione e gli esempi SDK non richiedono né account né chiave.",
  "marketplace.plugin.1inch.app":
    "Ricerca nella documentazione 1inch ed esempi SDK, tramite il server MCP di 1inch senza accesso.",
  "marketplace.plugin.1inch.prompt.swapApi":
    "Come ottengo una quotazione di swap con l'API 1inch? Mostrami i parametri della richiesta.",
  "marketplace.plugin.1inch.prompt.sdkExample": "Mostrami l'esempio SDK per creare un ordine limite.",
  "marketplace.plugin.1inch.prompt.chains": "Quali chain supporta la Swap API di 1inch?",
  "marketplace.plugin.21st.tagline": "Catalogo di componenti UI React",
  "marketplace.plugin.21st.description":
    "21st permette agli agenti di cercare in un catalogo di componenti UI React e di aggiungere al progetto i componenti scelti. Ogni utente accede al proprio account 21st dal browser.",
  "marketplace.plugin.21st.app":
    "Ricerca e installazione di componenti UI, tramite il server MCP di 21st con accesso dal browser.",
  "marketplace.plugin.21st.prompt.pricingTable": "Trova un componente tabella prezzi adatto a questa landing page.",
  "marketplace.plugin.21st.prompt.navbar": "Aggiungi all'header un componente barra di navigazione responsive.",
  "marketplace.plugin.21st.prompt.compare": "Mostrami tre componenti date picker e confronta le loro props.",
  "marketplace.plugin.2chat.tagline": "WhatsApp, SMS e voce",
  "marketplace.plugin.2chat.description":
    "2Chat permette agli agenti di leggere conversazioni WhatsApp e SMS, cercare e aggiungere contatti, e preparare risposte sui numeri 2Chat dell'account collegato. Ogni utente accede al proprio account 2Chat dal browser.",
  "marketplace.plugin.2chat.app":
    "Strumenti per WhatsApp, SMS, contatti e chiamate, tramite il server MCP di 2Chat con accesso dal browser.",
  "marketplace.plugin.2chat.prompt.unread": "Riassumi le conversazioni WhatsApp che non hanno ancora una risposta.",
  "marketplace.plugin.2chat.prompt.contact":
    "Aggiungi un contatto per Ana Ruiz con il suo numero di telefono e la sua azienda.",
  "marketplace.plugin.2chat.prompt.draftReply":
    "Prepara una risposta all'ultimo messaggio di questo cliente sulla data di consegna.",
  "marketplace.plugin.adobeAnalytics.tagline": "Report e segmenti di web analytics",
  "marketplace.plugin.adobeAnalytics.description":
    "Adobe Analytics permette agli agenti di trovare report suite, dimensioni, metriche, segmenti e progetti Workspace, ed eseguire report in classifica e di tendenza. Ogni utente accede con il proprio Adobe ID dal browser e sceglie un'organizzazione. Un amministratore Adobe deve prima dare all'account MCP Read-only Access o MCP Full Access. Con MCP Full Access, gli agenti possono anche creare e aggiornare segmenti, metriche calcolate, intervalli di date e progetti Workspace.",
  "marketplace.plugin.adobeAnalytics.app":
    "Report suite, report, segmenti e progetti Workspace, tramite il server MCP di Adobe con accesso dal browser.",
  "marketplace.plugin.adobeAnalytics.prompt.topPages": "Quali pagine hanno avuto più visite la settimana scorsa?",
  "marketplace.plugin.adobeAnalytics.prompt.trend":
    "Mostrami gli ordini giornalieri di questo mese e confrontali con il mese scorso.",
  "marketplace.plugin.adobeAnalytics.prompt.segment":
    "Quali segmenti abbiamo per i visitatori da mobile, e come sono definiti?",
  "marketplace.plugin.adspirer.tagline": "Report sulle campagne pubblicitarie",
  "marketplace.plugin.adspirer.description":
    "Adspirer permette agli agenti di leggere le prestazioni delle campagne e preparare modifiche alle campagne negli account Google Ads, Meta Ads, LinkedIn Ads e TikTok Ads che l'utente collega in Adspirer. Ogni utente accede al proprio account Adspirer dal browser.",
  "marketplace.plugin.adspirer.app":
    "Report sugli account pubblicitari e gestione delle campagne, tramite il server MCP di Adspirer con accesso dal browser.",
  "marketplace.plugin.adspirer.prompt.weekly":
    "Come sono andate le mie campagne Google Ads la settimana scorsa rispetto alla settimana prima?",
  "marketplace.plugin.adspirer.prompt.waste": "Quali parole chiave hanno speso di più questo mese senza conversioni?",
  "marketplace.plugin.adspirer.prompt.draftAds":
    "Scrivi tre nuovi titoli di annuncio per la campagna dei saldi di primavera.",
  "marketplace.plugin.affinity.tagline": "CRM relazionale per chi chiude accordi",
  "marketplace.plugin.affinity.description":
    "Affinity permette agli agenti di cercare persone, aziende e opportunità, leggere note e cronologia delle interazioni, e aggiornare le liste nel CRM dell'account collegato. Ogni utente accede al proprio account Affinity dal browser.",
  "marketplace.plugin.affinity.app":
    "Ricerca nel CRM, note e aggiornamenti delle liste, tramite il server MCP di Affinity con accesso dal browser.",
  "marketplace.plugin.affinity.prompt.whoKnows": "Chi nel mio team ha il legame più forte con questa azienda?",
  "marketplace.plugin.affinity.prompt.pipeline":
    "Riassumi le trattative della mia lista pipeline che non hanno avuto contatti da 30 giorni.",
  "marketplace.plugin.affinity.prompt.meetingPrep":
    "Prepara un profilo di questo fondatore dalle nostre note e dalle email passate.",
  "marketplace.plugin.agentmail.tagline": "Caselle email per agenti",
  "marketplace.plugin.agentmail.description":
    "AgentMail permette agli agenti di creare caselle email, leggere le conversazioni, e scrivere e inviare messaggi da quelle caselle. Ogni utente accede al proprio account AgentMail dal browser.",
  "marketplace.plugin.agentmail.app":
    "Strumenti per caselle, conversazioni e messaggi, tramite il server MCP di AgentMail con accesso dal browser.",
  "marketplace.plugin.agentmail.prompt.newInbox": "Crea una casella per l'agente di supporto.",
  "marketplace.plugin.agentmail.prompt.summarize": "Riassumi le conversazioni non lette nella casella del supporto.",
  "marketplace.plugin.agentmail.prompt.draft":
    "Prepara una risposta all'ultimo messaggio della conversazione sulla fatturazione.",
  "marketplace.plugin.ahrefs.tagline": "Dati SEO e parole chiave",
  "marketplace.plugin.ahrefs.description":
    "Ahrefs permette agli agenti di analizzare parole chiave, backlink, traffico organico e siti concorrenti con i dati di Ahrefs. Ogni utente accede al proprio account Ahrefs dal browser.",
  "marketplace.plugin.ahrefs.app":
    "Analisi di parole chiave, backlink e siti, tramite il server MCP di Ahrefs con accesso dal browser.",
  "marketplace.plugin.ahrefs.prompt.keywords":
    "Trova parole chiave a bassa difficoltà sulle macchine da caffè espresso per la casa.",
  "marketplace.plugin.ahrefs.prompt.competitors": "Quali pagine portano più traffico organico a questo concorrente?",
  "marketplace.plugin.ahrefs.prompt.backlinks": "Elenca i nuovi backlink al nostro sito degli ultimi 30 giorni.",
  "marketplace.plugin.airwallex.tagline": "Conti e carte aziendali",
  "marketplace.plugin.airwallex.description":
    "Airwallex permette agli agenti di leggere saldi e transazioni, creare report sul flusso di cassa, creare beneficiari ed emettere carte nell'account di produzione dell'utente collegato. Ogni utente accede al proprio account Airwallex dal browser.",
  "marketplace.plugin.airwallex.app":
    "Saldi, transazioni, report, beneficiari e carte, tramite il server MCP di Airwallex con accesso dal browser.",
  "marketplace.plugin.airwallex.prompt.balances": "Quali sono oggi i miei saldi in ogni valuta?",
  "marketplace.plugin.airwallex.prompt.cashflow": "Crea un report sul flusso di cassa del mese scorso.",
  "marketplace.plugin.airwallex.prompt.cardSpend": "Quali carte hanno speso di più in questo trimestre?",
  "marketplace.plugin.akiflow.tagline": "Attività e pianificazione del calendario",
  "marketplace.plugin.akiflow.description":
    "Akiflow permette agli agenti di leggere e aggiungere attività, pianificare la giornata e controllare gli eventi del calendario nell'account collegato. Ogni utente accede al proprio account Akiflow dal browser.",
  "marketplace.plugin.akiflow.app":
    "Strumenti per attività, calendario e pianificazione, tramite il server MCP di Akiflow con accesso dal browser.",
  "marketplace.plugin.akiflow.prompt.today": "Cosa c'è nel mio piano di oggi?",
  "marketplace.plugin.akiflow.prompt.addTask":
    "Aggiungi un'attività per rivedere la bozza del contratto venerdì mattina.",
  "marketplace.plugin.akiflow.prompt.freeTime": "Quando ho due ore libere questa settimana per lavorare in profondità?",
  "marketplace.plugin.aleph.tagline": "Dati finanziari per l'FP&A",
  "marketplace.plugin.aleph.description":
    "Aleph permette agli agenti di interrogare i dati finanziari, i report e i modelli del workspace Aleph dell'utente collegato. Ogni utente accede al proprio account Aleph dal browser.",
  "marketplace.plugin.aleph.app":
    "Interrogazione di dati finanziari e report, tramite il server MCP di Aleph con accesso dal browser.",
  "marketplace.plugin.aleph.prompt.variance": "Spiega lo scostamento tra budget e consuntivo dell'ultimo trimestre.",
  "marketplace.plugin.aleph.prompt.burn": "Qual è il nostro burn rate mensile degli ultimi sei mesi?",
  "marketplace.plugin.aleph.prompt.boardSummary":
    "Scrivi una bozza di riepilogo delle tendenze di ricavi e margini per la documentazione del consiglio.",
  "marketplace.plugin.algolia.tagline": "Gestione degli indici di ricerca",
  "marketplace.plugin.algolia.description":
    "Algolia permette agli agenti di cercare negli indici, leggere e aggiornare le impostazioni degli indici e controllare le analisi di ricerca nelle applicazioni a cui l'utente collegato può accedere. Ogni utente accede al proprio account Algolia dal browser.",
  "marketplace.plugin.algolia.app":
    "Ricerca negli indici, impostazioni e analisi, tramite il server MCP di Algolia con accesso dal browser.",
  "marketplace.plugin.algolia.prompt.noResults": "Quali ricerche non hanno dato risultati la settimana scorsa?",
  "marketplace.plugin.algolia.prompt.settings":
    "Mostrami gli attributi ricercabili e le impostazioni di ranking dell'indice products.",
  "marketplace.plugin.algolia.prompt.testQuery": "Cerca 'running shoes' nell'indice products e spiegami il ranking.",
  "marketplace.plugin.allo.tagline": "Telefono e SMS aziendali",
  "marketplace.plugin.allo.description":
    "Allo permette agli agenti di leggere trascrizioni di chiamate e SMS, cercare e aggiornare contatti, e preparare messaggi di testo nel workspace collegato. Ogni utente accede al proprio account Allo dal browser.",
  "marketplace.plugin.allo.app":
    "Strumenti per chiamate, SMS e contatti, tramite il server MCP di Allo con accesso dal browser.",
  "marketplace.plugin.allo.prompt.missed":
    "Quali chiamate ho perso oggi, e cosa volevano le persone che hanno chiamato?",
  "marketplace.plugin.allo.prompt.transcript": "Riassumi la mia ultima chiamata con questo cliente.",
  "marketplace.plugin.allo.prompt.contact": "Aggiorna il contatto di Tom Becker con il nome della sua nuova azienda.",
  "marketplace.plugin.alphavantage.tagline": "Dati su azioni e mercati",
  "marketplace.plugin.alphavantage.description":
    "Alpha Vantage permette agli agenti di cercare prezzi di azioni, dati fondamentali delle aziende, tassi forex e crypto, indicatori economici e indicatori tecnici. Ogni utente accede al proprio account Alpha Vantage dal browser.",
  "marketplace.plugin.alphavantage.app":
    "Prezzi di mercato, dati fondamentali e indicatori, tramite il server MCP di Alpha Vantage con accesso dal browser.",
  "marketplace.plugin.alphavantage.prompt.quote": "Qual è l'ultimo prezzo di MSFT e la sua variazione giornaliera?",
  "marketplace.plugin.alphavantage.prompt.earnings":
    "Confronta gli utili degli ultimi quattro trimestri di AAPL e GOOGL.",
  "marketplace.plugin.alphavantage.prompt.rsi": "Mostrami l'RSI a 14 giorni di NVDA nell'ultimo mese.",
  "marketplace.plugin.amplemarket.tagline": "Prospecting e arricchimento per le vendite",
  "marketplace.plugin.amplemarket.description":
    "Amplemarket permette agli agenti di trovare e analizzare lead, arricchire aziende e contatti, controllare l'attività di outreach e aggiungere lead alle liste nell'account collegato. Ogni utente accede al proprio account Amplemarket dal browser.",
  "marketplace.plugin.amplemarket.app":
    "Ricerca di lead, arricchimento e dati di outreach, tramite il server MCP di Amplemarket con accesso dal browser.",
  "marketplace.plugin.amplemarket.prompt.findLeads":
    "Trova responsabili finanziari di aziende di logistica in Germania con da 200 a 1.000 dipendenti.",
  "marketplace.plugin.amplemarket.prompt.account":
    "Analizza questa azienda: stack tecnologico, assunzioni recenti e finanziamenti.",
  "marketplace.plugin.amplemarket.prompt.touchpoints":
    "Quali sono stati i nostri contatti passati con questo indirizzo email?",
  "marketplace.plugin.amplitude.tagline": "Analisi di prodotto",
  "marketplace.plugin.amplitude.description":
    "Amplitude permette agli agenti di interrogare eventi, grafici, dashboard ed esperimenti nei progetti a cui l'utente collegato può accedere. Ogni utente accede al proprio account Amplitude dal browser.",
  "marketplace.plugin.amplitude.app":
    "Interrogazioni e grafici di analisi di prodotto, tramite il server MCP di Amplitude con accesso dal browser.",
  "marketplace.plugin.amplitude.prompt.retention":
    "Come è cambiata la retention della prima settimana dopo l'ultima release?",
  "marketplace.plugin.amplitude.prompt.funnel": "Dove abbandonano gli utenti nel funnel di registrazione?",
  "marketplace.plugin.amplitude.prompt.experiment": "Riassumi i risultati dell'esperimento di checkout in corso.",
  "marketplace.plugin.ando.tagline": "Chat di team con agenti",
  "marketplace.plugin.ando.description":
    "Ando permette agli agenti di entrare in un workspace come membri, leggere canali e thread e pubblicare messaggi. Ogni utente accede al proprio account Ando dal browser.",
  "marketplace.plugin.ando.app":
    "Strumenti per canali, thread e messaggi, tramite il server MCP di Ando con accesso dal browser.",
  "marketplace.plugin.ando.prompt.catchUp": "Riassumi cosa è successo oggi nel canale del prodotto.",
  "marketplace.plugin.ando.prompt.mentions": "Quali thread mi menzionano e aspettano ancora una risposta?",
  "marketplace.plugin.ando.prompt.draftUpdate": "Scrivi una bozza di aggiornamento di stato per il thread del lancio.",
  "marketplace.plugin.apify.tagline": "Web scraping e automazione",
  "marketplace.plugin.apify.description":
    "Apify permette agli agenti di cercare nell'Apify Store, eseguire Actor che fanno scraping ed estraggono dati dal web, e leggere i risultati. Ogni utente accede al proprio account Apify dal browser.",
  "marketplace.plugin.apify.app":
    "Ricerca di Actor, esecuzioni e risultati dei dataset, tramite il server MCP di Apify con accesso dal browser.",
  "marketplace.plugin.apify.prompt.findActor": "Trova un Actor che estrae le recensioni da Google Maps.",
  "marketplace.plugin.apify.prompt.scrape": "Estrai nomi e prezzi dei prodotti da questa pagina di categoria.",
  "marketplace.plugin.apify.prompt.lastRun": "Mostrami i risultati della mia ultima esecuzione di un Actor.",
  "marketplace.plugin.apollo.tagline": "Contatti B2B e prospecting",
  "marketplace.plugin.apollo.description":
    "Apollo permette agli agenti di cercare contatti e aziende B2B, arricchire i record e controllare le sequenze nell'account collegato. Ogni utente accede al proprio account Apollo dal browser.",
  "marketplace.plugin.apollo.app":
    "Ricerca di contatti, arricchimento e sequenze, tramite il server MCP di Apollo con accesso dal browser.",
  "marketplace.plugin.apollo.prompt.findContacts": "Trova i VP of engineering delle aziende fintech a Londra.",
  "marketplace.plugin.apollo.prompt.enrich": "Arricchisci questo elenco di aziende con dimensione, settore e sede.",
  "marketplace.plugin.apollo.prompt.sequences":
    "Quale delle mie sequenze ha avuto il miglior tasso di risposta questo mese?",
  "marketplace.plugin.artie.tagline": "Pipeline di dati in tempo reale",
  "marketplace.plugin.artie.description":
    "Artie permette agli agenti di creare, controllare e gestire le pipeline di replica di database in tempo reale dell'account collegato. Ogni utente accede al proprio account Artie dal browser.",
  "marketplace.plugin.artie.app":
    "Configurazione, stato e gestione delle pipeline, tramite il server MCP di Artie con accesso dal browser.",
  "marketplace.plugin.artie.prompt.status": "Quali delle mie pipeline hanno errori o ritardi in questo momento?",
  "marketplace.plugin.artie.prompt.tables": "Elenca le tabelle che la pipeline Postgres replica su Snowflake.",
  "marketplace.plugin.artie.prompt.newPipeline":
    "Aiutami a configurare una pipeline dal nostro database MySQL a BigQuery.",
  "marketplace.plugin.atlan.tagline": "Catalogo dati e lineage",
  "marketplace.plugin.atlan.description":
    "Atlan permette agli agenti di cercare asset di dati, leggere lineage e proprietà, e aggiornare i metadati degli asset con i permessi dell'utente collegato. Ogni utente accede al proprio account Atlan dal browser.",
  "marketplace.plugin.atlan.app":
    "Ricerca di asset, lineage e metadati, tramite il server MCP di Atlan con accesso dal browser.",
  "marketplace.plugin.atlan.prompt.findTable": "Quale tabella contiene i dati certificati sui ricavi?",
  "marketplace.plugin.atlan.prompt.lineage": "Mostrami il lineage a monte della dashboard mensile del churn.",
  "marketplace.plugin.atlan.prompt.owner": "Chi è il proprietario della tabella orders, e quali dashboard la usano?",
  "marketplace.plugin.attio.tagline": "Record CRM e trattative",
  "marketplace.plugin.attio.description":
    "Attio permette agli agenti di cercare record, aggiornare trattative, registrare note e creare attività nel workspace dell'account collegato. Ogni utente accede al proprio account Attio dal browser.",
  "marketplace.plugin.attio.app":
    "Ricerca di record, aggiornamenti delle trattative, note e attività, tramite il server MCP di Attio con accesso dal browser.",
  "marketplace.plugin.attio.prompt.staleDeals":
    "Quali trattative aperte non hanno avuto attività nelle ultime due settimane?",
  "marketplace.plugin.attio.prompt.logNote":
    "Registra una nota sulla trattativa Acme con i punti della chiamata di oggi.",
  "marketplace.plugin.attio.prompt.followUp": "Crea un'attività per ricontattare questa persona martedì prossimo.",
  "marketplace.plugin.awsKnowledge.tagline": "Consultazione della documentazione AWS",
  "marketplace.plugin.awsKnowledge.description":
    "AWS Knowledge permette agli agenti di cercare e leggere la documentazione AWS aggiornata, e di controllare quali servizi e funzionalità sono disponibili in ogni Regione AWS. Non richiede né account né chiave.",
  "marketplace.plugin.awsKnowledge.app":
    "Ricerca nella documentazione AWS e disponibilità per regione, tramite il server MCP di AWS Knowledge senza accesso.",
  "marketplace.plugin.awsKnowledge.prompt.region": "Amazon Bedrock è disponibile in eu-central-1?",
  "marketplace.plugin.awsKnowledge.prompt.bestPractice":
    "Cosa consiglia la documentazione AWS per il controllo degli accessi ai bucket S3?",
  "marketplace.plugin.awsKnowledge.prompt.limits":
    "Quali sono i limiti di concorrenza predefiniti di Lambda, e come li aumento?",
  "marketplace.plugin.base44.tagline": "Generatore di app con IA",
  "marketplace.plugin.base44.description":
    "Base44 permette agli agenti di creare e gestire progetti Base44, modificare il codice di un'app nel suo sandbox e chiamare l'API della piattaforma Base44. Ogni utente accede al proprio account Base44 dal browser.",
  "marketplace.plugin.base44.app":
    "Strumenti per progetti, codice delle app e piattaforma, tramite il server MCP di Base44 con accesso dal browser.",
  "marketplace.plugin.base44.prompt.listApps": "Elenca le mie app Base44 e quando è cambiata l'ultima volta ciascuna.",
  "marketplace.plugin.base44.prompt.newApp": "Crea un'app Base44 per prenotare le sale riunioni.",
  "marketplace.plugin.base44.prompt.fix":
    "Correggi la validazione del modulo nella pagina di registrazione della mia app.",
  "marketplace.plugin.basecamp.tagline": "Progetti, to-do e messaggi",
  "marketplace.plugin.basecamp.description":
    "Basecamp permette agli agenti di leggere progetti e thread di messaggi, aggiungere to-do e pubblicare aggiornamenti con l'accesso che l'utente collegato ha già. Ogni utente accede al proprio account Basecamp dal browser.",
  "marketplace.plugin.basecamp.app":
    "Strumenti per progetti, to-do e messaggi, tramite il server MCP di Basecamp con accesso dal browser.",
  "marketplace.plugin.basecamp.prompt.catchUp": "Aggiornami sul progetto di restyling del sito di questa settimana.",
  "marketplace.plugin.basecamp.prompt.overdue": "Quali to-do assegnati a me sono in ritardo?",
  "marketplace.plugin.basecamp.prompt.addTodo": "Aggiungi un to-do per rivedere la checklist di lancio entro giovedì.",
  "marketplace.plugin.beehiiv.tagline": "Post e iscritti della newsletter",
  "marketplace.plugin.beehiiv.description":
    "beehiiv permette agli agenti di leggere post, iscritti e dati sulle prestazioni, e di scrivere bozze di post nelle pubblicazioni dell'account collegato. Ogni utente accede al proprio account beehiiv dal browser.",
  "marketplace.plugin.beehiiv.app":
    "Strumenti per post, iscritti e analisi, tramite il server MCP di beehiiv con accesso dal browser.",
  "marketplace.plugin.beehiiv.prompt.topPosts":
    "Quale dei miei ultimi dieci post ha avuto i migliori tassi di apertura e di clic?",
  "marketplace.plugin.beehiiv.prompt.growth":
    "Come è cambiato il numero dei miei iscritti questo mese, e da quali fonti?",
  "marketplace.plugin.beehiiv.prompt.draftPost": "Scrivi la bozza di un post che annuncia i nostri nuovi prezzi.",
  "marketplace.plugin.betterstack.tagline": "Uptime, log e incidenti",
  "marketplace.plugin.betterstack.description":
    "Better Stack permette agli agenti di controllare monitor e incidenti, interrogare log e metriche, e leggere i turni di reperibilità nel team collegato. Ogni utente accede al proprio account Better Stack dal browser.",
  "marketplace.plugin.betterstack.app":
    "Strumenti per monitor, incidenti e log, tramite il server MCP di Better Stack con accesso dal browser.",
  "marketplace.plugin.betterstack.prompt.incidents": "Quali incidenti sono aperti, e cosa li ha causati?",
  "marketplace.plugin.betterstack.prompt.errors": "Trova gli errori più frequenti nei log dell'API nell'ultima ora.",
  "marketplace.plugin.betterstack.prompt.onCall": "Chi è reperibile questo weekend?",
  "marketplace.plugin.bird.tagline": "API per email, SMS e WhatsApp",
  "marketplace.plugin.bird.description":
    "Bird permette agli agenti di inviare email, SMS e messaggi WhatsApp, verificare domini, gestire numeri e controllare la consegna dei messaggi nel workspace dell'account collegato. Ogni utente accede al proprio account Bird dal browser.",
  "marketplace.plugin.bird.app":
    "Strumenti per messaggi, domini, numeri e consegne, tramite il server MCP di Bird con accesso dal browser.",
  "marketplace.plugin.bird.prompt.delivery":
    "Perché è fallita l'ultima email di reimpostazione della password a questo indirizzo?",
  "marketplace.plugin.bird.prompt.domain": "Controlla i record DNS del nostro dominio di invio e dimmi cosa manca.",
  "marketplace.plugin.bird.prompt.testSms": "Invia un SMS di prova al mio numero con il nuovo modello.",
  "marketplace.plugin.blotato.tagline": "Pubblicazione sui social media",
  "marketplace.plugin.blotato.description":
    "Blotato permette agli agenti di preparare, pianificare e pubblicare post sugli account social che l'utente collega in Blotato. Ogni utente accede al proprio account Blotato dal browser.",
  "marketplace.plugin.blotato.app":
    "Bozze, pianificazione e pubblicazione di post, tramite il server MCP di Blotato con accesso dal browser.",
  "marketplace.plugin.blotato.prompt.draftThread":
    "Scrivi la bozza di un post LinkedIn partendo da questo articolo del blog.",
  "marketplace.plugin.blotato.prompt.schedule": "Pianifica questo post per martedì alle 9:00 sul mio account X.",
  "marketplace.plugin.blotato.prompt.queue": "Quali post sono pianificati per questa settimana?",
  "marketplace.plugin.brex.tagline": "Spese, carte e fatture",
  "marketplace.plugin.brex.description":
    "Brex permette agli agenti di cercare spese, utenti, carte, transazioni bancarie e fatture nell'account dell'utente collegato. Ogni utente accede al proprio account Brex dal browser.",
  "marketplace.plugin.brex.app":
    "Ricerca di spese, carte, transazioni e fatture, tramite il server MCP di Brex con accesso dal browser.",
  "marketplace.plugin.brex.prompt.missingReceipts": "Quali delle mie spese di questo mese non hanno la ricevuta?",
  "marketplace.plugin.brex.prompt.teamSpend": "Riassumi la spesa con carta per team dell'ultimo trimestre.",
  "marketplace.plugin.brex.prompt.bills": "Quali fatture scadono nelle prossime due settimane?",
  "marketplace.plugin.brightdata.tagline": "Ricerca e scraping sul web",
  "marketplace.plugin.brightdata.description":
    "Bright Data permette agli agenti di cercare sul web, leggere le pagine come Markdown e raccogliere dati strutturati da siti pubblici tramite l'infrastruttura di sblocco e di browser di Bright Data. Ogni utente accede al proprio account Bright Data dal browser e le richieste usano la quota di quell'account.",
  "marketplace.plugin.brightdata.app":
    "Ricerca web, scraping di pagine e dati web strutturati, tramite il server MCP di Bright Data con accesso dal browser.",
  "marketplace.plugin.brightdata.prompt.search": "Cerca sul web recensioni recenti di questo prodotto e riassumile.",
  "marketplace.plugin.brightdata.prompt.scrape": "Leggi questa pagina come Markdown ed elenca i prezzi che mostra.",
  "marketplace.plugin.brightdata.prompt.compare":
    "Raccogli le pagine pubbliche dei prezzi di questi tre concorrenti e confronta i piani.",
  "marketplace.plugin.browserless.tagline": "Browser nel cloud per agenti",
  "marketplace.plugin.browserless.description":
    "Browserless permette agli agenti di aprire pagine in un browser ospitato, leggerne il contenuto, fare screenshot e creare PDF, anche su siti che richiedono JavaScript. Ogni utente accede al proprio account Browserless dal browser.",
  "marketplace.plugin.browserless.app":
    "Sessioni di browser ospitate, contenuto delle pagine, screenshot e PDF, tramite il server MCP di Browserless con accesso dal browser.",
  "marketplace.plugin.browserless.prompt.readPage": "Apri questa pagina in un browser e dammi il testo principale.",
  "marketplace.plugin.browserless.prompt.screenshot":
    "Fai uno screenshot a pagina intera della nostra pagina dei prezzi.",
  "marketplace.plugin.browserless.prompt.pdf": "Crea un PDF di questo articolo.",
  "marketplace.plugin.buffer.tagline": "Pianificazione dei social media",
  "marketplace.plugin.buffer.description":
    "Buffer permette agli agenti di leggere i canali collegati, la coda dei post, bozze e idee, leggere le analisi dei post, e preparare, pianificare o modificare post. Ogni utente accede al proprio account Buffer dal browser.",
  "marketplace.plugin.buffer.app":
    "Canali, coda, bozze, idee e analisi dei post, tramite il server MCP di Buffer con accesso dal browser.",
  "marketplace.plugin.buffer.prompt.queue": "Cosa c'è nella mia coda Buffer per questa settimana?",
  "marketplace.plugin.buffer.prompt.draft":
    "Scrivi una bozza di post LinkedIn sulla nostra nuova versione e salvala come bozza Buffer.",
  "marketplace.plugin.buffer.prompt.analytics": "Quali dei miei post del mese scorso hanno avuto più engagement?",
  "marketplace.plugin.buildkite.tagline": "Pipeline CI e build",
  "marketplace.plugin.buildkite.description":
    "Buildkite permette agli agenti di leggere pipeline, build, job, log e risultati dei test, e di trovare perché una build è fallita, nelle organizzazioni dell'account collegato. Ogni utente accede al proprio account Buildkite dal browser.",
  "marketplace.plugin.buildkite.app":
    "Pipeline, build, log dei job e risultati dei test, tramite il server MCP di Buildkite con accesso dal browser.",
  "marketplace.plugin.buildkite.prompt.failedBuild": "Perché è fallita l'ultima build su main?",
  "marketplace.plugin.buildkite.prompt.flaky": "Quali test sono falliti più spesso nelle build dell'ultima settimana?",
  "marketplace.plugin.buildkite.prompt.status": "Mostrami lo stato delle build aperte per questo branch.",
  "marketplace.plugin.calendly.tagline": "Appuntamenti e disponibilità",
  "marketplace.plugin.calendly.description":
    "Calendly permette agli agenti di controllare la disponibilità, cercare eventi pianificati e invitati, e gestire tipi di evento e link di prenotazione. Ogni utente accede al proprio account Calendly dal browser.",
  "marketplace.plugin.calendly.app":
    "Disponibilità, eventi pianificati e link di prenotazione, tramite il server MCP di Calendly con accesso dal browser.",
  "marketplace.plugin.calendly.prompt.week": "Quali riunioni Calendly ho questa settimana?",
  "marketplace.plugin.calendly.prompt.availability": "Quando sono libero per una riunione di 30 minuti giovedì?",
  "marketplace.plugin.calendly.prompt.link":
    "Dammi il link di prenotazione del mio tipo di evento per la chiamata introduttiva.",
  "marketplace.plugin.cartesia.tagline": "Voce e sintesi vocale",
  "marketplace.plugin.cartesia.description":
    "Cartesia permette agli agenti di trasformare il testo in voce, trascrivere audio, ed elencare, clonare e localizzare voci. Ogni utente accede al proprio account Cartesia dal browser e ogni generazione usa i crediti di quell'account.",
  "marketplace.plugin.cartesia.app":
    "Sintesi vocale, trascrizione e gestione delle voci, tramite il server MCP di Cartesia con accesso dal browser.",
  "marketplace.plugin.cartesia.prompt.speech":
    "Leggi ad alta voce questo paragrafo con una voce Cartesia calda e dammi l'audio.",
  "marketplace.plugin.cartesia.prompt.voices": "Elenca le voci Cartesia che parlano tedesco.",
  "marketplace.plugin.cartesia.prompt.transcribe": "Trascrivi questo file audio.",
  "marketplace.plugin.circleback.tagline": "Note e trascrizioni delle riunioni",
  "marketplace.plugin.circleback.description":
    "Circleback permette agli agenti di cercare riunioni, leggere note, trascrizioni e azioni da fare, e cercare le persone e le aziende che vi compaiono. Ogni utente accede al proprio account Circleback dal browser.",
  "marketplace.plugin.circleback.app":
    "Riunioni, note, trascrizioni e azioni da fare, tramite il server MCP di Circleback con accesso dal browser.",
  "marketplace.plugin.circleback.prompt.lastMeeting":
    "Riassumi la mia ultima riunione con Acme e le sue azioni da fare.",
  "marketplace.plugin.circleback.prompt.mentions":
    "Trova dove si è parlato di prezzi nelle trascrizioni delle riunioni di questo mese.",
  "marketplace.plugin.circleback.prompt.openItems": "Quali azioni da fare assegnate a me sono ancora aperte?",
  "marketplace.plugin.clarify.tagline": "Dati e segnali industriali",
  "marketplace.plugin.clarify.description":
    "Clarify permette agli agenti di leggere segnali, serie temporali ed eventi dai dati industriali dell'organizzazione Clarify collegata. Ogni utente accede al proprio account Clarify dal browser.",
  "marketplace.plugin.clarify.app":
    "Segnali industriali, serie temporali ed eventi, tramite il server MCP di Clarify con accesso dal browser.",
  "marketplace.plugin.clarify.prompt.trend":
    "Come sono cambiati nelle ultime 24 ore i segnali di temperatura di questo sito?",
  "marketplace.plugin.clarify.prompt.anomalies":
    "Quali segnali sono usciti dal loro intervallo normale questa settimana?",
  "marketplace.plugin.clarify.prompt.find": "Trova i segnali che misurano la pressione della pompa.",
  "marketplace.plugin.clerk.tagline": "Autenticazione e utenti",
  "marketplace.plugin.clerk.description":
    "Clerk permette agli agenti di creare e configurare applicazioni Clerk, vedere le impostazioni di autenticazione, gestire gli utenti e controllare i record DNS delle istanze di produzione. Ogni utente accede al proprio account Clerk dal browser.",
  "marketplace.plugin.clerk.app":
    "Applicazioni, impostazioni di autenticazione e utenti, tramite il server MCP di Clerk con accesso dal browser.",
  "marketplace.plugin.clerk.prompt.apps": "Elenca le mie applicazioni Clerk e le loro istanze.",
  "marketplace.plugin.clerk.prompt.signups": "Chi si è registrato alla mia istanza di sviluppo questa settimana?",
  "marketplace.plugin.clerk.prompt.dns": "Quali record DNS mancano ancora alla mia istanza di produzione?",
  "marketplace.plugin.clickhouse.tagline": "Query di sola lettura su ClickHouse Cloud",
  "marketplace.plugin.clickhouse.description":
    "ClickHouse Cloud permette agli agenti di elencare servizi, database e tabelle, eseguire query SELECT di sola lettura, e leggere backup, ClickPipes e costi. Ogni utente accede al proprio account ClickHouse Cloud dal browser e il server MCP remoto deve essere attivato per ogni servizio.",
  "marketplace.plugin.clickhouse.app":
    "Servizi, schemi, query di sola lettura e costi, tramite il server MCP di ClickHouse Cloud con accesso dal browser.",
  "marketplace.plugin.clickhouse.prompt.tables":
    "Quali tabelle ci sono nel database analytics del mio servizio di produzione?",
  "marketplace.plugin.clickhouse.prompt.query": "Quanti eventi al giorno abbiamo salvato la settimana scorsa?",
  "marketplace.plugin.clickhouse.prompt.cost":
    "Quanto è costata la mia organizzazione ClickHouse Cloud il mese scorso?",
  "marketplace.plugin.close.tagline": "CRM per le vendite",
  "marketplace.plugin.close.description":
    "Close permette agli agenti di cercare lead, contatti e opportunità, leggere la cronologia delle attività e registrare note e attività. Ogni utente accede al proprio account Close dal browser e sceglie gli ambiti di accesso durante l'accesso.",
  "marketplace.plugin.close.app":
    "Lead, contatti, opportunità e attività, tramite il server MCP di Close con accesso dal browser.",
  "marketplace.plugin.close.prompt.stale":
    "Quali opportunità aperte non hanno avuto attività nelle ultime due settimane?",
  "marketplace.plugin.close.prompt.lead": "Riassumi la cronologia del lead Acme.",
  "marketplace.plugin.close.prompt.note": "Registra su questo lead una nota con i punti della chiamata di oggi.",
  "marketplace.plugin.cloudinary.tagline": "Risorse di immagini e video",
  "marketplace.plugin.cloudinary.description":
    "Cloudinary permette agli agenti di cercare, caricare, taggare e organizzare immagini, video e file, e di creare URL di trasformazione. Ogni utente accede al proprio account Cloudinary dal browser.",
  "marketplace.plugin.cloudinary.app":
    "Ricerca, caricamento, tag e cartelle delle risorse, tramite il server MCP di Cloudinary con accesso dal browser.",
  "marketplace.plugin.cloudinary.prompt.find":
    "Trova nel mio account Cloudinary le immagini dei prodotti con il tag summer.",
  "marketplace.plugin.cloudinary.prompt.upload": "Carica questa immagine nella cartella marketing.",
  "marketplace.plugin.cloudinary.prompt.resize":
    "Dammi un URL per questa immagine ridimensionata a 800 pixel di larghezza.",
  "marketplace.plugin.coda.tagline": "Documenti, pagine e tabelle",
  "marketplace.plugin.coda.description":
    "Coda permette agli agenti di leggere e scrivere documenti, pagine e tabelle nel workspace dell'account collegato. Ogni utente accede al proprio account Coda dal browser.",
  "marketplace.plugin.coda.app": "Documenti, pagine e tabelle, tramite il server MCP di Coda con accesso dal browser.",
  "marketplace.plugin.coda.prompt.summary": "Riassumi il documento del piano di progetto in Coda.",
  "marketplace.plugin.coda.prompt.table": "Quali righe della tabella del tracker di lancio sono ancora aperte?",
  "marketplace.plugin.coda.prompt.page":
    "Scrivi una nuova pagina in questo documento con le note della riunione di oggi.",
  "marketplace.plugin.coingecko.tagline": "Dati di mercato crypto",
  "marketplace.plugin.coingecko.description":
    "CoinGecko permette agli agenti di leggere prezzi crypto attuali e storici, capitalizzazione di mercato, volume degli scambi e dati sui token dall'API di CoinGecko. Il server pubblico non richiede né account né chiave.",
  "marketplace.plugin.coingecko.app":
    "Prezzi crypto e dati di mercato, tramite il server MCP di CoinGecko senza accesso.",
  "marketplace.plugin.coingecko.prompt.price": "Quali sono i prezzi attuali di Bitcoin ed Ethereum in EUR?",
  "marketplace.plugin.coingecko.prompt.topMovers":
    "Quale delle prime 100 monete si è mossa di più nelle ultime 24 ore?",
  "marketplace.plugin.coingecko.prompt.history":
    "Mostrami il prezzo di chiusura giornaliero di Solana negli ultimi 30 giorni.",
  "marketplace.plugin.coinmarketcap.tagline": "Dati di mercato e notizie crypto",
  "marketplace.plugin.coinmarketcap.description":
    "CoinMarketCap permette agli agenti di leggere prezzi crypto, dati di mercato, indicatori tecnici, metriche on-chain, sentiment di mercato e notizie crypto da CoinMarketCap. Ogni utente accede al proprio account CoinMarketCap dal browser, oppure si collega con una chiave API. Un account gratuito include crediti mensili. Gli strumenti leggono soltanto i dati: non possono fare trading né spostare fondi.",
  "marketplace.plugin.coinmarketcap.app":
    "Prezzi crypto, dati di mercato, indicatori e notizie, tramite il server MCP di CoinMarketCap con accesso dal browser o una chiave API.",
  "marketplace.plugin.coinmarketcap.prompt.price":
    "Quali sono i prezzi attuali di Bitcoin ed Ethereum, e come sono cambiati negli ultimi 7 giorni?",
  "marketplace.plugin.coinmarketcap.prompt.market":
    "Dammi una panoramica del mercato: capitalizzazione totale, dominanza di Bitcoin e indice Fear and Greed.",
  "marketplace.plugin.coinmarketcap.prompt.rsi":
    "Mostrami l'RSI a 14 giorni e il MACD di Solana, e dimmi cosa suggeriscono.",
  "marketplace.plugin.convex.tagline": "Guida alla configurazione di app Convex",
  "marketplace.plugin.convex.description":
    "Convex dà agli agenti il runbook di Convex per avviare una nuova app o aggiungere Convex a un progetto esistente, più indicazioni su indici, paginazione e scalabilità. Questi strumenti di guida non richiedono né account né chiave.",
  "marketplace.plugin.convex.app":
    "Guida alla configurazione e alla scalabilità di app Convex, tramite il server MCP di Convex senza accesso.",
  "marketplace.plugin.convex.prompt.newApp":
    "Avvia una nuova app Convex per una lista di to-do condivisa con accesso utente.",
  "marketplace.plugin.convex.prompt.addConvex": "Aggiungi Convex come backend di questo progetto React esistente.",
  "marketplace.plugin.convex.prompt.scaling":
    "Come devo indicizzare e paginare una tabella messages che arriva a milioni di righe?",
  "marketplace.plugin.craft.tagline": "Note, documenti e attività",
  "marketplace.plugin.craft.description":
    "Craft permette agli agenti di leggere, cercare e aggiornare documenti e attività nello spazio Craft che l'utente approva. Ogni utente accede al proprio account Craft dal browser.",
  "marketplace.plugin.craft.app":
    "Documenti, ricerca e attività, tramite il server MCP di Craft con accesso dal browser.",
  "marketplace.plugin.craft.prompt.search": "Trova le mie note Craft sulla roadmap del Q3.",
  "marketplace.plugin.craft.prompt.summary": "Riassumi le note giornaliere di questa settimana.",
  "marketplace.plugin.craft.prompt.tasks": "Aggiungi queste azioni da fare come attività in Craft.",
  "marketplace.plugin.crustdata.tagline": "Dati su aziende e persone",
  "marketplace.plugin.crustdata.description":
    "Crustdata permette agli agenti di cercare e arricchire aziende e persone, cercare offerte di lavoro e seguire i post social. Ogni utente accede al proprio account Crustdata dal browser e ogni richiesta usa i crediti di quell'account.",
  "marketplace.plugin.crustdata.app":
    "Ricerca e arricchimento di aziende e persone, offerte di lavoro e post, tramite il server MCP di Crustdata con accesso dal browser.",
  "marketplace.plugin.crustdata.prompt.companies":
    "Trova aziende fintech di Serie A a Berlino con da 50 a 200 dipendenti.",
  "marketplace.plugin.crustdata.prompt.profile":
    "Dammi un profilo di questa azienda: organico, finanziamenti e assunzioni recenti.",
  "marketplace.plugin.crustdata.prompt.jobs": "Per quali ruoli di ingegneria sta assumendo ora questa azienda?",
  "marketplace.plugin.customerio.tagline": "Dati sui messaggi ai clienti",
  "marketplace.plugin.customerio.description":
    "Customer.io permette agli agenti di leggere persone, segmenti, campagne, broadcast e metriche dei messaggi nei workspace scelti dall'utente. Ogni utente accede al proprio account Customer.io dal browser e un amministratore deve prima attivare MCP per l'account.",
  "marketplace.plugin.customerio.app":
    "Persone, segmenti, campagne e metriche dei messaggi, tramite il server MCP di Customer.io con accesso dal browser.",
  "marketplace.plugin.customerio.prompt.campaigns":
    "Come sono andate il mese scorso le mie campagne Customer.io attive?",
  "marketplace.plugin.customerio.prompt.segment": "Quante persone ci sono nel segmento degli utenti in prova?",
  "marketplace.plugin.customerio.prompt.person": "Mostrami il profilo e i messaggi recenti di questo cliente.",
  "marketplace.plugin.dart.tagline": "Attività e documenti di progetto",
  "marketplace.plugin.dart.description":
    "Dart permette agli agenti di leggere, creare e aggiornare attività, progetti e documenti nel workspace dell'account collegato. Ogni utente accede al proprio account Dart dal browser.",
  "marketplace.plugin.dart.app":
    "Attività, progetti e documenti, tramite il server MCP di Dart con accesso dal browser.",
  "marketplace.plugin.dart.prompt.mine": "Quali attività Dart sono assegnate a me questa settimana?",
  "marketplace.plugin.dart.prompt.create": "Crea attività Dart per ogni passaggio di questo piano.",
  "marketplace.plugin.dart.prompt.doc": "Riassumi il documento del brief di progetto in Dart.",
  "marketplace.plugin.datadog.tagline": "Monitoraggio, log e trace",
  "marketplace.plugin.datadog.description":
    "Datadog permette agli agenti di cercare log, metriche, trace, monitor, dashboard e incidenti nell'organizzazione dell'account collegato. Ogni utente accede al proprio account Datadog sul sito US1 dal browser.",
  "marketplace.plugin.datadog.app":
    "Log, metriche, trace, monitor e incidenti, tramite il server MCP di Datadog con accesso dal browser.",
  "marketplace.plugin.datadog.prompt.errors": "Quali servizi hanno avuto più errori nell'ultima ora?",
  "marketplace.plugin.datadog.prompt.monitor": "Perché il monitor della latenza del checkout sta generando un avviso?",
  "marketplace.plugin.datadog.prompt.incident": "Riassumi gli incidenti aperti e il loro stato.",
  "marketplace.plugin.datadogEu.tagline": "Monitoraggio, log e trace",
  "marketplace.plugin.datadogEu.description":
    "Datadog EU permette agli agenti di cercare log, metriche, trace, monitor, dashboard e incidenti nell'organizzazione dell'account collegato. Ogni utente accede al proprio account Datadog sul sito UE (datadoghq.eu) dal browser.",
  "marketplace.plugin.datadogEu.app":
    "Log, metriche, trace, monitor e incidenti, tramite il server MCP UE di Datadog con accesso dal browser.",
  "marketplace.plugin.datadogEu.prompt.errors": "Quali servizi hanno avuto più errori nell'ultima ora?",
  "marketplace.plugin.datadogEu.prompt.monitor":
    "Perché il monitor della latenza del checkout sta generando un avviso?",
  "marketplace.plugin.datadogEu.prompt.incident": "Riassumi gli incidenti aperti e il loro stato.",
  "marketplace.plugin.dataforseo.tagline": "Dati SEO e di ricerca",
  "marketplace.plugin.dataforseo.description":
    "DataForSEO permette agli agenti di leggere risultati di ricerca, volumi di parole chiave, backlink, posizionamenti e dati on-page. Ogni utente accede al proprio account DataForSEO dal browser e ogni richiesta si paga con il saldo di quell'account.",
  "marketplace.plugin.dataforseo.app":
    "Risultati di ricerca, parole chiave, backlink e posizionamenti, tramite il server MCP di DataForSEO con accesso dal browser.",
  "marketplace.plugin.dataforseo.prompt.keywords":
    "Qual è il volume di ricerca mensile di queste parole chiave negli Stati Uniti?",
  "marketplace.plugin.dataforseo.prompt.serp": "Chi è nei primi dieci su Google per questa query?",
  "marketplace.plugin.dataforseo.prompt.backlinks": "Riassumi il profilo di backlink di questo dominio.",
  "marketplace.plugin.dealroom.tagline": "Dati su startup e investitori",
  "marketplace.plugin.dealroom.description":
    "Dealroom permette agli agenti di cercare aziende, investitori, round di finanziamento e fondatori, e di analizzare investitori e coinvestitori. Ogni utente accede al proprio account Dealroom dal browser e l'accesso MCP richiede un posto Dealroom Premium.",
  "marketplace.plugin.dealroom.app":
    "Aziende, investitori, round di finanziamento e fondatori, tramite il server MCP di Dealroom con accesso dal browser.",
  "marketplace.plugin.dealroom.prompt.rounds":
    "Quali startup europee di climate tech hanno raccolto un round di Serie A in questo trimestre?",
  "marketplace.plugin.dealroom.prompt.investor":
    "In quali aziende ha investito questo investitore negli ultimi due anni?",
  "marketplace.plugin.dealroom.prompt.company":
    "Dammi un profilo di questa startup: finanziamenti, investitori e organico.",
  "marketplace.plugin.deepledger.tagline": "Contabilità per QuickBooks e Xero",
  "marketplace.plugin.deepledger.description":
    "DeepLedger permette agli agenti di leggere e registrare transazioni, report, crediti e debiti in QuickBooks Online, Xero e Bill.com, e di aiutare con la riconciliazione e la chiusura di fine mese. Ogni utente accede al proprio account DeepLedger dal browser.",
  "marketplace.plugin.deepledger.app":
    "Contabilità, report e chiusura di fine mese, tramite il server MCP di DeepLedger con accesso dal browser.",
  "marketplace.plugin.deepledger.prompt.pnl": "Mostrami il conto economico del mese scorso.",
  "marketplace.plugin.deepledger.prompt.uncategorized": "Quali transazioni bancarie sono ancora senza categoria?",
  "marketplace.plugin.deepledger.prompt.receivables": "Quali fatture sono scadute da più di 30 giorni?",
  "marketplace.plugin.deepwiki.tagline": "Documentazione per repo GitHub pubblici",
  "marketplace.plugin.deepwiki.description":
    "DeepWiki permette agli agenti di leggere la documentazione generata per i repository GitHub pubblici e di fare domande sul loro codice. Non richiede né account né chiave.",
  "marketplace.plugin.deepwiki.app":
    "Documentazione dei repository e domande sul codice, tramite il server MCP di DeepWiki senza accesso.",
  "marketplace.plugin.deepwiki.prompt.architecture": "Spiega l'architettura del repository facebook/react.",
  "marketplace.plugin.deepwiki.prompt.whereDefined": "In vercel/next.js, dove è implementata la router cache?",
  "marketplace.plugin.deepwiki.prompt.topics":
    "Elenca gli argomenti della documentazione del repository tokio-rs/tokio.",
  "marketplace.plugin.dida365.tagline": "Attività e liste",
  "marketplace.plugin.dida365.description":
    "DIDA (滴答清单) permette agli agenti di leggere, aggiungere e aggiornare attività e liste. Ogni utente accede al proprio account DIDA dal browser.",
  "marketplace.plugin.dida365.app": "Attività e liste, tramite il server MCP di DIDA con accesso dal browser.",
  "marketplace.plugin.dida365.prompt.today": "Quali attività DIDA scadono oggi?",
  "marketplace.plugin.dida365.prompt.capture": "Aggiungi queste azioni da fare alla mia Inbox di DIDA.",
  "marketplace.plugin.dida365.prompt.week": "Quali attività DIDA ho completato la settimana scorsa?",
  "marketplace.plugin.digitalocean.tagline": "Risorse cloud e app",
  "marketplace.plugin.digitalocean.description":
    "DigitalOcean permette agli agenti di trovare ed eseguire strumenti per App Platform, Droplet, database, Kubernetes, Spaces e rete tramite un solo indirizzo router. Ogni utente accede al proprio account DigitalOcean dal browser.",
  "marketplace.plugin.digitalocean.app":
    "App, Droplet, database e altre risorse cloud, tramite il server MCP di DigitalOcean con accesso dal browser.",
  "marketplace.plugin.digitalocean.prompt.droplets": "Elenca i miei Droplet con le loro regioni e dimensioni.",
  "marketplace.plugin.digitalocean.prompt.deploy": "Perché è fallito l'ultimo deploy della mia app su App Platform?",
  "marketplace.plugin.digitalocean.prompt.databases": "Quali database gestiti ho, e che piano usa ciascuno?",
  "marketplace.plugin.dropbox.tagline": "File e cartelle",
  "marketplace.plugin.dropbox.description":
    "Dropbox permette agli agenti di elencare, cercare, leggere e caricare file e cartelle, e creare link di condivisione. Ogni utente accede al proprio account Dropbox dal browser.",
  "marketplace.plugin.dropbox.app":
    "Ricerca, lettura, caricamento e condivisione di file, tramite il server MCP di Dropbox con accesso dal browser.",
  "marketplace.plugin.dropbox.prompt.find": "Trova l'ultima versione del report del Q3 nel mio Dropbox.",
  "marketplace.plugin.dropbox.prompt.summary": "Riassumi i PDF nella mia cartella Contracts.",
  "marketplace.plugin.dropbox.prompt.save": "Salva questa bozza nella mia cartella Drafts di Dropbox.",
  "marketplace.plugin.eden.tagline": "Contenuti e post per creator",
  "marketplace.plugin.eden.description":
    "Eden permette agli agenti di cercare post social, leggere analisi multipiattaforma, e preparare e pianificare post, che restano in attesa dell'approvazione dell'utente. Ogni utente accede al proprio account Eden dal browser.",
  "marketplace.plugin.eden.app":
    "Ricerca di post, analisi, bozze e pianificazione, tramite il server MCP di Eden con accesso dal browser.",
  "marketplace.plugin.eden.prompt.trends": "Quali post della mia nicchia sono andati meglio questa settimana?",
  "marketplace.plugin.eden.prompt.analytics": "Come sono andati i miei post sulle varie piattaforme il mese scorso?",
  "marketplace.plugin.eden.prompt.draft": "Scrivi tre idee di post da questo articolo e salvale in Eden.",
  "marketplace.plugin.era.tagline": "Finanza personale",
  "marketplace.plugin.era.description":
    "Era permette agli agenti di leggere conti, transazioni e analisi dei conti bancari che l'utente collega a Era. Ogni utente accede al proprio account Era dal browser.",
  "marketplace.plugin.era.app": "Conti, transazioni e analisi, tramite il server MCP di Era con accesso dal browser.",
  "marketplace.plugin.era.prompt.spending": "Quanto ho speso nei ristoranti il mese scorso?",
  "marketplace.plugin.era.prompt.subscriptions": "Quali abbonamenti ricorrenti sto pagando?",
  "marketplace.plugin.era.prompt.balances": "Riassumi i saldi dei miei conti.",
  "marketplace.plugin.etoro.tagline": "Portafoglio e dati di mercato",
  "marketplace.plugin.etoro.description":
    "eToro permette agli agenti di leggere il portafoglio, le posizioni e i dati di mercato dell'utente tramite la Public API di eToro, e di cercare le route dell'API. Ogni utente accede al proprio account eToro dal browser e il server può anche chiamare route dell'API che modificano l'account, come gli ordini.",
  "marketplace.plugin.etoro.app":
    "Portafoglio, posizioni e route della Public API, tramite il server MCP di eToro con accesso dal browser.",
  "marketplace.plugin.etoro.prompt.portfolio": "Riassumi il mio portafoglio eToro e come si è mosso oggi.",
  "marketplace.plugin.etoro.prompt.copied": "Quali trader copio, e come stanno andando?",
  "marketplace.plugin.etoro.prompt.routes": "Quali route della Public API di eToro restituiscono dati di mercato?",
  "marketplace.plugin.evernote.tagline": "Note e taccuini",
  "marketplace.plugin.evernote.description":
    "Evernote permette agli agenti di leggere, cercare e creare note. Ogni utente accede al proprio account Evernote dal browser.",
  "marketplace.plugin.evernote.app":
    "Ricerca, lettura e creazione di note, tramite il server MCP di Evernote con accesso dal browser.",
  "marketplace.plugin.evernote.prompt.search": "Trova le mie note Evernote sulla ristrutturazione della cucina.",
  "marketplace.plugin.evernote.prompt.summary": "Riassumi le note che ho salvato la settimana scorsa.",
  "marketplace.plugin.evernote.prompt.create": "Crea una nota Evernote con questi appunti della riunione.",
  "marketplace.plugin.exa.tagline": "Ricerca web per agenti",
  "marketplace.plugin.exa.description":
    "Exa permette agli agenti di cercare sul web e leggere le pagine come testo pulito. Non richiede né account né chiave.",
  "marketplace.plugin.exa.app": "Ricerca web e lettura di pagine, tramite il server MCP di Exa senza accesso.",
  "marketplace.plugin.exa.prompt.findPapers":
    "Trova articoli recenti sulla valutazione della retrieval-augmented generation.",
  "marketplace.plugin.exa.prompt.companyResearch":
    "Trova le pagine ufficiali della documentazione della Stripe Billing API.",
  "marketplace.plugin.exa.prompt.readPage": "Leggi questo post del blog ed elenca i punti chiave.",
  "marketplace.plugin.excalidraw.tagline": "Diagrammi disegnati a mano",
  "marketplace.plugin.excalidraw.description":
    "Excalidraw permette agli agenti di disegnare nella chat diagrammi in stile disegnato a mano e di esportarli su excalidraw.com come link condivisibile. Non richiede né account né chiave.",
  "marketplace.plugin.excalidraw.app":
    "Disegno ed esportazione di diagrammi, tramite il server MCP di Excalidraw senza accesso.",
  "marketplace.plugin.excalidraw.prompt.architecture":
    "Disegna il diagramma di una web app con un load balancer, due server API e un database.",
  "marketplace.plugin.excalidraw.prompt.flow":
    "Disegna il flusso di registrazione, dalla landing page al primo accesso.",
  "marketplace.plugin.excalidraw.prompt.export": "Esporta questo diagramma su Excalidraw e dammi il link.",
  "marketplace.plugin.extend.tagline": "Carte virtuali e spese",
  "marketplace.plugin.extend.description":
    "Extend permette agli agenti di cercare carte virtuali, transazioni con carta e ricevute nell'account Extend collegato. Ogni utente accede al proprio account Extend dal browser.",
  "marketplace.plugin.extend.app":
    "Ricerca di carte virtuali, transazioni e ricevute, tramite il server MCP di Extend con accesso dal browser.",
  "marketplace.plugin.extend.prompt.cardSpend": "Quali carte virtuali hanno speso di più questo mese?",
  "marketplace.plugin.extend.prompt.missingReceipts":
    "Elenca le transazioni della settimana scorsa che non hanno la ricevuta.",
  "marketplace.plugin.extend.prompt.cardSummary":
    "Riassumi i limiti e il saldo residuo delle mie carte virtuali attive.",
  "marketplace.plugin.fal.tagline": "Modelli di generazione multimediale",
  "marketplace.plugin.fal.description":
    "fal permette agli agenti di trovare modelli di generazione di immagini, video e audio e di eseguirli con l'account fal collegato. Ogni utente accede al proprio account fal dal browser.",
  "marketplace.plugin.fal.app":
    "Ricerca di modelli e generazione di immagini, video e audio, tramite il server MCP di fal con accesso dal browser.",
  "marketplace.plugin.fal.prompt.findModel":
    "Quali modelli fal possono trasformare la foto di un prodotto in un breve video?",
  "marketplace.plugin.fal.prompt.generateImage":
    "Genera un'immagine quadrata di un faro all'alba in stile illustrazione piatta.",
  "marketplace.plugin.fal.prompt.modelInputs": "Quali input e opzioni accetta il modello di immagini FLUX su fal?",
  "marketplace.plugin.fanvue.tagline": "Analisi dell'account creator",
  "marketplace.plugin.fanvue.description":
    "Fanvue permette agli agenti di leggere guadagni, iscritti, messaggi e post nell'account creator Fanvue collegato. Ogni utente accede al proprio account Fanvue dal browser.",
  "marketplace.plugin.fanvue.app":
    "Accesso a guadagni, iscritti, messaggi e post, tramite il server MCP di Fanvue con accesso dal browser.",
  "marketplace.plugin.fanvue.prompt.earnings":
    "Come sono andati i miei guadagni di questo mese rispetto al mese scorso?",
  "marketplace.plugin.fanvue.prompt.unread": "Quali messaggi degli iscritti aspettano ancora una risposta?",
  "marketplace.plugin.fanvue.prompt.draftPost":
    "Scrivi una didascalia per un post che annuncia il mio nuovo programma settimanale.",
  "marketplace.plugin.fastmail.tagline": "Posta, calendario e contatti",
  "marketplace.plugin.fastmail.description":
    "Fastmail permette agli agenti di cercare e leggere email, controllare i calendari e cercare contatti nell'account Fastmail collegato. Ogni utente accede dal browser e sceglie quale accesso dare, compreso l'invio.",
  "marketplace.plugin.fastmail.app":
    "Accesso a posta, calendario e contatti, tramite il server MCP di Fastmail con accesso dal browser.",
  "marketplace.plugin.fastmail.prompt.inboxSummary": "Riassumi le email non lette di oggi nella mia posta in arrivo.",
  "marketplace.plugin.fastmail.prompt.calendar": "Cosa c'è sul mio calendario per domani?",
  "marketplace.plugin.fastmail.prompt.draftReply":
    "Scrivi una bozza di risposta all'ultima email del mio padrone di casa.",
  "marketplace.plugin.fathom.tagline": "Note e trascrizioni delle riunioni",
  "marketplace.plugin.fathom.description":
    "Fathom permette agli agenti di cercare le riunioni registrate e leggerne riassunti, trascrizioni e azioni da fare nell'account Fathom collegato. Ogni utente accede al proprio account Fathom dal browser.",
  "marketplace.plugin.fathom.app":
    "Ricerca di riunioni, riassunti, trascrizioni e azioni da fare, tramite il server MCP di Fathom con accesso dal browser.",
  "marketplace.plugin.fathom.prompt.lastCall":
    "Riassumi la mia ultima chiamata con un cliente ed elenca le azioni da fare.",
  "marketplace.plugin.fathom.prompt.searchMeetings": "Trova le riunioni di questo mese in cui si è parlato di prezzi.",
  "marketplace.plugin.fathom.prompt.followUp":
    "Scrivi una bozza di email di follow-up dalla riunione di ieri con il team di design.",
  "marketplace.plugin.feishu.tagline": "Documenti, messaggi e gruppi",
  "marketplace.plugin.feishu.description":
    "Feishu permette agli agenti di leggere e modificare documenti nel cloud e di leggere messaggi e gruppi nell'account Feishu collegato. Ogni utente accede al proprio account Feishu dal browser.",
  "marketplace.plugin.feishu.app":
    "Accesso a documenti cloud, messaggi e gruppi, tramite il server MCP di Feishu con accesso dal browser.",
  "marketplace.plugin.feishu.prompt.docSummary": "Riassumi il documento Feishu sul piano di lancio del Q3.",
  "marketplace.plugin.feishu.prompt.groupCatchup": "Di cosa ha discusso oggi il gruppo del progetto?",
  "marketplace.plugin.feishu.prompt.draftDoc":
    "Scrivi la bozza di un documento Feishu con l'ordine del giorno della riunione di team della prossima settimana.",
  "marketplace.plugin.fellow.tagline": "Note e azioni delle riunioni",
  "marketplace.plugin.fellow.description":
    "Fellow permette agli agenti di cercare riunioni e leggerne riassunti, trascrizioni e azioni da fare nel workspace Fellow collegato. Un amministratore del workspace deve attivare il server MCP e ogni utente accede dal browser.",
  "marketplace.plugin.fellow.app":
    "Riassunti, trascrizioni e azioni da fare delle riunioni, tramite il server MCP di Fellow con accesso dal browser.",
  "marketplace.plugin.fellow.prompt.openActions":
    "Quali azioni da fare delle mie riunioni di questa settimana sono ancora aperte?",
  "marketplace.plugin.fellow.prompt.meetingSummary": "Riassumi l'ultima riunione di revisione del prodotto.",
  "marketplace.plugin.fellow.prompt.prep":
    "Prepara gli spunti per il mio prossimo one-to-one a partire dalle nostre riunioni passate.",
  "marketplace.plugin.fireflies.tagline": "Trascrizioni e ricerca nelle riunioni",
  "marketplace.plugin.fireflies.description":
    "Fireflies.ai permette agli agenti di cercare nelle trascrizioni delle riunioni e leggere riassunti e azioni da fare nell'account Fireflies collegato. Ogni utente accede al proprio account Fireflies dal browser.",
  "marketplace.plugin.fireflies.app":
    "Ricerca nelle trascrizioni, riassunti e azioni da fare, tramite il server MCP di Fireflies.ai con accesso dal browser.",
  "marketplace.plugin.fireflies.prompt.recentMeetings":
    "Elenca le mie riunioni di questa settimana con un riassunto di una riga per ciascuna.",
  "marketplace.plugin.fireflies.prompt.searchTopic":
    "Trova cosa è stato detto sulla data di rinnovo nelle mie chiamate con Acme.",
  "marketplace.plugin.fireflies.prompt.actionItems":
    "Raccogli le azioni da fare assegnate a me nelle riunioni di ieri.",
  "marketplace.plugin.floot.tagline": "Crea e modifica web app",
  "marketplace.plugin.floot.description":
    "Floot permette agli agenti di creare, modificare, eseguire e pubblicare app Floot nell'account Floot collegato. Ogni utente accede al proprio account Floot dal browser.",
  "marketplace.plugin.floot.app":
    "Creazione, modifica, esecuzione e pubblicazione di app, tramite il server MCP di Floot con accesso dal browser.",
  "marketplace.plugin.floot.prompt.newApp":
    "Crea un'app Floot che tenga traccia degli obiettivi settimanali del mio team.",
  "marketplace.plugin.floot.prompt.listApps":
    "Elenca le mie app Floot e quando è stata modificata l'ultima volta ciascuna.",
  "marketplace.plugin.floot.prompt.editApp":
    "Aggiungi un interruttore per la modalità scura alla mia app per tracciare le abitudini.",
  "marketplace.plugin.folk.tagline": "CRM relazionale",
  "marketplace.plugin.folk.description":
    "folk permette agli agenti di cercare e aggiornare persone, aziende, note e trattative nel workspace folk collegato. Ogni utente accede al proprio account folk dal browser.",
  "marketplace.plugin.folk.app":
    "Accesso a persone, aziende, note e trattative, tramite il server MCP di folk con accesso dal browser.",
  "marketplace.plugin.folk.prompt.findContact":
    "Trova le persone di Acme nel mio workspace folk e quando ho parlato con loro l'ultima volta.",
  "marketplace.plugin.folk.prompt.addNote":
    "Aggiungi al profilo folk di Jane Doe una nota sulla chiamata introduttiva di oggi.",
  "marketplace.plugin.folk.prompt.staleDeals": "Quali trattative non hanno attività da più di 30 giorni?",
  "marketplace.plugin.freee.tagline": "Contabilità, HR e fatture",
  "marketplace.plugin.freee.description":
    "freee permette agli agenti di leggere e aggiornare dati di contabilità, fatture, HR e buste paga, e rilevazione del tempo nell'account freee collegato. Ogni utente accede al proprio account freee dal browser.",
  "marketplace.plugin.freee.app":
    "Accesso a contabilità, fatture, HR e rilevazione del tempo, tramite il server MCP di freee con accesso dal browser.",
  "marketplace.plugin.freee.prompt.monthlyPl": "Riassumi entrate e uscite di questo mese nella contabilità freee.",
  "marketplace.plugin.freee.prompt.unpaidInvoices": "Elenca le fatture scadute.",
  "marketplace.plugin.freee.prompt.draftInvoice": "Prepara una bozza di fattura per 10 ore di consulenza a Example Co.",
  "marketplace.plugin.futu.tagline": "Dati di mercato e portafoglio",
  "marketplace.plugin.futu.description":
    "Futu permette agli agenti di leggere quotazioni azionarie, dati di mercato e posizioni di portafoglio nell'account Futu collegato. Ogni utente accede al proprio account Futu dal browser.",
  "marketplace.plugin.futu.app":
    "Accesso a quotazioni, dati di mercato e portafoglio, tramite il server MCP di Futu con accesso dal browser.",
  "marketplace.plugin.futu.prompt.quote":
    "Qual è l'ultima quotazione di Tencent (00700) e il suo intervallo di giornata?",
  "marketplace.plugin.futu.prompt.positions": "Riassumi le mie posizioni attuali e il loro profitto o perdita.",
  "marketplace.plugin.futu.prompt.watchlist": "Confronta l'andamento a 30 giorni delle azioni nella mia watchlist.",
  "marketplace.plugin.gitbook.tagline": "Spazi di documentazione",
  "marketplace.plugin.gitbook.description":
    "GitBook permette agli agenti di cercare e leggere pagine negli spazi di documentazione dell'organizzazione GitBook collegata. Ogni utente accede al proprio account GitBook dal browser.",
  "marketplace.plugin.gitbook.app":
    "Ricerca nella documentazione e accesso alle pagine, tramite il server MCP di GitBook con accesso dal browser.",
  "marketplace.plugin.gitbook.prompt.searchDocs":
    "Cerca nella nostra documentazione GitBook come si ruotano le chiavi API.",
  "marketplace.plugin.gitbook.prompt.outdated": "Quali pagine dello spazio API reference citano i vecchi endpoint v1?",
  "marketplace.plugin.gitbook.prompt.draftPage":
    "Scrivi la bozza di una pagina di introduzione partendo dalla documentazione di installazione esistente.",
  "marketplace.plugin.godaddy.tagline": "Ricerca di nomi di dominio",
  "marketplace.plugin.godaddy.description":
    "GoDaddy permette agli agenti di controllare se i nomi di dominio sono disponibili e di suggerire nomi da parole chiave o dalla descrizione di un'attività. Legge solo dati pubblici sui domini e non può comprare domini né cambiare il DNS. Non richiede né account né chiave.",
  "marketplace.plugin.godaddy.app":
    "Controllo della disponibilità dei domini e suggerimenti di nomi, tramite il server MCP di GoDaddy senza accesso.",
  "marketplace.plugin.godaddy.prompt.availability":
    "northwind-bakery.com è disponibile? Controlla anche i nomi .com, .co e .shop.",
  "marketplace.plugin.godaddy.prompt.suggest":
    "Suggerisci dieci nomi di dominio brevi per un'attività di toelettatura mobile per cani.",
  "marketplace.plugin.godaddy.prompt.compare":
    "Quali di questi cinque nomi sono ancora disponibili: brightdesk, deskly, workbay, tasknest, plannr?",
  "marketplace.plugin.gojiberry.tagline": "Segnali sui lead B2B",
  "marketplace.plugin.gojiberry.description":
    "Gojiberry permette agli agenti di leggere segnali sui lead B2B, dati arricchiti sui lead e risultati delle campagne nell'account Gojiberry collegato. Ogni utente accede al proprio account Gojiberry dal browser.",
  "marketplace.plugin.gojiberry.app":
    "Accesso a segnali sui lead, arricchimento e campagne, tramite il server MCP di Gojiberry con accesso dal browser.",
  "marketplace.plugin.gojiberry.prompt.newLeads": "Quali lead hanno mostrato segnali di acquisto questa settimana?",
  "marketplace.plugin.gojiberry.prompt.leadProfile": "Riassumi cosa sa Gojiberry sui lead di Acme.",
  "marketplace.plugin.gojiberry.prompt.campaignResults":
    "Come stanno andando le mie campagne attive in fatto di risposte?",
  "marketplace.plugin.grafana.tagline": "Dashboard, metriche e log",
  "marketplace.plugin.grafana.description":
    "Grafana Cloud permette agli agenti di cercare dashboard, interrogare metriche e log, e leggere avvisi e incidenti nello stack Grafana Cloud collegato. L'utente ha bisogno del ruolo Cloud MCP User e accede dal browser.",
  "marketplace.plugin.grafana.app":
    "Accesso a dashboard, metriche, log e avvisi, tramite il server MCP di Grafana Labs con accesso dal browser.",
  "marketplace.plugin.grafana.prompt.firingAlerts": "Quali avvisi sono attivi in questo momento e da quando?",
  "marketplace.plugin.grafana.prompt.errorLogs": "Mostrami i log di errore del servizio di checkout dell'ultima ora.",
  "marketplace.plugin.grafana.prompt.findDashboard":
    "Trova la dashboard della latenza delle API e riassumi le ultime 24 ore.",
  "marketplace.plugin.granola.tagline": "Ricerca nelle note delle riunioni",
  "marketplace.plugin.granola.description":
    "Granola permette agli agenti di cercare e leggere note e trascrizioni delle riunioni nell'account Granola collegato. Ogni utente accede al proprio account Granola dal browser.",
  "marketplace.plugin.granola.app":
    "Ricerca nelle note e nelle trascrizioni delle riunioni, tramite il server MCP di Granola con accesso dal browser.",
  "marketplace.plugin.granola.prompt.weekRecap":
    "Fai un riepilogo delle mie riunioni di questa settimana e delle decisioni prese.",
  "marketplace.plugin.granola.prompt.findNote":
    "Trova le mie note della chiamata in cui abbiamo discusso il piano di assunzioni.",
  "marketplace.plugin.granola.prompt.followUp":
    "Scrivi una bozza di email di follow-up dalle note della mia ultima riunione.",
  "marketplace.plugin.greenhouse.tagline": "Selezione del personale e candidati",
  "marketplace.plugin.greenhouse.description":
    "Greenhouse permette agli agenti di leggere posizioni, candidati, candidature e feedback dei colloqui nell'account Greenhouse collegato. Ogni utente accede al proprio account Greenhouse dal browser.",
  "marketplace.plugin.greenhouse.app":
    "Accesso a posizioni, candidati, candidature e feedback, tramite il server MCP di Greenhouse con accesso dal browser.",
  "marketplace.plugin.greenhouse.prompt.openJobs":
    "Elenca le mie posizioni aperte e quanti candidati attivi ha ciascuna.",
  "marketplace.plugin.greenhouse.prompt.candidateSummary":
    "Riassumi il feedback dei colloqui dell'ultimo candidato backend engineer.",
  "marketplace.plugin.greenhouse.prompt.stuck":
    "Quali candidature sono ferme nella stessa fase da più di due settimane?",
  "marketplace.plugin.guru.tagline": "Ricerca nella conoscenza aziendale",
  "marketplace.plugin.guru.description":
    "Guru permette agli agenti di cercare nella conoscenza aziendale verificata, rispondere alle domande partendo da essa e scrivere bozze di nuove schede nel workspace Guru collegato. Ogni utente accede al proprio account Guru dal browser.",
  "marketplace.plugin.guru.app":
    "Ricerca nella conoscenza, risposte e bozze di schede, tramite il server MCP di Guru con accesso dal browser.",
  "marketplace.plugin.guru.prompt.policy": "Qual è la nostra policy sulle spese di viaggio secondo Guru?",
  "marketplace.plugin.guru.prompt.onboarding":
    "Trova le schede Guru che un nuovo agente del supporto dovrebbe leggere per prime.",
  "marketplace.plugin.guru.prompt.draftCard":
    "Scrivi la bozza di una scheda Guru che spiega come reimpostare la password di un cliente.",
  "marketplace.plugin.harmonic.tagline": "Dati su aziende e investitori",
  "marketplace.plugin.harmonic.description":
    "Harmonic permette agli agenti di cercare aziende, persone e investitori e di leggerne i dati su finanziamenti e organico con l'account Harmonic collegato. Ogni utente accede al proprio account Harmonic dal browser.",
  "marketplace.plugin.harmonic.app":
    "Ricerca di aziende, persone e investitori, tramite il server MCP di Harmonic con accesso dal browser.",
  "marketplace.plugin.harmonic.prompt.findStartups":
    "Trova startup climatiche in fase seed in Europa che hanno raccolto fondi negli ultimi sei mesi.",
  "marketplace.plugin.harmonic.prompt.companyProfile":
    "Riassumi la storia dei finanziamenti e la crescita dell'organico di Acme Robotics.",
  "marketplace.plugin.harmonic.prompt.founders": "Chi sono i fondatori di Acme Robotics e dove hanno lavorato prima?",
  "marketplace.plugin.helium10.tagline": "Ricerca per venditori Amazon",
  "marketplace.plugin.helium10.description":
    "Helium 10 permette agli agenti di cercare prodotti e parole chiave su Amazon e di leggere i dati dei venditori con l'account Helium 10 collegato. Ogni utente accede al proprio account Helium 10 dal browser.",
  "marketplace.plugin.helium10.app":
    "Accesso a dati su prodotti, parole chiave e venditori, tramite il server MCP di Helium 10 con accesso dal browser.",
  "marketplace.plugin.helium10.prompt.keywords":
    "Trova parole chiave ad alto volume per una borraccia in acciaio inox su Amazon US.",
  "marketplace.plugin.helium10.prompt.productResearch":
    "Confronta le prime 10 inserzioni di tappetini da yoga per vendite e recensioni.",
  "marketplace.plugin.helium10.prompt.listingDraft":
    "Scrivi una bozza di titolo prodotto e cinque punti elenco per il mio tagliere di bambù.",
  "marketplace.plugin.helpscout.tagline": "Conversazioni di supporto e report",
  "marketplace.plugin.helpscout.description":
    "Help Scout permette agli agenti di cercare conversazioni di supporto, estrarre report e cercare articoli di Docs nell'account Help Scout collegato. L'accesso è di sola lettura e ogni utente accede dal browser.",
  "marketplace.plugin.helpscout.app":
    "Ricerca di conversazioni, report e ricerca in Docs, tramite il server MCP di Help Scout con accesso dal browser.",
  "marketplace.plugin.helpscout.prompt.topIssues":
    "Quali sono stati i problemi più comuni dei clienti questa settimana?",
  "marketplace.plugin.helpscout.prompt.report": "Estrai il report sui tempi di risposta del mese scorso.",
  "marketplace.plugin.helpscout.prompt.findConversation":
    "Trova le conversazioni in cui i clienti hanno chiesto dei rimborsi per i piani annuali.",
  "marketplace.plugin.hevy.tagline": "Diario degli allenamenti",
  "marketplace.plugin.hevy.description":
    "Hevy permette agli agenti di leggere i tuoi allenamenti, le routine, la cronologia degli esercizi e le misure del corpo. Gli agenti possono anche registrare o modificare allenamenti, routine e misure, e aggiungere esercizi personalizzati e cartelle di routine. Un server MCP della community gira sul computer che esegue OpenBot, con la chiave API del tuo account Hevy. La chiave API richiede Hevy Pro. Gli agenti non possono eliminare dati in Hevy.",
  "marketplace.plugin.hevy.app":
    "Allenamenti, routine, cronologia degli esercizi e misure del corpo, tramite un server MCP locale con la tua chiave API Hevy.",
  "marketplace.plugin.hevy.prompt.week": "Riassumi i miei allenamenti dell'ultima settimana.",
  "marketplace.plugin.hevy.prompt.progress": "Come è cambiata la mia panca piana negli ultimi tre mesi?",
  "marketplace.plugin.hevy.prompt.routine": "Crea in Hevy una routine di tre giorni push, pull e gambe.",
  "marketplace.plugin.hex.tagline": "Progetti di dati e analisi",
  "marketplace.plugin.hex.description":
    "Hex permette agli agenti di cercare progetti, leggerne i risultati e fare domande sui dati nel workspace Hex collegato. Richiede un piano Team o Enterprise e ogni utente accede dal browser.",
  "marketplace.plugin.hex.app":
    "Ricerca di progetti, risultati e domande sui dati, tramite il server MCP di Hex con accesso dal browser.",
  "marketplace.plugin.hex.prompt.findProject":
    "Trova il progetto Hex che tiene traccia degli utenti attivi settimanali.",
  "marketplace.plugin.hex.prompt.question": "Come sono cambiati i ricavi per regione nell'ultimo trimestre?",
  "marketplace.plugin.hex.prompt.explain": "Spiega cosa calcola il progetto di analisi del churn e quali tabelle usa.",
  "marketplace.plugin.heyreach.tagline": "Campagne di outreach su LinkedIn",
  "marketplace.plugin.heyreach.description":
    "HeyReach permette agli agenti di leggere campagne di outreach su LinkedIn, liste di lead e conversazioni nel workspace HeyReach collegato. Ogni utente accede al proprio account HeyReach dal browser.",
  "marketplace.plugin.heyreach.app":
    "Accesso a campagne, liste di lead e conversazioni, tramite il server MCP di HeyReach con accesso dal browser.",
  "marketplace.plugin.heyreach.prompt.campaignStats":
    "Come stanno andando le mie campagne attive per tassi di accettazione e di risposta?",
  "marketplace.plugin.heyreach.prompt.replies": "Elenca i lead che hanno risposto questa settimana e cosa hanno detto.",
  "marketplace.plugin.heyreach.prompt.draftMessage":
    "Scrivi un breve follow-up su LinkedIn per un lead che ha accettato ma non ha risposto.",
  "marketplace.plugin.highlevel.tagline": "Workspace per CRM e marketing",
  "marketplace.plugin.highlevel.description":
    "HighLevel permette agli agenti di leggere e aggiornare contatti, conversazioni, opportunità e calendari in un sub-account HighLevel. Ogni utente si collega con un token Private Integration e l'ID della location del proprio sub-account.",
  "marketplace.plugin.highlevel.app":
    "Accesso a contatti, conversazioni, opportunità e calendari, tramite il server MCP di HighLevel con un token Private Integration.",
  "marketplace.plugin.highlevel.prompt.newLeads": "Elenca i contatti aggiunti questa settimana.",
  "marketplace.plugin.highlevel.prompt.pipeline": "Riassumi per fase le opportunità della mia pipeline di vendita.",
  "marketplace.plugin.highlevel.prompt.appointments": "Quali appuntamenti ci sono sul mio calendario domani?",
  "marketplace.plugin.hospitable.tagline": "Gestione di affitti brevi",
  "marketplace.plugin.hospitable.description":
    "Hospitable permette agli agenti di leggere proprietà, prenotazioni, calendari e transazioni, e di preparare risposte ai messaggi degli ospiti nell'account host collegato. Ogni utente accede al proprio account Hospitable dal browser.",
  "marketplace.plugin.hospitable.app":
    "Proprietà, prenotazioni, calendari e messaggi degli ospiti, tramite il server MCP di Hospitable con accesso dal browser.",
  "marketplace.plugin.hospitable.prompt.checkIns":
    "Quali ospiti fanno il check-in questa settimana, e in quali proprietà?",
  "marketplace.plugin.hospitable.prompt.guestInbox":
    "Riassumi i messaggi degli ospiti che aspettano ancora una risposta.",
  "marketplace.plugin.hospitable.prompt.draftReply":
    "Scrivi una bozza di risposta all'ultima domanda di un ospite sul parcheggio.",
  "marketplace.plugin.hostinger.tagline": "Hosting, domini e DNS",
  "marketplace.plugin.hostinger.description":
    "Hostinger permette agli agenti di leggere e gestire siti web, domini, record DNS e istanze VPS nell'account Hostinger collegato. Ogni utente accede al proprio account Hostinger dal browser.",
  "marketplace.plugin.hostinger.app":
    "Gestione di hosting, domini, DNS e VPS, tramite il server MCP di Hostinger con accesso dal browser.",
  "marketplace.plugin.hostinger.prompt.domains": "Elenca i miei domini e mostra quali scadono nei prossimi 60 giorni.",
  "marketplace.plugin.hostinger.prompt.dns": "Mostrami i record DNS del mio dominio principale.",
  "marketplace.plugin.hostinger.prompt.vps": "Qual è lo stato e il piano di ciascuna delle mie istanze VPS?",
  "marketplace.plugin.hubspot.tagline": "Record CRM, trattative e note",
  "marketplace.plugin.hubspot.description":
    "HubSpot permette agli agenti di cercare e leggere contatti, aziende, trattative e ticket, e di creare o aggiornare record, associazioni, note e attività. Il server locale di HubSpot funziona con una chiave di servizio del tuo account HubSpot. Gli ambiti della chiave stabiliscono cosa gli agenti possono leggere e modificare. Il server non ha strumenti per eliminare.",
  "marketplace.plugin.hubspot.app":
    "Ricerca nel CRM, aggiornamento di record e associazioni, note e attività, tramite il server MCP locale di HubSpot con una chiave di servizio.",
  "marketplace.plugin.hubspot.prompt.deals": "Riassumi le mie trattative aperte per fase e importo.",
  "marketplace.plugin.hubspot.prompt.contact": "Cosa sappiamo dei contatti di questa azienda?",
  "marketplace.plugin.hubspot.prompt.note": "Aggiungi in HubSpot a questo contatto una nota sulla chiamata di oggi.",
  "marketplace.plugin.ibkr.tagline": "Dati del conto di intermediazione",
  "marketplace.plugin.ibkr.description":
    "IBKR permette agli agenti di leggere posizioni, saldi, ordini e dati di mercato dell'account Interactive Brokers collegato. Ogni utente accede al proprio account Interactive Brokers dal browser.",
  "marketplace.plugin.ibkr.app":
    "Posizioni, saldi, ordini e dati di mercato, tramite il server MCP di Interactive Brokers con accesso dal browser.",
  "marketplace.plugin.ibkr.prompt.positions":
    "Riassumi le mie posizioni attuali e il loro profitto o perdita non realizzati.",
  "marketplace.plugin.ibkr.prompt.balances": "Qual è il mio saldo di cassa e il mio potere d'acquisto?",
  "marketplace.plugin.ibkr.prompt.quote": "Mostrami l'ultima quotazione e l'intervallo giornaliero di AAPL.",
  "marketplace.plugin.ifttt.tagline": "Collega app e dispositivi",
  "marketplace.plugin.ifttt.description":
    "IFTTT permette agli agenti di eseguire azioni nei servizi e nei dispositivi collegati all'account IFTTT collegato, come un messaggio Slack o le luci smart, e di creare applet. Ogni utente accede al proprio account IFTTT dal browser.",
  "marketplace.plugin.ifttt.app":
    "Azioni nei servizi collegati e creazione di applet, tramite il server MCP di IFTTT con accesso dal browser.",
  "marketplace.plugin.ifttt.prompt.services": "Quali dei miei servizi collegati puoi usare tramite IFTTT?",
  "marketplace.plugin.ifttt.prompt.ideas": "Suggeriscimi applet che salvano nel cloud gli allegati delle nuove email.",
  "marketplace.plugin.ifttt.prompt.draftApplet": "Crea un applet che accende la luce del portico al tramonto.",
  "marketplace.plugin.incidentio.tagline": "Incidenti e reperibilità",
  "marketplace.plugin.incidentio.description":
    "incident.io permette agli agenti di leggere incidenti, avvisi, turni di reperibilità e voci del catalogo, e di aggiornare gli incidenti nell'organizzazione collegata. Un amministratore deve attivare il server MCP in Settings e ogni utente accede dal browser.",
  "marketplace.plugin.incidentio.app":
    "Incidenti, avvisi, turni di reperibilità e catalogo, tramite il server MCP di incident.io con accesso dal browser.",
  "marketplace.plugin.incidentio.prompt.openIncidents": "Elenca gli incidenti aperti e la loro gravità.",
  "marketplace.plugin.incidentio.prompt.onCall": "Chi è reperibile adesso per il team della piattaforma?",
  "marketplace.plugin.incidentio.prompt.incidentSummary":
    "Scrivi una bozza di riepilogo dell'incidente al database di ieri per il postmortem.",
  "marketplace.plugin.instantly.tagline": "Campagne di cold email",
  "marketplace.plugin.instantly.description":
    "Instantly permette agli agenti di leggere campagne, lead e analisi, e di preparare campagne e liste di lead nel workspace collegato. Ogni utente accede al proprio account Instantly dal browser.",
  "marketplace.plugin.instantly.app":
    "Campagne, lead e analisi, tramite il server MCP di Instantly con accesso dal browser.",
  "marketplace.plugin.instantly.prompt.campaignStats":
    "Confronta i tassi di apertura e di risposta delle mie campagne attive.",
  "marketplace.plugin.instantly.prompt.leads": "Quali lead hanno risposto questa settimana, e a quale campagna?",
  "marketplace.plugin.instantly.prompt.draftSequence":
    "Scrivi una sequenza di follow-up in tre passaggi per la nuova lista di lead SaaS, ma non avviarla.",
  "marketplace.plugin.intercom.tagline": "Conversazioni di assistenza clienti",
  "marketplace.plugin.intercom.description":
    "Intercom permette agli agenti di cercare e leggere conversazioni, ticket e contatti nel workspace collegato. Ogni utente accede al proprio account Intercom dal browser; questo indirizzo è per i workspace ospitati negli Stati Uniti.",
  "marketplace.plugin.intercom.app":
    "Ricerca di conversazioni, ticket e contatti, tramite il server MCP di Intercom con accesso dal browser.",
  "marketplace.plugin.intercom.prompt.openConversations": "Riassumi le conversazioni aperte nelle ultime 24 ore.",
  "marketplace.plugin.intercom.prompt.customer":
    "Mostrami le conversazioni e i ticket recenti per l'email di questo cliente.",
  "marketplace.plugin.intercom.prompt.themes":
    "Quali sono gli argomenti più comuni nelle conversazioni di assistenza di questa settimana?",
  "marketplace.plugin.invideo.tagline": "Generazione di video con IA",
  "marketplace.plugin.invideo.description":
    "invideo permette agli agenti di generare video da uno script o da un prompt nell'account invideo collegato. Ogni utente accede al proprio account invideo dal browser.",
  "marketplace.plugin.invideo.app":
    "Generazione di video da script e prompt, tramite il server MCP di invideo con accesso dal browser.",
  "marketplace.plugin.invideo.prompt.explainer":
    "Crea un video esplicativo di 60 secondi su come la nostra app sincronizza i file.",
  "marketplace.plugin.invideo.prompt.script": "Trasforma questo post del blog in un breve video con voce narrante.",
  "marketplace.plugin.invideo.prompt.social":
    "Crea un video verticale di 30 secondi che annuncia i nostri saldi di primavera.",
  "marketplace.plugin.jobtread.tagline": "Gestione dei cantieri",
  "marketplace.plugin.jobtread.description":
    "JobTread permette agli agenti di leggere e aggiornare lavori, budget, diari giornalieri, attività e documenti nell'organizzazione JobTread collegata. Ogni utente accede al proprio account JobTread dal browser.",
  "marketplace.plugin.jobtread.app":
    "Lavori, budget, diari giornalieri e attività, tramite il server MCP di JobTread con accesso dal browser.",
  "marketplace.plugin.jobtread.prompt.activeJobs": "Elenca i miei lavori attivi e il loro stato attuale.",
  "marketplace.plugin.jobtread.prompt.budget":
    "Confronta il budget e i costi effettivi della ristrutturazione della cucina Smith.",
  "marketplace.plugin.jobtread.prompt.dailyLog":
    "Scrivi la bozza del diario di oggi per il lavoro di Main Street da queste note.",
  "marketplace.plugin.kajabi.tagline": "Corsi e attività dei creator",
  "marketplace.plugin.kajabi.description":
    "Kajabi permette agli agenti di leggere e gestire prodotti, corsi, contatti e offerte nel sito Kajabi collegato. Non può incassare pagamenti né inviare broadcast email.",
  "marketplace.plugin.kajabi.app":
    "Prodotti, corsi, contatti e offerte, tramite il server MCP di Kajabi con accesso dal browser.",
  "marketplace.plugin.kajabi.prompt.products": "Elenca i miei prodotti e corsi e quanti iscritti ha ciascuno.",
  "marketplace.plugin.kajabi.prompt.contacts": "Quali contatti si sono iscritti negli ultimi 30 giorni?",
  "marketplace.plugin.kajabi.prompt.courseOutline":
    "Scrivi la bozza di una scaletta per un nuovo modulo del corso sui prezzi.",
  "marketplace.plugin.kensho.tagline": "Dati finanziari di S&P Global",
  "marketplace.plugin.kensho.description":
    "Kensho permette agli agenti di leggere bilanci aziendali di S&P Global, trascrizioni delle conference call sugli utili e dati di mercato tramite la Kensho LLM-ready API. Richiede un abbonamento S&P Global o Kensho e ogni utente accede dal browser.",
  "marketplace.plugin.kensho.app":
    "Bilanci aziendali, trascrizioni e dati di mercato, tramite il server MCP di Kensho con accesso dal browser.",
  "marketplace.plugin.kensho.prompt.financials":
    "Mostrami i ricavi e il margine operativo di Microsoft negli ultimi cinque anni.",
  "marketplace.plugin.kensho.prompt.transcript": "Riassumi l'ultima conference call sugli utili di Nvidia.",
  "marketplace.plugin.kensho.prompt.compare":
    "Confronta il debito netto delle tre maggiori compagnie aeree statunitensi.",
  "marketplace.plugin.kit.tagline": "Newsletter email per creator",
  "marketplace.plugin.kit.description":
    "Kit permette agli agenti di leggere iscritti, tag, segmenti, sequenze e broadcast, gestire gli iscritti e preparare bozze di broadcast nell'account Kit collegato. Non invia mai un broadcast e richiede un piano Kit a pagamento.",
  "marketplace.plugin.kit.app":
    "Iscritti, tag, sequenze e bozze di broadcast, tramite il server MCP di Kit con accesso dal browser.",
  "marketplace.plugin.kit.prompt.growth": "Quanti iscritti ho guadagnato questo mese, e da quali moduli?",
  "marketplace.plugin.kit.prompt.broadcastStats":
    "Confronta i tassi di apertura e di clic dei miei ultimi cinque broadcast.",
  "marketplace.plugin.kit.prompt.draftBroadcast": "Scrivi la bozza di un broadcast che annuncia il mio nuovo workshop.",
  "marketplace.plugin.klaviyo.tagline": "Marketing via email e SMS",
  "marketplace.plugin.klaviyo.description":
    "Klaviyo permette agli agenti di leggere campagne, flussi, liste, segmenti, profili e report sulle prestazioni, e di preparare campagne nell'account Klaviyo collegato. Ogni utente accede dal browser con un ruolo di Owner, Admin o Manager.",
  "marketplace.plugin.klaviyo.app":
    "Campagne, flussi, segmenti e report, tramite il server MCP di Klaviyo con accesso dal browser.",
  "marketplace.plugin.klaviyo.prompt.campaignReport":
    "Quali campagne email hanno avuto i ricavi più alti il mese scorso?",
  "marketplace.plugin.klaviyo.prompt.flows":
    "Riassumi le prestazioni dei miei flussi di benvenuto e di carrello abbandonato.",
  "marketplace.plugin.klaviyo.prompt.draftCampaign":
    "Scrivi la bozza di una campagna email per la nuova collezione estiva, ma non pianificarla.",
  "marketplace.plugin.knowify.tagline": "Gestione dei lavori per imprese edili",
  "marketplace.plugin.knowify.description":
    "Knowify permette agli agenti di leggere lavori, clienti, preventivi, fatture e registrazioni delle ore nell'account Knowify collegato. Ogni utente accede al proprio account Knowify dal browser.",
  "marketplace.plugin.knowify.app":
    "Lavori, clienti, preventivi e fatture, tramite il server MCP di Knowify con accesso dal browser.",
  "marketplace.plugin.knowify.prompt.activeJobs":
    "Elenca i miei lavori attivi e quanta parte del budget di ciascuno è stata usata.",
  "marketplace.plugin.knowify.prompt.unpaid": "Quali fatture sono scadute, e per quali clienti?",
  "marketplace.plugin.knowify.prompt.estimate":
    "Scrivi la bozza di un preventivo per la ristrutturazione di un bagno da queste note.",
  "marketplace.plugin.krisp.tagline": "Note e trascrizioni delle riunioni",
  "marketplace.plugin.krisp.description":
    "Krisp permette agli agenti di cercare e leggere trascrizioni, riassunti, azioni da fare e prossime riunioni nell'account Krisp collegato. Ogni utente accede al proprio account Krisp dal browser.",
  "marketplace.plugin.krisp.app":
    "Trascrizioni, riassunti e azioni da fare delle riunioni, tramite il server MCP di Krisp con accesso dal browser.",
  "marketplace.plugin.krisp.prompt.actionItems": "Elenca le azioni da fare delle mie riunioni di questa settimana.",
  "marketplace.plugin.krisp.prompt.meetingSummary": "Riassumi la chiamata di ieri con il team di design.",
  "marketplace.plugin.krisp.prompt.upcoming":
    "Quali riunioni ho domani, e di cosa abbiamo parlato l'ultima volta con ciascun gruppo?",
  "marketplace.plugin.lark.tagline": "Documenti e messaggistica di team",
  "marketplace.plugin.lark.description":
    "Lark permette agli agenti di cercare, leggere, creare e commentare documenti, leggere chat di gruppo e messaggi, e trovare utenti nel workspace Lark collegato. Ogni utente accede al proprio account Lark dal browser.",
  "marketplace.plugin.lark.app":
    "Documenti, chat di gruppo e ricerca di utenti, tramite il server MCP di Lark con accesso dal browser.",
  "marketplace.plugin.lark.prompt.findDoc": "Trova il documento più recente della roadmap di prodotto e riassumilo.",
  "marketplace.plugin.lark.prompt.chatSummary": "Riassumi i messaggi di oggi nella chat di gruppo del progetto.",
  "marketplace.plugin.lark.prompt.draftDoc": "Crea un documento con le note della riunione partendo da questi punti.",
  "marketplace.plugin.launchdarkly.tagline": "Feature flag ed esperimenti",
  "marketplace.plugin.launchdarkly.description":
    "LaunchDarkly permette agli agenti di leggere, creare e aggiornare feature flag, segmenti e configurazioni IA nell'account LaunchDarkly collegato. Ogni utente accede dal browser; le istanze UE e Federal non sono supportate.",
  "marketplace.plugin.launchdarkly.app":
    "Feature flag, segmenti e configurazioni IA, tramite il server MCP di LaunchDarkly con accesso dal browser.",
  "marketplace.plugin.launchdarkly.prompt.staleFlags":
    "Quali feature flag non cambiano da 90 giorni e si possono ripulire senza rischi?",
  "marketplace.plugin.launchdarkly.prompt.flagStatus":
    "Mostrami le regole di targeting del flag new-checkout in produzione.",
  "marketplace.plugin.launchdarkly.prompt.newFlag":
    "Crea un flag booleano per il rilascio della modalità scura, disattivato in ogni ambiente.",
  "marketplace.plugin.lemlist.tagline": "Campagne di outreach commerciale",
  "marketplace.plugin.lemlist.description":
    "lemlist permette agli agenti di leggere campagne, lead e statistiche delle campagne, e di preparare sequenze e liste di lead nel team collegato. Ogni utente accede al proprio account lemlist dal browser.",
  "marketplace.plugin.lemlist.app":
    "Campagne, lead e statistiche, tramite il server MCP di lemlist con accesso dal browser.",
  "marketplace.plugin.lemlist.prompt.campaignStats": "Confronta i tassi di risposta delle mie campagne attive.",
  "marketplace.plugin.lemlist.prompt.interested": "Quali lead sono stati segnati come interessati questa settimana?",
  "marketplace.plugin.lemlist.prompt.draftSequence":
    "Scrivi una sequenza in quattro passaggi per i fondatori di agenzie, ma non avviarla.",
  "marketplace.plugin.littlebird.tagline": "Memoria personale del lavoro",
  "marketplace.plugin.littlebird.description":
    "Littlebird permette agli agenti di cercare nella memoria Littlebird dell'utente collegato di riunioni, decisioni e lavoro passato. Richiede un piano Littlebird Power o superiore e ogni utente accede dal browser.",
  "marketplace.plugin.littlebird.app":
    "Ricerca di riunioni, decisioni e lavoro passato, tramite il server MCP di Littlebird con accesso dal browser.",
  "marketplace.plugin.littlebird.prompt.decisions":
    "Cosa abbiamo deciso la settimana scorsa sulla modifica dei prezzi?",
  "marketplace.plugin.littlebird.prompt.recap": "Riassumi su cosa ho lavorato ieri.",
  "marketplace.plugin.littlebird.prompt.context": "Trova cosa ho discusso con Anna sul piano di lancio.",
  "marketplace.plugin.localmcp.tagline": "App sul tuo computer",
  "marketplace.plugin.localmcp.description":
    "LMCP permette agli agenti di usare posta, calendario, file e altre app sul Mac o sul computer Windows dell'utente tramite il relay LMCP. L'utente deve installare l'app LMCP e attivare Cloud Data Forwarding, poi accedere dal browser.",
  "marketplace.plugin.localmcp.app":
    "Posta, calendario e file sul computer dell'utente, tramite il server MCP di Colibird con accesso dal browser.",
  "marketplace.plugin.localmcp.prompt.calendar": "Cosa c'è sul mio calendario domani?",
  "marketplace.plugin.localmcp.prompt.unreadMail": "Riassumi le mie email non lette di oggi.",
  "marketplace.plugin.localmcp.prompt.draftMail":
    "Scrivi una bozza di risposta all'ultima email del mio responsabile, ma non inviarla.",
  "marketplace.plugin.longbridge.tagline": "Intermediazione e dati di mercato",
  "marketplace.plugin.longbridge.description":
    "Longbridge permette agli agenti di leggere quotazioni, dati di mercato, posizioni e saldi dell'account Longbridge collegato. Ogni utente accede al proprio account Longbridge dal browser.",
  "marketplace.plugin.longbridge.app":
    "Quotazioni, dati di mercato, posizioni e saldi, tramite il server MCP di Longbridge con accesso dal browser.",
  "marketplace.plugin.longbridge.prompt.positions": "Riassumi le mie posizioni e il loro profitto o perdita di oggi.",
  "marketplace.plugin.longbridge.prompt.quote": "Mostrami l'ultima quotazione e il volume di scambi di TSLA.",
  "marketplace.plugin.longbridge.prompt.watch":
    "Confronta la variazione di prezzo di questo mese di AAPL, MSFT e NVDA.",
  "marketplace.plugin.lovable.tagline": "Crea app dai prompt",
  "marketplace.plugin.lovable.description":
    "Lovable permette agli agenti di creare progetti, inviare richieste di build, leggere le analisi dei progetti e pubblicare progetti nel workspace Lovable collegato. Ogni utente accede al proprio account Lovable dal browser.",
  "marketplace.plugin.lovable.app":
    "Creazione di progetti, richieste di build e analisi, tramite il server MCP di Lovable con accesso dal browser.",
  "marketplace.plugin.lovable.prompt.projects":
    "Elenca i miei progetti Lovable e quando è stato modificato l'ultima volta ciascuno.",
  "marketplace.plugin.lovable.prompt.newApp":
    "Avvia un nuovo progetto per un semplice tracker di abitudini con una pagina di login.",
  "marketplace.plugin.lovable.prompt.change":
    "Nel progetto della mia landing page, aggiungi una sezione prezzi con tre piani.",
  "marketplace.plugin.lusha.tagline": "Dati di contatti e aziende B2B",
  "marketplace.plugin.lusha.description":
    "Lusha permette agli agenti di cercare e arricchire contatti e aziende con dati B2B dall'account Lusha collegato. L'arricchimento usa i crediti Lusha dell'account.",
  "marketplace.plugin.lusha.app":
    "Ricerca e arricchimento di contatti e aziende, tramite il server MCP di Lusha con accesso dal browser.",
  "marketplace.plugin.lusha.prompt.company": "Trova dimensione, settore e sede dell'azienda Acme Robotics.",
  "marketplace.plugin.lusha.prompt.prospects":
    "Trova i responsabili marketing di aziende software a Berlino con da 50 a 200 dipendenti.",
  "marketplace.plugin.lusha.prompt.enrich": "Arricchisci questo elenco di cinque contatti con ruoli e aziende.",
  "marketplace.plugin.magicpatterns.tagline": "Prototipi UI con IA",
  "marketplace.plugin.magicpatterns.description":
    "Magic Patterns permette agli agenti di creare e leggere design e prototipi UI nell'account Magic Patterns collegato. Ogni utente accede al proprio account Magic Patterns dal browser.",
  "marketplace.plugin.magicpatterns.app":
    "Generazione di design e prototipi UI, tramite il server MCP di Magic Patterns con accesso dal browser.",
  "marketplace.plugin.magicpatterns.prompt.dashboard":
    "Disegna una pagina delle impostazioni per un'app di gestione dei progetti.",
  "marketplace.plugin.magicpatterns.prompt.iterate":
    "Rendi più semplice il design dell'onboarding e usa meno passaggi.",
  "marketplace.plugin.magicpatterns.prompt.code": "Prendi il codice del mio ultimo design, così lo aggiungo all'app.",
  "marketplace.plugin.magnific.tagline": "Strumenti IA per immagini e video",
  "marketplace.plugin.magnific.description":
    "Magnific permette agli agenti di generare, ingrandire e modificare immagini e video con l'account Magnific collegato. Richiede un piano Magnific a pagamento e usa i crediti dell'account.",
  "marketplace.plugin.magnific.app":
    "Generazione e ingrandimento di immagini e video, tramite il server MCP di Magnific con accesso dal browser.",
  "marketplace.plugin.magnific.prompt.heroImage":
    "Genera un'immagine hero di uno spazio di lavoro tranquillo all'alba.",
  "marketplace.plugin.magnific.prompt.upscale": "Ingrandisci questa foto del prodotto a 4K.",
  "marketplace.plugin.magnific.prompt.variations": "Crea tre varianti di stile di questo schizzo del logo.",
  "marketplace.plugin.mailerlite.tagline": "Email marketing",
  "marketplace.plugin.mailerlite.description":
    "MailerLite permette agli agenti di leggere iscritti, gruppi, campagne e automazioni, e di preparare campagne nell'account MailerLite collegato. Ogni utente accede al proprio account MailerLite dal browser.",
  "marketplace.plugin.mailerlite.app":
    "Iscritti, gruppi, campagne e automazioni, tramite il server MCP di MailerLite con accesso dal browser.",
  "marketplace.plugin.mailerlite.prompt.campaignStats":
    "Confronta i tassi di apertura e di clic delle mie ultime cinque campagne.",
  "marketplace.plugin.mailerlite.prompt.groups": "Quanti iscritti attivi ci sono in ogni gruppo?",
  "marketplace.plugin.mailerlite.prompt.draftCampaign":
    "Scrivi la bozza di una newsletter sulle nostre nuove funzioni, ma non inviarla.",
  "marketplace.plugin.make.tagline": "Automazione visuale dei flussi di lavoro",
  "marketplace.plugin.make.description":
    "Make permette agli agenti di elencare, leggere ed eseguire gli scenari nell'organizzazione Make collegata. Ogni utente accede al proprio account Make dal browser.",
  "marketplace.plugin.make.app":
    "Ricerca ed esecuzione di scenari, tramite il server MCP di Make con accesso dal browser.",
  "marketplace.plugin.make.prompt.scenarios": "Elenca i miei scenari attivi e quali sono falliti questa settimana.",
  "marketplace.plugin.make.prompt.explain": "Spiega passo per passo cosa fa il mio scenario di acquisizione dei lead.",
  "marketplace.plugin.make.prompt.inputs": "Quali input richiede il mio scenario del report settimanale?",
  "marketplace.plugin.massive.tagline": "Dati di mercato su azioni e crypto",
  "marketplace.plugin.massive.description":
    "Massive permette agli agenti di leggere dati di mercato su azioni, opzioni, forex e crypto, come prezzi, aggregati e dettagli delle aziende, con l'account Massive collegato. Ogni utente accede al proprio account Massive dal browser.",
  "marketplace.plugin.massive.app":
    "Dati di mercato su azioni, opzioni, forex e crypto, tramite il server MCP di Massive con accesso dal browser.",
  "marketplace.plugin.massive.prompt.dailyBars": "Mostrami i prezzi di chiusura giornalieri di AAPL dell'ultimo mese.",
  "marketplace.plugin.massive.prompt.compare": "Confronta i rendimenti da inizio anno di SPY, QQQ e IWM.",
  "marketplace.plugin.massive.prompt.crypto":
    "Qual è il prezzo attuale di Bitcoin e il suo volume nelle ultime 24 ore?",
  "marketplace.plugin.mem.tagline": "Note e raccolte",
  "marketplace.plugin.mem.description":
    "Mem permette agli agenti di cercare, leggere e creare note e di organizzarle in raccolte. Ogni utente accede al proprio account Mem dal browser.",
  "marketplace.plugin.mem.app":
    "Ricerca, lettura e creazione di note e raccolte, tramite il server MCP di Mem con accesso dal browser.",
  "marketplace.plugin.mem.prompt.findNotes": "Trova le mie note sulla riunione di pianificazione del Q3 e riassumile.",
  "marketplace.plugin.mem.prompt.newNote": "Crea una nota con le azioni da fare di questa conversazione.",
  "marketplace.plugin.mem.prompt.collection": "Elenca le note del mese scorso nella mia raccolta Research.",
  "marketplace.plugin.mercury.tagline": "Conti e transazioni bancarie aziendali",
  "marketplace.plugin.mercury.description":
    "Mercury permette agli agenti di leggere saldi dei conti, transazioni, carte e beneficiari, e di preparare richieste di pagamento che richiedono approvazione in Mercury. Ogni utente accede al proprio account Mercury dal browser.",
  "marketplace.plugin.mercury.app":
    "Saldi, transazioni, carte e richieste di pagamento, tramite il server MCP di Mercury con accesso dal browser.",
  "marketplace.plugin.mercury.prompt.balances": "Quali sono i saldi attuali dei miei conti Mercury?",
  "marketplace.plugin.mercury.prompt.spend": "Riassumi per categoria le spese con carta del mese scorso.",
  "marketplace.plugin.mercury.prompt.receipts": "Quali transazioni di questo mese non hanno una ricevuta o una nota?",
  "marketplace.plugin.metaAds.tagline": "Campagne pubblicitarie su Facebook e Instagram",
  "marketplace.plugin.metaAds.description":
    "Meta Ads permette agli agenti di leggere le prestazioni di campagne, gruppi di inserzioni e inserzioni, e di preparare modifiche alle campagne negli account pubblicitari che l'utente può gestire. Ogni utente accede al proprio account Meta dal browser.",
  "marketplace.plugin.metaAds.app":
    "Report e gestione delle campagne, tramite il server MCP di Meta con accesso dal browser.",
  "marketplace.plugin.metaAds.prompt.performance":
    "Come sono andate le mie campagne la settimana scorsa? Mostrami spesa, risultati e costo per risultato.",
  "marketplace.plugin.metaAds.prompt.underperform":
    "Quali gruppi di inserzioni hanno il costo per risultato più alto questo mese?",
  "marketplace.plugin.metaAds.prompt.draftAd":
    "Scrivi tre opzioni di titolo e testo principale per una nuova inserzione dei saldi di primavera.",
  "marketplace.plugin.metricool.tagline": "Analisi e pianificazione dei social media",
  "marketplace.plugin.metricool.description":
    "Metricool permette agli agenti di leggere le analisi dei social media e degli annunci dei brand collegati e di pianificare post nel calendario dei contenuti. Ogni utente accede al proprio account Metricool dal browser.",
  "marketplace.plugin.metricool.app":
    "Analisi social e pianificazione dei post, tramite il server MCP di Metricool con accesso dal browser.",
  "marketplace.plugin.metricool.prompt.bestPosts":
    "Quali dei miei post su Instagram hanno avuto più engagement il mese scorso?",
  "marketplace.plugin.metricool.prompt.bestTime":
    "Quali sono gli orari migliori per pubblicare su LinkedIn per il mio brand?",
  "marketplace.plugin.metricool.prompt.draftPost":
    "Scrivi la bozza di un post per martedì prossimo sull'aggiornamento del nostro prodotto, ma non pianificarlo.",
  "marketplace.plugin.miro.tagline": "Board, diagrammi e documenti",
  "marketplace.plugin.miro.description":
    "Miro permette agli agenti di leggere il contenuto delle board e di creare diagrammi, documenti e tabelle nelle board a cui l'utente può accedere. Ogni utente accede al proprio account Miro dal browser.",
  "marketplace.plugin.miro.app":
    "Lettura delle board e creazione di diagrammi, tramite il server MCP di Miro con accesso dal browser.",
  "marketplace.plugin.miro.prompt.summarizeBoard": "Riassumi i post-it sulla mia board della retrospettiva.",
  "marketplace.plugin.miro.prompt.flowchart":
    "Crea su una nuova board un diagramma di flusso del processo di registrazione degli utenti.",
  "marketplace.plugin.miro.prompt.boardToSpec": "Trasforma le idee di questa board in una breve specifica di prodotto.",
  "marketplace.plugin.mixpanel.tagline": "Analisi di prodotto e report",
  "marketplace.plugin.mixpanel.description":
    "Mixpanel permette agli agenti di interrogare eventi, funnel, retention e report salvati nei progetti a cui l'utente può accedere. Ogni utente accede al proprio account Mixpanel dal browser.",
  "marketplace.plugin.mixpanel.app":
    "Interrogazioni di eventi, funnel e retention, tramite il server MCP di Mixpanel con accesso dal browser.",
  "marketplace.plugin.mixpanel.prompt.signups":
    "Quante registrazioni abbiamo avuto ogni settimana in questo trimestre?",
  "marketplace.plugin.mixpanel.prompt.funnel": "Dove abbandonano gli utenti nel funnel di onboarding?",
  "marketplace.plugin.mixpanel.prompt.retention":
    "Confronta la retention a 30 giorni degli utenti delle ultime due release.",
  "marketplace.plugin.mobbin.tagline": "Riferimenti UI di app reali",
  "marketplace.plugin.mobbin.description":
    "Mobbin permette agli agenti di cercare schermate, flussi ed elementi UI di app mobile e web reali come riferimento di design. Ogni utente accede al proprio account Mobbin dal browser.",
  "marketplace.plugin.mobbin.app":
    "Ricerca di schermate, flussi ed elementi UI, tramite il server MCP di Mobbin con accesso dal browser.",
  "marketplace.plugin.mobbin.prompt.onboarding": "Mostrami i flussi di onboarding di app finanziarie popolari.",
  "marketplace.plugin.mobbin.prompt.paywall": "Trova esempi di schermate paywall su iOS.",
  "marketplace.plugin.mobbin.prompt.compare":
    "Confronta come tre app di viaggi disegnano la loro schermata di ricerca.",
  "marketplace.plugin.monarch.tagline": "Finanze personali e budget",
  "marketplace.plugin.monarch.description":
    "Monarch permette agli agenti di leggere conti, transazioni, budget e flusso di cassa nell'account Monarch dell'utente. Ogni utente accede al proprio account Monarch dal browser.",
  "marketplace.plugin.monarch.app":
    "Conti, transazioni, budget e flusso di cassa, tramite il server MCP di Monarch con accesso dal browser.",
  "marketplace.plugin.monarch.prompt.spending": "Quanto ho speso mangiando fuori il mese scorso?",
  "marketplace.plugin.monarch.prompt.budget": "In quali categorie del budget ho sforato questo mese?",
  "marketplace.plugin.monarch.prompt.cashFlow": "Riassumi le mie entrate e uscite degli ultimi tre mesi.",
  "marketplace.plugin.monday.tagline": "Board, elementi e aggiornamenti",
  "marketplace.plugin.monday.description":
    "monday.com permette agli agenti di leggere board ed elementi, creare e aggiornare elementi e pubblicare aggiornamenti nei workspace a cui l'utente può accedere. Un amministratore dell'account potrebbe dover prima installare l'app MCP di monday.",
  "marketplace.plugin.monday.app":
    "Lettura di board ed elementi, creazione di elementi e aggiornamenti, tramite il server MCP di monday.com con accesso dal browser.",
  "marketplace.plugin.monday.prompt.myItems": "Quali elementi sono assegnati a me e scadono questa settimana?",
  "marketplace.plugin.monday.prompt.stuck": "Quali elementi della board della roadmap di prodotto sono bloccati?",
  "marketplace.plugin.monday.prompt.newItem":
    "Crea un elemento sulla board del marketing per il lancio della newsletter con scadenza venerdì.",
  "marketplace.plugin.moomoo.tagline": "Quotazioni di mercato e conto di intermediazione",
  "marketplace.plugin.moomoo.description":
    "moomoo permette agli agenti di leggere quotazioni di mercato, posizioni e ordini, e di inserire ordini nel conto di intermediazione collegato. Gli ordini usano fondi reali.",
  "marketplace.plugin.moomoo.app":
    "Dati di mercato, posizioni e ordini, tramite il server MCP di moomoo con accesso dal browser.",
  "marketplace.plugin.moomoo.prompt.quote": "Qual è l'ultima quotazione di AAPL e come si è mossa oggi?",
  "marketplace.plugin.moomoo.prompt.positions":
    "Riassumi le mie posizioni attuali e il loro profitto o perdita non realizzati.",
  "marketplace.plugin.moomoo.prompt.orders": "Elenca i miei ordini aperti e le esecuzioni recenti.",
  "marketplace.plugin.mural.tagline": "Canvas, post-it e diagrammi",
  "marketplace.plugin.mural.description":
    "Mural permette agli agenti di leggere i mural e di aggiungervi post-it, testo e diagrammi nei workspace a cui l'utente può accedere. Ogni utente accede al proprio account Mural dal browser.",
  "marketplace.plugin.mural.app":
    "Lettura di mural e modifica del canvas, tramite il server MCP di Mural con accesso dal browser.",
  "marketplace.plugin.mural.prompt.summarize": "Riassumi le idee sul mio mural di brainstorming.",
  "marketplace.plugin.mural.prompt.cluster": "Raggruppa per temi i post-it di questo mural.",
  "marketplace.plugin.mural.prompt.journey": "Crea su un nuovo mural una customer journey map del nostro checkout.",
  "marketplace.plugin.navan.tagline": "Dati su viaggi e spese",
  "marketplace.plugin.navan.description":
    "Navan permette agli agenti di leggere dati su viaggi e spese, come riepiloghi di spesa, transazioni e dettagli della policy. Ogni utente accede al proprio account Navan dal browser.",
  "marketplace.plugin.navan.app": "Report su viaggi e spese, tramite il server MCP di Navan con accesso dal browser.",
  "marketplace.plugin.navan.prompt.travelSpend": "Quanto ha speso il nostro team in viaggi nell'ultimo trimestre?",
  "marketplace.plugin.navan.prompt.outOfPolicy": "Elenca le spese del mese scorso fuori policy.",
  "marketplace.plugin.navan.prompt.topVendors": "Su quali hotel e compagnie aeree abbiamo speso di più quest'anno?",
  "marketplace.plugin.northbeam.tagline": "Dati di attribuzione del marketing",
  "marketplace.plugin.northbeam.description":
    "Northbeam permette agli agenti di leggere ricavi attribuiti, spesa e ritorno sulla spesa pubblicitaria nei vari canali e campagne di marketing. Ogni utente accede al proprio account Northbeam dal browser.",
  "marketplace.plugin.northbeam.app":
    "Report su attribuzione e prestazioni dei canali, tramite il server MCP di Northbeam con accesso dal browser.",
  "marketplace.plugin.northbeam.prompt.roas": "Qual è stato il ROAS per canale negli ultimi 30 giorni?",
  "marketplace.plugin.northbeam.prompt.campaigns":
    "Quali campagne Meta hanno portato più ricavi attribuiti la settimana scorsa?",
  "marketplace.plugin.northbeam.prompt.spendTrend": "Confronta spesa e ricavi di questo mese con il mese scorso.",
  "marketplace.plugin.omneky.tagline": "Generazione di creatività pubblicitarie con IA",
  "marketplace.plugin.omneky.description":
    "Omneky permette agli agenti di leggere i dati del brand e di generare creatività pubblicitarie con immagini e video. La generazione usa crediti Omneky.",
  "marketplace.plugin.omneky.app":
    "Dati del brand e generazione di creatività pubblicitarie, tramite il server MCP di Omneky con accesso dal browser.",
  "marketplace.plugin.omneky.prompt.brand": "Riassumi le linee guida del brand salvate nel mio account Omneky.",
  "marketplace.plugin.omneky.prompt.imageAds":
    "Genera tre opzioni di inserzione con immagine per i nostri saldi estivi.",
  "marketplace.plugin.omneky.prompt.adCopy": "Scrivi dei titoli per un video pubblicitario sul nostro nuovo prodotto.",
  "marketplace.plugin.openart.tagline": "Immagini e video con IA",
  "marketplace.plugin.openart.description":
    "OpenArt permette agli agenti di generare e modificare immagini e video con modelli di IA. La generazione usa crediti OpenArt.",
  "marketplace.plugin.openart.app":
    "Generazione di immagini e video, tramite il server MCP di OpenArt con accesso dal browser.",
  "marketplace.plugin.openart.prompt.image": "Genera un'illustrazione ad acquerello di un faro al tramonto.",
  "marketplace.plugin.openart.prompt.video": "Crea un breve video di questa foto del prodotto che ruota lentamente.",
  "marketplace.plugin.openart.prompt.variations": "Crea tre varianti di stile della mia ultima immagine.",
  "marketplace.plugin.opusclip.tagline": "Clip brevi da video lunghi",
  "marketplace.plugin.opusclip.description":
    "OpusClip permette agli agenti di trasformare video lunghi in clip brevi e di leggere le clip e i progetti nell'account dell'utente. Ogni utente accede al proprio account OpusClip dal browser.",
  "marketplace.plugin.opusclip.app":
    "Generazione di clip e accesso ai progetti, tramite il server MCP di OpusClip con accesso dal browser.",
  "marketplace.plugin.opusclip.prompt.clip": "Crea clip brevi dal link di questa puntata del podcast.",
  "marketplace.plugin.opusclip.prompt.projects": "Elenca i miei progetti recenti e il loro stato.",
  "marketplace.plugin.opusclip.prompt.bestClips":
    "Quali clip del mio ultimo progetto hanno il punteggio di viralità più alto?",
  "marketplace.plugin.otter.tagline": "Trascrizioni e note delle riunioni",
  "marketplace.plugin.otter.description":
    "Otter.ai permette agli agenti di cercare e leggere trascrizioni e riassunti delle riunioni nell'account Otter dell'utente. L'accesso è di sola lettura.",
  "marketplace.plugin.otter.app":
    "Ricerca di riunioni e lettura delle trascrizioni, tramite il server MCP di Otter.ai con accesso dal browser.",
  "marketplace.plugin.otter.prompt.lastMeeting": "Riassumi la mia ultima riunione ed elenca le azioni da fare.",
  "marketplace.plugin.otter.prompt.search": "Trova le riunioni di questo mese in cui si è parlato di prezzi.",
  "marketplace.plugin.otter.prompt.followUp":
    "Scrivi una bozza di email di follow-up dalla chiamata di ieri con il cliente.",
  "marketplace.plugin.pandadoc.tagline": "Documenti, proposte e firme elettroniche",
  "marketplace.plugin.pandadoc.description":
    "PandaDoc permette agli agenti di elencare documenti e modelli, controllare lo stato dei documenti e creare documenti dai modelli. Ogni utente accede al proprio account PandaDoc dal browser.",
  "marketplace.plugin.pandadoc.app":
    "Accesso a documenti e modelli e creazione di documenti, tramite il server MCP di PandaDoc con accesso dal browser.",
  "marketplace.plugin.pandadoc.prompt.status": "Quali dei miei documenti aspettano una firma?",
  "marketplace.plugin.pandadoc.prompt.templates": "Elenca i miei modelli di proposta.",
  "marketplace.plugin.pandadoc.prompt.draft": "Crea una bozza di proposta per Acme Corp dal mio modello standard.",
  "marketplace.plugin.parallel.tagline": "Ricerca web ed estrazione",
  "marketplace.plugin.parallel.description":
    "Parallel permette agli agenti di cercare sul web, estrarre contenuti dalle pagine e rispondere alle domande partendo da prove web aggiornate. La ricerca e l'estrazione dalle pagine non richiedono né account né chiave.",
  "marketplace.plugin.parallel.app":
    "Ricerca web, estrazione dalle pagine e risposte basate sul web, tramite il server MCP di Parallel senza accesso.",
  "marketplace.plugin.parallel.prompt.search":
    "Trova le ultime note di rilascio di PostgreSQL e riassumi le nuove funzioni.",
  "marketplace.plugin.parallel.prompt.extract": "Estrai la tabella dei prezzi da questa pagina.",
  "marketplace.plugin.parallel.prompt.question":
    "Quali paesi europei hanno finora adottato il wallet digitale eIDAS 2.0? Cita le fonti.",
  "marketplace.plugin.pennylane.tagline": "Contabilità e fatture",
  "marketplace.plugin.pennylane.description":
    "Pennylane permette agli agenti di leggere dati contabili come fatture, transazioni e scritture di registro. L'accesso è di sola lettura.",
  "marketplace.plugin.pennylane.app":
    "Lettura di fatture, transazioni e registro, tramite il server MCP di Pennylane con accesso dal browser.",
  "marketplace.plugin.pennylane.prompt.unpaid": "Elenca le fatture dei clienti scadute.",
  "marketplace.plugin.pennylane.prompt.expenses":
    "Riassumi per categoria le spese verso i fornitori dell'ultimo trimestre.",
  "marketplace.plugin.pennylane.prompt.revenue":
    "Come sono andati i ricavi di questo mese rispetto allo stesso mese dell'anno scorso?",
  "marketplace.plugin.picsart.tagline": "Strumenti IA per immagini, video e audio",
  "marketplace.plugin.picsart.description":
    "Picsart permette agli agenti di generare e modificare immagini, video e audio con strumenti IA come la rimozione dello sfondo e l'ingrandimento. Alcuni strumenti usano crediti Picsart.",
  "marketplace.plugin.picsart.app":
    "Generazione e modifica di immagini, video e audio, tramite il server MCP di Picsart con accesso dal browser.",
  "marketplace.plugin.picsart.prompt.removeBg": "Rimuovi lo sfondo da questa foto del prodotto.",
  "marketplace.plugin.picsart.prompt.upscale": "Ingrandisci questa immagine al doppio delle dimensioni.",
  "marketplace.plugin.picsart.prompt.generate": "Genera un'immagine banner per l'apertura di una caffetteria.",
  "marketplace.plugin.pipedrive.tagline": "Trattative e contatti del CRM di vendita",
  "marketplace.plugin.pipedrive.description":
    "Pipedrive permette agli agenti di cercare e leggere trattative, contatti e attività, e di creare e aggiornare record nel CRM dell'utente. Ogni utente accede al proprio account Pipedrive dal browser.",
  "marketplace.plugin.pipedrive.app":
    "Gestione di trattative, contatti e attività, tramite il server MCP di Pipedrive con accesso dal browser.",
  "marketplace.plugin.pipedrive.prompt.pipeline": "Riassumi le mie trattative aperte per fase e valore.",
  "marketplace.plugin.pipedrive.prompt.stale": "Quali trattative non hanno avuto attività nelle ultime due settimane?",
  "marketplace.plugin.pipedrive.prompt.activity":
    "Aggiungi un'attività di chiamata di follow-up per la trattativa Acme lunedì prossimo.",
  "marketplace.plugin.planetscale.tagline": "Database, branch e analisi delle query",
  "marketplace.plugin.planetscale.description":
    "PlanetScale permette agli agenti di elencare database e branch, leggere schemi e analisi delle query, ed eseguire query nei limiti stabiliti dall'amministratore dell'organizzazione. Ogni utente accede al proprio account PlanetScale dal browser.",
  "marketplace.plugin.planetscale.app":
    "Accesso a database, branch, schemi e analisi delle query, tramite il server MCP di PlanetScale con accesso dal browser.",
  "marketplace.plugin.planetscale.prompt.databases": "Elenca i miei database e i loro branch.",
  "marketplace.plugin.planetscale.prompt.slowQueries":
    "Quali query sono state le più lente sul branch main questa settimana?",
  "marketplace.plugin.planetscale.prompt.schema": "Mostrami lo schema della tabella users sul branch main.",
  "marketplace.plugin.planningcenter.tagline": "Persone, servizi e gruppi della chiesa",
  "marketplace.plugin.planningcenter.description":
    "Planning Center permette agli agenti di leggere persone, piani dei servizi, gruppi, iscrizioni, check-in, calendario e dati sulle donazioni nell'organizzazione dell'utente. Ogni utente accede al proprio account Planning Center dal browser.",
  "marketplace.plugin.planningcenter.app":
    "Dati su persone, servizi, gruppi e donazioni, tramite il server MCP di Planning Center con accesso dal browser.",
  "marketplace.plugin.planningcenter.prompt.sunday":
    "Chi è in turno per servire questa domenica, e chi non ha ancora confermato?",
  "marketplace.plugin.planningcenter.prompt.checkins":
    "Come sono cambiate le presenze ai check-in negli ultimi due mesi?",
  "marketplace.plugin.planningcenter.prompt.groups": "Elenca i gruppi che si ritrovano nelle sere dei giorni feriali.",
  "marketplace.plugin.plaud.tagline": "Registrazioni, trascrizioni e riassunti",
  "marketplace.plugin.plaud.description":
    "Plaud permette agli agenti di cercare registrazioni e leggere trascrizioni e riassunti IA dall'account Plaud dell'utente. Ogni utente accede al proprio account Plaud dal browser.",
  "marketplace.plugin.plaud.app":
    "Ricerca di registrazioni, trascrizioni e riassunti, tramite il server MCP di Plaud con accesso dal browser.",
  "marketplace.plugin.plaud.prompt.latest": "Riassumi la mia registrazione più recente.",
  "marketplace.plugin.plaud.prompt.search": "Trova le registrazioni di questa settimana che parlano del budget.",
  "marketplace.plugin.plaud.prompt.notes":
    "Scrivi le note della riunione dalla registrazione di ieri, con decisioni e azioni da fare.",
  "marketplace.plugin.postman.tagline": "Raccolte API e workspace",
  "marketplace.plugin.postman.description":
    "Postman permette agli agenti di leggere e aggiornare workspace, raccolte, ambienti e specifiche API nell'account Postman dell'utente. Ogni utente accede al proprio account Postman dal browser.",
  "marketplace.plugin.postman.app":
    "Accesso a workspace, raccolte, ambienti e specifiche, tramite il server MCP di Postman con accesso dal browser.",
  "marketplace.plugin.postman.prompt.collections": "Elenca le raccolte nel workspace del mio team.",
  "marketplace.plugin.postman.prompt.document":
    "Scrivi la documentazione delle richieste nella mia raccolta Payments API.",
  "marketplace.plugin.profound.tagline": "Analisi della visibilità nella ricerca IA",
  "marketplace.plugin.profound.description":
    "Profound permette agli agenti di leggere come un brand compare nei motori di risposta IA, tra cui visibilità, citazioni e dati sui prompt. Ogni utente accede al proprio account Profound dal browser.",
  "marketplace.plugin.profound.app":
    "Report su visibilità, citazioni e prompt, tramite il server MCP di Profound con accesso dal browser.",
  "marketplace.plugin.profound.prompt.visibility":
    "Come è cambiata questo mese la visibilità del nostro brand nelle risposte IA?",
  "marketplace.plugin.profound.prompt.citations":
    "Quali domini sono citati più spesso nelle risposte sulla nostra categoria?",
  "marketplace.plugin.profound.prompt.competitors":
    "Confronta la nostra visibilità con quella dei nostri tre principali concorrenti.",
  "marketplace.plugin.public.tagline": "Conti di intermediazione e trading",
  "marketplace.plugin.public.description":
    "Public permette agli agenti di leggere conti, portafoglio, cronologia degli ordini e quotazioni di mercato di un cliente Public, e di visualizzare in anteprima e inserire ordini. Ogni utente accede al proprio account Public dal browser, e un ordine inserito in questo modo è un ordine reale con denaro reale.",
  "marketplace.plugin.public.app":
    "Conti, portafoglio, dati di mercato e ordini, tramite il server MCP di Public con accesso dal browser.",
  "marketplace.plugin.public.prompt.portfolio": "Riassumi il mio portafoglio Public e come si è mosso oggi.",
  "marketplace.plugin.public.prompt.quotes": "Quali sono le ultime quotazioni di AAPL e MSFT?",
  "marketplace.plugin.public.prompt.orders": "Quali dei miei ordini sono stati eseguiti questa settimana?",
  "marketplace.plugin.pylon.tagline": "Richieste di assistenza clienti",
  "marketplace.plugin.pylon.description":
    "Pylon permette agli agenti di cercare e aggiornare richieste di assistenza, account e contatti nel workspace Pylon dell'utente collegato. Un amministratore di Pylon deve prima attivare l'accesso MCP per il workspace.",
  "marketplace.plugin.pylon.app":
    "Richieste di assistenza, account e contatti, tramite il server MCP di Pylon con accesso dal browser.",
  "marketplace.plugin.pylon.prompt.waiting": "Quali richieste ad alta priorità aspettano ancora una nostra risposta?",
  "marketplace.plugin.pylon.prompt.accountIssues": "Riassumi le richieste aperte dell'account Acme.",
  "marketplace.plugin.pylon.prompt.draftReply":
    "Scrivi una bozza di risposta alla richiesta più recente sugli errori di login.",
  "marketplace.plugin.qonto.tagline": "Conti e carte aziendali",
  "marketplace.plugin.qonto.description":
    "Qonto permette agli agenti di leggere conti aziendali, saldi, carte e transazioni, e di agire sui dati Qonto entro i permessi dell'utente collegato. Ogni utente accede al proprio account Qonto dal browser.",
  "marketplace.plugin.qonto.app": "Conti, carte e transazioni, tramite il server MCP di Qonto con accesso dal browser.",
  "marketplace.plugin.qonto.prompt.balances": "Qual è il saldo di ciascuno dei miei conti Qonto?",
  "marketplace.plugin.qonto.prompt.missingReceipts":
    "Elenca le transazioni con carta del mese scorso che non hanno la ricevuta.",
  "marketplace.plugin.qonto.prompt.spendCategories": "Riassumi per categoria le nostre spese di questo trimestre.",
  "marketplace.plugin.quo.tagline": "Chiamate e SMS aziendali",
  "marketplace.plugin.quo.description":
    "Quo (già OpenPhone) permette agli agenti di leggere chiamate, SMS, trascrizioni delle chiamate e contatti nel workspace Quo dell'utente collegato, e di inviare messaggi. Ogni utente accede al proprio account Quo dal browser.",
  "marketplace.plugin.quo.app":
    "Chiamate, messaggi, trascrizioni e contatti, tramite il server MCP di Quo con accesso dal browser.",
  "marketplace.plugin.quo.prompt.missedCalls": "Riassumi le chiamate che ho perso ieri.",
  "marketplace.plugin.quo.prompt.lastCall": "Cosa ha detto il cliente nella mia ultima chiamata con Jordan?",
  "marketplace.plugin.quo.prompt.draftText": "Scrivi una bozza di risposta via SMS al messaggio non letto più recente.",
  "marketplace.plugin.raindrop.tagline": "Segnalibri ed evidenziazioni",
  "marketplace.plugin.raindrop.description":
    "Raindrop.io permette agli agenti di cercare, salvare e organizzare segnalibri, raccolte, tag ed evidenziazioni dell'utente collegato. Il server MCP è in beta e richiede un piano Raindrop.io Pro.",
  "marketplace.plugin.raindrop.app":
    "Segnalibri, raccolte, tag ed evidenziazioni, tramite il server MCP di Raindrop.io con accesso dal browser.",
  "marketplace.plugin.raindrop.prompt.findSaved": "Trova i miei articoli salvati sulle prestazioni di TypeScript.",
  "marketplace.plugin.raindrop.prompt.untagged": "Quali segnalibri nella mia raccolta Unsorted non hanno tag?",
  "marketplace.plugin.raindrop.prompt.highlights": "Riassumi le evidenziazioni che ho salvato questo mese.",
  "marketplace.plugin.ramp.tagline": "Spese, carte e fatture",
  "marketplace.plugin.ramp.description":
    "Ramp permette agli agenti di lavorare con dati di spesa come transazioni, carte e fatture per conto dell'utente collegato, entro i suoi permessi. Durante l'accesso l'utente sceglie l'accesso completo o di sola lettura.",
  "marketplace.plugin.ramp.app": "Transazioni, carte e fatture, tramite il server MCP di Ramp con accesso dal browser.",
  "marketplace.plugin.ramp.prompt.missingReceipts":
    "Quali delle mie transazioni con carta di questo mese non hanno la ricevuta?",
  "marketplace.plugin.ramp.prompt.departmentSpend":
    "Riassumi per reparto la spesa con carta aziendale dell'ultimo trimestre.",
  "marketplace.plugin.ramp.prompt.bills": "Quali fatture scadono nelle prossime due settimane?",
  "marketplace.plugin.readai.tagline": "Report e trascrizioni delle riunioni",
  "marketplace.plugin.readai.description":
    "Read AI permette agli agenti di cercare e leggere report, riassunti, trascrizioni e azioni da fare delle riunioni dell'utente collegato. Ogni utente accede al proprio account Read AI dal browser.",
  "marketplace.plugin.readai.app":
    "Report, trascrizioni e azioni da fare delle riunioni, tramite il server MCP di Read AI con accesso dal browser.",
  "marketplace.plugin.readai.prompt.yesterday": "Riassumi le mie riunioni di ieri.",
  "marketplace.plugin.readai.prompt.actionItems": "Quali azioni da fare mi sono state assegnate questa settimana?",
  "marketplace.plugin.readai.prompt.decision": "Cosa abbiamo deciso sulla data di lancio nell'ultimo sync di prodotto?",
  "marketplace.plugin.readwise.tagline": "Evidenziazioni e letture salvate",
  "marketplace.plugin.readwise.description":
    "Readwise permette agli agenti di cercare nelle evidenziazioni dell'utente collegato e di leggere i documenti salvati in Readwise Reader. Ogni utente accede al proprio account Readwise dal browser.",
  "marketplace.plugin.readwise.app":
    "Evidenziazioni e documenti di Reader, tramite il server MCP di Readwise con accesso dal browser.",
  "marketplace.plugin.readwise.prompt.topicHighlights": "Trova le mie evidenziazioni sulla formazione delle abitudini.",
  "marketplace.plugin.readwise.prompt.unread": "Cosa ho salvato in Reader questa settimana che non ho ancora letto?",
  "marketplace.plugin.readwise.prompt.bookSummary": "Riassumi le evidenziazioni dell'ultimo libro che ho finito.",
  "marketplace.plugin.refero.tagline": "Riferimenti di design UI",
  "marketplace.plugin.refero.description":
    "Refero permette agli agenti di cercare in una libreria di schermate, flussi e stili di app e siti reali come riferimento di design. Richiede un abbonamento Refero Pro.",
  "marketplace.plugin.refero.app":
    "Ricerca di riferimenti di design, tramite il server MCP di Refero con accesso dal browser.",
  "marketplace.plugin.refero.prompt.onboarding": "Trova schermate di onboarding di app fintech.",
  "marketplace.plugin.refero.prompt.pricing": "Mostrami pagine dei prezzi con un interruttore mensile e annuale.",
  "marketplace.plugin.refero.prompt.emptyStates": "Trova design di stati vuoti per un gestore di attività.",
  "marketplace.plugin.restream.tagline": "Dirette streaming e registrazioni",
  "marketplace.plugin.restream.description":
    "Restream permette agli agenti di leggere e gestire eventi di streaming, destinazioni, registrazioni, clip e analisi degli stream nell'account dell'utente collegato. Ogni utente accede al proprio account Restream dal browser.",
  "marketplace.plugin.restream.app":
    "Eventi, destinazioni, registrazioni e analisi, tramite il server MCP di Restream con accesso dal browser.",
  "marketplace.plugin.restream.prompt.upcoming": "Elenca le mie prossime dirette pianificate.",
  "marketplace.plugin.restream.prompt.viewers":
    "Quale delle mie destinazioni ha avuto più spettatori nella mia ultima diretta?",
  "marketplace.plugin.restream.prompt.recordings": "Trova le registrazioni delle mie dirette della settimana scorsa.",
  "marketplace.plugin.riverside.tagline": "Registrazioni, clip e trascrizioni",
  "marketplace.plugin.riverside.description":
    "Riverside permette agli agenti di cercare nelle trascrizioni delle registrazioni, creare clip e modificare registrazioni negli studi dell'utente collegato. Richiede un piano Riverside Grow o superiore.",
  "marketplace.plugin.riverside.app":
    "Registrazioni, clip e trascrizioni, tramite il server MCP di Riverside con accesso dal browser.",
  "marketplace.plugin.riverside.prompt.findTopic":
    "Trova dove il mio ospite ha parlato di prezzi nella puntata della settimana scorsa.",
  "marketplace.plugin.riverside.prompt.clipIdeas": "Suggeriscimi tre clip brevi dalla mia ultima registrazione.",
  "marketplace.plugin.riverside.prompt.transcriptSummary":
    "Riassumi la trascrizione della mia registrazione più recente.",
  "marketplace.plugin.roam.tagline": "Note a grafo e pagine",
  "marketplace.plugin.roam.description":
    "Roam Research permette agli agenti di cercare, leggere e aggiungere blocchi e pagine nei grafi Roam dell'utente collegato. Ogni utente accede al proprio account Roam dal browser.",
  "marketplace.plugin.roam.app":
    "Ricerca nel grafo, pagine e blocchi, tramite il server MCP di Roam Research con accesso dal browser.",
  "marketplace.plugin.roam.prompt.dailyNotes": "Cosa ho scritto nelle mie note giornaliere questa settimana?",
  "marketplace.plugin.roam.prompt.backlinks": "Trova tutti i blocchi che rimandano a [[Project Atlas]].",
  "marketplace.plugin.roam.prompt.addNotes":
    "Aggiungi alla mia pagina del giorno un blocco con le note della riunione di oggi.",
  "marketplace.plugin.runpod.tagline": "Pod GPU e serverless",
  "marketplace.plugin.runpod.description":
    "Runpod permette agli agenti di elencare e gestire pod, endpoint serverless, template e volumi di rete nell'account dell'utente collegato. I pod e gli endpoint che un agente crea usano il credito dell'account.",
  "marketplace.plugin.runpod.app":
    "Pod, endpoint serverless, template e volumi, tramite il server MCP di Runpod con accesso dal browser.",
  "marketplace.plugin.runpod.prompt.runningPods": "Elenca i miei pod in esecuzione e i loro tipi di GPU.",
  "marketplace.plugin.runpod.prompt.volumes": "Quali volumi di rete ho, e in quali data center?",
  "marketplace.plugin.runpod.prompt.templates": "Mostrami i template che ho creato.",
  "marketplace.plugin.runway.tagline": "Generazione di immagini e video con IA",
  "marketplace.plugin.runway.description":
    "Runway permette agli agenti di generare immagini e video con i modelli Runway nell'account dell'utente collegato. Ogni generazione usa i crediti dell'account.",
  "marketplace.plugin.runway.app":
    "Generazione di immagini e video, tramite il server MCP di Runway con accesso dal browser.",
  "marketplace.plugin.runway.prompt.productImage":
    "Genera un'immagine quadrata di prodotto con una tazza di ceramica su un tavolo di legno.",
  "marketplace.plugin.runway.prompt.shortVideo":
    "Crea un video di 5 secondi di una barchetta di carta sotto la pioggia.",
  "marketplace.plugin.runway.prompt.imageToVideo":
    "Trasforma questa immagine in un breve video con una lenta panoramica della camera.",
  "marketplace.plugin.ryze.tagline": "Analisi delle campagne pubblicitarie",
  "marketplace.plugin.ryze.description":
    "Ryze AI permette agli agenti di leggere e analizzare le prestazioni delle campagne Google Ads e Meta Ads negli account pubblicitari che l'utente collegato connette a Ryze AI.",
  "marketplace.plugin.ryze.app":
    "Analisi di Google Ads e Meta Ads, tramite il server MCP di Ryze AI con accesso dal browser.",
  "marketplace.plugin.ryze.prompt.costPerConversion":
    "Quali campagne Google Ads hanno avuto il costo per conversione più alto la settimana scorsa?",
  "marketplace.plugin.ryze.prompt.metaRoas": "Confronta spesa e ROAS di Meta Ads degli ultimi 30 giorni.",
  "marketplace.plugin.ryze.prompt.lowPerformers":
    "Quali gruppi di inserzioni vanno abbastanza male da dover essere rivisti?",
  "marketplace.plugin.salesloft.tagline": "Pipeline di vendita e cadenze",
  "marketplace.plugin.salesloft.description":
    "Salesloft permette agli agenti di leggere persone, account, cadenze, chiamate e trattative nel workspace Salesloft dell'utente collegato. Ogni utente accede al proprio account Salesloft dal browser.",
  "marketplace.plugin.salesloft.app":
    "Persone, account, cadenze, chiamate e trattative, tramite il server MCP di Salesloft con accesso dal browser.",
  "marketplace.plugin.salesloft.prompt.staleDeals": "Quali delle mie trattative non hanno attività da due settimane?",
  "marketplace.plugin.salesloft.prompt.callSummary": "Riassumi la mia ultima chiamata con l'account Acme.",
  "marketplace.plugin.salesloft.prompt.replies": "Quali persone nelle mie cadenze hanno risposto questa settimana?",
  "marketplace.plugin.sanity.tagline": "Query sui contenuti e documenti",
  "marketplace.plugin.sanity.description":
    "Sanity permette agli agenti di eseguire query GROQ, leggere e modificare documenti e cercare nella documentazione di Sanity nei progetti dell'utente collegato. Ogni utente accede al proprio account Sanity dal browser.",
  "marketplace.plugin.sanity.app":
    "Query GROQ, documenti e ricerca nella documentazione, tramite il server MCP di Sanity con accesso dal browser.",
  "marketplace.plugin.sanity.prompt.recentPosts":
    "Elenca i post del blog pubblicati questo mese nel mio dataset di produzione.",
  "marketplace.plugin.sanity.prompt.groq": "Scrivi una query GROQ per tutti i prodotti senza immagine.",
  "marketplace.plugin.sanity.prompt.draftDoc":
    'Scrivi la bozza di un nuovo documento articolo intitolato "Spring release notes".',
  "marketplace.plugin.scrapecreators.tagline": "Dati pubblici dei social media",
  "marketplace.plugin.scrapecreators.description":
    "Scrape Creators permette agli agenti di leggere profili, post e commenti pubblici di piattaforme social come TikTok, Instagram e YouTube. Durante l'accesso l'utente inserisce nel browser una chiave API di Scrape Creators e ogni richiesta usa i crediti dell'account.",
  "marketplace.plugin.scrapecreators.app":
    "Profili e post pubblici dei social media, tramite il server MCP di Scrape Creators con accesso dal browser.",
  "marketplace.plugin.scrapecreators.prompt.latestPosts": "Prendi gli ultimi 10 post dell'account Instagram @nasa.",
  "marketplace.plugin.scrapecreators.prompt.followers": "Confronta il numero di follower TikTok di @nike e @adidas.",
  "marketplace.plugin.scrapecreators.prompt.channelVideos": "Riassumi gli ultimi video del canale YouTube MKBHD.",
  "marketplace.plugin.searchatlas.tagline": "Dati su SEO, contenuti e pubblicità",
  "marketplace.plugin.searchatlas.description":
    "Search Atlas permette agli agenti di leggere dati su SEO, audit del sito, contenuti e PPC nell'account Search Atlas dell'utente collegato.",
  "marketplace.plugin.searchatlas.app":
    "Dati su SEO, audit del sito, contenuti e PPC, tramite il server MCP di Search Atlas con accesso dal browser.",
  "marketplace.plugin.searchatlas.prompt.lostRank":
    "Quali parole chiave del mio sito hanno perso posizioni questa settimana?",
  "marketplace.plugin.searchatlas.prompt.audit": "Riassumi i problemi principali del mio ultimo audit del sito.",
  "marketplace.plugin.searchatlas.prompt.outline": "Scrivi una scaletta per un post del blog sulla SEO locale.",
  "marketplace.plugin.semrush.tagline": "Dati su SEO e traffico",
  "marketplace.plugin.semrush.description":
    "Semrush permette agli agenti di leggere dati su parole chiave, domini, backlink e traffico con l'account Semrush dell'utente collegato. Le richieste usano le unità API di quell'account.",
  "marketplace.plugin.semrush.app":
    "Dati su parole chiave, domini, backlink e traffico, tramite il server MCP di Semrush con accesso dal browser.",
  "marketplace.plugin.semrush.prompt.competitors": "Quali domini sono concorrenti di notion.so nella ricerca organica?",
  "marketplace.plugin.semrush.prompt.longTail":
    "Trova parole chiave long-tail sulle scarpe da corsa con bassa difficoltà.",
  "marketplace.plugin.semrush.prompt.backlinks": "Confronta i profili di backlink di asana.com e monday.com.",
  "marketplace.plugin.seranking.tagline": "Dati SEO e audit dei siti",
  "marketplace.plugin.seranking.description":
    "SE Ranking permette agli agenti di leggere dati su parole chiave, backlink, concorrenti e audit del sito con l'account SE Ranking dell'utente collegato.",
  "marketplace.plugin.seranking.app":
    "Dati su parole chiave, backlink, concorrenti e audit, tramite il server MCP di SE Ranking con accesso dal browser.",
  "marketplace.plugin.seranking.prompt.rankings": "Come si sono mosse questa settimana le parole chiave che monitoro?",
  "marketplace.plugin.seranking.prompt.competitorKeywords":
    "Per quali parole chiave si posiziona il mio principale concorrente e io no?",
  "marketplace.plugin.seranking.prompt.auditErrors": "Elenca gli errori più gravi del mio ultimo audit del sito.",
  "marketplace.plugin.servicem8.tagline": "Interventi sul campo",
  "marketplace.plugin.servicem8.description":
    "ServiceM8 permette agli agenti di cercare e aggiornare lavori, clienti, preventivi e pianificazioni nell'account ServiceM8 dell'utente collegato.",
  "marketplace.plugin.servicem8.app":
    "Lavori, clienti, preventivi e pianificazione, tramite il server MCP di ServiceM8 con accesso dal browser.",
  "marketplace.plugin.servicem8.prompt.tomorrow": "Quali lavori sono pianificati per domani?",
  "marketplace.plugin.servicem8.prompt.openQuotes":
    "Elenca i preventivi inviati questo mese che non sono ancora stati accettati.",
  "marketplace.plugin.servicem8.prompt.jobNote":
    "Scrivi la bozza di una nota di lavoro per la riparazione idraulica al 12 di King Street.",
  "marketplace.plugin.smartlead.tagline": "Campagne di cold email",
  "marketplace.plugin.smartlead.description":
    "Smartlead permette agli agenti di leggere e gestire campagne email, lead e account di invio, e di controllare statistiche delle campagne e deliverability, nell'account Smartlead dell'utente collegato.",
  "marketplace.plugin.smartlead.app":
    "Campagne, lead e deliverability, tramite il server MCP di Smartlead con accesso dal browser.",
  "marketplace.plugin.smartlead.prompt.replyRates":
    "Quali campagne hanno avuto il tasso di risposta più alto la settimana scorsa?",
  "marketplace.plugin.smartlead.prompt.warmup": "Quali dei miei account email hanno problemi di warmup?",
  "marketplace.plugin.smartlead.prompt.draftSequence":
    "Scrivi una sequenza di follow-up in tre passaggi per una nuova campagna, ma non avviarla.",
  "marketplace.plugin.snaptrade.tagline": "Dati dei portafogli di intermediazione",
  "marketplace.plugin.snaptrade.description":
    "SnapTrade permette agli agenti di leggere saldi, posizioni, ordini e movimenti dei conti di intermediazione che l'utente collegato connette a SnapTrade. Questo server è di sola lettura e non può inserire operazioni.",
  "marketplace.plugin.snaptrade.app":
    "Saldi, posizioni, ordini e movimenti, tramite il server MCP di SnapTrade con accesso dal browser.",
  "marketplace.plugin.snaptrade.prompt.positions":
    "Riassumi le mie posizioni in tutti i miei conti di intermediazione collegati.",
  "marketplace.plugin.snaptrade.prompt.balances": "Quanta liquidità c'è in ciascuno dei miei conti di intermediazione?",
  "marketplace.plugin.snaptrade.prompt.activity": "Quali dividendi ho ricevuto il mese scorso?",
  "marketplace.plugin.sonarqube.tagline": "Qualità del codice e problemi di sicurezza",
  "marketplace.plugin.sonarqube.description":
    "SonarQube Cloud permette agli agenti di leggere problemi, hotspot di sicurezza, stato del quality gate e metriche dei progetti nelle organizzazioni dell'utente collegato. Questo indirizzo è per la regione UE di SonarQube Cloud.",
  "marketplace.plugin.sonarqube.app":
    "Problemi, hotspot di sicurezza e quality gate, tramite il server MCP di SonarQube Cloud con accesso dal browser.",
  "marketplace.plugin.sonarqube.prompt.qualityGate": "Il quality gate è passato sul branch main del mio progetto?",
  "marketplace.plugin.sonarqube.prompt.criticalIssues": "Elenca i problemi critici del mio progetto ancora aperti.",
  "marketplace.plugin.sonarqube.prompt.hotspot":
    "Spiegami l'hotspot di sicurezza più recente del mio progetto e suggerisci una correzione.",
  "marketplace.plugin.spacefast.tagline": "Pubblica pagine come Space",
  "marketplace.plugin.spacefast.description":
    "Spacefast permette agli agenti di pubblicare siti web, report e dashboard come Space, e di elencare e aggiornare gli Space dell'utente collegato.",
  "marketplace.plugin.spacefast.app":
    "Pubblicazione e aggiornamento di Space, tramite il server MCP di Spacefast con accesso dal browser.",
  "marketplace.plugin.spacefast.prompt.publishReport": "Pubblica questo report come Space.",
  "marketplace.plugin.spacefast.prompt.listSpaces":
    "Elenca i miei Space e quando è stato aggiornato l'ultima volta ciascuno.",
  "marketplace.plugin.spacefast.prompt.bakerySite":
    "Crea un sito di una pagina per la mia panetteria e pubblicalo come Space.",
  "marketplace.plugin.speko.tagline": "Agenti vocali con IA",
  "marketplace.plugin.speko.description":
    "Speko permette agli agenti di creare e gestire agenti vocali con IA, e di leggere le loro chiamate, sessioni, basi di conoscenza e valutazioni, nell'account Speko dell'utente collegato.",
  "marketplace.plugin.speko.app":
    "Agenti vocali, chiamate e basi di conoscenza, tramite il server MCP di Speko con accesso dal browser.",
  "marketplace.plugin.speko.prompt.listAgents": "Elenca i miei agenti vocali e i loro numeri di telefono.",
  "marketplace.plugin.speko.prompt.todayCalls": "Riassumi le chiamate gestite oggi dal mio agente di supporto.",
  "marketplace.plugin.speko.prompt.draftPrompt":
    "Scrivi la bozza di un prompt di sistema per un agente vocale che prenota appuntamenti dal dentista.",
  "marketplace.plugin.square.tagline": "Pagamenti, ordini e catalogo",
  "marketplace.plugin.square.description":
    "Square permette agli agenti di leggere e gestire pagamenti, ordini, articoli del catalogo, clienti e inventario nell'account Square del venditore collegato.",
  "marketplace.plugin.square.app":
    "Pagamenti, ordini, catalogo e clienti, tramite il server MCP di Square con accesso dal browser.",
  "marketplace.plugin.square.prompt.sales": "Quante sono state le mie vendite totali di ieri?",
  "marketplace.plugin.square.prompt.lowStock": "Quali articoli del catalogo hanno scorte basse?",
  "marketplace.plugin.square.prompt.regulars": "Quali clienti sono venuti più di cinque volte questo mese?",
  "marketplace.plugin.statsig.tagline": "Feature gate ed esperimenti",
  "marketplace.plugin.statsig.description":
    "Statsig permette agli agenti di cercare feature gate, configurazioni dinamiche, esperimenti e metriche in un progetto Statsig, e di preparare modifiche a cui si applicano comunque le regole di revisione del progetto. Ogni utente accede al proprio account Statsig dal browser.",
  "marketplace.plugin.statsig.app":
    "Ricerca e modifica di feature gate, esperimenti e metriche, tramite il server MCP di Statsig con accesso dal browser.",
  "marketplace.plugin.statsig.prompt.staleGates":
    "Quali feature gate sono completamente rilasciati da più di un mese e si possono ripulire?",
  "marketplace.plugin.statsig.prompt.experimentResults": "Riassumi i risultati finora dell'esperimento sul checkout.",
  "marketplace.plugin.statsig.prompt.gateDraft":
    "Prepara un nuovo feature gate per la pagina di ricerca beta, solo per gli utenti interni.",
  "marketplace.plugin.sunsama.tagline": "Pianificazione giornaliera e attività",
  "marketplace.plugin.sunsama.description":
    "Sunsama permette agli agenti di leggere il piano giornaliero, creare e aggiornare attività e sotto-attività, e organizzarle in canali. Ogni utente accede al proprio account Sunsama dal browser.",
  "marketplace.plugin.sunsama.app":
    "Gestione del piano giornaliero, delle attività e delle sotto-attività, tramite il server MCP di Sunsama con accesso dal browser.",
  "marketplace.plugin.sunsama.prompt.today": "Cosa c'è nel mio piano di oggi, e quanto tempo è pianificato?",
  "marketplace.plugin.sunsama.prompt.backlog": "Quali attività nel mio backlog non hanno una stima di tempo?",
  "marketplace.plugin.sunsama.prompt.addTask":
    "Aggiungi per domani un'attività per rivedere il budget trimestrale, con una stima di 30 minuti.",
  "marketplace.plugin.superhuman.tagline": "Email e calendario",
  "marketplace.plugin.superhuman.description":
    "Superhuman Mail permette agli agenti di cercare nella posta in arrivo, leggere conversazioni, scrivere bozze di risposta e cercare eventi del calendario nell'account Superhuman collegato. Le bozze compaiono in Superhuman Mail perché l'utente le riveda.",
  "marketplace.plugin.superhuman.app":
    "Ricerca nella posta, lettura delle conversazioni, bozze di risposta e ricerca nel calendario, tramite il server MCP di Superhuman con accesso dal browser.",
  "marketplace.plugin.superhuman.prompt.inboxSummary":
    "Riassumi le email non lette di questa mattina che richiedono una risposta.",
  "marketplace.plugin.superhuman.prompt.findThread":
    "Trova l'ultima conversazione con l'agenzia di design sulla data di lancio.",
  "marketplace.plugin.superhuman.prompt.draftReply":
    "Scrivi una bozza di risposta ad Anna che propone una riunione giovedì pomeriggio.",
  "marketplace.plugin.superme.tagline": "Consigli da persone esperte",
  "marketplace.plugin.superme.description":
    "SuperMe permette agli agenti di fare domande a profili IA che i professionisti addestrano sui propri scritti e sul proprio lavoro, e di ottenere risposte basate sulla loro esperienza. Ogni utente accede al proprio account SuperMe dal browser.",
  "marketplace.plugin.superme.app":
    "Domande ai profili IA degli esperti, tramite il server MCP di SuperMe con accesso dal browser.",
  "marketplace.plugin.superme.prompt.pricingAdvice":
    "Chiedi a persone che hanno gestito startup B2B come hanno deciso i loro primi prezzi.",
  "marketplace.plugin.superme.prompt.hiring":
    "Cosa dicono gli engineering manager esperti sull'assunzione del primo platform engineer?",
  "marketplace.plugin.superme.prompt.fundraise":
    "Trova persone che hanno raccolto un round seed e riassumi i loro consigli sugli aggiornamenti agli investitori.",
  "marketplace.plugin.supermemory.tagline": "Memoria tra le conversazioni",
  "marketplace.plugin.supermemory.description":
    "Supermemory permette agli agenti di salvare fatti e preferenze e di richiamarli più tardi in altre conversazioni e strumenti. Ogni utente accede al proprio account Supermemory dal browser.",
  "marketplace.plugin.supermemory.app":
    "Salvataggio e richiamo della memoria, tramite il server MCP di Supermemory con accesso dal browser.",
  "marketplace.plugin.supermemory.prompt.recall": "Cosa ricordi delle mie preferenze per le revisioni del codice?",
  "marketplace.plugin.supermemory.prompt.save":
    "Ricorda che il database di staging passa alla nuova regione la prossima settimana.",
  "marketplace.plugin.supermemory.prompt.project": "Cosa abbiamo deciso il mese scorso sul progetto di onboarding?",
  "marketplace.plugin.svelte.tagline": "Documentazione di Svelte e SvelteKit",
  "marketplace.plugin.svelte.description":
    "Svelte dà agli agenti la documentazione aggiornata di Svelte 5 e SvelteKit, controlla i componenti Svelte alla ricerca di problemi e crea link al Playground. Non richiede né account né chiave.",
  "marketplace.plugin.svelte.app":
    "Documentazione di Svelte, controllo dei componenti e link al Playground, tramite il server MCP di Svelte senza accesso.",
  "marketplace.plugin.svelte.prompt.runes": "Come migro questo componente dagli store alle rune?",
  "marketplace.plugin.svelte.prompt.autofix":
    "Controlla questo componente Svelte alla ricerca di problemi e suggerisci correzioni.",
  "marketplace.plugin.svelte.prompt.load": "Come carico i dati lato server in una pagina SvelteKit?",
  "marketplace.plugin.syncro.tagline": "Ticket e asset per MSP",
  "marketplace.plugin.syncro.description":
    "Syncro permette agli agenti di leggere e aggiornare ticket, clienti, asset e fatture nell'account Syncro PSA e RMM. Ogni utente accede al proprio account Syncro dal browser.",
  "marketplace.plugin.syncro.app":
    "Accesso a ticket, clienti, asset e fatture, tramite il server MCP di Syncro con accesso dal browser.",
  "marketplace.plugin.syncro.prompt.openTickets": "Quali ticket aperti non vengono aggiornati da tre giorni?",
  "marketplace.plugin.syncro.prompt.customerAssets":
    "Elenca gli asset del cliente Acme Dental e il loro ultimo check-in.",
  "marketplace.plugin.syncro.prompt.ticketNote":
    "Scrivi una bozza di nota sul ticket della stampante che riassume i passaggi fatti finora.",
  "marketplace.plugin.tableau.tagline": "Analisi su Tableau Cloud",
  "marketplace.plugin.tableau.description":
    "Tableau permette agli agenti di trovare origini dati pubblicate, interrogarle e leggere cartelle di lavoro, viste e metriche Pulse su Tableau Cloud con i permessi dell'utente collegato. Ogni utente accede al proprio sito Tableau Cloud dal browser.",
  "marketplace.plugin.tableau.app":
    "Query sulle origini dati, ricerca di cartelle di lavoro e viste e metriche Pulse, tramite il server MCP di Tableau con accesso dal browser.",
  "marketplace.plugin.tableau.prompt.salesRegion":
    "Quale regione ha avuto le vendite più alte nell'ultimo trimestre nell'origine dati Superstore?",
  "marketplace.plugin.tableau.prompt.findDashboard":
    "Trova le dashboard sul churn dei clienti e dimmi chi ne è il proprietario.",
  "marketplace.plugin.tableau.prompt.metricTrend":
    "Come è cambiata nell'ultimo mese la metrica degli utenti attivi settimanali?",
  "marketplace.plugin.tavily.tagline": "Ricerca web per agenti",
  "marketplace.plugin.tavily.description":
    "Tavily permette agli agenti di cercare sul web, estrarre il contenuto delle pagine ed esplorare o mappare un sito. Ogni utente accede al proprio account Tavily dal browser e le ricerche usano i crediti di quell'account.",
  "marketplace.plugin.tavily.app":
    "Ricerca web, estrazione dalle pagine ed esplorazione di siti, tramite il server MCP di Tavily con accesso dal browser.",
  "marketplace.plugin.tavily.prompt.news":
    "Cerca le notizie di questa settimana sulla regolamentazione UE dell'IA e riassumile con le fonti.",
  "marketplace.plugin.tavily.prompt.extract": "Estrai la tabella dei prezzi dalla pagina dei prezzi del fornitore.",
  "marketplace.plugin.tavily.prompt.siteMap":
    "Mappa il sito della documentazione ed elenca le pagine sull'autenticazione.",
  "marketplace.plugin.tessie.tagline": "Dati dei veicoli Tesla",
  "marketplace.plugin.tessie.description":
    "Tessie permette agli agenti di leggere lo stato dei veicoli Tesla dell'utente, come batteria, ricarica, posizione e cronologia dei viaggi, e di inviare i comandi al veicolo consentiti dall'account. Ogni utente si collega con un token di accesso del proprio account Tessie. Il token può controllare i veicoli, quindi usalo solo con agenti di cui ti fidi.",
  "marketplace.plugin.tessie.app":
    "Stato del veicolo, cronologia dei viaggi e comandi al veicolo, tramite il server MCP di Tessie con un token di accesso.",
  "marketplace.plugin.tessie.prompt.battery":
    "Qual è il livello della batteria della mia auto e l'autonomia in questo momento?",
  "marketplace.plugin.tessie.prompt.drives":
    "Riassumi i miei viaggi della settimana scorsa, con distanza ed energia usata.",
  "marketplace.plugin.tessie.prompt.charging": "Quanto ho caricato a casa questo mese?",
  "marketplace.plugin.tinyfish.tagline": "Ricerca e navigazione sul web",
  "marketplace.plugin.tinyfish.description":
    "TinyFish permette agli agenti di cercare sul web, recuperare pagine ed eseguire agenti browser che navigano nei siti ed estraggono dati. Ogni utente accede al proprio account TinyFish dal browser e le esecuzioni di browser e agenti usano i crediti di quell'account.",
  "marketplace.plugin.tinyfish.app":
    "Ricerca web, recupero di pagine e agenti browser, tramite il server MCP di TinyFish con accesso dal browser.",
  "marketplace.plugin.tinyfish.prompt.comparePrices":
    "Confronta i prezzi di listino di questo modello di laptop su tre siti di vendita.",
  "marketplace.plugin.tinyfish.prompt.extractList":
    "Raccogli i nomi e le date dei prossimi eventi dal sito di questa conferenza.",
  "marketplace.plugin.tinyfish.prompt.search":
    "Cerca recensioni recenti di scrivanie regolabili in altezza e riassumile.",
  "marketplace.plugin.tradingview.tagline": "Dati di mercato e analisi",
  "marketplace.plugin.tradingview.description":
    "TradingView permette agli agenti di leggere dati di mercato e analisi sui simboli, come prezzi e indicatori tecnici, con l'account TradingView collegato. Non inserisce operazioni.",
  "marketplace.plugin.tradingview.app":
    "Dati di mercato e analisi tecnica, tramite il server MCP di TradingView con accesso dal browser.",
  "marketplace.plugin.tradingview.prompt.symbolOverview":
    "Dammi una panoramica dell'andamento del prezzo di AAPL nell'ultimo mese.",
  "marketplace.plugin.tradingview.prompt.indicators":
    "Cosa mostrano l'RSI e le medie mobili di BTCUSD sul grafico giornaliero?",
  "marketplace.plugin.tradingview.prompt.compare":
    "Confronta l'andamento da inizio anno dell'S&P 500 e del Nasdaq 100.",
  "marketplace.plugin.transcriptapi.tagline": "Trascrizioni di YouTube",
  "marketplace.plugin.transcriptapi.description":
    "TranscriptAPI permette agli agenti di ottenere le trascrizioni dei video di YouTube e di cercare video e canali di YouTube. Ogni utente accede al proprio account TranscriptAPI dal browser e le richieste usano i crediti di quell'account.",
  "marketplace.plugin.transcriptapi.app":
    "Trascrizioni di YouTube e ricerca di video, tramite il server MCP di TranscriptAPI con accesso dal browser.",
  "marketplace.plugin.transcriptapi.prompt.summarizeVideo":
    "Prendi la trascrizione di questo video di YouTube e riassumi i punti principali.",
  "marketplace.plugin.transcriptapi.prompt.quotes":
    "Trova cosa dice il relatore sui prezzi in questo intervento, con i timestamp.",
  "marketplace.plugin.transcriptapi.prompt.channelVideos":
    "Elenca gli ultimi video di questo canale e i loro argomenti.",
  "marketplace.plugin.truthifi.tagline": "Analisi dei conti di investimento",
  "marketplace.plugin.truthifi.description":
    "Truthifi permette agli agenti di leggere i conti di investimento collegati dell'utente, le posizioni, i costi e le prestazioni. L'accesso è di sola lettura e ogni utente accede al proprio account Truthifi dal browser.",
  "marketplace.plugin.truthifi.app":
    "Dati dei conti di investimento in sola lettura, tramite il server MCP di Truthifi con accesso dal browser.",
  "marketplace.plugin.truthifi.prompt.allocation": "Qual è la mia attuale allocazione degli asset in tutti i conti?",
  "marketplace.plugin.truthifi.prompt.fees": "Quali dei miei fondi hanno i costi più alti?",
  "marketplace.plugin.truthifi.prompt.performance":
    "Come è andato il mio portafoglio quest'anno rispetto all'anno scorso?",
  "marketplace.plugin.turso.tagline": "Database Turso Cloud",
  "marketplace.plugin.turso.description":
    "Turso permette agli agenti di elencare e gestire i database in un account Turso Cloud e di eseguire SQL su di essi. Ogni utente accede al proprio account Turso dal browser.",
  "marketplace.plugin.turso.app":
    "Gestione dei database e query SQL, tramite il server MCP di Turso con accesso dal browser.",
  "marketplace.plugin.turso.prompt.listDbs": "Elenca i miei database Turso e le regioni in cui girano.",
  "marketplace.plugin.turso.prompt.schema": "Mostrami lo schema delle tabelle nel database app.",
  "marketplace.plugin.turso.prompt.query":
    "Quanti utenti si sono registrati negli ultimi sette giorni, dalla tabella users?",
  "marketplace.plugin.twilioDocs.tagline": "Documentazione delle API Twilio",
  "marketplace.plugin.twilioDocs.description":
    "Twilio Docs permette agli agenti di cercare nella documentazione di Twilio e di leggere gli schemi completi dei parametri delle operazioni delle API Twilio, come Messaging, Voice e Verify. Non richiede né account né chiave.",
  "marketplace.plugin.twilioDocs.app":
    "Ricerca nella documentazione Twilio e negli schemi delle API, tramite il server MCP di Twilio senza accesso.",
  "marketplace.plugin.twilioDocs.prompt.sendSms":
    "Quali parametri richiede l'API Twilio per inviare un SMS con un callback di stato?",
  "marketplace.plugin.twilioDocs.prompt.verify": "Come avvio e controllo una verifica del telefono con Twilio Verify?",
  "marketplace.plugin.twilioDocs.prompt.a2p": "Cosa mi serve per registrarmi ai messaggi A2P 10DLC negli Stati Uniti?",
  "marketplace.plugin.typeform.tagline": "Moduli e risposte",
  "marketplace.plugin.typeform.description":
    "Typeform permette agli agenti di creare e modificare moduli, e di leggere e analizzare le risposte ai moduli nell'account collegato. Ogni utente accede al proprio account Typeform dal browser.",
  "marketplace.plugin.typeform.app":
    "Creazione di moduli e analisi delle risposte, tramite il server MCP di Typeform con accesso dal browser.",
  "marketplace.plugin.typeform.prompt.summarizeResponses":
    "Riassumi le risposte al modulo di feedback dei clienti di questo mese.",
  "marketplace.plugin.typeform.prompt.draftForm":
    "Scrivi la bozza di un modulo di iscrizione a un evento con cinque domande.",
  "marketplace.plugin.typeform.prompt.lowScores": "Chi ha dato un punteggio inferiore a 6, e cosa ha scritto?",
  "marketplace.plugin.typefully.tagline": "Bozze di post social",
  "marketplace.plugin.typefully.description":
    "Typefully permette agli agenti di scrivere e modificare bozze, gestire la coda di pubblicazione e pianificare post per gli account social dell'utente collegato. Ogni utente accede al proprio account Typefully dal browser.",
  "marketplace.plugin.typefully.app":
    "Scrittura di bozze, gestione della coda e pianificazione, tramite il server MCP di Typefully con accesso dal browser.",
  "marketplace.plugin.typefully.prompt.threadDraft":
    "Scrivi la bozza di un thread su cosa abbiamo rilasciato questa settimana, partendo da queste note di rilascio.",
  "marketplace.plugin.typefully.prompt.queue": "Quali post ci sono nella mia coda per i prossimi sette giorni?",
  "marketplace.plugin.typefully.prompt.rewrite": "Riscrivi la mia ultima bozza in modo più breve e più chiaro.",
  "marketplace.plugin.ubersuggest.tagline": "Ricerca di parole chiave SEO",
  "marketplace.plugin.ubersuggest.description":
    "Ubersuggest permette agli agenti di leggere idee di parole chiave, volumi di ricerca, traffico dei domini, backlink e dati degli audit dei siti. L'accesso è di sola lettura e ogni utente accede al proprio account Ubersuggest dal browser.",
  "marketplace.plugin.ubersuggest.app":
    "Dati su parole chiave, traffico, backlink e audit dei siti, tramite il server MCP di NP Digital con accesso dal browser.",
  "marketplace.plugin.ubersuggest.prompt.keywords":
    "Trova idee di parole chiave per un software di gestione dei progetti, con il loro volume di ricerca.",
  "marketplace.plugin.ubersuggest.prompt.competitor":
    "Quali sono le pagine principali del dominio di un concorrente per traffico stimato?",
  "marketplace.plugin.ubersuggest.prompt.backlinks":
    "Riassumi i backlink del mio sito e i domini di provenienza più forti.",
  "marketplace.plugin.upwork.tagline": "Lavori freelance e talenti",
  "marketplace.plugin.upwork.description":
    "Upwork permette agli agenti di cercare lavori e freelance, scrivere bozze di annunci di lavoro e rivedere proposte e contratti nell'account Upwork collegato. Ogni utente accede al proprio account Upwork dal browser.",
  "marketplace.plugin.upwork.app":
    "Ricerca di lavori e talenti, bozze di annunci e revisione delle proposte, tramite il server MCP di Upwork con accesso dal browser.",
  "marketplace.plugin.upwork.prompt.findTalent":
    "Trova sviluppatori React freelance con ottime recensioni e una tariffa sotto gli 80 $ all'ora.",
  "marketplace.plugin.upwork.prompt.draftJob":
    "Scrivi la bozza di un annuncio per un progetto di design di un logo di due settimane.",
  "marketplace.plugin.upwork.prompt.proposals":
    "Riassumi le proposte al mio lavoro di inserimento dati e mettile in classifica.",
  "marketplace.plugin.videogen.tagline": "Creazione di video con IA",
  "marketplace.plugin.videogen.description":
    "VideoGen permette agli agenti di creare video, immagini, voci narranti e musica da uno script o da un prompt nell'account VideoGen collegato. Ogni utente accede al proprio account VideoGen dal browser.",
  "marketplace.plugin.videogen.app":
    "Generazione di video, immagini e voci narranti, tramite il server MCP di VideoGen con accesso dal browser.",
  "marketplace.plugin.videogen.prompt.explainer":
    "Crea un video esplicativo di 60 secondi da questa descrizione del prodotto.",
  "marketplace.plugin.videogen.prompt.voiceover":
    "Crea una voce narrante per questo script con una voce calma e chiara.",
  "marketplace.plugin.videogen.prompt.socialClip":
    "Trasforma questo post del blog in un breve video verticale per i social media.",
  "marketplace.plugin.vidiq.tagline": "Ricerca e analisi su YouTube",
  "marketplace.plugin.vidiq.description":
    "vidIQ permette agli agenti di leggere statistiche di canali e video di YouTube, dati sulle parole chiave e tendenze. L'accesso è di sola lettura e ogni utente accede al proprio account vidIQ dal browser.",
  "marketplace.plugin.vidiq.app":
    "Analisi dei canali YouTube e ricerca di parole chiave, tramite il server MCP di vidIQ con accesso dal browser.",
  "marketplace.plugin.vidiq.prompt.topVideos":
    "Quali dei miei video hanno avuto più visualizzazioni negli ultimi 90 giorni?",
  "marketplace.plugin.vidiq.prompt.keywords":
    "Trova idee di parole chiave per un video sull'espresso fatto in casa, con la loro concorrenza.",
  "marketplace.plugin.vidiq.prompt.competitors":
    "Confronta la crescita del mio canale con quella di due canali simili.",
  "marketplace.plugin.webflow.tagline": "Siti e contenuti CMS",
  "marketplace.plugin.webflow.description":
    "Webflow permette agli agenti di leggere e aggiornare siti, pagine e raccolte CMS nei workspace Webflow che l'utente collegato autorizza. Ogni utente accede al proprio account Webflow dal browser.",
  "marketplace.plugin.webflow.app":
    "Gestione di siti, pagine e CMS, tramite il server MCP di Webflow con accesso dal browser.",
  "marketplace.plugin.webflow.prompt.cmsItems":
    "Elenca gli elementi in bozza nella raccolta del blog e quando sono stati modificati l'ultima volta.",
  "marketplace.plugin.webflow.prompt.seoCheck": "Quali pagine del mio sito non hanno la meta description?",
  "marketplace.plugin.webflow.prompt.draftPost": "Crea nel CMS una bozza di post del blog da queste note.",
  "marketplace.plugin.wellnessproject.tagline": "Dati di fitness e salute",
  "marketplace.plugin.wellnessproject.description":
    "Wellness Project permette agli agenti di leggere e registrare allenamenti, alimentazione, sonno, misure del corpo e dati dei dispositivi indossabili nell'account collegato. Ogni utente accede al proprio account Wellness Project dal browser.",
  "marketplace.plugin.wellnessproject.app":
    "Dati su allenamenti, alimentazione, sonno e dispositivi indossabili, tramite il server MCP di Wellness Project con accesso dal browser.",
  "marketplace.plugin.wellnessproject.prompt.trainingWeek":
    "Riassumi il mio volume di allenamento di questa settimana rispetto alla scorsa.",
  "marketplace.plugin.wellnessproject.prompt.sleepTrend": "Come è cambiato il mio sonno nell'ultimo mese?",
  "marketplace.plugin.wellnessproject.prompt.logWorkout":
    "Registra l'allenamento di oggi: 5 serie da 5 squat a 100 kg.",
  "marketplace.plugin.whop.tagline": "Prodotti digitali e abbonamenti",
  "marketplace.plugin.whop.description":
    "Whop permette agli agenti di leggere e modificare i dati live nell'account Whop collegato, come prodotti, abbonamenti e pagamenti, e di cercare nella documentazione per sviluppatori di Whop. Ogni utente accede al proprio account Whop dal browser.",
  "marketplace.plugin.whop.app":
    "Dati live di Whop e ricerca nella documentazione, tramite il server MCP di Whop con accesso dal browser.",
  "marketplace.plugin.whop.prompt.members": "Quanti abbonamenti attivi ha ciascuno dei miei prodotti?",
  "marketplace.plugin.whop.prompt.revenue": "Riassumi per prodotto i pagamenti degli ultimi 30 giorni.",
  "marketplace.plugin.whop.prompt.apiDocs":
    "Come verifico un webhook di Whop nella mia app? Controlla la documentazione.",
  "marketplace.plugin.windsor.tagline": "Dati di marketing da molte fonti",
  "marketplace.plugin.windsor.description":
    "Windsor.ai permette agli agenti di interrogare dati di marketing e analisi dalle fonti collegate all'account Windsor.ai dell'utente, come Google Ads, Meta Ads, GA4 e HubSpot. Ogni utente accede al proprio account Windsor.ai dal browser.",
  "marketplace.plugin.windsor.app":
    "Interrogazione di dati di marketing e analisi, tramite il server MCP di Windsor.ai con accesso dal browser.",
  "marketplace.plugin.windsor.prompt.adSpend":
    "Confronta la spesa pubblicitaria e le conversioni di Google Ads e Meta Ads del mese scorso.",
  "marketplace.plugin.windsor.prompt.campaigns":
    "Quali campagne hanno avuto il costo per acquisizione più alto in questo trimestre?",
  "marketplace.plugin.windsor.prompt.traffic": "Riassumi le sessioni GA4 per canale degli ultimi 30 giorni.",
  "marketplace.plugin.withings.tagline": "Misurazioni della salute",
  "marketplace.plugin.withings.description":
    "Withings permette agli agenti di leggere peso, composizione corporea, pressione sanguigna, sonno e attività dell'utente, e di registrare misurazioni dopo l'approvazione dell'utente. Richiede un abbonamento Withings+ attivo e ogni utente accede al proprio account Withings dal browser.",
  "marketplace.plugin.withings.app":
    "Dati su peso, pressione sanguigna, sonno e attività, tramite il server MCP di Withings con accesso dal browser.",
  "marketplace.plugin.withings.prompt.weightTrend": "Come è cambiato il mio peso negli ultimi tre mesi?",
  "marketplace.plugin.withings.prompt.bloodPressure":
    "Riassumi per il mio medico le mie misurazioni della pressione dell'ultimo mese.",
  "marketplace.plugin.withings.prompt.sleepSteps":
    "Ho dormito meglio nei giorni in cui ho camminato più di 8.000 passi?",
  "marketplace.plugin.wix.tagline": "Siti Wix e documentazione per sviluppatori",
  "marketplace.plugin.wix.description":
    "Wix permette agli agenti di cercare nella documentazione per sviluppatori di Wix, elencare i siti nell'account collegato e chiamare le API di Wix su un sito selezionato. Ogni utente accede al proprio account Wix dal browser.",
  "marketplace.plugin.wix.app":
    "Ricerca nella documentazione Wix, ricerca di siti e chiamate API ai siti, tramite il server MCP di Wix con accesso dal browser.",
  "marketplace.plugin.wix.prompt.listSites":
    "Elenca i siti nel mio account Wix e quando è stato pubblicato l'ultima volta ciascuno.",
  "marketplace.plugin.wix.prompt.apiDocs":
    "Come interrogo i prodotti del negozio con la REST API di Wix? Mostrami una richiesta di esempio.",
  "marketplace.plugin.wix.prompt.bookings": "Quali servizi Bookings offre il mio sito, e quanto costa ciascuno?",
  "marketplace.plugin.wordpress.tagline": "Siti e post di WordPress.com",
  "marketplace.plugin.wordpress.description":
    "WordPress.com permette agli agenti di leggere post, pagine, commenti e impostazioni del sito, e di scrivere bozze di contenuti nei siti dell'account collegato. Ogni utente accede al proprio account WordPress.com dal browser e sceglie l'accesso completo o di sola lettura.",
  "marketplace.plugin.wordpress.app":
    "Accesso a siti, post e commenti, tramite il server MCP di WordPress.com con accesso dal browser.",
  "marketplace.plugin.wordpress.prompt.recentPosts":
    "Elenca i miei dieci post più recenti e il loro stato di pubblicazione.",
  "marketplace.plugin.wordpress.prompt.comments": "Quali commenti sul mio sito aspettano la moderazione?",
  "marketplace.plugin.wordpress.prompt.draftPost":
    "Scrivi la bozza di un post sugli orari di apertura di primavera, ma non pubblicarlo.",
  "marketplace.plugin.workable.tagline": "Selezione del personale e HR",
  "marketplace.plugin.workable.description":
    "Workable permette agli agenti di cercare posizioni, candidati e fasi della selezione, e di leggere i record dei dipendenti e delle assenze nell'account collegato. I permessi Workable dell'utente collegato limitano ciò che l'agente può vedere e fare.",
  "marketplace.plugin.workable.app":
    "Accesso a posizioni, candidati e record HR, tramite il server MCP di Workable con accesso dal browser.",
  "marketplace.plugin.workable.prompt.openJobs":
    "Elenca le nostre posizioni aperte e quanti candidati ci sono in ogni fase.",
  "marketplace.plugin.workable.prompt.candidateSummary":
    "Riassumi i candidati in fase di colloquio per la posizione di backend engineer.",
  "marketplace.plugin.workable.prompt.timeOff": "Chi nel team è assente la prossima settimana?",
  "marketplace.plugin.workos.tagline": "Amministrazione di auth e SSO",
  "marketplace.plugin.workos.description":
    "WorkOS permette agli agenti di gestire organizzazioni, utenti, connessioni SSO e directory, e di controllare l'attività di accesso recente nel workspace WorkOS collegato. L'agente agisce con il ruolo dell'utente nella dashboard e usa per impostazione predefinita l'ambiente sandbox.",
  "marketplace.plugin.workos.app":
    "Gestione di organizzazioni, utenti, SSO e directory, tramite il server MCP di WorkOS con accesso dal browser.",
  "marketplace.plugin.workos.prompt.draftSso":
    "Quali connessioni SSO sono ancora in bozza, e per quali organizzazioni?",
  "marketplace.plugin.workos.prompt.directorySync": "Quali directory non si sono sincronizzate nell'ultima settimana?",
  "marketplace.plugin.workos.prompt.signInActivity": "Mostrami i tentativi di accesso sospetti delle ultime 24 ore.",
  "marketplace.plugin.wpvibe.tagline": "Gestione di WordPress self-hosted",
  "marketplace.plugin.wpvibe.description":
    "WPVibe permette agli agenti di leggere e modificare post, contenuti multimediali, campi SEO, dati WooCommerce e file del tema su un sito WordPress self-hosted che esegue il plugin WPVibe. Ogni utente accede al proprio account WPVibe dal browser e autorizza il proprio sito.",
  "marketplace.plugin.wpvibe.app":
    "Accesso a contenuti, file multimediali e negozio WordPress, tramite il server MCP di WPVibe con accesso dal browser.",
  "marketplace.plugin.wpvibe.prompt.seoAudit": "Quali post pubblicati non hanno la meta description?",
  "marketplace.plugin.wpvibe.prompt.draftPage": "Scrivi una pagina Chi siamo da queste note e salvala come bozza.",
  "marketplace.plugin.wpvibe.prompt.lowStock": "Elenca i prodotti WooCommerce con meno di cinque pezzi in magazzino.",
  "marketplace.plugin.ynab.tagline": "Revisione di budget e spese",
  "marketplace.plugin.ynab.description":
    "YNAB permette agli agenti di leggere budget, categorie, conti e transazioni dell'account collegato, così da rispondere a domande su spese e piani. Ogni utente accede al proprio account YNAB dal browser.",
  "marketplace.plugin.ynab.app":
    "Ricerca di budget, categorie e transazioni, tramite il server MCP di YNAB con accesso dal browser.",
  "marketplace.plugin.ynab.prompt.overspent": "In quali categorie ho speso troppo questo mese?",
  "marketplace.plugin.ynab.prompt.dining": "Quanto ho speso mangiando fuori in ciascuno degli ultimi tre mesi?",
  "marketplace.plugin.ynab.prompt.uncategorized": "Elenca le transazioni delle ultime due settimane senza categoria.",
  "marketplace.plugin.you.tagline": "Ricerca web e approfondimenti",
  "marketplace.plugin.you.description":
    "You.com permette agli agenti di cercare sul web, leggere il contenuto delle pagine ed eseguire ricerche in più passaggi con fonti citate. Ogni utente accede al proprio account You.com dal browser.",
  "marketplace.plugin.you.app":
    "Ricerca web, contenuto delle pagine e approfondimenti, tramite il server MCP di You.com con accesso dal browser.",
  "marketplace.plugin.you.prompt.news": "Cosa è cambiato questo mese nella regolamentazione UE dell'IA? Cita le fonti.",
  "marketplace.plugin.you.prompt.compare": "Confronta i prezzi attuali dei tre maggiori provider di Postgres gestito.",
  "marketplace.plugin.you.prompt.readPage": "Leggi questo articolo e riassumi le sue affermazioni principali.",
  "marketplace.plugin.zapier.tagline": "Azioni tra le app collegate",
  "marketplace.plugin.zapier.description":
    "Zapier permette agli agenti di eseguire azioni nelle app che l'utente collegato ha connesso in Zapier, come trovare una riga di un foglio di calcolo o scrivere la bozza di un'email. Ogni utente accede al proprio account Zapier dal browser e sceglie le azioni che l'agente può usare.",
  "marketplace.plugin.zapier.app":
    "Azioni nelle app collegate, tramite il server MCP di Zapier con accesso dal browser.",
  "marketplace.plugin.zapier.prompt.listActions": "Quali azioni Zapier puoi usare per me in questo momento?",
  "marketplace.plugin.zapier.prompt.findRow": "Trova la riga dell'ordine 1042 nel mio foglio di calcolo degli ordini.",
  "marketplace.plugin.zapier.prompt.draftEmail":
    "Scrivi una bozza di risposta Gmail all'ultimo messaggio del team di design, ma non inviarla.",
  "marketplace.plugin.zoominfo.tagline": "Dati su aziende e contatti B2B",
  "marketplace.plugin.zoominfo.description":
    "ZoomInfo permette agli agenti di cercare aziende e contatti, arricchire i record degli account e trovare segnali d'acquisto nei dati ZoomInfo. Ogni utente accede al proprio account ZoomInfo dal browser e il piano e i diritti dell'account limitano i dati.",
  "marketplace.plugin.zoominfo.app":
    "Ricerca e arricchimento di aziende e contatti, tramite il server MCP di ZoomInfo con accesso dal browser.",
  "marketplace.plugin.zoominfo.prompt.companyProfile":
    "Dammi un profilo di Acme Robotics: dimensione, settore e finanziamenti recenti.",
  "marketplace.plugin.zoominfo.prompt.findContacts":
    "Trova i responsabili IT di aziende di logistica in Polonia con più di 500 dipendenti.",
  "marketplace.plugin.zoominfo.prompt.intent":
    "Quali account della mia lista mostrano interesse per gli strumenti di data warehouse?",
  "marketplace.plugin.figma.auth.desktopApp": "App desktop di Figma",
  "marketplace.plugin.render.hint.apiKey": "Render Account settings → API keys",
  "marketplace.plugin.posthog.hint.apiKey": "PostHog Project settings → Personal API keys",
  "marketplace.plugin.openpanel.hint.mcpToken":
    "OpenPanel Settings → API Clients: crea un client di lettura o root e copia il suo token MCP.",
  "marketplace.plugin.airtable.hint.apiKey": "Airtable account page → API",
  "marketplace.plugin.firecrawl.hint.apiKey": "Firecrawl dashboard → API keys",
  "marketplace.plugin.braveSearch.hint.apiKey": "Brave Search API dashboard → API keys",
  "marketplace.plugin.resend.hint.apiKey": "Resend dashboard → API keys",
  "marketplace.plugin.postiz.hint.apiKey": "Postiz Settings › Developers › Your API key",
  "marketplace.plugin.coinmarketcap.hint.apiKey":
    "In CoinMarketCap, apri API > Dashboard > API Keys e copia la tua chiave.",
  "marketplace.plugin.hevy.hint.apiKey":
    "Su hevy.com, apri Settings > Developer e crea una chiave API. Richiede Hevy Pro.",
  "marketplace.plugin.highlevel.hint.token":
    "Nel tuo sub-account HighLevel, apri Settings > Private Integrations e crea un token.",
  "marketplace.plugin.highlevel.hint.locationId":
    "Nel tuo sub-account HighLevel, apri Settings > Business Profile e copia il Location ID.",
  "marketplace.plugin.hubspot.hint.serviceKey":
    "In HubSpot, apri Development > Keys > Service keys, crea una chiave con gli ambiti CRM che ti servono e copiala. Funziona anche il token di accesso di una private app.",
  "marketplace.plugin.tessie.hint.accessToken": "In Tessie, apri Settings > Developer e crea un token di accesso.",
  "marketplace.auth.apiKey": "Chiave API",
  "marketplace.auth.personalApiKey": "Chiave API personale",
  "marketplace.auth.createKey": "Crea una chiave",
  "marketplace.auth.mcpToken": "Token MCP",
  "marketplace.auth.getToken": "Ottieni un token",
  "marketplace.auth.privateIntegrationToken": "Token Private Integration",
  "marketplace.auth.createToken": "Crea un token",
  "marketplace.auth.locationId": "Location ID",
  "marketplace.auth.serviceKey": "Chiave di servizio",
  "marketplace.auth.accessToken": "Token di accesso",

  "marketplace.skill.doc": "SKILL.md",
  "marketplace.try.in": "Prova in {name}",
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
  "marketplace.skills.library.confirmMany": { one: "Elimina {count} skill", other: "Elimina {count} skill" },

  "marketplace.notice.agentAdded": "{name} aggiunto.",
  "marketplace.notice.agentUpdated": "{name} aggiornato.",
  "marketplace.notice.appConnected": "{name} connessa.",
  "marketplace.notice.appDisconnected": "{name} disconnessa.",
  "marketplace.notice.serverRemoved": "{name} rimosso.",
  "marketplace.notice.skillInstalled": {
    one: "{name} installata su {count} agente.",
    other: "{name} installata su {count} agenti.",
  },
  "marketplace.notice.skillRemoved": {
    one: "{name} rimossa da {count} agente.",
    other: "{name} rimossa da {count} agenti.",
  },
  "marketplace.error.skillPartial": "{name} non è cambiata su questi agenti: {agents}. {reason}",

  "marketplace.error.openLink": "Impossibile aprire il link.",
  "marketplace.error.copyLink": "Impossibile copiare il link.",
  "marketplace.error.connectNoServer": "Seleziona un server locale per collegare questa app.",
  "marketplace.error.installNoServer": "Seleziona un server locale per installare un plugin.",
  "marketplace.error.installNoAgent": "Scegli un agente su cui installare le skill di questo plugin.",
  "marketplace.error.installLocalOnHost":
    "Installa {name} sul computer che esegue questi agenti: la sua app esegue il proprio server su quel computer.",
  "marketplace.error.installOnHost":
    "Installa {name} sul computer che esegue questi agenti: la sua app richiede un accesso dal browser.",
  "marketplace.error.appInvalid": "Impossibile aggiungere {name}: {reason}",
  "marketplace.error.appNotConnected": "Impossibile connettere {name}: {reason}",
  "marketplace.error.uninstallNoServer": "Seleziona un server locale per disinstallare un plugin.",
  "marketplace.error.uninstallPartial": "Non è stato possibile rimuovere alcune parti di {name}. {failures}",
  "marketplace.error.actionFailed": "Impossibile completare l'azione del Marketplace. Riprova.",
  "marketplace.thisAgent": "questo agente",
} as const satisfies PartialTranslation<typeof source>;
