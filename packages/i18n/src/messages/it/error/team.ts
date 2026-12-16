import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/team";

export const messages = {
  "error.team.ownerNotLinked": "Questo host non è collegato a un account proprietario OpenBot.",
  "error.team.ownerEmailRequired": "Accedi con l’email di OpenBot che ha creato questo host.",
  "error.team.hostNotConfigured": "L’host del team non è configurato.",
  "error.team.alreadyConfigured": "Il server del team risulta già configurato.",
  "error.team.identityCreateFailed": "Non è stato possibile creare l’identità del team.",
  "error.team.accountChangedDuringCreate":
    "L'account con cui hai effettuato l'accesso è cambiato mentre il server veniva creato.",
  "error.team.notConfigured": "Questa installazione di OpenBot non è stata configurata.",
  "error.team.keyRotationMissing": "Nessun cambio della chiave del server è in attesa.",
  "error.team.serverNotActive": "Questo server non è più quello attivo per l’account con cui hai effettuato l’accesso.",
  "error.team.logoInvalid": "Scegli un'immagine PNG, JPEG o WebP valida fino a 512 KB.",
  "error.team.ownerMembershipConflict":
    "L'appartenenza del proprietario nel control plane è in conflitto con questo host.",
  "error.team.ownerIdentityMismatch": "L'identità del proprietario nel control plane non corrisponde a questo host.",
  "error.team.permanentInviteEmail": "Un link di invito permanente non può avere un indirizzo email.",
  "error.team.permanentInviteLimit": "Un host può avere al massimo {limit} link di invito permanenti.",
  "error.team.activeInviteLimit": "Un host può avere al massimo {limit} inviti attivi.",
  "error.team.inviteInvalid": "L’invito non è valido o è scaduto.",
  "error.team.inviteEmailMismatch": "Questo invito è associato a un altro indirizzo email.",
  "error.team.memberDisabled": "Questo membro del team è stato disattivato.",
  "error.team.memberLimit": "Un host può avere al massimo {limit} membri.",
  "error.team.accountNotMember": "Questo account OpenBot non fa parte del team.",
  "error.team.usernameTaken": "Nome utente già occupato.",
  "error.team.inviteRequiresAccount": "Per questo invito serve un account OpenBot verificato.",
  "error.team.loginIncorrect": "Il nome utente o la password non sono corretti.",
  "error.team.currentPasswordIncorrect": "La password in uso non è corretta.",
  "error.team.memberNotFound": "Nessun membro del team trovato.",
  "error.team.directMessageSelf": "Non puoi aprire un messaggio diretto con te stesso.",
  "error.team.directRecipientUnavailable": "Questo membro del team non è disponibile.",
  "error.team.ownerCannotChange": "L’account del proprietario non può essere modificato.",
  "error.team.ownerCannotRemove": "L’account del proprietario non può essere rimosso.",
  "error.team.serverNotConfigured": "Il server del team non è stato configurato.",
  "error.team.accountChangedDuringRequest":
    "L’account con cui hai effettuato l’accesso è cambiato mentre la richiesta era in corso.",
  "error.team.serverFileUnreadable":
    "Il file del server del team di questo computer non è leggibile. Mettilo da parte prima di configurare un server, per non sovrascriverlo.",
  "error.team.emailInvalid": "L’indirizzo email non è valido.",
  "error.team.accountNameTooLong": "Il nome dell’account è troppo lungo.",
  "error.team.avatarUrlTooLong": "L’URL dell’avatar dell’account è troppo lungo.",
  "error.team.avatarUrlInvalid": "L’URL dell’avatar dell’account non è valido.",
  "error.team.serverNameLength": "Il nome del server deve avere tra {min} e {max} caratteri.",
  "error.team.serverNameHostname": "Il nome del server deve produrre un hostname pubblico valido.",
  "error.team.usernameInvalid":
    "Il nome utente deve contenere da 3 a 32 lettere, numeri, punti, trattini o trattini bassi.",
  "error.team.passwordLength": "La password deve avere tra 12 e 256 caratteri.",
  "error.team.bindFailed": "Impossibile mettere in ascolto l'API del team.",
  "error.team.signInRequired": "È richiesto l'accesso a OpenBot.",
  "error.team.authenticationRequired": "È necessaria l’autenticazione.",
  "error.team.agentNotFound": "Nessun agente trovato.",
  "error.team.routeNotFound": "Route non trovata.",
  "error.team.requestFailed": "La richiesta è fallita.",
  "error.team.tooManySignInAttempts": "Hai fatto troppi tentativi di accesso. Riprova più tardi.",
  "error.team.newAddressSignInLimit":
    "Questo indirizzo email non ha ancora un account OpenBot, quindi riceve solo pochi codici di accesso. Riprova più tardi.",
  "error.team.clientUpdateRequired": "Per connetterti a questo host devi prima aggiornare questo client OpenBot.",
  "error.team.hostUpdateRequired": "Aggiorna OpenBot sull’host prima di connetterti.",
  "error.team.serverSafeMode": "Questo server è in modalità provvisoria perché OpenBot non si avvia.",
  "error.team.serverSafeModeNewerDatabase":
    "OpenBot {version} su questo server non può aprire i suoi dati perché una versione più recente di OpenBot li ha salvati. Una versione più recente di OpenBot sul server risolve il problema.",
  "error.team.serverSafeModeStartFailed":
    "OpenBot {version} su questo server si è fermato dopo molti avvii non riusciti. Una versione più recente di OpenBot sul server risolve il problema.",
  "error.team.sidebarLayoutUnavailable": "La disposizione della barra laterale non è disponibile.",
  "error.team.providersUnsupported": "Questa connessione non gestisce le impostazioni dei provider.",
  "error.team.providerNotManaged": "La CLI di questo provider non è gestita da OpenBot.",
  "error.team.channelsUnsupported": "Questa connessione non gestisce le chat dei canali.",
  "error.team.channelContextUnsupported":
    "Questa connessione non supporta una nuova conversazione né la compattazione in un canale.",
  "error.team.channelPictureUnsupported": "Le immagini dei canali non sono supportate da questa connessione.",
  "error.team.channelDeleteUnsupported": "L’eliminazione dei canali non è supportata da questa connessione.",
  "error.team.routineCheckScriptsUnsupported": "Questa connessione non supporta gli script di controllo delle routine.",
  "error.team.historyDeleteUnsupported": "L'eliminazione della cronologia non è supportata da questa connessione.",
  "error.team.channelTaskCancelUnsupported":
    "L'annullamento delle attività dei canali non è supportato da questa connessione.",
  "error.team.membersCannotDeleteChannels": "Un membro non può eliminare i canali.",
  "error.team.membersCannotDeleteChannelHistory": "I membri non possono eliminare la cronologia del canale.",
  "error.team.membersCannotArchiveChannels": "Un membro non può archiviare i canali.",
  "error.team.membersCannotRestoreChannels": "I membri non possono ripristinare i canali.",
  "error.team.sharedDataUnsupported": "Questa connessione non gestisce i dati condivisi.",
  "error.team.agentInstallUnsupported": "L’aggiunta di agenti non è supportata da questa connessione.",
  "error.team.agentHideUnsupported": "Nascondere gli agenti non è supportato da questa connessione.",
  "error.team.agentColorsUnsupported": "I colori degli agenti non sono supportati da questa connessione.",
  "error.team.agentVoicesUnsupported": "Le voci degli agenti non sono supportate da questa connessione.",
  "error.team.voiceAudioUnsupported": "Questa connessione non può inviare registrazioni vocali ai modelli.",
  "error.team.spokenMessagesUnsupported": "Questa connessione non può inviare messaggi da una chiamata vocale.",
  "error.team.chatColorsUnsupported": "I colori della chat non sono supportati da questa connessione.",
  "error.team.routineRunPlaceUnsupported": "Questa connessione non può cambiare dove viene eseguita una routine.",
  "error.team.routinePauseReasonsUnsupported": "Questa connessione non può mostrare perché una routine è in pausa.",
  "error.team.activeQueuesUnsupported": "Questa connessione non può mostrare le code di tutti gli agenti.",
  "error.team.routinesOnceUnsupported": "Questa connessione non può salvare routine che vengono eseguite una volta.",
  "error.team.routineRunCommandUnsupported":
    "Questa connessione non può fornire il comando di esecuzione di una routine.",
  "error.team.routineCalendarUnsupported": "Questa connessione non può caricare il calendario delle routine.",
  "error.team.routineCalendarInvalid": "La richiesta del calendario delle routine non è valida.",
  "error.team.threadQueueUnsupported": "Questa connessione non può mostrare la coda di un thread secondario.",
  "error.team.threadRequestsUnsupported":
    "Questa connessione non può mostrare le richieste di un thread secondario ad altri agenti.",
  "error.team.hostTurnLimitsUnsupported":
    "Questa connessione non può mostrare né modificare i limiti dei thread del server.",
  "error.team.hostAgentLimitUnsupported":
    "Questa connessione non può mostrare né modificare il limite di agenti del server.",
  "error.team.usageLimitUnsupported":
    "Questa connessione non può mostrare né modificare i limiti di utilizzo degli agenti.",
  "error.team.hermesImportUnsupported": "Questa connessione non può importare profili Hermes dal server.",
  "error.team.providerDetectionUnsupported":
    "Questa connessione non può trovare i server di modelli e gli agenti del server.",
  "error.team.providerModelSourceUnsupported":
    "Questa connessione non può mostrare da dove arrivano i modelli di un provider.",
  "error.team.routineFlowStopUnsupported": "Questa connessione non può fermare l’esecuzione di una routine.",
  "error.team.sidebarFoldersUnsupported": "Le cartelle nelle cartelle non sono supportate da questa connessione.",
  "error.team.libraryFoldersUnsupported": "Le cartelle della Libreria non sono supportate da questa connessione.",
  "error.team.dashboardUnsupported": "La Dashboard non è supportata da questa connessione.",
  "error.team.dashboardPagesUnsupported": "Le pagine della Dashboard non sono supportate da questa connessione.",
  "error.team.workflowFoldersUnsupported": "Questa connessione non supporta le cartelle di workflow.",
  "error.team.agentNotificationLevelsUnsupported":
    "Questo server non può salvare il tuo livello di notifiche per ogni agente. Aggiorna OpenBot sul computer che lo esegue.",
  "error.team.notificationRulesUnsupported":
    "Questo server non può salvare le tue regole di notifica. Aggiorna OpenBot sul computer che lo esegue.",
  "error.team.sidebarPinsUnsupported":
    "Questo server non può salvare le chat fissate per tutti i tuoi dispositivi. Aggiorna OpenBot sul computer che lo esegue.",
  "error.team.agentInstructionsUnsupported":
    "La modifica delle istruzioni degli agenti non è supportata da questa connessione.",
  "error.team.agentPublishUnsupported": "La pubblicazione degli agenti non è supportata da questa connessione.",
  "error.team.agentUpdateUnsupported": "L’aggiornamento degli agenti non è supportato da questa connessione.",
  "error.team.contextResetUnsupported": "Avviare una nuova chat non è supportato da questa connessione.",
  "error.team.contextCompactUnsupported": "Questa connessione non supporta la compattazione del contesto.",
  "error.team.messageDeleteUnsupported": "Questa connessione non supporta l’eliminazione dei messaggi.",
  "error.team.workspaceDirectoryUnsupported": "Mostrare le cartelle non è supportato da questa connessione.",
  "error.team.conversationFileSearchUnsupported": "La ricerca dei file non è supportata da questa connessione.",
  "error.team.threadMessageSearchUnsupported": "Questa connessione non supporta la ricerca nei thread secondari.",
  "error.team.sideQuestionUnsupported": "Questa connessione non supporta le domande a parte.",
  "error.team.liveVoiceUnsupported":
    "Questo server non supporta la voce dal vivo di Codex. Aggiorna OpenBot sul computer che lo esegue.",
  "error.team.geminiLiveVoiceUnsupported":
    "Questo server non supporta la voce dal vivo di Gemini. Aggiorna OpenBot sul computer che lo esegue.",
  "error.team.clientComputerUnsupported":
    "Questo server non supporta i computer condivisi. Aggiorna OpenBot sul computer che lo esegue.",
  "error.team.clientComputerCommandUnknown": "L’agente non attende più questa azione sul tuo computer.",
  "error.team.routineFlowsUnsupported":
    "Questo server non supporta i flussi delle routine. Aggiorna OpenBot sul computer che lo esegue.",
  "error.team.routineCanvasTooLarge":
    "Questo canvas della routine è troppo grande per essere inviato a questo dispositivo. Accorcia le istruzioni della routine sul computer che esegue il server.",
  "error.team.conversationPageTooLarge":
    "Un messaggio di questa conversazione è troppo grande per essere inviato a questo dispositivo. Apri la conversazione sul computer che esegue il server.",
  "error.team.agentImportUnsupported": "L'importazione degli agenti non è supportata da questa connessione.",
  "error.team.instanceTransferUnsupported": "Questa connessione non supporta il trasferimento degli agenti.",
  "error.team.liveActivityUnsupported": "Questo host non è in grado di aggiornare la Live Activity di un telefono.",
  "error.team.pushNotificationsUnsupported": "Questo host non può inviare notifiche a un telefono.",
  "error.team.agentUpdateTargetRequired": "Indica l’agente da aggiornare.",
  "error.team.queueEditUnsupported": "Questo client non permette di modificare la coda.",
  "error.team.skillsUnsupported": "Questa connessione non gestisce le skill.",
  "error.team.hostIdentityUnsupported":
    "Le modifiche all’identità del server non sono supportate da questa connessione.",
  "error.team.hostUpdateUnsupported": "Gli aggiornamenti dell’host non sono supportati da questa connessione.",
  "error.team.hostTimezoneUnsupported": "Questa connessione non supporta il fuso orario del server.",
  "error.team.hostSignalHomeUnsupported": "Questa connessione non supporta la scelta del server Signal.",
  "error.team.hostVoiceModelUnsupported":
    "Questa connessione non supporta il modello di riconoscimento vocale del server.",
  "error.team.hostRestartUnsupported": "Questa connessione non supporta il riavvio del server.",
  "error.team.ownerTransferUnsupported": "Questo server non supporta il trasferimento della proprietà.",
  "error.team.hostKeyRotationUnsupported": "Questa connessione non supporta il cambio della chiave del server.",
  "error.team.localServersUnsupported": "Questa connessione non supporta i server su questo computer.",
  "error.team.routineResultsUnsupported": "Questa connessione non supporta le destinazioni delle routine.",
  "error.team.agentMemoryLimitUnsupported": "Questa connessione non supporta il limite di memorie degli agenti.",
  "error.team.agentFoldersUnsupported": "Questa connessione non supporta le cartelle degli agenti.",
  "error.team.channelFoldersUnsupported": "Questa connessione non supporta le cartelle dei canali.",
  "error.team.folderUnavailable": "Questa cartella non è disponibile sul computer host.",
  "error.team.memoryReviewUnsupported": "Questa connessione non supporta la revisione delle memorie.",
  "error.team.skillLearningUnsupported": "Questa connessione non supporta l’apprendimento delle skill.",
  "error.team.browsingMemoryUnsupported": "Questa connessione non supporta l'apprendimento dalla navigazione.",
  "error.team.promptCacheTtlUnsupported": "Questa connessione non supporta la durata della cache dei prompt.",
  "error.team.claudeUserSetupUnsupported":
    "Questa connessione non supporta l’interruttore della configurazione di Claude Code.",
  "error.team.claudeCompactWindowUnsupported":
    "Questa connessione non supporta la dimensione di compattazione di Claude.",
  "error.team.contextCompactionSizesUnsupported":
    "Questa connessione non supporta la dimensione di compattazione per questo provider.",
  "error.team.cacheExpiryCompactionUnsupported":
    "Questa connessione non supporta la compattazione prima della scadenza della cache.",
  "error.team.backgroundCompactionUnsupported": "Questa connessione non supporta la compattazione in background.",
  "error.team.promptSuggestionsUnsupported": "Questa connessione non supporta i suggerimenti del messaggio successivo.",
  "error.team.mediaApprovalCreditsUnsupported":
    "Questa connessione non supporta la soglia di approvazione dei crediti.",
  "error.team.mediaApprovalCreditsInvalid": "Inserisci un numero intero di crediti da 0 a 100.000.",
  "error.team.googleAppsUsageUnsupported": "Questa connessione non supporta l'uso delle app Google.",
  "error.team.googleAppsLimitInvalid":
    "Inserisci un numero intero di crediti da 0 a 100.000, oppure disattiva il limite.",
  "error.team.providerEnvironmentUnsupported": "Questa connessione non supporta le variabili del provider.",
  "error.team.modelVisibilityUnsupported": "Questa connessione non supporta l'elenco dei modelli.",
  "error.team.providerDefaultUnsupported": "Questa connessione non supporta il provider predefinito.",
  "error.team.attachmentNameRequired": "Indica un nome di allegato sicuro.",
  "error.team.attachmentNotFound": "Nessun allegato trovato.",
  "error.team.sharedFileTooLarge": "Il file condiviso è oltre il limite di 100 MB.",
  "error.team.workspaceFileTooLarge": "Il file del workspace è oltre il limite di 100 MB.",
  "error.team.browserViewUnavailable": "La vista in diretta del browser non è disponibile.",
  "error.team.browserSessionNotFound": "Nessuna sessione della vista browser trovata.",
  "error.team.mcpUnsupported": "Questa connessione non gestisce i server MCP.",
  "error.team.mcpServerListNeedsUpdate":
    "Aggiorna OpenBot su questo dispositivo per usare più di {limit} server MCP su questo server.",
  "error.team.providerAccountListNeedsUpdate":
    "Aggiorna OpenBot su questo dispositivo per usare più di {limit} account di un provider su questo server.",
  "error.team.storageUnsupported": "L’archiviazione non è supportata da questa connessione.",
  "error.team.machineResourcesUnsupported": "L'uso della macchina non è supportato da questa connessione.",
  "error.team.machineAlertMemberInvalid":
    "Solo un proprietario o un amministratore di questo server può ricevere gli avvisi della macchina.",
  "error.team.hostedSitesUnsupported": "Questa connessione non gestisce i siti.",
  "error.team.hostedSitesUnregistered": "Questo server non è registrato in OpenBot, quindi non ha siti.",
  "error.team.hostedSiteNotFound": "Nessun sito trovato.",
  "error.team.markUnreadUnsupported": "Questo client non supporta il segnare le conversazioni come non lette.",
  "error.team.inviteServiceUnavailable": "Il servizio degli inviti non è raggiungibile.",
  "error.team.logoNotFound": "Nessun logo del server trovato.",
  "error.team.updateRequired": "Aggiornamento richiesto.",
  "error.team.defaultProviderRequiresV4": "Il provider predefinito dell'host richiede Team API v4.",
  "error.team.newAgentProviderLocalOnly":
    "Un nuovo agente userebbe un provider utilizzabile solo dall’host. Cambia il provider predefinito dell’host.",
  "error.team.hostAnalyticsUnsupported": "Le analisi dell’host non sono supportate da questo client.",
  "error.team.profileGenerationUnsupported": "Questo client non è in grado di generare il profilo.",
  "error.team.searchQueryRequired": "Serve un testo di ricerca valido.",
  "error.team.agentAnalyticsUnsupported": "Le analisi degli agenti non sono supportate da questo client.",
  "error.team.membersCannotDeleteAgents": "Un membro non può eliminare gli agenti.",
  "error.team.membersCannotHideAgents": "I membri non possono nascondere né ripristinare gli agenti.",
  "error.team.avatarType": "Scegli un’immagine PNG, JPEG o WebP.",
  "error.team.avatarNotFound": "Avatar dell’agente non trovato.",
  "error.team.secureAuthUnsupported": "L’autenticazione sicura non è supportata da questo client.",
  "error.team.agentSettingsUnsupported": "Le impostazioni dell’agente non sono supportate da questa connessione.",
  "error.team.adminRequired": "È richiesto l'accesso come amministratore.",
  "error.team.mcpAccessStale": "Qualcuno ha modificato l’accesso a questo server MCP. Ripeti la modifica.",
  "error.team.mcpServerNotYours":
    "Solo la persona che ha aggiunto questo server MCP, o un amministratore, può modificarlo.",
  "error.team.ownerRequired": "Solo il proprietario di questo server può farlo.",
  "error.team.requestTooLarge": "Il corpo della richiesta ha dimensioni eccessive.",
  "error.team.signInRelayUnsupported": "Questo server non può inoltrare gli accessi. Aggiorna OpenBot sull’host.",
  "error.team.connectorsUnsupported":
    "Questo server non può gestire da qui le sue connessioni. Aggiorna OpenBot sull'host.",
  "error.team.discordAccessUnsupported":
    "Questo server non può impostare i ruoli di Discord. Aggiorna OpenBot sul server.",
  "error.team.connectorPageRefused": "OpenBot non apre la pagina inviata dal server.",
  "error.team.signInRelayUnknown": "Questo accesso si è concluso oppure non c’è.",
  "error.team.signInRelayUsed": "Questo accesso è già stato trasmesso.",
  "error.team.signInRelayMismatch": "Questo indirizzo non proviene da questo accesso.",
  "error.team.signInRelayLinkUnknown": "Su questo server nessun agente ha mostrato questo link di accesso.",
  "error.team.hostSharedInstructionsUnsupported": "Questa connessione non supporta Su di me e le regole.",
  "error.team.hostPersonalityUnsupported": "Questa connessione non supporta la personalità del server.",
  "error.team.agentWaitsUnsupported": "Questa connessione non supporta le attese aperte.",
  "error.team.pendingApprovalUnsupported": "Questa connessione non permette di leggere un'approvazione completa.",
  "error.team.pendingPromptsUnsupported": "Questa connessione non permette di leggere le domande aperte.",
  "error.team.attentionQueueUnsupported":
    "Questa connessione non permette di leggere l'elenco delle cose che richiedono te.",
  "error.team.phoneFeedbackUnsupported":
    "Questa connessione non permette di inviare una segnalazione dall'app del telefono.",
  "error.team.messagePinsUnsupported": "Questa connessione non supporta i messaggi fissati.",
  "error.team.queuedMessageThreadUnsupported":
    "Questa connessione non supporta l’esecuzione di un messaggio in coda come nuovo thread.",
  "error.team.backgroundProcessesUnsupported": "Questa connessione non supporta i processi in background.",
  "error.team.providerUseUnsupported":
    "Questa connessione non supporta l’attivazione e la disattivazione dei provider.",
  "error.team.providerUseInvalid": "Questo provider non ha un interruttore di attivazione.",
  "error.team.mediaApprovalChoiceUnsupported":
    "Questo server non supporta la scelta del modello nelle approvazioni dei contenuti multimediali. Aggiorna OpenBot sul server.",
  "error.team.mediaApprovalChoiceInvalid": "La scelta dell'approvazione multimediale non è valida.",
  "error.team.remoteChatContentUnsupported":
    "Questa connessione non supporta l'impostazione dei contenuti remoti. Aggiorna OpenBot sul server.",
  "error.team.remoteChatContentRequired": "L'impostazione dei contenuti remoti deve essere attiva o disattiva.",
  "error.team.turnRetryUnsupported": "Questo server non può ripetere un turno. Aggiorna OpenBot sul server.",
  "error.team.retryModelInvalid": "Il modello per il nuovo tentativo non è valido.",
} as const satisfies PartialTranslation<typeof source>;
