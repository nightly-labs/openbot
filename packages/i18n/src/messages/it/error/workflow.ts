import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/workflow";

export const messages = {
  "error.workflow.missing": "Questo workflow non esiste più.",
  "error.workflow.versionMissing": "Questa versione del workflow non esiste più.",
  "error.workflow.annotation": "Testi, note e forme non possono avere connessioni.",
  "error.workflow.port": "Un passaggio non può ricevere questo tipo di input.",
  "error.workflow.unknownValue":
    "Questo OpenBot non conosce un’impostazione di un passaggio. Aggiorna OpenBot, poi riprova.",
  "error.workflow.branch": "Solo una condizione può avere connessioni sì e no.",
  "error.workflow.conditionBranch": "Ogni connessione da una condizione deve essere sì o no.",
  "error.workflow.duplicateEdge": "Questi due passaggi hanno già questa connessione.",
  "error.workflow.serverTooOld": "Questo server non supporta i workflow. Aggiorna OpenBot sul computer che lo esegue.",
  "error.workflow.newerSteps":
    "Questo flusso di lavoro ha passaggi di una versione più recente di OpenBot. Aggiorna OpenBot per modificarlo.",
  "error.workflow.nodeUnsupported":
    "Questa versione di OpenBot non può ancora eseguire passaggi di immagine, file e messaggio.",
  "error.workflow.approvalAlone":
    "Un passaggio di approvazione non può essere eseguito da solo. Esegui il workflow, o eseguilo da questo passaggio.",
  "error.workflow.interrupted": "OpenBot si è fermato durante questo passaggio. Eseguilo di nuovo.",
  "error.workflow.agentMissing": "Scegli un agente per questo passaggio.",
  "error.workflow.handoffFailed": "OpenBot non è riuscito a inviare questo passaggio al suo agente.",
  "error.workflow.agentStepEnded": "Il messaggio all’agente è stato rimosso prima della sua risposta.",
  "error.workflow.agentStepStopped":
    "L’agente si è fermato prima di rispondere a questo passaggio. Esegui di nuovo il passaggio.",
  "error.workflow.conditionUnclear": "Il modello non ha risposto sì o no.",
  "error.workflow.answerInvalid":
    "La risposta non conteneva i campi richiesti da questo passaggio: {fields}. Esegui di nuovo il passaggio.",
  "error.workflow.answerSetup":
    "I campi di risposta di questo workflow hanno un problema qui: {fields}. Correggi il workflow, poi esegui di nuovo il passaggio.",
  "error.workflow.answerSourceEnded":
    "Questi campi non hanno un valore perché il passaggio che li fornisce non è terminato: {fields}. Esegui prima di nuovo quel passaggio.",
  "error.workflow.runInputInvalid":
    "L’input dell’esecuzione non corrisponde ai campi di risposta dell’attivatore: {fields}. Invia un oggetto JSON con questi campi.",
  "error.workflow.sourceNotDone":
    "Un passaggio precedente non è riuscito o è stato fermato l’ultima volta che è stato eseguito. Esegui prima di nuovo quel passaggio.",
  "error.workflow.checkInvalid":
    "Il controllo di questo passaggio non è valido. Correggilo, poi esegui di nuovo il passaggio.",
  "error.workflow.modelFailed": "Il modello non ha potuto rispondere. Esegui di nuovo il passaggio.",
  "error.workflow.modelTimedOut":
    "Il modello non ha risposto in tempo. Scegli un impegno più basso o un modello più veloce per questo passaggio, poi eseguilo di nuovo.",
  "error.workflow.modelToolUse":
    "Il modello ha provato a usare uno strumento, ma questo passaggio può rispondere solo con testo. Esegui di nuovo il passaggio o scegli un altro modello.",
  "error.workflow.modelImageUnsupported":
    "Il modello di questo passaggio non può leggere le immagini. Scegli un modello che può farlo, oppure rimuovi il collegamento dell’immagine.",
  "error.workflow.modelImageType":
    "Un passaggio di modello può leggere solo immagini PNG, JPEG, GIF e WebP. Collega un’immagine di uno di questi tipi.",
  "error.workflow.modelUnavailable":
    "Il modello di questo passaggio non è disponibile. Scegli un altro modello per questo passaggio.",
  "error.workflow.providerBusy": "Il provider è occupato. Attendi qualche minuto, poi esegui di nuovo il passaggio.",
  "error.workflow.providerOffline":
    "OpenBot non è riuscito a raggiungere il provider. Controlla la connessione a internet, poi esegui di nuovo il passaggio.",
  "error.workflow.providerBilling":
    "L’account non ha credito, oppure il suo piano non include questo modello. Controlla il piano, oppure scegli un altro modello.",
  "error.workflow.modelRefused": "Il provider non permette questo modello per questo account. Scegli un altro modello.",
  "error.workflow.modelRefusedReason":
    'Scegli un altro modello. Il provider non permette questo modello per questo account: "{reason}"',
  "error.workflow.contentBlocked":
    "Il provider ha bloccato l’input. Modifica l’input o il prompt, poi esegui di nuovo il passaggio.",
  "error.workflow.inputTooLong":
    "L’input è troppo lungo per questo modello. Accorcialo, oppure scegli un altro modello.",
  "error.workflow.requestRefused": "Il provider non ha accettato questo passaggio. Scegli un altro modello.",
  "error.workflow.requestRefusedReason":
    'Scegli un altro modello. Il provider non ha accettato questo passaggio: "{reason}"',
  "error.workflow.providerRefused":
    'Scegli un altro modello, oppure esegui di nuovo il passaggio. Il provider ha detto: "{reason}"',
  "error.workflow.modelBusy": "È in corso un’altra richiesta al modello. Esegui di nuovo il passaggio tra poco.",
  "error.workflow.mediaFailed": "Il modello non ha potuto creare l’immagine o il video. Esegui di nuovo il passaggio.",
  "error.workflow.mediaNotMade": "Il modello non ha creato l’immagine o il video. Ha risposto: {answer}",
  "error.workflow.pictureMissing": "L’immagine non è più sul server. Inviala di nuovo.",
  "error.workflow.pictureType": "Usa un’immagine PNG, JPEG o WebP.",
  "error.workflow.assetType":
    "Usa un’immagine PNG, JPEG o WebP, un video MP4 o MOV, oppure un file audio MP3, M4A, WAV, AAC, OGG o FLAC.",
  "error.workflow.mediaInputMissing":
    "Un’immagine di un passaggio precedente non è disponibile. Esegui di nuovo quel passaggio.",
  "error.workflow.mediaEmptyRequest":
    "Scrivi una descrizione o esegui i passaggi precedenti, così arriva un testo o un’immagine.",
  "error.workflow.mediaInputNotImage":
    "Questo passaggio accetta solo immagini, non video. Rimuovi il collegamento dal video.",
  "error.workflow.mediaInputNotClip":
    "Questo ingresso accetta solo video e file audio. Rimuovi il collegamento dal file.",
  "error.workflow.stepMissing": "Questo passaggio non esiste più.",
  "error.workflow.nodeMissing": "Questo passaggio non è nel flusso di lavoro.",
  "error.workflow.runMissing": "Questa esecuzione non esiste più.",
  "error.workflow.queuedMissing": "Questo evento in attesa non esiste più.",
  "error.workflow.githubItemBusy":
    "Un'esecuzione per questa issue o pull request è ancora aperta. Questo evento parte quando quell'esecuzione finisce.",
  "error.workflow.notRetryable": "Solo un passaggio non riuscito o fermato può essere rieseguito.",
  "error.workflow.noDecision": "Questo passaggio non attende una decisione.",
  "error.workflow.outputPlaceMissing": "Scegli un luogo di messaggistica per questo output.",
  "error.workflow.outputChannelMissing": "Scegli un canale per questo output.",
  "error.workflow.outputChannelFailed":
    "OpenBot non è riuscito a pubblicare il risultato nel canale. Esegui di nuovo il passaggio.",
  "error.workflow.discordNoMessage":
    "Questo output agisce sul messaggio Discord che ha avviato l’esecuzione. Avvia l’esecuzione da una menzione su Discord o scegli Pubblica nel canale.",
  "error.workflow.slackNoMessage":
    "Questo output agisce sul messaggio Slack che ha avviato l’esecuzione. Avvia l’esecuzione da una menzione su Slack o scegli Pubblica nel canale.",
  "error.workflow.telegramNoMessage":
    "Questo output agisce sul messaggio Telegram che ha avviato l’esecuzione. Avvia l’esecuzione da una menzione su Telegram o scegli Pubblica nella chat.",
  "error.workflow.emailNoMessage":
    "Questo output risponde all’email che ha avviato l’esecuzione. Avvia l’esecuzione da una nuova email in questa casella o scegli Nuova email.",
  "error.workflow.emailNoRecipient": "Aggiungi un indirizzo in A.",
  "error.workflow.emailNoSubject": "Aggiungi un oggetto all’email.",
  "error.workflow.emailMailboxGone": "La casella di questo output è stata rimossa. Scegli di nuovo una casella.",
  "error.workflow.emailOff":
    "OpenBot non riesce a connettersi alla casella ora. Controlla la casella in Email, poi riprova.",
  "error.workflow.emailRefused":
    "Il server di posta ha rifiutato l’email. Controlla gli indirizzi e la dimensione dell’email.",
  "error.workflow.emailUncertain":
    "L’email si è fermata durante l’invio. Potrebbe essere stata inviata. Controlla la cartella Inviate prima di riprovare.",
  "error.workflow.emailDisabled":
    "L’email è disattivata su questo server. Un proprietario o un amministratore può attivarla nelle impostazioni del server.",
  "error.workflow.outputConnectionOff":
    "La connessione di messaggistica di questo output è disattivata o rimossa. Scegli di nuovo un luogo.",
  "error.workflow.outputNotRunning": "La connessione di messaggistica non è attiva ora. Riprova quando è attiva.",
  "error.workflow.outputRefused": "Il luogo ha rifiutato il post. Verifica che OpenBot possa pubblicare lì.",
  "error.workflow.outputUncertain":
    "Il post si è fermato a metà. Una parte può essere già nel luogo. Controlla prima di riprovare.",
  "error.workflow.tooLarge":
    "Questo workflow è troppo grande per essere salvato. Rimuovi alcuni disegni o testi lunghi, poi riprova.",
  "error.workflow.tooLargeToSend":
    "Questo workflow è troppo grande per essere inviato a un altro computer. Aprilo sul computer che esegue il server.",
  "error.workflow.webhookMissing": "Questo passaggio non è un trigger webhook. Salva il workflow, poi riprova.",
  "error.workflow.githubActionMissing": "Scegli cosa fa questo output su GitHub.",
  "error.workflow.githubRepositoryMissing": "Scegli un repository per questo output.",
  "error.workflow.githubItemMissing":
    "Questo output non ha issue o pull request. Avvia l'esecuzione da un evento GitHub o inserisci il numero nel suo input.",
  "error.workflow.githubPullRequestOnly": "Questa azione funziona solo sulle pull request.",
  "error.workflow.githubTextMissing": "Questo output non ha testo da inviare. Collega un passaggio che lo scriva.",
  "error.workflow.githubEventText":
    "Questo output non può inviare l'evento grezzo del trigger. Metti un agente tra il trigger e questo output.",
  "error.workflow.githubChoiceMissing": "Scegli le etichette o la persona per questo output.",
  "error.workflow.githubChoseNothing": "Il modello non ha scelto nessuna etichetta o persona di questo repository.",
  "error.workflow.githubNotConnected": "Collega GitHub sul computer che esegue questo workflow.",
  "error.workflow.githubNoAccess":
    "La GitHub App di OpenBot non vede questo repository o elemento. Apri GitHub e concedile l'accesso.",
  "error.workflow.githubNoWrite":
    "La GitHub App di OpenBot non può modificare questo repository. Apri GitHub e concedile l'accesso.",
  "error.workflow.githubLocked": "Questa conversazione è bloccata su GitHub.",
  "error.workflow.githubRefused": "GitHub ha rifiutato la modifica: {detail}",
  "error.workflow.githubUnreachable": "OpenBot non è riuscito a raggiungere GitHub. Esegui di nuovo il passaggio.",
  "error.workflow.githubUncertain":
    "La modifica si è fermata a metà. Può essere già su GitHub. Controlla lì prima di eseguire di nuovo il passaggio.",
  "error.workflow.githubNoEvent": "Su GitHub non c'è una issue o pull request da cui parte questo trigger.",
  "error.workflow.sunraSignIn": "Accedi a Sunra in App per usare i modelli Sunra.",
  "error.workflow.sunraNoCredits":
    "Il tuo account Sunra non ha crediti sufficienti. Aggiungi crediti su sunra.ai/pricing, poi esegui di nuovo il passaggio.",
  "error.workflow.sunraNeedsPlan":
    "Questo modello Sunra richiede un piano Sunra. Scegli un piano su sunra.ai/pricing o seleziona un altro modello.",
  "error.workflow.sunraTeamInputs":
    "Sunra usa le immagini di input solo con un account personale. Seleziona il tuo account personale in Sunra o rimuovi i collegamenti delle immagini.",
  "error.workflow.sunraFailed": "Sunra non è riuscito a creare il file: {reason}",
  "error.workflow.sunraTimeout":
    "Sunra non ha finito il file in tempo. Controlla il progetto OpenBot su sunra.ai prima di eseguire di nuovo il passaggio.",
  "error.workflow.higgsfieldSignIn": "Accedi a Higgsfield in App per usare i modelli Higgsfield.",
  "error.workflow.higgsfieldNoCredits":
    "Il tuo account Higgsfield non ha crediti sufficienti. Aggiungi crediti su higgsfield.ai/pricing, poi esegui di nuovo il passaggio.",
  "error.workflow.higgsfieldNeedsPlan":
    "Questo modello Higgsfield richiede un piano Higgsfield. Scegli un piano su higgsfield.ai/pricing oppure seleziona un altro modello.",
  "error.workflow.higgsfieldBlocked":
    "Higgsfield non ha creato il file perché il controllo dei contenuti lo ha fermato. Modifica il prompt o le immagini di input, poi esegui di nuovo il passaggio.",
  "error.workflow.higgsfieldFramesWithReferences":
    "Questo modello Higgsfield non può usare fotogrammi iniziali o finali insieme a contenuti di riferimento. Rimuovi i fotogrammi o i riferimenti, poi esegui di nuovo il passaggio.",
  "error.workflow.higgsfieldFailed": "Higgsfield non è riuscito a creare il file: {reason}",
  "error.workflow.higgsfieldTimeout":
    "Higgsfield non ha completato il file in tempo. Controlla la tua cronologia su higgsfield.ai prima di eseguire di nuovo il passaggio.",
} as const satisfies PartialTranslation<typeof source>;
