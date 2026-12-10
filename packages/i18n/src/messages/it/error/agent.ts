import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/agent";

export const messages = {
  "error.agent.historyUnavailable":
    "La cronologia non è disponibile per questa richiesta. Rileggi la cronologia recente o usa channel_history per il lavoro nei canali.",
  "error.agent.historyArgumentsInvalid":
    "Argomenti della cronologia non corretti: {detail} Correggi gli argomenti e riprova. openbot.tool_describe fornisce lo schema.",
  "error.agent.toolRequestInvalid":
    "Argomenti di ricerca del tool non validi. Usa lo schema dichiarato e un nome di tool qualificato originale.",
  "error.agent.toolCallArgumentsNotObject":
    "Il tool non è stato eseguito. In tool_call, arguments deve essere un oggetto JSON, non testo. Invia di nuovo la chiamata con arguments come oggetto.",
  "error.agent.toolCallDiscoveryTool":
    "Il tool non è stato eseguito. tool_call non può eseguire openbot.tool_search o openbot.tool_describe. Chiamali direttamente con gli stessi argomenti.",
  "error.agent.toolCallEnvelopeKeys":
    "Il tool non è stato eseguito. tool_call accetta solo name e arguments. Metti gli argomenti del tool in arguments, come oggetto, e invia di nuovo la chiamata.",
  "error.agent.toolCallMissingName":
    "Il tool non è stato eseguito. Il tool_call non ha name. Metti in name il nome qualificato fornito da tool_search, ad esempio openbot.history_read, e invia di nuovo la chiamata.",
  "error.agent.toolCallUnknownTool":
    "Il tool non è stato eseguito. tool_call non ha trovato nessun tool con questo nome. Usa il nome qualificato esatto fornito da tool_search, ad esempio openbot_browser.snapshot.",
  "error.agent.toolCallUnknownToolSuggest":
    "Il tool non è stato eseguito. tool_call non ha trovato nessun tool con questo nome. Il nome qualificato è forse {name}. Se è così, invia di nuovo la chiamata con quel nome.",
  "error.agent.toolCallNullValue":
    "Il tool non è stato eseguito. {name} richiede un oggetto o una lista in {paths}, ma ognuno di questi elementi della lista è arrivato come null. Invia di nuovo la chiamata e dai ognuno di questi elementi come stringa che contiene il suo JSON.",
  "error.agent.toolDescribeUnknownNames":
    "tool_describe non ha trovato nessuno strumento OpenBot chiamato {names}. Descrive solo gli strumenti di OpenBot e del browser elencati da openbot.tool_search, non gli strumenti MCP.",
  "error.agent.toolDescribeDiscoveryNames":
    "Chiama {names} direttamente. tool_describe non descrive gli strumenti di ricerca.",
  "error.agent.routineScheduleArgumentsInvalid":
    "La pianificazione della routine non è valida: {detail} Correggi la pianificazione e riprova. openbot.tool_describe fornisce lo schema.",
  "error.agent.approvalWhileDeleting": "Impossibile concedere l'approvazione mentre l'agente viene eliminato.",
  "error.agent.accessLocalOnly": "L'accesso dell'agente si può cambiare solo sul computer che lo esegue.",
  "error.agent.duplicateCleanupFailed":
    "La duplicazione dell'agente non è riuscita e non è stato possibile rimuovere la copia incompleta.",
  "error.agent.commitEffectsFailed": "La transazione è stata confermata, ma i suoi effetti salvati non sono riusciti.",
  "error.agent.settingsLocalOnly": "Le impostazioni dell'agente si possono cambiare solo sul computer che lo esegue.",
  "error.agent.skillsLocalOnly": "Le skill si possono cambiare solo sul computer che esegue l'agente.",
  "error.agent.addLocalOnly": "Gli agenti si possono aggiungere solo sul computer che li esegue.",
  "error.agent.joinedServerUpdate": "Un agente su un server a cui ti sei unito non si può aggiornare da qui.",
  "error.agent.searchQueryRequired": "Serve un testo di ricerca.",
  "error.agent.searchTimedOut": "La ricerca ha richiesto troppo tempo. Usa parole più precise e riprova.",
  "error.agent.searchBusy": "Ci sono troppe ricerche in corso. Riprova tra poco.",
  "error.agent.messageTooLong": "Il messaggio è troppo lungo.",
  "error.agent.messageOrAttachmentRequired": "Serve un messaggio o un allegato.",
  "error.agent.promptAnswersTooLong": "Le risposte al prompt sono troppo lunghe.",
  "error.agent.gone": "Questo agente non esiste più.",
  "error.agent.instructionsTooLarge":
    "Il file delle istruzioni è troppo grande per aprirlo qui. Accorcialo in un editor di testo.",
  "error.agent.instructionsOutside":
    "Il file delle istruzioni rimanda a una posizione fuori dallo spazio di lavoro dell'agente, quindi OpenBot non lo apre.",
  "error.agent.instructionsReadFailed": "Impossibile leggere il file delle istruzioni.",
  "error.agent.instructionsSaveFailed": "Impossibile salvare il file delle istruzioni.",
  "error.agent.profileGenerationBusy": "La generazione del profilo è occupata. Riprova tra poco.",
  "error.agent.instructionsChanged":
    "L'agente ha modificato il file delle istruzioni. L'ultima modifica non è stata salvata. Ripetila.",
  "error.agent.initialMessageRequired": "Serve il messaggio iniziale.",
  "error.agent.initialMessageTooLong": "Il messaggio iniziale è troppo lungo.",
  "error.agent.setupCleanupFailed":
    "La configurazione dell'agente non è riuscita e non è stato possibile rimuovere l'agente incompleto.",
  "error.agent.modelUnavailable": "Il modello dell'agente selezionato non è disponibile.",
  "error.agent.modelProviderNotConnected":
    "Il modello dell'agente selezionato «{model}» non è disponibile: {provider} non è connesso.",
  "error.agent.modelProviderFailed":
    "Il modello dell'agente selezionato «{model}» non è disponibile. {provider} ha un errore: {detail}",
  "error.agent.modelProviderFailedCheck":
    "Il modello dell'agente selezionato «{model}» non è disponibile. Controlla {provider} in Impostazioni server > Provider, poi riprova. Ultimo errore: {detail}",
  "error.agent.modelProviderSignInRequired":
    "Il modello dell'agente selezionato «{model}» non è disponibile: {provider} richiede l'accesso. Accedi a {provider} e riprova.",
  "error.agent.modelProviderNotInstalled":
    "Il modello dell'agente selezionato «{model}» non è disponibile: {provider} non è installato.",
  "error.agent.modelProviderOutdated":
    "Il modello dell'agente selezionato «{model}» non è disponibile: {provider} deve essere aggiornato.",
  "error.agent.modelListEmpty":
    "Il modello dell'agente selezionato «{model}» non è disponibile: {provider} non ha elencato modelli. Ultimo errore: {detail}",
  "error.agent.modelListEmptyNoError":
    "Il modello dell'agente selezionato «{model}» non è disponibile: {provider} non ha elencato modelli.",
  "error.agent.modelNotInProviderList":
    "Il modello dell'agente selezionato «{model}» non è disponibile: {provider} non lo elenca.",
  "error.agent.modelVariantNotListed":
    "Il modello dell'agente selezionato «{model}» non è disponibile: {provider} non lo elenca. Usa uno di questi valori che {provider} elenca per questo modello: {models}.",
  "error.agent.modelProviderMismatch": "Il modello selezionato non appartiene a quel provider.",
  "error.agent.modelNotListed": "Il modello «{model}» non è disponibile. Modelli disponibili: {models}.",
  "error.agent.modelEndpointLoading": "Il modello «{model}» non è ancora disponibile. {reason} Poi riprova.",
  "error.agent.endpointLoading":
    "{runner} legge l’ultima modifica di questo endpoint quando finisce l’attività in corso.",
  "error.agent.endpointWaitsForAgents":
    "{runner} ha ancora lavoro in background (un comando in background o un subagente) nelle chat di {agents}. {runner} legge l’ultima modifica di questo endpoint quando quel lavoro finisce, fino a 30 minuti dopo che diventa inattivo. Un riavvio di {runner} in {settings} la legge subito e ferma quel lavoro.",
  "error.agent.endpointWaitsForWork":
    "{runner} ha ancora lavoro in background (un comando in background o un subagente) nelle sue chat. {runner} legge l’ultima modifica di questo endpoint quando quel lavoro finisce, fino a 30 minuti dopo che diventa inattivo. Un riavvio di {runner} in {settings} la legge subito e ferma quel lavoro.",
  "error.agent.providerNotListed":
    "Al momento nessun modello di {provider} è disponibile. Chiama list_models per vedere i modelli disponibili.",
  "error.agent.providerNotReady": "{provider} non può funzionare ora: {reason} L’utente lo risolve in {settings}.",
  "error.agent.providerOff": "{provider} è disattivato. L’utente lo attiva in {settings}.",
  "error.agent.creatorModelNotListed":
    "Il tuo modello «{model}» al momento non è nell’elenco dei modelli, quindi il nuovo agente non può iniziare con esso. Riprova tra qualche secondo, oppure imposta provider e model su un modello mostrato da list_models.",
  "error.agent.reasoningEffortUnsupported":
    "Il modello «{model}» non supporta il livello di impegno «{effort}». Livelli supportati: {efforts}.",
  "error.agent.reasoningEffortNotConfigurable":
    "Il modello «{model}» non ha un'impostazione del livello di impegno, quindi non puoi modificarlo.",
  "error.agent.noStartingModelInSettings":
    "{provider} non ha modelli disponibili e nessun altro provider con accesso ne ha. Accedi a un provider, oppure cambia il provider predefinito in Impostazioni del server → Provider.",
  "error.agent.noStartingModel":
    "{provider} non ha modelli disponibili e nessun altro provider con accesso ne ha. Accedi a un provider, oppure cambia il provider predefinito in Provider e permessi.",
  "error.agent.waitBeforeProviderChange": "Aspetta che il turno attivo e la coda finiscano prima di cambiare provider.",
  "error.agent.waitForTasksBeforeProviderChange":
    "Alcune attività di questo agente sono in corso. Attendi che finiscano, o interrompile, prima di cambiare provider.",
  "error.agent.waitBeforeClearContext":
    "Aspetta che il turno attivo e la coda finiscano prima di iniziare una nuova chat.",
  "error.agent.waitBeforeCompactContext":
    "Attendi la fine del turno attivo e della coda prima di compattare il contesto.",
  "error.agent.waitBeforeDeleteHistory":
    "Aspetta che il turno attivo e la coda finiscano prima di eliminare la cronologia.",
  "error.agent.compactContextUnavailable": "Questo agente non può compattare il suo contesto ora.",
  "error.agent.unknown": "Agente sconosciuto: {id}",
  "error.agent.onlyUserWidensSettings":
    "Solo l'utente può dare a un agente l'accesso completo o attivare il Controllo del computer. Chiedi all'utente di cambiarlo nelle impostazioni dell'agente.",
  "error.agent.queuedMessageCreateFailed": "Impossibile creare il messaggio in coda.",
  "error.agent.messageUnavailable": "Il messaggio non è più disponibile.",
  "error.agent.hostLimit": "Un host può avere fino a {limit} agenti.",
  "error.agent.changedWhileDuplicating": "L'agente è cambiato durante la duplicazione. Riprova.",
  "error.agent.duplicatedAgentGone": "L'agente duplicato non esiste più.",
  "error.agent.stateCorrupt":
    "Lo stato dell'agente è danneggiato o proviene da una versione di OpenBot più recente; non viene sovrascritto.",
  "error.agent.oldRoleField":
    "I profili degli agenti salvati usano il vecchio campo role; aggiorna i dati prima di avviare OpenBot.",
  "error.agent.duplicateIds": "Lo stato degli agenti contiene ID di agente duplicati; non viene sovrascritto.",
  "error.agent.copyNameFailed": "OpenBot non è riuscito a creare un nome univoco per la copia dell'agente.",
  "error.agent.endpointRemoved": "L'endpoint usato da questo agente è stato rimosso. Scegli un altro modello.",
  "error.agent.turnStalled":
    "{provider} ha smesso di rispondere, quindi OpenBot ha terminato questo turno. Invia di nuovo il messaggio o scegli un altro modello.",
  "error.agent.stepStalled":
    "Il passaggio «{detail}» non è andato avanti per molto tempo, quindi OpenBot ha terminato questo turno. Invia di nuovo il messaggio.",
  "error.agent.promptCancelled":
    "{provider} ha annullato questo messaggio prima che iniziasse. Invia di nuovo il messaggio.",
  "error.agent.toolLoopStopped":
    "{provider} ha ripetuto molte volte un passaggio non riuscito, quindi OpenBot ha interrotto questo turno. Invia di nuovo il messaggio o scegli un altro modello.",
  "error.agent.repeatedStepStopped":
    "{provider} ha ripetuto molte volte lo stesso passaggio, quindi OpenBot ha interrotto questo turno. Invia di nuovo il messaggio o scegli un altro modello.",
  "error.agent.answerCutOff":
    "L’agente si è fermato prima di finire la risposta, quindi la risposta non è completa. Invia di nuovo il messaggio.",
  "error.agent.compactionConnectionLost":
    "La connessione si è interrotta mentre l'agente compattava il contesto, quindi l’attività si è fermata. Controlla la connessione a internet, poi invia un messaggio per continuare.",
  "error.agent.compactionConnectionLostAddress":
    "La connessione si è interrotta mentre l'agente compattava il contesto, quindi l’attività si è fermata. Controlla la connessione a internet e che {variable}, in Variabili nelle impostazioni di {provider}, sia l’indirizzo API del servizio di modelli (spesso finisce in /v1). Poi invia un messaggio.",
  "error.agent.compactionLoopStopped":
    "{provider} ha compattato il contesto più e più volte, e ogni volta è rimasto troppo pieno per continuare, quindi OpenBot ha fermato questo turno. Scegli un modello con una finestra di contesto più grande. Se tu o l'agente avete cambiato quando {provider} compatta, annulla la modifica.",
  "error.agent.compactionLoopFreshSession":
    "{provider} ha compattato il contesto più e più volte, e ogni volta è rimasto troppo pieno per continuare, quindi OpenBot ha fermato questo turno. Il tuo prossimo messaggio avvia una nuova sessione di {provider} in questa chat. L'agente può dimenticare alcuni dettagli del lavoro precedente, quindi ripeti ciò che è importante.",
  "error.agent.compactionRepeatStopped":
    "{provider} ha dovuto accorciare questa chat più e più volte in un solo turno, perché un file o il risultato di uno strumento non entra nella finestra di contesto del modello. OpenBot ha fermato questo turno. Chiedi all'agente di leggere una parte più piccola del file, oppure scegli un modello con una finestra di contesto più grande.",
  "error.agent.selectedGone": "L'agente selezionato non esiste più.",
  "error.agent.profileEndpointsChanged": "Gli endpoint personalizzati sono cambiati durante la generazione. Riprova.",
  "error.agent.profileInvalid": "Il provider ha restituito un profilo non valido. Prova a rivedere il prompt.",
  "error.agent.profileSectionUnavailable":
    "La sezione generata non è disponibile. Riprova o scegli una sezione a mano.",
  "error.agent.profileTimedOut": "La generazione del profilo è scaduta. Riprova.",
  "error.agent.profileDisconnected": "Il provider si è disconnesso durante la generazione del profilo.",
  "error.agent.profileToolUse": "Il provider ha provato a usare un tool. Prova a rivedere il prompt.",
  "error.agent.profileFailed": "Il provider non è riuscito a generare un profilo. Riprova.",
  "error.agent.profileTooLarge": "Il profilo generato è troppo grande. Prova con un prompt più breve.",
  "error.agent.profileNotStarted": "Il provider non è riuscito ad avviare la generazione del profilo.",
  "error.agent.deletionBusy": "L'eliminazione dell'agente è già in corso.",
  "error.agent.stopBeforeDelete": "Ferma l'agente e annulla i suoi messaggi in coda prima di eliminarlo.",
  "error.agent.deleteIncomplete": "Non è stato possibile rimuovere del tutto i dati dell'agente. Riprova a eliminarlo.",
  "error.agent.deleteFolderInUse":
    "Il lavoro di un altro agente usa ancora la cartella di questo agente. Eliminalo di nuovo quando quel lavoro finisce, o dopo aver riavviato OpenBot.",
  "error.agent.deleteFolderLocked":
    "Un altro programma usa ancora la cartella di questo agente, per esempio un programma avviato dall'agente. Chiudi quel programma o riavvia il computer su cui funziona questo agente, poi elimina di nuovo l'agente.",
  "error.agent.deleteFolderNoPermission":
    "OpenBot non ha il permesso di rimuovere alcuni file nella cartella di questo agente. Chiedi all'amministratore del computer su cui funziona questo agente di rimuoverli, poi elimina di nuovo l'agente.",
  "error.agent.deleteWhenFolderFree":
    "Il lavoro di un altro agente usa ancora la cartella di questo agente. OpenBot elimina questo agente quando quel lavoro finisce.",
  "error.agent.duplicationBusy": "Questo agente è già in fase di duplicazione.",
  "error.agent.waitBeforeDuplicate": "Aspetta che l'agente finisca e svuoti la coda prima di duplicarlo.",
  "error.agent.saveOtherAgent": "Questo salvataggio appartiene a un altro agente.",
  "error.agent.savedGone": "L'agente salvato non esiste più.",
  "error.agent.storedProfileUnreadable":
    "Un profilo di agente salvato ha un valore illeggibile in «{field}»; aggiorna i dati prima di avviare OpenBot.",
  "error.agent.storedProfileUnreadableId":
    "Il profilo di agente salvato {id} ha un valore illeggibile in «{field}»; aggiorna i dati prima di avviare OpenBot.",
  "error.agent.queueEditRejected": "Modifica della coda rifiutata: {reason}",
  "error.agent.computerUseLocalOnly":
    "Il Controllo del computer si può cambiare solo sul computer che esegue l'agente.",
  "error.agent.automationLocalOnly": "Gli script locali si possono consentire solo sul computer che esegue l'agente.",
  "error.agent.newChatLocalOnly": "Solo il computer che esegue l'agente può consentirgli di avviare nuove chat.",
  "error.agent.quickAcknowledgementLocalOnly":
    "Solo il computer che esegue l'agente può modificare questa impostazione.",
  "error.agent.sideQuestionBusy": "Ci sono troppe domande a parte in corso. Riprova tra poco.",
  "error.agent.sideQuestionFailed": "L'agente non è riuscito a rispondere alla domanda a parte. Riprova.",
  "error.agent.webSearchSignIn": "La ricerca web richiede l’accesso a Codex con un account ChatGPT.",
  "error.agent.webSearchBusy": "Sono in corso troppe ricerche e domande laterali. Riprova tra poco.",
  "error.agent.webSearchFailed": "La ricerca web non è terminata. Riprova.",
  "error.agent.busyMessageModeLocalOnly":
    "Cosa fanno i messaggi mentre l'agente lavora si può impostare solo sul computer che lo esegue.",
  "error.agent.backupModelsLocalOnly":
    "I modelli di riserva si possono impostare solo sul computer che esegue l'agente.",
  "error.agent.backupModelsAtLimit":
    "Nessun modello di riserva può subentrare ora: ognuno ha raggiunto il limite di utilizzo o ha avuto un errore poco fa. I modelli di un account possono condividere un limite. Per continuare, aggiungi un modello di riserva di un altro provider o di un altro account, oppure attendi il ripristino.",
  "error.agent.backupModelsWorkspaceOnly":
    "Nessun modello di riserva può subentrare: su Windows e Linux, quelli di questo agente non funzionano con Solo workspace. Imposta Permessi su Accesso completo nelle impostazioni dell'agente, aggiungi un modello di riserva di Claude o ChatGPT, oppure attendi il ripristino.",
  "error.agent.taskLimitLocalOnly": "Il limite di attività si può impostare solo sul computer che esegue l'agente.",
  "error.agent.localScriptsOff": "Questo agente non consente gli script locali.",
  "error.agent.localScriptsRateLimited":
    "Gli script locali hanno inviato a questo agente {limit} messaggi o richieste di routine nell'ultima ora. Riprova più tardi.",
  "error.agent.automationOff": "Questo agente non consente agli script locali di eseguire le sue routine.",
  "error.agent.automationPayloadTooLong": "Il payload supera i {limit} caratteri.",
  "error.agent.automationRateLimited":
    "Gli script locali hanno eseguito le routine di questo agente {limit} volte nell'ultima ora. Riprova più tardi.",
  "error.agent.workspaceOnlyMacOnly":
    "Solo workspace è disponibile per questo provider solo su macOS. Scegli Accesso completo nelle impostazioni dell'agente.",
  "error.agent.lowMemory":
    "Questo server ha poca memoria. Il tuo messaggio resta in coda e parte quando si libera memoria. Un piano più grande dà più memoria al server.",
  "error.agent.lowMemoryServer":
    "Questo server ha poca memoria. Il tuo messaggio resta in coda e parte quando si libera memoria.",
  "error.agent.workspaceOnlyToolMissing":
    "Solo workspace richiede {tool}, che OpenBot non ha trovato. Installalo, oppure scegli Accesso completo nelle impostazioni dell'agente.",
  "error.agent.codexSandboxUnavailable":
    "Solo workspace richiede la sandbox di Codex, che Codex non riesce ad avviare su questo computer, quindi i comandi dell'agente non riescono. Scegli Chiedi prima o Accesso completo nelle impostazioni dell'agente.",
  "error.agent.codexSandboxLinkRefused":
    "«Solo workspace» non può usare una cartella di questo agente, perché il suo percorso passa per un collegamento che un agente con «Solo workspace» può cambiare. Rimuovi il collegamento oppure scegli «Chiedi prima» o «Accesso completo» nelle impostazioni dell’agente.",
  "error.agent.claudeSandboxUnavailable":
    "Solo workspace richiede la sandbox di Claude, che Claude non riesce ad avviare su questo computer: {reason}. Scegli Accesso completo o un altro provider nelle impostazioni dell'agente.",
  "error.agent.claudeNoSandbox":
    "Claude non può usare una sandbox su questo computer, quindi Solo workspace non funziona con Claude. Scegli Accesso completo o un altro provider nelle impostazioni dell'agente.",
  "error.agent.claudeSandboxBlocked":
    "Solo workspace richiede la sandbox di Claude, che Claude non riesce ad avviare su questo computer, quindi i comandi dell'agente non riescono. Scegli Accesso completo o un altro provider nelle impostazioni dell'agente.",
  "error.agent.screenCaptureOff":
    "L'acquisizione dello schermo è disattivata per questo agente. L'utente può attivare il Controllo del computer nelle impostazioni dell'agente.",
  "error.agent.screenCaptureUnavailable": "L'acquisizione dello schermo non è disponibile su questo computer.",
  "error.agent.screenCaptureShared":
    "L'acquisizione dello schermo non funziona in una conversazione Slack, Discord o Telegram, perché altre persone ricevono i suoi file.",
  "error.agent.screenCaptureDeclined":
    "L'utente non ha permesso questa acquisizione dello schermo. Non è stato acquisito nulla.",
  "error.agent.creditMediaDeclined": "L’utente non ha consentito questa generazione. Nessun credito è stato speso.",
  "error.agent.creditMediaNotSaved": "Il file è stato creato, ma OpenBot non è riuscito a salvarlo nella chat.",
  "error.agent.mcpToolDeclined":
    "L'utente non ha permesso questa chiamata allo strumento MCP. Lo strumento non è stato eseguito.",
  "error.agent.screenCaptureWindowMissing":
    "Quella finestra ora non è aperta. Chiama list_capture_sources per ottenere gli id attuali delle finestre.",
  "error.agent.screenCaptureDisplayMissing":
    "Quello schermo ora non è collegato. Chiama list_capture_sources per ottenere gli id attuali degli schermi.",
  "error.agent.screenCaptureRegionOutside":
    "L'area non è dentro un solo schermo. Usa punti del desktop entro i limiti di uno schermo indicato da list_capture_sources.",
  "error.agent.screenCapturePermissionMissing":
    "OpenBot non ha il permesso Registrazione schermo. Chiedi all'utente di aprire Impostazioni di Sistema > Privacy e sicurezza > Registrazione schermo e audio di sistema, attivare OpenBot, poi uscire e riaprire OpenBot.",
  "error.agent.screenCaptureListPermission":
    "OpenBot non ha ancora il permesso Registrazione schermo, quindi non può elencare le finestre. Per catturare uno schermo, chiama capture_screen con target screen. L'utente approva prima la cattura, poi macOS può chiedergli il permesso.",
  "error.agent.screenCaptureEmptyWindows":
    "Windows ha restituito un'immagine vuota. Chiedi all'utente di sbloccare il computer e chiudere i contenuti protetti. Anche un criterio dell'organizzazione può bloccare l'acquisizione dello schermo.",
  "error.agent.screenCaptureFailed": "L'acquisizione dello schermo non è riuscita. Riprova.",
  "error.agent.terminalNoAgent": "La cartella di questo agente non è su questo computer.",
  "error.agent.terminalFailed": "Impossibile avviare il terminale.",
  "error.agent.retryUnavailable": "Questo turno non può essere ripetuto ora.",
  "error.agent.retryModelUnavailable": "Questo modello ora non è disponibile per questo agente.",
  "error.agent.memorySourceAccount": "Prima accedi all'app di memoria per questo agente.",
} as const satisfies PartialTranslation<typeof source>;
