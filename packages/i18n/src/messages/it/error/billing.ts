import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/billing";

export const messages = {
  "error.billing.lifecycleFailed":
    "Non è stato possibile modificare il piano del server. Aggiorna la fatturazione e riprova.",
  "error.billing.confirmMismatch": "Digita il nome del server per eliminarlo.",
  "error.billing.restartBusy": "Al momento non è possibile riavviare il server. Riprova tra un minuto.",
  "error.billing.restartUnavailable": "Questo server non può riavviarsi da qui. Contatta l’assistenza.",
  "error.billing.planRequired": "Il piano di questo server è scaduto. Rinnovalo per avviare il server.",
  "error.billing.planSoldOut": "Questo piano è esaurito. Scegli un altro piano.",
  "error.billing.storageUnavailable": "Questo spazio di archiviazione non è disponibile per questo server.",
  "error.billing.storagePaymentFailed":
    "Il pagamento per lo spazio di archiviazione non è riuscito. Aggiorna il metodo di pagamento e riprova.",
  "error.billing.planChangeUnavailable": "Questo cambio di piano non è disponibile per questo server.",
  "error.billing.planPaymentFailed":
    "Il pagamento per il nuovo piano non è riuscito. Aggiorna il metodo di pagamento e riprova.",
  "error.billing.planQuoteExpired": "Il prezzo è cambiato. Controlla il nuovo prezzo e riprova.",
  "error.billing.licenseExists": "Questo account ha già una licenza. Modifica invece i suoi utenti.",
  "error.billing.licenseCurrency": "La licenza deve usare la valuta degli altri piani.",
  "error.billing.planCurrency": "Un nuovo piano deve usare la valuta degli altri piani.",
  "error.billing.licenseUsersInUse": "La licenza non può avere meno utenti delle persone che la usano ora.",
  "error.billing.licensePaymentFailed":
    "Il pagamento per gli utenti aggiunti non è riuscito. Aggiorna il metodo di pagamento e riprova.",
  "error.billing.licenseUnavailable": "Le licenze non sono disponibili ora.",
  "error.billing.googleAppsHostRequired": "Solo un server OpenBot può acquistare chiamate alle app Google.",
  "error.billing.googleAppsRequestInvalid": "La richiesta di chiamate alle app Google non è valida.",
  "error.billing.googleAppsMonthInvalid":
    "Puoi acquistare chiamate alle app Google solo per questo mese o per il mese scorso.",
  "error.billing.googleAppsBlockReleased":
    "Questo acquisto di chiamate alle app Google è stato interrotto. Invialo di nuovo con un nuovo ID richiesta.",
  "error.billing.mediaContentRefused":
    "Il controllo di sicurezza del modello ha rifiutato il prompt o le immagini. Spesso rifiuta persone reali, personaggi famosi, marchi, violenza e contenuti per adulti. Modificali e riprova. Non sono stati usati crediti.",
  "error.billing.mediaResultInvalid":
    "Il modello ha restituito un file che non è né un'immagine né un video. Prova un altro modello.",
  "error.billing.licenseOneUser": "Questa licenza è per 1 utente. Passa a Team per aggiungere utenti.",
  "error.billing.licensePlanChange":
    "Questa licenza non può passare a quel piano. Annullala e acquista il nuovo piano.",
  "error.billing.noLicense": "Questo account non ha una licenza.",
  "error.billing.countryRequired":
    "Indica il paese di fatturazione prima di pagare. Aggiorna OpenBot per farlo, poi riprova.",
  "error.billing.detailsInvalid": "Controlla il paese e la partita IVA. La partita IVA deve essere del paese scelto.",
  "error.billing.vatIdInvalid":
    "Il sistema IVA dell’UE non conosce questa partita IVA. Controlla il numero o continua senza partita IVA.",
  "error.billing.vatUnavailable": "Il pagamento non è disponibile ora. Riprova più tardi.",
  "error.billing.invalidRequest": "Richiesta di fatturazione non valida.",
  "error.billing.invalidResponse": "La risposta della fatturazione non è valida.",
  "error.billing.notStripePage": "La pagina di fatturazione non è una pagina di Stripe.",
  "error.billing.customServerOfferMissing": "Questo server non ha un piano da pagare.",
  "error.billing.checkoutUnavailable": "Il pagamento non può iniziare ora. Riprova tra un minuto.",
} as const satisfies PartialTranslation<typeof source>;
