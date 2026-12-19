import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/connector";

export const messages = {
  "error.connector.githubUnavailable": "Questa build di OpenBot non ha un’app GitHub.",
  "error.connector.githubDenied": "L’accesso a GitHub è stato rifiutato.",
  "error.connector.githubCodeExpired": "Il codice GitHub è scaduto. Connetti di nuovo GitHub.",
  "error.connector.githubDeviceFlowDisabled": "L’app GitHub non consente l’accesso da dispositivo.",
  "error.connector.githubClientUnknown": "GitHub non riconosce il Client ID di questa app GitHub.",
  "error.connector.githubUnexpected": "GitHub ha dato una risposta imprevista: {detail}",
  "error.connector.githubUnreachable": "OpenBot non riesce a connettersi a GitHub: {detail}",
  "error.connector.githubOffline":
    "OpenBot non riesce a raggiungere GitHub. Controlla la connessione a internet e le impostazioni DNS del computer o del server su cui gira OpenBot, poi riprova.",
  "error.connector.githubExpired": "Connessione a GitHub scaduta. Connetti di nuovo GitHub.",
  "error.connector.githubTooManyAccounts":
    "OpenBot può collegare al massimo {limit} account GitHub. Rimuovi prima un account.",
  "error.connector.githubFileUnreadable": "Il file della connessione a GitHub è illeggibile.",
  "error.connector.githubFileTooLarge": "Il file della connessione a GitHub è troppo grande.",
  "error.connector.linkDenied": "L'accesso con Link è stato rifiutato.",
  "error.connector.linkCodeExpired": "L'accesso con Link è scaduto. Connetti di nuovo Link.",
  "error.connector.linkUnexpected": "Link ha inviato una risposta inattesa: {detail}",
  "error.connector.linkUnreachable": "OpenBot non riesce a raggiungere Link: {detail}",
  "error.connector.linkExpired": "La connessione Link è scaduta. Connetti di nuovo Link.",
  "error.connector.linkNotConnected": "Link non è connesso. Connettilo in Impostazioni server > Vault > Carte.",
  "error.connector.linkNoCard": "L'account Link non ha una carta. Aggiungi una carta in Link.",
  "error.connector.linkFileUnreadable": "Il file di connessione Link non è leggibile.",
  "error.connector.linkFileTooLarge": "Il file di connessione Link è troppo grande.",
  "error.connector.nearSignIn": "Accedi a OpenBot per usare il wallet crypto.",
  "error.connector.nearServiceUnavailable": "Il servizio del wallet crypto non è disponibile. Riprova più tardi.",
  "error.connector.nearWalletNotFound": "Questo wallet non appartiene a questo account o server OpenBot.",
  "error.connector.nearWalletLimit": "Troppi nuovi wallet oggi. Riprova domani.",
  "error.connector.nearProviderBusy": "NEAR Intents non risponde al momento. Riprova tra qualche minuto.",
  "error.connector.nearNoWallet":
    "Nessun wallet crypto configurato. Configuralo in Impostazioni server > Vault > Crypto.",
  "error.connector.nearWalletExists": "Un wallet crypto è già configurato.",
  "error.connector.nearFrozen":
    "I pagamenti dal wallet crypto sono in pausa. Riprendili in Impostazioni server > Vault > Crypto.",
  "error.connector.nearAgentNotAllowed":
    "Questo agente non può pagare dal wallet crypto. Attivalo in Impostazioni server > Vault > Crypto.",
  "error.connector.nearGrantExpired":
    "OpenBot non ha un'autorizzazione di pagamento per il wallet crypto. Rinnovala in Impostazioni server > Vault > Crypto.",
  "error.connector.nearUnknownAsset": "Il wallet crypto non ha l'asset {asset}.",
  "error.connector.nearAmountInvalid": "{amount} non è un importo valido di {asset}.",
  "error.connector.nearRecipientInvalid": "{recipient} non è un account NEAR né un indirizzo chain:address.",
  "error.connector.nearRefused": "La NEAR Intents Agent API ha rifiutato la richiesta: {detail}",
  "error.connector.nearUnexpected": "La NEAR Intents Agent API ha inviato una risposta inattesa: {detail}",
  "error.connector.nearUnreachable": "OpenBot non riesce a raggiungere la NEAR Intents Agent API: {detail}",
  "error.connector.nearFileUnreadable": "Il file del wallet crypto non è leggibile.",
  "error.connector.nearFileTooLarge": "Il file del wallet crypto è troppo grande.",
  "error.connector.nearSigningCanceled": "La firma è stata annullata.",
  "error.connector.nearSigningExpired": "La firma non è arrivata in tempo. Riprova.",
  "error.connector.nearSigningInvalid": "La firma del browser non è valida.",
  "error.connector.nearSigningBusy": "Un'altra firma è in attesa nel browser. Completala o annullala prima.",
  "error.connector.nearPolicyCooldown": "Potrai modificare di nuovo le regole del wallet a partire da {time}.",
  "error.connector.nearPolicyPending": "La modifica delle regole non è stata completata. Riprova tra qualche minuto.",
  "error.connector.nearDeclined": "Il proprietario ha rifiutato il pagamento.",
  "error.connector.nearUncertain":
    "OpenBot non sa se il pagamento è stato inviato. Non pagare di nuovo. Il proprietario può controllare la cronologia del wallet.",
  "error.connector.nearPaymentFailed": "Il pagamento non è riuscito: {detail}",
  "error.connector.nearPaymentUnknown": "Questo pagamento non attende più una risposta.",
  "error.connector.nearRuleFull": "Una regola di pagamento può avere al massimo {limit} destinatari.",
  "error.connector.nearRulesFull": "Il wallet può avere al massimo {limit} regole di pagamento.",
  "error.connector.onePasswordCliMissing":
    "OpenBot non trova la CLI di 1Password. Installala e attiva la sua integrazione nell’app 1Password, oppure usa un token di account di servizio.",
  "error.connector.onePasswordCliInstallFailed":
    "OpenBot non è riuscito a installare la CLI di 1Password. Controlla la connessione a internet, poi riprova.",
  "error.connector.onePasswordCliSignedOut":
    "La CLI di 1Password non ha effettuato l’accesso. Attiva la sua integrazione nell’app 1Password, poi connettiti di nuovo.",
  "error.connector.onePasswordAppUnreachable":
    "OpenBot non riesce a raggiungere l'app 1Password. Apri 1Password e sbloccalo. In Impostazioni > Sviluppatore, verifica che «Integra con la CLI di 1Password» sia attivo. Poi riprova.",
  "error.connector.onePasswordCliFailed": "La CLI di 1Password non è riuscita: {detail}",
  "error.connector.onePasswordCliForbidden":
    "Il tuo account 1Password non ti permette di creare il vault condiviso o un service account. Chiedi questo permesso a un proprietario o a un amministratore dell'account, oppure chiedigli un token del service account e fai clic su «Usa token».",
  "error.connector.onePasswordUnexpected": "1Password ha dato una risposta imprevista: {detail}",
  "error.connector.onePasswordTokenRejected": "1Password non ha accettato il token dell’account di servizio.",
  "error.connector.onePasswordUnreachable":
    "OpenBot non è riuscito a connettersi a 1Password. Controlla la connessione a internet e riprova.",
  "error.connector.onePasswordRateLimited": "1Password ha ricevuto troppe richieste. Attendi qualche minuto e riprova.",
  "error.connector.onePasswordRequestLimit":
    "1Password ha ricevuto troppe richieste dai service account. Riprova tra 1 ora. Se non funziona ancora, il tuo account 1Password ha raggiunto il limite giornaliero: riprova tra 24 ore. Tutti i service account del tuo account contano per questo limite.",
  "error.connector.onePasswordNoVault":
    "L’account di servizio non può leggere nessuna cassaforte. Dagli accesso a una cassaforte, poi riprova.",
  "error.connector.onePasswordReadFailed":
    "OpenBot non riesce a leggere i tuoi login in 1Password. Disconnetti 1Password e poi ricollegalo.",
  "error.connector.onePasswordFileUnreadable": "Il file della connessione a 1Password è illeggibile.",
  "error.connector.onePasswordFileTooLarge": "Il file della connessione a 1Password è troppo grande.",
  "error.connector.bitwardenFailed":
    "Impossibile leggere Bitwarden. Installa la CLI bw, accedi, sbloccala e crea una sola cartella chiamata Shared with OpenBot. Connettiti con una nuova chiave di sessione.",
  "error.connector.bitwardenCliMissing":
    "OpenBot non trova la CLI di Bitwarden. Installa bw, verifica che funzioni in un nuovo terminale, poi connetti di nuovo.",
  "error.connector.bitwardenFolderMissing":
    "Bitwarden deve avere esattamente una cartella chiamata Shared with OpenBot. Creala o rimuovi quella in più, poi connetti di nuovo.",
  "error.connector.bitwardenHostInput":
    "Inserisci un indirizzo del server HTTPS, client_id e client_secret della chiave API e la password principale.",
  "error.connector.bitwardenHostFailed":
    "Impossibile aprire Bitwarden su questo server. Controlla l’indirizzo del server, la chiave API e la password principale, e verifica che una cartella si chiami Shared with OpenBot. Poi connetti di nuovo.",
  "error.connector.bitwardenHostSignInFailed":
    "Impossibile accedere a Bitwarden su questo server. Controlla l’indirizzo del server e la chiave API, poi connetti di nuovo.",
  "error.connector.bitwardenHostUnlockFailed":
    "Impossibile sbloccare Bitwarden su questo server. Controlla la password principale, poi connetti di nuovo.",
  "error.connector.bitwardenCliInstallFailed":
    "Impossibile installare la CLI di Bitwarden su questo server. Controlla la sua connessione di rete, poi connetti di nuovo.",
  "error.connector.bitwardenCliCannotStart":
    "La CLI di Bitwarden non si è avviata su questo server. Connetti di nuovo. Se ancora non si avvia, scegli Aiuto > Segnala un problema.",
  "error.connector.bitwardenCliOutdated":
    "Bitwarden ha rifiutato la CLI di Bitwarden su questo server perché è troppo vecchia. Aggiorna OpenBot su questo server, poi connettiti di nuovo. Se hai installato bw su questo server da solo, aggiorna anche quello.",
  "error.connector.bitwardenFileUnreadable": "Il file di connessione di Bitwarden non è leggibile.",
  "error.connector.passwordManagerUnknown": "OpenBot non conosce questo gestore di password.",
  "error.connector.passwordManagerMethod": "Questo gestore di password non può connettersi in questo modo.",
  "error.connector.passwordManagerNoSignIn": "Nessuna pagina di accesso è aperta. Connetti di nuovo.",
  "error.connector.protonPassFailed": "Impossibile connettere Proton Pass. Connetti di nuovo.",
  "error.connector.protonPassCliInstallFailed":
    "Impossibile installare la CLI di Proton Pass. Controlla la connessione di rete, poi connetti di nuovo.",
  "error.connector.protonPassPlan":
    "Il tuo piano Proton non consente la CLI di Proton Pass. Cambia piano, poi connetti di nuovo.",
  "error.connector.protonPassPlanMissing":
    "Il tuo piano Proton non include la CLI di Proton Pass. Serve un piano Proton che includa Pass Plus. Cambia piano, poi connetti di nuovo.",
  "error.connector.protonPassExpired": "L’accesso a Proton Pass è terminato. Connetti di nuovo.",
  "error.connector.protonPassKeyInvalid": "Inserisci una chiave di accesso di Proton Pass che inizia con pst_.",
  "error.connector.protonPassExtraPassword": "La password aggiuntiva non è corretta. Inseriscila di nuovo.",
  "error.connector.protonPassExtraPasswordNotAsked": "Proton Pass non ha chiesto una password aggiuntiva.",
  "error.connector.protonPassFileUnreadable": "Il file di connessione di Proton Pass non è leggibile.",
  "error.connector.protonPassSignInTimeout": "L’accesso a Proton ha richiesto troppo tempo. Connetti di nuovo.",
  "error.connector.protonPassSetupFailed":
    "Impossibile creare la cassaforte Shared with OpenBot o la sua chiave di accesso in Proton Pass. Connetti di nuovo.",
} as const satisfies PartialTranslation<typeof source>;
